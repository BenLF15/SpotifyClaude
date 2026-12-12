/* SoundWave – Nacht- & Uhrmodus: eigene Vollbild-Ansicht für den Nachttisch (unabhängig von der Stage).
   Große Uhr mit Datum, darunter klein der laufende Song bzw. das Hörbuch-Kapitel mit ⏮ ⏯ ⏭ und ein Sleep-Timer,
   der Spotify nach der gewählten Zeit oder am Ende des Titels pausiert. Schwarz mit warmem, gedimmtem Licht,
   drei Helligkeitsstufen, hält den Bildschirm wach (Wake Lock) und verschiebt den Inhalt langsam,
   damit OLED-Displays nicht einbrennen. Der Timer läuft auch weiter, wenn die Ansicht geschlossen wird
   (solange SoundWave offen bleibt). */
(() => {
  const I = window.SoundWaveI18n;
  const t = (k, v) => I.t(k, v);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat/voll */ } },
  };
  const ICON = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.4v14H6zM20 5.6v12.8L9.4 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 5H18v14h-2.4zM4 5.6v12.8L14.6 12z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/></svg>',
  };
  const SLEEP_OPTS = [15, 30, 45, 60, 90, 'song', 'off'];

  let root; let $; let isOpen = false; let opts = {};
  let np = null; let fetchedAt = 0; let pollT = 0; let tickT = 0; let idleT = 0; let driftT = 0; let msgT = 0;
  let lock = null; let busy = false; let pending = null;
  const sleep = { mode: '', until: 0, key: '', timer: 0 };

  function build() {
    root = document.createElement('div');
    root.className = 'night';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.innerHTML = `
      <div class="night-top night-ui">
        <button type="button" class="night-ic" data-n="close">✕</button>
        <button type="button" class="night-ic" data-n="dim"></button>
      </div>
      <div class="night-body" data-n="body">
        <div class="night-time" role="timer"><b data-n="hm"></b><small data-n="date"></small></div>
        <div class="night-song" data-n="song" hidden>
          <img data-n="cover" alt="" referrerpolicy="no-referrer">
          <div class="night-meta">
            <b data-n="title"></b><span data-n="artist"></span>
            <i class="night-bar"><i data-n="bar"></i></i>
          </div>
        </div>
        <p class="night-idle" data-n="nothing" hidden></p>
        <div class="night-ctl night-ui" data-n="ctl" hidden>
          <button type="button" class="night-ic" data-n="prev">${ICON.prev}</button>
          <button type="button" class="night-ic night-pp" data-n="toggle"></button>
          <button type="button" class="night-ic" data-n="next">${ICON.next}</button>
        </div>
        <button type="button" class="night-sleep" data-n="sleep"></button>
      </div>
      <div class="night-msg" data-n="msg" role="status" hidden></div>
      <div class="night-sheet" data-n="sheet" role="dialog" aria-modal="true">
        <div class="night-panel">
          <h2 data-n="sheetH"></h2><p data-n="sheetP"></p>
          <div class="night-opts" data-n="optsBox"></div>
          <button type="button" class="night-close" data-n="sheetClose"></button>
        </div>
      </div>`;
    document.body.append(root);
    $ = (k) => root.querySelector(`[data-n="${k}"]`);
    $('close').onclick = () => close();
    $('dim').onclick = () => setDim((dim() + 1) % 3);
    $('prev').onclick = () => control('previous');
    $('next').onclick = () => control('next');
    $('toggle').onclick = () => control('toggle');
    $('sleep').onclick = () => openSheet();
    $('sheetClose').onclick = () => closeSheet();
    $('cover').addEventListener('error', () => { $('cover').hidden = true; });
    $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
    ['pointerdown', 'pointermove', 'keydown'].forEach((ev) => root.addEventListener(ev, wake, { passive: true }));
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => {
      if (!isOpen) return;
      if (!document.hidden) { wakeLock(); poll(); tick(); }
    });
  }

  function labels() {
    root.setAttribute('aria-label', t('night.open'));
    $('close').setAttribute('aria-label', t('night.close')); $('close').title = t('night.close');
    $('dim').setAttribute('aria-label', t('night.dim')); $('dim').title = t('night.dim');
    $('prev').setAttribute('aria-label', t('stage.ctlPrev'));
    $('next').setAttribute('aria-label', t('stage.ctlNext'));
    $('sheetH').textContent = t('night.sleep'); $('sheetP').textContent = t('night.sleepP');
    $('sheetClose').textContent = t('stage.close');
    $('nothing').textContent = t('night.nothing');
  }

  // ------------------------------------------------------------ Helligkeit (3 Stufen) & Einbrennschutz
  const dim = () => store.get('night-dim', 1);
  function setDim(v) {
    store.set('night-dim', v);
    root.dataset.dim = String(v);
    $('dim').textContent = ['☀', '◐', '☾'][v];
  }
  function drift() {
    if (!isOpen) return;
    const x = (Math.random() * 2 - 1) * 2.5; const y = (Math.random() * 2 - 1) * 2.5;
    $('body').style.transform = `translate(${x.toFixed(2)}vw, ${y.toFixed(2)}vh)`;
    driftT = setTimeout(drift, 60_000);
  }
  function wake() {
    if (!isOpen) return;
    root.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => { if (isOpen && !$('sheet').classList.contains('open')) root.classList.add('idle'); }, 5000);
  }
  async function wakeLock() {
    try {
      if (isOpen && !document.hidden && 'wakeLock' in navigator) {
        if (!lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      } else if (lock) { await lock.release(); lock = null; }
    } catch { lock = null; }
  }

  // ------------------------------------------------------------ Uhr & Fortschritt
  const fmtT = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const ss = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`; };
  const progressNow = () => (np?.playing ? Math.min(np.duration_ms || 0, (np.progress_ms || 0) + (np.is_playing ? Date.now() - fetchedAt : 0)) : 0);
  function tick() {
    clearTimeout(tickT);
    if (!isOpen) return;
    const now = new Date();
    $('hm').textContent = new Intl.DateTimeFormat(I.locale, { hour: '2-digit', minute: '2-digit' }).format(now);
    $('date').textContent = new Intl.DateTimeFormat(I.locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
    if (np?.playing && np.duration_ms) $('bar').style.width = `${Math.min(100, (progressNow() / np.duration_ms) * 100)}%`;
    renderSleep();
    tickT = setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  }

  // ------------------------------------------------------------ Song / Kapitel
  function render() {
    const on = Boolean(np?.playing && np.track);
    $('song').hidden = !on; $('ctl').hidden = !on || np?.ctlOff; $('nothing').hidden = on;
    root.classList.toggle('paused', on && !np.is_playing);
    if (!on) return;
    const tr = np.track;
    $('title').textContent = tr.name || ''; $('artist').textContent = tr.artists || '';
    if (tr.image) { if ($('cover').getAttribute('src') !== tr.image) $('cover').src = tr.image; $('cover').hidden = false; } else $('cover').hidden = true;
    $('toggle').innerHTML = np.is_playing ? ICON.pause : ICON.play;
    const lbl = np.is_playing ? t('stage.ctlPause') : t('stage.ctlPlay');
    $('toggle').setAttribute('aria-label', lbl); $('toggle').title = lbl;
  }
  function setData(d) {
    const prevKey = np?.track?.id;
    np = { ...d, ctlOff: np?.ctlOff };
    fetchedAt = Date.now();
    render();
    opts.onData?.(d);
    // Sleep-Timer „Ende des Titels“: sobald etwas anderes läuft, pausieren
    if (sleep.mode === 'song' && sleep.key && d?.playing && d.track?.id !== sleep.key && prevKey) { fireSleep(); return; }
    // gleicher Titel (evtl. gespult): Rückfall-Timer auf das neue Titelende setzen
    if (sleep.mode === 'song' && d?.playing && d.track?.id === sleep.key && d.duration_ms) {
      const rest = Math.max(0, d.duration_ms - (d.progress_ms || 0));
      if (d.is_playing && rest < 400) { fireSleep(); return; }
      // nur bei echtem Spulen neu stellen – sonst würde jede Abfrage den Timer weiter hinausschieben
      if (d.is_playing && Math.abs(Date.now() + rest - sleep.until) > 3000) {
        sleep.until = Date.now() + rest;
        clearTimeout(sleep.timer); sleep.timer = setTimeout(fireSleep, rest + 2500);
      }
    }
  }
  async function poll() {
    clearTimeout(pollT);
    if (!isOpen) return;
    try {
      const r = await fetch('/api/now-playing?fresh=1', { credentials: 'same-origin', cache: 'no-store' });
      const d = await r.json();
      const p = pending;
      const stale = p && Date.now() < p.until && ((p.want != null && d.is_playing !== p.want) || (p.from && d.track?.id === p.from));
      if (!stale) { pending = null; setData(d); }
    } catch { /* offline – beim nächsten Mal */ }
    // laufend alle 10 s, kurz nach Titelende sofort; sonst alle 30 s
    let wait = np?.playing && np.is_playing ? 10_000 : 30_000;
    if (np?.playing && np.is_playing && np.duration_ms) wait = Math.min(wait, Math.max(1500, np.duration_ms - progressNow() + 1200));
    if (pending) wait = 1200;
    pollT = setTimeout(poll, wait);
  }

  // ------------------------------------------------------------ Steuern
  function showMsg(txt) {
    const m = $('msg'); m.textContent = txt; m.hidden = false;
    clearTimeout(msgT); msgT = setTimeout(() => { m.hidden = true; }, 4000);
  }
  const errText = (e) => (e?.key && I.D[`err.${e.key}`] ? t(`err.${e.key}`) : t('err.playerFailed'));
  async function send(action) {
    const r = await fetch(`/api/player/${action}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw d;
  }
  async function control(action) {
    if (busy || !np?.playing) return;
    busy = true; setTimeout(() => { busy = false; }, 400);
    if (action === 'toggle') action = np.is_playing ? 'pause' : 'play';
    const undo = np;
    if (action === 'play' || action === 'pause') {
      np = { ...np, progress_ms: progressNow(), is_playing: action === 'play' }; fetchedAt = Date.now(); render();
      pending = { want: action === 'play', until: Date.now() + 5000 };
    } else {
      pending = { from: np.track.id, until: Date.now() + 6000 };
    }
    try {
      await send(action);
      clearTimeout(pollT); pollT = setTimeout(poll, action === 'play' || action === 'pause' ? 1500 : 900);
    } catch (e) {
      pending = null; np = undo; render();
      if (e?.key === 'playerPremium') { np.ctlOff = true; render(); }
      showMsg(errText(e));
    }
  }

  // ------------------------------------------------------------ Sleep-Timer
  const optLabel = (o) => (o === 'song' ? t('night.songOpt') : o === 'off' ? t('night.off') : t('night.min', { n: o }));
  function renderSleep() {
    const b = $('sleep');
    if (sleep.mode === 'min') b.textContent = `⏾ ${t('night.sleepIn', { time: fmtT(sleep.until - Date.now()) })}`;
    else if (sleep.mode === 'song') b.textContent = `⏾ ${t('night.sleepSong')}`;
    else b.textContent = `⏾ ${t('night.sleep')}`;
    b.classList.toggle('on', Boolean(sleep.mode));
  }
  function openSheet() {
    const box = $('optsBox'); box.textContent = '';
    const cur = sleep.mode === 'song' ? 'song' : sleep.mode ? null : 'off';
    for (const o of SLEEP_OPTS) {
      const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = optLabel(o);
      bt.setAttribute('aria-current', String(o === cur));
      bt.onclick = () => { armSleep(o); closeSheet(); };
      box.append(bt);
    }
    $('sheet').classList.add('open'); wake();
    box.querySelector('button')?.focus();
  }
  function closeSheet() { $('sheet').classList.remove('open'); $('sleep').focus({ preventScroll: true }); }
  function armSleep(o) {
    clearTimeout(sleep.timer); sleep.mode = ''; sleep.until = 0; sleep.key = '';
    root.classList.remove('asleep');
    if (o === 'song') {
      sleep.mode = 'song'; sleep.key = np?.track?.id || '';
      const rest = np?.playing ? Math.max(1000, (np.duration_ms || 0) - progressNow()) : 0;
      sleep.until = Date.now() + rest;
      // Rückfall, falls die Ansicht geschlossen ist und keine Abfragen laufen
      if (rest) sleep.timer = setTimeout(fireSleep, rest + 2500);
    } else if (o !== 'off') {
      sleep.mode = 'min'; sleep.until = Date.now() + o * 60_000;
      sleep.timer = setTimeout(fireSleep, o * 60_000);
    }
    if (isOpen) { renderSleep(); showMsg(o === 'off' ? t('night.sleepCleared') : t('night.set', { label: optLabel(o) })); }
  }
  async function fireSleep() {
    clearTimeout(sleep.timer);
    if (!sleep.mode) return;
    sleep.mode = ''; sleep.until = 0; sleep.key = '';
    try {
      // frischen Stand holen: nur pausieren, wenn wirklich etwas läuft
      const d = await fetch('/api/now-playing?fresh=1', { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).catch(() => np);
      if (d?.playing && d.is_playing) await send('pause');
      if (isOpen) {
        if (np?.playing) { np = { ...np, is_playing: false, progress_ms: progressNow() }; fetchedAt = Date.now(); render(); }
        root.classList.add('asleep');
        showMsg(t('night.done'));
      }
    } catch (e) {
      if (isOpen) showMsg(errText(e));
    }
    if (isOpen) renderSleep();
  }

  // ------------------------------------------------------------ Tasten
  function onKey(e) {
    if (!isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'Escape') { if ($('sheet').classList.contains('open')) closeSheet(); else close(); e.preventDefault(); return; }
    if (k === ' ' || k === 'Spacebar') { control('toggle'); e.preventDefault(); } else if (k === 'n' || k === 'N') control('next');
    else if (k === 'p' || k === 'P') control('previous');
    else if (k === 's' || k === 'S') openSheet();
  }

  // ------------------------------------------------------------ Öffnen / Schließen
  function open(o = {}) {
    opts = o;
    if (!root) build();
    labels();
    isOpen = true;
    root.hidden = false;
    root.classList.remove('asleep');
    document.documentElement.classList.add('night-open');
    setDim(dim());
    if (o.initial) { np = { ...o.initial }; fetchedAt = o.fetchedAt || Date.now(); }
    render(); tick(); wake(); wakeLock();
    $('body').style.transform = ''; clearTimeout(driftT); driftT = setTimeout(drift, 60_000);
    poll();
    $('close').focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    clearTimeout(pollT); clearTimeout(tickT); clearTimeout(idleT); clearTimeout(driftT);
    closeSheet();
    root.hidden = true; root.classList.remove('idle');
    document.documentElement.classList.remove('night-open');
    wakeLock();
    opts.onClose?.();
  }

  window.SoundWaveNight = { open, close, get isOpen() { return isOpen; } };
})();
