/* Now Playing Stage – Vollbild-Visualisierung für den Song, der gerade läuft.
   22 Canvas-Szenen im Takt, Farben aus Titel/Interpret (sofort), Albumcover und Claude (gestreamt),
   Songstruktur mit Zeitleiste, Auto-Szenen und nahtloser Übergang zum nächsten Song.
   Öffentliche Schnittstelle: window.SpotlfyStage.open({ initial, onInfo, onData, onClose }) */
(() => {
  const I = window.SpotlfyI18n;
  const t = (k, v) => I.t(k, v);
  const IDS = ['aurora', 'pulse', 'synthwave', 'rain', 'nebula', 'tunnel', 'bars', 'warp', 'embers', 'ocean', 'kaleido',
    'lasers', 'sphere', 'lava', 'confetti', 'tiles', 'vinyl', 'mountains', 'snow', 'fireflies', 'spiral', 'scope'];
  const SECS = ['intro', 'verse', 'prechorus', 'chorus', 'bridge', 'drop', 'solo', 'outro'];
  const sceneName = (id) => t(`stage.sc.${id}`);
  const secName = (id) => (SECS.includes(id) ? t(`stage.sec.${id}`) : String(id || ''));
  const RMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const rnd = Math.random;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat/voll */ } },
  };

  // ------------------------------------------------------------ DOM
  let root, cv, ctx, snap, sctx, $;
  function build() {
    root = document.createElement('div');
    root.className = 'stage';
    root.id = 'stage';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Now Playing Stage');
    root.innerHTML = `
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
          <button type="button" data-s="auto" aria-pressed="true"></button>
          <button type="button" data-s="details" aria-pressed="false"></button>
          <button type="button" data-s="fs" class="stage-pri"></button>
        </div>
      </div>
      <section class="stage-info">
        <div class="stage-row"><span class="stage-mood" data-s="mood"></span><span class="stage-sec" data-s="sec"></span></div>
        <div data-s="songbox">
          <h2 class="stage-title" data-s="title"></h2>
          <p class="stage-artist" data-s="artist"></p>
          <p class="stage-line" data-s="line"></p>
        </div>
        <div class="stage-tl" data-s="tl"></div>
        <div class="stage-time"><span data-s="tnow">0:00</span><span data-s="nextsec"></span><span data-s="tdur">0:00</span></div>
      </section>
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
    ctx = cv.getContext('2d');
    snap = document.createElement('canvas');
    sctx = snap.getContext('2d');
    $('home').onclick = () => close();
    $('info').onclick = () => opts.onInfo?.(np);
    $('prev').onclick = () => step(-1);
    $('next').onclick = () => step(1);
    $('auto').onclick = () => setAuto(!st.auto);
    $('details').onclick = () => toggleDetails();
    $('fs').onclick = () => fullscreen();
    $('scene').onclick = () => openPicker();
    $('closePick').onclick = () => closePicker();
    $('picker').addEventListener('click', (e) => { if (e.target === $('picker')) closePicker(); });
    ['pointermove', 'pointerdown', 'touchstart', 'keydown'].forEach((ev) => root.addEventListener(ev, wake, { passive: true }));
    document.addEventListener('fullscreenchange', () => { if (root) labels(); });
    document.addEventListener('keydown', onKey);
    addEventListener('resize', () => { if (isOpen) resize(); });
    document.addEventListener('visibilitychange', () => { if (isOpen && !document.hidden) schedule(200); });
  }

  function labels() {
    $('home').setAttribute('aria-label', t('stage.home')); $('home').title = t('stage.home');
    $('info').setAttribute('aria-label', t('stage.info')); $('info').title = t('stage.info');
    $('prev').setAttribute('aria-label', t('stage.prev')); $('next').setAttribute('aria-label', t('stage.next'));
    $('scene').textContent = sceneName(st.scene); $('scene').title = t('stage.pick');
    $('auto').textContent = t('stage.auto'); $('auto').title = t('stage.autoTitle');
    $('details').textContent = t('stage.details'); $('details').title = t('stage.detailsTitle');
    $('fs').textContent = document.fullscreenElement ? t('stage.fsOff') : t('stage.fs'); $('fs').title = `${t('stage.fs')} (F)`;
    $('pickH').textContent = t('stage.pick'); $('pickP').textContent = t('stage.pickText');
    $('closePick').textContent = t('stage.close');
    $('picker').setAttribute('aria-label', t('stage.pick'));
  }

  // ------------------------------------------------------------ Zustand
  const hx = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const st = {
    scene: 'aurora', auto: true, cur: ['#1b0b3a', '#ff4fd8', '#3fd0ff', '#ffd36b'].map(hx), tgt: null,
    bpm: 96, eT: 0.55, e: 0.55, playing: false, progress: 0, duration: 210000, stamp: performance.now(),
    key: '', sections: [], secIdx: -1, ai: false, details: store.get('stage-details', false),
  };
  st.tgt = st.cur.map((a) => a.slice());
  let opts = {};
  let np = null; // letzte Antwort von /api/now-playing
  let isOpen = false;
  let W = 0; let H = 0; let R = 0; let DPR = 1;
  let raf = 0; let drawn = false; let fade = 0;

  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; R = Math.min(W, H);
    for (const c of [cv, snap]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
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

  // ------------------------------------------------------------ Szenenwechsel mit Überblendung
  function setScene(s, instant = false) {
    if (!D[s] || s === st.scene) return;
    if (drawn && !instant) {
      sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, snap.width, snap.height); sctx.drawImage(cv, 0, 0); fade = 1;
    }
    st.scene = s; P.rings = []; P.tiles = [];
    if (root) { $('scene').textContent = sceneName(s); markGrid(); }
  }
  function setAuto(v) {
    st.auto = v;
    $('auto').setAttribute('aria-pressed', String(v));
    if (v) { st.secIdx = -1; updateTimeline(performance.now()); }
  }
  function step(d) { setAuto(false); setScene(IDS[(IDS.indexOf(st.scene) + d + IDS.length) % IDS.length]); }
  function renderGrid() {
    const g = $('grid'); g.textContent = '';
    for (const id of IDS) {
      const bt = document.createElement('button'); bt.type = 'button'; bt.dataset.scene = id; bt.textContent = sceneName(id);
      const sm = document.createElement('small'); sm.textContent = t(`stage.scd.${id}`); bt.append(sm);
      bt.onclick = () => { setAuto(false); setScene(id); closePicker(); };
      g.append(bt);
    }
    markGrid();
  }
  function markGrid() { root.querySelectorAll('.stage-grid button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.scene === st.scene))); }
  function openPicker() { renderGrid(); $('picker').classList.add('open'); wake(); root.querySelector(`.stage-grid [data-scene="${st.scene}"]`)?.focus(); }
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
    else if (k === 'a' || k === 'A') setAuto(!st.auto);
    else if (k === 'i' || k === 'I') toggleDetails();
    else return;
    e.preventDefault();
  }

  // ------------------------------------------------------------ Songstruktur
  const TPL = [[0, 'intro', 0.3], [0.08, 'verse', 0.5], [0.27, 'chorus', 0.85], [0.4, 'verse', 0.55], [0.56, 'chorus', 0.9], [0.7, 'bridge', 0.6], [0.8, 'chorus', 1], [0.93, 'outro', 0.35]];
  function defaultSections(dur, key, base) {
    const h = hash(key || 'demo'); const pool = IDS.slice().sort((a, b) => hash(a + h) - hash(b + h)); const calm = pool.slice(0, 3); const hot = pool.slice(3, 6);
    return TPL.map(([f, l, en], i) => ({ start: (f * dur) / 1000, label: l, energy: en, scene: i === 0 && base ? base : en > 0.7 ? hot[i % 3] : calm[i % 3] }));
  }
  function setSections(list, est = false) {
    const d = st.duration / 1000 || 210;
    let s = (Array.isArray(list) ? list : [])
      .map((x) => (Array.isArray(x) ? { start: x[0], label: x[1], energy: x[2], scene: x[3] } : x))
      .filter((x) => x && Number.isFinite(+x.start))
      .map((x) => ({ start: Math.max(0, +x.start), label: String(x.label || '').toLowerCase().slice(0, 24), energy: Math.min(1, Math.max(0, +x.energy || 0.5)), scene: IDS.includes(x.scene) ? x.scene : null }))
      .filter((x) => x.start < d)
      .sort((a, b) => a.start - b.start);
    if (s.length < 2) { s = defaultSections(st.duration, st.key, st.scene); est = true; }
    s[0].start = 0;
    s.forEach((x, i) => { if (!x.scene) x.scene = IDS[hash(st.key + i) % IDS.length]; });
    st.sections = s; st.secIdx = -1; st.estimated = est;
    const tl = $('tl'); tl.textContent = '';
    s.forEach((x, i) => {
      const end = i < s.length - 1 ? s[i + 1].start : d; const seg = document.createElement('div'); seg.className = 'stage-seg'; seg.style.flexGrow = Math.max(0.5, end - x.start);
      seg.title = `${secName(x.label)} · ${sceneName(x.scene)}`;
      const fill = document.createElement('b'); const lab = document.createElement('span'); lab.textContent = secName(x.label); seg.append(fill, lab); tl.append(seg);
    });
  }
  const progressMs = (now) => Math.min(st.duration, st.progress + (st.playing ? now - st.stamp : 0));
  const secAt = (ms) => { const s = st.sections; let i = 0; while (i < s.length - 1 && ms / 1000 >= s[i + 1].start) i++; return i; };
  // Springt ohne Zwischenszene in den Abschnitt, in dem der Song gerade steht
  function jumpToCurrent(instant) {
    const i = secAt(progressMs(performance.now()));
    st.secIdx = i; st.eT = st.sections[i].energy;
    if (st.auto) setScene(st.sections[i].scene, instant);
    updateTimeline(performance.now());
  }
  function updateTimeline(now) {
    const s = st.sections; if (!s.length) return;
    const p = progressMs(now); const sec = p / 1000; const i = secAt(p);
    const segs = $('tl').children; const d = st.duration / 1000;
    for (let k = 0; k < segs.length; k++) {
      const a = s[k].start; const b = k < s.length - 1 ? s[k + 1].start : d;
      segs[k].className = `stage-seg${k < i ? ' done' : k === i ? ' cur' : ''}`;
      segs[k].firstChild.style.width = k === i ? `${Math.min(100, ((sec - a) / Math.max(0.001, b - a)) * 100)}%` : '';
    }
    if (i !== st.secIdx) { st.secIdx = i; st.eT = s[i].energy; if (st.auto) setScene(s[i].scene); }
    $('sec').textContent = secName(s[i].label);
    $('tnow').textContent = fmtT(p); $('tdur').textContent = fmtT(st.duration);
    $('nextsec').textContent = i < s.length - 1
      ? t('stage.after', { s: secName(s[i + 1].label), t: fmtT(s[i + 1].start * 1000 - p) })
      : st.estimated ? t('stage.estimated') : t('stage.nextSong');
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
    const b = RM ? 0 : Math.exp(-ph * 5) * (0.3 + st.e * 0.7) * (st.playing ? 1 : 0.2);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    D[st.scene](clock, b, st.cur, st.e, beat && st.playing);
    ctx.globalCompositeOperation = 'source-over';
    if (fade > 0) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, fade); ctx.drawImage(snap, 0, 0); ctx.restore(); fade -= dt / 0.5; }
    drawn = true;
    if (now - uiT > 250) { uiT = now; updateTimeline(now); }
  }

  // ------------------------------------------------------------ Sofort-Palette aus Titel + Interpret
  const KW = [
    [/remix|edm|techno|rave|club|bass|drop|\bdj\b/i, 'lasers', 128, 0.9], [/love|heart|liebe|herz|kiss|amour|amor|kärlek|kærlighed/i, 'fireflies', 90, 0.45],
    [/rain|regen|cry|tears|sad|alone|lonely|tr(ä|ae)nen|pluie|lluvia|pioggia/i, 'rain', 76, 0.35], [/night|nacht|moon|mond|midnight|dark|nuit|noche|notte|natt/i, 'ocean', 96, 0.5],
    [/star|stern|space|galax|universe|cosmic|sky|himmel/i, 'spiral', 100, 0.6], [/fire|feuer|burn|hot|flame|feu|fuego|fuoco/i, 'embers', 120, 0.75],
    [/party|dance|tanz|summer|sommer|celebrat|happy|fiesta|festa/i, 'confetti', 118, 0.85], [/snow|schnee|winter|christmas|weihnacht|cold|kalt|neige|nieve/i, 'snow', 80, 0.35],
    [/mountain|berg|wild|home|road|river/i, 'mountains', 100, 0.55], [/dream|traum|sleep|cloud|wolke|lullaby|rêve|sueño|sogno/i, 'nebula', 72, 0.3],
    [/80s|80er|retro|neon|drive|city|synth/i, 'synthwave', 110, 0.7], [/jazz|blues|soul|vinyl|record/i, 'vinyl', 92, 0.45], [/rock|metal|punk|riot|scream/i, 'tunnel', 140, 0.95],
  ];
  const hsl = (hh, s2, l) => { hh = ((hh % 360) + 360) % 360; s2 /= 100; l /= 100; const f = (n) => { const k2 = (n + hh / 30) % 12; const a = s2 * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k2 - 3, 9 - k2, 1)))); }; return [f(0), f(8), f(4)]; };
  function quick(title, artist) {
    const txt = `${title} ${artist}`; const h = hash(txt.toLowerCase()); const k = KW.find((r) => r[0].test(txt));
    const hue = h % 360; const sh = [0, (h >> 9) % 2 ? 150 : 35, (h >> 11) % 2 ? 200 : -40, (h >> 13) % 2 ? 60 : -150]; const sat = 60 + ((h >> 4) % 30);
    return {
      colors: [hsl(hue + sh[0], 50, 9), hsl(hue + sh[1], sat + 10, 58), hsl(hue + sh[2], sat, 55), hsl(hue + sh[3], 85, 70)],
      scene: k ? k[1] : IDS[h % IDS.length], bpm: k ? k[2] : 84 + (h % 60), energy: k ? k[3] : 0.4 + (h % 50) / 100,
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
  function coverColors(url) {
    return new Promise((resolve) => {
      if (!url) { resolve(null); return; }
      const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
      const timer = setTimeout(() => resolve(null), 1500);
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
          if (!top.length || sumS / n < 12) { resolve(null); return; }
          const pick = (bn) => [bn.h / bn.w, bn.s / bn.w, bn.l / bn.w];
          const [h1, s1] = pick(top[0]); const second = top[1] && top[1].w > top[0].w * 0.15 ? pick(top[1]) : [h1 + 40, s1, 55];
          resolve([
            hsl(h1, Math.min(60, s1), 8),
            hsl(h1, Math.max(55, s1), 58),
            hsl(second[0], Math.max(50, second[1]), 55),
            hsl(top[2] ? pick(top[2])[0] : h1 + 180, 85, Math.max(70, Math.min(80, light))),
          ]);
        } catch { resolve(null); }
      };
      img.src = url;
    });
  }

  // ------------------------------------------------------------ Speicher pro Song
  const CACHE_KEY = 'stage-cache';
  const cache = new Map(store.get(CACHE_KEY, []));
  function remember(id, v) { cache.delete(id); cache.set(id, v); store.set(CACHE_KEY, [...cache].slice(-60)); }

  function normalize(v) {
    if (!v || typeof v !== 'object') return null;
    const cols = (Array.isArray(v.colors) ? v.colors : []).filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));
    return {
      colors: cols.length >= 4 ? cols.slice(0, 4) : null,
      bpm: Math.min(190, Math.max(60, Math.round(+v.bpm) || 100)),
      energy: Math.min(1, Math.max(0, +v.energy || 0.55)),
      scene: IDS.includes(v.scene) ? v.scene : null,
      mood: String(v.mood || '').slice(0, 30),
      line: String(v.line || '').slice(0, 90),
      sections: Array.isArray(v.sections) ? v.sections.slice(0, 12) : null,
    };
  }

  // Ergebnis anwenden; der Song kann schon mitten im Refrain sein → direkt dorthin
  function apply(v, instant) {
    if (v.colors) setColors(v.colors.map(hx));
    st.bpm = v.bpm; st.eT = v.energy;
    if (v.mood) $('mood').textContent = v.mood;
    $('line').textContent = v.line || '';
    if (v.scene) st.scene0 = v.scene;
    setSections(v.sections?.length ? v.sections.map((x) => (Array.isArray(x) && !IDS.includes(x[3]) && v.scene ? [x[0], x[1], x[2], v.scene] : x)) : null, !v.sections?.length);
    jumpToCurrent(instant);
  }

  function applyQuick(tr, instant) {
    const q = quick(tr.name, tr.artists);
    setColors(q.colors); st.bpm = q.bpm; st.eT = q.energy;
    $('mood').textContent = t('stage.nowPlaying'); $('line').textContent = '';
    setSections(null, true);
    st.sections.forEach((x, i) => { if (i % 2 === 0 || x.energy < 0.7) x.scene = q.scene; });
    setSections(st.sections.map((x) => [x.start, x.label, x.energy, x.scene]), true);
    jumpToCurrent(instant);
  }

  // ------------------------------------------------------------ Claude (gestreamt über den eigenen Server)
  let aiOff = false; let ctrl = null;
  async function analyse(tr, id) {
    if (aiOff) { setStatusLive(); return; }
    ctrl?.abort(); ctrl = new AbortController(); const my = ctrl;
    setStatus(t('stage.tuning'), true);
    const got = {};
    const live = (text) => {
      if (!got.c) { const m = text.match(/"colors"\s*:\s*\[([^\]]*)\]/); if (m) { const cols = m[1].match(/#[0-9a-f]{6}/gi) || []; if (cols.length >= 4) { got.c = 1; setColors(cols.slice(0, 4).map(hx)); } } }
      if (!got.b) { const m = text.match(/"bpm"\s*:\s*(\d+)\s*[,}]/); if (m) { got.b = 1; st.bpm = Math.min(190, Math.max(60, +m[1])); } }
      if (!got.e) { const m = text.match(/"energy"\s*:\s*([\d.]+)\s*[,}]/); if (m) { got.e = 1; st.eT = Math.min(1, Math.max(0, +m[1])); } }
      if (!got.s) {
        const m = text.match(/"sections"\s*:\s*(\[\s*\[[\s\S]*?\]\s*\])/);
        if (m) { try { const list = JSON.parse(m[1]); got.s = 1; setSections(list); jumpToCurrent(false); } catch { /* noch unvollständig */ } }
      }
      if (!got.m) { const m = text.match(/"mood"\s*:\s*"([^"]{1,30})"/); if (m) { got.m = 1; $('mood').textContent = m[1]; } }
    };
    try {
      const res = await fetch('/api/stage/analyse', {
        method: 'POST', credentials: 'same-origin', signal: my.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: tr.name, artist: tr.artists, album: tr.album || '', duration_ms: st.duration, lang: I.lang }),
      });
      if (res.status === 204) { aiOff = true; setStatusLive(); return; }
      if (!res.ok || !res.body) { setStatusLive(); return; }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let text = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (st.key !== id) { my.abort(); return; }
        text += dec.decode(value, { stream: true });
        live(text);
      }
      if (st.key !== id) return;
      const v = normalize(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)));
      if (!v) throw new Error('json');
      remember(id, v);
      st.ai = true;
      // Farben, Abschnitte usw. sind schon live gesetzt – den Rest (Satz, Szene) nachziehen
      if (!got.c && v.colors) setColors(v.colors.map(hx));
      $('line').textContent = v.line; if (v.mood) $('mood').textContent = v.mood;
      if (!got.s) { setSections(v.sections, !v.sections?.length); jumpToCurrent(false); }
      setStatusLive();
    } catch (err) {
      if (err?.name !== 'AbortError' && st.key === id) setStatusLive();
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
  async function poll() {
    if (!isOpen || document.hidden) return;
    try {
      const res = await fetch('/api/now-playing?fresh=1', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const d = await res.json();
      fails = 0;
      onData(d);
      opts.onData?.(d);
      schedule(nextDelay());
    } catch {
      fails++;
      setStatus(t('stage.offline'), false);
      schedule(Math.min(15000, 3000 * fails));
    }
  }

  function showSong(tr) {
    $('title').textContent = tr.name; $('artist').textContent = tr.artists;
    const box = $('songbox'); box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
  }
  let liveText = '';
  function setStatus(txt, on) { $('status').textContent = txt; root.querySelector('.stage-dot').classList.toggle('on', Boolean(on)); }
  function setStatusLive() {
    if (!np?.playing) return;
    if (!np.is_playing) { setStatus(`${t('stage.paused')} · ${np.track.name}`, false); return; }
    liveText = `${np.track.name} – ${np.track.artists}`;
    setStatus(liveText, true);
    $('status').title = aiOff || !st.ai ? t('stage.quick') : t('stage.live');
  }

  function onData(d, first = false) {
    np = d;
    const now = performance.now();
    if (!d?.playing) {
      st.playing = false;
      if (!st.key) {
        $('title').textContent = t('stage.nothing'); $('artist').textContent = t('stage.nothingSub'); $('line').textContent = '';
        $('mood').textContent = 'Spotify';
      }
      setStatus(t('stage.nothing'), false);
      return;
    }
    const tr = d.track;
    st.playing = Boolean(d.is_playing);
    if (d.duration_ms) st.duration = d.duration_ms;
    st.progress = d.progress_ms || 0; st.stamp = now;
    if (tr.id !== st.key) {
      // Neuer (oder übersprungener) Song
      ctrl?.abort();
      st.key = tr.id; st.ai = false;
      showSong(tr);
      const hit = cache.get(tr.id);
      if (hit) { st.ai = true; apply(hit, first); setStatusLive(); }
      else {
        applyQuick(tr, first);
        coverColors(tr.image).then((cols) => { if (cols && st.key === tr.id && !st.ai && !cache.has(tr.id)) setColors(cols); });
        analyse(tr, tr.id);
      }
    } else if (!ctrl || ctrl.signal.aborted || st.ai || aiOff) setStatusLive();
    if (!st.playing) setStatusLive();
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
    fullscreen(true);
    wake();
    $('home').focus({ preventScroll: true });
    schedule(o.initial ? 1200 : 0);
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    clearTimeout(pollT); clearTimeout(idleT); ctrl?.abort(); ctrl = null;
    cancelAnimationFrame(raf);
    closePicker();
    root.hidden = true; root.classList.remove('idle');
    document.documentElement.classList.remove('stage-open');
    fullscreen(false);
    opts.onClose?.();
  }

  window.SpotlfyStage = { open, close, get isOpen() { return isOpen; } };
})();
