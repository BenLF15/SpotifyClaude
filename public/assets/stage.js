/* Now Playing Stage – Vollbild-Visualisierung für den Song, der gerade läuft.
   Standard „Generativ“: fließendes, weichgezeichnetes Albumcover mit Motiven, die sich laufend neu zusammensetzen
   (gewichtet nach Genre, Künstler, Titel, Energie). Die 22 festen Szenen sind wählbar. Nahtloser Übergang zum nächsten Song.
   Öffentliche Schnittstelle: window.SpotlfyStage.open({ initial, onInfo, onData, onClose }) */
(() => {
  const I = window.SpotlfyI18n;
  const t = (k, v) => I.t(k, v);
  const IDS = ['aurora', 'pulse', 'synthwave', 'rain', 'nebula', 'tunnel', 'bars', 'warp', 'embers', 'ocean', 'kaleido',
    'lasers', 'sphere', 'lava', 'confetti', 'tiles', 'vinyl', 'mountains', 'snow', 'fireflies', 'spiral', 'scope'];
  const sceneName = (id) => t(`stage.sc.${id}`);
  const genreName = (g) => (I.D[`genre.${g}`] ? t(`genre.${g}`) : g);
  const RMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const rnd = Math.random;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat/voll */ } },
  };

  // ------------------------------------------------------------ DOM
  let root, cv, ctx, snap, sctx, fxc, fctx, $;
  function build() {
    root = document.createElement('div');
    root.className = 'stage';
    root.id = 'stage';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Now Playing Stage');
    root.innerHTML = `
      <div class="stage-video" data-s="video" aria-hidden="true"></div>
      <canvas class="stage-cv" aria-hidden="true"></canvas>
      <div class="stage-vig" aria-hidden="true"></div>
      <div class="stage-top stage-ui">
        <div class="stage-ctl">
          <button type="button" data-s="home" class="stage-ic">⌂</button>
          <button type="button" data-s="info" class="stage-ic">ⓘ</button>
          <span class="stage-chip"><span class="stage-dot"></span><span data-s="status"></span></span>
        </div>
        <div class="stage-ctl">
          <button type="button" data-s="prev" class="stage-ic stage-arrow">‹</button>
          <button type="button" data-s="scene"></button>
          <button type="button" data-s="next" class="stage-ic stage-arrow">›</button>
          <button type="button" data-s="vid" aria-pressed="false" hidden></button>
          <button type="button" data-s="details" aria-pressed="false"></button>
          <button type="button" data-s="fs" class="stage-pri"></button>
        </div>
      </div>
      <section class="stage-info">
        <div class="stage-row"><span class="stage-mood" data-s="genre"></span></div>
        <div data-s="songbox">
          <div class="stage-cover" data-s="cover"></div>
          <h2 class="stage-title" data-s="title"></h2>
          <p class="stage-artist" data-s="artist"></p>
        </div>
        <div class="stage-bar"><b data-s="bar"></b></div>
        <div class="stage-time"><span data-s="tnow">0:00</span><span data-s="tdur">0:00</span></div>
      </section>
      <canvas class="stage-fx" aria-hidden="true"></canvas>
      <div class="stage-play stage-ui" data-s="play" hidden>
        <button type="button" class="stage-ic" data-s="pPrev"></button>
        <button type="button" class="stage-ic stage-pp" data-s="pToggle"></button>
        <button type="button" class="stage-ic" data-s="pNext"></button>
      </div>
      <div class="stage-msg" data-s="msg" role="status" hidden></div>
      <div class="stage-vprompt stage-ui" data-s="vprompt" hidden>
        <b data-s="vpH"></b><small data-s="vpN"></small>
        <div class="stage-ctl"><button type="button" class="stage-pri" data-s="vyes"></button><button type="button" data-s="vno"></button></div>
      </div>
      <div class="stage-sheet" data-s="picker" role="dialog" aria-modal="true">
        <div class="stage-panel">
          <h2 data-s="pickH"></h2><p data-s="pickP"></p>
          <div class="stage-grid" data-s="grid"></div>
          <div class="stage-ctl" style="margin-top:16px"><button type="button" data-s="closePick"></button></div>
        </div>
      </div>`;
    document.body.append(root);
    $ = (k) => root.querySelector(`[data-s="${k}"]`);
    cv = root.querySelector('.stage-cv');
    fxc = root.querySelector('.stage-fx'); fctx = fxc.getContext('2d');
    ctx = cv.getContext('2d');
    snap = document.createElement('canvas');
    sctx = snap.getContext('2d');
    $('home').onclick = () => close();
    $('info').onclick = () => opts.onInfo?.(np);
    $('prev').onclick = () => step(-1);
    $('next').onclick = () => step(1);
    $('details').onclick = () => toggleDetails();
    $('vid').onclick = () => setVideoPref(!videoPref());
    $('vyes').onclick = () => setVideoPref(true);
    $('vno').onclick = () => setVideoPref(false);
    $('fs').onclick = () => fullscreen();
    $('pPrev').onclick = () => control('previous');
    $('pNext').onclick = () => control('next');
    $('pToggle').onclick = () => control('toggle');
    $('pPrev').innerHTML = ICON.prev; $('pNext').innerHTML = ICON.next;
    $('scene').onclick = () => openPicker();
    $('closePick').onclick = () => closePicker();
    $('picker').addEventListener('click', (e) => { if (e.target === $('picker')) closePicker(); });
    ['pointermove', 'pointerdown', 'touchstart', 'keydown'].forEach((ev) => root.addEventListener(ev, wake, { passive: true }));
    // Tipp-Effekte dort, wo getippt wird (nicht auf Knöpfen und Fenstern); Ziehen hinterlässt eine Funkenspur
    const free = (e) => !e.target.closest('button, a, .stage-sheet, .stage-vprompt, .stage-msg');
    let down = false; let lastTrail = 0;
    root.addEventListener('pointerdown', (e) => { if (!free(e)) return; down = true; tapFx(e.clientX, e.clientY); }, { passive: true });
    root.addEventListener('pointermove', (e) => {
      if (!down || !free(e)) return; const now = performance.now();
      if (now - lastTrail > 35) { lastTrail = now; trailFx(e.clientX, e.clientY); }
    }, { passive: true });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => root.addEventListener(ev, () => { down = false; }, { passive: true }));
    document.addEventListener('fullscreenchange', () => { if (root) labels(); });
    document.addEventListener('keydown', onKey);
    addEventListener('resize', () => { if (isOpen) resize(); });
    document.addEventListener('visibilitychange', () => { if (isOpen && !document.hidden) schedule(200); });
  }

  function labels() {
    $('home').setAttribute('aria-label', t('stage.home')); $('home').title = t('stage.home');
    $('info').setAttribute('aria-label', t('stage.info')); $('info').title = t('stage.info');
    $('prev').setAttribute('aria-label', t('stage.prev')); $('next').setAttribute('aria-label', t('stage.next'));
    $('scene').textContent = st.auto ? t('stage.sc.gen') : sceneName(st.scene); $('scene').title = t('stage.pick');
    $('details').textContent = t('stage.details'); $('details').title = t('stage.detailsTitle');
    $('fs').textContent = document.fullscreenElement ? t('stage.fsOff') : t('stage.fs'); $('fs').title = `${t('stage.fs')} (F)`;
    $('pickH').textContent = t('stage.pick'); $('pickP').textContent = t('stage.pickText');
    $('closePick').textContent = t('stage.close');
    $('vid').textContent = t('stage.video'); $('vid').title = t('stage.videoTitle');
    $('vpH').textContent = t('stage.videoAvail'); $('vpN').textContent = t('stage.videoNote');
    $('vyes').textContent = t('stage.videoPlay'); $('vno').textContent = t('stage.videoNo');
    $('picker').setAttribute('aria-label', t('stage.pick'));
    $('pPrev').setAttribute('aria-label', t('stage.ctlPrev')); $('pPrev').title = `${t('stage.ctlPrev')} (P)`;
    $('pNext').setAttribute('aria-label', t('stage.ctlNext')); $('pNext').title = `${t('stage.ctlNext')} (N)`;
  }

  // ------------------------------------------------------------ Zustand
  const hx = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const st0 = store.get('stage-mode', 'gen');
  const st = {
    scene: 'aurora', auto: store.get('stage-mode', 'gen') === 'gen', cur: ['#1b0b3a', '#ff4fd8', '#3fd0ff', '#ffd36b'].map(hx), tgt: null,
    bpm: 96, eT: 0.55, e: 0.55, playing: false, progress: 0, duration: 210000, stamp: performance.now(),
    key: '', details: store.get('stage-details', false),
  };
  st.tgt = st.cur.map((a) => a.slice());
  if (st0 !== 'gen' && IDS.includes(st0)) st.scene = st0;
  let opts = {};
  let np = null; // letzte Antwort von /api/now-playing
  let isOpen = false;
  let W = 0; let H = 0; let R = 0; let DPR = 1;
  let raf = 0; let drawn = false; let fade = 0;

  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; R = Math.min(W, H);
    for (const c of [cv, snap, fxc]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
    fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  const rgba = (a, o) => `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${o})`;
  const mix = (a, k) => `rgb(${(a[0] * k) | 0},${(a[1] * k) | 0},${(a[2] * k) | 0})`;
  const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const fmtT = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const nz = (i, tt) => Math.sin(i * 1.7 + tt * 1.3) * 0.5 + Math.sin(i * 0.63 - tt * 2.1) * 0.3 + Math.sin(i * 3.1 + tt * 0.7) * 0.2;
  const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

  // ------------------------------------------------------------ Szenen
  let P = {};
  function seed() {
    P = {
      rings: [], tiles: [],
      parts: Array.from({ length: 140 }, () => ({ a: rnd() * TAU, r: rnd(), s: 0.2 + rnd(), z: rnd() })),
      drops: Array.from({ length: 220 }, () => ({ x: rnd(), y: rnd(), l: 0.3 + rnd(), v: 0.5 + rnd() })),
      blobs: Array.from({ length: 7 }, (_, i) => ({ x: rnd(), y: rnd(), r: 0.25 + rnd() * 0.3, p: rnd() * TAU, c: i % 3, s: 0.5 + rnd() })),
      stars: Array.from({ length: 320 }, () => ({ x: rnd() - 0.5, y: rnd() - 0.5, z: rnd() })),
      fl: Array.from({ length: 200 }, () => ({ x: rnd(), y: rnd(), v: 0.4 + rnd(), s: 0.6 + rnd() * 2.4, ph: rnd() * TAU, c: (rnd() * 3) | 0, r: rnd() * TAU, rs: (rnd() - 0.5) * 0.2 })),
      sph: Array.from({ length: 380 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 380; const r = Math.sqrt(1 - y * y); const a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; }),
    };
  }
  seed();
  // sp = Geschwindigkeitsfaktor dieses Frames (1 bei 60 fps, 0.5 bei 120 fps, gedrosselt bei reduzierter Bewegung)
  let sp = 1;
  function bg(c, a = 0.55, b = 0.12) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix(c[0], a)); g.addColorStop(1, mix(c[0], b)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  function glow(x, y, r, col, o) { if (r <= 0) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, o)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  function poly(x, y, r, n, rot) { ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + (i * TAU) / n; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.stroke(); }
  const L = () => { ctx.globalCompositeOperation = 'lighter'; };

  const D = {
    aurora(tt, b, c, e) {
      bg(c); L();
      for (let i = 0; i < 5; i++) {
        const col = c[1 + (i % 3)]; const base = H * (0.28 + i * 0.09); ctx.beginPath();
        for (let x = 0; x <= W + 20; x += 20) { const y = base + Math.sin(x * 0.0035 + tt * (0.25 + e * 0.4) + i * 1.7) * H * 0.09 * (1 + b * 0.6) + Math.sin(x * 0.011 - tt * 0.6 + i) * H * 0.025; if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.lineTo(W, H); ctx.lineTo(0, H);
        const g = ctx.createLinearGradient(0, base - H * 0.15, 0, base + H * 0.35); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.25, rgba(col, 0.22 + b * 0.15)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fill();
      }
    },
    pulse(tt, b, c, e, beat) {
      bg(c); const cx = W / 2; const cy = H * 0.42;
      if (beat) P.rings.push({ r: R * 0.05, c: c[1 + (P.rings.length % 3)], a: 0.9 });
      L();
      P.rings = P.rings.filter((r) => { r.r += R * 0.006 * (1 + e * 1.5) * sp; r.a *= 0.975 ** sp; ctx.strokeStyle = rgba(r.c, r.a); ctx.lineWidth = 2 + e * 6; ctx.beginPath(); ctx.arc(cx, cy, r.r, 0, TAU); ctx.stroke(); return r.a > 0.03 && r.r < R * 1.2; });
      for (const p of P.parts) { p.a += 0.002 * p.s * (1 + e * 3) * sp; const rr = R * (0.12 + p.r * 0.32) * (1 + b * 0.18); ctx.fillStyle = rgba(c[1 + ((p.z * 3) | 0)], 0.5 + b * 0.5); ctx.beginPath(); ctx.arc(cx + Math.cos(p.a) * rr, cy + Math.sin(p.a) * rr * 0.8, 1 + p.z * 2.5 * (1 + b), 0, TAU); ctx.fill(); }
      glow(cx, cy, R * 0.24 * (1 + b * 0.35), c[3], 0.75);
    },
    synthwave(tt, b, c) {
      const hz = H * 0.56; const g = ctx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, mix(c[0], 0.3)); g.addColorStop(1, rgba(c[1], 0.6)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz); ctx.fillStyle = mix(c[0], 0.12); ctx.fillRect(0, hz, W, H - hz);
      const sr = R * 0.2 * (1 + b * 0.06); const sg = ctx.createLinearGradient(0, hz - sr * 1.4, 0, hz); sg.addColorStop(0, rgba(c[3], 1)); sg.addColorStop(1, rgba(c[1], 1));
      ctx.save(); ctx.beginPath(); ctx.arc(W / 2, hz - sr * 0.35, sr, 0, TAU); ctx.clip(); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = mix(c[0], 0.3); for (let i = 0; i < 6; i++) ctx.fillRect(0, hz - sr * 0.25 + i * sr * 0.14, W, 2 + i * 1.6); ctx.restore();
      ctx.strokeStyle = rgba(c[2], 0.55 + b * 0.4); ctx.lineWidth = 1.5; const s = ((tt * st.bpm) / 120) % 1;
      for (let i = 0; i < 18; i++) { const z = (i + s) / 18; const y = hz + (H - hz) * z * z; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * W * 0.012, hz); ctx.lineTo(W / 2 + i * W * 0.16, H); ctx.stroke(); }
    },
    rain(tt, b, c, e) {
      bg(c); L();
      for (const k of P.blobs) glow((k.x + Math.sin(tt * 0.05 + k.p) * 0.05) * W, (k.y + Math.cos(tt * 0.04 + k.p) * 0.05) * H, k.r * R * 0.35, c[1 + k.c], 0.14 + b * 0.08);
      ctx.strokeStyle = rgba(c[2], 0.35); ctx.lineWidth = 1.2;
      for (const d of P.drops) { d.y += 0.004 * d.v * (1 + e * 2) * sp; if (d.y > 1.05) { d.y = -0.05; d.x = rnd(); } const x = d.x * W; const y = d.y * H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 18 * d.l * (1 + e)); ctx.stroke(); }
    },
    nebula(tt, b, c, e) {
      ctx.fillStyle = mix(c[0], 0.15); ctx.fillRect(0, 0, W, H); L();
      for (const k of P.blobs) glow((0.5 + Math.sin(tt * 0.07 * (1 + e) + k.p) * 0.38) * W, (0.45 + Math.cos(tt * 0.05 + k.p * 1.3) * 0.3) * H, k.r * Math.max(W, H) * 0.55 * (1 + b * 0.12), c[1 + k.c], 0.32);
      for (const p of P.parts) { ctx.fillStyle = `rgba(255,255,255,${0.25 + p.z * 0.5 * (0.5 + b)})`; ctx.fillRect((p.r * W + tt * 8 * p.s) % W, (p.a / TAU) * H, 1.4, 1.4); }
    },
    tunnel(tt, b, c, e) {
      bg(c, 0.2, 0.05); L(); const cx = W / 2; const cy = H * 0.45; const s = tt * (0.4 + e * 1.3); const f = s % 1; const o = Math.floor(s);
      for (let i = 0; i < 26; i++) { const z = i + f; const r = R * 0.03 * 1.17 ** z; if (r > R * 1.6) continue; ctx.strokeStyle = rgba(c[1 + ((((i - o) % 3) + 3) % 3)], Math.min(1, z / 14) * (0.45 + b * 0.55)); ctx.lineWidth = 1 + r * 0.012 * (1 + b); poly(cx, cy, r, 6, tt * 0.15 + i * 0.07); }
      glow(cx, cy, R * 0.12, c[3], 0.5);
    },
    bars(tt, b, c, e) {
      bg(c); const N = W < 600 ? 28 : 56; const bw = W / N; const base = H * 0.6;
      const g = ctx.createLinearGradient(0, base - H * 0.45, 0, base); g.addColorStop(0, rgba(c[3], 1)); g.addColorStop(0.5, rgba(c[1], 1)); g.addColorStop(1, rgba(c[2], 1));
      for (let i = 0; i < N; i++) { const h = (Math.abs(nz(i * 0.35, tt * (1 + e * 1.5))) * 0.7 + b * 0.35) * H * 0.44 * (0.35 + e * 0.65); ctx.fillStyle = g; ctx.globalAlpha = 1; ctx.fillRect(i * bw + 2, base - h, bw - 4, h); ctx.globalAlpha = 0.22; ctx.fillRect(i * bw + 2, base + 6, bw - 4, h * 0.45); }
      ctx.globalAlpha = 1;
    },
    warp(tt, b, c, e) {
      ctx.fillStyle = rgba(lerp(c[0], [0, 0, 0], 0.6), 0.35); ctx.fillRect(0, 0, W, H); L(); const cx = W / 2; const cy = H * 0.45; const dz = 0.004 * (1 + e * 4 + b * 3) * sp; ctx.lineCap = 'round';
      P.stars.forEach((s, i) => { const z0 = s.z; s.z -= dz; if (s.z <= 0.02) { s.z = 1; s.x = rnd() - 0.5; s.y = rnd() - 0.5; return; } ctx.strokeStyle = rgba(c[1 + (i % 3)], 0.4 + (1 - s.z) * 0.6); ctx.lineWidth = (1 - s.z) * 3; ctx.beginPath(); ctx.moveTo(cx + (s.x / z0) * W * 0.5, cy + (s.y / z0) * H * 0.5); ctx.lineTo(cx + (s.x / s.z) * W * 0.5, cy + (s.y / s.z) * H * 0.5); ctx.stroke(); });
    },
    embers(tt, b, c, e) {
      bg(c, 0.3, 0.08); L(); glow(W / 2, H * 1.08, R * 1.1, c[1], 0.55 + b * 0.2); glow(W / 2, H * 1.05, R * 0.6, c[3], 0.35);
      for (const p of P.fl) { p.y -= 0.0016 * p.v * (1 + e * 2) * sp; p.x += Math.sin(tt * 1.3 + p.ph) * 0.0007 * sp; if (p.y < -0.05) { p.y = 1.05; p.x = rnd(); } const a = Math.max(0, p.y) * (0.6 + 0.4 * Math.sin(tt * 6 + p.ph)); ctx.fillStyle = rgba(p.c ? c[3] : c[1], a); ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.s * (1 + b * 0.8), 0, TAU); ctx.fill(); }
    },
    ocean(tt, b, c, e) {
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.55); g.addColorStop(0, mix(c[0], 0.25)); g.addColorStop(1, rgba(c[1], 0.5)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const mx = W * 0.7; const my = H * 0.24; glow(mx, my, R * 0.3, c[3], 0.35 + b * 0.15); ctx.fillStyle = rgba(c[3], 0.95); ctx.beginPath(); ctx.arc(mx, my, R * 0.07, 0, TAU); ctx.fill();
      for (let k = 0; k < 6; k++) {
        const yb = H * (0.5 + k * 0.09); const amp = H * 0.018 * (1 + k * 0.45) * (1 + b * 0.5); ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W + 16; x += 16) ctx.lineTo(x, yb + Math.sin(x * 0.006 * (1 + k * 0.2) + tt * (0.35 + k * 0.12) * (1 + e)) * amp + Math.sin(x * 0.017 - tt * 0.8 + k) * amp * 0.35);
        ctx.lineTo(W, H); ctx.fillStyle = mix(lerp(c[2], c[0], k / 5), 0.55 - k * 0.06); ctx.fill();
        ctx.fillStyle = rgba(c[3], 0.18 * (1 - k / 6)); for (let j = 0; j < 3; j++) ctx.fillRect(mx - R * (0.05 + j * 0.02) + Math.sin(tt + k + j) * 8, yb + 4 + j * 6, R * (0.1 + j * 0.04), 2);
      }
    },
    kaleido(tt, b, c, e) {
      bg(c, 0.18, 0.05); L(); ctx.save(); ctx.translate(W / 2, H * 0.45); ctx.rotate(tt * 0.05 * (1 + e)); const n = 10;
      for (let s = 0; s < n; s++) {
        ctx.save(); ctx.rotate((s * TAU) / n); if (s % 2) ctx.scale(1, -1);
        for (let j = 0; j < 7; j++) { const d = R * (0.05 + j * 0.065) * (1 + b * 0.15); const a = Math.sin(tt * 0.3 * (1 + e) + j * 0.9) * 0.28; ctx.fillStyle = rgba(c[1 + (j % 3)], 0.45); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.5, R * 0.016 * (1 + j * 0.35) * (1 + b * 0.5), 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      ctx.restore();
    },
    lasers(tt, b, c, e) {
      bg(c, 0.12, 0.03); L(); const n = W < 600 ? 4 : 7;
      for (let j = 0; j < n; j++) {
        const ox = (W * (j + 0.5)) / n; const oy = H * 1.02;
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + Math.sin(tt * (0.35 + e * 0.6) + j * 1.3 + k * 2) * 0.75 * (1 + b * 0.2); const len = R * 1.9; const x = ox + Math.cos(a) * len; const y = oy + Math.sin(a) * len; const col = c[1 + ((j + k) % 3)];
          ctx.strokeStyle = rgba(col, 0.07); ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
          ctx.strokeStyle = rgba(col, 0.55 + b * 0.4); ctx.lineWidth = 1.5 + b * 3; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
        }
        glow(ox, H, R * 0.12, c[1 + (j % 3)], 0.5);
      }
    },
    sphere(tt, b, c, e) {
      bg(c, 0.25, 0.06); L(); const cx = W / 2; const cy = H * 0.43; const r = R * 0.3 * (1 + b * 0.12); const ay = tt * 0.3 * (1 + e); const ax = 0.4 + Math.sin(tt * 0.2) * 0.2;
      const cy1 = Math.cos(ay); const sy = Math.sin(ay); const cx1 = Math.cos(ax); const sx = Math.sin(ax);
      for (const [x, y, z] of P.sph) { const x1 = x * cy1 + z * sy; const z1 = -x * sy + z * cy1; const y1 = y * cx1 - z1 * sx; const z2 = y * sx + z1 * cx1; const f = (z2 + 1) / 2; ctx.fillStyle = rgba(f > 0.5 ? c[1] : c[2], 0.2 + f * 0.75); ctx.beginPath(); ctx.arc(cx + x1 * r, cy + y1 * r, 0.8 + f * 2.2 * (1 + b * 0.6), 0, TAU); ctx.fill(); }
      ctx.strokeStyle = rgba(c[3], 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.45, r * 0.32, Math.sin(tt * 0.1) * 0.2, 0, TAU); ctx.stroke();
    },
    lava(tt, b, c, e) {
      bg(c, 0.4, 0.15); ctx.globalCompositeOperation = 'screen';
      for (const k of P.blobs) {
        const x = (0.2 + k.x * 0.6 + Math.sin(tt * 0.09 + k.p) * 0.08) * W; const y = (0.5 + Math.sin(tt * 0.11 * k.s * (1 + e * 0.5) + k.p) * 0.42) * H; const r = R * (0.1 + k.r * 0.18) * (1 + b * 0.1);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r); const col = c[1 + k.c]; g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(0.62, rgba(col, 0.85)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    },
    confetti(tt, b, c, e, beat) {
      bg(c);
      for (const p of P.fl) {
        p.y += 0.0018 * p.v * (1 + e) * (beat ? 3 : 1) * sp; p.x += Math.sin(tt + p.ph) * 0.0008 * sp; p.r += p.rs * (1 + e) * sp; if (p.y > 1.05) { p.y = -0.05; p.x = rnd(); }
        ctx.save(); ctx.translate(p.x * W, p.y * H); ctx.rotate(p.r); ctx.scale(Math.cos(p.r * 2), 1); ctx.fillStyle = rgba(c[1 + p.c], 0.9); ctx.fillRect(-p.s * 3, -p.s * 1.4, p.s * 6, p.s * 2.8); ctx.restore();
      }
    },
    tiles(tt, b, c, e, beat) {
      bg(c, 0.2, 0.05); const cols = W < 600 ? 7 : 14; const s = W / cols; const rows = Math.ceil(H / s); const n = cols * rows;
      if (P.tiles.length !== n) P.tiles = new Array(n).fill(0);
      if (beat) for (let k = 0; k < 2 + e * 10; k++) P.tiles[(rnd() * n) | 0] = 1;
      const decay = 0.93 ** sp;
      for (let i = 0; i < n; i++) { const v = (P.tiles[i] *= decay); const x = (i % cols) * s; const y = ((i / cols) | 0) * s; ctx.fillStyle = rgba(c[1 + (i % 3)], 0.05 + v * 0.8); ctx.fillRect(x + 3, y + 3, s - 6, s - 6); }
    },
    vinyl(tt, b, c, e, beat) {
      bg(c); const cx = W / 2; const cy = H * 0.42; const r = R * 0.32 * (1 + b * 0.03); const rot = (tt * TAU * 33.3) / 60;
      if (beat) P.rings.push({ r, c: c[1 + (P.rings.length % 3)], a: 0.6 });
      L(); P.rings = P.rings.filter((q) => { q.r += R * 0.004 * (1 + e) * sp; q.a *= 0.97 ** sp; ctx.strokeStyle = rgba(q.c, q.a); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, q.r, 0, TAU); ctx.stroke(); return q.a > 0.03; });
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0c0b10'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      for (let k = 0; k < 28; k++) { ctx.strokeStyle = `rgba(255,255,255,${k % 6 ? 0.035 : 0.08})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r * (0.38 + k * 0.022), 0, TAU); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = r * 0.5; for (const o of [0, Math.PI]) { ctx.beginPath(); ctx.arc(cx, cy, r * 0.68, rot + o, rot + o + 0.35); ctx.stroke(); }
      ctx.fillStyle = rgba(c[1], 1); ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(c[3], 1); ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, rot, rot + 1.1); ctx.lineTo(cx, cy); ctx.fill();
      ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.025, 0, TAU); ctx.fill();
    },
    mountains(tt, b, c, e) {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix(c[0], 0.3)); g.addColorStop(0.6, rgba(c[1], 0.55)); g.addColorStop(1, mix(c[0], 0.2)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (const p of P.parts) { ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.5 * Math.abs(Math.sin(tt + p.a * 4)) * p.z})`; ctx.fillRect(p.r * W, (p.a / TAU) * H * 0.5, 1.5, 1.5); }
      glow(W * 0.32, H * 0.36, R * 0.32, c[3], 0.4 + b * 0.2); ctx.fillStyle = rgba(c[3], 0.95); ctx.beginPath(); ctx.arc(W * 0.32, H * 0.36, R * 0.08 * (1 + b * 0.05), 0, TAU); ctx.fill();
      for (let k = 0; k < 4; k++) {
        const yb = H * (0.55 + k * 0.1); const a = H * (0.16 - k * 0.025); const f = 0.003 + k * 0.0012; const off = tt * (6 + k * 10) * (0.5 + e); ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W + 10; x += 10) { const u = (x + off) * f; ctx.lineTo(x, yb - (Math.abs(Math.sin(u + k * 2)) * a + Math.sin(u * 2.3 + k) * a * 0.35)); }
        ctx.lineTo(W, H); ctx.fillStyle = mix(lerp(c[2], c[0], 0.3 + k * 0.2), 0.45 - k * 0.08); ctx.fill();
      }
    },
    snow(tt, b, c, e) {
      bg(c, 0.4, 0.12); glow(W / 2, H * 1.1, R * 0.9, c[2], 0.35);
      for (const p of P.fl) { p.y += 0.0007 * p.v * (1 + e * 1.5) * sp; p.x += Math.sin(tt * 0.8 + p.ph) * 0.0005 * sp; if (p.y > 1.03) { p.y = -0.03; p.x = rnd(); } ctx.fillStyle = `rgba(255,255,255,${0.35 + p.s * 0.2})`; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.s * (1 + b * 0.3), 0, TAU); ctx.fill(); }
      L(); for (const k of P.blobs) glow((k.x + Math.sin(tt * 0.03 + k.p) * 0.05) * W, ((k.y + tt * 0.01 * k.s) % 1) * H, R * 0.05 * (1 + k.r), c[3], 0.12);
    },
    fireflies(tt, b, c) {
      bg(c, 0.2, 0.06); ctx.fillStyle = mix(c[0], 0.06); ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, H * 0.86 - Math.abs(Math.sin(x * 0.05)) * H * 0.04 - Math.sin(x * 0.013) * H * 0.03);
      ctx.lineTo(W, H); ctx.fill(); L();
      P.fl.slice(0, 80).forEach((p, i) => { const x = (p.x + Math.sin(tt * 0.13 * p.v + p.ph) * 0.06) * W; const y = (0.15 + p.y * 0.7 + Math.cos(tt * 0.11 * p.v + p.ph) * 0.05) * H; const g = (Math.sin(tt * 1.4 * p.v + p.ph) * 0.5 + 0.5) ** 3 * (1 + b * 0.6); glow(x, y, 8 + g * 26, c[i % 2 ? 3 : 1], 0.6 * g); ctx.fillStyle = `rgba(255,255,230,${Math.min(1, g)})`; ctx.fillRect(x - 1, y - 1, 2, 2); });
    },
    spiral(tt, b, c, e) {
      bg(c, 0.18, 0.04); L(); const cx = W / 2; const cy = H * 0.43; glow(cx, cy, R * 0.22 * (1 + b * 0.2), c[3], 0.6);
      for (let i = 0; i < 600; i++) { const arm = i % 3; const d = i / 600; const a = d * 9 + arm * 2.094 + tt * 0.22 * (1 + e); const r = d * R * 0.62 * (1 + b * 0.1); ctx.fillStyle = rgba(c[1 + arm], 0.25 + (1 - d) * 0.6); ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.62, 1 + (1 - d) * 2.6, 1 + (1 - d) * 2.6); }
    },
    scope(tt, b, c, e) {
      bg(c, 0.15, 0.04); ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      L(); const cy = H * 0.42;
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = rgba(c[1 + k], 0.85); ctx.lineWidth = 2.5; ctx.shadowColor = rgba(c[1 + k], 1); ctx.shadowBlur = 14; ctx.beginPath();
        for (let x = 0; x <= W; x += 5) { const u = x / W; const y = cy + nz(u * 8 + k * 2, tt * (1 + e) + k) * H * 0.17 * (0.35 + e) * (1 + b) * Math.sin(Math.PI * u); if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    },
  };


  // ------------------------------------------------------------ Generativ (Standard): fließendes Cover + wechselnde Motive
  // Hintergrund ist immer das weichgezeichnete Albumcover, das langsam fließt und dreht.
  // Darüber laufen ein bis zwei Motive, die sich laufend neu zusammensetzen: Art, Menge, Tempo, Richtung,
  // Symmetrie und Farben werden bei jedem Wechsel neu ausgewürfelt – gewichtet nach Genre, Künstler, Titel
  // und Energie. Dadurch entsteht nie eine feste, wiederkehrende Schleife.
  const G = { art: null, moves: [], layers: [], next: 0, fresh: true, bias: {}, hint: {}, first: null };
  const MT = ['flow', 'ribbons', 'bokeh', 'rays', 'rings', 'orbit', 'lines', 'shards', 'stars', 'drift', 'grid', 'blobs'];
  const SOFT = new Set(['ribbons', 'bokeh', 'blobs', 'orbit', 'drift']);
  const rr = (a, b) => a + rnd() * (b - a);
  const ri = (a, b) => Math.floor(rr(a, b + 1));
  const chance = (p) => rnd() < p;
  const K = () => Math.max(0.45, Math.min(1.4, (W * H) / (1280 * 800)));

  // Cover auf 32×32 verkleinern und zweimal weichzeichnen (ohne ctx.filter, das Safari nicht kann)
  function blurArt(src) {
    const N = 32; const c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, N, N);
    const im = x.getImageData(0, 0, N, N); const d = im.data; const tmp = new Float32Array(d.length); const RB = 3;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < N; y++) for (let x0 = 0; x0 < N; x0++) for (let ch = 0; ch < 3; ch++) {
        let s = 0; for (let k = -RB; k <= RB; k++) s += d[(y * N + Math.min(N - 1, Math.max(0, x0 + k))) * 4 + ch]; tmp[(y * N + x0) * 4 + ch] = s / (RB * 2 + 1);
      }
      for (let y = 0; y < N; y++) for (let x0 = 0; x0 < N; x0++) for (let ch = 0; ch < 3; ch++) {
        let s = 0; for (let k = -RB; k <= RB; k++) s += tmp[(Math.min(N - 1, Math.max(0, y + k)) * N + x0) * 4 + ch]; d[(y * N + x0) * 4 + ch] = s / (RB * 2 + 1);
      }
    }
    x.putImageData(im, 0, 0);
    return c;
  }
  // Ohne Cover: weiche Farbflächen aus der Palette
  function paletteArt(cols) {
    const N = 32; const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    x.fillStyle = rgba(cols[0], 1); x.fillRect(0, 0, N, N);
    for (let i = 0; i < 4; i++) {
      const px = rnd() * N; const py = rnd() * N; const g = x.createRadialGradient(px, py, 0, px, py, N * rr(0.4, 0.7));
      g.addColorStop(0, rgba(cols[1 + (i % 3)], 0.85)); g.addColorStop(1, rgba(cols[1 + (i % 3)], 0)); x.fillStyle = g; x.fillRect(0, 0, N, N);
    }
    return c;
  }
  function newMoves() {
    G.moves = [0, 1, 2].map((i) => ({ a: rr(0, TAU), w: rr(0.012, 0.035) * (chance(0.5) ? 1 : -1), fx: rr(0.02, 0.06), fy: rr(0.02, 0.06), ph: rr(0, TAU), s: i ? rr(0.9, 1.25) : 1.5 }));
  }
  // Hintergrund erst klein (1/6) zeichnen und dann einmal hochskalieren – spart viel Rechenzeit
  const bgc = document.createElement('canvas'); const bgx = bgc.getContext('2d');
  function drawArt(tt, b, c) {
    const w = Math.max(16, Math.ceil(W / 6)); const h = Math.max(16, Math.ceil(H / 6));
    if (bgc.width !== w || bgc.height !== h) { bgc.width = w; bgc.height = h; }
    bgx.globalAlpha = 1; bgx.fillStyle = mix(c[0], 1); bgx.fillRect(0, 0, w, h);
    if (G.art) {
      const D2 = Math.hypot(w, h); bgx.imageSmoothingEnabled = true;
      G.moves.forEach((m, i) => {
        bgx.save(); bgx.globalAlpha = i ? 0.38 : 1;
        bgx.translate(w / 2 + Math.sin(tt * m.fx + m.ph) * w * 0.1, h / 2 + Math.cos(tt * m.fy + m.ph * 2) * h * 0.1);
        bgx.rotate(m.a + tt * m.w);
        const s = D2 * m.s * (1 + b * 0.03 + kick * 0.05); bgx.drawImage(G.art, -s / 2, -s / 2, s, s); bgx.restore();
      });
    }
    bgx.globalAlpha = 1; bgx.fillStyle = 'rgba(0,0,0,0.32)'; bgx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low'; ctx.drawImage(bgc, 0, 0, W, H);
  }

  // Motive: jede Fabrik würfelt ihre Eigenschaften neu aus und liefert eine draw-Funktion (a = Ein-/Ausblendung)
  const M = {
    flow(e) { // Partikel folgen einem sich langsam verändernden Strömungsfeld
      const n = Math.round(rr(160, 420) * K()); const f = rr(0.0012, 0.004); const curl = rr(1, 3); const v = rr(0.8, 2.4) * (0.6 + e); const w = rr(0.8, 2.2); const z = rr(0, 100); const tl = rr(3, 9);
      const ps = Array.from({ length: n }, () => ({ x: rnd() * W, y: rnd() * H, k: (rnd() * 3) | 0, l: rr(60, 400) }));
      return (tt, b, c, a) => {
        L(); ctx.lineWidth = w; ctx.lineCap = 'round'; const paths = [new Path2D(), new Path2D(), new Path2D()]; const s = v * sp * (1 + b * 1.2);
        for (const q of ps) {
          const ang = (Math.sin(q.x * f + tt * 0.07 + z) + Math.sin(q.y * f * 1.31 - tt * 0.05 + z) + Math.sin((q.x - q.y) * f * 0.6 + tt * 0.03)) * curl;
          const dx = Math.cos(ang) * s; const dy = Math.sin(ang) * s; q.x += dx; q.y += dy; q.l -= sp;
          if (q.l < 0 || q.x < -20 || q.x > W + 20 || q.y < -20 || q.y > H + 20) { q.x = rnd() * W; q.y = rnd() * H; q.l = rr(60, 400); continue; }
          paths[q.k].moveTo(q.x, q.y); paths[q.k].lineTo(q.x - dx * tl, q.y - dy * tl);
        }
        for (let k = 0; k < 3; k++) { ctx.strokeStyle = rgba(c[1 + k], 0.55 * a); ctx.stroke(paths[k]); }
      };
    },
    ribbons(e) { // seidige Bänder aus vielen feinen Linien
      const n = ri(2, 4); const rot = rr(-0.6, 0.6) + (chance(0.25) ? Math.PI / 2 : 0); const th = ri(10, 18); const v = rr(0.15, 0.5) * (0.6 + e);
      const rb = Array.from({ length: n }, (_, i) => ({ y: rr(0.2, 0.8), f1: rr(0.6, 2.2), f2: rr(2, 5), ph: rr(0, TAU), amp: rr(0.06, 0.18), w: rr(0.03, 0.09), k: i % 3 }));
      return (tt, b, c, a) => {
        L(); ctx.translate(W / 2, H / 2); ctx.rotate(rot); const D2 = Math.hypot(W, H); const steps = 70; ctx.lineWidth = 1.2;
        for (const r of rb) {
          ctx.strokeStyle = rgba(c[1 + r.k], 0.17 * a * (1 + b * 0.6));
          for (let j = 0; j < th; j++) {
            const off = (j / th - 0.5) * r.w * H * (1 + Math.sin(tt * 0.3 + r.ph + j * 0.2) * 0.4); ctx.beginPath();
            for (let s = 0; s <= steps; s++) {
              const u = s / steps - 0.5; const x = u * D2;
              const y = (r.y - 0.5) * H + Math.sin(u * TAU * r.f1 + tt * v + r.ph) * r.amp * H + Math.sin(u * TAU * r.f2 - tt * v * 1.7 + r.ph + j * 0.05) * r.amp * H * 0.3 + off;
              if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            }
            ctx.stroke();
          }
        }
      };
    },
    bokeh(e) { // weiche Lichtkreise mit Tiefe
      const n = Math.round(rr(14, 36) * K()); const vx = rr(-0.4, 0.4) * (0.5 + e); const vy = rr(-0.4, 0.4) * (0.5 + e);
      const bs = Array.from({ length: n }, () => ({ x: rnd(), y: rnd(), r: rr(0.02, 0.11), z: rr(0.3, 1), k: (rnd() * 3) | 0, ph: rr(0, TAU) }));
      return (tt, b, c, a) => {
        L();
        for (const q of bs) {
          q.x = (q.x + vx * 0.0006 * q.z * sp + 1) % 1; q.y = (q.y + vy * 0.0006 * q.z * sp + 1) % 1;
          const r = q.r * R * (1 + b * 0.15 * q.z); const tw = 0.6 + 0.4 * Math.sin(tt * 0.7 + q.ph); const x = q.x * (W + 2 * r) - r; const y = q.y * (H + 2 * r) - r;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r); const col = c[1 + q.k];
          g.addColorStop(0, rgba(col, 0.32 * a * tw)); g.addColorStop(0.7, rgba(col, 0.2 * a * tw)); g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        }
      };
    },
    rays(e) { // Lichtstrahlen aus einer zufälligen Richtung
      const o = [[0.5, -0.1], [0.5, 1.1], [-0.1, -0.1], [1.1, -0.1], [0.5, 0.5], [-0.1, 1.1], [1.1, 1.1]][ri(0, 6)];
      const n = ri(6, 20); const spread = rr(0.4, 1.3); const w = rr(0.02, 0.07); const fq = rr(0.08, 0.3) * (0.6 + e); const full = o[0] === 0.5 && o[1] === 0.5;
      const base = Math.atan2(0.5 - o[1], 0.5 - o[0]);
      const rs = Array.from({ length: n }, (_, i) => ({ ph: rr(0, TAU), k: i % 3, w: w * rr(0.5, 1.5) }));
      return (tt, b, c, a) => {
        L(); const ox = o[0] * W; const oy = o[1] * H; const len = Math.hypot(W, H) * 1.2;
        rs.forEach((r, i) => {
          const ang = full ? (i / n) * TAU + tt * fq * 0.3 : base + (i / (n - 1) - 0.5) * spread * 2 + Math.sin(tt * fq + r.ph) * 0.25;
          const ex = ox + Math.cos(ang) * len; const ey = oy + Math.sin(ang) * len; const g = ctx.createLinearGradient(ox, oy, ex, ey); const col = c[1 + r.k];
          const al = 0.22 * a * (0.6 + b * 0.8) * (0.6 + 0.4 * Math.sin(tt * 1.3 + r.ph));
          g.addColorStop(0, rgba(col, al)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(ang - r.w) * len, oy + Math.sin(ang - r.w) * len); ctx.lineTo(ox + Math.cos(ang + r.w) * len, oy + Math.sin(ang + r.w) * len); ctx.fill();
        });
      };
    },
    rings(e) { // Ringe oder Vielecke im Takt
      const sides = [0, 0, 3, 4, 5, 6][ri(0, 5)]; const every = [1, 1, 2, 4][ri(0, 3)]; const v = rr(0.004, 0.011) * (0.6 + e); const lw = rr(1, 5); const spin = rr(-0.5, 0.5);
      const cx0 = rr(0.3, 0.7); const cy0 = rr(0.3, 0.7); const list = []; let last = -1e9;
      return (tt, b, c, a) => {
        if (tt - last > (60 / st.bpm) * every) { last = tt; list.push({ r: R * 0.03, k: list.length % 3, al: 1, rot: rr(0, TAU) }); }
        L(); ctx.lineWidth = lw; const cx = (cx0 + Math.sin(tt * 0.05) * 0.1) * W; const cy = (cy0 + Math.cos(tt * 0.04) * 0.1) * H;
        for (let i = list.length - 1; i >= 0; i--) {
          const q = list[i]; q.r += R * v * sp; q.al *= 0.986 ** sp; q.rot += spin * 0.01 * sp;
          if (q.al < 0.03 || q.r > R * 1.5) { list.splice(i, 1); continue; }
          ctx.strokeStyle = rgba(c[1 + q.k], q.al * a * 0.8);
          if (sides) poly(cx, cy, q.r, sides, q.rot); else { ctx.beginPath(); ctx.arc(cx, cy, q.r, 0, TAU); ctx.stroke(); }
        }
      };
    },
    orbit(e) { // Mandala aus kreisenden Punkten mit zufälliger Symmetrie
      const k = ri(3, 9); const n = ri(40, 110); const mirror = chance(0.5); const sz = rr(1, 3); const v = rr(0.05, 0.2) * (0.6 + e);
      const ps = Array.from({ length: n }, () => ({ r: rr(0.08, 0.62), a: rr(0, TAU), w: rr(-1, 1), f: rr(1, 4), ph: rr(0, TAU), c: (rnd() * 3) | 0 }));
      return (tt, b, c, a) => {
        L(); const cx = W / 2; const cy = H / 2; const RR = R * 0.75; const s = sz * (1 + b);
        for (const q of ps) {
          const ang = q.a + tt * v * q.w; const rad = q.r * RR * (1 + 0.15 * Math.sin(tt * 0.3 * q.f + q.ph)) * (1 + b * 0.08);
          const x0 = Math.cos(ang) * rad; const y0 = Math.sin(ang * q.f * 0.5) * rad * 0.35; ctx.fillStyle = rgba(c[1 + q.c], 0.7 * a);
          for (let j = 0; j < k; j++) { const t2 = (j * TAU) / k; const cs = Math.cos(t2); const sn = Math.sin(t2); const yy = mirror && j % 2 ? -y0 : y0; ctx.fillRect(cx + x0 * cs - yy * sn, cy + x0 * sn + yy * cs, s, s); }
        }
      };
    },
    lines(e) { // gestapelte Wellenlinien, mal waagerecht, mal senkrecht
      const n = ri(14, 32); const vert = chance(0.3); const amp = rr(0.02, 0.06); const f = rr(3, 9); const v = rr(0.3, 1) * (0.6 + e);
      return (tt, b, c, a) => {
        L(); const Lw = vert ? H : W; const Ls = vert ? W : H; ctx.lineWidth = 1.5;
        for (let i = 0; i < n; i++) {
          const base = Ls * (0.1 + (0.8 * i) / (n - 1)); ctx.beginPath();
          for (let s = 0; s <= 80; s++) {
            const u = s / 80; const env = Math.sin(Math.PI * u) ** 2; const d = -Math.abs(nz(u * f + i * 0.37, tt * v + i * 0.2)) * amp * Ls * env * (1 + b * 0.8) * 3;
            const p1 = u * Lw; const p2 = base + d; if (vert) { if (s) ctx.lineTo(p2, p1); else ctx.moveTo(p2, p1); } else if (s) ctx.lineTo(p1, p2); else ctx.moveTo(p1, p2);
          }
          ctx.strokeStyle = rgba(c[1 + (i % 3)], 0.5 * a); ctx.stroke();
        }
      };
    },
    shards(e) { // schwebende, sich drehende Glasscherben
      const n = Math.round(rr(6, 16) * K()); const v = rr(0.2, 0.8) * (0.5 + e);
      const sh = Array.from({ length: n }, () => ({ x: rr(0, 1.2), y: rr(0, 1.2), s: rr(0.04, 0.15), n: ri(3, 5), r: rr(0, TAU), w: rr(-0.015, 0.015), dx: rr(-1, 1), dy: rr(-1, 1), k: (rnd() * 3) | 0 }));
      return (tt, b, c, a) => {
        L(); ctx.lineWidth = 1.5;
        for (const q of sh) {
          q.x = (((q.x + q.dx * 0.0006 * v * sp) % 1.2) + 1.2) % 1.2; q.y = (((q.y + q.dy * 0.0006 * v * sp) % 1.2) + 1.2) % 1.2; q.r += q.w * sp * (1 + b);
          const x = (q.x - 0.1) * W; const y = (q.y - 0.1) * H; const r = q.s * R * (1 + b * 0.1); ctx.beginPath();
          for (let j = 0; j < q.n; j++) { const an = q.r + (j * TAU) / q.n; if (j) ctx.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); else ctx.moveTo(x + Math.cos(an) * r, y + Math.sin(an) * r); }
          ctx.closePath(); ctx.fillStyle = rgba(c[1 + q.k], 0.1 * a); ctx.fill(); ctx.strokeStyle = rgba(c[1 + q.k], 0.55 * a); ctx.stroke();
        }
      };
    },
    stars(e) { // Sternenfeld, von gemächlich bis Warp
      const n = Math.round(rr(150, 320) * K()); const v = rr(0.3, 3) * (0.4 + e); const cx0 = rr(0.35, 0.65); const cy0 = rr(0.35, 0.65);
      const ps = Array.from({ length: n }, () => ({ x: rnd() - 0.5, y: rnd() - 0.5, z: rnd(), k: (rnd() * 3) | 0 }));
      return (tt, b, c, a) => {
        L(); ctx.lineCap = 'round'; ctx.lineWidth = 1.6; const cx = cx0 * W; const cy = cy0 * H; const dz = 0.0015 * v * sp * (1 + b * 2); const paths = [new Path2D(), new Path2D(), new Path2D()];
        for (const s of ps) {
          const z0 = s.z; s.z -= dz; if (s.z <= 0.02) { s.z = 1; s.x = rnd() - 0.5; s.y = rnd() - 0.5; continue; }
          paths[s.k].moveTo(cx + (s.x / z0) * W * 0.5, cy + (s.y / z0) * H * 0.5); paths[s.k].lineTo(cx + (s.x / s.z) * W * 0.5 + 0.5, cy + (s.y / s.z) * H * 0.5 + 0.5);
        }
        for (let k = 0; k < 3; k++) { ctx.strokeStyle = rgba(c[1 + k], 0.8 * a); ctx.stroke(paths[k]); }
      };
    },
    drift(e, hint) { // Regen, Glut, Schnee oder Staub
      const kind = hint || ['rain', 'embers', 'snow', 'dust'][ri(0, 3)];
      const cfg = {
        rain: [Math.PI / 2 + rr(-0.25, 0.25), true, rr(6, 12), 220],
        embers: [-Math.PI / 2 + rr(-0.3, 0.3), false, rr(1, 2.5), 130],
        snow: [Math.PI / 2 + rr(-0.2, 0.2), false, rr(0.6, 1.4), 170],
        dust: [rr(0, TAU), false, rr(0.3, 0.8), 200],
      }[kind];
      const [dir, streak, v0] = cfg; const n = Math.round(cfg[3] * K()); const v = v0 * (0.6 + e * 0.8);
      const ps = Array.from({ length: n }, () => ({ x: rnd() * W, y: rnd() * H, s: rr(0.6, 2.6), ph: rr(0, TAU), k: (rnd() * 3) | 0 }));
      return (tt, b, c, a) => {
        L(); const dx = Math.cos(dir) * v * sp; const dy = Math.sin(dir) * v * sp; ctx.lineWidth = 1.2;
        for (const q of ps) {
          q.x += dx * q.s * 0.6 + (streak ? 0 : Math.sin(tt * 1.1 + q.ph) * 0.4 * sp); q.y += dy * q.s * 0.6;
          if (q.y > H + 20) q.y = -20; if (q.y < -20) q.y = H + 20; if (q.x > W + 20) q.x = -20; if (q.x < -20) q.x = W + 20;
          const col = kind === 'snow' ? [255, 255, 255] : c[1 + q.k];
          if (streak) { ctx.strokeStyle = rgba(col, 0.4 * a); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - dx * 3 * q.s, q.y - dy * 3 * q.s); ctx.stroke(); }
          else { const fl = kind === 'embers' ? 0.5 + 0.5 * Math.sin(tt * 5 + q.ph) : 1; ctx.fillStyle = rgba(col, (kind === 'dust' ? 0.35 : 0.7) * a * fl); ctx.beginPath(); ctx.arc(q.x, q.y, q.s * (1 + b * 0.5), 0, TAU); ctx.fill(); }
        }
      };
    },
    grid(e) { // Punktraster mit wandernden Wellen
      const gap = rr(30, 58); const f = rr(0.008, 0.025); const v = rr(1, 3) * (0.5 + e); const hex = chance(0.5); const mv = rr(0.03, 0.08); const ph = rr(0, TAU);
      return (tt, b, c, a) => {
        L(); const cx = (0.5 + Math.sin(tt * mv + ph) * 0.4) * W; const cy = (0.5 + Math.cos(tt * mv * 1.3 + ph) * 0.4) * H; const paths = [new Path2D(), new Path2D(), new Path2D()];
        for (let j = 0, y = gap / 2; y < H + gap; y += gap * (hex ? 0.866 : 1), j++) {
          for (let i = 0, x = (hex && j % 2 ? gap : gap / 2); x < W + gap; x += gap, i++) {
            const d = Math.hypot(x - cx, y - cy); const w = (Math.sin(d * f - tt * v) + 1) / 2; const r = gap * (0.04 + w * w * 0.2) * (1 + b * 0.4);
            const p = paths[(i + j) % 3]; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU);
          }
        }
        for (let k = 0; k < 3; k++) { ctx.fillStyle = rgba(c[1 + k], 0.5 * a); ctx.fill(paths[k]); }
      };
    },
    blobs(e) { // große, weiche Farbwolken
      const n = ri(3, 6); const v = rr(0.05, 0.15) * (0.6 + e);
      const bl = Array.from({ length: n }, (_, i) => ({ fx: rr(0.5, 1.5), fy: rr(0.5, 1.5), ph: rr(0, TAU), r: rr(0.25, 0.5), k: i % 3 }));
      return (tt, b, c, a) => {
        ctx.globalCompositeOperation = 'screen';
        for (const q of bl) {
          const x = (0.5 + Math.sin(tt * v * q.fx + q.ph) * 0.38) * W; const y = (0.5 + Math.cos(tt * v * q.fy + q.ph * 1.7) * 0.38) * H; const r = q.r * R * (1 + b * 0.08);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(c[1 + q.k], 0.4 * a)); g.addColorStop(1, rgba(c[1 + q.k], 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
      };
    },
  };

  function spawn() {
    const alive = new Set(G.layers.map((l) => l.type)); const e = st.eT;
    let type = null;
    if (G.fresh && G.first && !alive.has(G.first)) type = G.first;
    if (!type) {
      const ws = MT.map((m) => (alive.has(m) ? 0 : (1 + (G.bias[m] || 0)) * (SOFT.has(m) ? 1.5 - e : 0.5 + e)));
      let x = rnd() * ws.reduce((s, w) => s + w, 0); type = MT[MT.length - 1];
      for (let i = 0; i < MT.length; i++) { x -= ws[i]; if (x <= 0) { type = MT[i]; break; } }
    }
    G.fresh = false;
    const life = rr(20, 45) / (0.7 + e * 0.6);
    G.layers.push({ type, born: clock, life, draw: M[type](e, G.hint[type]) });
    G.next = clock + life * rr(0.4, 0.6);
  }
  function drawGen(tt, b, c) {
    drawArt(tt, b, c);
    G.layers = G.layers.filter((l) => clock - l.born < l.life);
    if (!G.layers.length || clock >= G.next) spawn();
    for (const l of G.layers) {
      const age = clock - l.born; const a = Math.max(0, Math.min(1, age / 4, (l.life - age) / 4));
      ctx.save(); l.draw(tt, b, c, a); ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    glow(W / 2, H / 2, R * 0.7, [0, 0, 0], 0.35); // ruhige Mitte für Titel und Interpret
  }
  // Neuer Song: alles neu würfeln (die Überblendung übernimmt der Schnappschuss)
  function genReset(cols) {
    G.art = paletteArt(cols); newMoves(); G.layers = []; G.next = clock; G.fresh = true;
  }

  // ------------------------------------------------------------ Tipp-Effekte (eigene Ebene, auch über dem Musikvideo)
  // Jeder Tipp würfelt eine von fünf kurzen Formen (Funkenring, Sternschnuppen, Wellen, Konfetti, Blütenblätter)
  // in den aktuellen Cover-Farben; nach ca. 1 s ist alles verglüht.
  let FX = []; let fxDirty = false;
  // Rückwirkung auf den Hintergrund: Druckwelle (Linse + Lichtring) am Tippunkt und ein kurzer Puls der ganzen Szene
  let WAVES = []; let kick = 0;
  function bgHit(x, y, str) {
    const RM = RMQ.matches;
    kick = Math.min(1.4, kick + (RM ? 0.3 : 0.9) * str);
    WAVES.push({ x, y, t0: performance.now(), life: RM ? 700 : 1000, str: RM ? 0.3 : str });
    if (WAVES.length > 6) WAVES.shift();
    const v = root?.querySelector('.stage-video');
    if (vid.frame && v?.animate && !RM) { // Musikvideo: kurzes Aufzoomen zum Tippunkt hin und Aufhellen
      v.style.transformOrigin = `${x}px ${y}px`;
      v.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: `scale(${1 + 0.04 * str})`, filter: `brightness(${1 + 0.35 * str}) saturate(${1 + 0.3 * str})`, offset: 0.18 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 700, easing: 'ease-out' });
    }
  }
  function drawWaves(now) {
    if (!WAVES.length) return;
    const c = st.cur;
    WAVES = WAVES.filter((w) => {
      const p = (now - w.t0) / w.life; if (p >= 1) return false;
      const e = easeOut(p); const r = R * (0.04 + e * 0.55); const k = (1 - p) * w.str;
      // Linse: der Hintergrund innerhalb der Welle wird kurz vergrößert (wölbt sich auf)
      const z = 1 + 0.12 * k; const sr = r / z;
      ctx.save(); ctx.beginPath(); ctx.arc(w.x, w.y, r, 0, TAU); ctx.clip(); ctx.globalAlpha = Math.min(1, k * 1.2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cv, (w.x - sr) * DPR, (w.y - sr) * DPR, sr * 2 * DPR, sr * 2 * DPR, (w.x - r) * DPR, (w.y - r) * DPR, r * 2 * DPR, r * 2 * DPR);
      ctx.restore();
      // Lichtring in Cover-Farbe, der durch den Hintergrund läuft
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(w.x, w.y, r * 0.7, w.x, w.y, r * 1.02);
      g.addColorStop(0, rgba(c[1], 0)); g.addColorStop(0.75, rgba(c[2], 0.28 * k)); g.addColorStop(0.92, rgba(c[3], 0.45 * k)); g.addColorStop(1, rgba(c[3], 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.x, w.y, r * 1.02, 0, TAU); ctx.fill();
      // Aufhellung um den Tippunkt
      const g2 = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, R * 0.45);
      g2.addColorStop(0, rgba(c[1], 0.22 * k)); g2.addColorStop(1, rgba(c[1], 0));
      ctx.fillStyle = g2; ctx.fillRect(w.x - R * 0.45, w.y - R * 0.45, R * 0.9, R * 0.9);
      ctx.restore();
      return true;
    });
  }
  const easeOut = (p) => 1 - (1 - p) ** 3;
  function tapFx(x, y) {
    const kind = ri(0, 4); const RM = RMQ.matches;
    const n = RM ? 6 : kind === 2 ? 0 : ri(16, 28);
    const parts = Array.from({ length: n }, (_, i) => ({ a: kind === 4 ? (i / n) * TAU : rr(0, TAU), d: rr(0.5, 1) * R * (kind === 1 ? 0.24 : 0.15), s: rr(1.5, 4), k: 1 + ri(0, 2), r: rr(0, TAU), w: rr(-8, 8) }));
    FX.push({ x, y, kind, t0: performance.now(), life: kind === 2 ? 1100 : 900, parts });
    if (FX.length > 30) FX.shift();
    bgHit(x, y, 1);
  }
  function trailFx(x, y) {
    const parts = Array.from({ length: 4 }, () => ({ a: rr(0, TAU), d: rr(0.2, 1) * R * 0.05, s: rr(1, 2.6), k: 1 + ri(0, 2), r: 0, w: 0 }));
    FX.push({ x, y, kind: 5, t0: performance.now(), life: 650, parts });
    if (FX.length > 60) FX.shift();
    kick = Math.min(1.4, kick + 0.06);
  }
  function drawFx(now) {
    if (!FX.length && !fxDirty) return;
    fctx.clearRect(0, 0, W, H); fxDirty = FX.length > 0;
    const c = st.cur; fctx.globalCompositeOperation = 'lighter';
    FX = FX.filter((f) => {
      const p = (now - f.t0) / f.life; if (p >= 1) return false;
      const e = easeOut(p); const al = 1 - p; const { x, y } = f;
      if (p < 0.25 && f.kind !== 5) { // kurzer Lichtblitz in der Mitte
        const r0 = R * 0.06 * (1 + p * 2); const g = fctx.createRadialGradient(x, y, 0, x, y, r0);
        g.addColorStop(0, rgba(c[3], 0.7 * (1 - p * 4))); g.addColorStop(1, rgba(c[3], 0)); fctx.fillStyle = g; fctx.fillRect(x - r0, y - r0, r0 * 2, r0 * 2);
      }
      if (f.kind === 0 || f.kind === 2) { // Ring bzw. drei Wellen
        const rings = f.kind === 2 ? [0, 0.15, 0.3] : [0];
        rings.forEach((dl, i) => {
          const q = Math.max(0, (p - dl) / (1 - dl)); if (q <= 0) return;
          fctx.strokeStyle = rgba(c[1 + (i % 3)], (1 - q) * 0.9); fctx.lineWidth = 3 * (1 - q) + 0.5;
          fctx.beginPath(); fctx.arc(x, y, R * 0.015 + easeOut(q) * R * (f.kind === 2 ? 0.16 : 0.11), 0, TAU); fctx.stroke();
        });
      }
      for (const q of f.parts) {
        const dist = q.d * e; const px = x + Math.cos(q.a) * dist; const py = y + Math.sin(q.a) * dist + (f.kind === 3 ? p * p * R * 0.08 : 0);
        const col = c[q.k];
        if (f.kind === 0 || f.kind === 1) { // Funken als kurze Striche
          const tl = (f.kind === 1 ? 14 : 7) * (1 - p); fctx.strokeStyle = rgba(col, al); fctx.lineWidth = q.s * 0.6; fctx.lineCap = 'round';
          fctx.beginPath(); fctx.moveTo(px, py); fctx.lineTo(px - Math.cos(q.a) * tl, py - Math.sin(q.a) * tl); fctx.stroke();
        } else if (f.kind === 3) { // Konfetti
          fctx.save(); fctx.translate(px, py); fctx.rotate(q.r + p * q.w); fctx.fillStyle = rgba(col, al); fctx.fillRect(-q.s, -q.s * 0.5, q.s * 2, q.s); fctx.restore();
        } else if (f.kind === 4) { // Blütenblätter im Kreis
          fctx.save(); fctx.translate(px, py); fctx.rotate(q.a + p * 2); fctx.fillStyle = rgba(col, al * 0.85);
          fctx.beginPath(); fctx.ellipse(0, 0, q.s * 2.2 * (1 - p * 0.5), q.s * 0.9, 0, 0, TAU); fctx.fill(); fctx.restore();
        } else { // Spur: kleine glühende Punkte
          fctx.fillStyle = rgba(col, al); fctx.beginPath(); fctx.arc(px, py, q.s * (1 - p * 0.6), 0, TAU); fctx.fill();
        }
      }
      return true;
    });
    fctx.globalCompositeOperation = 'source-over';
  }

  // ------------------------------------------------------------ Szenenwechsel mit Überblendung
  function snapshot() {
    if (!drawn) return;
    sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, snap.width, snap.height); sctx.drawImage(cv, 0, 0); fade = 1;
  }
  // id = 'gen' (generativ) oder eine feste Szene
  function choose(id) {
    const cur = st.auto ? 'gen' : st.scene;
    if (id === cur || (id !== 'gen' && !D[id])) return;
    snapshot();
    if (id === 'gen') st.auto = true; else { st.auto = false; st.scene = id; P.rings = []; P.tiles = []; }
    store.set('stage-mode', id);
    if (root) { $('scene').textContent = st.auto ? t('stage.sc.gen') : sceneName(st.scene); markGrid(); }
  }
  const CYC = ['gen', ...IDS];
  function step(d) { const i = CYC.indexOf(st.auto ? 'gen' : st.scene); choose(CYC[(i + d + CYC.length) % CYC.length]); }
  function renderGrid() {
    const g = $('grid'); g.textContent = '';
    for (const id of CYC) {
      const bt = document.createElement('button'); bt.type = 'button'; bt.dataset.scene = id; bt.textContent = id === 'gen' ? t('stage.sc.gen') : sceneName(id);
      const sm = document.createElement('small'); sm.textContent = t(`stage.scd.${id}`); bt.append(sm);
      bt.onclick = () => { choose(id); closePicker(); };
      g.append(bt);
    }
    markGrid();
  }
  function markGrid() { const cur = st.auto ? 'gen' : st.scene; root.querySelectorAll('.stage-grid button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.scene === cur))); }
  function openPicker() { renderGrid(); $('picker').classList.add('open'); wake(); root.querySelector(`.stage-grid [data-scene="${st.auto ? 'gen' : st.scene}"]`)?.focus(); }
  function closePicker() { $('picker').classList.remove('open'); wake(); }
  function toggleDetails(v = !st.details) {
    st.details = v; store.set('stage-details', v);
    root.classList.toggle('details', v); $('details').setAttribute('aria-pressed', String(v));
  }

  // ------------------------------------------------------------ Vollbild + Ausblenden der Knöpfe
  async function fullscreen(on) {
    try {
      if (on === false || (on === undefined && document.fullscreenElement)) { if (document.fullscreenElement) await document.exitFullscreen(); }
      else if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch { if (on !== false) setStatus(t('stage.fsDenied'), true); }
  }
  let idleT;
  function wake() {
    if (!isOpen) return;
    root.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => { if (isOpen && !$('picker').classList.contains('open') && !document.querySelector('dialog[open]')) root.classList.add('idle'); }, 3000);
  }
  function onKey(e) {
    if (!isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return; // Detail-Fenster liegt darüber
    const k = e.key;
    if (k === 'Escape') { if ($('picker').classList.contains('open')) closePicker(); else close(); e.preventDefault(); return; }
    if (e.target.closest?.('input, textarea')) return;
    if (k === 'f' || k === 'F') fullscreen();
    else if (k === 'ArrowRight') step(1);
    else if (k === 'ArrowLeft') step(-1);
    else if (k === 'a' || k === 'A') choose(st.auto ? st.scene : 'gen');
    else if (k === 'i' || k === 'I') toggleDetails();
    else if ((k === 'v' || k === 'V') && vid.id) setVideoPref(!videoPref());
    else if (k === ' ' || k === 'Spacebar') control('toggle');
    else if (k === 'n' || k === 'N') control('next');
    else if (k === 'p' || k === 'P') control('previous');
    else return;
    e.preventDefault();
  }

  // ------------------------------------------------------------ Fortschritt
  const progressMs = (now) => Math.min(st.duration, st.progress + (st.playing ? now - st.stamp : 0));
  function updateUI(now) {
    const p = progressMs(now);
    $('bar').style.width = `${st.duration ? Math.min(100, (p / st.duration) * 100) : 0}%`;
    $('tnow').textContent = fmtT(p); $('tdur').textContent = fmtT(st.duration);
  }

  // ------------------------------------------------------------ Render-Schleife
  let t0 = performance.now(); let lastBeat = -1; let uiT = 0; let lastNow = 0; let clock = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, lastNow ? (now - lastNow) / 1000 : 1 / 60); lastNow = now;
    const RM = RMQ.matches;
    sp = dt * 60 * (RM ? 0.25 : 1);
    clock += dt * (RM ? 0.25 : 1);
    const beats = (clock * st.bpm) / 60; const ph = beats % 1; const bi = Math.floor(beats); const beat = bi !== lastBeat && !RM; lastBeat = bi;
    // Farben gleiten in ca. 0,5 s zum Ziel
    const kc = 1 - 0.915 ** (dt * 60);
    for (let i = 0; i < 4; i++) st.cur[i] = lerp(st.cur[i], st.tgt[i], kc);
    st.e += (st.eT - st.e) * (1 - 0.94 ** (dt * 60));
    kick *= 0.9 ** (dt * 60);
    const b = Math.max(RM ? 0 : Math.exp(-ph * 5) * (0.3 + st.e * 0.7) * (st.playing ? 1 : 0.2), Math.min(1, kick));
    drawFx(now);
    if (vid.frame) { if (now - uiT > 250) { uiT = now; updateUI(now); } return; }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (st.auto) drawGen(clock, b, st.cur); else D[st.scene](clock, b, st.cur, st.e, beat && st.playing);
    ctx.globalCompositeOperation = 'source-over';
    drawWaves(now);
    if (fade > 0) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, fade); ctx.drawImage(snap, 0, 0); ctx.restore(); fade -= dt / 0.5; }
    drawn = true;
    if (now - uiT > 250) { uiT = now; updateUI(now); }
  }

  // ------------------------------------------------------------ Motive, Puls und Energie nach Genre
  // [bevorzugte Motive ('drift:rain' = Motiv mit Variante), Schläge pro Minute, Energie 0–1]
  const GENRE = {
    'Pop': [['bokeh', 'shards', 'rings', 'ribbons'], 116, 0.7],
    'Hip-Hop & Rap': [['rings', 'lines', 'grid', 'shards'], 92, 0.75],
    'Rock': [['rays', 'drift:embers', 'flow', 'lines'], 128, 0.85],
    'Electronic & Dance': [['rays', 'grid', 'rings', 'stars', 'flow'], 124, 0.85],
    'R&B & Soul': [['blobs', 'bokeh', 'ribbons'], 90, 0.5],
    'Indie & Alternative': [['ribbons', 'flow', 'bokeh', 'lines'], 108, 0.55],
    'Jazz': [['bokeh', 'blobs', 'ribbons', 'drift:dust'], 100, 0.45],
    'Klassik': [['ribbons', 'orbit', 'drift:snow', 'flow'], 70, 0.3],
    'Country & Folk': [['drift:dust', 'bokeh', 'ribbons', 'rays'], 96, 0.45],
    'Metal': [['rays', 'drift:embers', 'shards', 'stars'], 150, 1],
    'Latin': [['shards', 'bokeh', 'orbit', 'rings'], 104, 0.8],
    'Reggae & Dancehall': [['blobs', 'ribbons', 'rings'], 84, 0.6],
    'Blues': [['blobs', 'drift:rain', 'bokeh'], 84, 0.45],
    'Schlager & Volksmusik': [['shards', 'bokeh', 'rings'], 120, 0.7],
    'Soundtrack': [['orbit', 'stars', 'ribbons', 'flow'], 80, 0.45],
  };
  // Feinere Stile gehen vor dem Hauptgenre
  const STYLE = [
    [/drum (and|&) bass|dnb|jungle/i, ['stars', 'flow', 'lines'], 172, 0.95],
    [/trance/i, ['stars', 'rays', 'orbit'], 138, 0.9],
    [/techno/i, ['grid', 'rays', 'rings'], 132, 0.9],
    [/house|garage/i, ['grid', 'rings', 'rays'], 124, 0.8],
    [/dubstep|bass music|future bass/i, ['rays', 'rings', 'stars'], 140, 0.95],
    [/ambient|downtempo|chill|lounge|new age/i, ['blobs', 'ribbons', 'bokeh'], 78, 0.3],
    [/synthwave|synth-?pop|new wave|italo|80s/i, ['grid', 'lines', 'rays'], 112, 0.7],
    [/psychedel|shoegaze|dream pop/i, ['orbit', 'flow', 'blobs'], 100, 0.55],
    [/idm|experimental|glitch/i, ['lines', 'grid', 'shards'], 110, 0.6],
    [/disco|funk/i, ['shards', 'bokeh', 'orbit'], 118, 0.8],
    [/punk|hardcore/i, ['drift:embers', 'rays', 'shards'], 160, 1],
    [/lo-?fi/i, ['drift:rain', 'bokeh', 'blobs'], 80, 0.35],
    [/trap|drill/i, ['rings', 'lines', 'rays'], 140, 0.8],
    [/acoustic|singer-songwriter|singer\/songwriter/i, ['drift:dust', 'bokeh', 'ribbons'], 90, 0.35],
    [/christmas|holiday/i, ['drift:snow', 'bokeh', 'stars'], 100, 0.5],
  ];
  // Schlüsselwörter im Titel bestimmen das erste Motiv
  const KW = [
    [/remix|edm|techno|rave|club|bass|drop|\bdj\b/i, 'rays'], [/love|heart|liebe|herz|kiss|amour|amor|kärlek|kærlighed/i, 'bokeh'],
    [/rain|regen|cry|tears|sad|alone|lonely|tr(ä|ae)nen|pluie|lluvia|pioggia/i, 'drift:rain'], [/night|nacht|moon|mond|midnight|dark|nuit|noche|notte|natt/i, 'stars'],
    [/star|stern|space|galax|universe|cosmic|sky|himmel/i, 'stars'], [/fire|feuer|burn|hot|flame|feu|fuego|fuoco/i, 'drift:embers'],
    [/party|dance|tanz|summer|sommer|celebrat|happy|fiesta|festa/i, 'shards'], [/snow|schnee|winter|christmas|weihnacht|cold|kalt|neige|nieve/i, 'drift:snow'],
    [/ocean|sea|meer|water|wasser|wave|welle|river|fluss/i, 'ribbons'], [/dream|traum|sleep|cloud|wolke|lullaby|rêve|sueño|sogno/i, 'blobs'],
    [/80s|80er|retro|neon|drive|city|synth/i, 'grid'], [/road|wild|wind|run|fly|free/i, 'flow'], [/rock|metal|punk|riot|scream/i, 'rays'],
  ];
  const hsl = (hh, s2, l) => { hh = ((hh % 360) + 360) % 360; s2 /= 100; l /= 100; const f = (n) => { const k2 = (n + hh / 30) % 12; const a = s2 * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k2 - 3, 9 - k2, 1)))); }; return [f(0), f(8), f(4)]; };
  // Profil eines Songs: Farben (Hash, später Cover), Puls, Energie und Motiv-Vorlieben
  function profile(tr) {
    const h = hash(`${tr.name} ${tr.artists}`.toLowerCase());
    const hue = h % 360; const sh = [0, (h >>> 9) % 2 ? 150 : 35, (h >>> 11) % 2 ? 200 : -40, (h >>> 13) % 2 ? 60 : -150]; const sat = 60 + ((h >>> 4) % 30);
    const styles = (tr.styles || []).join(' ');
    const sty = STYLE.find((r) => r[0].test(styles));
    const gen = GENRE[tr.genre];
    let pref = []; let bpm; let energy;
    if (sty) [, pref, bpm, energy] = sty;
    else if (gen) [pref, bpm, energy] = gen;
    else { bpm = 84 + (h % 60); energy = 0.4 + (h % 50) / 100; }
    const bias = {}; const hint = {};
    const add = (m, w) => { const [k, v] = m.split(':'); bias[k] = (bias[k] || 0) + w; if (v && !hint[k]) hint[k] = v; };
    pref.forEach((m) => add(m, 3));
    // Handschrift des Künstlers: zwei Motive, die bei ihm/ihr immer etwas öfter kommen
    const ah = hash(String(tr.artists || '').toLowerCase());
    add(MT[ah % MT.length], 2); add(MT[(ah >>> 7) % MT.length], 1.5);
    const kw = KW.find((r) => r[0].test(tr.name));
    let first = null;
    if (kw) { const [k, v] = kw[1].split(':'); first = k; if (v) hint[k] = v; add(kw[1], 2); }
    return {
      colors: [hsl(hue + sh[0], 50, 9), hsl(hue + sh[1], sat + 10, 58), hsl(hue + sh[2], sat, 55), hsl(hue + sh[3], 85, 70)],
      bpm, energy, bias, hint, first,
    };
  }
  const setAccent = (c) => root.style.setProperty('--stage-a', `rgb(${c.map((v) => v | 0).join(',')})`);
  function setColors(cols) { st.tgt = cols.map((c) => c.slice()); setAccent(cols[1]); }

  // Farben aus dem Albumcover (kleines Canvas, CORS vorausgesetzt – sonst still ohne)
  function toHsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2; let h = 0; let s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, s * 100, l * 100];
  }
  // Spotify-Cover über den eigenen Server laden: gleiche Herkunft, daher lassen sich die Farben immer auslesen
  const coverUrl = (u) => (/^https:\/\/i\.scdn\.co\//.test(u) ? `/img/cover?u=${encodeURIComponent(u)}` : u);
  function loadCover(url) {
    return new Promise((resolve) => {
      if (!url) { resolve(null); return; }
      const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
      const timer = setTimeout(() => resolve(null), 4000);
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.onload = () => {
        clearTimeout(timer);
        try {
          const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 24, 24);
          const px = x.getImageData(0, 0, 24, 24).data; const bins = Array.from({ length: 12 }, () => ({ w: 0, h: 0, s: 0, l: 0 })); let sumH = 0; let sumS = 0; let n = 0; let light = 0;
          for (let i = 0; i < px.length; i += 4) {
            const [h, s, l] = toHsl([px[i], px[i + 1], px[i + 2]]); sumS += s; n++; light = Math.max(light, l);
            if (s > 25 && l > 18 && l < 88) { const bn = bins[Math.floor(h / 30) % 12]; const w = s * (1 - Math.abs(l - 55) / 60); bn.w += w; bn.h += h * w; bn.s += s * w; bn.l += l * w; sumH += h * w; }
          }
          const top = bins.filter((bn) => bn.w > 0).sort((a, b) => b.w - a.w);
          const art = blurArt(img);
          if (!top.length || sumS / n < 12) { resolve({ art, colors: null }); return; }
          const pick = (bn) => [bn.h / bn.w, bn.s / bn.w, bn.l / bn.w];
          const [h1, s1] = pick(top[0]); const second = top[1] && top[1].w > top[0].w * 0.15 ? pick(top[1]) : [h1 + 40, s1, 55];
          resolve({ art, colors: [
            hsl(h1, Math.min(60, s1), 8),
            hsl(h1, Math.max(55, s1), 58),
            hsl(second[0], Math.max(50, second[1]), 55),
            hsl(top[2] ? pick(top[2])[0] : h1 + 180, 85, Math.max(70, Math.min(80, light))),
          ] });
        } catch { resolve(null); }
      };
      img.src = coverUrl(url);
    });
  }

  // ------------------------------------------------------------ Musikvideo (YouTube, nur mit Schlüssel auf dem Server)
  // Läuft stumm hinter den Szenen und folgt der Songposition. Weil YouTube ein Google-Dienst ist,
  // fragt die Stage beim ersten Video einmal nach; die Antwort gilt danach für alle Songs (änderbar mit „Video“).
  const vid = { enabled: true, id: null, key: '', frame: null };
  const videoPref = () => store.get('stage-video', null);
  function setVideoPref(v) {
    store.set('stage-video', v);
    $('vprompt').hidden = true;
    $('vid').setAttribute('aria-pressed', String(Boolean(v)));
    if (v && vid.id) startVideo(); else stopVideo();
    wake();
  }
  function ytCmd(func, args = []) {
    try { vid.frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com'); } catch { /* Rahmen weg */ }
  }
  function startVideo() {
    stopVideo();
    if (!vid.id) return;
    const sec = Math.floor(progressMs(performance.now()) / 1000) + 1;
    const p = new URLSearchParams({
      autoplay: '1', mute: '1', controls: '0', playsinline: '1', rel: '0', iv_load_policy: '3', disablekb: '1', fs: '0',
      modestbranding: '1', enablejsapi: '1', origin: location.origin, start: String(sec), loop: '1', playlist: vid.id,
    });
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid.id)}?${p}`;
    f.allow = 'autoplay; encrypted-media';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.tabIndex = -1; f.title = 'YouTube';
    f.addEventListener('load', () => { setTimeout(() => { if (!st.playing) ytCmd('pauseVideo'); }, 800); });
    $('video').append(f);
    vid.frame = f;
    root.classList.add('has-video');
  }
  function stopVideo() {
    vid.frame?.remove(); vid.frame = null;
    root?.classList.remove('has-video');
  }
  async function loadVideo(tr) {
    stopVideo();
    vid.id = null; vid.key = tr.id;
    $('vid').hidden = true; $('vprompt').hidden = true;
    if (!vid.enabled) return;
    try {
      const res = await fetch(`/api/stage/video?id=${encodeURIComponent(tr.id)}&n=${encodeURIComponent(tr.name)}&a=${encodeURIComponent(tr.artists.split(',')[0])}`, { credentials: 'same-origin' });
      if (!res.ok) return;
      const d = await res.json();
      if (!d.enabled) { vid.enabled = false; return; }
      if (!d.videoId || vid.key !== tr.id || !isOpen) return;
      vid.id = d.videoId;
      $('vid').hidden = false;
      const pref = videoPref();
      $('vid').setAttribute('aria-pressed', String(Boolean(pref)));
      if (pref === true) startVideo();
      else if (pref === null) { $('vprompt').hidden = false; wake(); }
    } catch { /* ohne Video weiter */ }
  }
  // Pause, Weiterspielen und Springen in Spotify ans Video weitergeben
  function syncVideo(wasPlaying, expectedMs) {
    if (!vid.frame) return;
    if (st.playing && !wasPlaying) ytCmd('playVideo');
    if (!st.playing && wasPlaying) ytCmd('pauseVideo');
    if (Math.abs(st.progress - expectedMs) > 4000) ytCmd('seekTo', [st.progress / 1000, true]);
  }

  // ------------------------------------------------------------ Wiedergabe steuern (über /api/player)
  const ICON = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.4v14H6zM20 5.6v12.8L9.4 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 5H18v14h-2.4zM4 5.6v12.8L14.6 12z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/></svg>',
  };
  let ctlBusy = false; let ctlOff = false; let msgT = 0;
  function renderPlay() {
    if (!root) return;
    $('play').hidden = ctlOff || !np?.playing;
    $('pToggle').innerHTML = st.playing ? ICON.pause : ICON.play;
    const lbl = t(st.playing ? 'stage.ctlPause' : 'stage.ctlPlay'); $('pToggle').setAttribute('aria-label', lbl); $('pToggle').title = `${lbl} (␣)`;
  }
  function showMsg(txt) {
    const m = $('msg'); m.textContent = txt; m.hidden = false;
    clearTimeout(msgT); msgT = setTimeout(() => { m.hidden = true; }, 4000);
  }
  // Sofortiges Skippen: Den nächsten Song aus der Warteschlange kennen wir schon (inkl. Cover-Farben),
  // die Stage springt beim Tippen direkt dorthin. Spotify bekommt den Befehl parallel; meldet „currently-playing“
  // kurz danach noch den alten Song, wird das ignoriert (pending), bis der Wechsel ankommt.
  // Für sofortiges Zurück: die zuletzt gezeigten Songs (mit Cover) und – falls noch keiner gemerkt ist –
  // der zuletzt gehörte Song laut Spotify.
  let upNext = null; let pending = null; const upTry = { key: '', n: 0, at: 0 };
  let hist = []; let curEntry = null; let prevGuess = null;
  async function loadUpNext(id) {
    upNext = null;
    if (ctlOff) return;
    if (upTry.key !== id) { upTry.key = id; upTry.n = 0; }
    upTry.n++; upTry.at = performance.now();
    try {
      const r = await (await fetch(`/api/player/queue${hist.length ? '' : '?prev=1'}`, { credentials: 'same-origin', cache: 'no-store' })).json();
      if (st.key !== id || (r.current && r.current !== id)) return;
      if (r.prev && !hist.length) prevGuess = { ...r.prev, cover: loadCover(r.prev.track.image) };
      if (r.next) upNext = { ...r.next, cover: loadCover(r.next.track.image) }; // Cover schon vorladen
    } catch { /* ohne Vorschau: normal nachfragen */ }
  }
  function fastPolls() { [250, 700, 1300, 2200].forEach((ms) => setTimeout(() => { if (isOpen) poll(true); }, ms)); }
  async function control(action) {
    if (ctlBusy || ctlOff || !np?.playing) return;
    if (action === 'toggle') action = st.playing ? 'pause' : 'play';
    ctlBusy = true; wake(); setTimeout(() => { ctlBusy = false; }, 400);
    const now = performance.now();
    const undo = { np, progress: st.progress, stamp: st.stamp, playing: st.playing, hist: hist.slice(), prevGuess, upNext };
    // 1) Oberfläche sofort umstellen
    if (action === 'play' || action === 'pause') {
      const was = st.playing;
      st.progress = progressMs(now); st.stamp = now; st.playing = action === 'play'; np = { ...np, is_playing: st.playing };
      syncVideo(was, st.progress); renderPlay(); setStatusLive(); opts.onData?.(np);
      pending = { want: st.playing, until: now + 5000 };
    } else if (action === 'next' && upNext) {
      const nx = upNext; const from = st.key; upNext = null;
      const d = { playing: true, is_playing: true, progress_ms: 0, duration_ms: nx.duration_ms, track: nx.track, timesPlayed: nx.timesPlayed };
      onData(d, false, nx.cover); opts.onData?.(d);
      pending = { from, until: now + 6000 };
    } else if (action === 'previous' && progressMs(now) > 3500) {
      // Spotify springt hier an den Songanfang
      st.progress = 0; st.stamp = now; np = { ...np, progress_ms: 0 }; syncVideo(st.playing, 99999); updateUI(now); opts.onData?.(np);
    } else if (action === 'previous' && (hist.length || prevGuess)) {
      // Kurz nach Songbeginn geht Spotify zum vorherigen Song – den kennen wir schon
      const pv = hist.pop() || prevGuess; const left = curEntry; const from = st.key; prevGuess = null;
      const d = { playing: true, is_playing: true, progress_ms: 0, duration_ms: pv.duration_ms, track: pv.track, timesPlayed: pv.timesPlayed };
      onData(d, false, pv.cover, 'back'); opts.onData?.(d);
      if (left) upNext = left; // danach wäre wieder der verlassene Song dran
      pending = { from, until: now + 6000 };
    }
    // 2) Befehl an Spotify
    try {
      const res = await fetch(`/api/player/${action}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw d;
      if (action === 'play' || action === 'pause') schedule(1200); else fastPolls();
    } catch (e) {
      // zurückdrehen und den echten Stand holen
      pending = null;
      if (undo.np?.track && st.key !== undo.np.track.id) onData(undo.np, false, null, 'back');
      else { np = undo.np; st.progress = undo.progress; st.stamp = undo.stamp; st.playing = undo.playing; renderPlay(); setStatusLive(); }
      hist = undo.hist; prevGuess = undo.prevGuess; upNext = undo.upNext;
      schedule(300);
      const key = e?.key;
      showMsg(I.D[`err.${key}`] ? t(`err.${key}`) : t('err.playerFailed'));
      if (key === 'playerPremium') { ctlOff = true; renderPlay(); }
    }
  }

  // ------------------------------------------------------------ Spotify verfolgen
  let pollT = 0;
  function schedule(ms) { clearTimeout(pollT); if (isOpen) pollT = setTimeout(poll, ms); }
  function nextDelay() {
    if (!st.playing) return 5000;
    const left = st.duration - progressMs(performance.now());
    // Kurz vor Schluss genau zum Songende fragen, damit der nächste Song nahtlos übernimmt
    return left < 8000 ? Math.max(900, left + 600) : 3500;
  }
  let fails = 0;
  // quick = zusätzliche Abfrage nach einem Befehl (ändert den normalen Takt nicht)
  async function poll(quick = false) {
    if (!isOpen || document.hidden) return;
    try {
      const res = await fetch('/api/now-playing?fresh=1', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const d = await res.json();
      fails = 0;
      if (pending) {
        const stale = d?.playing && (pending.from ? d.track?.id === pending.from : d.is_playing !== pending.want);
        if (performance.now() < pending.until && stale) { if (!quick) schedule(600); return; }
        pending = null;
      }
      onData(d);
      opts.onData?.(d);
      if (!quick) schedule(nextDelay());
    } catch {
      if (quick) return;
      fails++;
      setStatus(t('stage.offline'), false);
      schedule(Math.min(15000, 3000 * fails));
    }
  }

  function showSong(tr) {
    $('title').textContent = tr.name; $('artist').textContent = tr.artists;
    $('genre').textContent = tr.genre ? genreName(tr.genre) : '';
    const cov = $('cover'); cov.textContent = '';
    if (tr.image) { const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = coverUrl(tr.image); im.onerror = () => im.remove(); cov.append(im); }
    cov.hidden = !tr.image;
    const box = $('songbox'); box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
  }
  function setStatus(txt, on) { $('status').textContent = txt; root.querySelector('.stage-dot').classList.toggle('on', Boolean(on)); }
  function setStatusLive() {
    if (!np?.playing) return;
    if (!np.is_playing) setStatus(`${t('stage.paused')} · ${np.track.name}`, false);
    else setStatus(`${np.track.name} – ${np.track.artists}`, true);
  }

  // mode 'back': Zurück-Sprung – der verlassene Song kommt nicht in den Verlauf
  function onData(d, first = false, coverP = null, mode = '') {
    np = d;
    const now = performance.now();
    if (!d?.playing) {
      if (st.playing) ytCmd('pauseVideo');
      st.playing = false;
      if (!st.key) { $('title').textContent = t('stage.nothing'); $('artist').textContent = t('stage.nothingSub'); $('genre').textContent = ''; }
      setStatus(t('stage.nothing'), false);
      renderPlay();
      return;
    }
    const tr = d.track;
    const wasPlaying = st.playing; const expected = progressMs(now);
    st.playing = Boolean(d.is_playing);
    if (d.duration_ms) st.duration = d.duration_ms;
    st.progress = d.progress_ms || 0; st.stamp = now;
    if (tr.id !== st.key) {
      // Neuer (oder übersprungener) Song: sofort Farben, Puls und die Szene für die aktuelle Songposition
      st.key = tr.id;
      showSong(tr);
      const pr = profile(tr);
      if (!first && st.auto) snapshot();
      setColors(pr.colors); st.bpm = pr.bpm; st.eT = pr.energy;
      G.bias = pr.bias; G.hint = pr.hint; G.first = pr.first; genReset(pr.colors);
      updateUI(now);
      const cover = coverP || loadCover(tr.image);
      if (mode !== 'back' && curEntry && curEntry.track.id !== tr.id && hist[hist.length - 1]?.track.id !== curEntry.track.id) { hist.push(curEntry); if (hist.length > 30) hist.shift(); }
      curEntry = { duration_ms: d.duration_ms, timesPlayed: d.timesPlayed, track: tr, cover };
      if (hist.length) prevGuess = null;
      cover.then((cv2) => {
        if (!cv2 || st.key !== tr.id) return;
        if (cv2.colors) setColors(cv2.colors);
        if (st.auto) snapshot();
        G.art = cv2.art;
      });
      loadVideo(tr);
      if (mode === 'back') { upTry.key = tr.id; upTry.n = 2; upTry.at = now; } else loadUpNext(tr.id);
    } else {
      syncVideo(wasPlaying, expected);
      // Warteschlange war noch nicht bereit (z. B. direkt nach einem Skip) → bis zu 3× nachladen
      if (!upNext && !pending && upTry.n < 3 && now - upTry.at > 1500) loadUpNext(tr.id);
    }
    setStatusLive();
    renderPlay();
  }

  // ------------------------------------------------------------ Öffnen / Schließen
  function open(o = {}) {
    opts = o;
    if (!root) build();
    labels();
    isOpen = true;
    root.hidden = false;
    document.documentElement.classList.add('stage-open');
    toggleDetails(st.details);
    resize();
    drawn = false; fade = 0; lastNow = 0;
    // Gleicher Song wie beim letzten Öffnen: Stand behalten; sonst sofort neu einstellen
    if (o.initial) onData(o.initial, true);
    else setStatus(t('stage.nothing'), false);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    // Auf Handys/Tablets nicht automatisch in den Vollbildmodus: Chrome blendet dabei jedes Mal den Hinweis
    // „Zum Beenden des Vollbildmodus …“ ein, den eine Webseite nicht unterdrücken darf. Die Stage füllt den
    // Bildschirm ohnehin; als installierte App (Startbildschirm) ohne Adressleiste. „Vollbild“ geht weiter per Knopf.
    if (!matchMedia('(pointer: coarse)').matches) fullscreen(true);
    wake();
    $('home').focus({ preventScroll: true });
    schedule(o.initial ? 1200 : 0);
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    clearTimeout(pollT); clearTimeout(idleT);
    stopVideo(); st.key = ''; vid.key = '';
    cancelAnimationFrame(raf);
    closePicker();
    root.hidden = true; root.classList.remove('idle');
    document.documentElement.classList.remove('stage-open');
    fullscreen(false);
    opts.onClose?.();
  }

  try { localStorage.removeItem('stage-cache'); } catch { /* egal */ }
  window.SpotlfyStage = { open, close, get isOpen() { return isOpen; } };
})();
