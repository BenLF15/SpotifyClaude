/* Spotlfy – Dashboard-Frontend (Vanilla JS + Chart.js) */
(() => {
  'use strict';

  // Als App installierbar machen (Android/Chrome: Vollbild ohne Browserleiste)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  // Offline-Hinweis: zeigt, wenn das Netz fehlt bzw. Daten aus dem Zwischenspeicher dieses Geräts kommen
  // Bei schwachem Netz liefert der Service Worker nach kurzer Zeit den gespeicherten Stand (X-Spotlfy-Offline: slow)
  // und meldet sich mit „fresh“, sobald die neuen Daten im Hintergrund angekommen sind.
  const offline = {
    cached: false,
    slow: false,
    mark(v, slow = false) { if (v !== this.cached || slow !== this.slow) { this.cached = v; this.slow = v && slow; this.render(); } },
    render() {
      const bar = document.getElementById('offline-bar');
      if (!bar || !window.SpotlfyI18n) return;
      const off = !navigator.onLine || this.cached;
      bar.hidden = !off;
      bar.classList.toggle('slow', navigator.onLine && this.slow);
      bar.firstElementChild.textContent = navigator.onLine && this.slow ? '📶' : '📴';
      document.body.classList.toggle('is-offline', off);
      document.getElementById('offline-text').textContent = window.SpotlfyI18n.t(!navigator.onLine ? 'offline.text' : this.slow ? 'offline.slow' : 'offline.cached');
    },
  };
  window.addEventListener('online', () => { offline.cached = false; offline.render(); });
  window.addEventListener('offline', () => offline.render());

  // ================================================================ Helpers & Sprache
  const I = window.SpotlfyI18n;
  const t = I.t;
  const tn = I.tn;
  const LOCALE = I.locale;
  const T = window.SpotlfyTheme;

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const nf = new Intl.NumberFormat(LOCALE);
  const fmt = (n) => nf.format(Math.round(n || 0));
  const decSep = nf.format(1.5).replace(/\d/g, '') || ',';
  const pctFmt = (x) => `${x < 0.1 && x > 0 ? (x * 100).toFixed(1).replace('.', decSep) : Math.round(x * 100)} %`;
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const session = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* egal */ } },
  };
  try { localStorage.removeItem('panel'); } catch { /* alter Eintrag */ }
  const store = {
    get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* egal */ } },
  };

  // alte, früher gespeicherte Auswahlen aufräumen
  ['range', 'timelineMode', 'rankKind', 'rankRange'].forEach((k) => { try { localStorage.removeItem(k); } catch { /* egal */ } });
  const UI_DEFAULTS = { range: 'today', timelineMode: 'daily', trendMode: 'minutes', rankKind: 'artists', rankRange: 'short_term' };
  const PANELS = ['overview', 'top', 'times', 'genres', 'trends', 'playlists', 'history', 'wrapped', 'friends', 'records', 'admin', 'profile'];
  const RANGE_PANELS = new Set(['overview', 'top', 'times', 'genres']);

  const state = {
    // Auswahlen (Zeitraum, Modus …) werden nicht gespeichert: Start und jeder Bereichswechsel beginnen am Anfang
    range: 'today',
    timelineMode: 'daily',
    trendMode: 'minutes',
    rankKind: 'artists',
    rankRange: 'short_term',
    // Tab nur für die laufende Sitzung merken: nach dem Schließen startet die App immer in der Übersicht
    panel: (() => { const v = session.get('panel'); return PANELS.includes(v) ? v : 'overview'; })(),
    dashboard: null,
    trends: null,
    ranking: null,
    account: null,
    spotify: null,
    status: null,
  };

  async function api(path, opts = {}) {
    let res;
    try { res = await fetch(path, { credentials: 'same-origin', ...opts }); } catch (err) { offline.mark(true); throw err; }
    const off = res.headers.get('X-Spotlfy-Offline');
    offline.mark(Boolean(off), off === 'slow');
    if (res.status === 401) {
      location.href = '/login';
      throw new Error('unauthorized');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.code, key: data.key });
    return data;
  }
  // Fehlermeldung in der gewählten Sprache (Server liefert einen Schlüssel)
  const errMsg = (err) => (err?.key && I.D[`err.${err.key}`] ? t(`err.${err.key}`) : err?.message || String(err));
  const postJSON = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.toggle('error', isError);
    el.hidden = false;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(toastTimer);
    el.classList.remove('out');
    toastTimer = setTimeout(() => { el.classList.add('out'); toastTimer = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, 320); }, 4500);
  }

  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
  function relTime(date) {
    if (!date) return '';
    const diff = (Date.now() - new Date(date)) / 1000;
    if (diff < 60) return t('rel.now');
    if (diff < 3600) return rtf.format(-Math.floor(diff / 60), 'minute');
    if (diff < 86400) return rtf.format(-Math.floor(diff / 3600), 'hour');
    return rtf.format(-Math.floor(diff / 86400), 'day');
  }

  const dateFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  const dateFmtYear = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
  const dayMonthFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
  const monthFmt = new Intl.DateTimeFormat(LOCALE, { month: 'short', year: '2-digit' });
  const monthFmtLong = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });
  const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });
  const longDayFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
  const longDate = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' });
  const shortDate = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const monthYear = new Intl.DateTimeFormat(LOCALE, { month: '2-digit', year: 'numeric' });
  const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const parseDay = (s) => new Date(`${s}T12:00:00`);
  // Wochentage ab Montag in der gewählten Sprache (1.1.2024 war ein Montag)
  const DAYS = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(LOCALE, { weekday: 'short' }).format(new Date(2024, 0, 1 + i)));
  const DAYS_LONG = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(LOCALE, { weekday: 'long' }).format(new Date(2024, 0, 1 + i)));
  const hh = (h) => String(h).padStart(2, '0');
  const hourRange = (h) => t('time.range', { a: hh(h), b: hh((h + 1) % 24) });
  const RANGE_DAYS = { today: 1, '7d': 7, '30d': 30, '90d': 90, '365d': 365 };
  const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function initials(name) {
    return esc((name || '?').replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '♪');
  }
  function imgOrPlaceholder(src, name) {
    return src
      ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`
      : `<div class="placeholder" aria-hidden="true">${initials(name)}</div>`;
  }

  function countUp(el, to) {
    if (!el) return;
    const from = Number(el.dataset.value || 0);
    el.dataset.value = to;
    if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
    const start = performance.now();
    const dur = 900;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Balken nach dem Einfügen weich auf ihre Breite animieren
  function growBars(root, sel) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$(sel, root).forEach((b, i) => {
        b.style.transitionDelay = `${Math.min(i, 12) * 40}ms`;
        b.style.width = `${b.dataset.w}%`;
      });
    }));
  }

  // Segment-Controls mit gleitender Markierung
  function segmented(root, attr, current, onChange) {
    const buttons = $$('button', root);
    let pill = $('.seg-pill', root);
    if (!pill) { pill = document.createElement('span'); pill.className = 'seg-pill'; root.prepend(pill); }
    const select = (btn, animate = true) => {
      buttons.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      pill.style.transition = animate ? '' : 'none';
      pill.style.width = `${btn.offsetWidth}px`;
      pill.style.transform = `translateX(${btn.offsetLeft}px)`;
    };
    const initial = buttons.find((b) => b.dataset[attr] === current) || buttons[0];
    requestAnimationFrame(() => select(initial, false));
    buttons.forEach((b) => b.addEventListener('click', () => {
      if (b.getAttribute('aria-selected') === 'true') return;
      select(b);
      onChange(b.dataset[attr]);
    }));
    const realign = () => {
      const sel = buttons.find((b) => b.getAttribute('aria-selected') === 'true');
      if (sel) select(sel, false);
    };
    window.addEventListener('resize', realign);
    root.realign = realign;
    root.setValue = (v, animate = false) => { const b = buttons.find((x) => x.dataset[attr] === v); if (b) select(b, animate); };
  }

  // ================================================================ Chart.js
  // Diagrammfarben folgen der aktiven Farbwelt (CSS-Variablen aus styles.css)
  const COLORS = {
    // Kategoriale Reihenfolge (validiert): Blau, Orange, Aqua, Gelb, Magenta, Grün, Violett, Rot
    series: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
    other: '#4a524c',
  };
  function readThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    const ink = v('--ink-rgb') || '255, 255, 255';
    Object.assign(COLORS, {
      accent: v('--accent') || '#1ed760',
      accentRgb: (v('--accent-rgb') || '30, 215, 96').replace(/\s+/g, ''),
      accentHover: v('--accent-hover') || '#3be477',
      grid: `rgba(${ink}, 0.08)`,
      tick: v('--text-3'),
      text: v('--text'),
      text2: v('--text-2'),
      surface: v('--surface'),
      tooltipBg: v('--tooltip-bg'),
      border: `rgba(${ink}, 0.16)`,
    });
  }
  readThemeColors();
  const accentA = (a) => `rgba(${COLORS.accentRgb},${a})`;
  const charts = {};

  // Gestrichelte Durchschnittslinie mit Beschriftung
  const avgLinePlugin = {
    id: 'avgLine',
    afterDatasetsDraw(chart, _args, opts) {
      if (opts?.value == null || !Number.isFinite(opts.value) || opts.value <= 0) return;
      const { ctx, chartArea: { left, right }, scales: { y } } = chart;
      const yy = y.getPixelForValue(opts.value);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = COLORS.text2;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, yy);
      ctx.lineTo(right, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.font = "600 11px Inter, system-ui, sans-serif";
      const text = opts.label;
      const w = ctx.measureText(text).width + 10;
      ctx.fillStyle = COLORS.surface;
      ctx.fillRect(left, yy - 8, w, 16);
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, left + 5, yy);
      ctx.restore();
    },
  };

  function setupChartDefaults() {
    const C = window.Chart;
    C.defaults.font.family = "'Inter', system-ui, sans-serif";
    C.defaults.font.size = 11;
    C.defaults.locale = LOCALE;
    C.defaults.color = COLORS.tick;
    C.defaults.animation.duration = reduceMotion ? 0 : 800;
    C.defaults.animation.easing = 'easeOutQuart';
    C.defaults.maintainAspectRatio = false;
    C.defaults.plugins.legend.display = false;
    Object.assign(C.defaults.plugins.tooltip, {
      backgroundColor: COLORS.tooltipBg, borderColor: COLORS.border, borderWidth: 1,
      titleColor: COLORS.text, bodyColor: COLORS.text2, padding: 10, cornerRadius: 10,
      displayColors: false, titleFont: { weight: '650' }, caretSize: 0,
    });
  }

  // Farbwelt gewechselt (oder Test-Datum geändert) → Farben neu lesen, Diagramme frisch zeichnen, Events prüfen
  window.addEventListener('spotlfy:theme', () => {
    if (!window.Chart) return;
    readThemeColors();
    setupChartDefaults();
    Object.keys(charts).forEach((k) => { charts[k].destroy(); delete charts[k]; });
    if (state.panel) renderPanel(state.panel);
    renderThemeSettings();
    updateFestive();
    if (rec.data) renderRecordsCard(); // Staub hängt vom (Test-)Datum ab
  });

  const baseScales = (extra = {}) => ({
    x: { grid: { display: false }, border: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 16 } },
    y: { grid: { color: COLORS.grid }, border: { display: false }, beginAtZero: true, ticks: { precision: 0, maxTicksLimit: 5, padding: 8 } },
    ...extra,
  });

  function verticalGradient(ctx, area, rgb, top = 0.35) {
    const g = ctx.createLinearGradient(0, area.top, 0, area.bottom);
    g.addColorStop(0, `rgba(${rgb},${top})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    return g;
  }

  function upsertChart(key, canvas, config) {
    if (charts[key] && charts[key].canvas === canvas) {
      charts[key].data = config.data;
      charts[key].options = config.options;
      charts[key].update();
    } else {
      charts[key]?.destroy();
      charts[key] = new window.Chart(canvas, config);
    }
  }

  // ================================================================ Status
  async function loadStatus() {
    const s = await api('/api/status');
    state.account = s.account;
    state.spotify = s.spotify;
    state.status = s;
    // Einstellungen des Kontos gelten auf allen Geräten
    if (T && s.account.theme && s.account.theme !== T.mode()) T.setMode(s.account.theme);
    if (T && typeof s.account.glass === 'boolean' && s.account.glass !== T.glass()) T.setGlass(s.account.glass);
    if (s.account.lang && s.account.lang !== I.lang) {
      I.setLang(s.account.lang);
      location.reload();
      return s;
    }
    if (!s.account.lang) postJSON('/api/me/settings', { lang: I.lang }).catch(() => {});
    const sp = s.spotify;
    $('#auth-banner').hidden = !sp?.auth_expired;
    $('#user-line').textContent = sp?.display_name && sp.display_name !== s.account.username
      ? `${s.account.username} · ${sp.display_name}` : s.account.username;
    // Profil-Button oben rechts: eigenes Bild, sonst Spotify-Bild, sonst Initiale
    paintAvatars();
    $('#admin-tab').hidden = !s.account.is_admin;
    const al = $('#admin-link'); if (al) al.hidden = !s.account.is_admin;
    renderProfile(s);
    updateFestive();
    maybeShowTour();
    maybeShowNews();
    renderNotices();
    renderWrappedPromo();
    renderWrappedEntry();
    try { renderAdventEntry(); } catch { /* Kalender noch nicht bereit */ }
    startNowPlaying();
    return s;
  }

  // ================================================================ Darstellung (Hell/Dunkel/System/Jahreszeit)
  function seasonText() {
    const date = T.effectiveDate();
    const key = T.seasonOf(date);
    const info = T.SEASONS[key];
    const next = T.SEASONS[info.next];
    const end = T.seasonEnd(key, date);
    end.setDate(end.getDate() + 1);
    return t('season.text', {
      name: t(`season.${key}`), icon: info.icon, next: t(`season.${info.next}`), nicon: next.icon, date: longDate.format(end),
    });
  }

  function renderThemeSettings() {
    if (!T) return;
    const mode = T.mode();
    $$('#theme-picker [data-theme-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeMode === mode)));
    const override = T.seasonDate();
    const hints = {
      system: esc(t('theme.hint.system', { x: t(T.resolve('system') === 'light' ? 'theme.word.light' : 'theme.word.dark') })),
      light: esc(t('theme.hint.light')),
      dark: esc(t('theme.hint.dark')),
      season: t('theme.hint.season', { s: seasonText() }),
    };
    $('#theme-hint').innerHTML = hints[mode] || '';
    // Admin-Tester
    const input = $('#season-date');
    if (input) {
      if (document.activeElement !== input) input.value = override || '';
      const ev = activeEvent(T.effectiveDate());
      $('#season-status').innerHTML = [
        esc(t(override ? 'admin.testActive' : 'admin.todayApplies')),
        t('admin.seasonShows', { s: seasonText() }),
        esc(t('admin.festiveShows', { e: ev ? `${FEST[ev].deco} ${t(`fest.${ev}`)}` : t('admin.noEvent') })),
        mode !== 'season' ? `<b>${esc(t('admin.modeNote'))}</b>` : '',
        state.account && state.account.festive === false ? `<b>${esc(t('admin.festiveOffNote'))}</b>` : '',
      ].filter(Boolean).join(' · ');
    }
  }

  async function saveSettings(body) {
    try {
      await postJSON('/api/me/settings', body);
      return true;
    } catch (err) {
      toast(t('toast.settingsFailed', { e: errMsg(err) }), true);
      return false;
    }
  }

  async function chooseTheme(mode) {
    smoothSwap(() => T.setMode(mode), 'fade');
    await saveSettings({ theme: mode });
  }

  async function previewDate(iso, { forceSeason = false } = {}) {
    T.setSeasonDate(iso);
    if (forceSeason && T.mode() !== 'season') await chooseTheme('season');
    renderThemeSettings();
    updateFestive({ burst: true });
  }

  function renderLangPicker() {
    $('#lang-picker').innerHTML = I.LANGS.map((l) =>
      `<button type="button" role="radio" aria-checked="${l === I.lang}" data-lang="${l}"><b>${l.toUpperCase()}</b> ${esc(I.NAMES[l])}</button>`).join('');
  }

  async function chooseLang(l) {
    if (l === I.lang) return;
    I.setLang(l);
    await saveSettings({ lang: l });
    location.reload(); // Formate (Datum, Zahlen) und alle Texte neu aufbauen
  }

  // ================================================================ Profilbild: hochladen, zuschneiden, entfernen
  // Das Bild wird im Browser auf 320×320 zugeschnitten und verkleinert – hochgeladen werden nur wenige KB.
  const avEdit = { img: null, url: null, zoom: 1, x: 0, y: 0, drag: null };
  const myAvatar = () => state.account?.avatar_url || state.spotify?.avatar_url || null;

  function paintAvatars() {
    const url = myAvatar();
    const name = state.account?.username || '?';
    const avatar = $('#avatar');
    const initialsEl = $('#avatar-initials');
    if (url) {
      if (avatar.getAttribute('src') !== url) {
        avatar.classList.add('av-fade');
        avatar.onload = () => avatar.classList.remove('av-fade');
        avatar.src = url;
      }
      avatar.hidden = false;
      initialsEl.textContent = '';
    } else {
      avatar.hidden = true;
      avatar.removeAttribute('src');
      initialsEl.textContent = (name[0] || '?').toUpperCase();
    }
    const av = $('#profile-avatar');
    if (av) {
      av.innerHTML = `${url ? `<img src="${esc(url)}" alt="" referrerpolicy="no-referrer" />` : `<span>${esc((name[0] || '?').toUpperCase())}</span>`}
        <span class="av-edit" aria-hidden="true">📷</span>`;
      av.setAttribute('aria-label', t('avatar.change'));
      av.title = t('avatar.change');
    }
    const rm = $('#avatar-remove');
    if (rm) rm.hidden = !state.account?.custom_avatar;
  }

  function openAvatarPicker(camera = false) {
    const inp = $(camera ? '#avatar-camera' : '#avatar-file');
    inp.value = '';
    inp.click();
  }

  // Vorlagen: Emoji auf Farbverlauf, im Browser gezeichnet und wie ein Foto gespeichert
  const AV_PRESETS = [
    ['🎧', '#1db954', '#0b3d2a'], ['🎸', '#ff7a59', '#b3223a'], ['🎹', '#7b2ff7', '#2a0e5c'], ['🎤', '#ff4fa3', '#6b1446'],
    ['🥁', '#f5c542', '#a35a00'], ['🎷', '#35d7ff', '#0b4a7a'], ['💿', '#c49bff', '#3a2a7a'], ['🦊', '#ff9a3c', '#7a2e0b'],
    ['🐼', '#9aa4b2', '#2b313b'], ['🌙', '#4b6cff', '#10163d'], ['🔥', '#ff5a36', '#5c0f06'], ['🌸', '#ff9ac9', '#b8336a'],
  ];
  function presetDataUrl([emoji, c1, c2], size = 320) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    const r = ctx.createRadialGradient(size * 0.3, size * 0.2, 0, size * 0.3, size * 0.2, size * 0.8);
    r.addColorStop(0, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r; ctx.fillRect(0, 0, size, size);
    ctx.font = `${Math.round(size * 0.5)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = size * 0.06; ctx.shadowOffsetY = size * 0.02;
    ctx.fillText(emoji, size / 2, size / 2 + size * 0.03);
    let data = c.toDataURL('image/webp', 0.9);
    if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/jpeg', 0.9);
    return data;
  }

  function openAvatarMenu() {
    const dlg = $('#avatar-menu');
    const url = myAvatar();
    const name = state.account?.username || '?';
    const touch = matchMedia('(pointer: coarse)').matches;
    $('#avatar-menu-body').innerHTML = `${CLOSE_BTN()}
      <div class="am-head">
        <div class="am-current">${url ? `<img src="${esc(url)}" alt="" referrerpolicy="no-referrer" />` : `<span>${esc((name[0] || '?').toUpperCase())}</span>`}</div>
        <h2 id="avatar-menu-title">${esc(t('avatar.menuTitle'))}</h2>
      </div>
      <div class="am-actions">
        <button type="button" class="am-btn" data-am="gallery"><span>🖼️</span><b>${esc(t('avatar.fromGallery'))}</b></button>
        ${touch ? `<button type="button" class="am-btn" data-am="camera"><span>📷</span><b>${esc(t('avatar.takePhoto'))}</b></button>` : ''}
        ${state.account?.custom_avatar ? `<button type="button" class="am-btn danger" data-am="remove"><span>🗑️</span><b>${esc(t(state.spotify?.avatar_url ? 'avatar.useSpotify' : 'avatar.useInitial'))}</b></button>` : ''}
      </div>
      <p class="am-sub">${esc(t('avatar.presets'))}</p>
      <div class="am-presets">${AV_PRESETS.map((pr, i) => `<button type="button" class="am-preset" data-am-preset="${i}" style="--c1:${pr[1]};--c2:${pr[2]};--i:${i}" aria-label="${esc(t('avatar.preset'))} ${pr[0]}"><span>${pr[0]}</span></button>`).join('')}</div>`;
    if (!dlg.open) dlg.showModal();
  }

  async function savePreset(i, btn) {
    const data = presetDataUrl(AV_PRESETS[i]);
    btn?.classList.add('busy');
    try {
      const r = await postJSON('/api/me/avatar', { image: data });
      state.account.avatar_url = r.avatar_url;
      state.account.custom_avatar = true;
      $('#avatar-menu').close();
      paintAvatars();
      $('#profile-avatar')?.classList.add('av-pop');
      setTimeout(() => $('#profile-avatar')?.classList.remove('av-pop'), 700);
      toast(t('avatar.saved'));
      fr.data = null;
    } catch (err) { toast(errMsg(err), true); btn?.classList.remove('busy'); }
  }

  async function loadAvatarFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name)) { toast(t('avatar.invalid'), true); return; }
    if (file.size > 25 * 1024 * 1024) { toast(t('avatar.tooBig'), true); return; }
    // als data:-URL lesen (die Sicherheitsregeln der Seite erlauben keine blob:-Bilder)
    const dataUrl = await new Promise((res, rej) => { const fr2 = new FileReader(); fr2.onload = () => res(fr2.result); fr2.onerror = rej; fr2.readAsDataURL(file); }).catch(() => null);
    if (!dataUrl) { toast(t('avatar.invalid'), true); return; }
    avEdit.url = null;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      Object.assign(avEdit, { img, zoom: 1, x: 0, y: 0 });
      const dlg = $('#avatar-dialog');
      $('#avatar-zoom').value = '1';
      if (!dlg.open) dlg.showModal();
      drawAvatarPreview();
    };
    img.onerror = () => toast(t('avatar.invalid'), true);
    img.src = dataUrl;
  }

  // Ausschnitt berechnen: Bild füllt den Kreis immer ganz aus (cover), Zoom und Verschieben darin
  function avatarCrop(size) {
    const { img, zoom } = avEdit;
    const base = size / Math.min(img.naturalWidth, img.naturalHeight);
    const s = base * zoom;
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    const maxX = (w - size) / 2;
    const maxY = (h - size) / 2;
    avEdit.x = Math.max(-maxX, Math.min(maxX, avEdit.x));
    avEdit.y = Math.max(-maxY, Math.min(maxY, avEdit.y));
    return { s, w, h, dx: (size - w) / 2 + avEdit.x, dy: (size - h) / 2 + avEdit.y };
  }

  function drawAvatarPreview() {
    const c = $('#avatar-canvas');
    if (!c || !avEdit.img) return;
    const size = c.width;
    const ctx = c.getContext('2d');
    const { w, h, dx, dy } = avatarCrop(size);
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(avEdit.img, dx, dy, w, h);
  }

  async function saveAvatar() {
    const btn = $('#avatar-save');
    const out = document.createElement('canvas');
    out.width = out.height = 320;
    const prev = $('#avatar-canvas');
    // gleiche Bildaufteilung wie in der Vorschau, nur in 320 px
    const k = 320 / prev.width;
    const save = { x: avEdit.x, y: avEdit.y };
    avEdit.x *= k; avEdit.y *= k;
    const { w, h, dx, dy } = avatarCrop(320);
    Object.assign(avEdit, save);
    const ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(avEdit.img, dx, dy, w, h);
    let data = out.toDataURL('image/webp', 0.86);
    if (!data.startsWith('data:image/webp')) data = out.toDataURL('image/jpeg', 0.88); // Safari kann kein WebP erzeugen
    btn.disabled = true;
    try {
      const r = await postJSON('/api/me/avatar', { image: data });
      state.account.avatar_url = r.avatar_url;
      state.account.custom_avatar = true;
      $('#avatar-dialog').close();
      paintAvatars();
      toast(t('avatar.saved'));
      fr.data = null; // Freundesliste mit neuem Bild laden
    } catch (err) {
      toast(errMsg(err), true);
    } finally {
      btn.disabled = false;
    }
  }

  async function removeAvatar() {
    try {
      const r = await api('/api/me/avatar', { method: 'DELETE' });
      state.account.avatar_url = r.avatar_url;
      state.account.custom_avatar = false;
      paintAvatars();
      toast(t('avatar.removed'));
    } catch (err) { toast(errMsg(err), true); }
  }

  function bindAvatar() {
    $('#profile-avatar')?.addEventListener('click', openAvatarMenu);
    $('#avatar-change')?.addEventListener('click', openAvatarMenu);
    $('#avatar-camera')?.addEventListener('change', (e) => loadAvatarFile(e.target.files?.[0]));
    $('#avatar-menu')?.addEventListener('click', (e) => {
      const a = e.target.closest('[data-am]');
      if (a) {
        const what = a.dataset.am;
        $('#avatar-menu').close();
        if (what === 'gallery') openAvatarPicker();
        else if (what === 'camera') openAvatarPicker(true);
        else if (what === 'remove') removeAvatar();
        return;
      }
      const pr = e.target.closest('[data-am-preset]');
      if (pr) { savePreset(Number(pr.dataset.amPreset), pr); return; }
      if (e.target === e.currentTarget) e.currentTarget.close();
    });
    $('#avatar-remove')?.addEventListener('click', () => { if (confirm(t('avatar.removeConfirm'))) removeAvatar(); });
    $('#avatar-file')?.addEventListener('change', (e) => loadAvatarFile(e.target.files?.[0]));
    $('#avatar-zoom')?.addEventListener('input', (e) => { avEdit.zoom = Number(e.target.value); drawAvatarPreview(); });
    $('#avatar-save')?.addEventListener('click', saveAvatar);
    $('#avatar-other')?.addEventListener('click', () => openAvatarPicker());
    const c = $('#avatar-canvas');
    if (!c) return;
    // Verschieben mit Finger/Maus, Zoomen mit Mausrad oder zwei Fingern
    const pts = new Map();
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); avEdit.drag = { x: e.clientX, y: e.clientY, ox: avEdit.x, oy: avEdit.y, pinch: null }; });
    c.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId) || !avEdit.drag) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const scale = c.width / c.getBoundingClientRect().width;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (!avEdit.drag.pinch) avEdit.drag.pinch = { dist, zoom: avEdit.zoom };
        avEdit.zoom = Math.max(1, Math.min(4, avEdit.drag.pinch.zoom * (dist / avEdit.drag.pinch.dist)));
        $('#avatar-zoom').value = String(avEdit.zoom);
      } else {
        avEdit.x = avEdit.drag.ox + (e.clientX - avEdit.drag.x) * scale;
        avEdit.y = avEdit.drag.oy + (e.clientY - avEdit.drag.y) * scale;
      }
      drawAvatarPreview();
    });
    const end = (e) => { pts.delete(e.pointerId); if (!pts.size) avEdit.drag = null; };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      avEdit.zoom = Math.max(1, Math.min(4, avEdit.zoom * (e.deltaY < 0 ? 1.08 : 0.92)));
      $('#avatar-zoom').value = String(avEdit.zoom);
      drawAvatarPreview();
    }, { passive: false });
    $('#avatar-dialog').addEventListener('close', () => { avEdit.img = null; });
  }

  // ================================================================ Sanfte Übergänge
  // Bereichswechsel gleiten (View Transitions, Richtung je nach Tab-Reihenfolge); Dialoge blenden weich
  // ein UND aus; Hinweise gleiten weg statt zu verschwinden.
  const canVT = typeof document.startViewTransition === 'function';
  function smoothSwap(update, dir) {
    // Bereichswechsel: kein Foto der ganzen Seite (teuer auf dem Handy) – der neue Inhalt gleitet nur leicht
    // herein; das läuft komplett auf der Grafikkarte (transform + opacity).
    if (dir !== 'fade') {
      update();
      if (reduceMotion || document.hidden) return;
      const el = $('.container');
      if (!el?.animate) return;
      const dx = dir === 'fwd' ? 22 : dir === 'back' ? -22 : 0;
      el.getAnimations?.().forEach((a) => a.cancel());
      el.animate([{ opacity: 0.001, transform: `translate3d(${dx}px, ${dx ? 0 : 8}px, 0)` }, { opacity: 1, transform: 'none' }],
        { duration: 280, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' });
      return;
    }
    if (!canVT || reduceMotion || document.hidden) { update(); return; }
    document.documentElement.dataset.vtDir = dir || 'none';
    try {
      const vt = document.startViewTransition(update);
      vt.finished.finally(() => { delete document.documentElement.dataset.vtDir; });
    } catch { update(); }
  }

  (function smoothDialogs() {
    const P = HTMLDialogElement.prototype;
    const close = P.close;
    const showModal = P.showModal;
    P.close = function (v) {
      if (!this.open || reduceMotion || this.id === 'story' || this.classList.contains('dlg-closing')) return close.call(this, v);
      this.classList.add('dlg-closing');
      clearTimeout(this._dlgT);
      this._dlgT = setTimeout(() => { this.classList.remove('dlg-closing'); if (this.open) close.call(this, v); }, 210);
    };
    P.showModal = function () {
      if (this.classList.contains('dlg-closing')) { clearTimeout(this._dlgT); this.classList.remove('dlg-closing'); if (this.open) close.call(this); }
      return showModal.call(this);
    };
    // Esc: ebenfalls weich schließen
    document.addEventListener('cancel', (e) => {
      const d = e.target;
      if (d instanceof HTMLDialogElement && d.id !== 'story' && !reduceMotion) { e.preventDefault(); d.close(); }
    }, true);
  })();

  // ================================================================ Profil
  function renderProfile(s) {
    renderThemeSettings();
    renderLangPicker();
    const sp = s.spotify;
    const acc = s.account;
    paintAvatars();
    $('#profile-name').innerHTML = `${esc(acc.username)}${acc.is_admin ? ` <span class="tag tag-admin">${esc(t('role.admin'))}</span>` : ''}`;
    $('#profile-sub').textContent = [sp?.display_name, sp?.email].filter(Boolean).join(' · ') || t('profile.notConnectedSub');

    const row = (k, v) => `<dt>${esc(t(k))}</dt><dd>${v}</dd>`;
    const spRows = sp
      ? [
          row('status.label', sp.auth_expired
            ? `<span class="status-dot bad"></span>${esc(t('status.expired'))}`
            : `<span class="status-dot ok"></span>${esc(t('status.connected'))}`),
          row('profile.spotifyName', esc(sp.display_name || '–')),
          row('profile.email', esc(sp.email || '–')),
          row('profile.spotifyId', `<code>${esc(sp.id)}</code>`),
          sp.product ? row('profile.plan', esc(sp.product)) : '',
          sp.country ? row('profile.country', esc(sp.country)) : '',
        ]
      : [row('status.label', `<span class="status-dot bad"></span>${esc(t('status.notConnected'))}`)];
    $('#profile-spotify').innerHTML = spRows.join('');
    $('#profile-spotify-actions').innerHTML = sp
      ? `${sp.auth_expired ? `<a class="btn btn-primary" href="/auth/login">${esc(t('btn.reconnect'))}</a>` : ''}
         <button class="btn btn-ghost" data-action="disconnect" type="button">${esc(t('btn.disconnect'))}</button>`
      : `<a class="btn btn-primary" href="/auth/login">${esc(t('btn.connectSpotify'))}</a>`;

    if (sp && s.counts) {
      const job = s.jobs?.recently_played;
      const pending = s.counts.tracks_pending || 0;
      $('#profile-data').innerHTML = [
        row('profile.savedPlays', fmt(s.counts.plays)),
        row('profile.imported', fmt(s.counts.imported)),
        row('profile.snapshots', fmt(s.snapshots?.days)),
        row('profile.lastSync', job
          ? `<span class="status-dot ${job.ok ? 'ok' : 'bad'}"></span>${job.ok ? '' : `${esc(t('profile.failed'))} · `}${esc(relTime(job.finished_at))}`
          : '–'),
        row('profile.autoSync', esc(t('profile.every30'))),
        pending ? row('profile.waitingCovers', `${esc(tn('day.songs', pending, { n: fmt(pending) }))}${s.covers?.loading
          ? ` · <span class="covers-busy">${esc(t('covers.loading'))}</span>`
          : ` · <button type="button" class="link-btn inline" data-load-covers>${esc(t('covers.loadNow'))}</button>`}`) : '',
      ].join('');
    } else {
      $('#profile-data').innerHTML = row('profile.dataLabel', esc(t('profile.noData')));
    }
    $('#profile-data-actions').hidden = !sp;

    $('#profile-account').innerHTML = [
      row('account.username', esc(acc.username)),
      row('account.role', esc(t(acc.is_admin ? 'role.admin' : 'role.user'))),
      acc.created_at ? row('account.since', esc(dateFmtYear.format(new Date(acc.created_at)))) : '',
    ].join('');
    const bInput = $('#birthday-input');
    if (document.activeElement !== bInput) bInput.value = acc.birthday || '';
    bInput.max = isoDay(new Date());
    $('#birthday-clear').hidden = !acc.birthday;

    $('#festive-switch').setAttribute('aria-checked', String(acc.festive !== false));
    $('#glass-switch').setAttribute('aria-checked', String(Boolean(T?.glass())));
    renderFestiveHint();
  }

  // ================================================================ Daten laden
  let dashSeq = 0;
  async function loadDashboard() {
    const view = $('#view-stats');
    if (!state.dashboard) showDashboardSkeleton(); else view.classList.add('is-refreshing');
    const seq = ++dashSeq;
    loadBar.start();
    try {
      const d = await api(`/api/dashboard?range=${state.range}`);
      if (seq !== dashSeq) return; // schneller Zeitraumwechsel: nur die letzte Antwort zählt
      state.dashboard = d;
      view.classList.remove('is-loading', 'is-refreshing');
      renderPanel(state.panel);
      renderRibbon();
    } catch (err) {
      view.classList.remove('is-loading', 'is-refreshing');
      if (err.message !== 'unauthorized' && err.code !== 'NOT_CONNECTED') toast(t('toast.loadFailed', { e: errMsg(err) }), true);
    } finally {
      loadBar.done();
    }
  }

  // ================================================================ Flüssigkeit: Animationen nur, wo man hinsieht
  // Karten außerhalb des Bildschirms halten ihre Dauer-Animationen an (Glanz, Wackeln, drehende Platten …).
  function bindOffscreenPause() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('anim-off', !e.isIntersecting)), { rootMargin: '120px 0px' });
    const seen = new WeakSet();
    const scan = () => $$('.card, .cabinet, .cdrack, .store').forEach((el) => { if (!seen.has(el)) { seen.add(el); io.observe(el); } });
    scan();
    new MutationObserver(() => { clearTimeout(scan.t); scan.t = setTimeout(scan, 200); }).observe(document.body, { childList: true, subtree: true });
  }

  // ================================================================ Zurück-Taste (Handy/Browser): Schritt für Schritt
  // Jeder Schritt (Bereich, Unter-Reiter, Laden → Tisch/Studio) ist ein Eintrag im Browser-Verlauf; offene
  // Fenster und angehobene Platten ebenfalls. Zurück stellt den vorherigen Stand wieder her bzw. schließt das
  // Fenster. Der unterste Eintrag ist immer die Startseite – erst das nächste Zurück verlässt die App.
  const nav = { ready: false, restoring: false, ignore: 0 };
  const navSnap = () => {
    const s = { panel: state.panel };
    if (state.panel === 'records') {
      s.tab = rec.tab || 'collection';
      if (s.tab === 'shop') { s.view = rec.store?.view || 'room'; if (s.view === 'studio' && rec.studio?.mode) s.studio = rec.studio.mode; }
    }
    return s;
  };
  const navKey = (s) => (s ? [s.panel, s.tab || '', s.view || '', s.studio || ''].join('|') : '');
  const overlayOpen = (o) => (o === 'lift' ? Boolean($('.store-lift')) : o === 'turntable' ? Boolean($('#turntable.on')) : o === 'gsearch' ? Boolean($('#gsearch.on')) : Boolean(document.getElementById(o)?.open));

  // nach jeder Änderung aufrufen: legt bei neuem Stand einen Verlaufseintrag an
  function navSync() {
    if (!nav.ready) return;
    const cur = window.history.state;
    const s = navSnap();
    if (cur?.overlay && !overlayOpen(cur.overlay)) {
      // Fenster ist ohne Zurück zugegangen (z. B. Wechsel im Laden) → Eintrag ersetzen
      window.history.replaceState({ ...cur, overlay: null, s }, '');
      return;
    }
    if (cur?.overlay) return;
    if (navKey(s) === navKey(cur?.s)) return;
    if (nav.restoring) { window.history.replaceState({ ...cur, s }, ''); return; }
    // In-App-Zurück (z. B. „Zurück in den Laden“) entspricht dem vorherigen Eintrag → im Verlauf zurückgehen
    if (cur?.prev && navKey(s) === navKey(cur.prev) && cur.n > 0) { nav.ignore += 1; window.history.back(); return; }
    window.history.pushState({ n: (cur?.n || 0) + 1, s, prev: cur?.s || null }, '');
  }

  function navOverlayOpened(id) {
    if (!nav.ready) return;
    const cur = window.history.state;
    if (cur?.overlay === id) return;
    window.history.pushState({ n: (cur?.n || 0) + 1, s: navSnap(), prev: cur?.s || null, overlay: id }, '');
  }
  function navOverlayClosed(id, viaBack) {
    if (!nav.ready || viaBack) return;
    if (window.history.state?.overlay === id) { nav.ignore += 1; window.history.back(); }
  }

  function navRestore(s) {
    if (!s) return;
    nav.restoring = true;
    try {
      if (s.panel !== 'records') {
        if (s.panel !== state.panel) showPanel(s.panel);
      } else {
        studioStopAudio?.();
        stopRecordSong?.(true);
        $('.store-lift')?.remove();
        rec.tab = s.tab || 'collection';
        if (rec.tab === 'shop') {
          rec.store = { view: s.view || 'room', entered: true };
          rec.studio.mode = s.view === 'studio' ? (s.studio || null) : null;
        }
        if (state.panel !== 'records') showPanel('records'); else { renderRecords(); window.scrollTo({ top: 0, behavior: 'auto' }); }
      }
    } finally { nav.restoring = false; }
  }

  function bindBackButton() {
    window.history.replaceState({ n: 0, s: { panel: 'overview' }, prev: null }, '');
    nav.ready = true;
    if (state.panel !== 'overview') navSync();
    // Fenster (Dialoge) bekommen einen eigenen Eintrag – Zurück schließt sie
    const P = HTMLDialogElement.prototype;
    const showModal = P.showModal;
    P.showModal = function () { const r = showModal.call(this); if (this.id) navOverlayOpened(this.id); return r; };
    document.addEventListener('close', (e) => {
      const d = e.target;
      if (!(d instanceof HTMLDialogElement) || !d.id) return;
      const viaBack = d._navBack; d._navBack = false;
      navOverlayClosed(d.id, viaBack);
    }, true);
    window.addEventListener('popstate', (e) => {
      if (nav.ignore > 0) { nav.ignore -= 1; return; }
      // 1) Offenes Fenster / angehobene Platte schließen
      const dlg = [...document.querySelectorAll('dialog[open]')].pop();
      if (dlg) { dlg._navBack = true; dlg.close(); return; }
      if ($('.store-lift')) { storePut(true); return; }
      if ($('#turntable.on')) { closeTurntable(true); return; }
      if ($('#gsearch.on')) { closeGlobalSearch(true); return; }
      // 2) vorherigen Stand wiederherstellen (unterster Eintrag = Startseite)
      navRestore(e.state?.s || { panel: 'overview' });
    });
  }

  // ================================================================ Kopfleiste: beim Runterscrollen weg, beim Hochscrollen zurück
  function bindAutoHideTopbar() {
    const bar = $('.topbar');
    if (!bar) return;
    let lastY = window.scrollY; let acc = 0; let ticking = false;
    const set = (hide) => { if (bar.classList.contains('tb-hidden') !== hide) bar.classList.toggle('tb-hidden', hide); };
    const update = () => {
      ticking = false;
      const y = Math.max(0, window.scrollY);
      const dy = y - lastY; lastY = y;
      bar.classList.toggle('tb-scrolled', y > 4);
      if (y <= bar.offsetHeight) { set(false); acc = 0; return; }   // ganz oben: immer sichtbar
      if (document.querySelector('dialog[open]')) return;
      // kleine Zitterbewegungen ignorieren: erst ab ein paar Pixeln in eine Richtung reagieren
      acc = Math.sign(dy) === Math.sign(acc) ? acc + dy : dy;
      if (acc > 14) set(true);
      else if (acc < -8) set(false);
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    // Fokus in der Kopfleiste (Tastatur) → einblenden
    bar.addEventListener('focusin', () => set(false));
  }

  // ================================================================ Runterziehen zum Aktualisieren
  // Eigene Version statt des Browser-Kreises: eine Schallplatte gleitet herunter und dreht sich mit dem Finger;
  // ab der Schwelle leuchtet das Label, beim Loslassen dreht sie sich, bis alles neu geladen ist.
  function bindPullToRefresh() {
    const el = $('#ptr');
    if (!el || !('ontouchstart' in window)) return;
    const MAX = 130; const TH = 78;
    let y0 = null; let x0 = 0; let dist = 0; let busy = false; let active = false;
    const blocked = (target) => {
      if (busy || window.scrollY > 0 || document.querySelector('dialog[open], .story.open, .store-lift')) return true;
      for (let n = target; n && n !== document.body; n = n.parentElement) {
        if (n.scrollTop > 0) return true;
        if (n.matches?.('input, textarea, select, [contenteditable], .story')) return true;
      }
      return false;
    };
    const paint = () => {
      const p = Math.min(1, dist / TH);
      el.style.setProperty('--y', `${dist}px`);
      el.style.setProperty('--p', p.toFixed(3));
      el.style.setProperty('--r', `${dist * 3}deg`);
      el.classList.toggle('armed', dist >= TH);
    };
    document.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || blocked(e.target)) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dist = 0; active = false;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (y0 == null) return;
      const dy = e.touches[0].clientY - y0;
      const dx = Math.abs(e.touches[0].clientX - x0);
      if (!active) {
        if (dy < 8 || dx > dy || window.scrollY > 0) { if (dy < 0 || dx > 12) y0 = null; return; }
        active = true; el.classList.add('pulling'); el.classList.remove('back', 'spin');
      }
      const was = dist >= TH;
      dist = Math.min(MAX, (dy - 8) * 0.55);
      if (!was && dist >= TH) navigator.vibrate?.(8);
      paint();
    }, { passive: true });
    const end = async () => {
      if (y0 == null) return;
      y0 = null;
      if (!active) return;
      active = false;
      el.classList.remove('pulling');
      if (dist < TH) { dist = 0; el.classList.add('back'); paint(); return; }
      busy = true; dist = 64; paint(); el.classList.add('spin');
      try { await refreshAll(); } finally {
        el.classList.add('back'); el.classList.remove('spin', 'armed'); dist = 0; paint();
        setTimeout(() => { busy = false; }, 400);
      }
    };
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', end, { passive: true });
  }
  async function loadTrends() {
    $('#trend-chart').parentElement.classList.add('loading');
    try {
      state.trends = await api('/api/trends');
      if (state.panel === 'trends') renderTrends();
    } catch (err) {
      if (err.message !== 'unauthorized' && err.code !== 'NOT_CONNECTED') toast(t('toast.loadFailed', { e: errMsg(err) }), true);
    }
  }
  async function loadRanking() {
    if (!state.ranking) $('#rank-list').innerHTML = skRows(6);
    $('#rank-chart').parentElement.classList.add('loading');
    try {
      state.ranking = await api(`/api/spotify-top?kind=${state.rankKind}&range=${state.rankRange}`);
      if (state.panel === 'trends') renderRanking();
    } catch (err) {
      if (err.message !== 'unauthorized' && err.code !== 'NOT_CONNECTED') toast(t('toast.loadFailed', { e: errMsg(err) }), true);
    }
  }

  function renderPanel(panel) {
    const d = state.dashboard;
    if (panel === 'trends') {
      if (state.trends) renderTrends(); else loadTrends();
      if (state.ranking) renderRanking(); else loadRanking();
      decoratePanel(panel);
      return;
    }
    if (panel === 'playlists') { if (pls.list) renderPlaylists(); else loadPlaylists(); return; }
    if (panel === 'admin') { renderThemeSettings(); renderEventButtons(); return loadAdmin(); }
    if (panel === 'profile') { if (state.status) renderProfile(state.status); decoratePanel(panel); return; }
    if (panel === 'history') { if (history.days.length) renderHistory(); else loadHistory(true); return; }
    if (panel === 'wrapped') { if (wr.data) renderWrapped(); else loadWrapped(); return; }
    if (panel === 'friends') { if (fr.data) renderFriends(); loadFriends(); return; }
    if (panel === 'records') { renderRecords(); return; }
    if (!d) return;
    if (panel === 'overview') {
      if (rec.data) renderRecordsCard();
      renderKpis(d.overview, d.timeline.daily);
      renderInsights(d);
      renderTimeline();
      renderRankBars($('#overview-artists'), d.topArtists.slice(0, 5), 'artist');
      renderRankBars($('#overview-tracks'), d.topTracks.slice(0, 5), 'track');
    } else if (panel === 'top') {
      renderPodium(d.topArtists.slice(0, 3));
      renderRankBars($('#top-artists'), d.topArtists.slice(3, 20), 'artist', 3, d.topArtists[0]?.minutes);
      renderRankBars($('#top-tracks'), d.topTracks.slice(0, 20), 'track');
    } else if (panel === 'times') {
      renderTimeInsights(d.heatmap);
      renderHeatmap(d.heatmap);
      renderHourCharts(d.heatmap);
    } else if (panel === 'genres') {
      renderGenres(d.genres);
    }
    decoratePanel(panel);
  }

  // ================================================================ Übersicht
  function renderKpis(o, daily) {
    for (const key of ['minutes', 'avgMinutesPerDay', 'plays', 'artists', 'tracks']) {
      countUp($(`[data-kpi="${key}"]`), o[key]);
    }
    const sub = $('[data-kpi-sub="minutes"]');
    if (o.previousMinutes) {
      const pct = ((o.minutes - o.previousMinutes) / o.previousMinutes) * 100;
      const cls = pct >= 0 ? 'up' : 'down';
      sub.innerHTML = `<span class="delta ${cls}">${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(0)} %</span> ${esc(t('kpi.vsPrev'))}`;
    } else {
      sub.textContent = t('kpi.hours', { n: fmt(o.minutes / 60) });
    }
    $('[data-kpi-sub="activeDays"]').textContent = t('kpi.onDays', { n: fmt(o.activeDays) });
    $('[data-kpi-sub="newArtists"]').textContent = o.newArtists != null ? t('kpi.newOf', { n: fmt(o.newArtists) }) : t('kpi.different');
    renderSparkline(daily);
  }

  function renderSparkline(daily) {
    const svg = $('#sparkline');
    const days = RANGE_DAYS[state.range] || 365;
    let vals = daily.slice(-days).map((r) => r.minutes);
    if (vals.length > 60) { // auf Wochen verdichten, damit die Linie ruhig bleibt
      const w = [];
      for (let i = 0; i < vals.length; i += 7) w.push(vals.slice(i, i + 7).reduce((a, b) => a + b, 0));
      vals = w;
    }
    if (vals.length < 2) { svg.innerHTML = ''; return; }
    const max = Math.max(1, ...vals);
    const pts = vals.map((v, i) => [(i / (vals.length - 1)) * 120, 30 - (v / max) * 26]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
    svg.innerHTML = `<defs><linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${COLORS.accent}" stop-opacity="0.35"/><stop offset="1" stop-color="${COLORS.accent}" stop-opacity="0"/></linearGradient></defs>
      <path class="area" d="${line}L120,32L0,32Z"/><path class="line" d="${line}"/>`;
  }

  const ICONS = {
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3-1-3 0-6 0-8z"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></svg>',
  };
  const insight = (icon, labelKey, value, sub = '', subBlock = false) =>
    `<div class="insight"><div class="insight-icon">${ICONS[icon]}</div>
      <div class="insight-label">${esc(t(labelKey))}</div>
      <div class="insight-value" title="${esc(value)}">${esc(value)}${sub ? ` <small${subBlock ? ' class="insight-sub"' : ''}>${esc(sub)}</small>` : ''}</div></div>`;

  function peakOf(grid) {
    let best = { d: 0, h: 0, v: -1 };
    grid.forEach((row, d) => row.forEach((v, h) => { if (v > best.v) best = { d, h, v }; }));
    return best;
  }

  function longestStreak(daily) {
    let best = 0;
    let cur = 0;
    for (const r of daily) { cur = r.minutes > 0 ? cur + 1 : 0; best = Math.max(best, cur); }
    return best;
  }

  const genreName = (g) => (I.D[`genre.${g}`] ? t(`genre.${g}`) : g);

  function renderInsights(d) {
    const days = RANGE_DAYS[state.range] || 365;
    const daily = d.timeline.daily.slice(-days);
    const peak = peakOf(d.heatmap);
    const bestDay = daily.reduce((a, r) => (r.minutes > (a?.minutes ?? -1) ? r : a), null);
    // längste Serie über den ganzen Verlauf (nicht nur im gewählten Zeitraum und nicht die aktuelle)
    const best = d.overview.bestStreak;
    const streak = best ? best.len : longestStreak(daily);
    // aktuelle / längste Serie – ist die aktuelle Serie zugleich der Rekord, nur eine Zahl
    const now = d.overview.currentStreak ?? 0;
    const streakTile = now >= streak && now > 0
      ? insight('flame', 'insight.streakNow', tn('unit.day', now, { n: fmt(now) }), t('insight.streakRecord'))
      : insight('flame', 'insight.streakNow', `${fmt(now)} / ${tn('unit.day', streak, { n: fmt(streak) })}`, t('insight.streakCurBest'));
    const topGenre = d.genres.items[0];
    $('#insights').innerHTML = [
      peak.v > 0 ? insight('clock', 'insight.favTime', `${DAYS[peak.d]} · ${hourRange(peak.h)}`) : insight('clock', 'insight.favTime', '–'),
      bestDay?.minutes
        ? insight('star', 'insight.bestDay', dateFmt.format(parseDay(bestDay.day)), `${fmt(bestDay.minutes)} ${t('unit.min')}`)
        : insight('star', 'insight.bestDay', '–'),
      streakTile,
      d.overview.newArtists != null
        ? insight('spark', 'insight.discovered', t('unit.artists', { n: fmt(d.overview.newArtists) }))
        : insight('tag', 'insight.topGenre', topGenre ? genreName(topGenre.genre) : '–', topGenre ? `${Math.round(topGenre.share * 100)} %` : ''),
    ].join('');
  }

  function renderTimeline() {
    const d = state.dashboard;
    // Bei „Heute“ gibt es nur einen Tag – das Diagramm erscheint erst ab 7 Tagen
    const card = $('#timeline-card');
    if (card) card.hidden = state.range === 'today';
    if (!d || state.range === 'today') return;
    const weekly = state.timelineMode === 'weekly';
    const days = RANGE_DAYS[state.range] || 365;
    const rows = weekly ? d.timeline.weekly : d.timeline.daily.slice(-days);
    const labels = rows.map((r) => (weekly ? r.week : r.day));
    const values = rows.map((r) => r.minutes);
    const total = values.reduce((a, b) => a + b, 0);
    const avg = rows.length ? total / rows.length : 0;
    const max = Math.max(0, ...values);
    $('#timeline-caption').textContent = rows.length
      ? t(weekly ? 'timeline.capWeek' : 'timeline.capDay', { avg: fmt(avg), max: fmt(max) })
        + (!weekly && state.range === 'all' ? ` · ${t('timeline.last365')}` : '')
      : '';
    upsertChart('timeline', $('#timeline-chart'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: (ctx) => (ctx.raw === max && max > 0 ? COLORS.accent : ctx.raw >= avg ? accentA(0.7) : accentA(0.38)),
          hoverBackgroundColor: COLORS.accentHover,
          borderRadius: { topLeft: 4, topRight: 4 },
          borderSkipped: 'bottom',
          barPercentage: 0.86,
          categoryPercentage: rows.length > 120 ? 1 : 0.9,
          maxBarThickness: 26,
        }],
      },
      plugins: [avgLinePlugin],
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: baseScales({
          x: {
            grid: { display: false }, border: { display: false },
            ticks: {
              maxRotation: 0, autoSkip: true, autoSkipPadding: 18,
              callback(v) {
                const day = parseDay(this.getLabelForValue(v));
                return rows.length > 60 ? monthFmt.format(day) : dayMonthFmt.format(day);
              },
            },
          },
        }),
        plugins: {
          avgLine: { value: avg, label: t('avg.label', { n: fmt(avg) }) },
          tooltip: {
            callbacks: {
              title: (items) => {
                const l = items[0].label;
                return weekly ? t('timeline.weekOf', { d: dateFmtYear.format(parseDay(l)) }) : dateFmt.format(parseDay(l));
              },
              label: (item) => {
                const diff = avg ? Math.round(((item.raw - avg) / avg) * 100) : 0;
                return t('timeline.tooltip', { n: fmt(item.raw), diff: `${diff >= 0 ? '+' : ''}${diff}` });
              },
            },
          },
        },
      },
    });
  }

  // Ranglisten mit Balken (Künstler: Minuten, Songs: Plays)
  function renderRankBars(el, list, kind, offset = 0, maxOverride) {
    if (!list.length) { el.innerHTML = offset ? '' : `<li class="empty">${esc(t('empty.range'))}</li>`; return; }
    const val = (x) => (kind === 'artist' ? x.minutes : x.plays);
    const max = maxOverride || val(list[0]) || 1;
    el.innerHTML = list.map((x, i) => `
      <li class="rb" ${kind === 'artist' ? `data-detail-artist="${esc(x.name)}"` : `data-detail-track="${esc(x.id)}"`}>
        <span class="num">${offset + i + 1}</span>
        <div class="cover${kind === 'artist' ? ' round' : ''}">${imgOrPlaceholder(x.image, x.name)}</div>
        <div class="rb-main">
          <div class="rb-title">${esc(x.name)}</div>
          <div class="rb-sub">${kind === 'artist' ? esc(t('rb.artistSub', { plays: fmt(x.plays), tracks: fmt(x.tracks) })) : esc(x.artists)}</div>
          <div class="rb-bar"><span data-w="${Math.max(2, (val(x) / max) * 100)}"></span></div>
        </div>
        <div class="rb-val">${kind === 'artist' ? `${fmt(x.minutes)}<small>${esc(t('unit.min'))}</small>` : `${fmt(x.plays)}×<small>${fmt(x.minutes)} ${esc(t('unit.min'))}</small>`}</div>
      </li>`).join('');
    growBars(el, '.rb-bar span');
  }

  function renderPodium(top3) {
    const el = $('#podium');
    if (!top3.length) { el.innerHTML = `<p class="empty">${esc(t('empty.range'))}</p>`; return; }
    const order = [top3[1], top3[0], top3[2]].map((a, i) => (a ? { a, place: [2, 1, 3][i] } : null)).filter(Boolean);
    el.innerHTML = order.map(({ a, place }) => `
      <div class="podium-item p${place}" data-detail-artist="${esc(a.name)}">
        <div class="pimg-wrap"><div class="pimg">${imgOrPlaceholder(a.image, a.name)}</div></div>
        <div class="podium-name" title="${esc(a.name)}">${esc(a.name)}</div>
        <div class="podium-meta">${esc(t('podium.meta', { min: fmt(a.minutes), plays: fmt(a.plays) }))}</div>
        <div class="podium-step">${place}</div>
      </div>`).join('');
  }

  // ================================================================ Hörzeiten
  function sumsOf(grid) {
    const hours = Array(24).fill(0);
    const days = Array(7).fill(0);
    grid.forEach((row, d) => row.forEach((v, h) => { hours[h] += v; days[d] += v; }));
    return { hours, days };
  }

  function renderTimeInsights(grid) {
    const { hours, days } = sumsOf(grid);
    const total = hours.reduce((a, b) => a + b, 0) || 1;
    const peakH = hours.indexOf(Math.max(...hours));
    const peakD = days.indexOf(Math.max(...days));
    const night = [22, 23, 0, 1, 2, 3, 4].reduce((a, h) => a + hours[h], 0) / total;
    const morning = [5, 6, 7, 8, 9, 10].reduce((a, h) => a + hours[h], 0) / total;
    const weekend = (days[5] + days[6]) / total;
    $('#time-insights').innerHTML = [
      insight('clock', 'insight.peakTime', hourRange(peakH)),
      insight('calendar', 'insight.favDay', DAYS_LONG[peakD]),
      night >= morning
        ? insight('moon', 'insight.nightOwl', `${Math.round(night * 100)} %`, t('time.range', { a: '22', b: '5' }))
        : insight('sun', 'insight.earlyBird', `${Math.round(morning * 100)} %`, t('time.range', { a: '5', b: '11' })),
      insight('star', 'insight.weekend', `${Math.round(weekend * 100)} %`, t('insight.ofTime')),
    ].join('');
  }

  function renderHeatmap(grid) {
    const el = $('#heatmap');
    el.classList.remove('is-ready');
    const max = Math.max(1, ...grid.flat());
    const peak = peakOf(grid);
    const wide = window.innerWidth >= 700;
    let html = '<span></span>';
    for (let h = 0; h < 24; h++) html += `<span class="heat-col-label">${h % (wide ? 3 : 6) === 0 ? h : ''}</span>`;
    grid.forEach((row, d) => {
      html += `<span class="heat-row-label">${esc(DAYS[d])}</span>`;
      row.forEach((v, h) => {
        const alpha = v === 0 ? 0.04 : 0.1 + 0.9 * Math.pow(v / max, 0.75);
        const isPeak = d === peak.d && h === peak.h && v > 0;
        html += `<span class="heat-cell${isPeak ? ' peak' : ''}" role="gridcell" data-d="${d}" data-h="${h}" data-v="${v}" data-a="${alpha.toFixed(3)}" aria-label="${esc(`${DAYS_LONG[d]} ${t('time.hour', { h })}: ${t('n.minutes', { n: v })}`)}"></span>`;
      });
    });
    el.innerHTML = html;
    $$('.heat-cell', el).forEach((c) => {
      c.style.background = accentA(c.dataset.a);
      c.style.transitionDelay = reduceMotion ? '0ms' : `${(Number(c.dataset.h) + Number(c.dataset.d) * 2) * 10}ms`;
    });
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-ready')));
  }

  function bindHeatTooltip() {
    const el = $('#heatmap');
    const tip = $('#heat-tip');
    const show = (cell) => {
      const d = Number(cell.dataset.d);
      const h = Number(cell.dataset.h);
      tip.innerHTML = `${esc(DAYS_LONG[d])}, ${esc(hourRange(h))}<br><strong>${esc(t('n.minutes', { n: fmt(cell.dataset.v) }))}</strong>`;
      const r = cell.getBoundingClientRect();
      tip.style.left = `${Math.min(Math.max(r.left + r.width / 2, 90), window.innerWidth - 90)}px`;
      tip.style.top = `${r.top}px`;
      tip.hidden = false;
    };
    el.addEventListener('pointerover', (e) => { const c = e.target.closest('.heat-cell'); if (c) show(c); });
    el.addEventListener('pointerleave', () => { tip.hidden = true; });
    el.addEventListener('click', (e) => { const c = e.target.closest('.heat-cell'); if (c) show(c); });
    window.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  }

  // Balken in Akzentfarbe, Deckkraft nach Wert (eine Farbe: hell = viel)
  function intensityBars(key, canvas, labels, values, tooltipTitle) {
    const max = Math.max(1, ...values);
    upsertChart(key, canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: values.map((v) => (v === max ? COLORS.accent : accentA(0.2 + 0.6 * (v / max)))),
          hoverBackgroundColor: COLORS.accentHover,
          borderRadius: { topLeft: 4, topRight: 4 },
          borderSkipped: 'bottom',
          barPercentage: 0.82,
          categoryPercentage: 0.92,
        }],
      },
      options: {
        scales: baseScales({ y: { display: false, beginAtZero: true } }),
        plugins: {
          tooltip: { callbacks: { title: (items) => tooltipTitle(items[0].dataIndex), label: (item) => t('n.minutes', { n: fmt(item.raw) }) } },
        },
      },
    });
  }

  function renderHourCharts(grid) {
    const { hours, days } = sumsOf(grid);
    intensityBars('hours', $('#hours-chart'), hours.map((_, h) => (h % 3 === 0 ? `${h}` : '')), hours, (i) => hourRange(i));
    intensityBars('weekdays', $('#weekday-chart'), DAYS, days, (i) => DAYS_LONG[i]);
  }

  // ================================================================ Genres (eigene Einordnung)
  // Feste Farbe je Hauptgenre – die Farbe folgt dem Genre, nicht seinem Rang.
  const GENRE_COLORS = {
    Pop: '#d55181',
    'Hip-Hop & Rap': '#c98500',
    Rock: '#e66767',
    'Electronic & Dance': '#3987e5',
    'R&B & Soul': '#9085e9',
    'Indie & Alternative': '#199e70',
    Jazz: '#d95926',
    Klassik: '#c9b27c',
    'Country & Folk': '#a0703f',
    Metal: '#8a8f98',
    Latin: '#2bb3c0',
    'Reggae & Dancehall': '#3a9a3a',
    Blues: '#5b7fd1',
    'Schlager & Volksmusik': '#e8a3c0',
    Soundtrack: '#b4bcb6',
  };
  const genreColor = (g) => GENRE_COLORS[g] || COLORS.other;

  function renderGenres(g) {
    const list = $('#genres');
    const note = $('#genre-note');
    $('#genre-caption').textContent = g.items.length
      ? `${t('genres.by')} · ${t('genres.coverage', { p: `${Math.round(g.coverage * 100)} %` })}`
      : t('genres.by');
    note.textContent = [
      g.pending > 0.01 ? t('genres.pending', { p: `${Math.round(g.pending * 100)} %` }) : '',
      g.unclassifiedArtists ? t('genres.unclassified', { n: fmt(g.unclassifiedArtists) }) : '',
    ].filter(Boolean).join(' ');
    if (!g.items.length) {
      list.innerHTML = `<li class="empty">${esc(t(g.pending > 0 ? 'genres.emptyPending' : 'genres.empty'))}</li>`;
      $('#donut-center').innerHTML = '';
      charts.donut?.destroy();
      delete charts.donut;
      return;
    }
    const shown = g.items.slice(0, 8);
    const rest = g.items.slice(8);
    const restShare = rest.reduce((a, i) => a + i.share, 0);
    const labels = [...shown.map((i) => genreName(i.genre)), ...(restShare > 0.002 ? [t('genres.other')] : [])];
    const data = [...shown.map((i) => i.share), ...(restShare > 0.002 ? [restShare] : [])];
    const colors = [...shown.map((i) => genreColor(i.genre)), COLORS.other];
    upsertChart('donut', $('#genre-donut'), {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderColor: COLORS.surface, borderWidth: 2, hoverOffset: 6 }] },
      options: {
        cutout: '70%',
        layout: { padding: 6 },
        animation: { animateRotate: !reduceMotion, duration: reduceMotion ? 0 : 900 },
        plugins: {
          tooltip: { displayColors: true, callbacks: { label: (item) => ` ${item.label}: ${(item.raw * 100).toFixed(1)} %` } },
        },
      },
    });
    const top = g.items[0];
    $('#donut-center').innerHTML = `<span>${esc(t('genres.no1'))}</span><b>${Math.round(top.share * 100)} %</b><strong>${esc(genreName(top.genre))}</strong>
      <small>${esc(tn('genres.count', g.items.length, { n: fmt(g.items.length) }))}</small>`;
    const max = top.share || 1;
    list.innerHTML = g.items.slice(0, 10).map((x) => {
      const color = genreColor(x.genre);
      const avatars = x.artists.slice(0, 4).map((a) => `<span title="${esc(a.name)}">${imgOrPlaceholder(a.image, a.name)}</span>`).join('');
      const chips = x.styles.slice(0, 3).map((st) => `<span class="chip">${esc(st)}</span>`).join('');
      return `<li class="gcard">
        <span class="gcard-stripe" style="background:${color}"></span>
        <span class="gcard-name">${esc(genreName(x.genre))}</span>
        <span class="gcard-pct">${pctFmt(x.share)}</span>
        <span class="gcard-bar"><span data-w="${(x.share / max) * 100}" style="background:${color}"></span></span>
        <span class="gcard-meta">
          <span class="gcard-avatars">${avatars}</span>
          <span class="gcard-sub" title="${esc(x.artists.map((a) => a.name).join(', '))}">${esc(t('gcard.sub', { min: fmt(x.minutes), n: fmt(x.artistCount) }))} ${chips}</span>
        </span>
      </li>`;
    }).join('');
    growBars(list, '.gcard-bar span');
  }

  // ================================================================ Verlauf (nach Tagen, aufklappbar)
  const DAY_PREVIEW = 5;
  const history = { days: [], hasMore: false, loading: false, open: new Set() };

  async function loadHistory(reset = false) {
    if (history.loading) return;
    history.loading = true;
    if (reset && !history.days.length) $('#history').innerHTML = skCard(`<ul class="day-list">${skRows(5)}</ul>`).repeat(2);
    try {
      const before = !reset && history.days.length ? history.days.at(-1).day : '';
      const r = await api(`/api/history${before ? `?before=${before}` : ''}`);
      history.days = reset ? r.days : [...history.days, ...r.days];
      history.hasMore = r.hasMore;
      if (state.panel === 'history') renderHistory();
    } catch (err) {
      if (err.message !== 'unauthorized' && err.code !== 'NOT_CONNECTED') toast(t('toast.loadFailed', { e: errMsg(err) }), true);
    } finally {
      history.loading = false;
    }
  }

  function dayTitle(dayStr) {
    const today = new Date();
    const yest = new Date(today);
    yest.setDate(today.getDate() - 1);
    if (dayStr === isoDay(today)) return t('history.today');
    if (dayStr === isoDay(yest)) return t('history.yesterday');
    return longDayFmt.format(parseDay(dayStr));
  }

  // Direkt hintereinander gehörte gleiche Songs zu einem Eintrag „×n“ zusammenfassen
  function mergeRepeats(items) {
    const out = [];
    for (const it of items) {
      const last = out.at(-1);
      if (last && last.id === it.id) last.count++;
      else out.push({ ...it, count: 1 });
    }
    return out;
  }

  const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>';

  function renderDayList(items, expanded) {
    let html = '';
    let lastHour = null;
    for (const it of items) {
      const d = new Date(it.played_at);
      if (expanded && d.getHours() !== lastHour) {
        lastHour = d.getHours();
        html += `<li class="hour-sep">${esc(t('time.hour', { h: hh(lastHour) }))}</li>`;
      }
      html += `<li class="track" data-detail-track="${esc(it.id)}">
        <div class="cover">${imgOrPlaceholder(it.image, it.name)}</div>
        <div class="t-main"><div class="t-title">${esc(it.name)}${it.count > 1 ? `<span class="repeat">${it.count}×</span>` : ''}</div><div class="t-sub">${esc(it.artists)}</div></div>
        <div class="t-stat">${timeFmt.format(d)}</div>
      </li>`;
    }
    return html;
  }

  function renderHistory() {
    const el = $('#history');
    if (!history.days.length) {
      el.innerHTML = history.loading ? '' : `<section class="card"><p class="empty">${esc(t('history.empty'))}</p></section>`;
      $('#history-more').hidden = true;
      return;
    }
    el.innerHTML = history.days.map((d) => {
      const merged = mergeRepeats(d.items);
      const open = history.open.has(d.day);
      const items = open ? merged : merged.slice(0, DAY_PREVIEW);
      const maxH = Math.max(1, ...d.hours);
      const strip = d.hours.map((m, h) => `<span class="${m ? 'on' : ''}" style="height:${m ? Math.max(18, (m / maxH) * 100) : 12}%;opacity:${m ? 0.35 + 0.65 * (m / maxH) : 1}" title="${esc(`${t('time.hour', { h: hh(h) })}: ${t('n.minutes', { n: m })}`)}"></span>`).join('');
      return `<section class="card day-card${open ? ' open' : ''}" data-day="${d.day}">
        <div class="day-head">
          <div>
            <div class="day-title">${esc(dayTitle(d.day))}</div>
            <div class="day-stats"><b>${esc(tn('day.songs', d.plays, { n: fmt(d.plays) }))}</b> · <b>${fmt(d.minutes)}</b> ${esc(t('unit.min'))}${d.topArtist ? ` · ${esc(t('history.topArtist'))}: <b>${esc(d.topArtist)}</b>` : ''}</div>
          </div>
          <div aria-label="${esc(t('history.activity'))}">
            <div class="day-strip">${strip}</div>
            <div class="day-strip-labels"><span>0</span><span>12</span><span>24</span></div>
          </div>
        </div>
        <ul class="day-list">${renderDayList(items, open)}</ul>
        ${merged.length > DAY_PREVIEW ? `<button class="day-more" type="button" data-toggle-day="${d.day}">${esc(open ? t('history.showLess') : t('history.showAll', { n: fmt(d.plays) }))} ${CHEVRON}</button>` : ''}
      </section>`;
    }).join('');
    $('#history-more').hidden = !history.hasMore || !$('#search-results').hidden;
    decoratePanel('history');
  }

  // ================================================================ Entwicklung
  function isCurrentMonth(m) {
    const now = new Date();
    return m === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  function renderTrends() {
    $('#trend-chart').parentElement.classList.remove('loading');
    const rows = state.trends?.monthly || [];
    const key = state.trendMode;
    const label = t(`trends.label.${key}`);
    const values = rows.map((r) => r[key]);
    const complete = rows.filter((r) => !isCurrentMonth(r.month));
    const avg = complete.length ? complete.reduce((a, r) => a + r[key], 0) / complete.length : 0;
    const best = rows.reduce((a, r) => (r[key] > (a?.[key] ?? -1) ? r : a), null);
    $('#trend-caption').textContent = best
      ? t('trends.caption', { n: fmt(rows.length), m: monthFmtLong.format(new Date(`${best.month}-15`)), v: fmt(best[key]), label })
      : t('trends.sub');
    upsertChart('trend', $('#trend-chart'), {
      type: 'line',
      data: {
        labels: rows.map((r) => r.month),
        datasets: [{
          data: values,
          borderColor: COLORS.accent,
          borderWidth: 2,
          tension: 0.35,
          fill: true,
          backgroundColor: (ctx) => (ctx.chart.chartArea ? verticalGradient(ctx.chart.ctx, ctx.chart.chartArea, COLORS.accentRgb) : 'transparent'),
          segment: { borderDash: (ctx) => (ctx.p1DataIndex === rows.length - 1 && isCurrentMonth(rows.at(-1)?.month) ? [5, 5] : undefined) },
          pointRadius: (ctx) => (rows[ctx.dataIndex] === best ? 5 : rows.length > 36 ? 0 : 3),
          pointHoverRadius: 6,
          pointBackgroundColor: (ctx) => (rows[ctx.dataIndex] === best ? COLORS.text : COLORS.accent),
          pointBorderColor: COLORS.surface,
          pointBorderWidth: 2,
        }],
      },
      plugins: [avgLinePlugin],
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: baseScales({
          x: {
            grid: { display: false }, border: { display: false },
            ticks: { maxRotation: 0, autoSkipPadding: 20, callback(v) { return monthFmt.format(new Date(`${this.getLabelForValue(v)}-15`)); } },
          },
        }),
        plugins: {
          avgLine: { value: avg, label: t('avg.label', { n: fmt(avg) }) },
          tooltip: {
            callbacks: {
              title: (items) => monthFmtLong.format(new Date(`${items[0].label}-15`)),
              label: (item) => `${fmt(item.raw)} ${label}${item.dataIndex === rows.length - 1 && isCurrentMonth(item.label) ? ` ${t('trends.soFar')}` : ''}`,
            },
          },
        },
      },
    });
  }

  function renderRanking() {
    const r = state.ranking;
    if (!r) return;
    $('#rank-chart').parentElement.classList.remove('loading');
    const list = $('#rank-list');
    $('#ranking-caption').textContent = r.date ? t('rank.stand', { d: dateFmtYear.format(parseDay(r.date)) }) : t('rank.sub');
    if (!r.items.length) {
      list.innerHTML = `<li class="empty">${esc(t('rank.empty'))}</li>`;
    } else {
      const round = state.rankKind === 'artists' ? ' round' : '';
      list.innerHTML = r.items.slice(0, 10).map((it) => {
        let ch = `<span class="rank-change new">${esc(t('rank.new'))}</span>`;
        if (it.prev_rank != null) {
          const diff = it.prev_rank - it.rank;
          ch = diff > 0 ? `<span class="rank-change up">▲ ${diff}</span>`
            : diff < 0 ? `<span class="rank-change down">▼ ${-diff}</span>`
            : '<span class="rank-change same">–</span>';
        }
        return `<li class="track" ${state.rankKind === 'artists' ? `data-detail-artist="${esc(it.name)}"` : `data-detail-track="${esc(it.id)}"`}>
          <span class="num">${it.rank}</span>
          <div class="cover${round}">${imgOrPlaceholder(it.image, it.name)}</div>
          <div class="t-main"><div class="t-title">${esc(it.name)}</div><div class="t-sub">${esc(it.subtitle || '')}</div></div>
          ${ch}
        </li>`;
      }).join('');
    }
    const { dates, series } = r.history;
    upsertChart('rank', $('#rank-chart'), {
      type: 'line',
      data: {
        labels: dates,
        datasets: series.map((s, i) => ({
          label: s.name,
          data: s.ranks,
          borderColor: COLORS.series[i],
          backgroundColor: COLORS.series[i],
          borderWidth: 2,
          tension: 0.3,
          spanGaps: true,
          pointRadius: dates.length > 30 ? 0 : 4,
          pointHoverRadius: 6,
          pointBorderColor: COLORS.surface,
          pointBorderWidth: 2,
        })),
      },
      options: {
        interaction: { mode: 'nearest', intersect: false },
        scales: baseScales({
          x: {
            grid: { display: false }, border: { display: false },
            ticks: { maxRotation: 0, autoSkipPadding: 20, callback(v) { return dayMonthFmt.format(parseDay(this.getLabelForValue(v))); } },
          },
          y: {
            reverse: true, min: 1, suggestedMax: 10,
            grid: { color: COLORS.grid }, border: { display: false },
            ticks: { precision: 0, maxTicksLimit: 6, padding: 8, callback: (v) => `#${v}` },
          },
        }),
        plugins: {
          legend: {
            display: series.length > 1,
            position: 'bottom',
            labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 14, color: COLORS.text2 },
          },
          tooltip: {
            displayColors: true,
            usePointStyle: true,
            callbacks: {
              title: (items) => dateFmtYear.format(parseDay(items[0].label)),
              label: (item) => ` ${t('rank.place', { name: item.dataset.label, n: item.raw })}`,
            },
          },
        },
      },
    });
  }

  // ================================================================ Festliche Effekte
  // Fasching, Ostern, Midsommar, Weihnachten, Neujahr und Geburtstag – mit kleinen Animationen je Tab.
  // deco = Emoji nur noch für reine Textstellen; sichtbare Deko nutzt eigene SVG-Motive (assets/festart.js)
  const FEST = {
    carnival: { deco: '🎭', art: 'mask', hat: 'partyhat', set: ['mask', 'horn', 'popper', 'sparkle', 'mask'] },
    easter: { deco: '🐣', art: 'egg', hat: 'bunny', set: ['egg', 'chick', 'bunny', 'tulip', 'egg2'] },
    midsummer: { deco: '🌼', art: 'daisy', hat: 'flowercrown', set: ['daisy', 'strawberry', 'sun', 'leaf', 'daisy'] },
    christmas: { deco: '🎄', art: 'tree', hat: 'santa', set: ['snowflake', 'tree', 'star', 'gift', 'bauble'] },
    newyear: { deco: '🎆', art: 'firework', hat: 'tophat', set: ['firework', 'sparkle', 'champagne', 'clock', 'sparkle'] },
    birthday: { deco: '🎂', art: 'cake', hat: 'partyhat', set: ['balloons', 'cake', 'gift', 'partyhat', 'balloon'] },
  };
  const fa = (name, cls) => (window.FestArt ? window.FestArt.svg(name, cls) : '');

  // Ostersonntag (gregorianisch, anonymer Algorithmus)
  function easterSunday(y) {
    const a = y % 19; const b = Math.floor(y / 100); const c = y % 100;
    const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3); const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4); const k = c % 4; const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dayNum = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

  function eventsForYear(y) {
    const E = easterSunday(y);
    let fri = new Date(y, 5, 19);
    while (fri.getDay() !== 5) fri = addDays(fri, 1); // Midsommarafton: Freitag zwischen 19. und 25. Juni
    const list = [
      { key: 'carnival', start: addDays(E, -52), end: addDays(E, -47) }, // Weiberfastnacht bis Faschingsdienstag
      { key: 'carnival', start: new Date(y, 10, 11), end: new Date(y, 10, 11) }, // 11.11. Sessionsbeginn
      { key: 'easter', start: addDays(E, -2), end: addDays(E, 1) }, // Karfreitag bis Ostermontag
      { key: 'midsummer', start: fri, end: addDays(fri, 2) },
      { key: 'christmas', start: new Date(y, 11, 24), end: new Date(y, 11, 26) },
      { key: 'newyear', start: new Date(y, 11, 31), end: new Date(y + 1, 0, 1) },
    ];
    const b = state.account?.birthday;
    if (b) {
      const [, mm, dd] = b.split('-').map(Number);
      let day = dd;
      if (mm === 2 && dd === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) day = 28;
      const bd = new Date(y, mm - 1, day);
      list.unshift({ key: 'birthday', start: bd, end: bd });
    }
    return list;
  }

  function activeEvent(date) {
    const n = dayNum(date);
    const all = [...eventsForYear(date.getFullYear() - 1), ...eventsForYear(date.getFullYear())];
    const hits = all.filter((e) => n >= dayNum(e.start) && n <= dayNum(e.end));
    return (hits.find((e) => e.key === 'birthday') || hits[0])?.key || null;
  }

  function nextEvent(date) {
    const n = dayNum(date);
    return [...eventsForYear(date.getFullYear()), ...eventsForYear(date.getFullYear() + 1)]
      .filter((e) => dayNum(e.start) > n)
      .sort((a, b) => a.start - b.start)[0] || null;
  }

  const festive = { key: null };
  const festOn = () => Boolean(state.account) && state.account.festive !== false;

  function renderFestiveHint() {
    const el = $('#festive-hint');
    if (!el) return;
    if (!festOn()) { el.textContent = ''; return; }
    const date = T.effectiveDate();
    const ev = activeEvent(date);
    const nx = nextEvent(date);
    el.textContent = ev
      ? t('settings.festiveActive', { e: `${FEST[ev].deco} ${t(`fest.${ev}`)}` })
      : nx ? t('settings.festiveNext', { e: `${FEST[nx.key].deco} ${t(`fest.${nx.key}`)}`, d: longDate.format(nx.start) }) : '';
  }

  function clearFestive() {
    $$('.fest-deco').forEach((n) => n.remove());
    $('#fest-ribbon').hidden = true;
    document.documentElement.dataset.fest = '';
  }

  // Dauerhafte, kleine Deko (bleibt stehen): Logo, Überschriften, Profil
  function decorateStatic() {
    const ev = festive.key;
    if (!ev) return;
    const f = FEST[ev];
    const wrap = $('.brand-logo-wrap');
    if (wrap && !$('.fest-deco', wrap)) wrap.insertAdjacentHTML('beforeend', `<span class="fest-deco fest-badge" aria-hidden="true">${fa(f.art)}</span>`);
    $$('[data-fest-title]').forEach((h, i) => {
      if (!$('.fest-deco', h)) h.insertAdjacentHTML('beforeend', ` <span class="fest-deco fest-title" aria-hidden="true">${fa(f.set[(i + 1) % f.set.length])}</span>`);
    });
    const av = $('#profile-avatar');
    if (av && !$('.fest-deco', av.parentElement)) av.insertAdjacentHTML('afterend', `<span class="fest-deco fest-hat" aria-hidden="true">${fa(f.hat)}</span>`);
    renderRibbon();
  }

  function renderRibbon() {
    const el = $('#fest-ribbon');
    const ev = festive.key;
    if (!el) return;
    const dismissKey = `fest-dismiss-${ev}-${T.effectiveDate().getFullYear()}`;
    if (!ev || store.get(dismissKey)) { el.hidden = true; return; }
    const today = state.dashboard?.timeline?.daily?.at(-1)?.minutes || 0;
    el.className = `fest-ribbon fest-${ev}`;
    const f = FEST[ev];
    el.innerHTML = `<span class="fest-ribbon-bg" aria-hidden="true">${f.set.slice(0, 4).map((n, i) => `<i style="--i:${i}">${fa(n)}</i>`).join('')}</span>
      <span class="fest-ribbon-icon" aria-hidden="true">${fa(f.art)}</span>
      <div><strong>${esc(t(`greet.${ev}`, { name: state.account?.username || '' }))}</strong>
      ${today ? `<span>${esc(t('greet.sub', { n: t('n.minutes', { n: fmt(today) }) }))}</span>` : ''}</div>
      <button type="button" class="fest-close" data-fest-dismiss="${dismissKey}" aria-label="${esc(t('fest.dismiss'))}">✕</button>`;
    el.hidden = false;
  }

  // Deko je Tab, die nach dem Rendern ergänzt wird (bleibt stehen)
  function decoratePanel(panel) {
    const ev = festive.key;
    if (!ev) return;
    const f = FEST[ev];
    if (panel === 'top') {
      const p1 = $('#podium .p1 .pimg-wrap');
      if (p1 && !$('.fest-deco', p1)) p1.insertAdjacentHTML('beforeend', `<span class="fest-deco fest-crown" aria-hidden="true">${fa(f.hat)}</span>`);
    } else if (panel === 'genres') {
      const c = $('#donut-center');
      if (c && c.innerHTML && !$('.fest-deco', c)) c.insertAdjacentHTML('afterbegin', `<span class="fest-deco fest-center" aria-hidden="true">${fa(f.art)}</span>`);
    } else if (panel === 'times') {
      const cell = $('#heatmap .heat-cell.peak');
      if (cell && !$('.fest-deco', cell)) cell.insertAdjacentHTML('beforeend', `<span class="fest-deco fest-cell" aria-hidden="true">${fa(f.set[1])}</span>`);
    } else if (panel === 'history') {
      $$('.day-card').forEach((card) => {
        const evDay = activeEvent(parseDay(card.dataset.day));
        const title = $('.day-title', card);
        if (evDay && title && !$('.fest-deco', title)) title.insertAdjacentHTML('beforeend', ` <span class="fest-deco fest-title" aria-hidden="true">${fa(FEST[evDay].art)}</span>`);
      });
    }
  }

  let lastBurst = 0;
  // Kurze Partikel-Animation beim ersten Besuch eines Tabs (verschwindet wieder)
  // Große Animation nur noch einmal: am Geburtstag beim Öffnen der App auf der Startseite (Konfetti von oben +
  // aufsteigende Luftballons, die wieder verschwinden). Sonst läuft oben nur der dezente Dauer-Effekt (renderFestRain).
  function burst(panel, force = false) {
    const ev = festive.key;
    if (ev !== 'birthday' || reduceMotion || panel !== 'overview') return;
    if (Date.now() - lastBurst < 1200) return;
    const key = `fest-burst-${ev}`;
    try { if (!force && sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { /* egal */ }
    lastBurst = Date.now();
    window.FestArt?.play('birthday', { duration: 5200 });
  }

  // Dezenter Dauer-Effekt ganz oben: Konfetti, Schnee, Glitzer oder Blüten fallen ein paar Millimeter und verblassen
  const FEST_RAIN = {
    carnival: { kind: 'conf', colors: ['#ff4fa3', '#ffd23f', '#3bd1c4', '#7b5cff', '#3fa9ff', '#ff8a3b'] },
    birthday: { kind: 'conf', colors: ['#ff4f8b', '#ffd23f', '#3ec5ff', '#9b7bff', '#7be08a', '#ff9f43'] },
    christmas: { kind: 'snow', colors: ['#ffffff'] },
    newyear: { kind: 'spark', colors: ['#ffd23f', '#fff1b8', '#ffffff', '#ffb347'] },
    easter: { kind: 'petal', colors: ['#ffb3d1', '#fff3a6', '#b8f0c8', '#c9dcff', '#e6ccff'] },
    midsummer: { kind: 'petal', colors: ['#ffffff', '#ffe066', '#ff9ac9', '#8fdc6f'] },
  };
  function renderFestRain(ev) {
    let el = $('#fest-rain');
    const c = ev && FEST_RAIN[ev];
    if (!c || reduceMotion) { el?.remove(); return; }
    if (el && el.dataset.ev === ev) return;
    if (!el) { el = document.createElement('div'); el.id = 'fest-rain'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
    el.dataset.ev = ev;
    el.className = `fest-rain fr-${c.kind}`;
    const n = window.innerWidth < 600 ? 16 : 28;
    const h = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    el.innerHTML = Array.from({ length: n }, (_, i) => `<i style="--x:${(((i + h(i, 1)) / n) * 100).toFixed(1)}%;--c:${c.colors[i % c.colors.length]};`
      + `--t:${(2.4 + h(i, 2) * 2.2).toFixed(2)}s;--d:${(-h(i, 3) * 4.5).toFixed(2)}s;--s:${(0.7 + h(i, 4) * 0.6).toFixed(2)};--r:${Math.round(-180 + h(i, 5) * 360)}deg;--dx:${Math.round(-10 + h(i, 6) * 20)}px"></i>`).join('');
  }

  // Liquid Glass + Fest: kleine Motive schweben langsam im Hintergrund hinter dem Glas (nur transform/opacity)
  const GLASS_FX = {
    christmas: { mode: 'fall', art: ['snowflake', 'snowflake', 'star', 'snowflake', 'bauble'] },
    newyear: { mode: 'twinkle', art: ['sparkle', 'firework', 'sparkle', 'champagne', 'sparkle'] },
    easter: { mode: 'float', art: ['egg', 'egg2', 'tulip', 'chick', 'egg'] },
    carnival: { mode: 'fall', art: ['mask', 'popper', 'horn', 'sparkle', 'mask'] },
    midsummer: { mode: 'sway', art: ['daisy', 'leaf', 'daisy', 'strawberry', 'sun'] },
    birthday: { mode: 'rise', art: ['balloon', 'balloons', 'balloon', 'gift', 'balloon'] },
  };
  function renderGlassFx(ev) {
    let el = $('#glass-fx');
    const c = ev && GLASS_FX[ev];
    if (!c) { el?.remove(); return; }
    if (el && el.dataset.ev === ev) return;
    if (!el) { el = document.createElement('div'); el.id = 'glass-fx'; el.className = 'glass-fx'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
    el.dataset.ev = ev;
    el.className = `glass-fx gfx-${c.mode}`;
    const n = window.innerWidth < 600 ? 9 : 14;
    const h = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; // feste Pseudo-Zufallszahlen
    el.innerHTML = Array.from({ length: n }, (_, i) => {
      const art = c.art[i % c.art.length];
      const s = 26 + Math.round(h(i, 1) * 30);
      return `<i style="--x:${(((i + h(i, 2) * 0.8) / n) * 92 + 2).toFixed(1)}%;--y:${(h(i, 3) * 90).toFixed(1)}%;--s:${s}px;--o:${(0.6 + h(i, 4) * 0.35).toFixed(2)};`
        + `--t:${(16 + h(i, 5) * 18).toFixed(1)}s;--d:${(-h(i, 6) * 30).toFixed(1)}s;--dx:${(-6 + h(i, 7) * 12).toFixed(1)}vw;--r:${Math.round(-200 + h(i, 8) * 400)}deg">${fa(art)}</i>`;
    }).join('');
  }

  // Während des Scrollens halten die Hintergrund-Motive kurz an (das Glas der Leisten muss dann nichts Bewegtes verwischen)
  (function pauseGlassFxOnScroll() {
    let t = 0;
    window.addEventListener('scroll', () => {
      const el = document.getElementById('glass-fx');
      if (!el || !document.documentElement.dataset.glass) return;
      if (!el.classList.contains('paused')) el.classList.add('paused');
      clearTimeout(t);
      t = setTimeout(() => el.classList.remove('paused'), 220);
    }, { passive: true });
  })();

  function updateFestive({ burst: doBurst = false } = {}) {
    const ev = festOn() ? activeEvent(T.effectiveDate()) : null;
    if (ev !== festive.key) {
      clearFestive();
      festive.key = ev;
      document.documentElement.dataset.fest = ev || '';
      renderGlassFx(ev);
      renderFestRain(ev);
      if (state.panel === 'records' && rec.tab === 'shop') { rec.store.entered = true; renderRecords(); }
      if (ev) {
        decorateStatic();
        decoratePanel(state.panel);
        burst(state.panel, doBurst);
      }
    } else if (ev) {
      decorateStatic();
      if (doBurst) burst(state.panel, true);
    }
    renderFestiveHint();
  }

  function renderEventButtons() {
    const el = $('#event-quick');
    if (!el) return;
    el.innerHTML = Object.entries(FEST).map(([key, f]) =>
      `<button type="button" class="btn btn-ghost btn-xs" data-event-test="${key}">${f.deco} ${esc(t(`fest.${key}`))}</button>`).join('');
  }

  function testEvent(key) {
    const y = new Date().getFullYear();
    if (key === 'birthday' && !state.account?.birthday) { toast(t('admin.noBirthday'), true); return; }
    const ev = eventsForYear(y).find((e) => e.key === key && !(key === 'carnival' && e.start.getMonth() === 10));
    if (ev) previewDate(isoDay(ev.start));
  }

  // ================================================================ Neuigkeiten nach einem Update
  // Einträge stehen in /assets/changelog.js (neueste zuerst). Gezeigt wird einmal pro Konto und Browser,
  // was seit dem letzten Besuch neu ist. Brandneue Konten bekommen kein Pop-up (für sie ist alles neu).
  const NEWS_ALL = Array.isArray(window.SpotlfyNews) ? window.SpotlfyNews : [];
  const NEWS = NEWS_ALL.filter((n) => n.major); // nur wichtige Neuerungen kommen ins Pop-up
  const newsKey = () => `news-seen-${state.account?.id}`;
  const L = (arr) => (Array.isArray(arr) ? arr[Math.max(0, I.LANGS.indexOf(I.lang))] || arr[1] || arr[0] : String(arr || ''));

  function recentNews() {
    if (!NEWS.length) return [];
    const top = parseDay(NEWS_ALL[0].date || isoDay(new Date())).getTime();
    return NEWS.filter((n) => !n.date || top - parseDay(n.date).getTime() <= 14 * 864e5);
  }

  function unseenNews() {
    if (!NEWS_ALL.length || !state.account) return [];
    const seen = store.get(newsKey());
    if (!seen) {
      const fresh = state.account.created_at && Date.now() - new Date(state.account.created_at).getTime() < 2 * 864e5;
      if (fresh) { store.set(newsKey(), NEWS_ALL[0].id); return []; }
      return recentNews(); // Bestandsnutzer ohne Merker: Neuerungen der letzten zwei Wochen
    }
    // Merker zeigt auf den zuletzt gesehenen Eintrag (auch unwichtige) – davor liegende wichtige zeigen
    const i = NEWS_ALL.findIndex((n) => n.id === seen);
    return i < 0 ? recentNews() : NEWS_ALL.slice(0, i).filter((n) => n.major);
  }

  function maybeShowNews(delay = 1200) {
    setTimeout(() => {
      const list = unseenNews();
      if (!list.length) return;
      if ($$('dialog[open]').length || $('#note-toast:not([hidden])')) { setTimeout(() => maybeShowNews(0), 4000); return; } // nichts überlagern
      openNews(list);
    }, delay);
  }

  function openNews(list) {
    const items = list.flatMap((n) => n.items).slice(0, 6);
    const more = list.flatMap((n) => n.items).length - items.length;
    const date = list[0].date ? dateFmtYear.format(parseDay(list[0].date)) : '';
    $('#news-body').innerHTML = `${CLOSE_BTN()}
      <div class="news-hero" aria-hidden="true"><span class="news-spark s1">✦</span><span class="news-spark s2">✦</span><span class="news-spark s3">✧</span><span class="news-badge">🎁</span></div>
      <div class="news-head"><p class="news-kicker">${esc(t('news.kicker'))}${date ? ` · ${esc(date)}` : ''}</p><h2 id="news-title">${esc(t('news.title'))}</h2></div>
      <ul class="news-list">${items.map((it, k) => `<li style="--i:${k}">
          <span class="news-ico">${esc(it.icon || '✨')}</span>
          <div><b>${esc(L(it.t))}</b><span>${esc(L(it.d))}</span></div>
          ${it.go ? `<button type="button" class="news-go" data-news-go="${esc(it.go)}" aria-label="${esc(t('news.try'))}: ${esc(L(it.t))}" title="${esc(t('news.try'))}">›</button>` : ''}
        </li>`).join('')}</ul>
      ${more > 0 ? `<p class="news-more">${esc(t('news.more', { n: more }))}</p>` : ''}
      <div class="news-foot"><button type="button" class="btn btn-primary" data-news-ok>${esc(t('news.ok'))}</button></div>`;
    const dlg = $('#news-dialog');
    if (!dlg.open) dlg.showModal();
    $('[data-news-ok]', dlg)?.focus();
  }

  function closeNews() {
    if (NEWS_ALL[0]) store.set(newsKey(), NEWS_ALL[0].id);
    const dlg = $('#news-dialog');
    if (dlg.open) dlg.close();
  }

  function bindNews() {
    const dlg = $('#news-dialog');
    dlg.addEventListener('close', () => { if (NEWS_ALL[0]) store.set(newsKey(), NEWS_ALL[0].id); });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg || e.target.closest('[data-news-ok]')) { closeNews(); return; }
      const go = e.target.closest('[data-news-go]');
      if (!go) return;
      const where = go.dataset.newsGo;
      closeNews();
      if (where === 'glass') {
        showPanel('profile');
        requestAnimationFrame(() => { const sw = $('#glass-switch'); sw?.closest('.settings-row')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); sw?.closest('.settings-row')?.classList.add('flash-row'); setTimeout(() => sw?.closest('.settings-row')?.classList.remove('flash-row'), 2200); });
      } else if (where === 'records') openRecordsTab('collection');
      else if (PANELS.includes(where)) { showPanel(where); window.scrollTo({ top: 0, behavior: 'auto' }); }
    });
  }

  // ================================================================ Auswahlfelder im App-Design
  // Statt des System-Dialogs (Android zeigt sonst eine graue Liste mit Radiobuttons) öffnet jedes <select> ein
  // eigenes Menü in den Farben der App. Das <select> bleibt erhalten: Wert setzen + „change“ auslösen, damit
  // die vorhandene Logik unverändert weiterläuft; Pfeiltasten am fokussierten Feld funktionieren wie gewohnt.
  let selMenu = null;
  function closeSelectMenu(focus = true) {
    if (!selMenu) return;
    const { el, sel, onDoc, onKey } = selMenu; selMenu = null;
    document.removeEventListener('pointerdown', onDoc, true); document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', closeSelectMenuQuiet); window.removeEventListener('scroll', closeSelectMenuQuiet, true);
    el.classList.add('out'); setTimeout(() => el.remove(), 140);
    sel.setAttribute('aria-expanded', 'false');
    if (focus) sel.focus({ preventScroll: true });
  }
  function closeSelectMenuQuiet(e) { if (e?.type === 'scroll' && selMenu?.el.contains(e.target)) return; closeSelectMenu(false); }
  function openSelectMenu(sel) {
    if (selMenu) { const same = selMenu.sel === sel; closeSelectMenu(false); if (same) return; }
    const opts = [...sel.options].filter((o) => !o.hidden);
    const el = document.createElement('div');
    el.className = 'sel-menu'; el.setAttribute('role', 'listbox');
    const lbl = sel.closest('label')?.querySelector('span')?.textContent || sel.getAttribute('aria-label') || '';
    if (lbl) el.setAttribute('aria-label', lbl);
    el.innerHTML = opts.map((o, i) => `<button type="button" role="option" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' disabled' : ''}><span>${esc(o.textContent)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4z"/></svg></button>`).join('');
    document.body.append(el);
    // unter (oder, wenn kein Platz, über) dem Feld, mindestens so breit wie das Feld
    const r = sel.getBoundingClientRect(); const vw = innerWidth; const vh = innerHeight; const gap = 6;
    el.style.minWidth = `${Math.max(r.width, 180)}px`;
    const w = Math.min(el.offsetWidth, vw - 24); const h = el.offsetHeight;
    const below = vh - r.bottom - gap - 12 >= Math.min(h, 260) || r.top < vh / 2;
    el.style.left = `${Math.max(12, Math.min(r.left, vw - w - 12))}px`;
    if (below) { el.style.top = `${r.bottom + gap}px`; el.style.maxHeight = `${vh - r.bottom - gap - 12}px`; el.style.transformOrigin = 'top'; }
    else { el.style.bottom = `${vh - r.top + gap}px`; el.style.maxHeight = `${r.top - gap - 12}px`; el.style.transformOrigin = 'bottom'; }
    const pick = (i) => {
      const o = opts[i]; if (!o || o.disabled) return;
      const changed = !o.selected; o.selected = true; closeSelectMenu();
      if (changed) { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
    };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) pick(Number(b.dataset.i)); });
    const onDoc = (e) => { if (!el.contains(e.target) && e.target !== sel && !sel.closest('label')?.contains(e.target)) closeSelectMenu(false); };
    const onKey = (e) => {
      const btns = [...el.querySelectorAll('[data-i]:not([disabled])')]; const k = btns.indexOf(document.activeElement);
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeSelectMenu(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); btns[(k + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length]?.focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); btns[e.key === 'Home' ? 0 : btns.length - 1]?.focus(); }
    };
    document.addEventListener('pointerdown', onDoc, true); document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', closeSelectMenuQuiet); window.addEventListener('scroll', closeSelectMenuQuiet, true);
    selMenu = { el, sel, onDoc, onKey };
    sel.setAttribute('aria-expanded', 'true');
    (el.querySelector('[aria-selected="true"]') || el.querySelector('[data-i]'))?.focus({ preventScroll: true });
    el.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  function bindSelectMenus() {
    const target = (e) => { const s = e.target.closest?.('select'); return s && !s.multiple && !s.disabled && !s.size ? s : null; };
    // Maus/Finger: System-Liste unterdrücken und das eigene Menü öffnen
    document.addEventListener('mousedown', (e) => { if (target(e)) e.preventDefault(); }, true);
    let t0 = null;
    document.addEventListener('touchstart', (e) => { t0 = target(e) ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { capture: true, passive: true });
    document.addEventListener('touchend', (e) => {
      const s = target(e); if (!s || !t0) return; const tc = e.changedTouches[0];
      if (Math.hypot(tc.clientX - t0[0], tc.clientY - t0[1]) > 10) return; // war ein Wischen, kein Tippen
      e.preventDefault(); openSelectMenu(s);
    }, { capture: true, passive: false });
    document.addEventListener('click', (e) => { const s = target(e); if (s) { e.preventDefault(); openSelectMenu(s); } }, true);
    // Tastatur: Enter, Leertaste oder Alt+↓ öffnen das Menü; Pfeiltasten allein ändern den Wert wie gewohnt
    document.addEventListener('keydown', (e) => {
      const s = target(e); if (!s || selMenu) return;
      if (e.key === 'Enter' || e.key === ' ' || (e.altKey && e.key === 'ArrowDown') || e.key === 'F4') { e.preventDefault(); openSelectMenu(s); }
    }, true);
  }

  // ================================================================ Walkthrough der festlichen Effekte
  const TOUR_KEYS = ['carnival', 'easter', 'midsummer', 'christmas', 'newyear', 'birthday'];
  const tour = { step: 0 };
  const tourSeenKey = () => `fest-tour-seen-${state.account?.id}`;
  const tourOffKey = () => `fest-tour-off-${state.account?.id}`;

  function nextDateOf(key) {
    const now = T.effectiveDate();
    const n = dayNum(now);
    const hit = [...eventsForYear(now.getFullYear() - 1), ...eventsForYear(now.getFullYear()), ...eventsForYear(now.getFullYear() + 1)]
      .filter((e) => e.key === key && dayNum(e.end) >= n)
      .sort((a, b) => a.start - b.start)[0];
    return hit ? (dayNum(hit.start) <= n ? t('history.today') : longDate.format(hit.start)) : null;
  }

  function renderTour() {
    const total = TOUR_KEYS.length + 2;
    const i = tour.step;
    const ev = i >= 1 && i <= TOUR_KEYS.length ? TOUR_KEYS[i - 1] : null;
    const last = i === total - 1;
    let hero; let title; let body;
    if (i === 0) {
      hero = ['popper', 'tree', 'egg', 'cake', 'balloons'];
      title = t('tour.introTitle');
      body = `<p>${esc(t('tour.introText'))}</p>`;
    } else if (ev) {
      const f = FEST[ev];
      hero = f.set;
      title = t(`fest.${ev}`);
      const nd = nextDateOf(ev);
      const noBd = ev === 'birthday' && !state.account?.birthday;
      body = `<p class="tour-when">${esc(t(`tour.when.${ev}`))}</p>
        <p>${esc(t(`tour.desc.${ev}`))}</p>
        ${nd && !noBd ? `<p class="tour-date">📅 ${esc(t('tour.nextDate', { d: nd }))}</p>` : ''}
        ${noBd ? `<p class="tour-date">${esc(t('tour.noBirthday'))}</p>
          <button type="button" class="btn btn-ghost btn-xs" data-tour="birthday">🎂 ${esc(t('tour.addBirthday'))}</button>` : ''}`;
    } else {
      hero = ['sparkle', 'note', 'sparkle'];
      title = t('tour.outroTitle');
      body = `<p>${esc(t('tour.outroText'))}</p>`;
    }
    const dots = Array.from({ length: total }, (_, k) =>
      `<button type="button" class="tour-dot${k === i ? ' on' : ''}" data-tour-go="${k}" aria-label="${esc(t('tour.step', { i: k + 1, n: total }))}"></button>`).join('');
    $('#tour-body').innerHTML = `
      <button type="button" class="tour-close" data-tour="close" aria-label="${esc(t('tour.close'))}">✕</button>
      <div class="tour-hero fest-${ev || 'intro'}" aria-hidden="true">
        <i class="tour-glow"></i>${hero.map((e, k) => `<span style="--k:${k}">${fa(e)}</span>`).join('')}
      </div>
      <div class="tour-content" key="${i}">
        <p class="tour-step">${esc(t('tour.step', { i: i + 1, n: total }))}</p>
        <h2 id="tour-title">${esc(title)}</h2>
        ${body}
      </div>
      <div class="tour-foot">
        <div class="tour-dots">${dots}</div>
        ${tour.repeat ? `<label class="tour-optout"><input type="checkbox" id="tour-optout" ${tour.optOut ? 'checked' : ''} /> <span>${esc(t('tour.optOut'))}</span></label>` : ''}
        <div class="tour-btns">
          ${i > 0 ? `<button type="button" class="btn btn-ghost" data-tour="back">${esc(t('tour.back'))}</button>` : ''}
          <button type="button" class="btn btn-primary" data-tour="next">${esc(t(i === 0 ? 'tour.start' : last ? 'tour.done' : 'tour.next'))}</button>
        </div>
      </div>`;
  }

  function openTour() {
    const dlg = $('#fest-tour');
    if (dlg.open) return;
    tour.step = 0;
    tour.repeat = Boolean(store.get(tourSeenKey())); // ab dem zweiten Mal abwählbar
    tour.optOut = false;
    renderTour();
    dlg.showModal();
    $('[data-tour="next"]', dlg)?.focus();
  }

  function closeTour() {
    store.set(tourSeenKey(), '1');
    if (tour.optOut) store.set(tourOffKey(), '1');
    const dlg = $('#fest-tour');
    if (dlg.open) dlg.close();
  }

  function bindTour() {
    const dlg = $('#fest-tour');
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { closeTour(); return; } // Klick auf den Hintergrund
      const go = e.target.closest('[data-tour-go]');
      if (go) { tour.step = Number(go.dataset.tourGo); renderTour(); return; }
      const b = e.target.closest('[data-tour]');
      if (!b) return;
      const act = b.dataset.tour;
      if (act === 'close') closeTour();
      else if (act === 'back') { tour.step = Math.max(0, tour.step - 1); renderTour(); }
      else if (act === 'next') {
        if (tour.step >= TOUR_KEYS.length + 1) closeTour();
        else { tour.step++; renderTour(); }
      } else if (act === 'birthday') {
        closeTour();
        showPanel('profile');
        requestAnimationFrame(() => { const inp = $('#birthday-input'); inp.scrollIntoView({ block: 'center' }); inp.focus(); });
      }
    });
    dlg.addEventListener('cancel', () => { store.set(tourSeenKey(), '1'); if (tour.optOut) store.set(tourOffKey(), '1'); }); // Esc
    dlg.addEventListener('change', (e) => { if (e.target.id === 'tour-optout') tour.optOut = e.target.checked; });
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') $('[data-tour="next"]', dlg)?.click();
      if (e.key === 'ArrowLeft') $('[data-tour="back"]', dlg)?.click();
    });
  }

  // Beim ersten Mal mit aktiven Effekten einmalig zeigen (Standard ist „an“)
  function maybeShowTour() {
    if (festOn() && !store.get(tourSeenKey()) && !$('#import-dialog').open) setTimeout(openTour, 900);
  }

  // ================================================================ Sync & Import
  async function runSync() {
    const btn = $('#sync-btn');
    if (btn.classList.contains('is-busy')) return;
    btn.classList.add('is-busy');
    try {
      const r = await api('/api/sync', { method: 'POST' });
      const n = r.recent?.inserted ?? 0;
      toast(n ? t('toast.newPlays', { n: fmt(n) }) : t('toast.upToDate'));
      wr.data = null;
      await refreshAll();
    } catch (err) {
      toast(err.status === 409 ? t('toast.expired') : t('toast.syncFailed', { e: errMsg(err) }), true);
    } finally {
      btn.classList.remove('is-busy');
    }
  }

  function bindImport() {
    const dialog = $('#import-dialog');
    const input = $('#import-files');
    const zone = $('#dropzone');
    const log = $('#import-log');
    $('#import-btn').addEventListener('click', () => dialog.showModal());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

    async function handle(files) {
      const list = [...files].filter((f) => f.name.toLowerCase().endsWith('.json'));
      if (!list.length) return;
      let any = false;
      for (const file of list) {
        const li = document.createElement('li');
        li.innerHTML = `<span>${esc(file.name)}</span><span class="muted">${esc(t('import.running'))}</span>`;
        log.append(li);
        try {
          const text = await file.text();
          JSON.parse(text); // früh validieren
          const r = await api('/api/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: text });
          li.lastElementChild.className = 'ok';
          li.lastElementChild.textContent = r.unsupported && !r.candidates
            ? t('import.short')
            : t('import.result', { n: fmt(r.inserted), d: fmt(r.duplicates) });
          any = any || r.inserted > 0;
        } catch (err) {
          li.lastElementChild.className = 'err';
          li.lastElementChild.textContent = err instanceof SyntaxError ? t('import.invalid') : errMsg(err);
        }
      }
      if (any) { toast(t('import.done')); state.trends = null; wr.data = null; refreshAll(); }
    }
    input.addEventListener('change', () => { handle(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach((ty) => zone.addEventListener(ty, (e) => { e.preventDefault(); zone.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach((ty) => zone.addEventListener(ty, (e) => { e.preventDefault(); zone.classList.remove('is-over'); }));
    zone.addEventListener('drop', (e) => handle(e.dataTransfer.files));
  }

  // ================================================================ Navigation: 5 Hauptbereiche mit Unter-Reitern
  const GROUPS = {
    start: ['overview'],
    stats: ['playlists', 'top', 'genres', 'times', 'trends'], // Bereich heißt „Musik“
    history: ['wrapped', 'history'], // Bereich heißt „Rückblick“: erst Rückblick, dann Verlauf
    collection: ['records'],
    friends: ['friends'],
  };
  const SUB_LABEL = { top: 'nav.top', genres: 'nav.genres', times: 'nav.times', trends: 'nav.trends', playlists: 'nav.playlists', history: 'nav.history', wrapped: 'nav.wrapped' };
  const groupOf = (panel) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(panel)) || null;
  const PANEL_ORDER = Object.values(GROUPS).flat().concat(['profile', 'admin']);

  function paintSubtabs() {
    const el = $('#subtabs');
    if (!el) return;
    const g = groupOf(state.panel);
    const list = g ? GROUPS[g] : [];
    if (list.length < 2 || !state.spotify) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = list.map((pn) => `<button type="button" role="tab" class="subtab" data-sub="${pn}" aria-selected="${pn === state.panel}">${esc(t(SUB_LABEL[pn]))}</button>`).join('');
  }

  function paintBottomNav() {
    const nav = $('#bottom-nav');
    if (!nav) return;
    const g = groupOf(state.panel);
    $$('[data-bn]', nav).forEach((b) => {
      const on = b.dataset.bn === g;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    });
    const fb = $('#panel-tabs [data-panel="friends"]')?.dataset.badge || '';
    $('[data-bn="friends"]', nav).dataset.badge = fb;
  }

  function goGroup(g) {
    if (g === 'collection') { openRecordsTab('collection'); return; }
    showPanel(GROUPS[g][0]);
  }

  function bindBottomNav() {
    const nav = $('#bottom-nav');
    nav?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bn]');
      if (!b) return;
      if (b.dataset.bn === groupOf(state.panel)) { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); return; } // nochmal tippen = nach oben
      goGroup(b.dataset.bn);
    });
    $('#subtabs')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sub]');
      if (b && b.dataset.sub !== state.panel) showPanel(b.dataset.sub);
    });
    // Tastatur offen → Leiste ausblenden (sonst schiebt sie sich auf dem Handy über die Tastatur)
    document.addEventListener('focusin', (e) => { if (e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea, select')) document.body.classList.add('kb-open'); });
    document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.('input, textarea, select')) document.body.classList.remove('kb-open'); }, 50));
  }

  // ================================================================ Bereiche (Ebene 1) & Ansicht
  function setupTabs() {
    const tabs = $('#panel-tabs');
    const ink = document.createElement('span');
    ink.className = 'tab-ink';
    tabs.prepend(ink);
    const place = (animate) => {
      const g = groupOf(state.panel);
      const btn = $$('button[data-group]', tabs).find((b) => b.dataset.group === g) || null;
      $$('button', tabs).forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      if (!btn || btn.hidden) { ink.style.width = '0'; return; }
      ink.style.transition = animate ? '' : 'none';
      ink.style.width = `${btn.offsetWidth - 16}px`;
      ink.style.transform = `translateX(${btn.offsetLeft + 8}px)`;
      const left = btn.offsetLeft - tabs.clientWidth / 2 + btn.offsetWidth / 2;
      tabs.scrollTo({ left, behavior: animate && !reduceMotion ? 'smooth' : 'auto' });
    };
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-group]');
      if (!b) return;
      if (b.dataset.group === groupOf(state.panel)) return;
      goGroup(b.dataset.group);
    });
    window.addEventListener('resize', () => place(false));
    tabs.place = place;
  }

  function applyView() {
    const connected = Boolean(state.spotify);
    if (state.panel === 'admin' && state.account && !state.account.is_admin) state.panel = 'overview';
    const isAdmin = state.panel === 'admin' && Boolean(state.account?.is_admin);
    const isProfile = state.panel === 'profile';
    const special = isAdmin || isProfile;
    $('#view-admin').hidden = !isAdmin;
    $('#view-profile').hidden = !isProfile;
    $('#profile-btn').classList.toggle('is-active', isProfile);
    $('#view-connect').hidden = special || connected;
    $('#view-stats').hidden = special || !connected;
    $$('#view-stats .panel').forEach((p) => { p.hidden = p.dataset.panel !== state.panel; });
    $('#range-bar').hidden = !RANGE_PANELS.has(state.panel);
    $('#panel-tabs').place?.(true);
    paintSubtabs();
    paintBottomNav();
    // Segment-Pills in gerade sichtbar gewordenen Bereichen ausrichten
    requestAnimationFrame(() => $$('.segmented').forEach((s) => s.realign?.()));
  }

  // Bereich verlassen → alle Leisten und Auswahlen zurück auf den Anfang (nichts wird zwischengespeichert)
  function resetUi() {
    const changed = {};
    for (const [k, v] of Object.entries(UI_DEFAULTS)) if (state[k] !== v) { state[k] = v; changed[k] = true; }
    $('#range-control')?.setValue?.(UI_DEFAULTS.range);
    $('#timeline-mode')?.setValue?.(UI_DEFAULTS.timelineMode);
    $('#trend-mode')?.setValue?.(UI_DEFAULTS.trendMode);
    $('#rank-kind')?.setValue?.(UI_DEFAULTS.rankKind);
    $('#rank-range')?.setValue?.(UI_DEFAULTS.rankRange);
    if (changed.range && state.spotify) loadDashboard();
    if (changed.rankKind || changed.rankRange) state.ranking = null;
    try {
      Object.assign(rec, { tab: 'collection', filter: 'all', shopPage: null });
      rec.store = { view: 'room', entered: false };
      rec.studio.mode = null;
      Object.assign(fr, { compareRange: '90d', t5: 0 });
      if (wr.data && wr.data.year !== defaultWrappedYear()) wr.data = null;
      history.open.clear();
      const si = $('#search-input');
      if (si && si.value) { si.value = ''; runSearch(); }
    } catch { /* Teile noch nicht initialisiert */ }
  }

  function showPanel(panel) {
    if (!PANELS.includes(panel)) return;
    const changed = panel !== state.panel;
    if (changed && !showPanel.inVT) {
      // Richtung wie die Tab-Reihenfolge: weiter rechts → gleitet von rechts herein
      const tabs = PANEL_ORDER;
      const a = tabs.indexOf(state.panel); const b = tabs.indexOf(panel);
      const dir = a < 0 || b < 0 ? 'fade' : b > a ? 'fwd' : 'back';
      smoothSwap(() => { showPanel.inVT = true; try { showPanel(panel); } finally { showPanel.inVT = false; } }, dir);
      return;
    }
    try { if (changed && panel !== 'records' && rec.store) { rec.store = { view: 'room', entered: false }; rec.studio.mode = null; studioStopAudio(); stopRecordSong(true); document.querySelector('.store-lift')?.remove(); } } catch { /* Laden noch nicht initialisiert */ }
    try { if (changed && String(recPlayer.key || '').startsWith('track:')) stopRecordSong(true); } catch { /* noch nichts geladen */ }
    const leftGroup = changed && groupOf(panel) !== groupOf(state.panel);
    state.panel = panel;
    session.set('panel', panel);
    if (leftGroup) resetUi();
    if (showPanel.afterReset) { const f = showPanel.afterReset; showPanel.afterReset = null; f(); }
    applyView();
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    if (changed) window.scrollTo({ top: 0, behavior: 'auto' });
    if (state.spotify || panel === 'admin' || panel === 'profile') renderPanel(state.panel);
    burst(panel);
    navSync();
  }

  // Ladeleiste oben am Bildschirm (für Aktualisieren und Zeitraumwechsel)
  const loadBar = {
    n: 0,
    start() { this.n += 1; const el = $('#load-bar'); if (el) { clearTimeout(this.t); el.classList.remove('done'); el.classList.add('on'); } },
    done() {
      this.n = Math.max(0, this.n - 1);
      if (this.n) return;
      const el = $('#load-bar');
      if (!el) return;
      el.classList.add('done');
      this.t = setTimeout(() => el.classList.remove('on', 'done'), 450);
    },
  };

  async function refreshAll() {
    loadBar.start();
    try { await refreshAllInner(); } finally { loadBar.done(); }
  }

  async function refreshAllInner() {
    await loadStatus().catch((err) => {
      if (err.message !== 'unauthorized') toast(t('toast.loadFailed', { e: errMsg(err) }), true);
    });
    applyView();
    if (state.panel === 'admin') { renderEventButtons(); loadAdmin(); }
    if (!state.spotify) return;
    state.trends = null;
    state.ranking = null;
    history.days = [];
    const jobs = [loadDashboard(), loadFriends(), loadRecords(), loadOnThisDay(), loadConcerts(), window.SpotlfySongStory?.load(), loadWorldMap(), loadAdvent()];
    if (state.panel === 'history') jobs.push(loadHistory(true));
    if (state.panel === 'trends') jobs.push(loadTrends(), loadRanking());
    await Promise.all(jobs);
    loadMilestones({ celebrate: true });
  }

  function handleQueryFlags() {
    const q = new URLSearchParams(location.search);
    if (q.has('welcome')) toast(t(q.has('admin') ? 'welcome.admin' : 'welcome.user'));
    if (q.has('connected')) toast(t('toast.connected'));
    if (q.has('spotify_error')) {
      const e = q.get('spotify_error');
      toast(I.D[`sperr.${e}`] ? t(`sperr.${e}`) : t('sperr.generic', { e }), true);
    }
    // window.history ausdrücklich, weil „history“ hier der Verlaufs-Zustand ist
    if (q.get('open')) setTimeout(() => openDeepLink(q.get('open')), 600);
    if ([...q.keys()].length) window.history.replaceState(null, '', '/');
    return q.has('connected');
  }

  // ================================================================ Konto
  async function changePassword() {
    const current = prompt(t('pw.current'));
    if (current === null) return;
    const next = prompt(t('pw.new'));
    if (next === null) return;
    if (next.length < 8) return toast(t('err.passwordShort'), true);
    if (prompt(t('pw.repeat')) !== next) return toast(t('pw.mismatch'), true);
    try {
      await postJSON('/api/me/password', { current, next });
      toast(t('pw.changed'));
    } catch (err) {
      toast(errMsg(err), true);
    }
  }

  async function disconnectSpotify() {
    if (!confirm(t('confirm.disconnect'))) return;
    try {
      await api('/api/me/disconnect', { method: 'POST' });
      location.reload();
    } catch (err) {
      toast(errMsg(err), true);
    }
  }

  async function deleteAccount() {
    if (!confirm(t('confirm.delete'))) return;
    try {
      await api('/api/me', { method: 'DELETE' });
      location.href = '/login';
    } catch (err) {
      toast(t('toast.deleteFailed', { e: errMsg(err) }), true);
    }
  }

  async function saveBirthday(value) {
    if (await saveSettings({ birthday: value || null })) {
      state.account.birthday = value || null;
      toast(t('toast.saved'));
      renderProfile(state.status);
      festive.key = undefined; // neu bewerten
      updateFestive({ burst: true });
    }
  }

  async function toggleGlass() {
    const on = !T.glass();
    smoothSwap(() => T.setGlass(on), 'fade'); // sofort sichtbar, dann am Konto speichern
    $('#glass-switch').setAttribute('aria-checked', String(on));
    if (state.account) state.account.glass = on;
    if (!(await saveSettings({ glass: on }))) {
      T.setGlass(!on);
      $('#glass-switch').setAttribute('aria-checked', String(!on));
    }
  }

  async function toggleFestive() {
    const on = !festOn();
    if (await saveSettings({ festive: on })) {
      state.account.festive = on;
      $('#festive-switch').setAttribute('aria-checked', String(on));
      if (on && !store.get(tourOffKey())) openTour();
      updateFestive({ burst: on });
      renderThemeSettings();
    }
  }

  // ================================================================ Admin
  function shortAgent(ua) {
    if (!ua) return '';
    const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
    const br = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
    return [br, os].filter(Boolean).join(' · ');
  }
  const fmtDT = (d) => (d ? dateTimeFmt.format(new Date(d)) : '–');

  function userAvatar(u) {
    return u.avatar_url
      ? `<img class="avatar-sm" src="${esc(u.avatar_url)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
      : `<div class="placeholder" aria-hidden="true">${initials(u.display_name || u.id)}</div>`;
  }

  let adminAccounts = [];

  function renderAdminUsers() {
    const q = ($('#admin-search').value || '').trim().toLowerCase();
    const me = state.account?.id;
    const list = q
      ? adminAccounts.filter((u) => [u.username, u.display_name, u.email, u.spotify_user_id].some((v) => String(v || '').toLowerCase().includes(q)))
      : adminAccounts;
    $('#admin-users').innerHTML = list.length
      ? list.map((u) => `
        <li class="user-row" data-id="${u.id}">
          ${userAvatar({ ...u, display_name: u.display_name || u.username })}
          <div class="t-main">
            <div class="user-name">${esc(u.username)}
              ${u.id === me ? `<span class="tag tag-muted">${esc(t('admin.you'))}</span>` : ''}
              ${u.is_admin ? `<span class="tag tag-admin">${esc(t('role.admin'))}</span>` : ''}
              ${!u.spotify_user_id ? `<span class="tag tag-muted">${esc(t('admin.notConnected'))}</span>` : ''}
              ${u.auth_expired ? `<span class="tag tag-warn">${esc(t('status.expired'))}</span>` : ''}
              ${u.product ? `<span class="tag tag-muted">${esc(u.product)}</span>` : ''}
            </div>
            ${u.spotify_user_id ? `
              <div class="user-mail">${esc(u.display_name || '')}${u.display_name ? ' · ' : ''}${u.email ? `<a href="mailto:${esc(u.email)}">${esc(u.email)}</a>` : `<span class="muted">${esc(t('admin.noEmail'))}</span>`}</div>
              <div class="user-meta">${esc(t('profile.spotifyId'))} ${esc(u.spotify_user_id)}${u.country ? ` · ${esc(u.country)}` : ''} · ${esc(t('admin.lastSync'))} ${u.last_sync ? `${esc(relTime(u.last_sync))}${u.last_sync_ok === false ? ` (${esc(t('admin.error'))})` : ''}` : '–'}</div>`
              : ''}
            <div class="user-meta">${esc(t('admin.registeredAt'))} ${fmtDT(u.created_at)}</div>
            <div class="user-actions">
              ${u.spotify_user_id ? `<button class="btn btn-ghost btn-xs" data-act="sync" ${u.auth_expired ? `disabled title="${esc(t('status.expired'))}"` : ''}>${esc(t('btn.syncNow'))}</button>` : ''}
              ${u.id === me ? '' : `<button class="btn btn-ghost btn-xs" data-act="reset">${esc(t('admin.resetPw'))}</button>`}
              ${u.id === me ? '' : `<button class="btn btn-ghost btn-xs" data-act="${u.is_admin ? 'unadmin' : 'admin'}">${esc(t(u.is_admin ? 'admin.revokeAdmin' : 'admin.makeAdmin'))}</button>`}
              ${u.id === me ? '' : `<button class="btn btn-ghost btn-xs btn-danger" data-act="delete">${esc(t('admin.delete'))}</button>`}
            </div>
          </div>
          <div class="user-side">
            ${fmt(u.plays)} ${esc(t('kpi.plays'))}<small>${fmt(u.minutes)} ${esc(t('unit.min'))}</small>
            <small>Login ${esc(relTime(u.last_login_at) || '–')} · ${fmt(u.login_count)}×</small>
          </div>
        </li>`).join('')
      : `<li class="empty">${esc(t(q ? 'admin.noHits' : 'admin.noAccounts'))}</li>`;
  }

  async function adminAction(e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = Number(btn.closest('.user-row').dataset.id);
    const u = adminAccounts.find((x) => x.id === id);
    const name = u?.username || String(id);
    const act = btn.dataset.act;
    const base = `/api/admin/accounts/${id}`;
    try {
      if (act === 'delete') {
        if (!confirm(t('admin.confirmDelete', { n: name }))) return;
        btn.disabled = true;
        await api(base, { method: 'DELETE' });
        toast(t('admin.deleted', { n: name }));
      } else if (act === 'admin' || act === 'unadmin') {
        if (act === 'admin' && !confirm(t('admin.confirmAdmin', { n: name }))) return;
        btn.disabled = true;
        await postJSON(`${base}/admin`, { admin: act === 'admin' });
        toast(t(act === 'admin' ? 'admin.nowAdmin' : 'admin.noLongerAdmin', { n: name }));
      } else if (act === 'reset') {
        if (!confirm(t('admin.confirmReset', { n: name }))) return;
        btn.disabled = true;
        const r = await api(`${base}/reset-password`, { method: 'POST' });
        prompt(t('admin.newPw', { n: r.username }), r.password);
      } else if (act === 'sync') {
        btn.disabled = true;
        btn.textContent = t('admin.syncing');
        const r = await api(`${base}/sync`, { method: 'POST' });
        toast(`${name}: ${t('toast.newPlays', { n: fmt(r.recent?.inserted ?? 0) })}`);
      }
      await loadAdmin();
    } catch (err) {
      toast(t('admin.actionFailed', { e: errMsg(err) }), true);
      btn.disabled = false;
    }
  }

  function renderSystem(sys) {
    const c = sys.catalog;
    const rows = [
      ['sys.db', `${sys.database.size} · ${sys.database.version}`],
      ['sys.plays', fmt(c.plays)],
      ['sys.songs', `${fmt(c.tracks)}${c.tracks_pending ? ` (${t('sys.noCover', { n: fmt(c.tracks_pending) })})` : ''}`],
      ['sys.artists', `${fmt(c.artists)}${c.artists_pending ? ` (${t('sys.noGenres', { n: fmt(c.artists_pending) })})` : ''}`],
      ['profile.snapshots', fmt(c.snapshots)],
      ['sys.runs', `${fmt(sys.jobs.runs_24h)} · ${sys.jobs.errors_24h ? t('sys.errors', { n: fmt(sys.jobs.errors_24h) }) : t('sys.noErrors')}`],
      ['profile.lastSync', sys.jobs.last_run ? relTime(sys.jobs.last_run) : '–'],
      ['sys.schedule', sys.config.internalScheduler ? t('sys.every', { n: sys.config.syncIntervalMinutes }) : t('switch.off')],
      ['Keep-Alive', t(sys.config.keepAlive ? 'switch.on' : 'switch.off')],
      ['sys.tz', sys.config.timezone],
      ['sys.reg', t(sys.config.allowRegistration ? 'sys.open' : 'sys.closed')],
    ];
    $('#admin-system').innerHTML = rows.map(([k, v]) => `<dt>${esc(I.D[k] ? t(k) : k)}</dt><dd>${esc(v)}</dd>`).join('');
    $('#admin-errors').innerHTML = sys.errors.length
      ? sys.errors.map((e) => `
        <li>
          ${userAvatar({ display_name: e.username || e.display_name, id: e.user_id || '?' })}
          <div class="who">${esc(e.username || e.display_name || e.user_id || 'System')} <span>· ${esc(e.job)}</span>
            <span class="err-msg" title="${esc(e.message)}">${esc(e.message)}</span></div>
          <time datetime="${esc(e.started_at)}">${fmtDT(e.started_at)}</time>
        </li>`).join('')
      : `<li class="empty">${esc(t('admin.noErrors'))}</li>`;
  }

  async function loadAdmin() {
    if (!adminAccounts.length) $('#admin-users').innerHTML = skRows(4);
    try {
      const [d, sys] = await Promise.all([api('/api/admin/accounts'), api('/api/admin/system')]);
      const weekAgo = Date.now() - 7 * 864e5;
      countUp($('[data-admin="users"]'), d.accounts.length);
      $('[data-admin-sub="connected"]').textContent = t('admin.withSpotify', { n: fmt(d.accounts.filter((u) => u.spotify_user_id).length) });
      countUp($('[data-admin="active"]'), d.accounts.filter((u) => u.last_seen_at && new Date(u.last_seen_at) > weekAgo).length);
      countUp($('[data-admin="logins"]'), d.accounts.reduce((a, u) => a + (u.login_count || 0), 0));
      countUp($('[data-admin="plays"]'), d.accounts.reduce((a, u) => a + (u.plays || 0), 0));
      adminAccounts = d.accounts;
      renderAdminUsers();
      renderSystem(sys);
      loadBackupInfo();
      $('#admin-logins').innerHTML = d.logins.length
        ? d.logins.map((l) => `
          <li>
            ${userAvatar({ ...l, display_name: l.username, id: String(l.account_id) })}
            <div class="who">${esc(l.username)} <span>${esc([l.display_name, l.email, shortAgent(l.user_agent)].filter(Boolean).join(' · '))}</span></div>
            <time datetime="${esc(l.at)}">${fmtDT(l.at)}</time>
          </li>`).join('')
        : `<li class="empty">${esc(t('admin.noLogins'))}</li>`;
    } catch (err) {
      if (err.message !== 'unauthorized') toast(t('admin.actionFailed', { e: errMsg(err) }), true);
    }
  }

  // ================================================================ Ladezustände (Skeletons)
  const SK_ROW = '<li class="sk-row" aria-hidden="true"><span class="sk sk-cover"></span><span class="sk-lines"><span class="sk sk-line"></span><span class="sk sk-line short"></span></span></li>';
  const skRows = (n) => SK_ROW.repeat(n);
  const skInsights = (n) => '<div class="insight sk-card" aria-hidden="true"><span class="sk sk-icon"></span><span class="sk sk-line short"></span><span class="sk sk-line"></span></div>'.repeat(n);
  const skBlock = (h, cls = '') => `<div class="sk sk-block ${cls}" style="height:${h}px" aria-hidden="true"></div>`;
  const skCard = (inner) => `<section class="card sk-wrap" aria-busy="true">${inner}</section>`;

  function showDashboardSkeleton() {
    $('#view-stats').classList.add('is-loading');
    $$('[data-kpi]').forEach((el) => { el.innerHTML = '<span class="sk sk-num"></span>'; el.dataset.value = 0; });
    $$('[data-kpi-sub]').forEach((el) => { el.innerHTML = '<span class="sk sk-line short"></span>'; });
    $('#insights').innerHTML = skInsights(4);
    $('#time-insights').innerHTML = skInsights(4);
    ['#overview-artists', '#overview-tracks', '#genres'].forEach((s) => { $(s).innerHTML = skRows(5); });
    $('#top-artists').innerHTML = skRows(6);
    $('#top-tracks').innerHTML = skRows(8);
    $('#podium').innerHTML = [2, 1, 3].map((p) => `<div class="podium-item p${p}"><div class="pimg-wrap"><div class="pimg sk"></div></div><span class="sk sk-line short"></span></div>`).join('');
    $('#heatmap').innerHTML = skBlock(190, 'sk-span');
    $('#donut-center').innerHTML = '';
  }

  // ================================================================ Allgemeines: Dialoge & Konfetti
  const LINK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>';
  const CLOSE_BTN = (extra = '') => `<button type="button" class="tour-close ${extra}" data-close-dialog aria-label="${esc(t('tour.close'))}">✕</button>`;

  function confetti(container = $('#fx-layer'), n = 36) {
    if (reduceMotion || !container) return;
    const colors = ['#ff5d8f', '#ffd23f', '#3ec5ff', '#7ae582', '#b892ff', '#ff8c42'];
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'fx-p fx-burst fx-conf';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--x', `${rnd(4, 96)}%`);
      p.style.setProperty('--dx', `${rnd(-15, 15)}vw`);
      p.style.setProperty('--dy', `${rnd(-50, -20)}vh`);
      p.style.setProperty('--rot', `${rnd(-300, 300)}deg`);
      p.style.setProperty('--dur', `${rnd(1.8, 3)}s`);
      p.style.setProperty('--delay', `${rnd(0, 0.4)}s`);
      p.addEventListener('animationend', () => p.remove());
      setTimeout(() => p.remove(), 4500);
      container.appendChild(p);
    }
  }

  // Erst zeigen, wenn kein anderer Dialog offen ist (z. B. Walkthrough)
  function whenNoDialog(fn) {
    if (!document.querySelector('dialog[open]')) { fn(); return; }
    const iv = setInterval(() => { if (!document.querySelector('dialog[open]')) { clearInterval(iv); setTimeout(fn, 400); } }, 800);
  }

  const PERIODS = ['today', '7d', '30d', '90d', '365d', 'all'];
  const periodName = (r) => t(`period.${r}`);
  const compactFmt = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });

  // Lückenlose Monatsreihe (YYYY-MM) zwischen erstem und letztem Monat
  function fillMonths(rows, key) {
    if (!rows.length) return { labels: [], values: [] };
    const map = new Map(rows.map((r) => [r.month, r[key]]));
    const [y0, m0] = rows[0].month.split('-').map(Number);
    const [y1, m1] = rows.at(-1).month.split('-').map(Number);
    const labels = [];
    for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y++, m = 1) : m++) labels.push(`${y}-${String(m).padStart(2, '0')}`);
    return { labels, values: labels.map((l) => map.get(l) || 0) };
  }

  // ================================================================ Aktuell läuft
  const np = { data: null, fetchedAt: 0, lastPoll: 0, timer: null, tick: null };

  async function pollNowPlaying(fresh = false) {
    if (!state.spotify || state.spotify.auth_expired || document.visibilityState !== 'visible') return;
    np.lastPoll = Date.now();
    try {
      // fresh: direkt nach einem Befehl – Server-Zwischenspeicher umgehen, sonst bleibt der alte Song bis zu 10 s stehen
      const d = await api(`/api/now-playing${fresh || np.pending ? '?fresh=1' : ''}`);
      // Nach einem Skip meldet Spotify kurz noch den alten Song – den ignorieren
      if (np.pending) {
        const stale = d?.playing && (np.pending.from ? np.pending.from.includes(d.track?.id) : d.is_playing !== np.pending.want);
        if (Date.now() < np.pending.until && stale) return;
        np.pending = null;
      }
      $('#now-playing')?.classList.remove('np-skipping');
      setNpData(d);
      np.fetchedAt = Date.now();
      if (d?.playing && !np.next && np.nextFor !== d.track.id) { np.nextFor = d.track.id; loadNpNext(d.track.id); }
    } catch {
      if (np.pending) return;
      np.data = null;
    }
    renderNowPlaying();
  }
  // Beim Skippen alle Songs merken, von denen gerade weggesprungen wurde – auch bei schnellem Mehrfach-Skip
  // meldet Spotify sie noch kurz, und die Karte soll dann nicht zurückspringen
  // (target: der Song, zu dem gesprungen wird – der darf natürlich nicht als „veraltet“ gelten)
  function skipPending(id, target = null) {
    const keep = np.pending?.from && Date.now() < np.pending.until ? np.pending.from : [];
    return { from: [...new Set([...keep, id])].filter((x) => x !== target).slice(-6), until: Date.now() + 6000 };
  }
  // Verlauf der gezeigten Songs – damit ⏮ sofort zum vorherigen springt
  function setNpData(d, mode = '') {
    const old = np.data;
    np.hist = np.hist || [];
    if (mode !== 'back' && old?.playing && d?.playing && old.track.id !== d.track.id && np.hist[np.hist.length - 1]?.track.id !== old.track.id) {
      np.hist.push({ duration_ms: old.duration_ms, timesPlayed: old.timesPlayed, track: old.track });
      if (np.hist.length > 30) np.hist.shift();
      np.prevGuess = null;
    }
    np.data = d;
  }
  // Nächsten (und ggf. zuletzt gehörten) Song vorab holen, damit ⏭/⏮ sofort umschalten
  async function loadNpNext(id, tries = 0) {
    np.next = null;
    if (np.ctlOff) return;
    try {
      const r = await api(`/api/player/queue${np.hist?.length ? '' : '?prev=1'}`);
      if (np.data?.track?.id !== id) return;
      // Direkt nach einem Skip kennt Spotifys Warteschlange den neuen Song oft noch nicht → kurz darauf erneut fragen
      if (r.current && r.current !== id) { if (tries < 4) setTimeout(() => { if (np.data?.track?.id === id && !np.next) loadNpNext(id, tries + 1); }, 700 + tries * 500); return; }
      for (const x of [r.next, r.prev]) if (x?.track.image) { const im = new Image(); im.src = x.track.image; }
      if (r.prev && !np.hist?.length) np.prevGuess = r.prev;
      if (r.next) np.next = r.next;
    } catch { /* egal */ }
  }

  function renderNowPlaying() {
    const el = $('#now-playing');
    const d = np.data;
    if (!d?.playing) { el.hidden = true; el.innerHTML = ''; delete el.dataset.track; return; }
    const tr = d.track;
    if (el.dataset.track !== tr.id) {
      el.dataset.track = tr.id; el.classList.remove('np-skipping');
      el.innerHTML = `
        <button type="button" class="np-main" data-stage title="${esc(t('stage.tap'))}" aria-label="${esc(`${t('stage.open')}: ${tr.name}`)}">
          <span class="np-cover">${imgOrPlaceholder(tr.image, tr.name)}</span>
          <span class="np-text">
            <span class="np-label"><span class="np-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="np-state"></span></span>
            <span class="np-title">${esc(tr.name)}</span>
            <span class="np-sub">${esc(tr.artists)}<span class="np-count"></span></span>
          </span>
        </button>
        <span class="np-ctl${state.spotify?.product === 'premium' ? ' prem' : ''}"${np.ctlOff ? ' hidden' : ''}>
          <button type="button" data-np="previous" aria-label="${esc(t('stage.ctlPrev'))}" title="${esc(t('stage.ctlPrev'))}">${NP_ICON.prev}</button>
          <button type="button" data-np="toggle"></button>
          <button type="button" data-np="next" aria-label="${esc(t('stage.ctlNext'))}" title="${esc(t('stage.ctlNext'))}">${NP_ICON.next}</button>
        </span>
        <a class="np-open" href="${esc(tr.url)}" target="_blank" rel="noopener" title="${esc(t('np.open'))}" aria-label="${esc(t('np.open'))}">${LINK_ICON}</a>
        <span class="np-progress" aria-hidden="true"><span></span></span>`;
      el.classList.remove('np-in');
      void el.offsetWidth;
      el.classList.add('np-in');
      if (!(np.next && np.nextFor === tr.id)) loadNpNext(tr.id);
    }
    el.classList.toggle('paused', !d.is_playing);
    const tg = $('[data-np=toggle]', el);
    if (tg && tg.dataset.on !== String(d.is_playing)) {
      tg.dataset.on = String(d.is_playing); tg.innerHTML = d.is_playing ? NP_ICON.pause : NP_ICON.play;
      const lbl = t(d.is_playing ? 'stage.ctlPause' : 'stage.ctlPlay'); tg.setAttribute('aria-label', lbl); tg.title = lbl;
    }
    $('.np-state', el).textContent = t(d.is_playing ? 'np.playing' : 'np.paused');
    $('.np-count', el).textContent = ` · ${d.timesPlayed ? t('np.times', { n: fmt(d.timesPlayed) }) : t('np.first')}`;
    el.hidden = false;
    updateNpProgress();
  }

  // Weiter / Zurück / Pause direkt aus der Karte
  const NP_ICON = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.4v14H6zM20 5.6v12.8L9.4 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 5H18v14h-2.4zM4 5.6v12.8L14.6 12z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/></svg>',
  };
  async function npControl(action) {
    const d = np.data;
    if (np.ctlBusy || !d?.playing) return;
    if (action === 'toggle') action = d.is_playing ? 'pause' : 'play';
    np.ctlBusy = true; setTimeout(() => { np.ctlBusy = false; }, 400);
    const undo = { data: d, fetchedAt: np.fetchedAt, hist: (np.hist || []).slice(), prevGuess: np.prevGuess, next: np.next };
    const pos = d.progress_ms + (d.is_playing ? Date.now() - np.fetchedAt : 0);
    // sofort umschalten, Spotify bekommt den Befehl parallel
    if (action === 'play' || action === 'pause') {
      np.data = { ...d, progress_ms: Math.min(d.duration_ms, d.progress_ms + (d.is_playing ? Date.now() - np.fetchedAt : 0)), is_playing: action === 'play' };
      np.fetchedAt = Date.now(); renderNowPlaying();
      np.pending = { want: action === 'play', until: Date.now() + 5000 };
    } else if (action === 'next' && np.next) {
      np.pending = skipPending(d.track.id, np.next.track.id);
      setNpData({ playing: true, is_playing: true, progress_ms: 0, duration_ms: np.next.duration_ms, track: np.next.track, timesPlayed: np.next.timesPlayed });
      np.fetchedAt = Date.now(); np.next = null; renderNowPlaying();
    } else if (action === 'previous' && pos > 3500) {
      np.data = { ...d, progress_ms: 0 }; np.fetchedAt = Date.now(); renderNowPlaying(); // Spotify springt an den Songanfang
    } else if (action === 'previous' && (np.hist?.length || np.prevGuess)) {
      const pv = np.hist.pop() || np.prevGuess; np.prevGuess = null;
      np.pending = skipPending(d.track.id, pv.track.id);
      setNpData({ playing: true, is_playing: true, progress_ms: 0, duration_ms: pv.duration_ms, track: pv.track, timesPlayed: pv.timesPlayed }, 'back');
      np.next = { duration_ms: d.duration_ms, timesPlayed: d.timesPlayed, track: d.track }; np.nextFor = pv.track.id; // danach wieder der verlassene Song
      np.fetchedAt = Date.now(); renderNowPlaying();
    } else if (action === 'next' || action === 'previous') {
      // Nichts vorgeladen: sofort sichtbar reagieren, bis Spotify den neuen Song meldet
      np.pending = skipPending(d.track.id); $('#now-playing')?.classList.add('np-skipping');
    }
    try {
      await api(`/api/player/${action}`, { method: 'POST' });
      // Spotify braucht unterschiedlich lange, bis der neue Stand ankommt – engmaschig nachfragen, bis er da ist
      [250, 500, 800, 1100, 1500, 2000, 2600, 3300, 4200, 6000].forEach((ms) => setTimeout(() => { if (ms <= 800 || np.pending || $('#now-playing')?.classList.contains('np-skipping')) pollNowPlaying(true); }, ms));
    } catch (err) {
      $('#now-playing')?.classList.remove('np-skipping'); np.pending = null; np.data = undo.data; np.fetchedAt = undo.fetchedAt; np.hist = undo.hist; np.prevGuess = undo.prevGuess; np.next = undo.next; renderNowPlaying();
      setTimeout(pollNowPlaying, 300);
      toast(err.key && I.D[`err.${err.key}`] ? t(`err.${err.key}`) : t('err.playerFailed'), true);
      if (err.key === 'playerPremium') { np.ctlOff = true; const c = $('#now-playing .np-ctl'); if (c) c.hidden = true; }
    }
  }

  function updateNpProgress() {
    const d = np.data;
    if (!d?.playing) return;
    const pos = Math.min(d.duration_ms, d.progress_ms + (d.is_playing ? Date.now() - np.fetchedAt : 0));
    const bar = $('#now-playing .np-progress span');
    if (bar) bar.style.width = `${d.duration_ms ? (pos / d.duration_ms) * 100 : 0}%`;
    // Song zu Ende → gleich nachsehen, was als Nächstes läuft
    if (d.is_playing && pos >= d.duration_ms && Date.now() - np.lastPoll > 4000) pollNowPlaying();
  }

  function startNowPlaying() {
    if (np.timer || !state.spotify || state.spotify.missing_scopes?.includes('user-read-currently-playing')) return;
    pollNowPlaying();
    np.timer = setInterval(pollNowPlaying, 20_000);
    np.tick = setInterval(updateNpProgress, 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pollNowPlaying(); });
  }

  // Nacht- & Uhrmodus: eigene Vollbild-Ansicht (große Uhr, Song, Sleep-Timer)
  function openNight() {
    if (!window.SpotlfyNight) return;
    window.SpotlfyNight.open({
      initial: np.data, fetchedAt: np.fetchedAt,
      onData: (d) => { np.data = d; np.fetchedAt = Date.now(); np.lastPoll = Date.now(); renderNowPlaying(); },
      onClose: () => { renderNowPlaying(); $('#night-btn')?.focus({ preventScroll: true }); },
    });
  }

  // Tippen auf „Läuft gerade“ öffnet die Now Playing Stage im Vollbild
  function openStage() {
    if (!window.SpotlfyStage) return;
    stopRecordSong();
    window.SpotlfyStage.open({
      initial: np.data,
      onInfo: (d) => { if (d?.playing) openDetail('track', d.track.id, d.track); },
      onData: (d) => { np.data = d; np.fetchedAt = Date.now(); np.lastPoll = Date.now(); renderNowPlaying(); },
      onClose: () => { renderNowPlaying(); $('#now-playing .np-main')?.focus({ preventScroll: true }); },
    });
  }

  // ================================================================ Hinweise: Datenschutz & neue Berechtigungen
  function renderNotices() {
    const acc = state.account;
    const sp = state.spotify;
    $('#privacy-banner').hidden = !acc || acc.privacy_accepted;
    const scopeKey = 'scope-dismiss';
    const dismissed = Number(store.get(scopeKey, 0)) > Date.now();
    $('#scope-banner').hidden = !sp || sp.auth_expired || !sp.missing_scopes?.length || dismissed;
  }

  async function acceptPrivacy() {
    try {
      await api('/api/me/privacy', { method: 'POST' });
      state.account.privacy_accepted = true;
      renderNotices();
      toast(t('toast.saved'));
    } catch (err) {
      toast(errMsg(err), true);
    }
  }

  // ================================================================ Details zu Song / Künstler
  // fallback: Songdaten von Spotify, falls der Song noch nicht in der eigenen Statistik ist
  async function openDetail(kind, key, fallback) {
    const dlg = $('#detail-dialog');
    const body = $('#detail-body');
    body.innerHTML = `${CLOSE_BTN('detail-close')}
      <div class="detail-head"><span class="sk sk-cover-lg"></span><span class="sk-lines"><span class="sk sk-line short"></span><span class="sk sk-line"></span></span></div>
      ${skBlock(70)}${skBlock(150)}`;
    if (!dlg.open) dlg.showModal();
    try {
      const d = await api(kind === 'track' ? `/api/track/${encodeURIComponent(key)}` : `/api/artist?name=${encodeURIComponent(key)}`);
      renderDetail(d);
    } catch (err) {
      if (err.key === 'notFound' && fallback) { renderDetailFallback(fallback); return; }
      body.innerHTML = `${CLOSE_BTN('detail-close')}<p class="empty detail-empty">${esc(err.key === 'notFound' ? t('detail.notFound') : errMsg(err))}</p>`;
    }
  }

  function renderDetailFallback(tr) {
    $('#detail-body').innerHTML = `${CLOSE_BTN('detail-close')}
      <div class="detail-head">
        <div class="detail-cover">${imgOrPlaceholder(tr.image, tr.name)}</div>
        <div class="detail-who">
          <span class="detail-kind">${esc(t('detail.track'))}</span>
          <h2 id="detail-title">${esc(tr.name)}</h2>
          <p class="muted small">${esc(tr.artists)}${tr.album ? ` · ${esc(tr.album)}` : ''}</p>
        </div>
      </div>
      <p class="empty detail-empty">${esc(t('detail.notInStats'))}</p>
      ${tr.url ? `<a class="btn btn-primary detail-open" href="${esc(tr.url)}" target="_blank" rel="noopener">${LINK_ICON}<span>${esc(t('np.open'))}</span></a>` : ''}`;
  }

  function renderDetail(d) {
    const isArtist = d.type === 'artist';
    const fav = d.favourite || {};
    const stat = (label, val) => `<div class="dstat"><span>${esc(label)}</span><b>${val}</b></div>`;
    const genreLine = isArtist && d.main_genre
      ? `<p class="muted small">${esc(genreName(d.main_genre))}${d.styles?.length ? ` · ${d.styles.slice(0, 3).map(esc).join(', ')}` : ''}</p>` : '';
    const sub = isArtist
      ? genreLine
      : `<p class="muted small"><button type="button" class="link-btn inline" data-detail-artist="${esc(d.artist)}">${esc(d.artists)}</button>${d.album ? ` · ${esc(d.album)}` : ''}</p>`;
    const maxPlays = Math.max(1, ...(d.topTracks || []).map((x) => x.plays));
    $('#detail-body').innerHTML = `${CLOSE_BTN('detail-close')}
      <div class="detail-head">
        <div class="detail-cover${isArtist ? ' round' : ''}">${imgOrPlaceholder(d.image, d.name)}</div>
        <div class="detail-who">
          <span class="detail-kind">${esc(t(isArtist ? 'detail.artist' : 'detail.track'))} · ${esc(t('detail.rank', { n: fmt(d.rank) }))}</span>
          <h2 id="detail-title">${esc(d.name)}</h2>
          ${sub}
        </div>
      </div>
      <div class="detail-stats">
        ${stat(t('kpi.plays'), fmt(d.plays))}
        ${stat(t('detail.minutes'), fmt(d.minutes))}
        ${isArtist ? stat(t('kpi.songs'), fmt(d.tracks)) : ''}
        ${stat(t('detail.first'), esc(dateFmtYear.format(new Date(d.first))))}
        ${stat(t('detail.last'), esc(relTime(d.last)))}
        ${stat(t('insight.favTime'), fav.hour != null ? esc(`${DAYS[fav.weekday]} · ${hourRange(fav.hour)}`) : '–')}
      </div>
      <h3 class="detail-h">${esc(t(isArtist ? 'detail.minutesPerMonth' : 'detail.playsPerMonth'))}</h3>
      <div class="chart-wrap short"><canvas id="detail-chart" role="img" aria-label="${esc(t('detail.perMonth'))}"></canvas></div>
      ${isArtist
        ? `<h3 class="detail-h">${esc(t('detail.topSongs'))}</h3>
           <ol class="rank-bars">${d.topTracks.map((x, i) => `
             <li class="rb" data-detail-track="${esc(x.id)}">
               <span class="num">${i + 1}</span>
               <div class="cover">${imgOrPlaceholder(x.image, x.name)}</div>
               <div class="rb-main"><div class="rb-title">${esc(x.name)}</div><div class="rb-bar"><span data-w="${Math.max(3, (x.plays / maxPlays) * 100)}"></span></div></div>
               <div class="rb-val">${fmt(x.plays)}×<small>${fmt(x.minutes)} ${esc(t('unit.min'))}</small></div>
             </li>`).join('')}</ol>`
        : ''}
      ${d.url ? `<a class="btn btn-primary detail-open" href="${esc(d.url)}" target="_blank" rel="noopener">${LINK_ICON}<span>${esc(t('np.open'))}</span></a>` : ''}`;
    growBars($('#detail-body'), '.rb-bar span');
    const { labels, values } = fillMonths(d.monthly || [], isArtist ? 'minutes' : 'plays');
    intensityBars('detail', $('#detail-chart'), labels.map((l) => monthFmt.format(new Date(`${l}-15`))), values,
      (i) => monthFmtLong.format(new Date(`${labels[i]}-15`)));
    if (isArtist) charts.detail.options.plugins.tooltip.callbacks.label = (item) => t('n.minutes', { n: fmt(item.raw) });
    else charts.detail.options.plugins.tooltip.callbacks.label = (item) => `${fmt(item.raw)}×`;
  }

  // ================================================================ Suche im Verlauf
  let searchTimer;
  let searchSeq = 0;
  const hl = (text, q) => {
    const s = String(text || '');
    const i = s.toLowerCase().indexOf(q.toLowerCase());
    return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<mark>${esc(s.slice(i, i + q.length))}</mark>${esc(s.slice(i + q.length))}`;
  };

  async function runSearch() {
    const q = $('#search-input').value.trim();
    const box = $('#search-results');
    if (q.length < 2) { box.hidden = true; box.innerHTML = ''; $('#history').hidden = false; return; }
    const seq = ++searchSeq;
    box.hidden = false;
    $('#history').hidden = true;
    $('#history-more').hidden = true;
    box.innerHTML = `<ul class="search-tracks">${skRows(4)}</ul>`;
    try {
      const r = await api(`/api/search?q=${encodeURIComponent(q)}`);
      if (seq !== searchSeq) return;
      if (!r.tracks.length && !r.artists.length) { box.innerHTML = `<p class="empty">${esc(t('search.none', { q }))}</p>`; return; }
      box.innerHTML = `
        ${r.artists.length ? `<h3 class="search-h">${esc(t('kpi.artists'))}</h3>
          <div class="search-artists">${r.artists.map((a) => `
            <button type="button" class="artist-chip" data-detail-artist="${esc(a.name)}">
              <span class="cover round">${imgOrPlaceholder(a.image, a.name)}</span>
              <span class="ac-text"><b>${hl(a.name, q)}</b><small>${esc(t('search.artistSub', { plays: fmt(a.plays), min: fmt(a.minutes) }))}</small></span>
            </button>`).join('')}</div>` : ''}
        ${r.tracks.length ? `<h3 class="search-h">${esc(t('kpi.songs'))}</h3>
          <ul class="search-tracks">${r.tracks.map((x) => `
            <li class="track" data-detail-track="${esc(x.id)}">
              <div class="cover">${imgOrPlaceholder(x.image, x.name)}</div>
              <div class="t-main"><div class="t-title">${hl(x.name, q)}</div><div class="t-sub">${hl(x.artists, q)}</div></div>
              <div class="t-stat"><b>${fmt(x.plays)}×</b><small>${esc(t('search.since', { d: dateFmtYear.format(new Date(x.first)) }))}</small></div>
            </li>`).join('')}</ul>` : ''}`;
    } catch (err) {
      if (seq === searchSeq) box.innerHTML = `<p class="empty">${esc(errMsg(err))}</p>`;
    }
  }

  function bindSearch() {
    const input = $('#search-input');
    input.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 280); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(searchTimer); runSearch(); input.blur(); } });
  }

  // ================================================================ Meilensteine (Hörminuten & Tagesserie)
  const ms = { data: null };
  const MS_ICON = { minutes: '🎧', streak: '🔥' };
  const msName = (m) => (m.kind === 'minutes' ? t('ms.minutesName', { n: fmt(m.value) }) : t('ms.streakName', { n: fmt(m.value) }));
  const msShort = (m) => (m.value >= 1e6 ? compactFmt.format(m.value) : fmt(m.value));

  async function loadMilestones({ celebrate = false } = {}) {
    if (!state.spotify) return;
    try {
      ms.data = await api('/api/milestones');
    } catch {
      return;
    }
    renderMilestones();
    if (celebrate) whenNoDialog(celebrateMilestones);
  }

  function renderMilestones() {
    const d = ms.data;
    const card = $('#milestones-card');
    if (!d) { card.hidden = true; return; }
    card.hidden = false;
    const nm = d.next.minutes;
    const ns = d.next.streak;
    const hint = d.activeToday ? t('ms.todayDone') : d.currentStreak ? t('ms.keepAlive') : t('ms.startStreak');
    const badge = (m) => `
      <li class="ms-badge ms-${m.kind}${m.achieved ? ' on' : ''}" title="${esc(msName(m))}${m.at ? ` · ${esc(dateFmtYear.format(parseDay(m.at)))}` : ''}">
        <span class="ms-badge-ico" aria-hidden="true">${m.achieved ? MS_ICON[m.kind] : '🔒'}</span>
        <b>${esc(msShort(m))}</b>
        <small>${esc(m.kind === 'minutes' ? t('unit.min') : tn('unit.dayWord', m.value))}</small>
      </li>`;
    $('#milestones').innerHTML = `
      <div class="ms-progress">
        <div class="ms-prog">
          <span class="ms-ico" aria-hidden="true">🎧</span>
          <div class="ms-prog-main">
            <div class="ms-prog-top"><b>${fmt(d.totalMinutes)}</b> <span>${esc(t('ms.totalMinutes'))}</span></div>
            <div class="ms-bar"><span data-w="${nm ? Math.round(nm.progress * 100) : 100}"></span></div>
            <small class="muted">${esc(nm ? t('ms.toNext', { n: fmt(nm.value - d.totalMinutes), goal: fmt(nm.value) }) : t('ms.allDone'))}</small>
          </div>
        </div>
        <div class="ms-prog">
          <span class="ms-ico${d.currentStreak ? ' burning' : ''}" aria-hidden="true">🔥</span>
          <div class="ms-prog-main">
            <div class="ms-prog-top"><b>${esc(tn('unit.day', d.currentStreak, { n: fmt(d.currentStreak) }))}</b> <span>${esc(t('ms.currentStreak'))}</span></div>
            <div class="ms-bar streak"><span data-w="${ns ? Math.round(ns.progress * 100) : 100}"></span></div>
            <small class="muted">${esc(hint)} · ${esc(t('ms.best', { n: fmt(d.bestStreak) }))}</small>
          </div>
        </div>
      </div>
      <h3 class="ms-h">${esc(t('ms.minutesTitle'))}</h3>
      <ul class="ms-badges">${d.items.filter((m) => m.kind === 'minutes').map(badge).join('')}</ul>
      <h3 class="ms-h">${esc(t('ms.streakTitle'))}</h3>
      <ul class="ms-badges">${d.items.filter((m) => m.kind === 'streak').map(badge).join('')}</ul>`;
    growBars($('#milestones'), '.ms-bar span');
  }

  async function celebrateMilestones() {
    const d = ms.data;
    if (!d) return;
    const unseen = d.items.filter((m) => m.achieved && !d.seen.includes(m.id));
    if (!unseen.length) return;
    const top = [...unseen].sort((a, b) => (b.at || '').localeCompare(a.at || '') || b.value - a.value);
    const main = top[0];
    const dlg = $('#milestone-dialog');
    $('#ms-dlg-body').innerHTML = `${CLOSE_BTN()}
      <div class="ms-dlg-hero"><div class="ms-dlg-fx"></div><span class="ms-dlg-ico">${MS_ICON[main.kind]}</span></div>
      <div class="ms-dlg-text">
        <p class="tour-step">${esc(t('ms.reached'))}</p>
        <h2 id="ms-dlg-title">${esc(unseen.length === 1 ? msName(main) : t('ms.reachedMany', { n: unseen.length }))}</h2>
        ${unseen.length === 1
          ? `<p class="muted">${esc(main.at ? t('ms.reachedOn', { d: dateFmtYear.format(parseDay(main.at)) }) : '')}</p>`
          : `<ul class="ms-dlg-list">${top.slice(0, 6).map((m) => `<li><span>${MS_ICON[m.kind]}</span>${esc(msName(m))}<small>${m.at ? esc(dateFmtYear.format(parseDay(m.at))) : ''}</small></li>`).join('')}</ul>`}
        <button type="button" class="btn btn-primary" data-close-dialog>${esc(t('ms.great'))}</button>
      </div>`;
    dlg.showModal();
    setTimeout(() => confetti($('.ms-dlg-fx', dlg), 40), 150);
    d.seen = [...d.seen, ...unseen.map((m) => m.id)];
    postJSON('/api/milestones/seen', { ids: unseen.map((m) => m.id) }).catch(() => {});
  }

  // ================================================================ Playlist aus der Statistik
  const pl = { range: '30d', size: 25, name: '', nameEdited: false, busy: false, result: null };
  const plDefaultName = () => t('pl.defaultName', { n: pl.size, p: periodName(pl.range) });

  function renderPlaylistDialog(recent = null) {
    const needsReauth = state.spotify?.missing_scopes?.includes('playlist-modify-private');
    const body = $('#pl-body');
    if (pl.result) {
      const r = pl.result;
      body.innerHTML = `${CLOSE_BTN()}
        <div class="pl-done"><div class="pl-fx"></div>
          <div class="pl-done-cover">${imgOrPlaceholder(r.image, r.name)}</div>
          <h2 id="pl-title">${esc(t('pl.done'))}</h2>
          <p class="muted">${esc(t('pl.doneText', { name: r.name, n: r.count }))}</p>
          <a class="btn btn-primary" href="${esc(r.url)}" target="_blank" rel="noopener">${LINK_ICON}<span>${esc(t('np.open'))}</span></a>
          <button type="button" class="btn btn-ghost" data-pl="again">${esc(t('pl.again'))}</button>
        </div>`;
      return;
    }
    if (!pl.nameEdited) pl.name = plDefaultName();
    const chip = (attr, val, label, cur) => `<button type="button" class="chip-btn" data-${attr}="${val}" aria-pressed="${String(val) === String(cur)}">${esc(label)}</button>`;
    body.innerHTML = `${CLOSE_BTN()}
      <header class="pl-head"><span class="pl-ico" aria-hidden="true">🎶</span><div><h2 id="pl-title">${esc(t('pl.title'))}</h2><p class="muted small">${esc(t('pl.sub'))}</p></div></header>
      ${needsReauth ? `<div class="notice inline"><span class="notice-icon">✨</span><div class="notice-text"><p class="small">${esc(t('pl.reauth'))}</p></div><a class="btn btn-primary btn-xs" href="/auth/login">${esc(t('btn.reconnect'))}</a></div>` : ''}
      <h3 class="pl-label">${esc(t('pl.period'))}</h3>
      <div class="chips">${PERIODS.map((r) => chip('pl-range', r, periodName(r), pl.range)).join('')}</div>
      <h3 class="pl-label">${esc(t('pl.size'))}</h3>
      <div class="chips">${[10, 25, 50, 100].map((n) => chip('pl-size', n, t('pl.songs', { n }), pl.size)).join('')}</div>
      <h3 class="pl-label">${esc(t('pl.name'))}</h3>
      <input class="pl-name" id="pl-name" type="text" maxlength="100" value="${esc(pl.name)}" />
      <p class="muted small">${esc(t('pl.privateNote'))}</p>
      <button type="button" class="btn btn-primary pl-create" data-pl="create" ${needsReauth || pl.busy ? 'disabled' : ''}>${esc(t(pl.busy ? 'pl.creating' : 'pl.create'))}</button>
      <div class="pl-recent" id="pl-recent">${recent ? renderRecentPlaylists(recent) : ''}</div>`;
    $('#pl-name').addEventListener('input', (e) => { pl.name = e.target.value; pl.nameEdited = true; });
  }

  const renderRecentPlaylists = (items) => (items.length
    ? `<h3 class="pl-label">${esc(t('pl.recent'))}</h3><ul class="pl-list">${items.map((p) => `
        <li><a href="${esc(p.url)}" target="_blank" rel="noopener"><b>${esc(p.name)}</b><small>${esc(t('pl.songs', { n: p.track_count }))} · ${esc(relTime(p.created_at))}</small></a></li>`).join('')}</ul>`
    : '');

  async function openPlaylistDialog() {
    Object.assign(pl, { range: state.range, size: 25, nameEdited: false, busy: false, result: null });
    renderPlaylistDialog();
    $('#playlist-dialog').showModal();
    try {
      const r = await api('/api/playlists');
      pl.recent = r.items;
      const box = $('#pl-recent');
      if (box) box.innerHTML = renderRecentPlaylists(r.items);
    } catch { /* egal */ }
  }

  async function createPlaylist() {
    if (pl.busy) return;
    pl.busy = true;
    pl.name = $('#pl-name')?.value || pl.name;
    renderPlaylistDialog(pl.recent);
    try {
      pl.result = await postJSON('/api/playlists', {
        range: pl.range,
        size: pl.size,
        name: pl.name.trim() || plDefaultName(),
        description: t('pl.description', { p: periodName(pl.range), d: dateFmtYear.format(new Date()) }),
      });
      pl.busy = false;
      renderPlaylistDialog();
      setTimeout(() => confetti($('#pl-body .pl-fx'), 30), 100);
    } catch (err) {
      pl.busy = false;
      if (err.key === 'needsReauth' && state.spotify) {
        state.spotify.missing_scopes = [...new Set([...(state.spotify.missing_scopes || []), 'playlist-modify-private'])];
      }
      renderPlaylistDialog(pl.recent);
      toast(errMsg(err), true);
    }
  }

  // ================================================================ Jahresrückblick
  const wr = { data: null, loading: false };

  function defaultWrappedYear() {
    const d = new Date();
    return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); // im Januar: das abgelaufene Jahr
  }

  async function loadWrapped(year = wr.data?.year || defaultWrappedYear()) {
    if (wr.loading) return;
    wr.loading = true;
    if (!wr.data || wr.data.year !== year) {
      $('#wrapped').innerHTML = skCard(`${skBlock(26, 'w40')}${skBlock(16, 'w60')}${skBlock(48, 'w30')}`)
        + `<div class="kpis">${'<article class="card kpi"><span class="sk sk-line short"></span><span class="sk sk-num"></span></article>'.repeat(5)}</div>`
        + skCard(`<ul class="rank-bars">${skRows(5)}</ul>`);
    }
    try {
      let d = await api(`/api/wrapped?year=${year}`);
      if (d.empty && d.years.length && !d.years.includes(year)) d = await api(`/api/wrapped?year=${d.years[0]}`);
      wr.data = d;
      if (state.panel === 'wrapped') renderWrapped();
    } catch (err) {
      $('#wrapped').innerHTML = `<section class="card"><p class="empty">${esc(errMsg(err))}</p></section>`;
    } finally {
      wr.loading = false;
    }
  }

  const wrList = (items, kind) => {
    const val = (x) => (kind === 'artist' ? x.minutes : x.plays);
    const max = Math.max(1, ...items.map(val));
    return `<ol class="rank-bars">${items.map((x, i) => `
      <li class="rb" ${kind === 'artist' ? `data-detail-artist="${esc(x.name)}"` : `data-detail-track="${esc(x.id)}"`}>
        <span class="num">${i + 1}</span>
        <div class="cover${kind === 'artist' ? ' round' : ''}">${imgOrPlaceholder(x.image, x.name)}</div>
        <div class="rb-main"><div class="rb-title">${esc(x.name)}</div>
          ${kind === 'track' ? `<div class="rb-sub">${esc(x.artists)}</div>` : ''}
          <div class="rb-bar"><span data-w="${Math.max(3, (val(x) / max) * 100)}"></span></div></div>
        <div class="rb-val">${kind === 'artist' ? `${fmt(x.minutes)}<small>${esc(t('unit.min'))}</small>` : `${fmt(x.plays)}×<small>${fmt(x.minutes)} ${esc(t('unit.min'))}</small>`}</div>
      </li>`).join('')}</ol>`;
  };

  function renderWrapped() {
    const d = wr.data;
    const el = $('#wrapped');
    if (!d) return;
    const chips = d.years.length > 1
      ? `<div class="chips year-chips">${d.years.map((y) => `<button type="button" class="chip-btn" data-wrapped-year="${y}" aria-pressed="${y === d.year}">${y}</button>`).join('')}</div>` : '';
    if (d.empty) {
      el.innerHTML = `<section class="card wrapped-hero"><div class="wh-content"><span class="wh-kicker">Spotlfy · ${d.year}</span>
        <h2>${esc(t('wrapped.title', { year: d.year }))}</h2><p>${esc(t('wrapped.empty'))}</p></div>${chips}</section>`;
      return;
    }
    const monthName = (m) => new Intl.DateTimeFormat(LOCALE, { month: 'long' }).format(new Date(2024, m - 1, 15));
    const delta = d.previousYearMinutes ? Math.round(((d.minutes - d.previousYearMinutes) / d.previousYearMinutes) * 100) : null;
    el.innerHTML = `
      <section class="card wrapped-hero">
        <div class="wh-art" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="wh-content">
          <span class="wh-kicker">Spotlfy · ${d.year}</span>
          <h2>${esc(t('wrapped.title', { year: d.year }))}</h2>
          <p>${esc(t('wrapped.lead', { min: fmt(d.minutes), artists: fmt(d.artists) }))}</p>
          <button type="button" class="btn btn-primary btn-lg" data-story-start>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg><span>${esc(t('wrapped.start'))}</span>
          </button>
        </div>
        ${chips}
      </section>
      <div class="kpis wrapped-kpis">
        <article class="card kpi kpi-hero"><span class="kpi-label">${esc(t('kpi.minutes'))}</span><strong class="kpi-value" data-wk="minutes">0</strong>
          <span class="kpi-sub">${delta != null ? `<span class="delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)} %</span> ${esc(t('wrapped.vsYear', { y: d.year - 1 }))}` : esc(t('kpi.hours', { n: fmt(d.minutes / 60) }))}</span></article>
        <article class="card kpi"><span class="kpi-label">${esc(t('kpi.plays'))}</span><strong class="kpi-value" data-wk="plays">0</strong><span class="kpi-sub">${esc(t('kpi.onDays', { n: fmt(d.activeDays) }))}</span></article>
        <article class="card kpi"><span class="kpi-label">${esc(t('kpi.artists'))}</span><strong class="kpi-value" data-wk="artists">0</strong><span class="kpi-sub">${esc(t('kpi.newOf', { n: fmt(d.newArtists) }))}</span></article>
        <article class="card kpi"><span class="kpi-label">${esc(t('kpi.songs'))}</span><strong class="kpi-value" data-wk="tracks">0</strong><span class="kpi-sub">${esc(t('kpi.different'))}</span></article>
        <article class="card kpi"><span class="kpi-label">${esc(t('wrapped.streak'))}</span><strong class="kpi-value" data-wk="streak">0</strong><span class="kpi-sub">${esc(tn('unit.dayWord', d.streak.len))} ${esc(t('insight.inARow'))}</span></article>
      </div>
      <div class="grid-2">
        <section class="card"><header class="card-head"><h2>${esc(t('overview.topArtists'))}</h2></header>${wrList(d.topArtists, 'artist')}</section>
        <section class="card"><header class="card-head"><h2>${esc(t('overview.topSongs'))}</h2></header>${wrList(d.topTracks, 'track')}</section>
      </div>
      <section class="card">
        <header class="card-head"><div><h2>${esc(t('wrapped.months'))}</h2><p class="muted small">${esc(t('wrapped.topMonth', { m: monthName(d.topMonth) }))}</p></div></header>
        <div class="chart-wrap short"><canvas id="wrapped-chart" role="img" aria-label="${esc(t('wrapped.months'))}"></canvas></div>
      </section>
      <div class="insights">
        ${insight('clock', 'insight.peakTime', hourRange(d.peakHour))}
        ${insight('calendar', 'insight.favDay', DAYS_LONG[d.peakWeekday])}
        ${d.bestDay ? insight('star', 'insight.bestDay', dateFmt.format(parseDay(d.bestDay.day)), `${fmt(d.bestDay.minutes)} ${t('unit.min')}`) : ''}
        ${d.topDiscovery ? insight('spark', 'wrapped.discovery', d.topDiscovery.name, `${fmt(d.topDiscovery.minutes)} ${t('unit.min')}`) : insight('spark', 'insight.discovered', fmt(d.newArtists))}
      </div>
      ${d.genres.length ? `<section class="card"><header class="card-head"><h2>${esc(t('wrapped.genreMix'))}</h2></header>
        <ul class="wr-genres">${d.genres.map((g) => `<li><span class="wr-g-name">${esc(genreName(g.genre))}</span>
          <span class="wr-g-bar"><span data-w="${Math.max(2, g.share * 100)}" style="background:${genreColor(g.genre)}"></span></span><b>${Math.round(g.share * 100)} %</b></li>`).join('')}</ul></section>` : ''}
      ${d.firstSong ? `<section class="card wr-first" data-detail-track="${esc(d.firstSong.id)}">
        <div class="cover">${imgOrPlaceholder(d.firstSong.image, d.firstSong.name)}</div>
        <div><span class="muted small">${esc(t('wrapped.firstSong', { year: d.year }))} · ${esc(dateFmt.format(new Date(d.firstSong.local_time)))}</span>
        <strong>${esc(d.firstSong.name)}</strong><span class="muted small">${esc(d.firstSong.artists)}</span></div></section>` : ''}`;
    for (const [k, v] of Object.entries({ minutes: d.minutes, plays: d.plays, artists: d.artists, tracks: d.tracks, streak: d.streak.len })) countUp($(`[data-wk="${k}"]`, el), v);
    growBars(el, '.rb-bar span, .wr-g-bar span');
    const labels = d.monthly.map((_, i) => new Intl.DateTimeFormat(LOCALE, { month: 'short' }).format(new Date(2024, i, 15)));
    intensityBars('wrapped', $('#wrapped-chart'), labels, d.monthly, (i) => `${monthName(i + 1)} ${d.year}`);
    decoratePanel('wrapped');
  }

  // ---------------------------------------------------------------- Story (Vollbild, Slides)
  const story = { i: 0, slides: [], raf: 0, start: 0, elapsed: 0, paused: false };
  const STORY_MS = 6500;

  function buildSlides(d) {
    const monthName = (m, style = 'long') => new Intl.DateTimeFormat(LOCALE, { month: style }).format(new Date(2024, m - 1, 15));
    const a1 = d.topArtists[0];
    const s1 = d.topTracks[0];
    const m = d.music || {};
    const delta = d.previousYearMinutes ? Math.round(((d.minutes - d.previousYearMinutes) / d.previousYearMinutes) * 100) : null;
    const mini = (list, kind) => `<ol class="st-mini">${list.slice(1, 5).map((x, i) => `<li style="--i:${i}"><span>${i + 2}</span>${imgOrPlaceholder(x.image, x.name)}<b>${esc(x.name)}</b><small>${kind === 'artist' ? `${fmt(x.minutes)} ${esc(t('unit.min'))}` : `${fmt(x.plays)}×`}</small></li>`).join('')}</ol>`;

    // Musik pro Folie: möglichst jede Folie ein eigener, passender Song
    const used = new Set(s1 ? [s1.id] : []);
    const choose = (...cands) => {
      const list = cands.filter((x) => x && x.id);
      const fresh = list.find((x) => !used.has(x.id));
      const hit = fresh || list[0] || null;
      if (hit) used.add(hit.id);
      return hit;
    };
    const tracks = d.topTracks;

    // Monatskurve
    const maxM = Math.max(1, ...d.monthly);
    const monthsChart = `<div class="st-months" aria-hidden="true">${d.monthly.map((v, i) => `<span class="${i + 1 === d.topMonth ? 'top' : ''}" style="--h:${Math.max(4, (v / maxM) * 100)}%;--i:${i}"><i></i><em>${esc(monthName(i + 1, 'narrow'))}</em></span>`).join('')}</div>`;
    // 24-Stunden-Uhr
    const hours = d.hours || [];
    const maxH = Math.max(1, ...hours);
    const clock = hours.length ? `<div class="st-clock" aria-hidden="true">${hours.map((v, h) => `<span class="${h === d.peakHour ? 'top' : ''}" style="--a:${h * 15}deg;--h:${12 + (v / maxH) * 88}%;--i:${h}"></span>`).join('')}
        <div class="st-clock-c"><b>${esc(hourRange(d.peakHour))}</b><small>${esc(t('insight.peakTime'))}</small></div></div>` : '';
    const wd = d.weekdays || [];
    const maxW = Math.max(1, ...wd);
    const weekChart = wd.length ? `<div class="st-week" aria-hidden="true">${wd.map((v, i) => `<span class="${i === d.peakWeekday ? 'top' : ''}" style="--h:${Math.max(6, (v / maxW) * 100)}%;--i:${i}"><i></i><em>${esc(DAYS[i])}</em></span>`).join('')}</div>` : '';
    // Genre-Donut
    let acc = 0;
    const stops = d.genres.map((g) => { const from = acc; acc += g.share * 100; return `${genreColor(g.genre)} ${from}% ${acc}%`; });
    const donut = d.genres.length ? `<div class="st-donut" style="--g:conic-gradient(${stops.join(', ')}${acc < 100 ? `, rgba(255,255,255,0.15) ${acc}% 100%` : ''})"><div><b>${Math.round(d.genres[0].share * 100)} %</b><small>${esc(genreName(d.genres[0].genre))}</small></div></div>` : '';
    // Serie: Flammen-Punkte
    const dots = Math.min(d.streak.len, 28);
    const streakDots = dots ? `<div class="st-dots" aria-hidden="true">${Array.from({ length: dots }, (_, i) => `<i style="--i:${i}"></i>`).join('')}${d.streak.len > dots ? '<b>…</b>' : ''}</div>` : '';
    // Collage fürs Finale
    const covers = [...new Set([...tracks.map((x) => x.image), ...d.topArtists.map((x) => x.image)].filter(Boolean))].slice(0, 9);
    const collage = covers.length >= 4 ? `<div class="st-collage" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<img src="${esc(covers[i % covers.length])}" alt="" referrerpolicy="no-referrer" style="--i:${i}">`).join('')}</div>` : '';
    const films = Math.round(d.minutes / 120);

    const slides = [];
    slides.push({ cls: 'st-intro', tr: 'zoom', fx: 'fade', track: choose(tracks[1], m.month, s1), html: `<div class="st-logo"><img src="/assets/logo-animated.svg" alt="" width="96" height="96"></div>
          <p class="st-kicker">Spotlfy · ${d.year}</p><h2 id="story-title">${esc(t('story.introTitle', { year: d.year }))}</h2>` });
    slides.push({ cls: 'st-minutes', tr: 'iris', fx: 'sweep', track: choose(m.month, tracks[2], tracks[1]), html: `<p class="st-kicker">${esc(t('story.minutesKicker'))}</p>
          <div class="st-num" data-count="${d.minutes}">0</div><p class="st-unit">${esc(t('story.minutesUnit'))}</p>
          <p class="st-text">${esc(t('story.minutesEquiv', { n: (d.minutes / 1440).toFixed(1).replace('.', decSep), f: fmt(films) }))}</p>
          ${monthsChart}
          ${delta != null ? `<p class="st-pill">${delta >= 0 ? '▲' : '▼'} ${esc(t('story.vsYear', { p: `${Math.abs(delta)} %`, y: d.year - 1 }))}</p>` : ''}` });
    if (a1) {
      slides.push({ cls: 'st-artist', tr: 'ripple', fx: 'cut', track: choose(m.artist, s1), bg: a1.image, html: `<p class="st-kicker">${esc(t('story.artistKicker'))}</p>
          <div class="st-photo-wrap"><span class="st-ring"></span><span class="st-ring r2"></span><div class="st-photo round">${imgOrPlaceholder(a1.image, a1.name)}</div><span class="st-badge">#1</span></div>
          <h2>${esc(a1.name)}</h2>
          <p class="st-text">${esc(t('story.artistText', { n: fmt(a1.minutes) }))}</p>${mini(d.topArtists, 'artist')}` });
    }
    if (s1) {
      slides.push({ cls: 'st-song', tr: 'spin', fx: 'sweep', track: s1, bg: s1.image, html: `<p class="st-kicker">${esc(t('story.songKicker'))}</p>
          <div class="st-turntable"><div class="st-vinyl"><div class="st-vlabel">${imgOrPlaceholder(s1.image, s1.name)}</div></div><div class="st-sleeve">${imgOrPlaceholder(s1.image, s1.name)}</div><span class="st-arm"></span></div>
          <h2>${esc(s1.name)}</h2>
          <p class="st-text">${esc(s1.artists)} · ${esc(t('story.songText', { n: fmt(s1.plays) }))}</p>${mini(tracks, 'track')}` });
    }
    if (d.genres.length) {
      slides.push({ cls: 'st-genres', tr: 'wipe', fx: 'fade', track: choose(m.genre, tracks[3]), html: `<p class="st-kicker">${esc(t('story.genreKicker'))}</p>
          <h2>${esc(genreName(d.genres[0].genre))}</h2>${donut}
          <ul class="st-bars">${d.genres.map((g, i) => `<li style="--i:${i}"><span><i class="st-gdot" style="background:${genreColor(g.genre)}"></i>${esc(genreName(g.genre))}</span><i><b style="width:${Math.max(3, g.share * 100)}%;background:${genreColor(g.genre)}"></b></i><em>${Math.round(g.share * 100)} %</em></li>`).join('')}</ul>` });
    }
    slides.push({ cls: 'st-rhythm', tr: 'drop', fx: 'sweep', track: choose(m.night, tracks[4], tracks[2]), html: `<p class="st-kicker">${esc(t('story.rhythmKicker'))}</p><h2>${esc(t('story.rhythmTitle'))}</h2>
          ${clock}${weekChart}
          <div class="st-tiles">
            <div style="--i:0"><span>${esc(t('story.topMonth'))}</span><b>${esc(monthName(d.topMonth))}</b></div>
            ${d.bestDay ? `<div style="--i:1"><span>${esc(t('insight.bestDay'))}</span><b>${esc(dateFmt.format(parseDay(d.bestDay.day)))}</b><small>${fmt(d.bestDay.minutes)} ${esc(t('unit.min'))}</small></div>` : `<div style="--i:1"><span>${esc(t('insight.favDay'))}</span><b>${esc(DAYS_LONG[d.peakWeekday])}</b></div>`}
          </div>` });
    slides.push({ cls: 'st-streak', tr: 'rise', fx: 'cut', track: choose(m.discovery, tracks[3], tracks[1]), bg: d.topDiscovery?.image, html: `<p class="st-kicker">${esc(t('story.streakKicker'))}</p>
          <div class="st-flame" aria-hidden="true">🔥</div>
          <div class="st-num" data-count="${d.streak.len}">0</div><p class="st-unit">${esc(tn('unit.dayWord', d.streak.len))} ${esc(t('insight.inARow'))}</p>
          ${streakDots}
          ${d.streak.from ? `<p class="st-text">${esc(dateFmt.format(parseDay(d.streak.from)))} – ${esc(dateFmt.format(parseDay(d.streak.to)))}</p>` : ''}
          <div class="st-split"><div><b>${fmt(d.newArtists)}</b><span>${esc(t('story.newArtists'))}</span></div>
          ${d.topDiscovery ? `<div class="st-disc">${imgOrPlaceholder(d.topDiscovery.image, d.topDiscovery.name)}<span>${esc(t('wrapped.discovery'))}</span><b>${esc(d.topDiscovery.name)}</b></div>` : ''}</div>` });
    if (d.firstSong) {
      slides.push({ cls: 'st-first', tr: 'zoom', fx: 'fade', track: d.firstSong, bg: d.firstSong.image, html: `<p class="st-kicker">${esc(t('wrapped.firstSong', { year: d.year }))}</p>
          <div class="st-photo spin">${imgOrPlaceholder(d.firstSong.image, d.firstSong.name)}</div><h2>${esc(d.firstSong.name)}</h2>
          <p class="st-text">${esc(d.firstSong.artists)}</p>
          <p class="st-pill">📅 ${esc(dateFmt.format(new Date(d.firstSong.local_time)))}, ${esc(timeFmt.format(new Date(d.firstSong.local_time)))}</p>` });
    }
    slides.push({ cls: 'st-outro', tr: 'burst', fx: 'sweep', outro: true, track: s1, html: `${collage}<div class="st-fx"></div><p class="st-kicker">Spotlfy · ${d.year}</p><h2>${esc(t('story.outroTitle'))}</h2>
          <div class="st-summary">
            <div><span>${esc(t('kpi.minutes'))}</span><b>${fmt(d.minutes)}</b></div>
            <div><span>${esc(t('kpi.artists'))}</span><b>${fmt(d.artists)}</b></div>
            ${a1 ? `<div class="wide st-sum-img">${imgOrPlaceholder(a1.image, a1.name)}<p><span>${esc(t('story.artistKicker'))}</span><b>${esc(a1.name)}</b></p></div>` : ''}
            ${s1 ? `<div class="wide st-sum-img">${imgOrPlaceholder(s1.image, s1.name)}<p><span>${esc(t('story.songKicker'))}</span><b>${esc(s1.name)}</b></p></div>` : ''}
            ${d.genres[0] ? `<div class="wide"><span>${esc(t('insight.topGenre'))}</span><b>${esc(genreName(d.genres[0].genre))}</b></div>` : ''}
          </div>
          <div class="st-actions"><button type="button" class="btn btn-primary" data-story="share">${esc(t('story.share'))}</button>
          <button type="button" class="btn btn-ghost st-ghost" data-story="restart">${esc(t('story.restart'))}</button></div>` });
    return composeEdition(d, slides, { choose, monthName, mini });
  }

  // ================================================================ Rückblick-Editionen
  // Jedes Jahr hat eine eigene Edition (Farben, Schrift, Motive, Übergänge, Auswahl & Reihenfolge der Folien)
  // – angelehnt an die Ideen der bisherigen Jahresrückblicke, aber eigenständig umgesetzt. Aufeinanderfolgende
  // Jahre bekommen nie dieselbe Edition.
  const EDITIONS = [
    { key: 'duo', tr: ['wipe', 'drop', 'wipe', 'rise'], pal: [['#ff4f8b', '#3a0d6e'], ['#ffd23f', '#ff4f00'], ['#1ed760', '#063d22'], ['#2f80ed', '#1a237e'], ['#ff8a3b', '#5b0b3a'], ['#00b894', '#0b3d5c']],
      order: ['intro', 'quizArtist', 'artist', 'minutes', 'facts', 'song', 'countdown', 'scratch', 'cards', 'rhythm', 'records', 'streak', 'outro'] },
    { key: 'collage', tr: ['zoom', 'spin', 'ripple', 'zoom'], pal: [['#c98b5b', '#7a4a2a'], ['#e05a47', '#7c1f1a'], ['#3f8f86', '#123f3b'], ['#d9a62e', '#7a5210'], ['#6a5acd', '#2b1f63'], ['#d76b8c', '#6b1d3a']],
      order: ['intro', 'guessMinutes', 'minutes', 'facts', 'wall', 'artist', 'song', 'thisOrThat', 'book', 'scratch', 'first', 'outro'] },
    { key: 'aura', tr: ['iris', 'zoom', 'iris', 'burst'], pal: [['#1a1030', '#07040f'], ['#10202e', '#04080d'], ['#22122a', '#0a0510'], ['#0f2420', '#030a08'], ['#281a12', '#0b0603'], ['#121a33', '#05070f']],
      order: ['intro', 'aura', 'genres', 'higherLower', 'minutes', 'quizArtist', 'artist', 'song', 'twin', 'place', 'rhythm', 'outro'] },
    { key: 'persona', tr: ['rise', 'zoom', 'spin', 'rise'], pal: [['#7b2ff7', '#f107a3'], ['#00b4d8', '#3a0ca3'], ['#ff9e00', '#ff006e'], ['#06d6a0', '#118ab2'], ['#ef476f', '#7209b7'], ['#ffd166', '#f3722c']],
      order: ['intro', 'higherLower', 'minutes', 'facts', 'artist', 'song', 'persona', 'twin', 'thisOrThat', 'records', 'streak', 'outro'] },
    { key: 'phases', tr: ['drop', 'wipe', 'rise', 'zoom'], pal: [['#f4a261', '#264653'], ['#e9c46a', '#2a9d8f'], ['#e76f51', '#3d2c5c'], ['#8ecae6', '#023047'], ['#b5e48c', '#1e6091'], ['#ffafcc', '#5a189a']],
      order: ['intro', 'guessMinutes', 'minutes', 'timeMachine', 'phases', 'artist', 'countdown', 'scratch', 'onRepeat', 'records', 'outro'] },
    { key: 'arcade', tr: ['burst', 'wipe', 'spin', 'drop'], pal: [['#0b0f2b', '#020309'], ['#12052a', '#030108'], ['#04201a', '#010806'], ['#200a14', '#080205'], ['#0a1a2e', '#02050a'], ['#1d1405', '#070401']],
      order: ['intro', 'higherLower', 'minutes', 'quizArtist', 'artist', 'song', 'cards', 'party', 'onRepeat', 'records', 'streak', 'outro'] },
    // Topo (2026): Höhenlinien wie auf einer Landkarte – mit allem, was 2026 neu ist
    { key: 'topo', tr: ['rise', 'zoom', 'wipe', 'iris'], pal: [['#5a8f5a', '#1d2b1d']],
      order: ['intro', 'first', 'guessMinutes', 'minutes', 'receipt', 'artist', 'cards', 'song', 'place', 'persona', 'twin', 'age', 'book', 'timeMachine', 'party', 'outro'] },
  ];
  const hexHue = (hex) => {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(String(hex || ''));
    if (!m) return null;
    const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
    const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const dd = mx - mn;
    if (!dd) return 0;
    const h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
    return Math.round((h * 60 + 360) % 360);
  };
  // Aus einem Farbton (+ optional zweitem/drittem) die Flächen einer Edition machen
  function editionColors(ed, { h, h2 = null, h3 = null }) {
    const H = (x) => Math.round(((x % 360) + 360) % 360);
    const c = (x, s, l) => `hsl(${H(x)} ${s}% ${l}%)`;
    const T = {
      duo: [c(h, 85, 56), c(h2 ?? h + 150, 70, 24), c(h3 ?? h + 40, 95, 72)],
      collage: [c(h, 40, 50), c(h2 ?? h + 12, 42, 27), c(h3 ?? h, 55, 78)],
      aura: [c(h, 80, 55), c(h2 ?? h + 200, 45, 6), c(h3 ?? h + 60, 85, 62)],
      persona: [c(h, 90, 55), c(h2 ?? h + 70, 85, 38), c(h3 ?? h + 180, 90, 66)],
      phases: [c(h, 68, 62), c(h2 ?? h + 25, 55, 22), c(h3 ?? h - 30, 80, 78)],
      arcade: [c(h, 70, 13), c(h2 ?? h + 20, 60, 4), c(h3 ?? h, 100, 62)],
      topo: [c(h, 52, 40), c(h2 ?? h + 35, 48, 14), c(h3 ?? h - 25, 85, 72)],
    }[ed] || [c(h, 80, 50), c(h + 40, 70, 20), c(h + 180, 90, 65)];
    return `--b1:${T[0]};--b2:${T[1]};--b3:${T[2]}`;
  }
  // Hauptfarbe eines Bildes (Cover/Foto) – kräftige Pixel zählen mehr; null, wenn das Bild nicht lesbar ist
  const imgHueCache = new Map();
  function imageHue(url) {
    if (!url) return Promise.resolve(null);
    if (imgHueCache.has(url)) return imgHueCache.get(url);
    const p = new Promise((resolve) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.referrerPolicy = 'no-referrer';
      im.onload = () => {
        try {
          const cv = document.createElement('canvas'); cv.width = 24; cv.height = 24;
          const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, 24, 24);
          const px = cx.getImageData(0, 0, 24, 24).data;
          let x = 0; let y = 0; let w = 0;
          for (let i = 0; i < px.length; i += 4) {
            const r = px[i] / 255; const g = px[i + 1] / 255; const b = px[i + 2] / 255;
            const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const sat = mx - mn;
            if (mx < 0.12 || sat < 0.12) continue;
            const hh = hexHue(`#${[px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`);
            const wt = sat * sat * mx;
            x += Math.cos((hh * Math.PI) / 180) * wt; y += Math.sin((hh * Math.PI) / 180) * wt; w += wt;
          }
          resolve(w > 0.4 ? Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360) : null);
        } catch { resolve(null); }
      };
      im.onerror = () => resolve(null);
      setTimeout(() => resolve(null), 4000);
      im.src = url;
    });
    imgHueCache.set(url, p);
    return p;
  }

  // 2026 bekommt die Topo-Edition; alle anderen Jahre wechseln reihum durch die übrigen sechs
  const editionOf = (year) => (year === 2026 ? EDITIONS.find((e) => e.key === 'topo') : EDITIONS[(((year - 2016) % 6) + 6) % 6]);
  // feste „Zufallszahlen“ je Jahr (gleiche Reihenfolge bei jedem Abspielen)
  const seeded = (year, k) => { const v = Math.sin(year * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const shuffleBy = (list, year, k) => list.map((x, i) => [seeded(year, k + i * 7.3), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

  function composeEdition(d, base, { choose, monthName, mini }) {
    const ed = editionOf(d.year);
    const by = Object.fromEntries(base.map((s) => [s.cls.replace('st-', ''), s]));
    const tracks = d.topTracks;
    const a1 = d.topArtists[0];
    const s1 = tracks[0];
    const mus = d.music || {};
    const X = {};
    const opt = (key, label, extra = '') => `<button type="button" class="st-opt" data-st-ans="${esc(key)}" ${extra}>${label}</button>`;

    // Quiz: Wer war deine Nr. 1?
    if (d.topArtists.length >= 3) {
      const opts = shuffleBy(d.topArtists.slice(0, 4), d.year, 1);
      X.quizArtist = { cls: 'st-quiz', interactive: true, answer: a1.name, track: choose(tracks[2], mus.artist), html: `<p class="st-kicker">${esc(t('story.tapAnswer'))}</p>
        <h2>${esc(t('story.quizArtistQ', { year: d.year }))}</h2>
        <div class="st-int st-opts grid">${opts.map((x) => opt(x.name, `${imgOrPlaceholder(x.image, x.name)}<b>${esc(x.name)}</b>`)).join('')}</div>
        <p class="st-result" aria-live="polite"></p>` };
    }
    // Schätzfrage: Minuten
    if (d.minutes > 50) {
      const nice = (v) => { const step = v > 20000 ? 1000 : v > 2000 ? 100 : 10; return Math.max(step, Math.round(v / step) * step); };
      const real = d.minutes;
      const opts = shuffleBy([real, nice(real * 0.55), nice(real * 1.65)], d.year, 2);
      X.guessMinutes = { cls: 'st-guess', interactive: true, answer: String(real), answerText: t('story.guessWrong', { n: fmt(real) }), track: choose(tracks[3], mus.month), html: `<p class="st-kicker">${esc(t('story.tapAnswer'))}</p>
        <h2>${esc(t('story.guessQ', { year: d.year }))}</h2>
        <div class="st-int st-opts">${opts.map((v) => opt(String(v), `<b>${fmt(v)}</b><small>${esc(t('unit.min'))}</small>`)).join('')}</div>
        <p class="st-result" aria-live="polite"></p>` };
    }
    // Top 5 Songs zum Aufdecken (#5 → #1)
    if (tracks.length >= 3) {
      const list = tracks.slice(0, 5);
      X.countdown = { cls: 'st-countdown', interactive: true, reveal: list.length, track: choose(tracks[1], s1), html: `<p class="st-kicker">${esc(t('story.countdownKicker'))}</p>
        <div class="st-int st-cards" data-st-reveal>${list.map((x, i) => `<div class="st-card hid" data-n="${i + 1}" style="--i:${i}"><span class="st-rank">${i + 1}</span>${imgOrPlaceholder(x.image, x.name)}<p><b>${esc(x.name)}</b><small>${esc(x.artists)} · ${fmt(x.plays)}×</small></p></div>`).reverse().join('')}</div>
        <p class="st-hint">${esc(t('story.tapReveal'))}</p>` };
    }
    // Dies oder das: welcher Song lief öfter?
    if (tracks.length >= 2) {
      const pair = shuffleBy([tracks[0], tracks[1]], d.year, 3);
      X.thisOrThat = { cls: 'st-vs', interactive: true, answer: tracks[0].id, answerText: t('story.wrong', { name: tracks[0].name }), track: choose(tracks[1], s1), html: `<p class="st-kicker">${esc(t('story.tapAnswer'))}</p>
        <h2>${esc(t('story.thisOrThatQ'))}</h2>
        <div class="st-int st-opts duel">${pair.map((x) => opt(x.id, `${imgOrPlaceholder(x.image, x.name)}<b>${esc(x.name)}</b><small>${esc(x.artists)}</small><em>${fmt(x.plays)}×</em>`)).join('<span class="st-vs-x">VS</span>')}</div>
        <p class="st-result" aria-live="polite"></p>` };
    }
    // Hör-Aura aus den Top-Genres (folgt dem Finger)
    if (d.genres.length) {
      const g = d.genres.slice(0, 3);
      const cols = [0, 1, 2].map((i) => genreColor((g[i] || g[0]).genre));
      X.aura = { cls: 'st-aura-s', track: choose(mus.genre, tracks[2]), html: `<p class="st-kicker">${esc(t('story.auraKicker'))}</p>
        <div class="st-int st-aura" style="--a1:${cols[0]};--a2:${cols[1]};--a3:${cols[2]}"><i></i><i></i><i></i><b>${esc(genreName(g[0].genre))}</b></div>
        <p class="st-text">${esc(t('story.auraText', { a: genreName(g[0].genre), b: genreName((g[1] || g[0]).genre) }))}</p>
        <p class="st-hint">${esc(t('story.auraHint'))}</p>` };
    }
    // Hörtyp (Karte zum Umdrehen)
    {
      const hours = d.hours || [];
      const tot = hours.reduce((a, v) => a + v, 0) || 1;
      const night = [22, 23, 0, 1, 2, 3].reduce((a, h) => a + (hours[h] || 0), 0) / tot;
      const explorer = (d.newArtists || 0) / Math.max(1, d.artists) >= 0.2;
      const variety = a1 ? a1.minutes / Math.max(1, d.minutes) < 0.15 : true;
      const repeat = d.plays / Math.max(1, d.tracks) >= 6;
      const skip = d.skipRate;
      let type = explorer ? (variety ? 'globetrotter' : 'trendscout') : (variety ? 'connoisseur' : 'superfan');
      if (skip != null && skip >= 0.35) type = 'zapper';
      else if (skip != null && skip <= 0.06 && repeat) type = 'albumist';
      const traits = [explorer ? 'explorer' : 'habit', variety ? 'variety' : 'focus', night >= 0.22 ? 'night' : 'day', repeat ? 'repeat' : 'mix'];
      if (skip != null) traits.push(skip >= 0.2 ? 'skip' : 'full');
      const code = traits.map((x) => t(`trait.${x}`)[0].toUpperCase()).join('');
      X.persona = { cls: 'st-persona', interactive: true, flip: true, track: choose(mus.discovery, tracks[3], tracks[1]), html: `<p class="st-kicker">${esc(t('story.personaKicker', { year: d.year }))}</p>
        <button type="button" class="st-int st-pcard" data-st-flip aria-label="${esc(t('story.personaTap'))}">
          <span class="st-pface front"><b>?</b><small>${esc(t('story.personaTap'))}</small></span>
          <span class="st-pface back"><em>${esc(code)}</em><b>${esc(t(`persona.${type}`))}</b><small>${esc(t(`persona.${type}.d`))}</small>
          <span class="st-traits">${traits.map((x) => `<i>${esc(t(`trait.${x}`))}</i>`).join('')}</span>
          ${skip != null ? `<span class="st-skip">${esc(t('story.skipRate', { p: Math.round(skip * 100) }))}</span>` : ''}</span>
        </button>` };
    }
    // Musik-Phasen
    if ((d.phases || []).length >= 2) {
      X.phases = { cls: 'st-phases', track: choose(d.phases[d.phases.length - 1]?.track, d.phases[0]?.track, tracks[2]), html: `<p class="st-kicker">${esc(t('story.phasesKicker'))}</p><h2>${esc(t('story.phasesTitle'))}</h2>
        <div class="st-phase-line">${d.phases.map((p, i) => `<div class="st-phase" style="--i:${i}">
          <div class="st-photo round">${imgOrPlaceholder(p.image, p.name)}</div><b>${esc(p.name)}</b>${p.track ? `<small>♪ ${esc(p.track.name)}</small>` : ''}</div>`).join('')}</div>` };
    }
    // Dauerschleife
    if (d.onRepeat && d.onRepeat.plays >= 3) {
      const r = d.onRepeat;
      X.onRepeat = { cls: 'st-repeat', track: choose(r, s1), bg: r.image, html: `<p class="st-kicker">${esc(t('story.onRepeatKicker'))}</p>
        <div class="st-loop"><div class="st-photo">${imgOrPlaceholder(r.image, r.name)}</div><span class="st-loop-ring"></span></div>
        <div class="st-num" data-count="${r.plays}">0</div><p class="st-unit">${esc(t('story.onRepeatText', { n: fmt(r.plays) }))}</p>
        <h2>${esc(r.name)}</h2><p class="st-text">${esc(r.artists)} · ${esc(dateFmt.format(parseDay(r.day)))}</p>` };
    }
    // Künstler-Wand (Collage)
    if (d.topArtists.length >= 3) {
      X.wall = { cls: 'st-wall', track: choose(mus.artist, tracks[4], tracks[2]), html: `<p class="st-kicker">${esc(t('story.wallKicker'))}</p>
        <div class="st-wallgrid">${d.topArtists.slice(0, 5).map((x, i) => `<figure style="--i:${i};--r:${Math.round(-8 + seeded(d.year, 40 + i) * 16)}deg"><div>${imgOrPlaceholder(x.image, x.name)}</div><figcaption>${i + 1}. ${esc(x.name)}</figcaption></figure>`).join('')}</div>` };
    }

    // Mit deinen Minuten hättest du …: drei anschauliche Vergleiche (Auswahl wechselt je Jahr)
    if (d.minutes >= 60) {
      const F = [['flights', 510, '✈️'], ['titanic', 195, '🎬'], ['marathon', 270, '🏃'], ['bohemian', 5.9, '🎤']];
      const pick3 = shuffleBy(F, d.year, 9).slice(0, 3);
      const num = (v) => (v >= 100 ? fmt(Math.round(v)) : v >= 10 ? fmt(Math.round(v)) : v.toFixed(1).replace('.', decSep));
      X.facts = { cls: 'st-facts', ms: 8000, track: choose(tracks[2], mus.month), html: `<p class="st-kicker">${esc(t('story.factsKicker'))}</p>
        <div class="st-factlist">${pick3.map(([k, per, ico], i) => `<div class="st-fact" style="--i:${i}"><span class="st-fact-ico" aria-hidden="true">${ico}</span><p>${esc(t(`fact.${k}`, { n: num(d.minutes / per) }))}</p></div>`).join('')}</div>` };
    }
    // Mehr oder weniger als im Vorjahr?
    if (d.previousYearMinutes) {
      const more = d.minutes >= d.previousYearMinutes;
      const pct = Math.round(Math.abs((d.minutes - d.previousYearMinutes) / d.previousYearMinutes) * 100);
      X.higherLower = { cls: 'st-hl', interactive: true, answer: more ? 'more' : 'less', answerText: `${more ? '▲' : '▼'} ${t('story.vsYear', { p: `${pct} %`, y: d.year - 1 })}`, track: choose(tracks[4], tracks[1]), html: `<p class="st-kicker">${esc(t('story.tapAnswer'))}</p>
        <h2>${esc(t('story.hlQ', { year: d.year, prev: d.year - 1 }))}</h2>
        <div class="st-int st-opts duel hl">${opt('more', `<span class="st-hl-ar">▲</span><b>${esc(t('story.hlMore'))}</b>`)}${opt('less', `<span class="st-hl-ar">▼</span><b>${esc(t('story.hlLess'))}</b>`)}</div>
        <p class="st-result" aria-live="polite"></p>` };
    }
    // Rubbellos: dein Sound des Jahres
    if (d.genres.length) {
      const g = d.genres[0];
      X.scratch = { cls: 'st-scratch-s', interactive: true, scratch: true, track: choose(mus.genre, tracks[3]), html: `<p class="st-kicker">${esc(t('story.scratchKicker', { year: d.year }))}</p>
        <div class="st-int st-scratch"><div class="st-scratch-under" style="--g:${genreColor(g.genre)}"><b>${esc(genreName(g.genre))}</b><small>${Math.round(g.share * 100)} %</small></div><canvas class="st-scratch-cv"></canvas></div>
        <p class="st-hint">${esc(t('story.scratchHint'))}</p>` };
    }
    // Rekorde
    {
      const tiles = [];
      const no = d.nightOwl;
      if (no) {
        const tm = timeFmt.format(new Date(no.local_time));
        tiles.push(`<div class="st-rec big" style="--i:0"><span>🦉 ${esc(t('story.nightOwl'))}</span><b>${esc(t('story.nightAt', { time: tm }))}</b><small>${esc(no.name)} · ${esc(no.artists)}</small><em>${esc(t('story.nights', { n: fmt(no.nights) }))}</em></div>`);
      }
      if (d.bestDay) tiles.push(`<div class="st-rec" style="--i:1"><span>⭐ ${esc(t('insight.bestDay'))}</span><b>${esc(dateFmt.format(parseDay(d.bestDay.day)))}</b><small>${fmt(d.bestDay.minutes)} ${esc(t('unit.min'))}</small></div>`);
      if (d.onRepeat) tiles.push(`<div class="st-rec" style="--i:2"><span>🔁 ${esc(t('story.onRepeatKicker'))}</span><b>${fmt(d.onRepeat.plays)}×</b><small>${esc(d.onRepeat.name)}</small></div>`);
      if (d.streak?.len) tiles.push(`<div class="st-rec" style="--i:3"><span>🔥 ${esc(t('story.streakKicker'))}</span><b>${esc(tn('unit.day', d.streak.len, { n: fmt(d.streak.len) }))}</b></div>`);
      if (tiles.length >= 2) X.records = { cls: 'st-records', ms: 8000, track: choose(no, tracks[4], tracks[2]), html: `<p class="st-kicker">${esc(t('story.recordsKicker'))}</p><div class="st-recs">${tiles.join('')}</div>` };
    }
    // Kassenbon: Top-Künstler, Top-Song, Top-Genre, Monat für Monat und die Summe – wird „ausgedruckt“
    if (d.topArtists.length) {
      const rc = d.receipt || { artist: [] };
      const mx = Math.max(1, ...rc.artist);
      const line = (l, r) => `<div class="rc-line"><span>${esc(l)}</span><i></i><b>${esc(r)}</b></div>`;
      X.receipt = { cls: 'st-receipt-s', ms: 9000, track: choose(tracks[1], s1), html: `<p class="st-kicker">${esc(t('story.receiptKicker'))}</p>
        <div class="st-receipt"><div class="rc-paper">
          <p class="rc-head">SPOTLFY ★ ${d.year}</p><p class="rc-sub">${esc(dateFmt.format(new Date(d.year, 11, 31)))} · #${String(d.plays).padStart(6, '0')}</p>
          <div class="rc-sep"></div>
          ${d.topArtists.slice(0, 5).map((x, i) => line(`${i + 1} ${x.name}`, `${fmt(x.minutes)} ${t('unit.min')}`)).join('')}
          <div class="rc-sep"></div>
          ${s1 ? line(`♪ ${s1.name}`, `${fmt(s1.plays)}×`) : ''}
          ${d.genres[0] ? line(`◆ ${genreName(d.genres[0].genre)}`, `${Math.round(d.genres[0].share * 100)} %`) : ''}
          <p class="rc-label">${esc(t('story.receiptMonths'))} · ${esc(a1.name)}</p>
          <div class="rc-bars">${rc.artist.map((v, i) => `<i style="--h:${Math.max(4, (v / mx) * 100)}%" title="${esc(monthName(i + 1, 'short'))}"></i>`).join('')}</div>
          <div class="rc-sep dbl"></div>
          ${line(t('story.receiptTotal'), `${fmt(d.minutes)} ${t('unit.min')}`)}
          <div class="rc-code" aria-hidden="true"></div><p class="rc-thanks">${esc(t('story.receiptThanks'))}</p>
        </div></div>` };
    }
    // Sammelkarten der Top-Künstler: von #5 bis zur mythischen #1 durchtippen
    if (d.topArtists.length >= 2) {
      const R5 = ['mythic', 'legendary', 'epic', 'rare', 'common'];
      const list = d.topArtists.slice(0, 5);
      X.cards = { cls: 'st-cards-s', interactive: true, deck: list.length, track: choose(mus.artist, tracks[2], s1), html: `<p class="st-kicker">${esc(t('story.cardsKicker'))}</p>
        <div class="st-int st-deck" data-st-deck>${list.map((x, i) => {
          const c = (d.cards || {})[String(x.name).toLowerCase()] || {};
          const nightPct = c.plays ? Math.round((c.nightPlays / c.plays) * 100) : null;
          return `<div class="st-tcard r-${R5[i]}" style="--i:${i};--n:${list.length}">
            <div class="tc-top"><span class="tc-rank">#${i + 1}</span>${rarityBadge(R5[i])}</div>
            <div class="tc-img">${imgOrPlaceholder(x.image, x.name)}</div>
            <b class="tc-name">${esc(x.name)}</b>
            <dl class="tc-stats"><div><dt>${esc(t('card.minutes'))}</dt><dd>${fmt(x.minutes)}</dd></div><div><dt>${esc(t('card.plays'))}</dt><dd>${fmt(c.plays ?? x.plays ?? 0)}</dd></div>
              ${c.songs ? `<div><dt>${esc(t('card.songs'))}</dt><dd>${fmt(c.songs)}</dd></div>` : ''}${c.bestMonth ? `<div><dt>${esc(t('card.bestMonth'))}</dt><dd>${esc(monthName(c.bestMonth, 'short'))}</dd></div>` : ''}
              ${nightPct != null ? `<div><dt>${esc(t('card.night'))}</dt><dd>${nightPct} %</dd></div>` : ''}</dl></div>`;
        }).join('')}</div>
        <p class="st-hint">${esc(t('story.cardsHint'))}</p>` };
    }
    // Dein Jahr als Buch
    {
      const ph = d.peakHour;
      const tod = ph < 5 || ph >= 23 ? 'night' : ph < 11 ? 'morning' : ph < 18 ? 'day' : 'evening';
      const explorer = (d.newArtists || 0) / Math.max(1, d.artists) >= 0.2;
      const chapters = (d.monthly || []).filter((v) => v > 0).length || 12;
      const g = d.genres[0] ? genreName(d.genres[0].genre) : 'Pop';
      X.book = { cls: 'st-book-s', track: choose(tracks[3], mus.genre), html: `<p class="st-kicker">${esc(t('story.bookKicker'))}</p>
        <div class="st-book"><div class="bk-spine"></div><div class="bk-cover">
          <span class="bk-orn" aria-hidden="true">✦</span>
          <b class="bk-title">${esc(t(`book.${tod}.${explorer ? 'explorer' : 'loyal'}`))}</b>
          <span class="bk-sub">${esc(t('book.sub', { genre: g, n: chapters }))}</span>
          <span class="bk-by">${esc(t('book.by', { name: state.account?.username || '' }))}</span>
        </div></div>` };
    }
    // Hörort: wo deine Musik „spielt“ – aus Hauptzeit, Wochenende, Sommer und Genre
    {
      const wd = d.weekdays || [];
      const tot = wd.reduce((a, v) => a + v, 0) || 1;
      const weekend = ((wd[5] || 0) + (wd[6] || 0)) / tot;
      const ph = d.peakHour;
      const g0 = String(d.genres[0]?.genre || '').toLowerCase();
      const calm = /jazz|klassik|classical|ambient|lo-?fi|soundtrack/.test(g0);
      const party = /electronic|dance|hip-hop|latin/.test(g0);
      const summer = [6, 7, 8].includes(d.topMonth);
      let place = 'library';
      if (ph < 5 || ph >= 23) place = party && weekend > 0.3 ? 'club' : 'diner';
      else if (summer && /latin|pop|reggae/.test(g0)) place = 'beach';
      else if (ph < 10) place = weekend < 0.25 ? 'commute' : 'shower';
      else if (ph >= 18) place = party ? 'kitchen' : 'kitchen';
      else if (ph >= 16 && weekend < 0.25) place = 'commute';
      else place = calm ? 'library' : weekend > 0.32 ? 'roadtrip' : 'library';
      const ICON = { diner: '🍔', shower: '🚿', commute: '🚆', roadtrip: '🚗', library: '📚', club: '🪩', kitchen: '🎉', beach: '🏖️' };
      X.place = { cls: `st-place-s pl-${place}`, placeKey: place, track: choose(tracks[4], tracks[2]), html: `<p class="st-kicker">${esc(t('story.placeKicker', { year: d.year }))}</p>
        <div class="st-place"><span class="pl-ico" aria-hidden="true">${ICON[place]}</span><span class="pl-ring"></span></div>
        <h2>${esc(t(`place.${place}`))}</h2><p class="st-text">${esc(t(`place.${place}.d`))}</p>` };
    }
    // Zeitmaschine: alle Jahre im Vergleich
    if ((d.timeMachine || []).length >= 2) {
      const tm = d.timeMachine.slice(-6);
      const mxm = Math.max(1, ...tm.map((x) => x.minutes));
      X.timeMachine = { cls: 'st-tm-s', ms: 8500, track: choose(tracks[2], s1), html: `<p class="st-kicker">${esc(t('story.tmKicker'))}</p><h2>${esc(t('story.tmTitle'))}</h2>
        <div class="st-tm">${tm.map((x, i) => `<div class="tm-y${x.year === d.year ? ' now' : ''}" style="--i:${i};--h:${Math.max(8, (x.minutes / mxm) * 100)}%">
          <div class="tm-img">${imgOrPlaceholder(x.image, x.artist)}</div><b>${esc(x.artist)}</b>${x.genre ? `<small>${esc(genreName(x.genre))}</small>` : ''}
          <div class="tm-bar"><i></i></div><span class="tm-min">${fmt(x.minutes)}</span><em>${x.year}</em></div>`).join('')}</div>` };
    }
    // Klang-Zwilling
    if (d.twin) {
      const tw = d.twin;
      X.twin = { cls: 'st-twin-s', track: choose(tracks[3], tracks[1]), html: `<p class="st-kicker">${esc(t('story.twinKicker'))}</p>
        <div class="st-twin"><span class="tw-a">${(initials(state.account?.username || '?'))}</span><span class="tw-b">${tw.friend ? (initials(tw.name)) : '?'}</span><span class="tw-m"><b class="st-num" data-count="${tw.match}">0</b>%</span></div>
        <h2>${esc(tw.friend ? t('story.twinFriend', { name: tw.name }) : t('story.twinAnon'))}</h2>
        <p class="st-text">${esc(t('story.twinMatch', { p: tw.match }))}</p>
        ${tw.shared?.length ? `<p class="st-tw-l">${esc(t('story.twinShared'))}</p><div class="st-chips">${tw.shared.map((x, i) => `<span style="--i:${i}">${esc(x)}</span>`).join('')}</div>` : ''}` };
    }
    // Rückblick-Party mit Freunden
    if ((d.party || []).length >= 2) {
      const people = d.party.slice(0, 5);
      const best = people[0];
      const mxp = Math.max(1, best.minutes);
      const opts = shuffleBy(people.slice(0, 4), d.year, 21);
      const nm = (x) => (x.me ? t('story.partyYou') : x.name);
      X.party = { cls: 'st-party-s', interactive: true, answer: String(best.id), answerText: t('story.wrong', { name: nm(best) }), track: choose(tracks[0], s1), html: `<p class="st-kicker">${esc(t('story.partyKicker'))} 🎉</p>
        <h2>${esc(t('story.partyQ', { year: d.year }))}</h2>
        <div class="st-int st-opts grid party">${opts.map((x) => opt(String(x.id), `<span class="pt-av">${(initials(x.name))}</span><b>${esc(nm(x))}</b>`)).join('')}</div>
        <p class="st-result" aria-live="polite"></p>
        <div class="st-board">${people.map((x, i) => `<div class="pb-row${x.me ? ' me' : ''}" style="--i:${i};--w:${Math.max(6, (x.minutes / mxp) * 100)}%"><span>${i + 1}. ${esc(nm(x))}</span><i><b></b></i><em>${fmt(x.minutes)}</em></div>`).join('')}</div>` };
    }
    // Hör-Alter
    if (d.listeningAge) {
      const la = d.listeningAge;
      X.age = { cls: 'st-age-s', track: choose(tracks[4], tracks[2]), html: `<p class="st-kicker">${esc(t('story.ageKicker'))}</p>
        <div class="st-age"><div class="st-num" data-count="${la.age}">0</div><span>${esc(t('story.ageYears'))}</span></div>
        <h2>${esc(t('story.ageText', { age: la.age }))}</h2><p class="st-text">${esc(t('story.ageSub', { y: la.median }))}</p>` };
    }

    // Trommelwirbel: Nr. 1 Künstler und Song werden erst nach einer kurzen Spannungspause enthüllt
    for (const [k, key] of [['artist', 'story.teaseArtist'], ['song', 'story.teaseSong']]) {
      const s = by[k];
      if (s && !s.html.includes('st-tease')) { s.html = `<p class="st-tease" aria-hidden="true">${esc(t(key))}</p>${s.html}`; s.cls += ' st-suspense'; s.ms = 8200; s.reveal = true; }
    }

    const all = { ...by, ...X };
    const out = ed.order.map((k) => all[k]).filter(Boolean);
    // Farben: jede Folie bekommt eine Grundfarbe aus den eigenen Daten (Cover, Genre, Jahreszeit, Tageszeit …);
    // die Edition bestimmt nur, wie kräftig/hell/dunkel daraus die Flächen werden. Kleine Verschiebung je Jahr.
    const shift = ((d.year * 47) % 50) - 25;
    const hueOfName = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
    const gHue = (g) => (g ? hexHue(genreColor(g.genre)) : null);
    const seasonHue = (m) => ({ 12: 212, 1: 205, 2: 220, 3: 135, 4: 120, 5: 95, 6: 48, 7: 40, 8: 32, 9: 24, 10: 18, 11: 8 })[m] ?? 200;
    const hourHue = (h) => (h >= 5 && h < 10 ? 18 : h < 17 ? 44 : h < 21 ? 320 : 245);
    const baseHue = gHue(d.genres[0]) ?? hueOfName(a1?.name);
    const keyOf = (s) => Object.keys(all).find((k) => all[k] === s);
    const plan = {
      intro: { h: baseHue + 160, h3: baseHue },
      minutes: { h: seasonHue(d.topMonth) },
      artist: { h: hueOfName(a1?.name), img: a1?.image },
      song: { h: hueOfName(s1?.name), img: s1?.image },
      genres: { h: gHue(d.genres[0]), h3: gHue(d.genres[1]) },
      rhythm: { h: hourHue(d.peakHour) },
      streak: { h: 18, h3: 42 },
      first: { h: 200, img: d.firstSong?.image },
      phases: { h: hueOfName(d.phases?.[0]?.name), h2: hueOfName(d.phases?.at(-1)?.name), h3: hueOfName(d.phases?.[1]?.name) },
      onRepeat: { h: hueOfName(d.onRepeat?.name), img: d.onRepeat?.image },
      wall: { h: hueOfName(d.topArtists[1]?.name) },
      aura: { h: gHue(d.genres[0]), h3: gHue(d.genres[1]) },
      scratch: { h: gHue(d.genres[0]) + 180, h3: gHue(d.genres[0]) },
      records: { h: 250, h3: 45 },
      facts: { h: seasonHue(d.topMonth) + 150 },
      higherLower: { h: d.minutes >= (d.previousYearMinutes || 0) ? 140 : 350 },
      receipt: { h: 38, h3: 48 },
      cards: { h: hueOfName(a1?.name) + 30, h3: 45 },
      book: { h: (gHue(d.genres[0]) ?? 0) + 20, h3: 42 },
      place: { h: { diner: 330, shower: 195, commute: 222, roadtrip: 28, library: 34, club: 282, kitchen: 12, beach: 44 }[X.place?.placeKey] ?? 200 },
      timeMachine: { h: 205, h3: 50 },
      twin: { h: 300, h3: 190 },
      party: { h: 48, h3: 320 },
      age: { h: 262, h3: 30 },
      outro: { h: baseHue + 60, h3: hueOfName(a1?.name) },
    };
    out.forEach((s, i) => {
      const k = keyOf(s);
      const pl = plan[k] || { h: baseHue + 40 + i * 53 }; // Quiz & Co.: rund um die Grundfarbe verteilt
      s.colors = { h: ((pl.h ?? baseHue) + shift + 360) % 360, h2: pl.h2 != null ? (pl.h2 + shift + 360) % 360 : null, h3: pl.h3 != null ? (pl.h3 + shift + 360) % 360 : null };
      s.colorImg = pl.img || null;
      s.style = editionColors(ed.key, s.colors);
      if (!s.outro && i > 0) s.tr = ed.tr[i % ed.tr.length];
    });
    out.edition = ed.key;
    return out;
  }

  // ---------------------------------------------------------------- Story-Musik (30-s-Hörproben, stummschaltbar)
  const TRANSITIONS = ['zoom', 'iris', 'ripple', 'spin', 'wipe', 'drop', 'rise', 'burst'];
  const music = {
    // Zwei „Decks“ wie beim DJ: eins spielt, das andere lädt schon den nächsten Song vor.
    // Übergänge laufen über Web Audio (Lautstärke + Tiefpass-Filter), das klappt auch auf iOS.
    decks: [], active: 0, cur: null, muted: store.get('story-muted') === '1', failed: new Set(), ctx: null, master: null, gen: 0,
    url: (track) => `/api/preview/${encodeURIComponent(track.id)}`,
    init() {
      if (this.decks.length) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      try {
        if (AC) {
          this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
          // Analyse für den Takt (Lichtflecken pulsieren mit)
          this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 256; this.analyser.smoothingTimeConstant = 0.6;
          this.master.connect(this.analyser); this.freq = new Uint8Array(this.analyser.frequencyBinCount);
        }
      } catch { this.ctx = null; }
      for (let k = 0; k < 2; k++) {
        const el = new Audio();
        el.preload = 'auto';
        el.loop = true;
        const deck = { el, track: null, gain: null, filter: null };
        if (this.ctx) {
          try {
            const src = this.ctx.createMediaElementSource(el);
            deck.filter = this.ctx.createBiquadFilter();
            deck.filter.type = 'lowpass';
            deck.filter.frequency.value = 20000;
            deck.gain = this.ctx.createGain();
            deck.gain.gain.value = 0;
            src.connect(deck.filter).connect(deck.gain).connect(this.master);
          } catch { deck.gain = null; }
        }
        el.addEventListener('error', () => {
          if (!deck.track) return;
          this.failed.add(deck.track.id);
          if (this.cur?.id === deck.track.id) { this.cur = null; this.showChip(null); }
        });
        el.addEventListener('playing', () => { if (this.decks[this.active] === deck) this.showChip(deck.track); });
        this.decks.push(deck);
      }
      this.applyMute();
    },
    // Erster Aufruf im Klick (Nutzergeste): Audio entsperren und beide Decks vorbereiten
    unlock() {
      this.init();
      this.ctx?.resume?.().catch(() => {});
      this.decks.forEach((d, k) => {
        if (k === this.active || !d.el.getAttribute('src')) return;
        const p = d.el.play();
        p?.then?.(() => { if (this.decks[this.active] !== d) d.el.pause(); }).catch(() => {});
      });
    },
    load(deck, track) {
      if (deck.track?.id === track.id && deck.el.getAttribute('src')) return;
      deck.track = track;
      deck.el.src = this.url(track);
      deck.el.load();
    },
    // Lautstärke/Filter eines Decks über die Zeit führen
    set(deck, vol, freq, sec) {
      const now = this.ctx?.currentTime || 0;
      if (deck.gain) {
        const g = deck.gain.gain;
        g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(vol, now + sec);
        const f = deck.filter.frequency;
        f.cancelScheduledValues(now); f.setValueAtTime(Math.max(40, f.value), now); f.exponentialRampToValueAtTime(freq, now + sec);
      } else {
        // ohne Web Audio: einfache Lautstärke-Rampe (iOS ignoriert sie, dort hart)
        const from = deck.el.volume; const t0 = performance.now();
        const step = (tt) => { const k = Math.min(1, (tt - t0) / (sec * 1000)); deck.el.volume = Math.max(0, Math.min(1, from + (vol - from) * k)); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }
    },
    play(track, { next = null, style = 'fade' } = {}) {
      this.init();
      const gen = ++this.gen;
      const out = this.decks[this.active];
      if (!track?.id || this.failed.has(track.id)) {
        this.cur = null; this.showChip(null);
        this.set(out, 0, 500, 0.8);
        setTimeout(() => { if (gen === this.gen) out.el.pause(); }, 900);
        return;
      }
      if (this.cur?.id === track.id && !out.el.paused) { this.preload(next); return; } // läuft weiter
      const inc = out.track?.id === track.id ? out : this.decks[1 - this.active];
      const same = inc === out;
      this.active = this.decks.indexOf(inc);
      this.cur = track;
      this.load(inc, track);
      // Übergang passend zur Folie: „fade“ (weich), „sweep“ (Filter-Sweep wie beim DJ), „cut“ (kurz, mit Schwung)
      const T = { fade: [1.4, 1.2], sweep: [1.8, 1.4], cut: [0.45, 0.6] }[style] || [1.4, 1.2];
      if (!same && out.track) {
        this.set(out, 0, style === 'sweep' ? 350 : style === 'cut' ? 12000 : 2500, T[0]);
        setTimeout(() => { if (gen === this.gen) { out.el.pause(); this.preload(next); } }, T[0] * 1000 + 100);
      } else this.preload(next);
      if (inc.gain) { inc.gain.gain.value = 0; inc.filter.frequency.value = style === 'sweep' ? 500 : style === 'cut' ? 20000 : 3000; } else inc.el.volume = 0;
      if (inc.el.paused) { try { inc.el.currentTime = 0; } catch { /* noch nicht geladen */ } }
      const p = inc.el.play();
      p?.catch?.(() => {}); // Autoplay blockiert → still weiter
      this.set(inc, 0.85, 20000, T[1]);
    },
    preload(track) {
      if (!track?.id || this.failed.has(track.id) || track.id === this.cur?.id) return;
      const idle = this.decks[1 - this.active];
      if (idle && idle.el.paused) this.load(idle, track);
    },
    // Gedrückt halten in der Story: Musik wird gedämpft wie durch eine Wand
    duck(on) {
      const d = this.decks[this.active];
      if (!d?.gain || !this.cur) return;
      this.set(d, on ? 0.35 : 0.85, on ? 700 : 20000, 0.35);
    },
    stop() {
      this.gen++;
      this.cur = null;
      for (const d of this.decks) {
        if (d.gain) { d.gain.gain.cancelScheduledValues(0); d.gain.gain.value = 0; }
        d.el.pause();
        d.el.removeAttribute('src'); d.el.load();
        d.track = null;
      }
      this.showChip(null);
      this.ctx?.suspend?.().catch(() => {});
    },
    applyMute() {
      if (this.master) this.master.gain.value = this.muted ? 0 : 1;
      for (const d of this.decks) d.el.muted = this.muted && !this.master;
    },
    toggleMute() {
      this.muted = !this.muted;
      store.set('story-muted', this.muted ? '1' : '0');
      this.applyMute();
      this.ctx?.resume?.().catch(() => {});
      const d = this.decks[this.active];
      if (!this.muted && d?.el.paused && this.cur) d.el.play().catch(() => {});
      this.renderBtn();
    },
    renderBtn() {
      const b = $('#story [data-story="mute"]');
      if (!b) return;
      b.innerHTML = this.muted ? '🔇' : '🔊';
      b.setAttribute('aria-label', t(this.muted ? 'story.unmute' : 'story.mute'));
      b.title = t(this.muted ? 'story.unmute' : 'story.mute');
      b.setAttribute('aria-pressed', String(this.muted));
      $('#story .st-now')?.classList.toggle('muted', this.muted);
    },
    showChip(track) {
      const c = $('#story .st-now');
      if (!c) return;
      if (!track) { c.classList.remove('on'); return; }
      const txt = $('.st-now-t', c);
      if (c.classList.contains('on') && txt.textContent) {
        c.classList.add('swap'); // Titel wechselt mit kleinem Wisch
        setTimeout(() => { txt.textContent = `${track.name} · ${track.artists || ''}`; c.classList.remove('swap'); }, 220);
      } else txt.textContent = `${track.name} · ${track.artists || ''}`;
      c.classList.add('on');
    },
  };

  function openStory() {
    const d = wr.data;
    if (!d || d.empty) return;
    story.slides = buildSlides(d);
    const dlgEl = $('#story');
    dlgEl.dataset.ed = story.slides.edition || '';
    // Tablet/Touch: immer Vollbild (auch quer); Telefon ist ohnehin bildschirmfüllend
    const touch = matchMedia('(pointer: coarse)').matches;
    dlgEl.classList.toggle('st-full', touch || window.innerWidth < 560);
    $('#story-body').innerHTML = `
      <div class="st-bars-top">${story.slides.map(() => '<span><i></i></span>').join('')}</div>
      <button type="button" class="st-mute" data-story="mute"></button>
      <button type="button" class="st-close" data-close-dialog aria-label="${esc(t('tour.close'))}">✕</button>
      <div class="st-stage">${story.slides.map((s, i) => `<section class="st-slide ${s.cls}${s.interactive ? ' st-has-int' : ''}" data-i="${i}" aria-hidden="true" style="${s.style || ''}"><div class="st-blobs" aria-hidden="true"><i></i><i></i><i></i></div>${s.bg ? `<div class="st-backdrop" style="background-image:url('${esc(s.bg)}')"></div>` : ''}<div class="st-content">${s.html}</div></section>`).join('')}</div>
      <div class="st-now" aria-live="polite"><span class="st-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="st-now-t"></span></div>
      <button type="button" class="st-nav prev" data-story="prev" aria-label="${esc(t('tour.back'))}"></button>
      <button type="button" class="st-nav next" data-story="next" aria-label="${esc(t('tour.next'))}"></button>`;
    music.renderBtn();
    const dlg = $('#story');
    dlg.showModal();
    // echtes Vollbild auf Tablets (Browserleisten weg); Telefone/Desktop bleiben wie gehabt
    if (touch && Math.min(screen.width, screen.height) >= 600) {
      const fs = dlg.requestFullscreen || dlg.webkitRequestFullscreen;
      try { const r = fs?.call(dlg, { navigationUI: 'hide' }); r?.catch?.(() => {}); } catch { /* nicht unterstützt */ }
    }
    story.prev = null;
    storyGo(0);
    // Farben aus Covern/Fotos nachladen (gleiten weich hinein)
    story.slides.forEach((s, i) => {
      if (!s.colorImg) return;
      imageHue(s.colorImg).then((h) => {
        if (h == null || !dlg.open) return;
        const el = $(`#story .st-slide[data-i="${i}"]`);
        if (!el) return;
        const css = editionColors(story.slides.edition, { ...s.colors, h: (h + 360) % 360 });
        css.split(';').forEach((kv) => { const [k, v] = kv.split(':'); el.style.setProperty(k, v); });
      });
    });
    music.unlock(); // im Klick: Audio entsperren, zweites Deck lädt schon den nächsten Song
  }

  function storyGo(i) {
    const n = story.slides.length;
    if (i >= n) { closeStory(); return; }
    const from = story.prev;
    story.i = Math.max(0, i);
    const back = from != null && story.i < from;
    story.prev = story.i;
    story.elapsed = 0;
    story.start = performance.now();
    const cur = story.slides[story.i];
    story.waiting = Boolean(cur.interactive && !cur.answered);
    $('#story .st-bars-top')?.classList.toggle('waiting', story.waiting);
    // Folienübergang passend zur Folie (rückwärts: kurzes Zurückwischen)
    $$('#story .st-slide').forEach((s, k) => {
      const on = k === story.i;
      s.classList.remove('leaving', 'back', 'out-left', 'out-right', 'out-up', 'out-down', ...TRANSITIONS.map((x) => `tr-${x}`));
      if (on) { void s.offsetWidth; s.classList.add(back ? 'back' : `tr-${cur.tr || 'zoom'}`); }
      if (k === from && !on) {
        // die alte Folie weicht in Richtung des neuen Übergangs aus
        const dir = back ? 'out-right' : ({ wipe: 'out-left', drop: 'out-down', rise: 'out-up' })[cur.tr] || '';
        s.classList.add('leaving');
        if (dir) s.classList.add(dir);
        clearTimeout(s._leave);
        s._leave = setTimeout(() => s.classList.remove('leaving', 'out-left', 'out-right', 'out-up', 'out-down'), 760);
      }
      s.classList.toggle('active', on);
      s.classList.toggle('upnext', k === story.i + 1);
      s.setAttribute('aria-hidden', String(!on));
    });
    $$('#story .st-bars-top i').forEach((b, k) => { b.style.width = k < story.i ? '100%' : '0%'; });
    const slide = $(`#story .st-slide[data-i="${story.i}"]`);
    $$('.st-num', slide).forEach((el) => { el.dataset.value = 0; countUp(el, Number(el.dataset.count)); });
    if (cur.scratch) requestAnimationFrame(() => initScratch(slide));
    clearTimeout(story.revealT); clearTimeout(story.revealT2);
    if (cur.reveal) {
      // Liste & Text bleiben bis zur Enthüllung komplett unsichtbar
      if (back || reduceMotion) slide.classList.add('revealed');
      else {
        slide.classList.remove('revealed');
        story.revealT2 = setTimeout(() => { if (story.slides[story.i] === cur) slide.classList.add('revealed'); }, 1550);
        story.revealT = setTimeout(() => { if (story.slides[story.i] === cur) { confetti(slide, 40); navigator.vibrate?.(15); } }, 1750);
      }
    }
    music.play(cur.track, { next: story.slides[story.i + 1]?.track, style: back ? 'cut' : cur.fx });
    if (story.slides[story.i].outro) {
      setTimeout(() => confetti($('.st-fx', slide), 50), 300);
      // Rückblick bis zum Ende angesehen → Musiknoten (einmal pro Jahr)
      postJSON('/api/records/event', { type: 'wrapped', year: wr.data.year })
        .then((r) => { if (r.fresh?.length) { rec.data && (rec.data.balance = r.balance); setTimeout(() => showNoteToast(r.fresh), 1500); } })
        .catch(() => {});
    }
    cancelAnimationFrame(story.raf);
    story.raf = requestAnimationFrame(storyTick);
  }

  function storyTick(now) {
    const dlg = $('#story');
    if (!dlg.open) return;
    const outro = story.slides[story.i]?.outro;
    if (!story.paused && !outro && !story.waiting) story.elapsed += now - story.start;
    story.start = now;
    const bar = $$('#story .st-bars-top i')[story.i];
    const dur = story.slides[story.i]?.ms || STORY_MS;
    if (bar) bar.style.width = `${outro ? 100 : Math.min(100, (story.elapsed / dur) * 100)}%`;
    if (!outro && story.elapsed >= dur) { storyGo(story.i + 1); return; }
    storyBeat();
    story.raf = requestAnimationFrame(storyTick);
  }

  // Lichtflecken der aktiven Folie im Takt der Musik (nur transform – läuft auf der Grafikkarte)
  let beatLevel = 0;
  function storyBeat() {
    if (!music.analyser || music.muted || reduceMotion) return;
    music.analyser.getByteFrequencyData(music.freq);
    let bass = 0; for (let k = 1; k < 7; k++) bass += music.freq[k];
    const v = Math.max(0, (bass / 6 - 90) / 140);
    beatLevel = v > beatLevel ? v : beatLevel * 0.9;
    const blobs = $(`#story .st-slide[data-i="${story.i}"] .st-blobs`);
    if (blobs) blobs.style.transform = `scale(${(1 + beatLevel * 0.22).toFixed(3)})`;
  }

  // Rubbellos: Deckschicht mit dem Finger freirubbeln
  function initScratch(slide) {
    const cv = $('.st-scratch-cv', slide);
    if (!cv || cv.dataset.ready) return;
    cv.dataset.ready = '1';
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const st = getComputedStyle(slide);
    const g = cx.createLinearGradient(0, 0, cv.width, cv.height);
    g.addColorStop(0, '#d9d9e0'); g.addColorStop(0.5, '#a9adb8'); g.addColorStop(1, '#e8e8ee');
    cx.fillStyle = g; cx.fillRect(0, 0, cv.width, cv.height);
    cx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 160; i++) cx.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2 * dpr, 2 * dpr);
    cx.font = `900 ${Math.round(44 * dpr)}px Inter, system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillStyle = 'rgba(60,60,75,0.45)'; cx.fillText('?', cv.width / 2, cv.height / 2);
    void st;
    cx.globalCompositeOperation = 'destination-out';
    let last = null; let moves = 0; let done = false;
    const scratch = (e) => {
      if (done) return;
      const b = cv.getBoundingClientRect();
      const x = (e.clientX - b.left) * dpr; const y = (e.clientY - b.top) * dpr;
      cx.lineWidth = 46 * dpr; cx.lineCap = 'round';
      cx.beginPath(); if (last) cx.moveTo(last.x, last.y); else cx.moveTo(x - 0.1, y); cx.lineTo(x, y); cx.stroke();
      last = { x, y };
      if (++moves % 8 === 0) {
        const px = cx.getImageData(0, 0, cv.width, cv.height).data;
        let clear = 0; let n = 0;
        for (let i = 3; i < px.length; i += 4 * 16) { n++; if (px[i] < 40) clear++; }
        if (clear / n > 0.5) { done = true; cv.classList.add('gone'); slide.classList.add('answered'); confetti(slide, 34); navigator.vibrate?.([10, 30, 10]); storyAnswered(); }
      }
    };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture?.(e.pointerId); last = null; scratch(e); });
    cv.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') scratch(e); });
    cv.addEventListener('pointerup', () => { last = null; });
  }

  // Antwort auf einer interaktiven Folie → noch kurz zeigen, dann geht es weiter
  function storyAnswered() {
    const cur = story.slides[story.i];
    if (!cur || cur.answered) return;
    cur.answered = true;
    story.waiting = false;
    $('#story .st-bars-top')?.classList.remove('waiting');
    story.elapsed = Math.max(story.elapsed, (cur.ms || STORY_MS) - 3200);
  }

  function storyInteract(e) {
    const slide = e.target.closest('.st-slide');
    const cur = story.slides[story.i];
    if (!slide || !cur || Number(slide.dataset.i) !== story.i) return false;
    const ans = e.target.closest('[data-st-ans]');
    if (ans && !cur.answered) {
      const ok = ans.dataset.stAns === String(cur.answer);
      $$('[data-st-ans]', slide).forEach((b) => {
        b.disabled = true;
        b.classList.toggle('right', b.dataset.stAns === String(cur.answer));
        if (b === ans && !ok) b.classList.add('wrong');
      });
      slide.classList.add('answered');
      const res = $('.st-result', slide);
      if (res) res.textContent = ok ? t('story.right') : (cur.answerText || t('story.wrong', { name: cur.answer }));
      if (ok) confetti(slide, 40);
      navigator.vibrate?.(ok ? [12, 40, 12] : 30);
      storyAnswered();
      return true;
    }
    const rv = e.target.closest('[data-st-reveal]');
    if (rv && !cur.answered) {
      const next = [...$$('.st-card.hid', rv)].pop(); // von #5 nach #1
      if (next) { next.classList.remove('hid'); next.classList.add('shown'); navigator.vibrate?.(8); }
      if (!$('.st-card.hid', rv)) { slide.classList.add('answered'); confetti(slide, 30); storyAnswered(); }
      return true;
    }
    const dk = e.target.closest('[data-st-deck]');
    if (dk && !cur.answered) {
      const top = [...$$('.st-tcard:not(.gone)', dk)].pop();
      if (top) { top.classList.add('gone'); navigator.vibrate?.(8); }
      const left = $$('.st-tcard:not(.gone)', dk);
      if (left.length === 1) { slide.classList.add('answered'); left[0].classList.add('final'); confetti(slide, 46); storyAnswered(); }
      return true;
    }
    const fl = e.target.closest('[data-st-flip]');
    if (fl && !cur.answered) { fl.classList.add('flipped'); slide.classList.add('answered'); navigator.vibrate?.(10); setTimeout(() => confetti(slide, 26), 450); storyAnswered(); return true; }
    if (e.target.closest('.st-int')) return true;
    return false;
  }

  // Aura folgt dem Finger
  function bindStoryAura(dlg) {
    dlg.addEventListener('pointermove', (e) => {
      const a = e.target.closest?.('.st-aura');
      if (!a) return;
      const r = a.getBoundingClientRect();
      a.style.setProperty('--px', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      a.style.setProperty('--py', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      a.classList.add('touched');
    });
  }

  function closeStory() {
    cancelAnimationFrame(story.raf);
    music.stop();
    try { if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {}); } catch { /* egal */ }
    const dlg = $('#story');
    if (dlg.open) dlg.close();
  }

  async function shareWrapped() {
    const d = wr.data;
    const text = t('story.shareText', { year: d.year, min: fmt(d.minutes), a: d.topArtists[0]?.name || '–', s: d.topTracks[0]?.name || '–' });
    try {
      if (navigator.share) await navigator.share({ title: `Spotlfy ${d.year}`, text });
      else { await navigator.clipboard.writeText(text); toast(t('story.copied')); }
    } catch { /* abgebrochen */ }
  }

  // Hoch- oder Runterwischen schließt die Story (wie bei Stories in Social-Apps)
  function bindStorySwipe(dlg) {
    const inner = $('#story-body');
    let g = null;
    let swallowClick = false;
    const reset = (animate) => {
      inner.classList.toggle('st-snap', animate);
      inner.style.setProperty('--dy', '0px');
      inner.style.setProperty('--ds', '1');
      inner.style.removeProperty('--dr');
      dlg.style.removeProperty('--dim');
    };
    dlg.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.target.closest('.st-actions, .st-mute, .st-close, .st-int')) return;
      g = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, drag: false };
    });
    dlg.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (!g.drag) {
        if (Math.abs(dy) < 12 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
        g.drag = true;
        story.paused = true;
        inner.classList.remove('st-snap');
        try { dlg.setPointerCapture(e.pointerId); } catch { /* egal */ }
      }
      const k = Math.min(1, Math.abs(dy) / (innerHeight * 0.6));
      inner.style.setProperty('--dy', `${dy}px`);
      inner.style.setProperty('--ds', String(1 - k * 0.12));
      inner.style.setProperty('--dr', `${18 + k * 10}px`);
      dlg.style.setProperty('--dim', String(1 - k * 0.7));
      music.duck(true);
    });
    const end = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const was = g; g = null;
      if (!was.drag) return;
      swallowClick = true; // der anschließende Klick darf nicht weiter/zurück blättern
      setTimeout(() => { swallowClick = false; }, 60);
      const dy = e.clientY - was.y;
      const v = dy / Math.max(1, performance.now() - was.t); // px/ms
      story.paused = false;
      if (Math.abs(dy) > innerHeight * 0.16 || Math.abs(v) > 0.6) {
        // rausfliegen lassen in Wischrichtung, Musik blendet aus
        inner.classList.add('st-snap', 'st-fly');
        inner.style.setProperty('--dy', `${Math.sign(dy) * innerHeight}px`);
        inner.style.setProperty('--ds', '0.8');
        dlg.style.setProperty('--dim', '0');
        music.duck(true);
        setTimeout(() => { closeStory(); inner.classList.remove('st-fly'); reset(false); }, 280);
      } else {
        music.duck(false);
        reset(true);
      }
    };
    dlg.addEventListener('pointerup', end);
    dlg.addEventListener('pointercancel', end);
    dlg.addEventListener('click', (e) => { if (swallowClick) { e.stopPropagation(); e.preventDefault(); } }, true);
    dlg.addEventListener('close', () => reset(false));
  }

  function bindStory() {
    const dlg = $('#story');
    bindStorySwipe(dlg);
    bindStoryAura(dlg);
    dlg.addEventListener('click', (e) => {
      if (storyInteract(e)) return;
      const b = e.target.closest('[data-story]');
      if (!b) return;
      const act = b.dataset.story;
      if (act === 'next') storyGo(story.i + 1);
      else if (act === 'prev') storyGo(story.i - 1);
      else if (act === 'share') shareWrapped();
      else if (act === 'restart') storyGo(0);
      else if (act === 'mute') music.toggleMute();
    });
    // Gedrückt halten = pausieren
    let holdT = 0;
    dlg.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.st-nav')) return;
      story.paused = true;
      holdT = setTimeout(() => music.duck(true), 250); // nur bei echtem Gedrückthalten
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => dlg.addEventListener(ev, () => {
      clearTimeout(holdT);
      if (story.paused) music.duck(false);
      story.paused = false;
    }));
    // App verlassen (Tab/App im Hintergrund, Seite geschlossen) → Musik endet; zurück in der Story → weiter
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { music.stop(); return; }
      if (!dlg.open) return;
      story.start = performance.now();
      const cur = story.slides[story.i];
      music.unlock();
      music.play(cur?.track, { next: story.slides[story.i + 1]?.track, style: 'fade' });
    });
    window.addEventListener('pagehide', () => music.stop());
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); storyGo(story.i + 1); }
      if (e.key === 'ArrowLeft') storyGo(story.i - 1);
      if (e.key === 'm' || e.key === 'M') music.toggleMute();
    });
    dlg.addEventListener('close', () => { cancelAnimationFrame(story.raf); music.stop(); });
  }

  // Hinweis im Dezember/Januar: „Dein Rückblick ist da“
  function renderWrappedPromo() {
    const el = $('#wrapped-promo');
    const now = T.effectiveDate();
    const m = now.getMonth();
    const year = m === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const key = `wrapped-promo-${year}`;
    if (!(m === 11 || m === 0) || !state.spotify || store.get(key)) { el.hidden = true; return; }
    el.innerHTML = `<span class="wp-ico" aria-hidden="true">🎁</span>
      <div><strong>${esc(t('wrapped.promoTitle', { year }))}</strong><span>${esc(t('wrapped.promoText'))}</span></div>
      <button type="button" class="btn btn-primary btn-xs" data-goto="wrapped">${esc(t('wrapped.open'))}</button>
      <button type="button" class="fest-close" data-promo-dismiss="${key}" aria-label="${esc(t('fest.dismiss'))}">✕</button>`;
    el.hidden = false;
  }

  // Feste Rückblick-Karte auf der Startseite (immer da; im Dez./Jan. übernimmt der große Hinweis oben)
  function renderWrappedEntry() {
    const el = $('#wr-entry');
    if (!el) return;
    if (!state.spotify || !$('#wrapped-promo').hidden) { el.hidden = true; return; }
    const year = defaultWrappedYear();
    el.innerHTML = `<button type="button" class="wr-entry-main" data-goto="wrapped">
        <span class="wr-entry-art" aria-hidden="true"><i></i><i></i><i></i><b>${year}</b></span>
        <span class="wr-entry-txt"><small>${esc(t('nav.wrapped'))}</small><strong>${esc(t('wrapped.title', { year }))}</strong><span>${esc(t('wrapped.promoText'))}</span></span>
      </button>
      <button type="button" class="btn btn-primary btn-sm wr-entry-play" data-wrapped-story>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg><span>${esc(t('wrapped.storyBtn'))}</span>
      </button>`;
    el.hidden = false;
  }

  // ================================================================ Eigene Spotify-Playlisten
  const pls = { list: null, error: null, q: '', sort: 'order', filter: 'all', open: null, tracks: null, tq: '', tsort: 'order', loading: false };
  const PL_SORTS = { order: 'pl.sort.order', az: 'pl.sort.az', za: 'pl.sort.za', most: 'pl.sort.most', least: 'pl.sort.least' };
  const TR_SORTS = { order: 'pl.sort.order', title: 'pl.sort.title', artist: 'pl.sort.artist', addedNew: 'pl.sort.addedNew', addedOld: 'pl.sort.addedOld', relNew: 'pl.sort.relNew', relOld: 'pl.sort.relOld', long: 'pl.sort.long' };
  const coll = new Intl.Collator(LOCALE, { sensitivity: 'base', numeric: true });
  async function loadPlaylists(fresh = false) {
    if (pls.loading) return;
    pls.loading = true; pls.error = null;
    if (!pls.list) $('#playlists').innerHTML = skCard(`<ul class="rank-bars">${skRows(6)}</ul>`);
    try {
      pls.list = (await api(`/api/playlists${fresh ? '?fresh=1' : ''}`)).playlists;
      pls.list.forEach((p) => { if (p.liked) { p.name = t('pl.liked'); p.owner = t('pl.mine'); } });
    } catch (err) { pls.error = err; pls.list = null; }
    pls.loading = false;
    renderPlaylists();
  }
  async function openPlaylist(id) {
    pls.open = id; pls.tracks = null; pls.tq = ''; pls.tsort = 'order';
    renderPlaylists();
    if (pls.list?.find((x) => x.id === id)?.needsReauth) return;
    try { pls.tracks = (await api(`/api/playlists/${encodeURIComponent(id)}/tracks`)).tracks; } catch (err) { pls.tracks = []; toast(t('toast.loadFailed', { e: errMsg(err) }), true); }
    if (pls.open === id) renderPlaylists();
  }
  function plSortSelect(id, map, val) {
    return `<label class="pl-sort"><span>${esc(t('pl.sortBy'))}</span><select id="${id}">${Object.entries(map).map(([k, l]) => `<option value="${k}"${k === val ? ' selected' : ''}>${esc(t(l))}</option>`).join('')}</select></label>`;
  }
  const LIKED_ART = '<span class="pl-liked-art" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.2 5 6.6 5c2 0 3.6 1.1 4.4 2.6h2C13.8 6.1 15.4 5 17.4 5 20.8 5 23 8.3 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg></span>';
  const plArt = (x) => (x.liked ? LIKED_ART : imgOrPlaceholder(x.image, x.name));
  function renderPlaylists() {
    const el = $('#playlists');
    if (!el) return;
    if (pls.error) {
      const reauth = pls.error.code === 'needsReauth' || pls.error.status === 409;
      el.innerHTML = `<section class="card"><h2>🎧 ${esc(t('plb.title'))}</h2><p class="muted">${esc(reauth ? t('pl.reauth') : t('toast.loadFailed', { e: errMsg(pls.error) }))}</p>
        ${reauth ? `<a class="btn btn-primary" href="/auth/login">${esc(t('btn.reconnect'))}</a>` : `<button type="button" class="btn btn-ghost" data-pl-reload>↻ ${esc(t('recplay.retry'))}</button>`}</section>`;
      return;
    }
    if (!pls.list) return;
    if (pls.open) {
      const p = pls.list.find((x) => x.id === pls.open) || { name: '', tracks: 0 };
      let list = pls.tracks || [];
      const q = pls.tq.trim().toLowerCase();
      if (q) list = list.filter((x) => `${x.name} ${x.artists} ${x.album}`.toLowerCase().includes(q));
      const by = { title: (a, b) => coll.compare(a.name, b.name), artist: (a, b) => coll.compare(a.artists, b.artists) || coll.compare(a.name, b.name),
        addedNew: (a, b) => String(b.added).localeCompare(String(a.added)), addedOld: (a, b) => String(a.added).localeCompare(String(b.added)),
        relNew: (a, b) => String(b.release || '').localeCompare(String(a.release || '')), relOld: (a, b) => String(a.release || '9999').localeCompare(String(b.release || '9999')),
        long: (a, b) => b.duration - a.duration, order: (a, b) => a.order - b.order }[pls.tsort];
      list = [...list].sort(by);
      const relFmt = (r) => (r ? (r.length >= 10 ? dateFmtYear.format(parseDay(r.slice(0, 10))) : r.slice(0, 4)) : '–');
      el.innerHTML = `<section class="card pl-detail">
        <button type="button" class="btn btn-ghost btn-sm" data-pl-back>← ${esc(t('pl.back'))}</button>
        <header class="pl-head">${plArt(p)}<div><h2>${esc(p.name)}</h2><p class="muted small">${esc(p.owner)} · ${esc(t('pl.songs', { n: fmt(p.tracks) }))}</p>
          <a class="btn btn-ghost btn-xs" href="${esc(p.url || '#')}" target="_blank" rel="noopener">${LINK_ICON}<span>${esc(t('pl.openSpotify'))}</span></a></div></header>
        <div class="pl-tools"><input type="search" id="pl-tq" placeholder="${esc(t('pl.searchSongs'))}" value="${esc(pls.tq)}" autocomplete="off" />${plSortSelect('pl-tsort', TR_SORTS, pls.tsort)}</div>
        ${p.needsReauth ? `<p class="muted">${esc(t('pl.likedReauth'))}</p><a class="btn btn-primary" href="/auth/login">${esc(t('btn.reconnect'))}</a>`
          : pls.tracks == null ? `<ul class="rank-bars">${skRows(8)}</ul>` : list.length ? `<p class="muted small">${esc(t('pl.count', { n: fmt(list.length) }))}</p><ol class="pl-tracks">${list.map((x) => `<li>
          ${imgOrPlaceholder(x.image, x.name)}<p><b>${esc(x.name)}</b><small>${esc(x.artists)} · ${esc(x.album)}</small></p>
          <span class="pl-meta"><em title="${esc(t('pl.released'))}">${esc(relFmt(x.release))}</em><small title="${esc(t('pl.added'))}">+ ${x.added ? esc(dateFmtYear.format(new Date(x.added))) : '–'}</small></span>
          <button type="button" class="otd-play" data-otd-play="${esc(x.id)}" aria-label="${esc(t('otd.play'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button></li>`).join('')}</ol>`
          : `<p class="muted">${esc(t('pl.noMatch'))}</p>`}
      </section>`;
      return;
    }
    let list = pls.list;
    if (pls.filter === 'own') list = list.filter((x) => x.own);
    else if (pls.filter === 'followed') list = list.filter((x) => !x.own);
    else if (pls.filter === 'collab') list = list.filter((x) => x.collaborative);
    const q = pls.q.trim().toLowerCase();
    if (q) list = list.filter((x) => `${x.name} ${x.description} ${x.owner}`.toLowerCase().includes(q));
    const by = { order: (a, b) => a.order - b.order, az: (a, b) => coll.compare(a.name, b.name), za: (a, b) => coll.compare(b.name, a.name), most: (a, b) => b.tracks - a.tracks, least: (a, b) => a.tracks - b.tracks }[pls.sort];
    list = [...list].sort(by);
    const li = list.findIndex((x) => x.liked); // Lieblingssongs bleiben vorne
    if (li > 0) list.unshift(...list.splice(li, 1));
    el.innerHTML = `<section class="card">
      <header class="card-head"><div><h2>🎧 ${esc(t('plb.title'))}</h2><p class="muted small">${esc(t('plb.sub', { n: fmt(pls.list.filter((x) => !x.liked).length) }))}</p></div>
        <button type="button" class="btn btn-ghost btn-xs" data-pl-reload aria-label="${esc(t('pl.reload'))}">↻</button></header>
      <div class="pl-tools"><input type="search" id="pl-q" placeholder="${esc(t('pl.search'))}" value="${esc(pls.q)}" autocomplete="off" />${plSortSelect('pl-sort', PL_SORTS, pls.sort)}</div>
      <div class="chips pl-filter">${['all', 'own', 'followed', 'collab'].map((f) => `<button type="button" class="chip-btn" data-pl-filter="${f}" aria-pressed="${pls.filter === f}">${esc(t(`pl.f.${f}`))}</button>`).join('')}</div>
      ${list.length ? `<div class="pl-grid">${list.map((x, i) => `<button type="button" class="pl-card" data-pl-open="${esc(x.id)}" style="--i:${Math.min(i, 20)}">
        ${plArt(x)}<b>${esc(x.name)}</b><small>${esc(x.liked && x.needsReauth ? t('pl.likedLocked') : `${x.own ? t('pl.mine') : x.owner} · ${t('pl.songs', { n: fmt(x.tracks) })}`)}</small></button>`).join('')}</div>`
        : `<p class="muted">${esc(t('pl.noMatch'))}</p>`}
    </section>`;
  }
  function bindPlaylists() {
    document.addEventListener('click', (e) => {
      const o = e.target.closest('[data-pl-open]'); if (o) { openPlaylist(o.dataset.plOpen); window.scrollTo({ top: 0 }); return; }
      if (e.target.closest('[data-pl-back]')) { pls.open = null; renderPlaylists(); return; }
      if (e.target.closest('[data-pl-reload]')) { loadPlaylists(true); return; }
      const f = e.target.closest('[data-pl-filter]'); if (f) { pls.filter = f.dataset.plFilter; renderPlaylists(); }
    });
    document.addEventListener('input', (e) => {
      if (e.target.id === 'pl-q' || e.target.id === 'pl-tq') {
        const id = e.target.id; const pos = e.target.selectionStart;
        if (id === 'pl-q') pls.q = e.target.value; else pls.tq = e.target.value;
        renderPlaylists();
        const inp = $(`#${id}`); if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch { /* egal */ } }
      }
    });
    document.addEventListener('change', (e) => {
      if (e.target.id === 'pl-sort') { pls.sort = e.target.value; renderPlaylists(); }
      if (e.target.id === 'pl-tsort') { pls.tsort = e.target.value; renderPlaylists(); }
    });
  }

  // ================================================================ Suche überall
  // Ein Suchfeld über der ganzen App: Songs & Künstler (Hörverlauf), Sammlung, Freunde, Playlisten.
  const gs = { q: '', t: 0, seq: 0, res: null };
  function openGlobalSearch() {
    let el = $('#gsearch');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gsearch'; el.className = 'gsearch'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = `<div class="gs-box"><div class="gs-bar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input id="gs-input" type="search" autocomplete="off" spellcheck="false" maxlength="80" placeholder="${esc(t('gs.placeholder'))}" aria-label="${esc(t('gs.placeholder'))}" />
          <button type="button" class="gs-x" data-gsearch-close aria-label="${esc(t('tour.close'))}">✕</button></div>
        <div class="gs-results" id="gs-results"><p class="gs-hint">${esc(t('gs.hint'))}</p></div></div>`;
      document.body.appendChild(el);
      el.addEventListener('click', (e) => { if (e.target === el) closeGlobalSearch(); });
      $('#gs-input', el).addEventListener('input', (e) => { gs.q = e.target.value; clearTimeout(gs.t); gs.t = setTimeout(runGlobalSearch, 220); });
    }
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => $('#gs-input')?.focus(), 60);
    if (!pls.list && !pls.error && !pls.loading && state.spotify) api('/api/playlists').then((r) => { pls.list = r.playlists; }).catch((err) => { pls.error = err; });
    if (!rec.data && state.spotify) loadRecords?.({ silent: true });
    navOverlayOpened('gsearch');
  }
  function closeGlobalSearch(viaBack = false) {
    const el = $('#gsearch');
    if (!el || !el.classList.contains('on')) return;
    if (String(recPlayer.key || '').startsWith('track:')) stopRecordSong(true);
    el.classList.remove('on');
    $('#gs-input')?.blur();
    navOverlayClosed('gsearch', viaBack === true);
  }
  // Treffer am Wortanfang („me“ → „Metro“, „Men At Work“; nicht „m'aimes“), Anfang des Namens zuerst
  const wordHit = (q) => {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu');
    return (...xs) => xs.some((x) => re.test(String(x || '')));
  };
  async function runGlobalSearch() {
    const q = gs.q.trim();
    const box = $('#gs-results');
    if (!box) return;
    if (q.length < 2) { box.innerHTML = `<p class="gs-hint">${esc(t('gs.hint'))}</p>`; return; }
    const seq = ++gs.seq;
    const has = wordHit(q);
    const starts = (x) => String(x || '').toLowerCase().startsWith(q.toLowerCase());
    const byStart = (key) => (a, b) => Number(starts(key(b))) - Number(starts(key(a)));
    const coll = (rec.data?.collection || []).filter((r) => has(r.album, r.artist)).sort(byStart((r) => r.album)).slice(0, 6);
    const friends = (fr.data?.friends || []).filter((f) => has(f.username, f.display_name)).sort(byStart((f) => f.username)).slice(0, 5);
    const plays = (pls.list || []).filter((p) => has(p.name, p.owner)).sort(byStart((p) => p.name)).slice(0, 5);
    const spP = api(`/api/search/spotify?q=${encodeURIComponent(q)}`).catch(() => null);
    let srv = { tracks: [], artists: [] };
    try { srv = await api(`/api/search?q=${encodeURIComponent(q)}`); } catch { /* offline o. Ä. */ }
    if (seq !== gs.seq) return;
    const sec = (title, items, cls = '') => (items.length ? `<section class="gs-sec ${cls}"><h3>${esc(title)}</h3>${items.join('')}</section>` : '');
    const row = (attrs, img, name, sub) => `<button type="button" class="gs-row" ${attrs}>${img}<span><b>${esc(name)}</b><small>${esc(sub)}</small></span></button>`;
    const link = (url, img, name, sub) => `<a class="gs-row" href="${esc(url)}" target="_blank" rel="noopener">${img}<span><b>${esc(name)}</b><small>${esc(sub)}</small></span><i class="gs-ext" aria-hidden="true">↗</i></a>`;
    const mine = [
      sec(t('gs.songs'), (srv.tracks || []).slice(0, 5).map((x) => row(`data-gs-track="${esc(x.id)}"`, imgOrPlaceholder(x.image, x.name), x.name, `${x.artists} · ${fmt(x.plays)}×`))),
      sec(t('gs.artists'), (srv.artists || []).slice(0, 4).map((x) => row(`data-gs-artist="${esc(x.name)}"`, imgOrPlaceholder(x.image, x.name), x.name, t('n.minutes', { n: fmt(x.minutes || 0) })))),
      sec(t('gs.collection'), coll.map((x) => row(`data-gs-record="${esc(x.id)}"`, imgOrPlaceholder(x.image, x.album), x.album, `${x.artist} · ${t(`rec.r.${x.rarity}`)}`))),
      sec(t('gs.friends'), friends.map((x) => row(`data-gs-friend="${x.id}"`, avatarOf(x.avatar_url, x.username), x.username, t('gs.friend')))),
      sec(t('gs.playlists'), plays.map((x) => row(`data-gs-playlist="${esc(x.id)}"`, plArt(x), x.name, t('pl.songs', { n: fmt(x.tracks) })))),
    ].join('');
    box.innerHTML = `${mine}<div id="gs-spotify"><p class="gs-hint gs-loading">${esc(t('gs.spLoading'))}</p></div>`;
    const sp = await spP;
    if (seq !== gs.seq) return;
    const spBox = $('#gs-spotify');
    if (!spBox) return;
    const seenT = new Set((srv.tracks || []).map((x) => x.id));
    const seenA = new Set((srv.artists || []).map((x) => x.name.toLowerCase()));
    const spTracks = (sp?.tracks || []).filter((x) => !seenT.has(x.id)).slice(0, 6);
    const spArtists = (sp?.artists || []).filter((x) => !seenA.has(x.name.toLowerCase())).slice(0, 4);
    const spAlbums = (sp?.albums || []).slice(0, 4);
    const spHtml = [
      sec(t('gs.spSongs'), spTracks.map((x) => `<div class="gs-row gs-sp">
          <button type="button" class="gs-sp-main" data-gs-sp="${esc(x.id)}" data-n="${esc(x.name)}" data-a="${esc(x.artists.split(', ')[0])}">${imgOrPlaceholder(x.image, x.name)}<span><b>${esc(x.name)}</b><small>${esc(x.artists)}${x.year ? ` · ${esc(x.year)}` : ''}</small></span>
            <i class="otd-play gs-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></i></button>
          <a class="gs-ext-btn" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="${esc(t('sotd.listen'))}">↗</a></div>`), 'gs-spsec'),
      sec(t('gs.spArtists'), spArtists.map((x) => link(x.url, imgOrPlaceholder(x.image, x.name), x.name, t('gs.onSpotify'))), 'gs-spsec'),
      sec(t('gs.spAlbums'), spAlbums.map((x) => link(x.url, imgOrPlaceholder(x.image, x.name), x.name, `${x.artists}${x.year ? ` · ${x.year}` : ''}`)), 'gs-spsec'),
    ].join('');
    spBox.innerHTML = spHtml;
    if (!mine && !spHtml) box.innerHTML = `<p class="gs-hint">${esc(t('pl.noMatch'))}</p>`;
  }
  function bindGlobalSearch() {
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-gsearch-open]')) { openGlobalSearch(); return; }
      if (e.target.closest('[data-gsearch-close]')) { closeGlobalSearch(); return; }
      const sp = e.target.closest('[data-gs-sp]');
      if (sp) { playTrackPreview(sp.dataset.gsSp, sp.querySelector('.gs-play'), { n: sp.dataset.n, a: sp.dataset.a }); return; }
      const tr = e.target.closest('[data-gs-track]'); if (tr) { closeGlobalSearch(); setTimeout(() => openDetail('track', tr.dataset.gsTrack), 300); return; }
      const ar = e.target.closest('[data-gs-artist]'); if (ar) { closeGlobalSearch(); setTimeout(() => openDetail('artist', ar.dataset.gsArtist), 300); return; }
      const rc = e.target.closest('[data-gs-record]');
      if (rc) { const r = rec.data?.collection.find((x) => x.id === rc.dataset.gsRecord); closeGlobalSearch(); if (r) setTimeout(() => openRecord(r, { owned: true }), 300); return; }
      const fd = e.target.closest('[data-gs-friend]');
      if (fd) { closeGlobalSearch(); fr.compareId = Number(fd.dataset.gsFriend); fr.compare = null; setTimeout(() => goGroup('friends'), 300); return; }
      const pl = e.target.closest('[data-gs-playlist]');
      if (pl) { closeGlobalSearch(); setTimeout(() => { goGroup('stats'); showPanel('playlists'); openPlaylist(pl.dataset.gsPlaylist); }, 300); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !e.target.closest?.('input, textarea, select, [contenteditable]') && !document.querySelector('dialog[open]') && !document.documentElement.matches('.night-open, .stage-open')) { e.preventDefault(); openGlobalSearch(); }
      if (e.key === 'Escape' && $('#gsearch.on')) closeGlobalSearch();
    });
  }

  // ================================================================ Push-Benachrichtigungen
  const pushState = { key: null, prefs: null, sub: null };
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const b64ToBytes = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
  async function loadPush() {
    const box = $('#push-settings');
    if (!box) return;
    box.hidden = false;
    if (!pushSupported()) { renderPush(); return; }
    try {
      const d = await api('/api/push');
      pushState.key = d.publicKey; pushState.prefs = d.prefs;
      const reg = await navigator.serviceWorker.getRegistration();
      pushState.sub = reg ? await reg.pushManager.getSubscription() : null;
    } catch { /* offline */ }
    renderPush();
  }
  function renderPush() {
    const on = Boolean(pushState.sub) && Notification?.permission === 'granted';
    const ios = /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;
    $('#push-sub').textContent = !pushSupported() ? t(ios ? 'push.ios' : 'push.unsupported')
      : Notification.permission === 'denied' ? t('push.denied') : on ? t('push.onHint') : t('push.sub');
    $('#push-enable').hidden = on || !pushSupported() || Notification.permission === 'denied';
    $('#push-test').hidden = !on; $('#push-disable').hidden = !on;
    $('#push-prefs').hidden = !on;
    $$('[data-push-pref]').forEach((b) => b.setAttribute('aria-checked', String(Boolean(pushState.prefs?.[b.dataset.pushPref]))));
  }
  async function enablePush() {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { renderPush(); return; }
      const reg = await navigator.serviceWorker.ready;
      if (!pushState.key) pushState.key = (await api('/api/push')).publicKey;
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(pushState.key) });
      await postJSON('/api/push/subscribe', { subscription: sub.toJSON() });
      pushState.sub = sub;
      toast(t('push.enabled'));
    } catch (err) { toast(t('push.failed'), true); console.warn(err); }
    renderPush();
  }
  async function disablePush() {
    try {
      const sub = pushState.sub;
      if (sub) { await postJSON('/api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
      pushState.sub = null; toast(t('push.disabled'));
    } catch (err) { toast(errMsg(err), true); }
    renderPush();
  }
  function bindPush() {
    $('#push-enable')?.addEventListener('click', enablePush);
    $('#push-disable')?.addEventListener('click', disablePush);
    $('#push-test')?.addEventListener('click', async () => {
      try { const r = await postJSON('/api/push/test', {}); if (!r.sent) toast(t('push.failed'), true); } catch (err) { toast(errMsg(err), true); }
    });
    $$('[data-push-pref]').forEach((b) => b.addEventListener('click', async () => {
      const k = b.dataset.pushPref; const v = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', String(v));
      try { pushState.prefs = (await postJSON('/api/push/prefs', { [k]: v })).prefs; } catch (err) { toast(errMsg(err), true); }
      renderPush();
    }));
    // Klick auf eine Benachrichtigung bei offener App → passenden Bereich öffnen
    navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.type === 'open') openDeepLink(e.data.open); });
    // Abmelden: zwischengespeicherte Daten dieses Kontos löschen
    document.querySelector('form[action="/logout"]')?.addEventListener('submit', () => navigator.serviceWorker?.controller?.postMessage({ type: 'clear-private' }));
  }
  function openDeepLink(open) {
    if (open === 'night') { openNight(); return; }
    if (open === 'worldmap') { openWorldMap(); return; }
    if (open === 'advent') { if (adv.state) openAdvent(); else loadAdvent().then(openAdvent); return; }
    if (open === 'records') { openRecordsTab('shop'); return; }
    if (PANELS.includes(open)) { showPanel(open); window.scrollTo({ top: 0, behavior: 'auto' }); }
  }

  // ================================================================ Konzert-Tipps
  const ct = { data: null, geo: null };
  async function loadConcerts() {
    if (!state.spotify) return;
    try { ct.data = await api('/api/concerts'); } catch { ct.data = null; }
    renderConcerts();
    renderConcertSettings();
  }
  function renderConcerts() {
    const el = $('#concerts-card');
    if (!el) return;
    const d = ct.data;
    if (!d?.enabled) { el.hidden = true; return; }
    if (!d.location) {
      el.innerHTML = `<header class="card-head"><div><h2>🎤 ${esc(t('ct.title'))}</h2><p class="muted small">${esc(t('ct.noLocation'))}</p></div></header>
        <button type="button" class="btn btn-ghost btn-sm" data-goto="profile">${esc(t('ct.setLocation'))}</button>`;
      el.hidden = false; return;
    }
    const where = d.location.city || t('ct.nearYou');
    const dfmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    el.innerHTML = `<header class="card-head"><div><h2>🎤 ${esc(t('ct.title'))}</h2><p class="muted small">${esc(t('ct.sub', { place: where, km: d.location.radius }))}</p></div></header>
      ${d.events.length ? `<ol class="ct-list">${d.events.slice(0, 6).map((e, i) => `<li style="--i:${i}">
        <span class="ct-date"><b>${esc(new Intl.DateTimeFormat(LOCALE, { day: 'numeric' }).format(parseDay(e.date)))}</b><small>${esc(new Intl.DateTimeFormat(LOCALE, { month: 'short' }).format(parseDay(e.date)))}</small></span>
        ${imgOrPlaceholder(e.artistImage || e.image, e.artist)}
        <p><b>${esc(e.artist)}</b><small>${esc([e.venue, e.city].filter(Boolean).join(', '))}${e.distance != null ? ` · ${fmt(e.distance)} km` : ''}</small><small>${esc(dfmt.format(parseDay(e.date)))}${e.time ? ` · ${esc(e.time.slice(0, 5))}` : ''}</small></p>
        ${e.url ? `<a class="btn btn-primary btn-xs" href="${esc(e.url)}" target="_blank" rel="noopener">${esc(t('ct.tickets'))}</a>` : ''}</li>`).join('')}</ol>`
        : `<p class="muted">${esc(t('ct.none'))}</p>`}`;
    el.hidden = false;
  }
  function renderConcertSettings() {
    const box = $('#concert-settings');
    if (!box) return;
    box.hidden = !ct.data?.enabled;
    const loc = ct.data?.location;
    if (loc) { $('#ct-city').value = loc.city || ''; $('#ct-radius').value = String(loc.radius || 100); }
    $('#ct-status').textContent = loc ? (loc.lat != null ? t('ct.usingLocation') : t('ct.usingCity', { c: loc.city })) : '';
  }
  async function saveConcertSettings(withGeo = false) {
    const body = { city: $('#ct-city').value.trim(), radius: Number($('#ct-radius').value), lat: null, lon: null };
    if (withGeo && ct.geo) { body.lat = ct.geo.lat; body.lon = ct.geo.lon; }
    try { await postJSON('/api/me/concerts', body); toast(t('toast.saved')); await loadConcerts(); } catch (err) { toast(errMsg(err), true); }
  }
  function bindConcerts() {
    $('#ct-save')?.addEventListener('click', () => saveConcertSettings(false));
    $('#ct-geo')?.addEventListener('click', () => {
      if (!navigator.geolocation) { toast(t('ct.geoFail'), true); return; }
      $('#ct-status').textContent = t('ct.locating');
      navigator.geolocation.getCurrentPosition((pos) => {
        ct.geo = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        saveConcertSettings(true);
      }, () => { $('#ct-status').textContent = ''; toast(t('ct.geoFail'), true); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 3600e3 });
    });
  }

  // ================================================================ Heute vor einem Jahr
  const otd = { data: null, loading: false };
  async function loadOnThisDay() {
    if (otd.loading || !state.spotify) return;
    otd.loading = true;
    try { otd.data = await api('/api/onthisday'); renderOnThisDay(); } catch { /* egal */ } finally { otd.loading = false; }
  }
  // Nur am Wechseltag (montags) auf der Startseite, an den übrigen Tagen der Woche oben im Verlauf
  function renderOnThisDay() {
    const home = $('#otd-card'); const hist = $('#otd-history');
    const d = otd.data;
    for (const x of [home, hist]) if (x) x.hidden = true;
    if (!d?.track) return;
    const el = d.isToday ? home : hist;
    if (!el) return;
    const x = d.track;
    const when = longDate.format(parseDay(d.day));
    const sub = d.week ? t(d.yearsAgo === 1 ? 'otd.weekOne' : 'otd.week', { n: d.yearsAgo, d: when }) : t(d.yearsAgo === 1 ? 'otd.subOne' : 'otd.sub', { n: d.yearsAgo, d: when });
    el.innerHTML = `<header class="card-head"><div><h2>🕰️ ${esc(t('otd.title'))}</h2><p class="muted small">${esc(sub)}</p></div></header>
      <div class="otd-hero">
        ${imgOrPlaceholder(x.image, x.name)}
        <p><b>${esc(x.name)}</b><small>${esc(x.artists)}</small></p>
        <button type="button" class="otd-play" data-otd-play="${esc(x.id)}" aria-label="${esc(t('otd.play'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button>
      </div>
      <p class="muted small otd-next">${esc(t('otd.next', { d: new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }).format(parseDay(d.nextChange)) }))}</p>`;
    el.hidden = false;
  }
  // ------------------------------------------------------------ Musik-Weltkarte
  // Startseite: kleine Kachel nur mit Karte → Tippen öffnet die volle Ansicht (Regionen, Länder, Künstler, Tipps)
  const wm = { data: null, geo: null, loading: false, sel: null, region: 'world', all: false };
  const flag = (c) => (/^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((ch) => 0x1f1a5 + ch.charCodeAt(0))) : '🏳️');
  let regionNames = null;
  const countryName = (c) => {
    try { regionNames ||= new Intl.DisplayNames([LOCALE], { type: 'region' }); return regionNames.of(c) || c; } catch { return c; }
  };
  async function loadWorldMap() {
    if (wm.loading || !state.spotify) return;
    wm.loading = true;
    try {
      const [d, g] = await Promise.all([api('/api/worldmap'), wm.geo || fetch('/assets/world.json?v=20261210f').then((r) => r.json())]);
      wm.data = d; wm.geo = g; renderWorldMap();
      if ($('#wm-dialog')?.open) renderWorldFull();
    } catch { /* Karte ist nur ein Extra */ } finally { wm.loading = false; }
  }
  // Karte als SVG; interactive = Länder antippbar und mit Namen (Tooltip)
  function worldSvg(interactive) {
    const d = wm.data; const g = wm.geo;
    const by = new Map(d.countries.map((c) => [c.code, c]));
    const max = d.countries[0]?.plays || 1;
    // Stufen 1–5 nach Wiedergaben (logarithmisch, damit auch kleine Länder sichtbar sind)
    const lvl = (c) => (c ? Math.max(1, Math.min(5, Math.ceil((Math.log(c.plays + 1) / Math.log(max + 1)) * 5))) : 0);
    const region = interactive ? wm.region : 'world';
    const vb = region === 'world' ? [0, 0, g.w, g.h] : g.regions[region];
    const tip = (code, c) => (interactive ? `<title>${esc(countryName(code))}${c ? ` · ${esc(t('wm.plays', { n: fmt(c.plays) }))}` : ''}</title>` : '');
    const sel = (code) => (interactive && wm.sel === code ? ' sel' : '');
    const shapes = Object.entries(g.paths).map(([code, dd]) => {
      const c = by.get(code);
      return `<path d="${dd}"${interactive ? ` data-wm="${code}"` : ''} class="wm-l${lvl(c)}${sel(code)}">${tip(code, c)}</path>`;
    }).join('');
    const dots = Object.entries(g.dots).filter(([code]) => by.has(code)).map(([code, [x, y]]) => {
      const c = by.get(code);
      return `<circle cx="${x}" cy="${y}" r="${region === 'world' ? 4 : 2.2}"${interactive ? ` data-wm="${code}"` : ''} class="wm-dot wm-l${lvl(c)}${sel(code)}">${tip(code, c)}</circle>`;
    }).join('');
    return `<svg viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet" ${interactive ? `role="img" aria-label="${esc(t('wm.title'))}"` : 'aria-hidden="true"'}>${shapes}${dots}</svg>`;
  }
  const wmSub = (d) => [t(d.countries.length === 1 ? 'wm.countriesOne' : 'wm.countries', { n: fmt(d.countries.length) }), t('wm.known', { p: Math.round(d.knownShare * 100) })].join(' · ');
  function renderWorldMap() {
    const el = $('#wm-card');
    if (!el) return;
    const d = wm.data;
    if (!d || !wm.geo || !d.totalPlays) { el.hidden = true; return; }
    const top = d.countries[0];
    el.innerHTML = `<button type="button" class="wm-mini" data-wm-open aria-label="${esc(t('wm.open'))}">
        <span class="wm-mini-head"><span><b>🗺️ ${esc(t('wm.title'))}</b><small>${esc(d.countries.length ? wmSub(d) : t('wm.emptyShort'))}</small></span><span class="wm-mini-go" aria-hidden="true">›</span></span>
        <span class="wm-map wm-map-mini">${worldSvg(false)}</span>
        ${top ? `<span class="wm-mini-top">${flag(top.code)} ${esc(t('wm.topLine', { c: countryName(top.code), p: Math.max(1, Math.round(top.share * 100)) }))}</span>` : ''}
      </button>`;
    el.hidden = false;
  }
  function renderWorldFull() {
    const el = $('#wm-body');
    const d = wm.data;
    if (!el) return;
    if (!d || !wm.geo) { el.innerHTML = `<header class="wm-full-head"><div><h2 id="wm-title">🗺️ ${esc(t('wm.title'))}</h2></div><button type="button" class="tour-close wm-close" data-wm-close aria-label="${esc(t('stage.close'))}">✕</button></header><p class="muted small">${esc(t('wm.loading'))}</p>`; return; }
    const by = new Map(d.countries.map((c) => [c.code, c]));
    const max = d.countries[0]?.plays || 1;
    const newCount = d.countries.filter((c) => c.isNew).length;
    const regs = ['world', 'europe', 'americas', 'africa', 'asia', 'oceania'];
    const sel = wm.sel && by.get(wm.sel);
    const list = wm.all ? d.countries : d.countries.slice(0, 10);
    el.innerHTML = `<header class="wm-full-head"><div><h2 id="wm-title">🗺️ ${esc(t('wm.title'))}</h2><p class="muted small">${esc(wmSub(d))}</p></div>
        <button type="button" class="tour-close wm-close" data-wm-close aria-label="${esc(t('stage.close'))}">✕</button></header>
      ${d.countries.length ? '' : `<p class="muted small">${esc(t('wm.empty'))}</p>`}
      <div class="wm-regions" role="group" aria-label="${esc(t('wm.region'))}">${regs.map((r) => `<button type="button" class="chip-btn" data-wm-region="${r}" aria-pressed="${wm.region === r}">${esc(t(`wm.r.${r}`))}</button>`).join('')}</div>
      <div class="wm-map">${worldSvg(true)}</div>
      <div class="wm-legend" aria-hidden="true"><span>${esc(t('wm.less'))}</span>${[1, 2, 3, 4, 5].map((i) => `<i class="wm-l${i}"></i>`).join('')}<span>${esc(t('wm.more'))}</span></div>
      ${sel ? `<div class="wm-detail" role="status">
          <p class="wm-dh"><span class="wm-flag">${flag(sel.code)}</span><b>${esc(countryName(sel.code))}</b>${sel.isNew ? `<span class="wm-badge">${esc(t('wm.new'))}</span>` : ''}</p>
          <p class="muted small">${esc([t('wm.plays', { n: fmt(sel.plays) }), t('wm.minutes', { n: fmt(sel.minutes) }), t(sel.artistCount === 1 ? 'wm.artistsOne' : 'wm.artists', { n: fmt(sel.artistCount) }), t('wm.share', { p: Math.max(1, Math.round(sel.share * 100)) })].join(' · '))}</p>
          <ol class="wm-artists">${sel.artists.map((a) => `<li><span>${esc(a.name)}</span><small>${esc(fmt(a.plays))}×</small></li>`).join('')}</ol>
        </div>`
        : wm.sel ? `<div class="wm-detail" role="status"><p class="wm-dh"><span class="wm-flag">${flag(wm.sel)}</span><b>${esc(countryName(wm.sel))}</b></p><p class="muted small">${esc(t('wm.none'))}</p></div>`
        : d.countries.length ? `<p class="muted small wm-hint">${esc(t('wm.tap'))}</p>` : ''}
      ${newCount ? `<p class="small wm-newline">✨ ${esc(t(newCount === 1 ? 'wm.newOne' : 'wm.newCount', { n: newCount }))}</p>` : ''}
      ${d.countries.length ? `<h3 class="wm-sec">${esc(t('wm.ranking'))}</h3><ol class="wm-list">${list.map((c, i) => `<li><button type="button" data-wm="${c.code}"${wm.sel === c.code ? ' aria-current="true"' : ''}><span class="wm-rank">${i + 1}</span><span class="wm-flag">${flag(c.code)}</span><span class="wm-name">${esc(countryName(c.code))}${c.isNew ? ` <span class="wm-badge">${esc(t('wm.new'))}</span>` : ''}</span><span class="wm-bar"><i style="width:${Math.max(3, Math.round((c.plays / max) * 100))}%"></i></span><small>${esc(fmt(c.plays))}</small></button></li>`).join('')}</ol>
        ${d.countries.length > 10 ? `<button type="button" class="btn btn-ghost btn-xs wm-all" data-wm-all>${esc(t(wm.all ? 'wm.fewer' : 'wm.all', { n: d.countries.length }))}</button>` : ''}` : ''}
      ${d.tips.length ? `<div class="wm-tips"><h3 class="wm-sec">${esc(t('wm.tipTitle'))}</h3>${d.tips.map((tp) => `<div class="wm-tip"><span class="wm-flag">${flag(tp.code)}</span><div><b>${esc(countryName(tp.code))}</b><p>${tp.artists.map((a) => `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)}</a>`).join(' · ')}</p></div></div>`).join('')}</div>` : ''}
      ${d.pendingShare > 0.05 ? `<p class="muted small">⏳ ${esc(t('wm.pending'))}</p>` : ''}`;
  }
  function openWorldMap() {
    const dlg = $('#wm-dialog');
    if (!dlg) return;
    wm.sel = null; wm.region = 'world'; wm.all = false;
    if (!wm.data) loadWorldMap();
    renderWorldFull();
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    $('[data-wm-close]', dlg)?.focus({ preventScroll: true });
  }
  $('#wm-card')?.addEventListener('click', (e) => { if (e.target.closest('[data-wm-open]')) openWorldMap(); });
  $('#wm-dialog')?.addEventListener('click', (e) => {
    const dlg = $('#wm-dialog');
    if (e.target === dlg || e.target.closest('[data-wm-close]')) { dlg.close(); return; }
    const r = e.target.closest('[data-wm-region]');
    if (r) { wm.region = r.dataset.wmRegion; renderWorldFull(); return; }
    if (e.target.closest('[data-wm-all]')) { wm.all = !wm.all; renderWorldFull(); return; }
    const c = e.target.closest('[data-wm]');
    if (c) {
      const fromList = Boolean(c.closest('.wm-list'));
      wm.sel = wm.sel === c.dataset.wm ? null : c.dataset.wm; renderWorldFull();
      // aus der Liste gewählt → Details (über der Liste) in den Blick holen
      if (fromList && wm.sel) $('#wm-body .wm-detail')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });

  // ------------------------------------------------------------ Musik-Adventskalender (1.–24. Dezember)
  // Öffnet sich im Dezember beim Start vor der Übersicht, solange das heutige Türchen zu ist („Später“ blendet es
  // für heute aus). Danach bleibt unter dem Rückblick ein kleiner Knopf, bis alle verfügbaren Türchen offen sind.
  const adv = { state: null, result: null, busy: false, opening: 0 };
  const ADV_ORDER = [7, 18, 2, 23, 11, 5, 14, 20, 1, 9, 16, 24, 3, 12, 22, 6, 19, 10, 15, 4, 21, 13, 8, 17];
  const ADV_ICON = { minutes: '⏱️', topArtist: '🎤', firstSong: '🌅', topHour: '🕰️', bestDay: '📅', artists: '👥', lastDec: '🎄', topCountry: '🗺️', nightOwl: '🦉', topSongYear: '🏆', weekday: '📆', repeat: '🔁', albums: '💿', earlyBird: '🐦', discovery: '🧭', bestMonth: '📈', december: '❄️', fallback: '✨' };
  // Glöckchen: echte Aufnahme von Schlittenglocken (CC0, Wikimedia Commons). Im Hintergrund klingen leise, zufällige
  // Ausschnitte, beim Öffnen eines Geschenks das volle Geläut. Startet erst nach einer Berührung (Autoplay-Regeln),
  // lässt sich im Kalender stumm schalten (gemerkt) und pausiert, solange eine Hörprobe läuft.
  const advSound = {
    ctx: null, out: null, buf: {}, timer: 0, want: false, touched: false, on: store.get('advent-sound') !== 'off',
    init() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const out = ctx.createGain(); out.gain.value = 1;
      const delay = ctx.createDelay(1); delay.delayTime.value = 0.23;
      const fb = ctx.createGain(); fb.gain.value = 0.25;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
      const wet = ctx.createGain(); wet.gain.value = 0.18;
      out.connect(ctx.destination); out.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(wet); wet.connect(ctx.destination);
      Object.assign(this, { ctx, out });
      this.wait = {};
      for (const k of ['bells', 'open']) {
        this.wait[k] = fetch(`/assets/sounds/adv-${k}.mp3?v=1`).then((r) => r.arrayBuffer())
          .then((ab) => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no)))
          .then((b) => { this.buf[k] = b; }).catch(() => {});
      }
      return ctx;
    },
    play(name, { vol = 1, offset = 0, dur = 0, fade = 0.04, rate = 1, at = 0 } = {}) {
      const { ctx, out } = this; const b = this.buf[name];
      if (!ctx || !b) return;
      const t0 = Math.max(ctx.currentTime + 0.02, at);
      const len = Math.min(dur || b.duration - offset, b.duration - offset) / rate;
      const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + fade);
      g.gain.setValueAtTime(vol, Math.max(t0 + fade, t0 + len - fade * 2)); g.gain.linearRampToValueAtTime(0, t0 + len);
      src.connect(g); g.connect(out); src.start(t0, offset, len * rate); src.stop(t0 + len + 0.05);
    },
    busy() { return document.hidden || (recPlayer.el && !recPlayer.el.paused && String(recPlayer.key || '').startsWith('track:')); },
    ready() {
      if (!this.on || !this.want) return null;
      if (!this.ctx && !navigator.userActivation?.hasBeenActive && !this.touched) return null;
      const ctx = this.init();
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
      return ctx?.state === 'running' ? ctx : null;
    },
    start() {
      this.want = true;
      if (!this.on || this.timer) return;
      const tick = () => {
        const ctx = this.ready(); const b = this.buf.bells;
        if (ctx && b && !this.busy()) {
          // leiser, zufälliger Ausschnitt – klingt wie ein Schlitten in der Ferne
          const dur = 1.6 + Math.random() * 1.8;
          this.play('bells', { vol: 0.16 + Math.random() * 0.1, offset: Math.random() * (b.duration - dur), dur, fade: 0.45, rate: 0.93 + Math.random() * 0.1 });
        }
        this.timer = setTimeout(tick, 2600 + Math.random() * 3800);
      };
      this.timer = setTimeout(tick, 400);
    },
    stop() { this.want = false; clearTimeout(this.timer); this.timer = 0; this.ctx?.suspend?.().catch(() => {}); },
    chime() {
      if (!this.ready()) return;
      const go = () => this.play('open', { vol: 0.85, fade: 0.01 });
      if (this.buf.open) { go(); return; }
      const t0 = Date.now(); // Datei lädt noch (erste Berührung) → kurz warten, sonst auslassen
      this.wait?.open?.then(() => { if (Date.now() - t0 < 1500) go(); });
    },
    toggle() {
      this.on = !this.on;
      store.set('advent-sound', this.on ? 'on' : 'off');
      if (this.on) { this.touched = true; this.timer = 0; this.start(); this.ready(); } else { const w = this.want; this.stop(); this.want = w; }
    },
  };
  function advSnow() {
    const dlg = $('#advent-dialog');
    if (!dlg || dlg.querySelector('.adv-snow') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const flakes = Array.from({ length: 26 }, () => {
      const z = (1.5 + Math.random() * 3).toFixed(1);
      return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--z:${z}px;--o:${(0.35 + Math.random() * 0.5).toFixed(2)};--s:${(9 + Math.random() * 10).toFixed(1)}s;--d:-${(Math.random() * 18).toFixed(1)}s;--dx:${(Math.random() * 60 - 30).toFixed(0)}px"></i>`;
    }).join('');
    dlg.insertAdjacentHTML('afterbegin', `<div class="adv-snow" aria-hidden="true"><div class="adv-snow-in">${flakes}</div></div>`);
  }
  const advToday = () => (adv.state?.active && adv.state.date <= 24 ? adv.state.doors[adv.state.today - 1] : null);
  const advPending = () => (adv.state?.active ? adv.state.doors.filter((d) => d.available && !d.open).length : 0);
  async function loadAdvent() {
    if (!state.spotify) return;
    try { adv.state = await api('/api/advent'); renderAdventEntry(); maybeShowAdvent(); } catch { /* nur ein Extra */ }
  }
  function renderAdventEntry() {
    const el = $('#advent-entry');
    if (!el) return;
    const n = advPending();
    if (!n) { el.hidden = true; return; }
    // direkt unter das gerade sichtbare Rückblick-Element (Dezember: großer Hinweis oben, sonst Kachel)
    const promo = $('#wrapped-promo'); const entry = $('#wr-entry');
    const ref = promo && !promo.hidden ? promo : entry && !entry.hidden ? entry : null;
    if (ref && ref.nextElementSibling !== el) ref.after(el);
    const today = advToday();
    const label = today && !today.open ? t('adv.openToday', { n: today.day }) : t(n === 1 ? 'adv.waitingOne' : 'adv.waiting', { n });
    el.innerHTML = `<button type="button" class="advent-btn" data-advent-open><span class="advent-btn-ico" aria-hidden="true">🎁</span><span>${esc(label)}</span><span class="advent-btn-go" aria-hidden="true">›</span></button>`;
    el.hidden = false;
  }
  function maybeShowAdvent(tries = 0) {
    const today = advToday();
    if (!today || today.open || store.get('advent-later') === todayKey()) return;
    if (state.panel !== 'overview') return;
    if ($$('dialog[open]').length || $('#story[open]')) { if (tries < 20) setTimeout(() => maybeShowAdvent(tries + 1), 3000); return; }
    openAdvent();
  }
  const todayKey = () => new Date().toLocaleDateString('en-CA');
  function openAdvent() {
    const dlg = $('#advent-dialog');
    if (!dlg || !adv.state?.active) return;
    adv.result = null;
    advSnow();
    renderAdvent();
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    advSound.start();
  }
  function advTrack(tr, extra = '') {
    return `<div class="adv-track">${imgOrPlaceholder(tr.image, tr.name)}<p><b>${esc(tr.name)}</b><small>${esc(tr.artists)}</small>${extra}</p>
      <button type="button" class="otd-play" data-adv-play="${esc(tr.id)}" aria-label="${esc(t('adv.play'))}" title="${esc(t('adv.play'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button></div>`;
  }
  function advContent(r) {
    const d = r.data || {};
    const date = (s) => (s ? longDate.format(parseDay(s.slice(0, 10))) : '');
    if (r.kind === 'song') {
      return `<p class="adv-kicker">💭 ${esc(t('adv.songKicker'))}</p>${advTrack(d.track)}<p class="adv-text">${esc(t('adv.song', { plays: fmt(d.plays), date: date(d.last) }))}</p>`;
    }
    if (r.kind === 'xmas') {
      return `<p class="adv-big" aria-hidden="true">🎄</p><p class="adv-text">${esc(d?.hours ? t('adv.xmas', { hours: fmt(d.hours) }) : t('adv.xmasPlain'))}</p>
        <p class="adv-actions"><button type="button" class="btn btn-primary" data-adv-wrapped>${esc(t('adv.wrapped'))}</button></p>`;
    }
    const k = r.key;
    const v = { ...d, year: adv.state.year };
    if (k === 'minutes' || k === 'topArtist' || k === 'bestMonth') { v.hours = fmt(d.hours); v.films = fmt(d.films); v.plays = fmt(d.plays); }
    if (k === 'firstSong') { v.date = date(d.at); v.time = d.at ? new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(new Date(d.at)) : ''; }
    if (k === 'topHour') v.hour = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric' }).format(new Date(2026, 0, 1, d.h));
    if (k === 'bestDay' || k === 'repeat') v.date = date(d.day);
    if (k === 'bestDay') v.minutes = fmt(d.minutes);
    if (k === 'artists' || k === 'albums' || k === 'discovery') v.n = fmt(d.n);
    if (k === 'lastDec') { v.year = d.year; v.plays = fmt(d.plays); }
    if (k === 'topSongYear') v.plays = fmt(d.plays);
    if (k === 'topCountry') { v.country = `${flag(d.code)} ${countryName(d.code)}`; v.n = fmt(d.n); }
    if (k === 'weekday') v.day = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' }).format(new Date(2024, 0, d.d)); // 1.1.2024 = Montag
    if (k === 'bestMonth') v.month = new Intl.DateTimeFormat(LOCALE, { month: 'long' }).format(new Date(2026, d.m - 1, 1));
    if (k === 'december') { v.now = fmt(d.now); v.before = fmt(d.before); }
    return `<p class="adv-big" aria-hidden="true">${ADV_ICON[k] || '✨'}</p>${d.track ? advTrack(d.track) : ''}<p class="adv-text">${esc(t(`adv.f.${k}`, v))}</p>
      ${k === 'topCountry' ? `<p class="adv-actions"><button type="button" class="btn btn-ghost btn-xs" data-adv-worldmap>🗺️ ${esc(t('wm.title'))}</button></p>` : ''}`;
  }
  function renderAdvent() {
    const el = $('#advent-body');
    const s = adv.state;
    if (!el || !s) return;
    const today = advToday();
    const r = adv.result;
    const head = `<header class="adv-head"><p class="adv-kick">${esc(t('adv.kicker', { year: s.year }))}</p><h2 id="advent-title">${esc(t('adv.title'))}</h2>
        ${r ? '' : `<p class="adv-sub">${esc(t('adv.sub'))}</p>`}</header>${CLOSE_BTN('adv-x')}
      <button type="button" class="adv-snd" data-adv-sound aria-pressed="${advSound.on}" aria-label="${esc(t(advSound.on ? 'adv.soundOff' : 'adv.soundOn'))}" title="${esc(t(advSound.on ? 'adv.soundOff' : 'adv.soundOn'))}">${advSound.on ? '🔔' : '🔕'}</button>`;
    if (r) {
      const nextDay = s.date < 24 ? s.date + 1 : null;
      el.innerHTML = `${head}<div class="adv-reveal">
          <p class="adv-door-no">${esc(t('adv.door', { n: r.day }))}</p>
          <div class="adv-card">${advContent(r)}</div>
          <p class="adv-reward">${r.first ? `🎁 ${esc(t('adv.reward'))} ${rewardChips(r.reward)}` : `<span class="muted small">${esc(t('adv.again'))}</span>`}</p>
          ${nextDay && r.day === s.date && !advPending() ? `<p class="muted small adv-next">${esc(t('adv.tomorrow', { n: nextDay }))}</p>` : ''}
          <div class="adv-foot"><button type="button" class="btn btn-ghost" data-adv-back>${esc(t('adv.back'))}</button>
            ${advPending() ? `<button type="button" class="btn btn-primary" data-adv-next>${esc(t('adv.nextDoor'))}</button>` : `<button type="button" class="btn btn-primary" data-close-dialog>${esc(t('news.ok'))}</button>`}</div>
        </div>`;
      return;
    }
    const doors = ADV_ORDER.map((n) => s.doors[n - 1]).map((d) => {
      const cls = ['adv-door', d.open ? 'open' : d.available ? 'ready' : 'locked', today?.day === d.day ? 'today' : '', d.day === 24 ? 'xmas' : d.day % 6 === 0 ? 'wide' : '', `p${d.day % 6}`, `s${(d.day * 7) % 4}`].filter(Boolean).join(' ');
      const lbl = d.open ? `${t('adv.door', { n: d.day })} – ${t('adv.opened')}` : d.available ? t('adv.door', { n: d.day }) : t('adv.locked', { n: d.day });
      return `<button type="button" class="${cls}" data-adv-door="${d.day}" aria-label="${esc(lbl)}" title="${esc(lbl)}"${d.available ? '' : ' aria-disabled="true"'}>
          <span class="adv-in" aria-hidden="true">★</span><span class="adv-gift" aria-hidden="true"><span class="adv-box"><span class="adv-tag">${d.day}</span></span><span class="adv-lid"><span class="adv-bow"><i></i></span></span></span></button>`;
    }).join('');
    el.innerHTML = `${head}<div class="adv-grid">${doors}</div>
      <div class="adv-foot">${today && !today.open ? `<button type="button" class="btn btn-ghost" data-adv-later>${esc(t('adv.later'))}</button>
        <button type="button" class="btn btn-primary" data-adv-door="${today.day}">${esc(t('adv.openToday', { n: today.day }))}</button>`
        : `<button type="button" class="btn btn-primary" data-close-dialog>${esc(t('news.ok'))}</button>`}</div>`;
  }
  async function openAdventDoor(day) {
    const d = adv.state?.doors?.[day - 1];
    if (!d || adv.busy) return;
    if (!d.available) { toast(t('adv.locked', { n: day })); return; }
    adv.busy = true;
    const btn = $(`#advent-body .adv-grid [data-adv-door="${day}"]`);
    const anim = btn && !d.open && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (btn && !d.open) {
      btn.classList.add('opening');
      if (anim) btn.insertAdjacentHTML('beforeend', `<span class="adv-burst" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30 + Math.round(Math.random() * 14)}deg;--c:${['#f2c46d', '#fff6e0', '#e0414d', '#3fae6a'][i % 4]}"></i>`).join('')}</span>`);
      advSound.chime();
      try { navigator.vibrate?.([18, 40, 18]); } catch { /* egal */ }
    }
    try {
      const [res] = await Promise.all([api(`/api/advent/${day}/open`, { method: 'POST' }), new Promise((r) => setTimeout(r, anim ? 1050 : 0))]);
      d.open = true;
      adv.result = res;
      renderAdvent();
      $('#advent-dialog').scrollTop = 0;
      renderAdventEntry();
      if (res.first) loadRecords();
    } catch (err) {
      btn?.classList.remove('opening');
      btn?.querySelector('.adv-burst')?.remove();
      toast(errMsg(err), true);
    } finally { adv.busy = false; }
  }
  $('#advent-entry')?.addEventListener('click', (e) => { if (e.target.closest('[data-advent-open]')) openAdvent(); });
  $('#advent-dialog')?.addEventListener('click', (e) => {
    const dlg = $('#advent-dialog');
    if (e.target === dlg || e.target.closest('[data-close-dialog]')) { dlg.close(); return; }
    if (e.target.closest('[data-adv-sound]')) {
      advSound.toggle();
      const b = e.target.closest('[data-adv-sound]'); const lbl = t(advSound.on ? 'adv.soundOff' : 'adv.soundOn');
      b.textContent = advSound.on ? '🔔' : '🔕'; b.setAttribute('aria-pressed', String(advSound.on)); b.setAttribute('aria-label', lbl); b.title = lbl;
      return;
    }
    if (e.target.closest('[data-adv-later]')) { store.set('advent-later', todayKey()); dlg.close(); return; }
    if (e.target.closest('[data-adv-back]')) { adv.result = null; renderAdvent(); return; }
    if (e.target.closest('[data-adv-next]')) {
      const next = advToday() && !advToday().open ? advToday() : adv.state.doors.find((x) => x.available && !x.open);
      if (next) { adv.result = null; renderAdvent(); openAdventDoor(next.day); }
      return;
    }
    if (e.target.closest('[data-adv-wrapped]')) { dlg.close(); playWrappedStory(); return; }
    if (e.target.closest('[data-adv-worldmap]')) { dlg.close(); setTimeout(openWorldMap, 50); return; }
    const pl = e.target.closest('[data-adv-play]');
    if (pl) { playTrackPreview(pl.dataset.advPlay, pl); return; }
    const door = e.target.closest('[data-adv-door]');
    if (door) openAdventDoor(Number(door.dataset.advDoor));
  });
  $('#advent-dialog')?.addEventListener('pointerdown', () => { advSound.touched = true; if (advSound.want) advSound.ready(); });
  $('#advent-dialog')?.addEventListener('close', () => { advSound.stop(); try { if (String(recPlayer.key || '').startsWith('track:')) stopRecordSong(true); } catch { /* nichts */ } });

  // Hörprobe eines Songs (läuft über den Platten-Player → stoppt beim Verlassen automatisch)
  function playTrackPreview(id, btn, hint = null) {
    const key = `track:${id}`;
    if (recPlayer.key === key && recPlayer.el && !recPlayer.el.paused) { stopRecordSong(); $$('.otd-play.on').forEach((b) => b.classList.remove('on')); return; }
    stopRecordSong(true);
    $$('.otd-play.on').forEach((b) => b.classList.remove('on'));
    const a = new Audio(`/api/preview/${encodeURIComponent(id)}${hint ? `?${new URLSearchParams(hint)}` : ''}`);
    a.muted = recPlayer.muted;
    recPlayer.el = a; recPlayer.key = key;
    btn?.classList.add('on', 'loading');
    a.addEventListener('playing', () => btn?.classList.remove('loading'));
    a.addEventListener('ended', () => btn?.classList.remove('on'));
    a.addEventListener('error', () => { btn?.classList.remove('on', 'loading'); toast(t('recplay.none'), true); });
    a.play().catch(() => btn?.classList.remove('on', 'loading'));
  }

  // Story direkt von der Startseite starten (Rückblick des aktuellen Jahres laden, dann abspielen)
  async function playWrappedStory() {
    const year = defaultWrappedYear();
    if (!wr.data || wr.data.year !== year) { wr.data = null; await loadWrapped(year); }
    if (!wr.data || wr.data.empty) { showPanel('wrapped'); return; }
    openStory();
  }

  // ================================================================ Freunde & Vergleich
  const fr = { data: null, compareId: null, compareRange: '90d', compare: null };
  const avatarOf = (url, name) => (url
    ? `<img class="avatar-sm" src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
    : `<div class="placeholder avatar-ph" aria-hidden="true">${initials(name)}</div>`);

  async function loadFriends() {
    if (!fr.data) $('#friend-list').innerHTML = skRows(3);
    try {
      fr.data = await api('/api/friends');
      renderFriends();
      if (fr.compareId && fr.data.friends.some((f) => f.id === fr.compareId)) { if (!fr.compare) loadCompare(fr.compareId); }
      else { fr.compareId = null; fr.compare = null; $('#compare').innerHTML = ''; }
    } catch (err) {
      $('#friend-list').innerHTML = `<li class="empty">${esc(errMsg(err))}</li>`;
    }
  }

  function renderFriends() {
    const d = fr.data;
    const req = (f, incoming) => `
      <li class="friend-row pending">
        ${avatarOf(f.avatar_url, f.username)}
        <div class="t-main"><div class="t-title">${esc(f.username)}</div><div class="t-sub">${esc(t(incoming ? 'friends.wantsToBe' : 'friends.waiting'))}</div></div>
        <div class="friend-actions">
          ${incoming ? `<button type="button" class="btn btn-primary btn-xs" data-friend-act="accept" data-id="${f.id}">${esc(t('friends.accept'))}</button>` : ''}
          <button type="button" class="btn btn-ghost btn-xs" data-friend-act="${incoming ? 'decline' : 'cancel'}" data-id="${f.id}">${esc(t(incoming ? 'friends.decline' : 'friends.cancel'))}</button>
        </div>
      </li>`;
    $('#friend-requests').innerHTML = d.incoming.length || d.outgoing.length
      ? `<h3 class="ms-h">${esc(t('friends.requests'))}</h3><ul class="friend-list">${d.incoming.map((f) => req(f, true)).join('')}${d.outgoing.map((f) => req(f, false)).join('')}</ul>`
      : '';
    $('#friend-list').innerHTML = d.friends.length
      ? `${d.friends.map((f) => `
        <li class="friend-row${fr.compareId === f.id ? ' active' : ''}">
          ${avatarOf(f.avatar_url, f.username)}
          <div class="t-main"><div class="t-title">${esc(f.username)}</div>
            <div class="t-sub">${f.connected ? esc(t('friends.since', { d: dateFmtYear.format(new Date(f.accepted_at || f.created_at)) })) : esc(t('friends.noSpotify'))}</div></div>
          <div class="friend-actions">
            <button type="button" class="btn btn-primary btn-xs" data-compare="${f.id}" ${f.connected ? '' : 'disabled'}>${esc(t('friends.compare'))}</button>
            <button type="button" class="btn btn-ghost btn-xs icon" data-friend-act="remove" data-id="${f.id}" aria-label="${esc(t('friends.remove'))}" title="${esc(t('friends.remove'))}">✕</button>
          </div>
        </li>`).join('')}`
      : `<li class="empty">${esc(t('friends.empty'))}</li>`;
    $('#panel-tabs [data-panel="friends"]').dataset.badge = d.incoming.length || '';
    paintBottomNav();
  }

  async function addFriend(e) {
    e.preventDefault();
    const input = $('#friend-input');
    const username = input.value.trim();
    if (!username) return;
    try {
      const r = await postJSON('/api/friends', { username });
      toast(t(r.status === 'accepted' ? 'friends.nowFriends' : 'friends.sent', { n: r.username }));
      input.value = '';
      await loadFriends();
    } catch (err) {
      toast(errMsg(err), true);
    }
  }

  async function friendAction(act, id) {
    const f = [...(fr.data?.friends || []), ...(fr.data?.incoming || []), ...(fr.data?.outgoing || [])].find((x) => x.id === id);
    try {
      if (act === 'accept') {
        await api(`/api/friends/${id}/accept`, { method: 'POST' });
        toast(t('friends.nowFriends', { n: f?.username || '' }));
      } else {
        if (act === 'remove' && !confirm(t('friends.confirmRemove', { n: f?.username || '' }))) return;
        await api(`/api/friends/${id}`, { method: 'DELETE' });
        if (fr.compareId === id) { fr.compareId = null; fr.compare = null; }
      }
      await loadFriends();
    } catch (err) {
      toast(errMsg(err), true);
    }
  }

  async function loadCompare(id) {
    fr.compareId = id;
    const box = $('#compare');
    box.innerHTML = skCard(`<div class="cmp-people">${skBlock(64, 'sk-circle-64')}${skBlock(120, 'sk-circle-120')}${skBlock(64, 'sk-circle-64')}</div>`)
      + skCard(`<ul class="rank-bars">${skRows(4)}</ul>`);
    $$('#friend-list .friend-row').forEach((r) => r.classList.toggle('active', Boolean($(`[data-compare="${id}"]`, r))));
    try {
      fr.compare = await api(`/api/friends/${id}/compare?range=${fr.compareRange}`);
      renderCompare();
    } catch (err) {
      fr.compare = null;
      box.innerHTML = `<section class="card"><p class="empty">${esc(errMsg(err))}</p></section>`;
    }
  }

  function matchLabel(p) {
    return t(p >= 80 ? 'cmp.l80' : p >= 60 ? 'cmp.l60' : p >= 40 ? 'cmp.l40' : p >= 20 ? 'cmp.l20' : 'cmp.l0');
  }

  function renderCompare() {
    const c = fr.compare;
    const box = $('#compare');
    const meName = state.account.username;
    const meAv = myAvatar();
    const duel = (label, a, b) => {
      const max = Math.max(1, a, b);
      return `<li class="duel"><span class="duel-v me">${fmt(a)}</span>
        <span class="duel-bar me"><span data-w="${(a / max) * 100}"></span></span>
        <span class="duel-label">${esc(label)}</span>
        <span class="duel-bar them"><span data-w="${(b / max) * 100}"></span></span>
        <span class="duel-v them">${fmt(b)}</span></li>`;
    };
    const shared = c.sharedArtists.length
      ? `<ul class="shared-list">${c.sharedArtists.map((a) => {
          const tot = a.me.minutes + a.friend.minutes || 1;
          return `<li data-detail-artist="${esc(a.name)}"><div class="cover round">${imgOrPlaceholder(a.image, a.name)}</div>
            <div class="t-main"><div class="t-title">${esc(a.name)}</div>
              <div class="split-bar"><span class="me" style="width:${(a.me.minutes / tot) * 100}%"></span><span class="them"></span></div>
              <div class="t-sub">${esc(t('cmp.youMin', { n: fmt(a.me.minutes) }))} · ${esc(t('cmp.themMin', { name: c.friend.username, n: fmt(a.friend.minutes) }))}</div></div></li>`;
        }).join('')}</ul>`
      : `<p class="empty">${esc(t('cmp.noShared'))}</p>`;
    const sharedTracks = c.sharedTracks.length
      ? `<ul class="shared-list">${c.sharedTracks.map((x) => `<li data-detail-track="${esc(x.id)}"><div class="cover">${imgOrPlaceholder(x.image, x.name)}</div>
          <div class="t-main"><div class="t-title">${esc(x.name)}</div><div class="t-sub">${esc(x.artists)}</div>
          <div class="t-sub">${esc(t('cmp.youPlays', { n: fmt(x.me.plays) }))} · ${esc(t('cmp.themPlays', { name: c.friend.username, n: fmt(x.friend.plays) }))}</div></div></li>`).join('')}</ul>`
      : `<p class="empty">${esc(t('cmp.noSharedSongs'))}</p>`;
    const gmax = Math.max(0.01, ...c.genres.flatMap((g) => [g.me, g.them]));
    box.innerHTML = `
      <section class="card compare-head">
        <div class="cmp-people">
          <div class="cmp-person">${avatarOf(meAv, meName)}<b>${esc(t('cmp.you'))}</b></div>
          <div class="match-ring" style="--p:${c.match}">
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="mr-bg" cx="60" cy="60" r="52" /><circle class="mr-fg" cx="60" cy="60" r="52" pathLength="100" /></svg>
            <div class="mr-text"><b data-match="${c.match}">0</b><span>${esc(t('cmp.match'))}</span></div>
          </div>
          <div class="cmp-person">${avatarOf(c.friend.avatar_url, c.friend.username)}<b>${esc(c.friend.username)}</b></div>
        </div>
        <p class="cmp-label">${esc(matchLabel(c.match))}</p>
        <p class="muted small cmp-shared-count">${esc(t('cmp.sharedCount', { n: c.sharedArtistCount }))}</p>
        <div class="chips">${PERIODS.map((r) => `<button type="button" class="chip-btn" data-cmp-range="${r}" aria-pressed="${r === fr.compareRange}">${esc(periodName(r))}</button>`).join('')}</div>
      </section>
      <section class="card">
        <header class="card-head"><h2>${esc(t('cmp.duel'))}</h2><div class="duel-legend"><span class="me">${esc(t('cmp.you'))}</span><span class="them">${esc(c.friend.username)}</span></div></header>
        <ul class="duel-list">
          ${duel(t('kpi.minutes'), c.me.minutes, c.them.minutes)}
          ${duel(t('kpi.plays'), c.me.plays, c.them.plays)}
          ${duel(t('kpi.artists'), c.me.artists, c.them.artists)}
          ${duel(t('kpi.songs'), c.me.tracks, c.them.tracks)}
        </ul>
      </section>
      <div class="grid-2">
        <section class="card"><header class="card-head"><div><h2>${esc(t('cmp.sharedArtists'))}</h2><p class="muted small">${esc(t('cmp.sharedSub'))}</p></div></header>${shared}</section>
        <section class="card"><header class="card-head"><div><h2>${esc(t('cmp.sharedSongs'))}</h2><p class="muted small">${esc(t('cmp.sharedSub'))}</p></div></header>${sharedTracks}</section>
      </div>
      ${c.genres.length ? `<section class="card"><header class="card-head"><h2>${esc(t('cmp.genres'))}</h2><div class="duel-legend"><span class="me">${esc(t('cmp.you'))}</span><span class="them">${esc(c.friend.username)}</span></div></header>
        <ul class="duel-list genres">${c.genres.map((g) => `<li class="duel"><span class="duel-v me">${Math.round(g.me * 100)} %</span>
          <span class="duel-bar me"><span data-w="${(g.me / gmax) * 100}"></span></span><span class="duel-label">${esc(genreName(g.genre))}</span>
          <span class="duel-bar them"><span data-w="${(g.them / gmax) * 100}"></span></span><span class="duel-v them">${Math.round(g.them * 100)} %</span></li>`).join('')}</ul></section>` : ''}
      ${top5Section(c)}
      <section class="card friend-coll" id="friend-coll">
        <header class="card-head"><div><h2>💿 ${esc(t('cmp.collTitle', { name: c.friend.username }))}</h2><p class="muted small">${esc(t('cmp.collSub'))}</p></div>
          <button type="button" class="btn btn-ghost btn-xs" data-friend-coll="${c.friend.id}">${esc(t('cmp.collShow'))}</button></header>
        <div id="friend-coll-body"></div>
      </section>`;
    growBars(box, '.duel-bar span');
    countUp($('[data-match]', box), c.match);
  }

  // Top 5 je Kategorie nebeneinander: Du | Freund, Gemeinsames hervorgehoben
  const TOP5_CATS = [
    { key: 'topArtists', title: 'cmp.t.artists', id: (x) => x.name.toLowerCase(), label: (x) => x.name, sub: (x) => `${fmt(x.minutes)} ${t('unit.min')}`, img: (x) => x.image, round: true, detail: (x) => `data-detail-artist="${esc(x.name)}"` },
    { key: 'topTracks', title: 'cmp.t.songs', id: (x) => x.id, label: (x) => x.name, sub: (x) => x.artists, img: (x) => x.image, detail: (x) => `data-detail-track="${esc(x.id)}"` },
    { key: 'topAlbums', title: 'cmp.t.albums', id: (x) => `${x.artist}|${x.name}`.toLowerCase(), label: (x) => x.name, sub: (x) => x.artist, img: (x) => x.image },
    { key: 'topGenres', title: 'cmp.t.genres', id: (x) => x.genre, label: (x) => genreName(x.genre), sub: (x) => `${Math.round(x.share * 100)} %`, dot: (x) => genreColor(x.genre) },
    { key: 'topHours', title: 'cmp.t.hours', id: (x) => String(x.hour), label: (x) => hourRange(x.hour), sub: (x) => `${fmt(x.minutes)} ${t('unit.min')}`, icon: '🕐' },
  ];

  function top5Section(c) {
    const col = (cat, list, other) => {
      const shared = new Set((other || []).map(cat.id));
      return `<ol class="t5-list">${(list || []).map((x, i) => `
        <li class="t5-row${shared.has(cat.id(x)) ? ' shared' : ''}" ${cat.detail ? cat.detail(x) : ''}>
          <span class="t5-num">${i + 1}</span>
          ${cat.img ? `<span class="cover${cat.round ? ' round' : ''}">${imgOrPlaceholder(cat.img(x), cat.label(x))}</span>`
            : cat.dot ? `<span class="t5-dot" style="background:${cat.dot(x)}"></span>` : `<span class="t5-ico">${cat.icon}</span>`}
          <span class="t5-text"><b>${esc(cat.label(x))}</b><small>${esc(cat.sub(x) || '')}</small></span>
          ${shared.has(cat.id(x)) ? '<span class="t5-shared" title="' + esc(t('cmp.both')) + '">🔗</span>' : ''}
        </li>`).join('') || '<li class="empty">–</li>'}</ol>`;
    };
    const tabs = TOP5_CATS.map((cat, i) => `<button type="button" class="chip-btn" data-t5="${i}" aria-pressed="${(fr.t5 || 0) === i}">${esc(t(cat.title))}</button>`).join('');
    const cat = TOP5_CATS[fr.t5 || 0];
    const both = (c.me[cat.key] || []).filter((x) => new Set((c.them[cat.key] || []).map(cat.id)).has(cat.id(x))).length;
    return `<section class="card top5-card" id="top5-card">
      <header class="card-head"><div><h2>${esc(t('cmp.top5'))}</h2><p class="muted small">${esc(t('cmp.top5Sub', { n: both }))}</p></div>
        <div class="chips">${tabs}</div></header>
      <div class="t5-grid">
        <div><h3 class="t5-h"><span class="dot-me"></span>${esc(t('cmp.you'))}</h3>${col(cat, c.me[cat.key], c.them[cat.key])}</div>
        <div><h3 class="t5-h"><span class="dot-them"></span>${esc(c.friend.username)}</h3>${col(cat, c.them[cat.key], c.me[cat.key])}</div>
      </div>
    </section>`;
  }

  // Sammlung eines Freundes (nur ansehen)
  async function showFriendCollection(id) {
    const body = $('#friend-coll-body');
    if (!body) return;
    body.innerHTML = skBlock(160);
    try {
      const r = await api(`/api/friends/${id}/collection`);
      fr.collection = r;
      const recs = r.collection.filter((x) => x.kind !== 'cd');
      const cdl = r.collection.filter((x) => x.kind === 'cd');
      body.innerHTML = `
        <p class="muted small rec-stats">${esc(t('rec.countBoth', { n: fmt(recs.length), m: fmt(cdl.length) }))}${recs.length ? ` · ${collectionStats(r.collection)}` : ''}</p>
        ${cabinetHTML(recs, { rows: Math.max(1, Math.ceil(recs.length / 12)), readonly: true })}
        <p class="rack-label">💿 ${esc(t('cmp.cdRackOf', { name: r.friend.username }))}</p>
        ${cdRackHTML(cdl, { rows: Math.max(1, Math.ceil(cdl.length / 18)), readonly: true })}`;
      const btn = $(`[data-friend-coll="${id}"]`);
      if (btn) btn.hidden = true;
    } catch (err) {
      body.innerHTML = `<p class="empty">${esc(errMsg(err))}</p>`;
    }
  }

  function bindFriends() {
    document.addEventListener('click', (e) => {
      const fc = e.target.closest('[data-friend-coll]');
      if (fc) { showFriendCollection(Number(fc.dataset.friendColl)); return; }
      const t5 = e.target.closest('[data-t5]');
      if (t5 && fr.compare) {
        fr.t5 = Number(t5.dataset.t5);
        const card = $('#top5-card');
        if (card) card.outerHTML = top5Section(fr.compare);
        return;
      }
      const fi = e.target.closest('[data-friend-record]');
      if (fi) {
        const it = fr.collection?.collection.find((x) => x.id === fi.dataset.friendRecord);
        if (it) openRecord(it, { owned: true, friendName: fr.collection.friend.username });
      }
    });
    $('#friend-form').addEventListener('submit', addFriend);
  }

  // ================================================================ Admin: Backup & Rechtliches
  function renderFreeShop() {
    const sw = $('#free-shop-switch');
    if (sw) sw.setAttribute('aria-checked', String(Boolean(rec.data?.free)));
  }

  async function toggleFreeShop() {
    const on = !rec.data?.free;
    try {
      await postJSON('/api/admin/free-shop', { on });
      if (rec.data) rec.data.free = on;
      renderFreeShop();
      toast(t(on ? 'rec.freeOn' : 'rec.freeOff'));
      loadRecords();
    } catch (err) {
      toast(errMsg(err), true);
    }
  }

  async function loadBackupInfo() {
    renderFreeShop();
    try {
      const [b, legal] = await Promise.all([api('/api/admin/backup/info'), fetch('/api/legal').then((r) => r.json())]);
      const el = $('#backup-status');
      const old = !b.last || Date.now() - new Date(b.last) > 7 * 864e5;
      el.className = `backup-status${old ? ' warn' : ' ok'}`;
      el.innerHTML = `<span class="status-dot ${old ? 'bad' : 'ok'}"></span>${esc(b.last ? t('backup.last', { d: dateTimeFmt.format(new Date(b.last)), r: relTime(b.last) }) : t('backup.never'))}${old ? ` · ${esc(t('backup.recommend'))}` : ''}`;
      const sys = $('#admin-system');
      if (sys && !$('[data-legal-row]', sys)) {
        sys.insertAdjacentHTML('beforeend', `<dt data-legal-row>${esc(t('legal.operator'))}</dt><dd>${legal.configured
          ? `<span class="status-dot ok"></span>${esc(t('legal.ok'))}` : `<span class="status-dot bad"></span>${esc(t('legal.missing'))}`}</dd>`);
      }
    } catch { /* egal */ }
  }

  async function restoreFromFile(file) {
    if (!file) return;
    if (!confirm(t('backup.confirm', { f: file.name }))) return;
    const log = $('#restore-log');
    log.innerHTML = `<li><span>${esc(file.name)}</span><span class="muted">${esc(t('import.running'))}</span></li>`;
    try {
      const r = await api('/api/admin/restore', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
      const rows = Object.entries(r.tables);
      const added = rows.reduce((a, [, v]) => a + v.inserted, 0);
      log.innerHTML = `<li><span>${esc(file.name)}${r.created_at ? ` · ${esc(dateTimeFmt.format(new Date(r.created_at)))}` : ''}</span><span class="ok">${esc(t('backup.restored', { n: fmt(added) }))}</span></li>`
        + rows.map(([k, v]) => `<li><span class="muted">${esc(k)}</span><span>${esc(t('backup.tableRow', { n: fmt(v.inserted), m: fmt(v.rows) }))}</span></li>`).join('');
      toast(t('backup.restored', { n: fmt(added) }));
      loadAdmin();
    } catch (err) {
      log.innerHTML = `<li><span>${esc(file.name)}</span><span class="err">${esc(errMsg(err))}</span></li>`;
    }
  }

  function bindBackup() {
    $('#restore-file').addEventListener('change', (e) => { restoreFromFile(e.target.files[0]); e.target.value = ''; });
    $('#backup-download').addEventListener('click', () => setTimeout(loadBackupInfo, 4000));
  }

  // ================================================================ Plattensammlung & Musiknoten
  const TIERS = ['bronze', 'silver', 'gold', 'platinum'];
  const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];
  const signed = (r) => r === 'legendary' || r === 'mythic'; // mit Autogramm
  const rec = { data: null, tab: 'collection', filter: 'all', busy: false, dropped: new Set() };
  const noteIcon = (tier, cls = '') => `<span class="note n-${tier} ${cls}" aria-hidden="true">♪</span>`;
  const rewardChips = (r) => TIERS.filter((tr) => r[tr]).map((tr) =>
    `<span class="note-chip" title="${esc(t(`note.${tr}`))}">${noteIcon(tr)}<b>${r[tr] > 0 ? '+' : ''}${fmt(r[tr])}</b></span>`).join('');
  const balanceHTML = (b, big = false) => `<div class="note-balance${big ? ' big' : ''}">${TIERS.map((tr) =>
    `<span class="nb" title="${esc(t(`note.${tr}`))}">${noteIcon(tr)}<b data-note="${tr}">${fmt(b[tr])}</b>${big ? `<small>${esc(t(`note.${tr}`))}</small>` : ''}</span>`).join('')}</div>`;
  const rarityBadge = (r) => `<span class="rarity-badge r-${r}">${esc(t(`rec.r.${r}`))}</span>`;
  const realAlbum = (id) => /^[0-9A-Za-z]{22}$/.test(id || '');

  async function loadRecords({ silent = true } = {}) {
    if (!state.spotify) return;
    try {
      rec.data = await api('/api/records');
      recSeen(); // „gesehen“-Liste anlegen, bevor neue Platten dazukommen
      // Läuft gerade eine Fall-Animation, erst danach neu zeichnen
      const wait = Math.max(0, (rec.animUntil || 0) - Date.now());
      setTimeout(() => {
        renderRecordsCard();
        if (state.panel === 'records') renderRecords();
        placeEggs();
      }, wait);
      if (rec.data.fresh?.length) showNoteToast(rec.data.fresh);
    } catch (err) {
      if (!silent) toast(errMsg(err), true);
    }
  }

  // Schallplatte: Hülle mit herausschauender Platte (Farbe je Seltenheit), besondere Platten schimmern
  function recordArt(r, { size = '' } = {}) {
    const special = r.rarity !== 'common';
    return `<span class="rec ${size} r-${r.rarity}" style="--hue:${r.hue ?? 0}">
      <span class="rec-disc">${r.rarity === 'epic' && r.image ? `<img class="rec-pic" src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ''}<span class="rec-sheen"></span>
        <span class="rec-label">${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ''}</span></span>
      <span class="rec-sleeve">${imgOrPlaceholder(r.image, r.album)}<span class="rec-wear"></span>${special ? '<span class="rec-shimmer"></span>' : ''}${signed(r.rarity) ? signHTML(r.artist) : ''}</span>
    </span>`;
  }

  // CD-Single: Jewel Case mit herausschauender CD
  function cdArt(r, { size = '' } = {}) {
    const special = r.rarity !== 'common';
    return `<span class="cd ${size} r-${r.rarity}" style="--hue:${r.hue ?? 0}">
      <span class="cd-disc"><span class="cd-ring"></span></span>
      <span class="cd-case">${imgOrPlaceholder(r.image, r.album)}<span class="cd-hinge"></span><span class="cd-gloss"></span>${special ? '<span class="rec-shimmer"></span>' : ''}${signed(r.rarity) ? signHTML(r.artist) : ''}</span>
    </span>`;
  }
  const itemArt = (r, opts) => (r.kind === 'cd' ? cdArt(r, opts) : recordArt(r, opts));
  const variantName = (r) => t(r.kind === 'cd' ? `rec.cv.${r.rarity}` : `rec.v.${r.rarity}`);
  const records = (d) => (d?.collection || []).filter((r) => r.kind !== 'cd');
  const cds = (d) => (d?.collection || []).filter((r) => r.kind === 'cd');

  function newItemHTML(r, i, art, readonly = false) {
    const isNew = !readonly && !recSeen().has(r.id);
    const drop = isNew && !rec.dropped.has(r.id);
    return `<button type="button" class="cab-item${r.kind === 'cd' ? ' cd-item' : ''}${isNew ? ' is-new' : ''}${drop ? ' drop' : ''}" ${readonly ? 'data-friend-record' : 'data-record'}="${esc(r.id)}" style="--i:${i}" title="${esc(`${r.album} · ${r.artist}`)}">
      ${art}${isNew ? `<span class="new-tag">${esc(t('rec.newTag'))}</span>` : ''}
      ${drop ? '<span class="sparkles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>' : ''}</button>`;
  }

  // CD-Regal: dunkles Metall, Glasböden, LED-Leiste
  function cdRackHTML(list, { rows = 2, mini = false, readonly = false } = {}) {
    return `<div class="cdrack${mini ? ' mini' : ''}${list.length ? '' : ' empty'}" style="--rows:${rows}">
      <div class="cdrack-top" aria-hidden="true"><span class="cdrack-led"></span></div>
      <div class="cdrack-body"><div class="cdrack-inner">${list.map((r, i) => newItemHTML(r, i, cdArt(r), readonly)).join('')}</div></div>
      <div class="cdrack-base" aria-hidden="true"></div>
    </div>`;
  }

  // Staub: leerer Schrank oder seit DUST_DAYS Tagen keine neue Platte
  const DUST_DAYS = 15;
  function dustState(all = records(rec.data)) {
    const list = all;
    if (!list.length) return { dusty: true, days: null };
    const last = Math.max(...list.map((r) => new Date(r.acquired_at).getTime()));
    const days = Math.floor((T.effectiveDate().getTime() - last) / 864e5);
    return { dusty: days >= DUST_DAYS, days };
  }

  const COBWEB = `<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round">
    <path stroke-width="1.1" d="M0 0 L120 64 M0 0 L96 96 M0 0 L64 120 M0 0 L118 26 M0 0 L26 118"/>
    <path stroke-width="0.8" d="M22 12 Q19 19 12 22 Q17 26 16 32 Q24 28 30 31 Q28 22 33 18 Q26 17 22 12Z"/>
    <path stroke-width="0.8" d="M44 23 Q37 36 23 44 Q30 52 29 63 Q44 55 57 60 Q53 45 62 35 Q50 33 44 23Z"/>
    <path stroke-width="0.7" d="M70 37 Q57 57 37 70 Q46 82 45 96 Q66 83 85 91 Q79 70 93 55 Q76 52 70 37Z"/>
    <path stroke-width="0.6" d="M96 51 Q78 79 51 96 Q62 110 61 120 M96 51 Q105 72 118 73"/></g></svg>`;

  function dustLayer({ empty, leaving = false }) {
    const motes = Array.from({ length: empty ? 16 : 22 }, (_, k) =>
      `<i style="--x:${(k * 37) % 100}%;--y:${(k * 53) % 90}%;--d:${(k % 7) * 0.9}s;--t:${7 + (k % 5) * 2}s;--s:${1.5 + (k % 3)}px"></i>`).join('');
    return `<div class="cab-dust${empty ? ' is-empty' : ''}${leaving ? ' leaving' : ''}" aria-hidden="true">
      <span class="web web-l">${COBWEB}</span><span class="web web-r">${COBWEB}</span>
      ${empty ? '<span class="spider"><span class="thread"></span><span class="spider-body"></span></span>' : ''}
      <span class="dust-film"></span><span class="motes">${motes}</span>
    </div>`;
  }

  // Neue Platten: „NEU“, bis sie einmal geöffnet wurden; Fall-Animation einmal je Sitzung
  const recSeenKey = () => `rec-seen-${state.account?.id}`;
  let recSeenCache = null;
  function saveRecSeen() { store.set(recSeenKey(), JSON.stringify([...recSeenCache])); }
  function recSeen() {
    if (!recSeenCache) {
      const raw = store.get(recSeenKey(), null);
      try { recSeenCache = new Set(JSON.parse(raw || '[]')); } catch { recSeenCache = new Set(); }
      // Beim allerersten Mal gelten alle bisherigen Platten als gesehen
      if (raw === null && rec.data) { rec.data.collection.forEach((r) => recSeenCache.add(r.id)); saveRecSeen(); }
    }
    return recSeenCache;
  }
  function markRecSeen(id) { recSeen().add(id); saveRecSeen(); }
  // Sichtbar abgespielte Fall-Animationen merken, damit sie nicht bei jedem Neuzeichnen wiederkommen
  function afterCabinetRender(root) {
    $$('.cab-item.drop', root).forEach((el, i) => {
      if (!el.offsetParent) return;
      const id = el.dataset.record;
      const dur = 2200 + Math.min(i, 8) * 180;
      rec.animUntil = Math.max(rec.animUntil || 0, Date.now() + dur);
      setTimeout(() => rec.dropped.add(id), dur);
    });
  }

  function cabinetHTML(list, { rows = 3, mini = false, readonly = false } = {}) {
    const all = readonly ? list : records(rec.data);
    const { dusty, days } = dustState(all);
    const none = !list.length;
    const reallyEmpty = !all.length;
    const clearing = !readonly && rec.dustClearing && !dusty;
    return `<div class="cabinet${mini ? ' mini' : ''}${none ? ' empty' : ''}${dusty ? ' dusty' : ''}" style="--rows:${rows}">
      <div class="cab-crown" aria-hidden="true"></div>
      <div class="cab-body">
        <div class="cabinet-inner">
          ${list.map((r, i) => newItemHTML(r, i, recordArt(r), readonly)).join('')}
        </div>
        ${dusty || clearing ? dustLayer({ empty: reallyEmpty, leaving: clearing }) : ''}
        ${none && !reallyEmpty ? `<div class="cabinet-empty"><b>${esc(t('rec.noneOfRarity'))}</b></div>` : ''}
        ${dusty && !reallyEmpty && !mini && !readonly ? `<span class="dust-note">🕸️ ${esc(t('rec.dusty', { n: days }))}</span>` : ''}
      </div>
      <div class="cab-plinth" aria-hidden="true"><span></span><span></span></div>
    </div>`;
  }

  // ---------------------------------------------------------------- Tägliche Aufgaben (Tagesfrage & Song des Tages)
  function quizOptLabel(o) {
    if (o.unit === 'min') return `${fmt(Number(o.label))} ${t('unit.min')}`;
    if (o.unit === 'hour') return hourRange(Number(o.label));
    if (o.unit === 'country') return `${flag(o.label)} ${countryName(o.label)}`;
    return o.label;
  }

  function dailyHTML(d) {
    const q = d.daily?.quiz;
    const so = d.daily?.sotd;
    const quiz = q
      ? `<div class="daily-box quiz-box${q.answered ? (q.correct ? ' right' : ' wrong') : ''}">
          <div class="daily-head"><span class="daily-ico" aria-hidden="true">🎯</span><div><b>${esc(t('quiz.title'))}</b>
            <small>${esc(t('src.quiz.d'))}</small></div></div>
          <p class="quiz-q">${esc(t(`quiz.q.${q.type}`, q.vars || undefined))}</p>
          <div class="quiz-opts">${q.options.map((o) => {
            const state = q.answered ? (o.id === q.answer ? ' is-right' : o.id === q.picked ? ' is-wrong' : ' is-off') : '';
            return `<button type="button" class="quiz-opt${state}" data-quiz="${o.id}" ${q.answered ? 'disabled' : ''}>
              ${o.image !== undefined ? `<span class="cover">${imgOrPlaceholder(o.image, o.label)}</span>` : ''}
              <span class="qo-text"><b>${esc(quizOptLabel(o))}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span></button>`;
          }).join('')}</div>
          ${q.answered ? `<p class="quiz-result">${q.correct ? `🎉 ${esc(t('quiz.right'))}` : `🙈 ${esc(t('quiz.wrong'))}`} · ${esc(t('quiz.tomorrow'))}</p>` : ''}
        </div>`
      : `<div class="daily-box"><div class="daily-head"><span class="daily-ico" aria-hidden="true">🎯</span><div><b>${esc(t('quiz.title'))}</b></div></div><p class="muted small">${esc(t('quiz.none'))}</p></div>`;
    const sotd = so
      ? `<div class="daily-box sotd-box${so.done ? ' right' : ''}">
          <div class="daily-head"><span class="daily-ico" aria-hidden="true">🎵</span><div><b>${esc(t('sotd.title'))}</b><small>${esc(t('sotd.text'))}</small></div></div>
          <div class="sotd-track" data-detail-track="${esc(so.id)}">
            <span class="sotd-cover">${imgOrPlaceholder(so.image, so.name)}<span class="sotd-disc"></span></span>
            <span class="qo-text"><b>${esc(so.name)}</b><small>${esc(so.artists)}</small>
              <small>${esc(t('sotd.last', { r: relTime(so.last), n: fmt(so.plays) }))}</small></span>
          </div>
          <div class="sotd-actions">
            ${so.url ? `<a class="btn btn-primary btn-xs" href="${esc(so.url)}" target="_blank" rel="noopener">▶ ${esc(t('sotd.listen'))}</a>` : ''}
            <span class="sotd-status">${so.rewarded ? `✓ ${esc(t('sotd.done'))}` : so.done ? esc(t('sotd.done')) : esc(t('sotd.pending'))}</span>
          </div>
        </div>`
      : `<div class="daily-box"><div class="daily-head"><span class="daily-ico" aria-hidden="true">🎵</span><div><b>${esc(t('sotd.title'))}</b></div></div><p class="muted small">${esc(t('sotd.none'))}</p></div>`;
    return `<section class="card daily-card"><header class="card-head"><div><h2>${esc(t('daily.title'))}</h2><p class="muted small">${esc(t('daily.sub'))}</p></div></header>
      <div class="daily-grid">${quiz}${sotd}</div></section>`;
  }

  // ---------------------------------------------------------------- Versteckte Überraschungen
  const EGG_SPOTS = {
    topbar: () => $('.topbar'),
    kpi: () => $('[data-kpi="tracks"]')?.closest('.card'),
    heatmap: () => $('#heatmap')?.closest('.card'),
    genres: () => $('#genre-donut')?.closest('.card'),
    trends: () => $('#trend-chart')?.closest('.card'),
    history: () => $('.search-card'),
    podium: () => $('#podium')?.closest('.card'),
    cabinet: () => $('#records-card .cab-body'),
    cdrack: () => $('#records-card .cdrack-body'),
    shop: () => $('#records .shop-card'),
    earn: () => $('#records .daily-card'),
    profile: () => $('.profile-head'),
    wrapped: () => $('.wrapped-hero'),
    friends: () => $('#friend-form')?.closest('.card'),
  };
  const eggHash = (str) => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const openEggs = () => (rec.data?.eggs || []).filter((e) => !e.found);

  function placeEggs() {
    for (const egg of openEggs()) {
      const host = EGG_SPOTS[egg.spot]?.();
      if (!host || host.querySelector(`[data-egg="${CSS.escape(egg.id)}"]`)) continue;
      const h = eggHash(egg.id + egg.spot);
      const corners = [{ right: 10, bottom: 8 }, { left: 10, bottom: 8 }, { right: 12, top: 10 }, { right: 46, bottom: 10 }];
      const pos = corners[h % corners.length];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'egg';
      btn.dataset.egg = egg.id;
      btn.setAttribute('aria-label', t('egg.aria'));
      btn.title = t('egg.aria');
      btn.innerHTML = '<span class="gift-mini" aria-hidden="true"><span class="gm-box"></span><span class="gm-lid"></span><span class="gm-shine"></span></span><span class="egg-glint"></span><span class="egg-glint g2"></span>';
      Object.entries(pos).forEach(([k, v]) => { btn.style[k] = `${v + (h % 7)}px`; });
      btn.style.setProperty('--d', `${(h % 9) * 0.7}s`);
      host.appendChild(btn);
    }
  }

  let eggTimer;
  function watchEggs() {
    const obs = new MutationObserver(() => { clearTimeout(eggTimer); eggTimer = setTimeout(placeEggs, 350); });
    ['#view-stats', '#view-profile', '.topbar'].forEach((sel) => { const el = $(sel); if (el) obs.observe(el, { childList: true, subtree: true }); });
  }

  async function openEgg(btn) {
    const id = btn.dataset.egg;
    if (btn.classList.contains('opening')) return;
    btn.classList.add('opening');
    try {
      const r = await postJSON('/api/records/egg', { id });
      const egg = rec.data.eggs.find((e) => e.id === id);
      if (egg) egg.found = true;
      rec.data.balance = r.balance;
      if (r.gift) rec.data.collection.unshift(r.gift);
      setTimeout(() => btn.remove(), 400);
      showGift(r);
      renderRecordsCard();
      if (state.panel === 'records') renderRecords();
      if (r.fresh?.length) setTimeout(() => showNoteToast(r.fresh), 3500);
    } catch (err) {
      btn.classList.remove('opening');
      if (err.key === 'eggFound') btn.remove();
      toast(errMsg(err), true);
    }
  }

  function showGift(r) {
    const dlg = $('#gift-dialog');
    const notes = TIERS.filter((tr) => r.reward[tr]);
    const content = r.gift
      ? `<div class="gift-item r-${r.gift.rarity}">${itemArt(r.gift, { size: 'lg' })}<span class="gift-rarity">${rarityBadge(r.gift.rarity)}</span></div>`
      : `<div class="gift-coins">${notes.map((tr) => `<span class="gift-coin">${noteIcon(tr)}<b>+${r.reward[tr]}</b></span>`).join('')}</div>`;
    const desc = r.gift
      ? t(r.gift.kind === 'cd' ? 'egg.cd' : 'egg.record', { a: `${r.gift.album} · ${r.gift.artist}` })
      : t('egg.notes', { r: notes.map((tr) => `${r.reward[tr]} ${t(`note.${tr}`)}`).join(', ') });
    $('#gift-body').innerHTML = `${CLOSE_BTN()}
      <div class="gift-stage">
        <div class="gift-rays" aria-hidden="true"></div>
        <div class="gift-fx"></div>
        <div class="gift-box" aria-hidden="true"><span class="gift-lid"><i></i></span><span class="gift-base"><i></i></span></div>
        <div class="gift-reveal">${content}</div>
      </div>
      <div class="gift-text">
        <p class="tour-step">${esc(t('egg.found'))}</p>
        <h2 id="gift-title">${esc(t('egg.title'))}</h2>
        <p>${esc(desc)}</p>
        <p class="muted small">${esc(r.left ? tn('egg.left', r.left, { n: r.left }) : t('egg.allFound'))}</p>
        <button type="button" class="btn btn-primary" data-close-dialog>${esc(t('egg.great'))}</button>
      </div>`;
    dlg.showModal();
    const special = r.gift && ['legendary', 'mythic'].includes(r.gift.rarity);
    $('.gift-stage', dlg)?.classList.toggle(`g-${r.gift?.rarity}`, Boolean(special));
    setTimeout(() => confetti($('.gift-fx', dlg), r.gift?.rarity === 'mythic' ? 140 : special ? 90 : r.gift || r.reward.platinum ? 60 : 36), 1050);
    if (special) setTimeout(() => confetti($('.gift-fx', dlg), r.gift.rarity === 'mythic' ? 80 : 40), 1700);
  }

  async function answerQuiz(id) {
    const q = rec.data?.daily?.quiz;
    if (!q || q.answered || rec.quizBusy) return;
    rec.quizBusy = true;
    try {
      const r = await postJSON('/api/records/quiz', { answer: id });
      Object.assign(q, { answered: true, correct: r.correct, answer: r.answer, picked: id });
      rec.data.balance = r.balance;
      renderRecords();
      renderRecordsCard();
      if (r.correct) confetti($('#fx-layer'), 30);
      if (r.fresh?.length) setTimeout(() => showNoteToast(r.fresh), 600);
    } catch (err) {
      toast(errMsg(err), true);
    } finally {
      rec.quizBusy = false;
    }
  }

  function renderRecordsCard() {
    const d = rec.data;
    const card = $('#records-card');
    if (!d) { card.hidden = true; return; }
    card.hidden = false;
    const n = records(d).length;
    const m = cds(d).length;
    $('#records-sub').textContent = n || m ? t('rec.countBoth', { n: fmt(n), m: fmt(m) }) : t('rec.subEmpty');
    $('#note-balance-mini').innerHTML = balanceHTML(d.balance);
    $('#cabinet-mini').innerHTML = cabinetHTML(records(d).slice(0, 18), { rows: 1, mini: true })
      + `<p class="rack-label">💿 ${esc(t('rec.cdRack'))}</p>${cdRackHTML(cds(d).slice(0, 24), { rows: 1, mini: true })}`;
    const q = d.daily?.quiz;
    const so = d.daily?.sotd;
    $('#daily-chips').innerHTML = [
      q ? `<button type="button" class="daily-chip${q.answered ? ' done' : ' open'}" data-records-tab="earn">🎯 ${esc(t('quiz.title'))}${q.answered ? ' ✓' : ''}</button>` : '',
      so ? `<button type="button" class="daily-chip${so.rewarded ? ' done' : ' open'}" data-records-tab="earn">🎵 ${esc(t('sotd.title'))}${so.rewarded ? ' ✓' : ''}</button>` : '',
    ].join('');
    setTimeout(placeEggs, 50);
    afterCabinetRender($('#cabinet-mini'));
  }

  function collectionStats(list) {
    const by = Object.fromEntries(RARITIES.map((r) => [r, list.filter((x) => x.rarity === r).length]));
    return RARITIES.filter((r) => by[r]).map((r) => `${rarityBadge(r)} <b>${fmt(by[r])}</b>`).join(' ');
  }

  function countdown(day) {
    const ms = new Date(`${day}T00:00:00`) - Date.now();
    const d = Math.max(0, Math.floor(ms / 864e5));
    const h = Math.max(0, Math.floor((ms % 864e5) / 36e5));
    const m = Math.max(0, Math.floor((ms % 36e5) / 6e4));
    return d ? t('rec.resetIn', { d, h }) : t('rec.resetInHours', { h, m });
  }

  // ---------------------------------------------------------------- Plattenladen als begehbare Szene
  // Tür geht auf → man steht im Laden: rechts der Plattentisch, links der CD-Tisch, geradeaus das Studio.
  // Tisch antippen → Kamera fährt hin; Platte/CD antippen → sie wird angehoben (Kaufen oder Zurücklegen).
  rec.store = { view: 'room', entered: false };

  function priceTag(it, d) {
    return d.free
      ? `<s>${noteIcon(it.price.tier)} ${fmt(it.price.amount)}</s> 🎁 ${esc(t('rec.free'))}`
      : `${noteIcon(it.price.tier)} ${fmt(it.price.amount)}`;
  }

  // ---------------------------------------------------------------- Laden-Schmuck zu den festlichen Tagen
  // Girlande unter der Decke, Deko in den Ecken, auf den Tischen und an der Studio-Tür, dazu fallende/steigende
  // Teilchen und ein passend gefärbtes Neon-Schild. Nur wenn „Festliche Effekte“ an ist und gerade ein Fest läuft.
  const STORE_DECO = {
    christmas: { garland: 'lights', colors: ['#ff3b3b', '#ffd23f', '#3bd16f', '#3fa9ff', '#ff7ad9'], left: ['tree', 'gift', 'gift'], right: ['gift', 'candy'], table: 'bauble', door: 'wreath', mode: 'snow' },
    newyear: { garland: 'streamers', colors: ['#ffd700', '#e6e6e6', '#ffb347', '#c0c0c0'], left: ['champagne', 'sparkle'], right: ['clock', 'firework'], table: 'sparkle', door: 'firework', mode: 'confetti' },
    easter: { garland: 'flags', colors: ['#ffc6e0', '#fff3a6', '#c6f2d6', '#c9dcff', '#e6ccff'], left: ['bunny', 'tulip'], right: ['egg2', 'chick', 'egg'], table: 'egg', door: 'chick', mode: 'petals' },
    carnival: { garland: 'flags', colors: ['#ff3b6b', '#ffd23f', '#3bd1c4', '#7b5cff', '#3fa9ff', '#ff8a3b'], left: ['mask', 'popper'], right: ['horn', 'mask'], table: 'mask', door: 'popper', mode: 'confetti' },
    midsummer: { garland: 'flowers', colors: ['#ffffff', '#ffe066', '#ff9ac9', '#8fdc6f'], left: ['sun', 'leaf'], right: ['strawberry', 'daisy'], table: 'daisy', door: 'flowercrown', mode: 'petals' },
    birthday: { garland: 'flags', colors: ['#ff6b9e', '#ffd23f', '#5ce1e6', '#9b7bff', '#7be08a'], left: ['balloons', 'gift'], right: ['cake', 'balloon'], table: 'partyhat', door: 'balloons', mode: 'confetti', banner: true },
  };

  function storeDecoHTML(where = 'room') {
    const ev = festive.key;
    const c = ev && STORE_DECO[ev];
    if (!c) return '';
    const n = where === 'room' ? 15 : 11;
    const garland = `<div class="sdc-garland g-${c.garland}" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
      const col = c.colors[i % c.colors.length];
      if (c.garland === 'flowers') return `<i style="--i:${i}">${fa(['daisy', 'tulip', 'leaf'][i % 3])}</i>`;
      return `<i style="--c:${col};--i:${i}"></i>`;
    }).join('')}</div>`;
    const parts = Array.from({ length: where === 'room' ? 18 : 10 }, (_, i) => {
      const x = (i * 37) % 100;
      const col = c.colors[i % c.colors.length];
      const inner = c.mode === 'snow' ? fa('snowflake') : '';
      return `<i class="k${i % 3}" style="--x:${x}%;--d:${(i * 0.63) % 6}s;--t:${5 + (i % 5)}s;--c:${col};--s:${0.7 + (i % 4) * 0.18}">${inner}</i>`;
    }).join('');
    const fx = `<div class="sdc-fall m-${c.mode}" aria-hidden="true">${parts}</div>`;
    if (where !== 'room') return `<div class="sdc sdc-${ev} in-${where}">${garland}${fx}</div>`;
    const banner = c.banner ? `<div class="sdc-banner" aria-hidden="true">${esc(t('greet.birthday', { name: state.account?.username || '' }))}</div>` : '';
    return `<div class="sdc sdc-${ev}" aria-hidden="true">
        ${garland}${banner}
        <div class="sdc-corner l">${c.left.map((e, i) => `<span style="--i:${i}">${fa(e)}</span>`).join('')}</div>
        <div class="sdc-corner r">${c.right.map((e, i) => `<span style="--i:${i}">${fa(e)}</span>`).join('')}</div>
        <span class="sdc-table t-cds">${fa(c.table)}</span><span class="sdc-table t-recs">${fa(c.table)}</span>
        <span class="sdc-door">${fa(c.door)}</span>
        ${fx}
      </div>`;
  }

  function storeHTML(d) {
    const st = rec.store;
    const recs = d.shop || [];
    const cdl = d.singles || [];
    const best = (l) => l.reduce((a, x) => (RARITIES.indexOf(x.rarity) > RARITIES.indexOf(a?.rarity) ? x : a), l[0]);
    // kleine Vorschau auf den Tischen (die besten Stücke vorne)
    const pile = (l, max) => [...l].sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity)).slice(0, max);
    const recPile = pile(recs, 7).map((it, i) => `<span class="sp-rec r-${it.rarity}" style="--i:${i}">${imgOrPlaceholder(it.image, it.album)}</span>`).join('');
    const cdPile = pile(cdl, 9).map((it, i) => `<span class="sp-cd r-${it.rarity}" style="--i:${i}">${imgOrPlaceholder(it.image, it.album)}</span>`).join('');
    const top = (l) => { const b = best(l); return b && RARITIES.indexOf(b.rarity) >= 3 ? `<span class="st-tag">${rarityBadge(b.rarity)}</span>` : ''; };
    const room = `
      <div class="store-room${st.entered ? ' entered' : ''}" data-view="${st.view}">
        <div class="store-cam">
          <div class="sr-wall">
            <div class="sr-lamps" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="sr-neon" aria-hidden="true">Spotlfy <b>Records</b></div>
            <span class="sr-plant l" aria-hidden="true">${fa('plant')}</span><span class="sr-plant r" aria-hidden="true">${fa('plant')}</span>
            <div class="sr-shelf l" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
            <div class="sr-shelf r" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
            <button type="button" class="sr-studio" data-store-go="studio" aria-label="${esc(t('store.studio'))}">
              <span class="sr-studio-door"><span class="sr-onair">ON AIR</span><span class="sr-window"></span><span class="sr-knob"></span></span>
              <span class="sr-label">🎙️ ${esc(t('store.studio'))}${rec.studio.session && !rec.studio.session.done ? ' <span class="sr-dot"></span>' : ''}</span>
            </button>
          </div>
          <div class="sr-floor" aria-hidden="true"></div>
          <button type="button" class="sr-table cds" data-store-go="cds" aria-label="${esc(t('store.cdTable', { n: cdl.length }))}">
            <span class="sr-top">${cdPile}</span><span class="sr-legs"></span>
            <span class="sr-label">💿 ${esc(t('rec.shopCds'))} <small>${fmt(cdl.length)}</small>${top(cdl)}</span>
          </button>
          <button type="button" class="sr-table recs" data-store-go="records" aria-label="${esc(t('store.recordTable', { n: recs.length }))}">
            <span class="sr-top"><span class="sr-crate">${recPile}</span></span><span class="sr-legs"></span>
            <span class="sr-label">🎵 ${esc(t('rec.shopRecords'))} <small>${fmt(recs.length)}</small>${top(recs)}</span>
          </button>
          <div class="sr-light" aria-hidden="true"></div>
          ${storeDecoHTML('room')}
        </div>
        ${st.entered ? '' : `<div class="store-door" aria-hidden="true">
          <span class="sd-plant l">${fa('plant')}</span><span class="sd-plant r">${fa('plant')}</span>
          <div class="sd-frame"><span class="sd-awning"></span><div class="sd-panel l"><span class="sd-glass"><span class="sd-open">OPEN</span></span><span class="sd-handle"></span></div>
          <div class="sd-panel r"><span class="sd-glass"></span><span class="sd-handle"></span></div></div>
          <div class="sd-sign">Spotlfy Records</div><span class="sd-bell">🔔</span>${festive.key && STORE_DECO[festive.key] ? `<span class="sd-wreath">${fa(STORE_DECO[festive.key].door)}</span>` : ''}</div>`}
      </div>`;
    let table = '';
    if (st.view === 'studio') table = studioHTML(d);
    if (st.view === 'records' || st.view === 'cds') {
      const isCd = st.view === 'cds';
      const list = isCd ? cdl : recs;
      table = `<div class="store-table ${isCd ? 'is-cd' : 'is-rec'}">${storeDecoHTML('table')}
        <div class="stb-head">
          <button type="button" class="btn btn-ghost btn-xs" data-store-go="room">← ${esc(t('store.back'))}</button>
          <div><b>${isCd ? '💿' : '🎵'} ${esc(t(isCd ? 'rec.cdShopToday' : 'rec.shopToday'))}</b><small>${esc(countdown(d.week.resetsOn))}</small></div>
        </div>
        ${list.length ? `<div class="stb-items">${list.map((it, i) => `
          <button type="button" class="stb-item r-${it.rarity}${it.owned ? ' owned' : ''}" data-store-item="${esc(it.id)}" style="--i:${i};--tilt:${((i * 37) % 9) - 4}deg" aria-label="${esc(`${it.album} · ${it.artist}`)}">
            ${itemArt(it)}
            ${it.owned ? `<span class="stb-owned">✓</span>` : ''}${it.discover ? '<span class="stb-new">✨</span>' : ''}
            ${it.owned ? '' : `<span class="stb-price">${priceTag(it, d)}</span>`}
          </button>`).join('')}</div>` : `<p class="empty">${esc(t('rec.shopEmpty'))}</p>`}
      </div>`;
    }
    return `<section class="card store-card">
        ${d.free ? `<p class="free-banner">🎁 ${esc(t('rec.freeOn'))}</p>` : ''}
        <div class="store${st.view !== 'room' ? ' at-table' : ''}">${room}${table}</div>
      </section>`;
  }

  // Tür öffnen (nur beim Betreten), danach ist man „drin“
  function storeEnter() {
    const room = $('.store-room');
    if (!room || rec.store.entered) return;
    if (reduceMotion) { rec.store.entered = true; room.classList.add('entered'); $('.store-door', room)?.remove(); return; }
    void room.offsetWidth; // Startzustand (Tür zu) erst zeichnen lassen, sonst springt sie sofort auf
    setTimeout(() => room.classList.add('opening'), 350);
    setTimeout(() => { rec.store.entered = true; room.classList.add('entered'); $('.store-door', room)?.remove(); }, 2100);
  }

  // Kamera fährt zum Tisch (bzw. zurück in den Raum)
  function storeGo(where) {
    const room = $('.store-room');
    stopRecordSong();
    $('.store-lift')?.remove();
    $$('.stb-item.lifted').forEach((x) => x.classList.remove('lifted'));
    if (where === 'studio') {
      if (room && !reduceMotion) { $('.sr-studio')?.classList.add('opening'); room.classList.add('zoom-studio'); }
      if (!rec.studio.session) loadSession();
      setTimeout(() => { rec.store.view = 'studio'; renderRecords(); $('.store')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, reduceMotion ? 0 : 650);
      return;
    }
    if (where === 'room') {
      const tb = $('.store-table');
      if (tb && !reduceMotion) { tb.classList.add('leaving'); room?.classList.add('zoom-out'); }
      setTimeout(() => { rec.store.view = 'room'; renderRecords(); }, reduceMotion ? 0 : 320);
      return;
    }
    if (room && !reduceMotion) room.classList.add(`zoom-${where}`);
    setTimeout(() => { rec.store.view = where; renderRecords(); $('.store')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, reduceMotion ? 0 : 520);
  }

  // Platte/CD anheben: sie fliegt aus dem Stapel nach vorne, darunter Kaufen / Zurücklegen
  function storePick(id) {
    const d = rec.data;
    const it = [...(d.shop || []), ...(d.singles || [])].find((x) => x.id === id);
    const slot = $(`[data-store-item="${CSS.escape(id)}"]`);
    if (!it || !slot || $('.store-lift')) return;
    const lack = it.owned || d.free ? 0 : Math.max(0, it.price.amount - d.balance[it.price.tier]);
    const ov = document.createElement('div');
    ov.className = `store-lift r-${it.rarity}`;
    ov.innerHTML = `<div class="sl-dim" data-store-put></div>
      <div class="sl-card" role="dialog" aria-modal="true" aria-label="${esc(it.album)}">
        <div class="sl-fx"></div>
        <div class="sl-art">${itemArt(it, { size: 'lg' })}</div>
        <div class="sl-info">
          ${rarityBadge(it.rarity)} <span class="sl-variant">${esc(variantName(it))}</span>
          <h3>${esc(it.album)}</h3><p>${esc(it.artist)}</p>
          ${it.discover ? `<p class="sl-disc">✨ ${esc(t('rec.discoverHint'))}</p>` : ''}
          <div class="sl-actions">
            ${it.owned
              ? `<span class="si-owned">✓ ${esc(t('rec.owned'))}</span>`
              : `<button type="button" class="btn btn-primary" data-store-buy="${esc(it.id)}" ${lack || rec.busy ? 'disabled' : ''}>${priceTag(it, d)} · ${esc(lack ? t('rec.missing', { n: fmt(lack), tier: t(`note.${it.price.tier}`) }) : t('rec.buy'))}</button>`}
            <button type="button" class="btn btn-ghost" data-store-put>↩ ${esc(t('store.putBack'))}</button>
          </div>
          <button type="button" class="link-btn sl-more" data-store-detail="${esc(it.id)}">${esc(t('store.details'))} →</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    slot.classList.add('lifted');
    navOverlayOpened('lift');
    playRecordSong(it, $('.sl-info', ov));
    const card = $('.sl-card', ov);
    const art = $('.sl-art', ov);
    if (!reduceMotion) {
      // FLIP: die Hülle startet genau im Stapel und schwebt nach vorne
      const a = slot.getBoundingClientRect();
      const b = art.getBoundingClientRect();
      const s = a.width / b.width;
      art.animate([
        { transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${s}) rotate(${slot.style.getPropertyValue('--tilt') || '0deg'})` },
        { transform: 'translate(0, -24px) scale(1.06) rotate(-2deg)', offset: 0.65 },
        { transform: 'none' },
      ], { duration: 650, easing: 'cubic-bezier(.2,.9,.25,1)' });
      $('.sl-info', ov).animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 300, easing: 'ease-out', fill: 'backwards' });
      $('.sl-dim', ov).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'backwards' });
      if (['legendary', 'mythic'].includes(it.rarity)) setTimeout(() => confetti($('.sl-fx', ov), it.rarity === 'mythic' ? 40 : 20), 450);
    }
    $('[data-store-buy], [data-store-put]:not(.sl-dim)', card)?.focus();
  }

  // Zurücklegen: fliegt zurück an ihren Platz im Stapel
  async function storePut(viaBack = false) {
    const ov = $('.store-lift');
    if (!ov || ov.dataset.closing) return;
    ov.dataset.closing = '1';
    navOverlayClosed('lift', viaBack === true);
    stopRecordSong();
    const id = $('[data-store-buy], [data-store-detail]', ov)?.dataset.storeBuy || $('[data-store-detail]', ov)?.dataset.storeDetail;
    const slot = id ? $(`[data-store-item="${CSS.escape(id)}"]`) : null;
    if (!reduceMotion && slot) {
      const art = $('.sl-art', ov);
      const a = slot.getBoundingClientRect();
      const b = art.getBoundingClientRect();
      $('.sl-info', ov).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' });
      $('.sl-dim', ov).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
      await art.animate([
        { transform: 'none' },
        { transform: 'translate(0, -16px) scale(1.04)', offset: 0.25 },
        { transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width}) rotate(${slot.style.getPropertyValue('--tilt') || '0deg'})` },
      ], { duration: 480, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished.catch(() => {});
    }
    slot?.classList.remove('lifted');
    slot?.classList.add('settle');
    setTimeout(() => slot?.classList.remove('settle'), 400);
    ov.remove();
  }

  // ---------------------------------------------------------------- Studio (hinter der Tür geradeaus)
  // Zwei Stationen: Platten veredeln (Presse) und die tägliche Session (Intro-Quiz).
  rec.studio = { mode: null, pick: null, session: null, round: 0, audio: null, busy: false };
  const nextRarity = (r) => RARITIES[RARITIES.indexOf(r) + 1] || null;

  function studioHTML(d) {
    const sd = rec.studio;
    const head = `<div class="stu-head">
        <button type="button" class="btn btn-ghost btn-xs" data-studio="${sd.mode ? 'hub' : 'leave'}">← ${esc(t(sd.mode ? 'studio.back' : 'store.back'))}</button>
        <div><b>🎙️ ${esc(t('store.studio'))}</b><small>${esc(t(sd.mode === 'refine' ? 'studio.refine' : sd.mode === 'session' ? 'studio.session' : 'studio.sub'))}</small></div>
        <span class="stu-onair" aria-hidden="true">ON AIR</span>
      </div>`;
    let body = '';
    if (!sd.mode) {
      const s = sd.session;
      const sessionStatus = s?.done
        ? `✓ ${esc(t('studio.doneToday', { s: s.score, m: s.maxScore }))}`
        : s?.rounds ? esc(t('studio.inProgress', { n: s.rounds.filter((r) => r.answered).length, m: s.total })) : esc(t('studio.sessionTeaser'));
      body = `<div class="stu-stations">
          <button type="button" class="stu-station press" data-studio="refine">
            <span class="stu-ill" aria-hidden="true"><span class="press-top"></span><span class="press-disc"></span><span class="press-base"></span></span>
            <b>✨ ${esc(t('studio.refine'))}</b><small>${esc(t('studio.refineSub'))}</small>
          </button>
          <button type="button" class="stu-station mic" data-studio="session">
            <span class="stu-ill" aria-hidden="true"><span class="mic-head"></span><span class="mic-stand"></span><span class="mic-wave w1"></span><span class="mic-wave w2"></span></span>
            <b>🎧 ${esc(t('studio.session'))}</b><small>${sessionStatus}</small>
          </button>
        </div>`;
    } else if (sd.mode === 'refine') {
      const list = (d.collection || []).filter((r) => r.rarity !== 'mythic')
        .sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity));
      const it = sd.pick ? d.collection.find((r) => r.id === sd.pick) : null;
      let bench = `<div class="stu-bench empty"><div class="stu-press"><span class="press-top"></span><span class="press-slot">${esc(t('studio.pickHint'))}</span><span class="press-base"></span></div></div>`;
      if (it) {
        const to = nextRarity(it.rarity);
        const [tier, amount] = d.refineCost?.[it.kind === 'cd' ? 'cd' : 'record']?.[it.rarity] || [];
        const lack = d.free || !tier ? 0 : Math.max(0, amount - d.balance[tier]);
        bench = `<div class="stu-bench">
            <div class="stu-press"><span class="press-top"></span><span class="press-item">${itemArt(it, { size: 'lg' })}</span><span class="press-base"></span><span class="press-fx"></span></div>
            <div class="stu-refine-info">
              <b>${esc(it.album)}</b><small>${esc(it.artist)}</small>
              <div class="stu-arrow">${rarityBadge(it.rarity)} <span>→</span> ${to ? rarityBadge(to) : ''}</div>
              ${to ? `<small class="stu-variant">${esc(variantName({ ...it, rarity: to }))}</small>` : ''}
              ${to ? `<button type="button" class="btn btn-primary" data-studio-refine="${esc(it.id)}" ${lack || sd.busy ? 'disabled' : ''}>
                ${d.free ? `<s>${noteIcon(tier)} ${fmt(amount)}</s> 🎁` : `${noteIcon(tier)} ${fmt(amount)}`} · ${esc(lack ? t('rec.missing', { n: fmt(lack), tier: t(`note.${tier}`) }) : t('studio.refineBtn'))}</button>` : ''}
            </div>
          </div>`;
      }
      body = `${bench}
        ${list.length ? `<div class="stu-pick">${list.map((r) => `<button type="button" class="stu-pick-item r-${r.rarity}${r.id === sd.pick ? ' on' : ''}" data-studio-pick="${esc(r.id)}" aria-label="${esc(`${r.album} · ${t(`rec.r.${r.rarity}`)}`)}">${itemArt(r)}</button>`).join('')}</div>`
          : `<p class="empty">${esc(t('studio.nothingToRefine'))}</p>`}
        <ul class="stu-costs">${RARITIES.slice(0, -1).map((r) => { const c = d.refineCost?.record?.[r]; const cc = d.refineCost?.cd?.[r]; return c ? `<li>${rarityBadge(r)} → ${rarityBadge(nextRarity(r))}<span>🎵 ${noteIcon(c[0])} ${c[1]} · 💿 ${noteIcon(cc[0])} ${cc[1]}</span></li>` : ''; }).join('')}</ul>`;
    } else {
      body = sessionHTML();
    }
    return `<div class="store-studio">${storeDecoHTML('studio')}${head}<div class="stu-body">${body}</div></div>`;
  }

  function sessionHTML() {
    const s = rec.studio.session;
    if (!s || !s.rounds) {
      return `<div class="stu-intro">
          <div class="stu-speaker" aria-hidden="true"><span></span></div>
          <h3>${esc(t('studio.session'))}</h3>
          <p>${esc(t('studio.sessionRules', { n: s?.total || 5 }))}</p>
          <ul class="stu-rules">${(s?.levels || [1, 2, 4]).map((l, i) => `<li><b>${l} s</b><span>${(s?.points || [3, 2, 1])[i]} ${esc(t('studio.pts'))}</span></li>`).join('')}</ul>
          <button type="button" class="btn btn-primary btn-lg" data-studio-start ${rec.studio.busy ? 'disabled' : ''}>▶ ${esc(t('studio.start'))}</button>
        </div>`;
    }
    if (s.done) {
      return `<div class="stu-result">
          <div class="stu-score"><b>${fmt(s.score)}</b><small>/ ${fmt(s.maxScore)} ${esc(t('studio.pts'))}</small></div>
          <p>${esc(t(s.score >= 12 ? 'studio.resTop' : s.score >= 8 ? 'studio.resGood' : s.score >= 4 ? 'studio.resOk' : 'studio.resLow'))}</p>
          <div class="stu-reward">${rewardChips(s.reward)}</div>
          <ol class="stu-recap">${s.rounds.map((r) => `<li class="${r.correct ? 'ok' : 'no'}">${imgOrPlaceholder(r.track?.image, r.track?.name)}<span><b>${esc(r.track?.name || '')}</b><small>${esc(r.track?.artists || '')}</small></span><em>${r.correct ? `+${r.points}` : '✗'}</em></li>`).join('')}</ol>
          <p class="muted small">${esc(t('studio.tomorrow'))}</p>
        </div>`;
    }
    const i = Math.min(rec.studio.round, s.total - 1);
    const r = s.rounds[i];
    const lv = r.level || 0;
    const nextLv = Math.min(s.levels.length, lv + 1);
    return `<div class="stu-round">
        <div class="stu-progress">${s.rounds.map((x, k) => `<span class="${x.answered ? (x.correct ? 'ok' : 'no') : k === i ? 'now' : ''}"></span>`).join('')}</div>
        <p class="stu-rno">${esc(t('studio.round', { n: i + 1, m: s.total }))} · ${esc(t('studio.scoreNow', { s: s.score }))}</p>
        <div class="stu-deck${rec.studio.playing ? ' playing' : ''}">
          <div class="stu-vinyl${r.answered && r.track?.image ? ' reveal' : ''}">${r.answered && r.track?.image ? `<img src="${esc(r.track.image)}" alt="" referrerpolicy="no-referrer" />` : ''}<i></i></div>
          <div class="stu-eq" aria-hidden="true">${'<span></span>'.repeat(12)}</div>
        </div>
        ${r.answered
          ? `<div class="stu-answer ${r.correct ? 'ok' : 'no'}"><b>${r.correct ? `✓ ${esc(t('studio.right'))} +${r.points}` : `✗ ${esc(t('studio.wrong'))}`}</b><span>${esc(r.track?.name || '')} · ${esc(r.track?.artists || '')}</span></div>`
          : `<div class="stu-play">
              <button type="button" class="btn btn-primary" data-studio-play="${i}" data-level="${Math.max(1, lv)}">▶ ${esc(t('studio.play', { s: s.levels[Math.max(1, lv) - 1] }))}</button>
              ${lv >= 1 && lv < s.levels.length ? `<button type="button" class="btn btn-ghost" data-studio-play="${i}" data-level="${nextLv}">＋ ${esc(t('studio.longer', { s: s.levels[nextLv - 1], p: s.points[nextLv - 1] }))}</button>` : ''}
            </div>`}
        <div class="stu-options">${r.options.map((o, k) => {
          const cls = r.answered ? (k === r.answer ? ' right' : k === r.choice ? ' wrong' : ' dim') : '';
          return `<button type="button" class="stu-opt${cls}" data-studio-answer="${k}" ${r.answered || !lv ? 'disabled' : ''}><b>${esc(o.name)}</b><small>${esc(o.artists)}</small></button>`;
        }).join('')}</div>
        ${!lv && !r.answered ? `<p class="muted small stu-hint">${esc(t('studio.listenFirst'))}</p>` : ''}
        ${r.answered ? `<button type="button" class="btn btn-primary" data-studio-next>${esc(t(i + 1 >= s.total ? 'studio.finish' : 'studio.next'))} →</button>` : ''}
      </div>`;
  }

  function renderStudio() {
    const box = $('.store-studio');
    if (!box) { renderRecords(); return; }
    box.outerHTML = studioHTML(rec.data);
  }

  async function loadSession() {
    try { rec.studio.session = await api('/api/studio/session'); } catch { rec.studio.session = null; }
    const s = rec.studio.session;
    if (s?.rounds) { const k = s.rounds.findIndex((r) => !r.answered); rec.studio.round = k < 0 ? s.total - 1 : k; }
    if (rec.store.view === 'studio') renderStudio();
  }

  // Ausschnitt abspielen: nur die gewählte Anzahl Sekunden vom Anfang
  function studioPlay(round, level) {
    const s = rec.studio.session;
    const secs = s.levels[level - 1];
    studioStopAudio();
    const a = new Audio(`/api/studio/session/audio?r=${round}&l=${level}&_=${Date.now()}`);
    rec.studio.audio = a;
    const r = s.rounds[round];
    r.level = Math.max(r.level || 0, level);
    rec.studio.playing = true;
    renderStudio();
    a.addEventListener('timeupdate', () => { if (a.currentTime >= secs) studioStopAudio(true); });
    a.addEventListener('ended', () => studioStopAudio(true));
    a.addEventListener('error', () => { studioStopAudio(true); toast(t('studio.noAudio'), true); });
    a.play().catch(() => { studioStopAudio(true); });
    setTimeout(() => { if (rec.studio.audio === a) studioStopAudio(true); }, secs * 1000 + 1500); // Sicherheitsnetz
  }
  function studioStopAudio(rerender = false) {
    const a = rec.studio.audio;
    if (a) { a.pause(); a.removeAttribute('src'); a.load(); }
    rec.studio.audio = null;
    if (rec.studio.playing) { rec.studio.playing = false; if (rerender) renderStudio(); }
  }

  async function studioAnswer(choice) {
    const i = rec.studio.round;
    studioStopAudio();
    try {
      const r = await postJSON('/api/studio/session/answer', { round: i, choice: Number(choice) });
      rec.studio.session = r.session;
      if (rec.data) rec.data.balance = r.balance;
      renderStudio();
      const fx = $('.stu-deck');
      if (r.round.correct && fx) confetti(fx, 26);
      if (r.fresh?.length) setTimeout(() => showNoteToast(r.fresh), 900);
    } catch (err) { toast(errMsg(err), true); loadSession(); }
  }

  async function studioRefine(id) {
    const d = rec.data;
    const it = d.collection.find((r) => r.id === id);
    if (!it || rec.studio.busy) return;
    rec.studio.busy = true;
    const btn = $('[data-studio-refine]');
    if (btn) btn.disabled = true;
    try {
      const r = await postJSON('/api/records/refine', { id });
      // Presse senkt sich, Blitz, Funken – dann die neue Seltenheit
      const press = $('.stu-press');
      if (press && !reduceMotion) {
        press.classList.add('pressing');
        await new Promise((res) => setTimeout(res, 900));
        confetti($('.press-fx', press), r.to === 'mythic' ? 90 : r.to === 'legendary' ? 60 : 34);
      }
      d.collection = d.collection.map((x) => (x.id === id ? { ...x, ...r.record } : x));
      d.balance = r.balance;
      rec.studio.pick = r.record.id;
      rec.studio.busy = false;
      renderStudio();
      $('.stu-press')?.classList.add('done');
      toast(t('studio.refined', { r: t(`rec.r.${r.to}`) }));
      renderRecordsCard();
      if (r.fresh?.length) setTimeout(() => showNoteToast(r.fresh), 1200);
    } catch (err) {
      rec.studio.busy = false;
      toast(errMsg(err), true);
      renderStudio();
    }
  }

  function bindStudio() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-studio]');
      if (b) {
        const m = b.dataset.studio;
        studioStopAudio();
        if (m === 'leave') { rec.studio.mode = null; storeGo('room'); return; }
        rec.studio.mode = m === 'hub' ? null : m;
        if (m === 'session' && !rec.studio.session?.rounds) loadSession();
        renderStudio();
        return;
      }
      const pk = e.target.closest('[data-studio-pick]');
      if (pk) { rec.studio.pick = pk.dataset.studioPick; renderStudio(); return; }
      const rf = e.target.closest('[data-studio-refine]');
      if (rf) { studioRefine(rf.dataset.studioRefine); return; }
      if (e.target.closest('[data-studio-start]')) {
        rec.studio.busy = true; renderStudio();
        postJSON('/api/studio/session/start', {}).then((s) => { rec.studio.session = s; rec.studio.round = 0; rec.studio.busy = false; renderStudio(); })
          .catch((err) => { rec.studio.busy = false; toast(errMsg(err), true); renderStudio(); });
        return;
      }
      const pl = e.target.closest('[data-studio-play]');
      if (pl) { studioPlay(Number(pl.dataset.studioPlay), Number(pl.dataset.level)); return; }
      const an = e.target.closest('[data-studio-answer]');
      if (an) { studioAnswer(an.dataset.studioAnswer); return; }
      if (e.target.closest('[data-studio-next]')) {
        const s = rec.studio.session;
        rec.studio.round = Math.min(s.total - 1, rec.studio.round + 1);
        renderStudio();
      }
    });
  }

  function renderRecords() {
    const d = rec.data;
    const el = $('#records');
    if (!d) {
      el.innerHTML = skCard(`${skBlock(30, 'w40')}${skBlock(40, 'w60')}`) + skCard(skBlock(300));
      loadRecords({ silent: false });
      return;
    }
    const tabs = ['collection', 'sets', 'shop', 'earn'].map((k) =>
      `<button type="button" class="chip-btn" data-rec-tab="${k}" aria-pressed="${rec.tab === k}">${esc(t(`rec.tab.${k}`))}</button>`).join('');
    let body = '';
    if (rec.tab === 'collection') {
      const byRarity = (l) => (rec.filter === 'all' ? l : l.filter((r) => r.rarity === rec.filter));
      const list = byRarity(records(d));
      const cdList = byRarity(cds(d));
      body = `<section class="card">
        <header class="card-head"><div><h2>${esc(t('rec.cabinet'))}</h2><p class="muted small rec-stats">${records(d).length ? collectionStats(records(d)) : esc(t('rec.subEmpty'))}</p></div>
          <div class="chips">${['all', ...RARITIES].map((r) => `<button type="button" class="chip-btn" data-rec-filter="${r}" aria-pressed="${rec.filter === r}">${esc(r === 'all' ? t('rec.all') : t(`rec.r.${r}`))}</button>`).join('')}</div></header>
        ${cabinetHTML(list, { rows: Math.max(1, Math.ceil(list.length / 16)) })}
        ${d.collection.length ? '' : `<div class="rec-cta"><button type="button" class="btn btn-primary" data-rec-tab="shop">🛍️ ${esc(t('rec.toShop'))}</button></div>`}
      </section>
      <section class="card">
        <header class="card-head"><div><h2>💿 ${esc(t('rec.cdRack'))}</h2><p class="muted small rec-stats">${cds(d).length ? collectionStats(cds(d)) : esc(t('rec.cdEmpty'))}</p></div></header>
        ${cdRackHTML(cdList, { rows: Math.max(1, Math.ceil(cdList.length / 18)) })}
        ${cds(d).length ? '' : `<div class="rec-cta"><button type="button" class="btn btn-ghost" data-shop-page="cd">💿 ${esc(t('rec.toCdShop'))}</button></div>`}
      </section>`;
    } else if (rec.tab === 'shop') {
      const b = d.balance;
      const cdPage = rec.store.view === 'cds';
      const ex = TIERS.slice(0, 3).map((tr, i) => {
        const to = TIERS[i + 1];
        return `<button type="button" class="ex-btn" data-exchange="${tr}" ${b[tr] < d.exchangeRate ? 'disabled' : ''}>
          ${noteIcon(tr)}<b>${d.exchangeRate}</b> → ${noteIcon(to)}<b>1</b></button>`;
      }).join('');
      body = `${storeHTML(d)}
        <section class="card"><header class="card-head"><div><h2>${esc(t('rec.exchangeTitle'))}</h2><p class="muted small">${esc(t('rec.exchangeSub', { n: d.exchangeRate }))}</p></div></header>
          <div class="ex-row">${ex}</div></section>
        <section class="card"><header class="card-head"><h2>${esc(t('rec.rarityTitle'))}</h2></header>
          <ul class="rarity-legend">${RARITIES.map((r) => `<li>${rarityBadge(r)}<span>${esc(t(cdPage ? `rec.cv.${r}` : `rec.v.${r}`))}</span><small>${esc(t(cdPage ? `rec.cdPrice.${r}` : `rec.price.${r}`))}</small></li>`).join('')}</ul></section>`;
    } else if (rec.tab === 'sets') {
      // Sammel-Sets: je Künstler die meistgehörten Alben
      const sets = d.sets || [];
      const done = sets.filter((x) => x.complete).length;
      body = `<section class="card"><header class="card-head"><div><h2>🧩 ${esc(t('sets.title'))}</h2>
          <p class="muted small">${esc(t('sets.sub'))} · ${esc(t('sets.done', { n: fmt(done), m: fmt(sets.length) }))}</p></div></header>
        ${sets.length ? `<div class="set-grid">${sets.map((x, i) => `<article class="set-card${x.complete ? ' complete' : ''}" style="--i:${i}">
          <div class="set-head"><b>${esc(x.artist)}</b>${x.complete ? `<span class="set-done">✓ ${esc(t('sets.complete'))}</span>` : `<span class="set-count">${x.owned}/${x.total}</span>`}</div>
          <div class="set-bar"><i style="width:${Math.round((x.owned / x.total) * 100)}%"></i></div>
          <div class="set-albums">${x.albums.map((a) => `<span class="set-alb${a.owned ? ' own' : ''}" title="${esc(a.album)}">${a.owned ? imgOrPlaceholder(a.image, a.album) : '<em>?</em>'}</span>`).join('')}</div>
          <p class="set-reward">${x.complete ? esc(t('sets.earned')) : esc(t('sets.reward'))} ${noteIcon(x.reward.platinum ? 'platinum' : 'gold')} 1 ${esc(t(x.reward.platinum ? 'note.platinum' : 'note.gold'))}</p>
        </article>`).join('')}</div>` : `<p class="muted">${esc(t('sets.empty'))}</p>`}
        <div class="rec-cta"><button type="button" class="btn btn-primary" data-rec-tab="shop">🛍️ ${esc(t('rec.toShop'))}</button></div></section>`;
    } else {
      const groups = ['start', 'social', 'minutes', 'streak', 'variety', 'collector', 'recurring'];
      const srcTitle = (s) => {
        const n = s.key.split('-')[1];
        if (s.key.startsWith('min-')) return t('ms.minutesName', { n: fmt(Number(n)) });
        if (s.key.startsWith('streak-')) return t('ms.streakName', { n: fmt(Number(n)) });
        if (s.key.startsWith('artists-')) return t('src.artists', { n: fmt(Number(n)) });
        if (s.key.startsWith('coll-')) return Number(n) === 1 ? t('src.coll1') : t('src.coll', { n: fmt(Number(n)) });
        if (s.key.startsWith('cd-')) return Number(n) === 1 ? t('src.cd1') : t('src.cd', { n: fmt(Number(n)) });
        return t(`src.${s.key}`);
      };
      const srcDesc = (s) => {
        if (s.key === 'week') return t('src.week.d', { n: s.goal });
        if (s.key === 'discover') return t('src.discover.d', { n: s.goal });
        if (s.key === 'bday') return s.birthday ? t('src.bday.d') : t('src.bday.none');
        return I.D[`src.${s.key}.d`] ? t(`src.${s.key}.d`) : '';
      };
      const row = (s) => {
        const prog = s.goal && !s.done ? `<span class="src-bar"><span style="width:${Math.round((s.cur / s.goal) * 100)}%"></span></span><small class="src-prog">${fmt(s.cur)} / ${fmt(s.goal)}</small>` : '';
        const status = s.done
          ? `<span class="src-done" title="${s.at ? esc(dateFmtYear.format(new Date(s.at))) : ''}">✓</span>`
          : '<span class="src-open" aria-hidden="true">○</span>';
        return `<li class="src-row${s.done ? ' done' : ''}">${status}
          <div class="src-main"><b>${esc(srcTitle(s))}</b>${srcDesc(s) ? `<small>${esc(srcDesc(s))}</small>` : ''}${prog}</div>
          <span class="src-reward">${rewardChips(s.reward)}</span></li>`;
      };
      body = `${dailyHTML(d)}<div class="earn-grid">${groups.map((g) => {
          const list = d.sources.filter((s) => s.group === g);
          const done = list.filter((s) => s.done).length;
          return `<section class="card"><header class="card-head"><div><h2>${esc(t(`rec.group.${g}`))}</h2>
            <p class="muted small">${g === 'recurring' ? esc(t('rec.recurringSub')) : esc(t('rec.doneOf', { n: done, m: list.length }))}</p></div></header>
            <ul class="src-list">${list.map(row).join('')}</ul></section>`;
        }).join('')}</div>`;
    }
    el.innerHTML = `
      <section class="card rec-head">
        <div class="rec-head-main">
          <div><h2>💿 ${esc(t('rec.title'))}</h2><p class="muted small">${esc(d.collection.length ? t('rec.countBoth', { n: fmt(records(d).length), m: fmt(cds(d).length) }) : t('rec.subEmpty'))}</p></div>
          ${balanceHTML(d.balance, true)}
        </div>
        <div class="chips rec-tabs">${tabs}</div>
      </section>
      ${body}`;
    afterCabinetRender(el);
    if (rec.tab === 'shop') storeEnter();
    const fresh = d.collection.filter((r) => !recSeen().has(r.id)).length;
    const ct = $('[data-rec-tab="collection"]', el);
    if (ct && fresh && rec.tab !== 'collection') ct.insertAdjacentHTML('beforeend', ` <span class="tab-dot">${fresh}</span>`);
    decoratePanel('records');
    navSync();
  }

  function openRecordsTab(tab) {
    // erst den Bereich wechseln (setzt alles auf Anfang), dann den gewünschten Unter-Reiter öffnen
    if (state.panel !== 'records') {
      showPanel.afterReset = () => { rec.tab = tab; if (tab === 'shop') rec.store = { view: 'room', entered: false }; };
      showPanel('records');
    } else {
      rec.tab = tab;
      renderRecords();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // Autogramm: jeder Künstler hat eine eigene, feste Handschrift (Schrift, Stift, Neigung, Schnörkel)
  const SIGN_FONTS = [
    { fam: 'Sign Marker', size: 30, y: 38 },
    { fam: 'Sign Rock', size: 24, y: 38 },
    { fam: 'Sign Script', size: 46, y: 40 },
    { fam: 'Sign Apple', size: 26, y: 38 },
    { fam: 'Sign Caveat', size: 44, y: 40, weight: 700 },
  ];
  const SIGN_INKS = ['#fff6d5', '#ffffff', '#f2c94c', '#d9dde3', '#111111', '#2a4fd6', '#d3263a'];
  const signHash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function signName(artist) {
    const name = String(artist || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
    if (name.length <= 14) return name;
    const words = name.split(/\s+/);
    if (words.length > 1) {
      const short = words.slice(0, 2).join(' ');
      return short.length <= 14 ? short : `${words[0][0]}. ${words[words.length - 1]}`.slice(0, 16);
    }
    return name;
  }
  function signHTML(artist) {
    const h = signHash(artist);
    const f = SIGN_FONTS[h % SIGN_FONTS.length];
    const ink = SIGN_INKS[(h >>> 4) % SIGN_INKS.length];
    const rot = -12 + ((h >>> 8) % 17);
    const name = signName(artist);
    const len = Math.min(186, 30 + name.length * (f.fam === 'Sign Script' ? 12 : 14));
    const x0 = (200 - len) / 2;
    const flourish = (h >>> 12) % 4;
    const end = x0 + len;
    const swoosh = [
      `M${x0 + 6} 50 C ${x0 + len * 0.35} 58, ${x0 + len * 0.7} 44, ${end + 6} 47`,
      `M${x0 + 10} 52 Q ${x0 + len / 2} 60 ${end - 4} 49 q 6 -4 2 -8`,
      `M${end - 18} 50 c 10 2 18 -4 22 -12`,
      '',
    ][flourish];
    const extra = ['', '', `<text x="${Math.min(196, end + 4)}" y="22" font-family="${f.fam}" font-size="18">★</text>`, `<text x="${Math.min(196, end + 2)}" y="24" font-family="${f.fam}" font-size="15">♥</text>`][(h >>> 16) % 4];
    const dark = ink === '#111111' || ink === '#2a4fd6' || ink === '#d3263a';
    return `<span class="rec-sign${dark ? ' ink-dark' : ''}" aria-hidden="true" style="--sg-ink:${ink};--sg-rot:${rot}deg">
      <svg viewBox="0 0 200 60" preserveAspectRatio="xMidYMid meet"><text x="${x0}" y="${f.y}" font-family="${f.fam}" font-size="${f.size}"${f.weight ? ` font-weight="${f.weight}"` : ''} textLength="${len}" lengthAdjust="spacingAndGlyphs">${esc(name)}</text>${swoosh ? `<path d="${swoosh}" stroke-width="2.2"/>` : ''}${extra}</svg></span>`;
  }

  // Detail einer Platte: rotierende Schallplatte neben der Hülle
  // ---------------------------------------------------------------- Hörprobe beim Öffnen einer Platte/CD
  // Läuft in Schleife, bis man wegklickt. CD → der Song, Platte → Hauptsong des Albums (Server sucht ihn aus).
  // Das Audio wird sofort im Klick gestartet (sonst blockieren Safari/iOS das Abspielen), der Titel kommt nach.
  const recPlayer = { el: null, key: null, fadeT: 0, muted: store.get('rec-muted') === '1' };
  const recSongQuery = (r) => new URLSearchParams({
    kind: r.kind === 'cd' ? 'cd' : 'record', artist: r.artist || '', album: r.album || '', ...(r.album_id ? { album_id: r.album_id } : {}),
  }).toString();

  // Lautstärke-Rampe pro Audio-Element; ein gestopptes Element wird nie wieder lauter
  function recFade(a, to, ms, done) {
    if (to > 0 && a._stopped) return;
    clearInterval(a._fadeT);
    const from = a.volume; const t0 = performance.now();
    a._fadeT = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      try { a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch { /* iOS */ }
      if (k >= 1) { clearInterval(a._fadeT); done?.(); }
    }, 30);
  }

  function recPill(host) {
    if (!host) return null;
    $$('.rp-pill').forEach((p) => p.remove());
    const pill = document.createElement('div');
    pill.className = 'rp-pill loading';
    pill.innerHTML = `<span class="rp-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="rp-t">${esc(t('recplay.loading'))}</span>
      <button type="button" class="rp-mute" data-rp-mute aria-label="${esc(t(recPlayer.muted ? 'story.unmute' : 'story.mute'))}">${recPlayer.muted ? '🔇' : '🔊'}</button>`;
    pill.classList.toggle('muted', recPlayer.muted);
    host.appendChild(pill);
    return pill;
  }

  function playRecordSong(r, host, { retry = false } = {}) {
    if (!r?.artist || !r?.album) return;
    recPlayer.last = { r, host };
    const q = recSongQuery(r) + (retry ? '&fresh=1' : '');
    const pill = recPill(host);
    const same = recPlayer.key === q && recPlayer.el && !recPlayer.el.paused;
    if (!same) {
      stopRecordSong(true);
      recPlayer.key = q;
      const a = new Audio(`/api/records/song/audio?${q}`);
      a.loop = true;
      a.muted = recPlayer.muted;
      try { a.volume = 0; } catch { /* iOS */ }
      recPlayer.el = a;
      a.addEventListener('playing', () => { $('.rp-pill')?.classList.remove('loading', 'paused'); });
      a.addEventListener('error', () => { if (recPlayer.el === a) recNone(); });
      const pr = a.play();
      pr?.then?.(() => { if (a._stopped) { a.pause(); return; } recFade(a, 0.8, 900); }).catch(() => {
        if (a._stopped) return;
        // Autoplay gesperrt → Tippen auf die Anzeige startet
        const p = $('.rp-pill'); if (p) { p.classList.add('paused'); p.dataset.rpPlay = '1'; }
      });
    } else if (pill) pill.classList.remove('loading');
    api(`/api/records/song?${q}`).then((info) => {
      if (recPlayer.key !== q) return;
      const p = $('.rp-pill');
      if (!p) return;
      if (!info?.ok) { recNone(); return; }
      $('.rp-t', p).textContent = `♪ ${info.title}`;
      p.title = `${info.title} · ${info.artist}`;
    }).catch(() => {});
  }

  // Keine Hörprobe: Anzeige mit „Nochmal versuchen“ (z. B. wenn Deezer gerade ausgelastet war)
  function recNone() {
    const p = $('.rp-pill');
    if (!p) return;
    p.classList.add('none');
    p.classList.remove('loading');
    $('.rp-t', p).innerHTML = `${esc(t('recplay.none'))} · <button type="button" class="link-btn inline rp-retry" data-rp-retry>↻ ${esc(t('recplay.retry'))}</button>`;
  }

  function stopRecordSong(immediate = false) {
    $$('.otd-play.on').forEach((x) => x.classList.toggle('on', false));
    const a = recPlayer.el;
    recPlayer.key = null;
    recPlayer.el = null;
    if (!a || a._stopped) return;
    a._stopped = true;
    let ended = false;
    const end = () => { if (ended) return; ended = true; clearInterval(a._fadeT); a.pause(); a.removeAttribute('src'); a.load(); };
    // noch am Laden oder kein weiches Ausblenden gewünscht → sofort aus; sonst kurz ausblenden (mit Sicherheitsnetz)
    if (immediate || reduceMotion || a.paused || a.readyState < 3) { end(); return; }
    recFade(a, 0, 400, end);
    setTimeout(end, 600);
  }

  function bindRecPlayer() {
    document.addEventListener('click', (e) => {
      const m = e.target.closest('[data-rp-mute]');
      if (m) {
        e.stopPropagation();
        recPlayer.muted = !recPlayer.muted;
        store.set('rec-muted', recPlayer.muted ? '1' : '0');
        if (recPlayer.el) recPlayer.el.muted = recPlayer.muted;
        m.textContent = recPlayer.muted ? '🔇' : '🔊';
        m.closest('.rp-pill')?.classList.toggle('muted', recPlayer.muted);
        return;
      }
      if (e.target.closest('[data-rp-retry]')) {
        e.stopPropagation();
        const l = recPlayer.last;
        if (l) { stopRecordSong(true); playRecordSong(l.r, l.host, { retry: true }); }
        return;
      }
      const p = e.target.closest('.rp-pill[data-rp-play]');
      if (p && recPlayer.el) { delete p.dataset.rpPlay; recPlayer.el.play().then(() => recFade(recPlayer.el, 0.8, 600)).catch(() => {}); }
    }, true);
    $('#record-dialog').addEventListener('close', () => { if (!$('.store-lift') && !tt.open) stopRecordSong(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopRecordSong(true); });
    window.addEventListener('pagehide', () => stopRecordSong(true));
    document.addEventListener('freeze', () => stopRecordSong(true));
    window.addEventListener('beforeunload', () => stopRecordSong(true));
  }

  function openRecord(r, { owned = true, isNew = false, friendName = null } = {}) {
    const dlg = $('#record-dialog');
    const variant = variantName(r);
    const isCd = r.kind === 'cd';
    const lack = !owned && rec.data && !rec.data.free ? Math.max(0, r.price.amount - rec.data.balance[r.price.tier]) : 0;
    $('#record-body').innerHTML = `${CLOSE_BTN()}
      <div class="rd-stage r-${r.rarity}${isNew ? ' is-new' : ''}${isCd ? ' is-cd' : ''}">
        <div class="rd-fx"></div>
        ${isNew ? `<p class="rd-new">✨ ${esc(t('rec.newIn'))}</p>` : ''}
        <div class="rd-player">
          <div class="rd-sleeve">${imgOrPlaceholder(r.image, r.album)}${signed(r.rarity) ? signHTML(r.artist) : ''}</div>
          <div class="rd-vinyl r-${r.rarity}" style="--hue:${r.hue ?? 0}">
            ${r.rarity === 'epic' && r.image ? `<img class="rd-picture" src="${esc(r.image)}" alt="" referrerpolicy="no-referrer" />` : ''}
            <span class="rd-label">${r.image ? `<img src="${esc(r.image)}" alt="" referrerpolicy="no-referrer" />` : ''}</span>
          </div>
        </div>
      </div>
      <div class="rd-info">
        ${rarityBadge(r.rarity)} <span class="muted small">${esc(variant)}</span>
        <h2 id="record-title">${esc(r.album)}</h2>
        <p class="rd-artist"><button type="button" class="link-btn inline" data-detail-artist="${esc(r.artist)}">${esc(r.artist)}</button></p>
        ${r.discover || r.price?.discover ? `<p class="rd-discover">✨ ${esc(t('rec.discoverHint'))}</p>` : ''}
        <dl class="sys-list">
          ${friendName ? `<dt>${esc(t('cmp.owner'))}</dt><dd>${esc(friendName)}</dd>` : ''}
          ${owned && r.acquired_at ? `<dt>${esc(t('rec.acquired'))}</dt><dd>${esc(dateFmtYear.format(new Date(r.acquired_at)))}</dd>` : ''}
          ${!r.price?.tier ? '' : `<dt>${esc(t('rec.price'))}</dt><dd>${noteIcon(r.price.tier)} ${fmt(r.price.amount)} ${esc(t(`note.${r.price.tier}`))}${r.price.free ? ` <span class="price-free">· 🎁 ${esc(t(r.price.gift ? 'rec.gotGift' : 'rec.gotFree'))}</span>` : ''}</dd>`}
        </dl>
        <div class="profile-actions">
          ${!owned ? `<button type="button" class="btn btn-primary" data-buy="${esc(r.id)}" ${lack ? 'disabled' : ''}>${rec.data?.free ? `<s>${noteIcon(r.price.tier)} ${fmt(r.price.amount)}</s> 🎁 ${esc(t('rec.free'))}` : `${noteIcon(r.price.tier)} ${fmt(r.price.amount)}`} · ${esc(lack ? t('rec.missing', { n: fmt(lack), tier: t(`note.${r.price.tier}`) }) : t('rec.buy'))}</button>` : ''}
          ${owned ? `<button type="button" class="btn btn-ghost" data-turntable>${isCd ? '💿' : '🎚️'} ${esc(t(isCd ? 'tt.insert' : 'tt.put'))}</button>` : ''}
          ${realAlbum(r.album_id) ? `<a class="btn btn-ghost" href="https://open.spotify.com/${isCd ? 'track' : 'album'}/${esc(r.album_id)}" target="_blank" rel="noopener">${LINK_ICON}<span>${esc(t(isCd ? 'rec.listenTrack' : 'rec.listen'))}</span></a>` : ''}
        </div>
      </div>`;
    if (!dlg.open) dlg.showModal();
    tt.current = r;
    playRecordSong(r, $('#record-body .rd-info'));
    if (isNew) setTimeout(() => confetti($('.rd-fx', dlg), r.rarity === 'mythic' ? 110 : r.rarity === 'legendary' ? 70 : 40), 250);
  }

  // ================================================================ Plattenspieler
  // Eine Platte/CD aus der Sammlung auflegen: Vollbild-Deck, Teller dreht, Tonarm senkt sich, Hörprobe läuft.
  const tt = { open: false, current: null, playing: false };
  function openTurntable(r = tt.current) {
    if (!r) return;
    tt.open = true;
    const isCd = r.kind === 'cd';
    let el = $('#turntable');
    if (!el) { el = document.createElement('div'); el.id = 'turntable'; el.className = 'turntable'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); }
    el.className = `turntable${isCd ? ' is-cd' : ''} r-${r.rarity}`;
    el.innerHTML = `<button type="button" class="tt-close" data-tt-close aria-label="${esc(t('tour.close'))}">✕</button>
      <div class="tt-deck">
        <div class="tt-platter"><div class="tt-disc" style="--hue:${r.hue ?? 0}"><span class="tt-label">${imgOrPlaceholder(r.image, r.album)}</span></div></div>
        ${isCd ? '' : '<div class="tt-arm"><i class="tt-pivot"></i><i class="tt-rod"></i><i class="tt-head"></i></div>'}
        <div class="tt-leds"><i></i><i></i></div>
      </div>
      <div class="tt-info">${rarityBadge(r.rarity)}<h2>${esc(r.album)}</h2><p>${esc(r.artist)}</p><div class="tt-pill-host"></div>
        <button type="button" class="btn btn-primary tt-toggle" data-tt-toggle>⏸ ${esc(t('tt.stop'))}</button></div>`;
    requestAnimationFrame(() => el.classList.add('on'));
    $('#record-dialog')?.open && $('#record-dialog').close();
    setTimeout(() => ttPlay(true), reduceMotion ? 0 : 700);
    // erst nachdem der Platten-Dialog seinen Verlaufsschritt zurückgenommen hat
    setTimeout(() => { if (tt.open) navOverlayOpened('turntable'); }, 450);
  }
  function ttPlay(on) {
    const el = $('#turntable');
    if (!el) return;
    tt.playing = on;
    el.classList.toggle('playing', on);
    $('[data-tt-toggle]', el).innerHTML = on ? `⏸ ${esc(t('tt.stop'))}` : `▶ ${esc(t('tt.play'))}`;
    if (on) playRecordSong(tt.current, $('.tt-pill-host', el)); else stopRecordSong();
  }
  function closeTurntable(viaBack = false) {
    const el = $('#turntable');
    if (!el) return;
    tt.open = false;
    stopRecordSong();
    el.classList.remove('on', 'playing');
    setTimeout(() => el.remove(), 350);
    navOverlayClosed?.('turntable', viaBack === true);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-turntable]')) { openTurntable(); return; }
    if (e.target.closest('[data-tt-close]')) { closeTurntable(); return; }
    if (e.target.closest('[data-tt-toggle]')) { ttPlay(!tt.playing); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tt.open) closeTurntable(); });

  async function buyRecord(id) {
    const d = rec.data;
    const it = [...(d?.shop || []), ...(d?.singles || [])].find((x) => x.id === id);
    if (!it || rec.busy) return;
    if (!d.free && ['epic', 'legendary', 'mythic'].includes(it.rarity) && !confirm(t('rec.confirmBuy', { a: it.album, n: it.price.amount, tier: t(`note.${it.price.tier}`) }))) return;
    rec.busy = true;
    try {
      const r = await postJSON('/api/records/buy', { id });
      await purchaseAnimation(it);
      d.balance = r.balance;
      it.owned = true;
      const owned = { ...r.record, acquired_at: new Date().toISOString() };
      const wasDusty = dustState().dusty;
      d.collection.unshift(owned);
      rec.busy = false;
      if (wasDusty) { rec.dustClearing = true; setTimeout(() => { rec.dustClearing = false; renderRecordsCard(); if (state.panel === 'records') renderRecords(); }, 1600); }
      renderRecordsCard();
      if (state.panel === 'records') renderRecords();
      openRecord(owned, { isNew: true });
      if (r.fresh?.length) setTimeout(() => showNoteToast(r.fresh), 1200);
      setTimeout(loadRecords, 2500); // Quellen & Verlauf aktualisieren (nach den Animationen)
    } catch (err) {
      rec.busy = false;
      toast(errMsg(err), true);
      storePut();
      loadRecords();
    }
  }

  // Kauf: Noten fliegen aus dem Kontostand, „Gekauft“-Stempel, Platte fliegt in die Sammlung
  function flyEl(html, from, to, { dur = 800, cls = '', rot = 0, scaleTo = 0.4, delay = 0 } = {}) {
    if (!from || !to) return Promise.resolve();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = `fly ${cls}`;
    el.innerHTML = html;
    Object.assign(el.style, { left: `${a.left + a.width / 2}px`, top: `${a.top + a.height / 2}px` });
    document.body.appendChild(el);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const lift = Math.min(-60, dy / 2 - 80);
    const anim = el.animate([
      { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.45}px), calc(-50% + ${lift}px)) scale(1.1) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${scaleTo}) rotate(${rot}deg)`, opacity: 0.2 },
    ], { duration: dur, delay, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
    const done = () => el.parentNode && el.parentNode.removeChild(el);
    return anim.finished.then(done, done);
  }

  async function purchaseAnimation(it) {
    if (reduceMotion) { $('.store-lift')?.remove(); return; }
    const lift = $('.store-lift');
    const card = lift ? $('.sl-card', lift) : $(`.shop-item [data-preview="${CSS.escape(it.id)}"]`)?.closest('.shop-item');
    const btn = lift ? $('[data-store-buy]', lift) : card ? $('.si-buy', card) : null;
    const chip = $(`.rec-head [data-note="${it.price.tier}"]`)?.closest('.nb');
    const jobs = [];
    // Noten wandern vom Kontostand zur Platte
    for (let i = 0; i < (rec.data?.free ? 0 : Math.min(it.price.amount, 6)); i++) {
      jobs.push(flyEl(noteIcon(it.price.tier), chip, btn || card, { dur: 650, delay: i * 110, cls: 'fly-note', scaleTo: 0.7 }));
    }
    if (chip) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
    await Promise.all(jobs);
    if (card) {
      card.classList.add('just-bought');
      card.insertAdjacentHTML('beforeend', `<span class="sold-stamp">✓ ${esc(t('rec.bought'))}</span>`);
      confetti($('#fx-layer'), it.rarity === 'mythic' ? 100 : it.rarity === 'legendary' ? 60 : it.rarity === 'common' ? 18 : 34);
      await new Promise((r) => setTimeout(r, 450));
      // Platte fliegt zum Reiter „Sammlung“
      const target = $('[data-rec-tab="collection"]') || $('.rec-head');
      const from = lift ? $('.sl-art', lift) : $('.si-art', card);
      if (lift) $('.sl-art', lift).style.visibility = 'hidden';
      await flyEl(itemArt(it, { size: 'lg' }), from, target, { dur: 850, rot: -25, scaleTo: 0.25, cls: 'fly-rec' });
    }
    lift?.remove();
  }

  async function exchangeNotes(from) {
    try {
      const r = await postJSON('/api/records/exchange', { from });
      rec.data.balance = r.balance;
      renderRecords();
      renderRecordsCard();
      const i = TIERS.indexOf(from);
      toast(t('rec.exchanged', { a: rec.data.exchangeRate, from: t(`note.${from}`), to: t(`note.${TIERS[i + 1]}`) }));
      loadRecords();
    } catch (err) {
      toast(errMsg(err), true);
    }
  }

  // Kleine Einblendung für neu verdiente Noten (nicht blockierend)
  let noteToastTimer;
  function showNoteToast(fresh) {
    const sum = { bronze: 0, silver: 0, gold: 0, platinum: 0 };
    for (const f of fresh) for (const tr of TIERS) sum[tr] += f[tr];
    if (!TIERS.some((tr) => sum[tr] > 0)) return;
    const el = $('#note-toast');
    const label = (k) => {
      const base = k.split(':')[0];
      const n = k.split('-')[1];
      if (k.startsWith('min-')) return t('ms.minutesName', { n: fmt(Number(n)) });
      if (k.startsWith('streak-')) return t('ms.streakName', { n: fmt(Number(n)) });
      if (k.startsWith('artists-')) return t('src.artists', { n: fmt(Number(n)) });
      if (k.startsWith('coll-')) return Number(n) === 1 ? t('src.coll1') : t('src.coll', { n: fmt(Number(n)) });
      if (k.startsWith('cd-')) return Number(n) === 1 ? t('src.cd1') : t('src.cd', { n: fmt(Number(n)) });
      return t(`src.${base}`);
    };
    el.innerHTML = `<div class="nt-coins" aria-hidden="true">${TIERS.filter((tr) => sum[tr]).map((tr, i) => noteIcon(tr, 'fly').replace('class="note', `style="--i:${i}" class="note`)).join('')}</div>
      <div class="nt-text"><b>${esc(t('rec.earned'))}</b><span>${esc(fresh.length === 1 ? label(fresh[0].key) : t('rec.earnedMany', { n: fresh.length }))}</span>
      <span class="src-reward">${rewardChips(sum)}</span></div>
      <button type="button" class="btn btn-ghost btn-xs" data-records-tab="earn">${esc(t('rec.view'))}</button>
      <button type="button" class="fest-close" data-note-toast-close aria-label="${esc(t('tour.close'))}">✕</button>`;
    el.hidden = false;
    el.classList.remove('in');
    void el.offsetWidth;
    el.classList.add('in');
    clearTimeout(noteToastTimer);
    noteToastTimer = setTimeout(() => { el.hidden = true; }, 9000);
  }

  function bindRecords() {
    document.addEventListener('click', (e) => {
      const tb = e.target.closest('[data-records-tab]');
      if (tb) { $('#note-toast').hidden = true; openRecordsTab(tb.dataset.recordsTab); return; }
      const sp = e.target.closest('[data-shop-page]');
      if (sp) {
        const apply = () => { rec.shopPage = sp.dataset.shopPage; rec.tab = 'shop'; rec.store = { view: sp.dataset.shopPage === 'cd' ? 'cds' : 'records', entered: true }; };
        if (state.panel !== 'records') { showPanel.afterReset = apply; showPanel('records'); } else { apply(); renderRecords(); }
        return;
      }
      const fs = e.target.closest('#free-shop-switch');
      if (fs) { toggleFreeShop(); return; }
      const rt = e.target.closest('[data-rec-tab]');
      if (rt) {
        studioStopAudio();
        stopRecordSong(true);
        if (rt.dataset.recTab === 'shop' && rec.tab !== 'shop') { rec.store = { view: 'room', entered: false }; rec.studio.mode = null; } // Tür geht wieder auf
        rec.tab = rt.dataset.recTab; renderRecords(); return;
      }
      const sg = e.target.closest('[data-store-go]');
      if (sg) { storeGo(sg.dataset.storeGo); return; }
      const si = e.target.closest('[data-store-item]');
      if (si) { storePick(si.dataset.storeItem); return; }
      if (e.target.closest('[data-store-put]')) { storePut(); return; }
      const sb = e.target.closest('[data-store-buy]');
      if (sb) { sb.disabled = true; buyRecord(sb.dataset.storeBuy); return; }
      const sdt = e.target.closest('[data-store-detail]');
      if (sdt) {
        const it = [...(rec.data?.shop || []), ...(rec.data?.singles || [])].find((x) => x.id === sdt.dataset.storeDetail);
        $('.store-lift')?.remove(); $$('.stb-item.lifted').forEach((x) => x.classList.remove('lifted'));
        if (it) openRecord(rec.data.collection.find((x) => x.id === it.id) || it, { owned: it.owned });
        return;
      }
      const rf = e.target.closest('[data-rec-filter]');
      if (rf) { rec.filter = rf.dataset.recFilter; renderRecords(); return; }
      const rb = e.target.closest('[data-record]');
      if (rb) {
        const r = rec.data?.collection.find((x) => x.id === rb.dataset.record);
        if (r) { markRecSeen(r.id); rb.classList.remove('is-new'); $('.new-tag', rb)?.remove(); openRecord(r); }
        return;
      }
      const pv = e.target.closest('[data-preview]');
      if (pv) {
        const it = [...(rec.data?.shop || []), ...(rec.data?.singles || [])].find((x) => x.id === pv.dataset.preview);
        if (it) openRecord(rec.data.collection.find((x) => x.id === it.id) || it, { owned: it.owned });
        return;
      }
      const by = e.target.closest('[data-buy]');
      if (by) { $('#record-dialog').close(); buyRecord(by.dataset.buy); return; }
      const qz = e.target.closest('[data-quiz]');
      if (qz) { answerQuiz(qz.dataset.quiz); return; }
      const ex = e.target.closest('[data-exchange]');
      if (ex) { exchangeNotes(ex.dataset.exchange); return; }
      if (e.target.closest('[data-note-toast-close]')) { $('#note-toast').hidden = true; }
    });
    const dlg = $('#record-dialog');
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('.store-lift')) storePut(); });
    watchEggs();
    document.addEventListener('click', (e) => {
      const eg = e.target.closest('[data-egg]');
      if (eg) { e.stopPropagation(); e.preventDefault(); openEgg(eg); }
    }, true);
  }

  // ================================================================ Start
  document.addEventListener('DOMContentLoaded', () => {
    I.apply();
    setupChartDefaults();
    setupTabs();
    segmented($('#range-control'), 'range', state.range, (v) => { state.range = v; loadDashboard(); });
    segmented($('#timeline-mode'), 'mode', state.timelineMode, (v) => { state.timelineMode = v; renderTimeline(); });
    segmented($('#trend-mode'), 'mode', state.trendMode, (v) => { state.trendMode = v; renderTrends(); });
    segmented($('#rank-kind'), 'kind', state.rankKind, (v) => { state.rankKind = v; loadRanking(); });
    segmented($('#rank-range'), 'range', state.rankRange, (v) => { state.rankRange = v; loadRanking(); });
    $('#sync-btn').addEventListener('click', runSync);
    $('#profile-btn').addEventListener('click', () => showPanel(state.panel === 'profile' ? 'overview' : 'profile'));
    bindHeatTooltip();
    bindImport();
    bindTour();
    document.addEventListener('click', (e) => {
      const cd = e.target.closest('[data-close-dialog]');
      if (cd) { cd.closest('dialog')?.close(); return; }
      const npc = e.target.closest('[data-np]');
      if (npc) { npControl(npc.dataset.np); return; }
      if (e.target.closest('[data-stage]')) { openStage(); return; }
      const dtr = e.target.closest('[data-detail-track]');
      if (dtr) { openDetail('track', dtr.dataset.detailTrack); return; }
      const dar = e.target.closest('[data-detail-artist]');
      if (dar) { openDetail('artist', dar.dataset.detailArtist); return; }
      if (e.target.closest('[data-story-start]')) { openStory(); return; }
      if (e.target.closest('[data-wrapped-story]')) { playWrappedStory(); return; }
      const op = e.target.closest('[data-otd-play]');
      if (op) { playTrackPreview(op.dataset.otdPlay, op); return; }
      const wy = e.target.closest('[data-wrapped-year]');
      if (wy) { loadWrapped(Number(wy.dataset.wrappedYear)); return; }
      const pd = e.target.closest('[data-promo-dismiss]');
      if (pd) { store.set(pd.dataset.promoDismiss, '1'); $('#wrapped-promo').hidden = true; renderWrappedEntry(); return; }
      const cmp = e.target.closest('[data-compare]');
      if (cmp) {
        fr.compare = null;
        loadCompare(Number(cmp.dataset.compare));
        setTimeout(() => $('#compare').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 60);
        return;
      }
      const cr = e.target.closest('[data-cmp-range]');
      if (cr) { fr.compareRange = cr.dataset.cmpRange; loadCompare(fr.compareId); return; }
      const fa = e.target.closest('[data-friend-act]');
      if (fa) { friendAction(fa.dataset.friendAct, Number(fa.dataset.id)); return; }
      const plr = e.target.closest('[data-pl-range]');
      if (plr) { pl.name = $('#pl-name')?.value ?? pl.name; pl.range = plr.dataset.plRange; renderPlaylistDialog(pl.recent); return; }
      const pls = e.target.closest('[data-pl-size]');
      if (pls) { pl.name = $('#pl-name')?.value ?? pl.name; pl.size = Number(pls.dataset.plSize); renderPlaylistDialog(pl.recent); return; }
      const pla = e.target.closest('[data-pl]');
      if (pla) {
        if (pla.dataset.pl === 'create') createPlaylist();
        else { pl.result = null; pl.nameEdited = false; renderPlaylistDialog(pl.recent); }
        return;
      }
      const tog = e.target.closest('[data-toggle-day]');
      if (tog) {
        const day = tog.dataset.toggleDay;
        if (history.open.has(day)) history.open.delete(day); else history.open.add(day);
        renderHistory();
        if (!history.open.has(day)) document.querySelector(`[data-day="${day}"]`)?.scrollIntoView({ block: 'nearest' });
        return;
      }
      const lc = e.target.closest('[data-load-covers]');
      if (lc) {
        lc.disabled = true;
        postJSON('/api/covers/load', {}).then(() => {
          toast(t('covers.started'));
          lc.outerHTML = `<span class="covers-busy">${esc(t('covers.loading'))}</span>`;
          // Fortschritt sichtbar machen: Status nach und nach neu laden
          let n = 0;
          const tick = setInterval(async () => {
            n++;
            try { const s = await loadStatus(); if (!s.covers?.loading || n > 40) { clearInterval(tick); refreshAll?.(); } } catch { clearInterval(tick); }
          }, 15000);
        }).catch((err) => { lc.disabled = false; toast(errMsg(err), true); });
        return;
      }
      const go = e.target.closest('[data-goto]');
      if (go) {
        e.preventDefault();
        showPanel(go.dataset.goto);
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        return;
      }
      const th = e.target.closest('[data-theme-mode]');
      if (th) { chooseTheme(th.dataset.themeMode); return; }
      const lb = e.target.closest('[data-lang]');
      if (lb) { chooseLang(lb.dataset.lang); return; }
      const sq = e.target.closest('[data-season-date]');
      if (sq) { previewDate(`${new Date().getFullYear()}-${sq.dataset.seasonDate}`, { forceSeason: true }); return; }
      const et = e.target.closest('[data-event-test]');
      if (et) { testEvent(et.dataset.eventTest); return; }
      const fd = e.target.closest('[data-fest-dismiss]');
      if (fd) { store.set(fd.dataset.festDismiss, '1'); $('#fest-ribbon').hidden = true; return; }
      const b = e.target.closest('[data-action]');
      if (b) ({ password: changePassword, disconnect: disconnectSpotify, delete: deleteAccount })[b.dataset.action]?.();
    });
    $('#festive-switch').addEventListener('click', toggleFestive);
    bindNews();
    bindSelectMenus();
    bindAvatar();
    bindBottomNav();
    $('#admin-link')?.addEventListener('click', () => showPanel('admin'));
    bindRecPlayer();
    bindStudio();
    document.addEventListener('visibilitychange', () => { if (document.hidden) studioStopAudio(); });
    $('#glass-switch').addEventListener('click', toggleGlass);
    bindSearch();
    bindStory();
    bindFriends();
    bindBackup();
    bindRecords();
    $('#playlist-btn').addEventListener('click', openPlaylistDialog);
    $('#privacy-accept').addEventListener('click', acceptPrivacy);
    $('#scope-dismiss').addEventListener('click', () => { store.set('scope-dismiss', String(Date.now() + 7 * 864e5)); renderNotices(); });
    ['#detail-dialog', '#playlist-dialog', '#milestone-dialog'].forEach((sel) => {
      const dlg = $(sel);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    });
    $('#birthday-save').addEventListener('click', () => saveBirthday($('#birthday-input').value));
    $('#birthday-clear').addEventListener('click', () => saveBirthday(''));
    $('#admin-refresh').addEventListener('click', loadAdmin);
    $('#admin-users').addEventListener('click', adminAction);
    $('#admin-search').addEventListener('input', renderAdminUsers);
    $('#history-more').addEventListener('click', () => loadHistory(false));
    $('#season-date').addEventListener('change', (e) => { if (e.target.value) previewDate(e.target.value); });
    $('#season-reset').addEventListener('click', () => { T.setSeasonDate(null); renderThemeSettings(); updateFestive(); });
    renderThemeSettings();
    renderLangPicker();
    bindPullToRefresh();
    bindPlaylists();
    bindGlobalSearch();
    bindConcerts();
    $('#night-btn')?.addEventListener('click', openNight);
    bindPush();
    loadPush();
    offline.render();
    bindOffscreenPause();
    bindAutoHideTopbar();
    const justConnected = handleQueryFlags();
    bindBackButton();
    refreshAll();
    // Nach dem Verbinden läuft der erste Sync im Hintergrund – kurz danach neu laden.
    if (justConnected) setTimeout(refreshAll, 6000);
    // Schwaches Netz: Frische Daten sind im Hintergrund angekommen → still neu laden (höchstens alle 45 s)
    let freshAt = 0;
    navigator.serviceWorker?.addEventListener('message', (e) => {
      if (e.data?.type !== 'fresh' || !offline.cached || Date.now() - freshAt < 45_000 || document.hidden) return;
      freshAt = Date.now();
      refreshAll();
    });
    // Alle 5 Minuten im Hintergrund auffrischen, wenn der Tab sichtbar ist.
    setInterval(() => { if (document.visibilityState === 'visible' && !['admin', 'profile'].includes(state.panel)) refreshAll(); }, 5 * 60_000);
  });
})();
