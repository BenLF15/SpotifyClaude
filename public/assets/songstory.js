/* Spotlfy – Song der Woche als Story: wie der meistgehörte Song der Woche entstand (Entstehung, Samples,
   Credits, Geschichte und Bedeutung). Eigenes, helles Karten-Design mit Wellenformen der Hörproben. */
(() => {
  'use strict';
  const I = window.SpotlfyI18n;
  const t = (k, v) => I.t(k, v);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const LANE = ['#2f6fdb', '#b58a2c', '#8a5cf6', '#4fa3d9', '#c0563b', '#3f9b6b'];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const css = `
  .sos-entry{display:flex;gap:14px;align-items:center;cursor:pointer}
  .sos-entry .sos-ecover{position:relative;width:76px;height:76px;flex:none}
  .sos-entry .sos-ecover img{position:absolute;inset:0;width:62px;height:62px;border-radius:8px;object-fit:cover;z-index:1;box-shadow:0 6px 18px rgb(0 0 0/.35)}
  .sos-entry .sos-ecover i{position:absolute;right:0;top:7px;width:62px;height:62px;border-radius:50%;background:repeating-radial-gradient(#111 0 2px,#1d1d1d 2px 3px);box-shadow:inset 0 0 0 21px #111}
  .sos-entry .sos-ecover i::after{content:"";position:absolute;inset:24px;border-radius:50%;background:var(--accent,#1ed760)}
  .sos-entry h3{margin:2px 0 4px;font-size:1.05rem}
  .sos-entry p{margin:0}
  .sos-entry .sos-go{margin-left:auto;flex:none}
  dialog.sos{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#0b0b0c;color:#111;overflow:hidden}
  dialog.sos::backdrop{background:#000}
  .sos-wrap{position:absolute;inset:0;display:grid;place-items:center;padding:max(14px,env(safe-area-inset-top)) 14px max(14px,env(safe-area-inset-bottom))}
  .sos-card{position:relative;width:min(440px,100%);height:min(780px,100%);background:#fbfbf9;border-radius:18px;display:flex;flex-direction:column;padding:16px 18px 14px;overflow:hidden;font-family:Inter,system-ui,sans-serif}
  .sos-bars{display:flex;gap:4px;margin-bottom:12px}
  .sos-bars b{flex:1;height:3px;border-radius:2px;background:#e3e3df;overflow:hidden}
  .sos-bars b i{display:block;height:100%;width:0;background:#111}
  .sos-top{display:flex;align-items:center;gap:8px;font-size:.72rem;font-weight:600;color:#555;text-transform:none}
  .sos-top .sos-flag{width:16px;height:11px;border-radius:2px;background:#111;display:inline-block}
  .sos-top .sos-x{margin-left:auto;border:0;background:none;font-size:1.3rem;line-height:1;color:#333;cursor:pointer;padding:4px 6px}
  .sos-top .sos-mute{border:0;background:#efefeb;border-radius:999px;font-size:.72rem;padding:4px 9px;cursor:pointer;color:#333}
  .sos-stage{flex:1;min-height:0;display:flex;flex-direction:column}
  .sos-body{flex:1;display:flex;flex-direction:column;min-height:0;padding-top:14px}
  .sos-body h2{font-size:clamp(1.6rem,7vw,2.1rem);line-height:1.08;margin:0 0 4px;font-weight:800;letter-spacing:-.02em;color:#111}
  .sos-sub{font-size:.9rem;color:#666;margin:0 0 14px}
  .sos-sub b{color:#111}
  .sos-vis{position:relative;margin:4px 0 14px}
  .sos-txt{font-size:.98rem;line-height:1.5;color:#222;margin:0;overflow:auto}
  .sos-txt small{display:block;color:#888;font-size:.72rem;margin-top:10px}
  .sos-hero{display:flex;justify-content:center;align-items:center;height:min(42vw,190px);position:relative}
  .sos-hero img{width:min(42vw,190px);height:min(42vw,190px);object-fit:cover;border-radius:4px;position:relative;z-index:1;box-shadow:0 10px 30px rgb(0 0 0/.25);transform:translateX(-22%)}
  .sos-hero .sos-vinyl{position:absolute;width:min(40vw,180px);height:min(40vw,180px);border-radius:50%;background:repeating-radial-gradient(#141414 0 2px,#222 2px 3px);transform:translateX(30%);box-shadow:inset 0 0 0 calc(min(40vw,180px)*.33) #111}
  .sos-hero .sos-vinyl::after{content:"";position:absolute;inset:38%;border-radius:50%;background:var(--sos-c,#c33)}
  .sos-card.playing .sos-vinyl{animation:sos-spin 1.8s linear infinite}
  @keyframes sos-spin{from{transform:translateX(30%) rotate(0)}to{transform:translateX(30%) rotate(360deg)}}
  .sos-wave{display:block;width:100%;height:64px}
  .sos-wl{display:flex;justify-content:space-between;font-size:.68rem;color:#999;margin-top:3px}
  .sos-facts{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;font-size:.9rem;margin:0 0 12px}
  .sos-facts dt{color:#888}
  .sos-facts dd{margin:0;color:#111;font-weight:600}
  .sos-lanes{display:grid;gap:9px}
  .sos-lane{display:grid;grid-template-columns:88px 1fr;align-items:center;gap:10px}
  .sos-lane span{font-size:.74rem;color:#444;font-weight:600;line-height:1.2}
  .sos-lane span small{display:block;color:#888;font-weight:500}
  .sos-lane canvas{width:100%;height:26px;display:block}
  .sos-foot{display:flex;align-items:center;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid #ecece8;font-size:.72rem;color:#666}
  .sos-foot img{width:22px;height:22px;border-radius:3px;object-fit:cover}
  .sos-foot b{color:#111}
  .sos-foot .sos-n{margin-left:auto}
  .sos-tap{position:absolute;top:70px;bottom:60px;width:34%;z-index:2;background:none;border:0;cursor:pointer}
  .sos-tap.l{left:0}.sos-tap.r{right:0}
  .sos-links{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;position:relative;z-index:3}
  .sos-links a{font-size:.82rem;padding:8px 12px;border-radius:999px;background:#111;color:#fff;text-decoration:none;font-weight:600}
  .sos-links a.g{background:#efefeb;color:#111}
  .sos-in{animation:sos-in .45s cubic-bezier(.2,.8,.2,1) both}
  @keyframes sos-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.sos-in,.sos-card.playing .sos-vinyl{animation:none}}`;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));

  // ---------------------------------------------------------------- Audio + Wellenform
  const peaksCache = new Map();
  let actx = null;
  async function peaks(url, n = 160) {
    if (peaksCache.has(url)) return peaksCache.get(url);
    const p = (async () => {
      try {
        const buf = await (await fetch(url, { credentials: 'same-origin' })).arrayBuffer();
        actx ||= new (window.AudioContext || window.webkitAudioContext)();
        const audio = await actx.decodeAudioData(buf);
        const d = audio.getChannelData(0); const step = Math.floor(d.length / n); const out = [];
        for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step; j < (i + 1) * step; j += 16) m = Math.max(m, Math.abs(d[j])); out.push(m); }
        const mx = Math.max(...out, 0.01);
        return out.map((v) => v / mx);
      } catch { return null; }
    })();
    peaksCache.set(url, p);
    return p;
  }
  const fakePeaks = (seed, n = 160) => Array.from({ length: n }, (_, i) => 0.25 + 0.75 * Math.abs(Math.sin(i * 0.37 + seed) * Math.cos(i * 0.11 + seed * 2)));
  function drawWave(cv, pk, { color = '#111', played = 0, from = 0, to = 1, mirror = true } = {}) {
    if (!cv || !pk) return;
    const dpr = window.devicePixelRatio || 1; const w = cv.clientWidth; const h = cv.clientHeight;
    if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const n = pk.length; const bw = w / n;
    for (let i = 0; i < n; i++) {
      const x = i / n; const on = x >= from && x <= to;
      const amp = Math.max(1, pk[i] * (h / 2 - 1));
      g.fillStyle = !on ? '#e6e6e1' : x <= played ? color : `${color}55`;
      g.fillRect(i * bw, mirror ? h / 2 - amp : h - amp * 2, Math.max(1, bw - 1), mirror ? amp * 2 : amp * 2);
    }
  }

  const player = { el: new Audio(), src: '', muted: false };
  player.el.preload = 'auto';
  function play(src) {
    if (!src) { player.el.pause(); player.src = ''; return; }
    if (player.src !== src) { player.src = src; player.el.src = src; }
    player.el.muted = player.muted;
    player.el.play().catch(() => {});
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
      <div class="sos-ecover">${tr.image ? `<img src="${esc(tr.image)}" alt="" loading="lazy">` : ''}<i></i></div>
      <div><small class="muted">${esc(t('sos.kicker'))}</small><h3>${esc(tr.name)}</h3>
        <p class="muted small">${esc((tr.artists || []).join(', '))} · ${esc(t('sos.plays', { n: data.plays }))}</p></div>
      <span class="btn btn-ghost btn-xs sos-go">▶ ${esc(t('sos.watch'))}</span></div>`;
    const go = el.querySelector('.sos-entry');
    go.addEventListener('click', open);
    go.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  }

  // ---------------------------------------------------------------- Folien
  const fmtDate = (d) => {
    if (!d) return null;
    if (/^\d{4}$/.test(d)) return d;
    const x = new Date(`${d.length === 7 ? `${d}-01` : d}T12:00:00Z`);
    return Number.isNaN(x) ? d : new Intl.DateTimeFormat(I.locale, d.length === 7 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' }).format(x);
  };
  const ROLE_ORDER = ['writer', 'composer', 'lyricist', 'producer', 'vocals', 'instrument', 'programming', 'arranger', 'engineer', 'mix', 'mastering'];
  function slides(d) {
    const tr = d.track; const artist = (tr.artists || []).join(', ');
    const main = `/api/preview/${encodeURIComponent(tr.id)}?n=${encodeURIComponent(tr.name)}&a=${encodeURIComponent(tr.artists?.[0] || '')}`;
    const out = [];
    out.push({ kind: 'hero', src: main, label: t('sos.k.original'), title: tr.name, sub: `<b>${esc(artist)}</b>${tr.album ? ` · ${esc(tr.album)}` : ''}`,
      text: t('sos.intro', { n: d.plays, m: d.minutes }), image: tr.image, dur: 9000 });
    const facts = [
      [t('sos.f.release'), fmtDate(tr.release)], [t('sos.f.album'), tr.album],
      [t('sos.f.studio'), d.studio], [t('sos.f.recorded'), fmtDate(d.recorded)],
    ].filter(([, v]) => v);
    const intro = d.wiki?.sections?.find((s) => s.kind === 'intro');
    if (facts.length >= 2 || intro) out.push({ kind: 'facts', src: main, label: t('sos.k.facts'), title: t('sos.t.facts'), facts, text: intro?.text, dur: 12000 });
    const order = ['background', 'recording', 'composition', 'meaning', 'release', 'reception'];
    const secs = (d.wiki?.sections || []).filter((s) => s.kind !== 'intro').sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    secs.forEach((s, i) => {
      out.push({ kind: 'wiki', src: main, label: t(`sos.k.${s.kind}`), title: t(`sos.t.${s.kind}`), text: s.text, seg: [i / Math.max(1, secs.length), (i + 1) / Math.max(1, secs.length)], color: LANE[i % LANE.length], dur: 9000 + Math.min(7000, s.text.length * 18) });
    });
    d.samples.forEach((s, i) => {
      out.push({ kind: 'sample', src: s.deezer ? `/api/song-story/sample/${s.deezer}` : main, label: t('sos.k.sample'), title: s.title,
        sub: `<b>${esc(s.artist || '')}</b>`, text: t('sos.sampleText', { song: tr.name, sample: s.title }), image: s.cover, color: LANE[(i + 2) % LANE.length], dur: 10000 });
    });
    if (d.samples.length > 1) out.push({ kind: 'all', src: main, label: t('sos.k.all'), title: t('sos.t.all', { n: d.samples.length + 1 }), records: [{ title: tr.name, artist, image: tr.image }, ...d.samples.map((s) => ({ title: s.title, artist: s.artist, image: s.cover }))], dur: 8000 });
    const credits = [...d.credits].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
    const roles = [];
    for (const c of credits) { let r = roles.find((x) => x.role === c.role); if (!r) { r = { role: c.role, names: [] }; roles.push(r); } if (r.names.length < 3) r.names.push(c.detail && c.role === 'instrument' ? `${c.name} (${c.detail})` : c.name); }
    if (roles.length) out.push({ kind: 'credits', src: main, label: t('sos.k.credits'), title: t('sos.t.credits'), roles: roles.slice(0, 6), dur: 11000 });
    out.push({ kind: 'outro', src: main, label: t('sos.k.outro'), title: t('sos.t.outro'), sub: `<b>${esc(tr.name)}</b> · ${esc(artist)}`,
      text: t('sos.outro', { n: d.plays }), image: tr.image, links: true, dur: 12000 });
    return out;
  }

  function slideHTML(s, d) {
    const wave = (cls = '') => `<div class="sos-vis"><canvas class="sos-wave ${cls}"></canvas><div class="sos-wl"><span>0:00</span><span>0:30</span></div></div>`;
    const hero = (img) => `<div class="sos-vis sos-hero" style="--sos-c:${s.color || '#c33'}">${img ? `<img src="${esc(img)}" alt="">` : ''}<div class="sos-vinyl"></div></div>`;
    let vis = '';
    if (s.kind === 'hero' || s.kind === 'sample' || s.kind === 'outro') vis = hero(s.image) + (s.kind === 'outro' ? '' : wave());
    else if (s.kind === 'facts') vis = `<dl class="sos-facts">${s.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${wave()}`;
    else if (s.kind === 'wiki') vis = wave('seg');
    else if (s.kind === 'credits') vis = `<div class="sos-vis"><canvas class="sos-wave"></canvas></div><div class="sos-lanes">${s.roles.map((r, i) => `<div class="sos-lane"><span>${esc(t(`sos.r.${r.role}`))}<small>${esc(r.names.join(', '))}</small></span><canvas data-lane="${i}"></canvas></div>`).join('')}</div>`;
    else if (s.kind === 'all') vis = `<div class="sos-lanes">${s.records.map((r, i) => `<div class="sos-lane"><span>${esc(r.title)}<small>${esc(r.artist || '')}</small></span><canvas data-lane="${i}"></canvas></div>`).join('')}</div>`;
    const tr = d.track;
    const links = s.links ? `<div class="sos-links">${/^[0-9A-Za-z]{22}$/.test(tr.id) ? `<a href="https://open.spotify.com/track/${esc(tr.id)}" target="_blank" rel="noopener">${esc(t('sos.spotify'))}</a>` : ''}${d.wiki?.url ? `<a class="g" href="${esc(d.wiki.url)}" target="_blank" rel="noopener">${esc(t('sos.wiki'))}</a>` : ''}</div>` : '';
    const src = s.kind === 'wiki' || s.kind === 'facts' || s.kind === 'outro' ? `<small>${esc([d.wiki ? `Wikipedia (${d.wiki.lang})` : null, (d.credits.length || d.studio || d.samples.length) ? 'MusicBrainz' : null].filter(Boolean).join(' · '))}</small>` : '';
    return `<div class="sos-body sos-in"><h2>${esc(s.title)}</h2>${s.sub ? `<p class="sos-sub">${s.sub}</p>` : ''}${vis}
      ${s.text ? `<p class="sos-txt">${esc(s.text)}${src}</p>` : src ? `<p class="sos-txt">${src}</p>` : ''}${links}</div>`;
  }

  // ---------------------------------------------------------------- Player
  const st = { dlg: null, list: [], i: 0, t0: 0, elapsed: 0, paused: false, raf: 0, pk: null };
  function ensureDialog() {
    if (st.dlg) return st.dlg;
    const dlg = document.createElement('dialog');
    dlg.id = 'sos-dlg'; dlg.className = 'sos';
    dlg.innerHTML = `<div class="sos-wrap"><div class="sos-card"><div class="sos-bars"></div>
      <div class="sos-top"><i class="sos-flag" aria-hidden="true"></i><span class="sos-label"></span>
        <button type="button" class="sos-mute"></button><button type="button" class="sos-x" aria-label="${esc(t('sos.close'))}">×</button></div>
      <div class="sos-stage"></div>
      <div class="sos-foot"></div>
      <button type="button" class="sos-tap l" aria-label="${esc(t('sos.prev'))}"></button><button type="button" class="sos-tap r" aria-label="${esc(t('sos.next'))}"></button></div></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('.sos-x').addEventListener('click', () => dlg.close());
    dlg.querySelector('.sos-tap.l').addEventListener('click', () => go(st.i - 1));
    dlg.querySelector('.sos-tap.r').addEventListener('click', () => go(st.i + 1));
    dlg.querySelector('.sos-mute').addEventListener('click', () => { player.muted = !player.muted; player.el.muted = player.muted; muteLabel(); });
    const card = dlg.querySelector('.sos-card');
    let hold = 0;
    card.addEventListener('pointerdown', (e) => { if (e.target.closest('a,.sos-x,.sos-mute')) return; hold = setTimeout(() => pause(true), 220); });
    const up = () => { clearTimeout(hold); if (st.paused) pause(false); };
    card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up); card.addEventListener('pointerleave', up);
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(st.i + 1); if (e.key === 'ArrowLeft') go(st.i - 1); });
    dlg.addEventListener('close', () => { cancelAnimationFrame(st.raf); play(null); document.documentElement.classList.remove('sos-open'); });
    st.dlg = dlg;
    return dlg;
  }
  const muteLabel = () => { st.dlg.querySelector('.sos-mute').textContent = player.muted ? `🔇 ${t('sos.unmute')}` : `🔊 ${t('sos.mute')}`; };
  function pause(v) {
    if (v === st.paused) return;
    st.paused = v;
    if (v) { st.elapsed += performance.now() - st.t0; player.el.pause(); } else { st.t0 = performance.now(); player.el.play().catch(() => {}); }
  }

  async function open() {
    if (!data?.available) return;
    const dlg = ensureDialog();
    st.list = slides(data);
    dlg.querySelector('.sos-bars').innerHTML = st.list.map(() => '<b><i></i></b>').join('');
    const tr = data.track;
    dlg.querySelector('.sos-foot').innerHTML = `${tr.image ? `<img src="${esc(tr.image)}" alt="">` : ''}<span><b>${esc(tr.name)}</b> · ${esc((tr.artists || []).join(', '))}</span><span class="sos-n"></span>`;
    muteLabel();
    dlg.showModal();
    go(0);
  }

  async function go(i) {
    if (i < 0) i = 0;
    if (i >= st.list.length) { st.dlg.close(); return; }
    st.i = i; st.elapsed = 0; st.t0 = performance.now(); st.paused = false;
    const s = st.list[i]; const dlg = st.dlg;
    dlg.querySelector('.sos-label').textContent = s.label;
    dlg.querySelector('.sos-n').textContent = `${i + 1}/${st.list.length}`;
    dlg.querySelector('.sos-stage').innerHTML = slideHTML(s, data);
    dlg.querySelectorAll('.sos-bars i').forEach((b, j) => { b.style.width = j < i ? '100%' : '0'; });
    const card = dlg.querySelector('.sos-card');
    play(s.src);
    card.classList.toggle('playing', !reduce);
    st.pk = null;
    const mine = i;
    peaks(s.src).then((pk) => { if (st.i === mine) st.pk = pk || fakePeaks(i); });
    cancelAnimationFrame(st.raf);
    tick();
  }

  function tick() {
    const s = st.list[st.i]; const dlg = st.dlg;
    if (!dlg.open) return;
    const el = st.elapsed + (st.paused ? 0 : performance.now() - st.t0);
    const p = Math.min(1, el / s.dur);
    const bar = dlg.querySelectorAll('.sos-bars i')[st.i];
    if (bar) bar.style.width = `${p * 100}%`;
    const dur = player.el.duration || 30;
    const played = player.el.currentTime ? player.el.currentTime / dur : p;
    const pk = st.pk || fakePeaks(st.i);
    const cv = dlg.querySelector('.sos-wave');
    const color = s.color || (s.kind === 'sample' ? LANE[2] : LANE[0]);
    if (cv) drawWave(cv, pk, s.seg ? { color, played, from: s.seg[0], to: 1 } : { color, played });
    dlg.querySelectorAll('canvas[data-lane]').forEach((c) => {
      const k = Number(c.dataset.lane);
      const lanePk = pk.map((v, j) => v * (0.45 + 0.55 * Math.abs(Math.sin(j * (0.07 + k * 0.05) + k))));
      const a = (k * 0.17) % 0.5;
      drawWave(c, lanePk, { color: LANE[k % LANE.length], played, from: s.kind === 'all' ? 0 : a, to: s.kind === 'all' ? 1 : Math.min(1, a + 0.55) });
    });
    if (p >= 1 && !st.paused) { go(st.i + 1); return; }
    st.raf = requestAnimationFrame(tick);
  }

  window.SpotlfySongStory = { load, open };
})();
