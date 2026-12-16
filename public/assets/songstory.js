/* Spotlfy – Song der Woche als Story: wie der meistgehörte Song der Woche entstand (Entstehung, Samples,
   Credits, Geschichte und Bedeutung). Dunkles Spotlfy-Design; Farben kommen aus dem Cover des Songs,
   das Cover pulsiert zur Hörprobe, darunter ein Equalizer aus der echten Lautstärke der Hörprobe. */
(() => {
  'use strict';
  const I = window.SpotlfyI18n;
  const t = (k, v) => I.t(k, v);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const img = (u) => (u && /^https:\/\//.test(u) ? `/img/cover?u=${encodeURIComponent(u)}` : u || '');
  const EMO = { calendar: '📅', disc: '💿', studio: '🎛️', mic: '🎙️', hourglass: '⏳', repeat: '🔁', sliders: '🎚️', globe: '🌍', books: '📚',
    quote: '💬', trophy: '🏆', loop: '↺', headphones: '🎧', clock: '🕰️', play: '▶', mute: '🔇', speaker: '🔊' };
  const ic = (n) => (EMO[n] ? `<span class="sos-emo" aria-hidden="true">${EMO[n]}</span>` : '');
  const ICON = { release: 'calendar', album: 'disc', studio: 'studio', recorded: 'mic', first: 'hourglass', total: 'repeat', genre: 'sliders', country: 'globe' };

  const css = `
  .sos-entry{position:relative;display:flex;gap:16px;align-items:center;cursor:pointer;margin:-16px;padding:16px;border-radius:inherit;overflow:hidden;isolation:isolate}
  .sos-entry::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(120% 140% at 0% 50%,rgb(var(--sc) / .38),transparent 62%)}
  .sos-entry .sos-ecover{width:84px;height:84px;flex:none;border-radius:16px;object-fit:cover;background:rgb(var(--sc));box-shadow:0 10px 28px -6px rgb(var(--sc) / .7)}
  .sos-entry .sos-ek{font-size:.68rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:rgb(var(--sc-l))}
  .sos-entry h3{margin:4px 0 3px;font:700 1.12rem/1.15 'Stage Display',Inter,sans-serif;letter-spacing:-.01em}
  .sos-entry p{margin:0}
  .sos-entry .sos-go{margin-left:auto;flex:none;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:rgb(var(--sc-l));color:#0a0c0b;box-shadow:0 6px 20px -4px rgb(var(--sc) / .8);transition:transform .2s}
  .sos-entry:hover .sos-go{transform:scale(1.07)}
  .sos-entry .sos-go svg{width:20px;height:20px;fill:currentColor;margin-left:2px}
  dialog.sos{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#0a0c0b;color:#f2f4f2;overflow:hidden}
  dialog.sos::backdrop{background:#000}
  .sos-bg{position:absolute;inset:-12%;background-size:cover;background-position:center;filter:blur(60px) saturate(1.5) brightness(.45);transform:scale(1.1);transition:background-image .6s}
  .sos-bg::after{content:"";position:absolute;inset:0;background:radial-gradient(90% 60% at 50% 30%,rgb(var(--sc) / .35),transparent 70%),linear-gradient(180deg,rgb(10 12 11/.2),#0a0c0b 85%)}
  .sos-wrap{position:absolute;inset:0;display:flex;flex-direction:column;max-width:520px;margin:0 auto;padding:max(14px,env(safe-area-inset-top)) 20px max(16px,env(safe-area-inset-bottom))}
  .sos-bars{display:flex;gap:5px}
  .sos-bars b{flex:1;height:4px;border-radius:4px;background:rgb(255 255 255/.16);overflow:hidden}
  .sos-bars b i{display:block;height:100%;width:0;border-radius:4px;background:rgb(var(--sc-l))}
  .sos-top{display:flex;align-items:center;gap:10px;margin-top:12px}
  .sos-top .sos-th{width:34px;height:34px;border-radius:9px;object-fit:cover;background:rgb(var(--sc))}
  .sos-top .sos-hd{display:flex;flex-direction:column;min-width:0;font-size:.74rem;line-height:1.25}
  .sos-top .sos-hd b{font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sos-top .sos-hd span{color:rgb(255 255 255/.6)}
  .sos-ib{margin-left:auto;display:flex;gap:8px}
  .sos-ib button{width:38px;height:38px;border-radius:50%;border:1px solid rgb(255 255 255/.14);background:rgb(255 255 255/.08);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:#fff;font-size:1rem;cursor:pointer;display:grid;place-items:center}
  .sos-stage{flex:1;min-height:0;display:flex;flex-direction:column;position:relative}
  .sos-body{flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0;padding:10px 0 6px;gap:14px}
  .sos-k{font-size:.7rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:rgb(var(--sc-l));margin:0}
  .sos-body h2{font:800 clamp(1.7rem,8.4vw,2.6rem)/1.02 'Stage Display',Inter,sans-serif;letter-spacing:-.03em;margin:0;color:#fff;text-wrap:balance}
  .sos-sub{font-size:.95rem;color:rgb(255 255 255/.72);margin:-6px 0 0}
  .sos-sub b{color:#fff;font-weight:700}
  .sos-cov{position:relative;align-self:center;width:min(62vw,280px);aspect-ratio:1;border-radius:26px;overflow:hidden;background:rgb(var(--sc));box-shadow:0 24px 60px -12px rgb(var(--sc) / .75),0 0 0 1px rgb(255 255 255/.08);transform:scale(calc(1 + var(--lv,0) * .045));transition:transform .08s linear}
  .sos-cov img{width:100%;height:100%;object-fit:cover;display:block}
  .sos-cov.sm{width:min(40vw,170px);border-radius:20px}
  .sos-pair{display:flex;align-items:center;justify-content:center;gap:0;position:relative;margin:6px 0}
  .sos-pair .sos-cov{width:min(38vw,170px);border-radius:20px}
  .sos-pair .sos-cov:first-child{transform:rotate(-6deg) translateX(14px);opacity:.85;z-index:0;--lv:0}
  .sos-pair .sos-cov:last-child{transform:rotate(5deg) translateX(-14px) scale(calc(1 + var(--lv,0) * .05));z-index:1}
  .sos-pair i{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%);width:48px;height:48px;border-radius:50%;background:rgb(var(--sc-l));color:#0a0c0b;display:grid;place-items:center;font-style:normal;box-shadow:0 6px 18px rgb(0 0 0/.4)}
  .sos-fan{display:flex;justify-content:center;margin:8px 0;height:min(36vw,160px)}
  .sos-fan .sos-cov{width:min(32vw,140px);border-radius:16px;margin:0 -18px;transform:rotate(var(--r)) translateY(var(--y))}
  .sos-eq{display:block;width:100%;height:58px}
  .sos-eq.tall{height:120px}
  .sos-big-ic{width:64px;height:64px;border-radius:20px;display:grid;place-items:center;background:rgb(var(--sc) / .25);border:1px solid rgb(var(--sc-l) / .35);color:rgb(var(--sc-l));font-size:30px;--accent:rgb(var(--sc-l))}
  .sos-big{font:800 clamp(3rem,16vw,5rem)/1 'Stage Display',Inter,sans-serif;color:rgb(var(--sc-l));margin:0;letter-spacing:-.03em}
  .sos-tile .sos-emo{margin-right:5px}
  .sos-pair i .sos-emo{font-size:1.3rem;font-weight:900}
  .sos-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .sos-tile{padding:12px 14px;border-radius:18px;background:rgb(255 255 255/.07);border:1px solid rgb(255 255 255/.1);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
  .sos-tile span{display:block;font-size:.7rem;color:rgb(255 255 255/.6);margin-bottom:4px}
  .sos-tile b{font-size:.9rem;line-height:1.25;color:#fff;display:block}
  .sos-quote{position:relative;padding:18px 18px 16px 20px;border-radius:22px;background:rgb(255 255 255/.07);border:1px solid rgb(255 255 255/.1);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);overflow:auto;max-height:44vh}
  .sos-quote p{margin:0;font-size:1rem;line-height:1.55;color:rgb(255 255 255/.92)}
  .sos-src{font-size:.68rem;color:rgb(255 255 255/.45);margin:0}
  .sos-chips{display:flex;flex-direction:column;gap:12px}
  .sos-chips div span{display:block;font-size:.7rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:rgb(255 255 255/.55);margin-bottom:6px}
  .sos-chips em{display:inline-flex;align-items:center;gap:6px;font-style:normal;font-size:.88rem;font-weight:600;padding:7px 12px;margin:0 6px 6px 0;border-radius:999px;background:rgb(var(--sc) / .22);border:1px solid rgb(var(--sc-l) / .35);color:#fff}
  .sos-chips em::before{content:"";width:7px;height:7px;border-radius:50%;background:rgb(var(--sc-l))}
  .sos-stat{display:flex;gap:10px}
  .sos-stat div{flex:1;text-align:center;padding:12px 6px;border-radius:18px;background:rgb(255 255 255/.07);border:1px solid rgb(255 255 255/.1)}
  .sos-stat b{display:block;font:800 1.6rem/1 'Stage Display',Inter,sans-serif;color:rgb(var(--sc-l))}
  .sos-stat span{font-size:.72rem;color:rgb(255 255 255/.6)}
  .sos-links{display:flex;gap:10px;flex-wrap:wrap;position:relative;z-index:3}
  .sos-links a{flex:1;text-align:center;font-size:.88rem;padding:12px 14px;border-radius:999px;background:rgb(var(--sc-l));color:#0a0c0b;text-decoration:none;font-weight:700}
  .sos-links a.g{background:rgb(255 255 255/.1);color:#fff;border:1px solid rgb(255 255 255/.16)}
  .sos-tap{position:absolute;top:120px;bottom:90px;width:32%;z-index:2;background:none;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .sos-tap.l{left:0}.sos-tap.r{right:0}
  .sos-in>*{animation:sos-up .55s cubic-bezier(.2,.8,.2,1) both}
  .sos-in>*:nth-child(2){animation-delay:.06s}.sos-in>*:nth-child(3){animation-delay:.12s}.sos-in>*:nth-child(4){animation-delay:.18s}.sos-in>*:nth-child(5){animation-delay:.24s}
  @keyframes sos-up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.sos-in>*{animation:none}.sos-cov{transform:none!important}}`;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));

  // ---------------------------------------------------------------- Farbe aus dem Cover
  const colorCache = new Map();
  function coverColor(url) {
    if (!url) return Promise.resolve(null);
    if (colorCache.has(url)) return colorCache.get(url);
    const p = new Promise((res) => {
      const im = new Image();
      im.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 24;
          const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 24, 24);
          const d = g.getImageData(0, 0, 24, 24).data;
          let r = 0; let gg = 0; let b = 0; let w = 0;
          for (let i = 0; i < d.length; i += 4) {
            const mx = Math.max(d[i], d[i + 1], d[i + 2]); const mn = Math.min(d[i], d[i + 1], d[i + 2]);
            const k = ((mx - mn) / 255) ** 2 * (mx > 40 ? 1 : 0.1) + 0.01;
            r += d[i] * k; gg += d[i + 1] * k; b += d[i + 2] * k; w += k;
          }
          res([r / w, gg / w, b / w]);
        } catch { res(null); }
      };
      im.onerror = () => res(null);
      im.src = img(url);
    });
    colorCache.set(url, p);
    return p;
  }
  // kräftig machen: Sättigung hoch, Helligkeit für dunklen Hintergrund passend
  function vivid(rgb, light) {
    const [r, g, b] = rgb.map((v) => v / 255);
    const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); let h = 0;
    if (mx !== mn) { const dd = mx - mn; h = mx === r ? ((g - b) / dd + (g < b ? 6 : 0)) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h /= 6; }
    const s = mx === mn ? 0 : 0.85; const l = light;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q;
    const f = (tt) => { tt = (tt + 1) % 1; return tt < 1 / 6 ? p + (q - p) * 6 * tt : tt < 0.5 ? q : tt < 2 / 3 ? p + (q - p) * (2 / 3 - tt) * 6 : p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255)).join(' ');
  }
  async function applyColor(el, url) {
    const c = (await coverColor(url)) || [30, 215, 96];
    el.style.setProperty('--sc', vivid(c, 0.42));
    el.style.setProperty('--sc-l', vivid(c, 0.66));
  }

  // ---------------------------------------------------------------- Audio: Wiedergabe, Pegel, Equalizer
  const player = { el: new Audio(), src: '', muted: false, an: null, buf: null };
  player.el.preload = 'auto';
  let actx = null;
  function ensureAnalyser() {
    if (player.an) return;
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      const srcNode = actx.createMediaElementSource(player.el);
      player.an = actx.createAnalyser(); player.an.fftSize = 256; player.an.smoothingTimeConstant = 0.78;
      srcNode.connect(player.an); player.an.connect(actx.destination);
      player.buf = new Uint8Array(player.an.frequencyBinCount);
    } catch { player.an = null; }
  }
  function play(src) {
    if (!src) { player.el.pause(); player.src = ''; return; }
    if (player.src !== src) { player.src = src; player.el.src = src; }
    player.el.muted = player.muted;
    actx?.resume?.().catch(() => {});
    player.el.play().catch(() => {});
  }
  const levels = new Float32Array(40);
  function readLevels(tt) {
    const live = player.an && !player.el.paused && !player.muted;
    if (live) player.an.getByteFrequencyData(player.buf);
    let sum = 0;
    for (let i = 0; i < levels.length; i++) {
      const v = live ? player.buf[Math.floor(2 + i * 1.6)] / 255 : 0.3 + 0.32 * Math.abs(Math.sin(tt / 420 + i * 0.55) * Math.cos(tt / 1300 + i * 0.21));
      levels[i] += (v - levels[i]) * 0.35; sum += levels[i];
    }
    return sum / levels.length;
  }
  function drawEq(cv, progress) {
    const dpr = window.devicePixelRatio || 1; const w = cv.clientWidth; const h = cv.clientHeight;
    if (!w) return;
    if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const css = getComputedStyle(cv); const c1 = `rgb(${css.getPropertyValue('--sc-l').trim() || '30 215 96'})`;
    const n = levels.length; const gap = 4; const bw = (w - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const bh = Math.max(bw, levels[i] * h);
      g.globalAlpha = i / n <= progress ? 1 : 0.28;
      g.fillStyle = c1;
      g.beginPath(); g.roundRect(i * (bw + gap), h - bh, bw, bh, bw / 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- Daten + Startkarte
  let data = null;
  async function load() {
    const el = document.getElementById('sos-card');
    if (!el) return;
    try {
      const r = await fetch(`/api/song-story?lang=${encodeURIComponent(document.documentElement.lang || 'de')}`, { credentials: 'same-origin' });
      data = r.ok ? await r.json() : null;
    } catch { data = null; }
    if (!data?.available) { el.hidden = true; return; }
    const tr = data.track;
    el.hidden = false;
    el.innerHTML = `<div class="sos-entry" role="button" tabindex="0" aria-label="${esc(t('sos.open'))}">
      ${tr.image ? `<img class="sos-ecover" src="${esc(img(tr.image))}" alt="" loading="lazy">` : '<div class="sos-ecover"></div>'}
      <div><span class="sos-ek">${esc(kicker(data))}</span><h3>${esc(tr.name)}</h3>
        <p class="muted small">${esc((tr.artists || []).join(', '))} · ${esc(t('sos.plays', { n: data.plays }))}</p></div>
      <span class="sos-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></div>`;
    applyColor(el, tr.image);
    const go = el.querySelector('.sos-entry');
    go.addEventListener('click', open);
    go.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  }

  // ---------------------------------------------------------------- Kapitel
  const fmtDate = (d) => {
    if (!d) return null;
    if (/^\d{4}$/.test(d)) return d;
    const x = new Date(d.length === 7 ? `${d}-01T12:00:00Z` : d.length === 10 ? `${d}T12:00:00Z` : d);
    return Number.isNaN(x.getTime()) ? d : new Intl.DateTimeFormat(I.locale, d.length === 7 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' }).format(x);
  };
  // Text in Häppchen: höchstens ~max Zeichen, an Satzgrenzen
  const chunks = (txt, max) => {
    const parts = String(txt || '').replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+(\s|$)/g) || [txt];
    const out = []; let cur = '';
    for (const p of parts) { if ((cur + p).length > max && cur) { out.push(cur.trim()); cur = ''; } cur += p; }
    if (cur.trim()) out.push(cur.trim());
    return out.map((c) => (c.length > max + 70 ? `${c.slice(0, max).replace(/\s\S*$/, '')} …` : c));
  };
  // Abwechslung: je Song und Folie eine andere Formulierung (stabil für denselben Song)
  const hash = (x) => { let h = 2166136261; for (const c of String(x)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const pick = (key, n, vars) => t(`${key}.${1 + (hash(`${data?.track?.id}|${key}`) % n)}`, vars);
  const gname = (g) => (I.D[`genre.${g}`] ? t(`genre.${g}`) : g);
  const country = (c) => { try { return new Intl.DisplayNames([I.locale], { type: 'region' }).of(c); } catch { return c; } };
  const dayName = (dow) => new Intl.DateTimeFormat(I.locale, { weekday: 'long' }).format(new Date(Date.UTC(2024, 0, dow))); // 2024-01-01 = Montag
  // „gestern“ – oder das Datum, wenn gestern nichts lief
  const kicker = (d) => (d?.yesterday || !d?.day ? t('sos.kicker') : t('sos.kickerDay', { date: new Intl.DateTimeFormat(I.locale, { day: 'numeric', month: 'long' }).format(new Date(`${d.day}T12:00:00Z`)) }));
  const ROLE_ORDER = ['writer', 'composer', 'lyricist', 'producer', 'vocals', 'instrument', 'programming', 'arranger', 'engineer', 'mix', 'mastering'];
  const STORY_ORDER = ['background', 'recording', 'composition', 'meaning', 'release', 'reception'];

  // 5–8 Folien: Anfang und Ende fest, dazwischen nach Wichtigkeit, dann in Erzählreihenfolge
  function slides(d) {
    const tr = d.track; const artist = (tr.artists || []).join(', '); const me = { ...(d.me || {}) };
    if (me.genre) me.genre = gname(me.genre);
    const main = `/api/preview/${encodeURIComponent(tr.id)}?n=${encodeURIComponent(tr.name)}&a=${encodeURIComponent(tr.artists?.[0] || '')}`;
    const pool = []; // { pri, ord, slide }
    const add = (pri, ord, slide) => pool.push({ pri, ord, slide: { src: main, cover: tr.image, ...slide } });

    const facts = [['release', fmtDate(tr.release)], ['album', tr.album], ['studio', d.studio], ['recorded', fmtDate(d.recorded)]].filter(([, v]) => v);
    const intro = d.wiki?.sections?.find((s) => s.kind === 'intro');
    const introParts = intro ? chunks(intro.text, 170) : [];
    if (facts.length >= 2) add(2, 10, { kind: 'facts', label: pick('sos.k.facts', 3), title: pick('sos.t.facts', 3), facts, text: introParts[0] || null });
    else if (introParts[0]) add(2, 10, { kind: 'wiki', icon: 'books', label: pick('sos.k.facts', 3), title: pick('sos.t.intro', 3), text: introParts[0] });

    const secs = (d.wiki?.sections || []).filter((s) => s.kind !== 'intro').sort((a, b) => STORY_ORDER.indexOf(a.kind) - STORY_ORDER.indexOf(b.kind));
    const SEC_ICON = { background: 'hourglass', recording: 'studio', composition: 'sliders', meaning: 'quote', release: 'disc', reception: 'trophy' };
    secs.forEach((s, i) => {
      const parts = chunks(s.text, 180);
      add(1, 20 + i * 2, { kind: 'wiki', icon: SEC_ICON[s.kind], label: t(`sos.k.${s.kind}`), title: pick(`sos.t.${s.kind}`, 3), text: parts[0] });
      if (parts[1]) add(5, 21 + i * 2, { kind: 'wiki', icon: SEC_ICON[s.kind], label: t(`sos.k.${s.kind}`), title: pick('sos.t.more', 3), text: parts[1] });
    });
    if (introParts[1]) add(6, 11, { kind: 'wiki', icon: 'books', label: pick('sos.k.facts', 3), title: pick('sos.t.intro', 3), text: introParts[1] });

    d.samples.slice(0, 3).forEach((s, i) => {
      const interp = s.kind === 'interpolation';
      const how = s.how && (document.documentElement.lang || 'de').startsWith(/„/.test(s.how) ? 'de' : 'en') ? chunks(s.how, 150)[0] : null;
      add(i ? 3 : 1, 40 + i, { kind: 'sample', src: s.deezer ? `/api/song-story/sample/${s.deezer}` : main, cover: s.cover || tr.image, pair: [tr.image, s.cover],
        label: t(interp ? 'sos.k.interp' : 'sos.k.sample'), title: s.title, sub: `<b>${esc(s.artist || '')}</b>${s.year ? ` · ${s.year}` : ''}`,
        text: how || (interp ? t('sos.interpText', { song: tr.name, sample: s.title }) : pick('sos.sampleText', 3, { song: tr.name, sample: s.title, year: s.year || '' })) });
    });
    if (d.samples.length > 1) add(4, 45, { kind: 'all', label: t('sos.k.all'), title: t('sos.t.all', { n: d.samples.length + 1 }), covers: [tr.image, ...d.samples.map((s) => s.cover)] });

    const roles = [];
    for (const c of [...d.credits].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))) {
      let r = roles.find((x) => x.role === c.role); if (!r) { r = { role: c.role, names: [] }; roles.push(r); }
      if (r.names.length < 4) r.names.push(c.detail && c.role === 'instrument' ? `${c.name} · ${c.detail}` : c.name);
    }
    if (roles.length) add(2, 50, { kind: 'credits', label: t('sos.k.credits'), title: pick('sos.t.credits', 3), roles: roles.slice(0, 5), text: roles.length === 1 && roles[0].names.length === 1 ? null : pick('sos.creditsText', 3, { n: d.credits.length }) });

    if (me.genre || me.country) add(4, 55, { kind: 'artist', label: t('sos.k.artist'), title: artist,
      text: me.genre && me.country ? pick('sos.artistText', 3, { genre: me.genre, country: country(me.country) }) : me.country ? t('sos.artistCountry', { country: country(me.country) }) : t('sos.artistGenre', { genre: me.genre }),
      tiles: [me.genre && ['genre', me.genre], me.country && ['country', country(me.country)]].filter(Boolean) });

    // Persönliches (immer verfügbar) – füllt auf, wenn wenig über den Song bekannt ist
    if (me.first) add(3, 60, { kind: 'me', label: t('sos.k.me'), title: pick('sos.t.me', 3),
      tiles: [['first', fmtDate(String(me.first).slice(0, 10))], ['total', `${me.total}×`]], text: pick('sos.meText', 3, { n: me.total, date: fmtDate(String(me.first).slice(0, 10)) }) });
    if (me.hour != null) add(5, 62, { kind: 'moment', label: t('sos.k.moment'), title: pick('sos.t.moment', 3),
      big: `${String(me.hour).padStart(2, '0')}:00`, text: pick('sos.momentText', 3, { day: me.dow ? dayName(me.dow) : '', hour: `${String(me.hour).padStart(2, '0')}:00` }) });
    add(7, 70, { kind: 'listen', label: t('sos.k.listen'), title: pick('sos.t.listen', 3), text: pick('sos.listenText', 3, { song: tr.name }) });

    // Auswahl: wichtigste zuerst, höchstens 6 zwischen Anfang und Ende, mindestens 3
    const chosen = pool.sort((a, b) => a.pri - b.pri || a.ord - b.ord).slice(0, 6);
    chosen.sort((a, b) => a.ord - b.ord);
    const out = [
      { kind: 'hero', src: main, cover: tr.image, label: pick('sos.k.original', 3), title: tr.name, sub: `<b>${esc(artist)}</b>${tr.album ? ` · ${esc(tr.album)}` : ''}`, text: pick('sos.intro', 3, { n: d.plays, m: d.minutes }) },
      ...chosen.map((c) => c.slide),
      { kind: 'outro', src: main, cover: tr.image, label: t('sos.k.outro'), title: pick('sos.t.outro', 3), sub: `<b>${esc(tr.name)}</b> · ${esc(artist)}`, links: true },
    ];
    return out.map((s) => ({ ...s, dur: s.dur || (s.kind === 'hero' ? 8000 : s.kind === 'outro' ? 11000 : 7000 + Math.min(5000, (s.text || '').length * 22)) }));
  }

  const cov = (u, cls = '') => `<div class="sos-cov ${cls}">${u ? `<img src="${esc(img(u))}" alt="">` : ''}</div>`;
  const tiles = (list) => `<div class="sos-tiles">${list.map(([k, v]) => `<div class="sos-tile"><span>${ic(ICON[k])}${esc(t(`sos.f.${k}`))}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
  function slideHTML(s, d) {
    const eq = '<canvas class="sos-eq" aria-hidden="true"></canvas>';
    const head = `<p class="sos-k">${esc(s.label)}</p><h2>${esc(s.title)}</h2>${s.sub ? `<p class="sos-sub">${s.sub}</p>` : ''}`;
    const quote = s.text ? `<div class="sos-quote"><p>${esc(s.text)}</p></div>` : '';
    let body = '';
    if (s.kind === 'hero') body = `${cov(s.cover)}${head}${eq}<p class="sos-sub">${esc(s.text)}</p>`;
    else if (s.kind === 'facts') body = `${head}${tiles(s.facts)}${quote}`;
    else if (s.kind === 'wiki') body = `<div class="sos-big-ic">${ic(s.icon || 'books')}</div>${head}${quote}${eq}`;
    else if (s.kind === 'sample') body = `<div class="sos-pair">${cov(s.pair[0])}<i>${ic('loop')}</i>${cov(s.pair[1])}</div>${head}${eq}<p class="sos-sub">${esc(s.text)}</p>`;
    else if (s.kind === 'all') {
      const n = s.covers.length;
      body = `<div class="sos-fan">${s.covers.map((u, i) => `<div class="sos-cov" style="--r:${(i - (n - 1) / 2) * 9}deg;--y:${Math.abs(i - (n - 1) / 2) * 10}px">${u ? `<img src="${esc(img(u))}" alt="">` : ''}</div>`).join('')}</div>${head}${eq}`;
    } else if (s.kind === 'credits') body = `${head}<div class="sos-chips">${s.roles.map((r) => `<div><span>${esc(t(`sos.r.${r.role}`))}</span>${r.names.map((n) => `<em>${esc(n)}</em>`).join('')}</div>`).join('')}</div>${s.text ? `<p class="sos-sub">${esc(s.text)}</p>` : ''}`;
    else if (s.kind === 'artist' || s.kind === 'me') body = `<div class="sos-big-ic">${ic(s.kind === 'me' ? 'headphones' : 'globe')}</div>${head}${tiles(s.tiles)}${s.text ? `<p class="sos-sub">${esc(s.text)}</p>` : ''}`;
    else if (s.kind === 'moment') body = `<div class="sos-big-ic">${ic('clock')}</div>${head}<p class="sos-big">${esc(s.big)}</p><p class="sos-sub">${esc(s.text)}</p>`;
    else if (s.kind === 'listen') body = `${cov(s.cover, 'sm')}${head}<canvas class="sos-eq tall" aria-hidden="true"></canvas><p class="sos-sub">${esc(s.text)}</p>`;
    else if (s.kind === 'outro') {
      const tr = d.track;
      body = `${cov(s.cover, 'sm')}${head}<div class="sos-stat"><div><b>${d.plays}×</b><span>${esc(t('sos.s.plays'))}</span></div><div><b>${d.minutes}</b><span>${esc(t('sos.s.minutes'))}</span></div></div>
        <div class="sos-links">${/^[0-9A-Za-z]{22}$/.test(tr.id) ? `<a href="https://open.spotify.com/track/${esc(tr.id)}" target="_blank" rel="noopener">${ic('play')} ${esc(t('sos.spotify'))}</a>` : ''}</div>`;
    }
    return `<div class="sos-body sos-in">${body}</div>`;
  }

  // ---------------------------------------------------------------- Player
  const st = { dlg: null, list: [], i: 0, t0: 0, elapsed: 0, paused: false, raf: 0 };
  function ensureDialog() {
    if (st.dlg) return st.dlg;
    const dlg = document.createElement('dialog');
    dlg.id = 'sos-dlg'; dlg.className = 'sos';
    dlg.innerHTML = `<div class="sos-bg"></div><div class="sos-wrap"><div class="sos-bars"></div>
      <div class="sos-top"><img class="sos-th" alt=""><div class="sos-hd"><b class="sos-name"></b><span class="sos-n"></span></div>
        <div class="sos-ib"><button type="button" class="sos-mute"></button><button type="button" class="sos-x" aria-label="${esc(t('sos.close'))}">✕</button></div></div>
      <div class="sos-stage"></div>
      <button type="button" class="sos-tap l" aria-label="${esc(t('sos.prev'))}"></button><button type="button" class="sos-tap r" aria-label="${esc(t('sos.next'))}"></button></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('.sos-x').addEventListener('click', () => dlg.close());
    dlg.querySelector('.sos-tap.l').addEventListener('click', () => go(st.i - 1));
    dlg.querySelector('.sos-tap.r').addEventListener('click', () => go(st.i + 1));
    dlg.querySelector('.sos-mute').addEventListener('click', () => { player.muted = !player.muted; player.el.muted = player.muted; muteLabel(); });
    let hold = 0;
    dlg.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button:not(.sos-tap)')) return; hold = setTimeout(() => pause(true), 220); });
    const up = () => { clearTimeout(hold); if (st.paused) pause(false); };
    dlg.addEventListener('pointerup', up); dlg.addEventListener('pointercancel', up);
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(st.i + 1); if (e.key === 'ArrowLeft') go(st.i - 1); });
    dlg.addEventListener('close', () => { cancelAnimationFrame(st.raf); play(null); });
    st.dlg = dlg;
    return dlg;
  }
  const muteLabel = () => {
    const b = st.dlg.querySelector('.sos-mute');
    b.innerHTML = ic(player.muted ? 'mute' : 'speaker');
    b.setAttribute('aria-label', t(player.muted ? 'sos.unmute' : 'sos.mute'));
  };
  function pause(v) {
    if (v === st.paused) return;
    st.paused = v;
    if (v) { st.elapsed += performance.now() - st.t0; player.el.pause(); } else { st.t0 = performance.now(); player.el.play().catch(() => {}); }
  }

  async function open() {
    if (!data?.available) return;
    const dlg = ensureDialog();
    ensureAnalyser();
    st.list = slides(data);
    dlg.querySelector('.sos-bars').innerHTML = st.list.map(() => '<b><i></i></b>').join('');
    const tr = data.track;
    dlg.querySelector('.sos-th').src = img(tr.image);
    dlg.querySelector('.sos-name').textContent = `${tr.name} · ${(tr.artists || []).join(', ')}`;
    muteLabel();
    dlg.showModal();
    go(0);
  }

  function go(i) {
    if (i < 0) i = 0;
    if (i >= st.list.length) { st.dlg.close(); return; }
    st.i = i; st.elapsed = 0; st.t0 = performance.now(); st.paused = false;
    const s = st.list[i]; const dlg = st.dlg;
    dlg.querySelector('.sos-n').textContent = `${kicker(data)} · ${i + 1}/${st.list.length}`;
    dlg.querySelector('.sos-stage').innerHTML = slideHTML(s, data);
    dlg.querySelectorAll('.sos-bars i').forEach((b, j) => { b.style.width = j < i ? '100%' : '0'; });
    dlg.querySelector('.sos-bg').style.backgroundImage = s.cover ? `url("${img(s.cover)}")` : 'none';
    applyColor(dlg, s.cover);
    play(s.src);
    cancelAnimationFrame(st.raf);
    tick();
  }

  function tick() {
    const s = st.list[st.i]; const dlg = st.dlg;
    if (!dlg.open) return;
    const now = performance.now();
    const el = st.elapsed + (st.paused ? 0 : now - st.t0);
    const p = Math.min(1, el / s.dur);
    const bar = dlg.querySelectorAll('.sos-bars i')[st.i];
    if (bar) bar.style.width = `${p * 100}%`;
    const lv = readLevels(now);
    if (!reduce) dlg.querySelectorAll('.sos-cov').forEach((c) => c.style.setProperty('--lv', lv.toFixed(3)));
    const cv = dlg.querySelector('.sos-eq');
    if (cv) drawEq(cv, player.el.duration ? player.el.currentTime / player.el.duration : p);
    if (p >= 1 && !st.paused) { go(st.i + 1); return; }
    st.raf = requestAnimationFrame(tick);
  }

  window.SpotlfySongStory = { load, open };
})();
