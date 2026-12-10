/* Now Playing Stage – Vollbild-Visualisierung für den Song, der gerade läuft.
   Fünf Designs (Flüssige Farbe, Bühnenlicht, Klang-Landschaft, Cover-Partikel, Genre-Welten). Welches läuft, wählt
   jeder Song selbst (Genre, Stil, Energie, Titel); Formen, Tempo und Anordnung werden aus dem Song heraus gewürfelt,
   Farben kommen aus dem Cover. Von Hand umgestellt gilt nur für den aktuellen Song. Nahtloser Übergang zum nächsten Song.
   Öffentliche Schnittstelle: window.SoundWaveStage.open({ initial, onInfo, onData, onClose }) */
(() => {
  const I = window.SoundWaveI18n;
  const t = (k, v) => I.t(k, v);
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
    $('scene').textContent = designName(S.id); $('scene').title = t('stage.pick');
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
  const st = {
    cur: ['#1b0b3a', '#ff4fd8', '#3fd0ff', '#ffd36b'].map(hx), tgt: null,
    bpm: 96, eT: 0.55, e: 0.55, playing: false, progress: 0, duration: 210000, stamp: performance.now(),
    key: '', details: store.get('stage-details', false),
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

  // ------------------------------------------------------------ Designs
  // 13 Designs, die sich jedem Song anpassen: welches läuft, entscheidet der Song (Genre, Stil, Energie, Titel);
  // alle Eigenschaften darin (Formen, Anordnung, Tempo, Richtung …) werden aus dem Song heraus gewürfelt – derselbe
  // Song sieht also immer gleich aus, jeder andere anders. Farben kommen aus dem Albumcover, Puls aus dem Tempo.
  const DESIGNS = ['liquid', 'lights', 'terrain', 'particles', 'worlds', 'vinyl', 'kaleido', 'ink', 'aurora', 'lava', 'vhs', 'eqring', 'underwater'];
  const designName = (id) => t(`stage.d.${id}`);
  // sp = Geschwindigkeitsfaktor dieses Frames (1 bei 60 fps, 0.5 bei 120 fps, gedrosselt bei reduzierter Bewegung)
  let sp = 1; let beatN = 0;
  const rr = (a, b) => a + rnd() * (b - a);
  const ri = (a, b) => Math.floor(rr(a, b + 1));
  const K = () => Math.max(0.45, Math.min(1.4, (W * H) / (1280 * 800)));
  const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
  function glow(x, y, r, col, o) { if (r <= 0) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, o)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  function vgrad(y0, y1, stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
  const L = () => { ctx.globalCompositeOperation = 'lighter'; };
  const SRC = () => { ctx.globalCompositeOperation = 'source-over'; };
  // Leuchtende Variante einer Cover-Farbe (für die kräftigen Canva-Looks): Farbton bleibt, Sättigung und Helligkeit werden gesetzt
  const viv = (c, l = 58, s = 88) => { const [h, s0] = toHsl(c); return hsl(h, Math.max(s, Math.min(100, s0)), l); };
  // Weiche Lichtpunkte als vorgerenderte Sprites – viel schneller als ein Farbverlauf je Teilchen
  const SPR = new Map();
  function sprite(col) {
    const key = col.map((v) => (v >> 3) << 3).join(','); let s = SPR.get(key);
    if (!s) {
      s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, rgba(lerp(col, [255, 255, 255], 0.45), 1)); g.addColorStop(0.3, rgba(col, 0.7)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      if (SPR.size > 80) SPR.clear(); SPR.set(key, s);
    }
    return s;
  }
  function dot(x, y, r, col, o) { if (r <= 0 || o <= 0) return; const a = ctx.globalAlpha; ctx.globalAlpha = Math.min(1, o); ctx.drawImage(sprite(col), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = a; }

  // Cover-Daten des aktuellen Songs: weichgezeichnetes Bild (Hintergründe) und Pixelraster (Partikel)
  const G = { art: null, px: null, sharp: null };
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
  // Pixelraster des Covers (für die Partikel): N×N Farben
  const PXN = 36;
  function pixelGrid(src) {
    const c = document.createElement('canvas'); c.width = c.height = PXN; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0, PXN, PXN); const d = x.getImageData(0, 0, PXN, PXN).data; const out = [];
    for (let i = 0; i < PXN * PXN; i++) out.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    return out;
  }
  // Ohne Cover: weiche Farbflächen aus der Palette (deterministisch je Song)
  function paletteArt(cols, rng) {
    const N = 32; const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    x.fillStyle = rgba(cols[0], 1); x.fillRect(0, 0, N, N);
    for (let i = 0; i < 5; i++) {
      const px = rng() * N; const py = rng() * N; const g = x.createRadialGradient(px, py, 0, px, py, N * (0.4 + rng() * 0.3));
      g.addColorStop(0, rgba(cols[1 + (i % 3)], 0.9)); g.addColorStop(1, rgba(cols[1 + (i % 3)], 0)); x.fillStyle = g; x.fillRect(0, 0, N, N);
    }
    return c;
  }
  // Niedrig aufgelöste Zeichenfläche für weiche Hintergründe (1/6 der Größe, danach hochskaliert – spart viel Rechenzeit)
  const bgc = document.createElement('canvas'); const bgx = bgc.getContext('2d');
  function lowres() {
    const w = Math.max(16, Math.ceil(W / 6)); const h = Math.max(16, Math.ceil(H / 6));
    if (bgc.width !== w || bgc.height !== h) { bgc.width = w; bgc.height = h; }
    return [w, h];
  }
  function blitLow() { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low'; ctx.drawImage(bgc, 0, 0, W, H); }
  // Weichgezeichnetes Cover, das langsam fließt und dreht (Grundlage für Flüssige Farbe und Cover-Partikel)
  function coverFlow(tt, b, c, mv, dark) {
    const [w, h] = lowres();
    bgx.globalCompositeOperation = 'source-over'; bgx.globalAlpha = 1; bgx.fillStyle = mix(c[0], 1); bgx.fillRect(0, 0, w, h);
    if (G.art) {
      const D2 = Math.hypot(w, h); bgx.imageSmoothingEnabled = true;
      mv.forEach((m, i) => {
        bgx.save(); bgx.globalAlpha = i ? 0.38 : 1;
        bgx.translate(w / 2 + Math.sin(tt * m.fx + m.ph) * w * 0.1, h / 2 + Math.cos(tt * m.fy + m.ph * 2) * h * 0.1);
        bgx.rotate(m.a + tt * m.w);
        const s = D2 * m.s * (1 + b * 0.03 + kick * 0.05); bgx.drawImage(G.art, -s / 2, -s / 2, s, s); bgx.restore();
      });
    }
    bgx.globalAlpha = 1; bgx.fillStyle = `rgba(0,0,0,${dark})`; bgx.fillRect(0, 0, w, h);
  }
  const moves = (rng) => [0, 1, 2].map((i) => ({ a: rng() * TAU, w: (0.012 + rng() * 0.023) * (rng() < 0.5 ? 1 : -1), fx: 0.02 + rng() * 0.04, fy: 0.02 + rng() * 0.04, ph: rng() * TAU, s: i ? 0.9 + rng() * 0.35 : 1.5 }));

  // Jede Fabrik bekommt den Zufall des Songs (rng), die Energie (e) und die Welt und liefert eine draw-Funktion
  const DF = {
    // 1 · Flüssige Farbe (Canva-Look): echte Flüssigmarmorierung bzw. glänzende Seidenwellen, pixelgenau berechnet
    //     aus verwirbelten Sinusfeldern – Farben aus dem Cover, kräftig gesättigt, Glanzkanten in Weiß
    liquid(rng, e) {
      const waves = rng() < (e > 0.55 ? 0.35 : 0.6); // ruhigere Songs bekommen öfter die dunklen Seidenwellen
      const fc = document.createElement('canvas'); const fx = fc.getContext('2d'); let img = null;
      const f1 = 1.2 + rng() * 1.6; const f2 = 1.4 + rng() * 1.8; const wa = 0.7 + rng() * 0.7; const ph = rng() * 100; const ang = rng() * TAU;
      const bands = waves ? 2.2 + rng() * 1.6 : 0.9 + rng() * 0.8; const v = 0.12 + e * 0.22; const ca = Math.cos(ang); const sa = Math.sin(ang);
      const lut = new Uint8ClampedArray(256 * 3);
      return (tt, b, c) => {
        const dv = Math.max(3, Math.sqrt((W * H) / 22000)); const w = Math.max(24, Math.ceil(W / dv)); const h = Math.max(24, Math.ceil(H / dv)); // höchstens ~22 000 Rechenpunkte
        if (fc.width !== w || fc.height !== h || !img) { fc.width = w; fc.height = h; img = fx.createImageData(w, h); }
        // Farbverlauf (zyklisch) aus den Cover-Farben
        const pal = waves ? [viv(c[0], 5, 70), viv(c[2], 20, 95), viv(c[2], 45, 95), viv(c[3], 68, 95)] : [viv(c[1], 42, 95), viv(c[1], 58, 95), viv(c[3], 66, 95), viv(c[2], 50, 95)];
        for (let i = 0; i < 256; i++) {
          let a; let bb; let k;
          if (waves) { const p = (i / 255) * 3; const j = Math.min(2, Math.floor(p)); a = pal[j]; bb = pal[j + 1]; k = p - j; } else { const p = (i / 256) * pal.length; const j = Math.floor(p); a = pal[j]; bb = pal[(j + 1) % pal.length]; k = p - j; k = k * k * (3 - 2 * k); }
          lut[i * 3] = a[0] + (bb[0] - a[0]) * k; lut[i * 3 + 1] = a[1] + (bb[1] - a[1]) * k; lut[i * 3 + 2] = a[2] + (bb[2] - a[2]) * k;
        }
        const d = img.data; const t = tt * v; const M = Math.max(w, h); const amp = wa * (1 + kick * 0.25); const gain = 1 + b * 0.12;
        for (let y = 0; y < h; y++) {
          const vy = (y - h / 2) / M * 2;
          for (let x = 0; x < w; x++) {
            const ux = (x - w / 2) / M * 2; const u = ux * ca - vy * sa; const vv = ux * sa + vy * ca;
            const x1 = u + amp * 0.35 * Math.sin(vv * f1 + t * 0.9 + ph); const y1 = vv + amp * 0.35 * Math.sin(u * f2 - t * 0.7);
            const x2 = x1 + 0.3 * Math.sin(y1 * f2 * 1.4 + t * 0.5 + ph); const y2 = y1 + 0.25 * Math.sin(x1 * f1 * 1.2 - t * 0.6);
            const s = Math.sin(y2 * bands * 2 + x2 * 1.3 + t); let idx; let spec;
            if (waves) {
              const q = 0.5 + 0.5 * s; const q2 = q * q; const crest = q2 * q2 * q2; // helle Kämme, dunkle Täler
              idx = Math.min(255, (q * 0.6 + crest * 0.4) * 255 * gain) | 0; spec = crest * crest * crest * 0.45;
            } else {
              const m = (s * 0.5 + 0.5) * 0.5 + x2 * 0.1 + t * 0.02; idx = (((m % 1) + 1) % 1 * 255) | 0;
              const g = Math.max(0, Math.sin(y2 * bands * 2 + x2 * 1.3 + t + 0.35)); const g2 = g * g; spec = g2 * g2 * g2 * 0.55;
            }
            const o = (y * w + x) * 4; const sp2 = spec * 255;
            d[o] = lut[idx * 3] * gain + sp2; d[o + 1] = lut[idx * 3 + 1] * gain + sp2; d[o + 2] = lut[idx * 3 + 2] * gain + sp2; d[o + 3] = 255;
          }
        }
        fx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(fc, 0, 0, W, H);
        if (waves) { L(); dot(W * 0.5, H * 0.55, R * 0.9, viv(c[2], 50), 0.12 + b * 0.08); SRC(); }
      };
    },

    // 2 · Bühnenlicht (Canva-Look): grelle Laserfächer durch farbigen Nebel bzw. ein warmer, goldener Spot mit Dunst
    lights(rng, e) {
      const laser = e > 0.55 || rng() < 0.2; const n = laser ? 6 + ((rng() * 5) | 0) : 1;
      const origins = laser ? [[0.5 + (rng() - 0.5) * 0.3, 1.04], [rng() < 0.5 ? -0.04 : 1.04, 0.15 + rng() * 0.2]] : [[0.4 + rng() * 0.2, -0.05]];
      const beams = Array.from({ length: n }, (_, i) => ({ o: i % origins.length, base: laser ? (i / (n - 1) - 0.5) * 1.6 : 0, ph: rng() * TAU, k: 1 + (i % 3), sw: 0.25 + rng() * 0.5 }));
      const smoke = Array.from({ length: 9 }, () => ({ x: rng(), y: 0.2 + rng() * 0.8, r: 0.35 + rng() * 0.45, ph: rng() * TAU, v: 0.015 + rng() * 0.03, k: 1 + ((rng() * 3) | 0) }));
      const dust = Array.from({ length: Math.round(140 * K()) }, () => ({ x: rng(), y: rng(), s: 0.6 + rng() * 1.8, ph: rng() * TAU, v: 0.1 + rng() * 0.3 }));
      const strobe = laser ? (e > 0.82 ? 4 : 8) : 0; let flash = 0; let lastB = -1;
      return (tt, b, c) => {
        const cols = [null, viv(c[1], 58, 95), viv(c[2], 58, 95), viv(c[3], 64, 95)];
        const gold = laser ? null : lerp(viv(c[3], 62), [255, 190, 90], 0.55);
        ctx.fillStyle = vgrad(0, H, [[0, mix(viv(c[1], 14), laser ? 0.45 : 0.6)], [0.6, laser ? '#050409' : mix(viv(c[0], 8), 0.7)], [1, '#020203']]); ctx.fillRect(0, 0, W, H);
        // Nebel: weiche Farbwolken, vom Licht angestrahlt
        const [w, h] = lowres(); bgx.globalCompositeOperation = 'source-over'; bgx.globalAlpha = 1; bgx.clearRect(0, 0, w, h); bgx.globalCompositeOperation = 'lighter';
        for (const s of smoke) { const col = gold || cols[s.k]; const r = s.r * Math.max(w, h); bgx.globalAlpha = (gold ? 0.2 : 0.07) + b * 0.05; bgx.drawImage(sprite(col), (s.x + Math.sin(tt * s.v + s.ph) * 0.15) * w - r, (s.y + Math.cos(tt * s.v * 0.7 + s.ph) * 0.06) * h - r, r * 2, r * 2); }
        bgx.globalAlpha = 1; L(); ctx.imageSmoothingEnabled = true; ctx.drawImage(bgc, 0, 0, W, H);
        const len = Math.hypot(W, H) * 1.3; const pw = 0.75 + b * 0.5 + kick * 0.3;
        if (laser) {
          ctx.lineCap = 'round';
          for (const q of beams) {
            const [ox0, oy0] = origins[q.o]; const ox = ox0 * W; const oy = oy0 * H;
            const toward = Math.atan2(H * 0.45 - oy, W * 0.5 - ox); const a = toward + q.base * 0.55 + Math.sin(tt * q.sw + q.ph) * 0.35;
            const ex = ox + Math.cos(a) * len; const ey = oy + Math.sin(a) * len; const col = cols[q.k];
            for (const [lw, o] of [[R * 0.12, 0.06], [R * 0.04, 0.2], [R * 0.012, 0.6], [2.5, 1]]) {
              ctx.strokeStyle = o === 1 ? rgba(lerp(col, [255, 255, 255], 0.3), pw) : rgba(col, o * pw); ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
            }
          }
          for (const [x, y] of origins) dot(x * W, y * H, R * 0.18, cols[3], 0.75);
        } else {
          const [ox0, oy0] = origins[0]; const ox = (ox0 + Math.sin(tt * 0.15) * 0.04) * W; const oy = oy0 * H; const a = Math.PI / 2 + Math.sin(tt * 0.2 + beams[0].ph) * 0.08; const wd = 0.26;
          const g = ctx.createLinearGradient(ox, oy, ox, H); g.addColorStop(0, rgba(gold, 0.75 * pw)); g.addColorStop(0.7, rgba(gold, 0.22 * pw)); g.addColorStop(1, rgba(gold, 0.05));
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ox - R * 0.02, oy); ctx.lineTo(ox + R * 0.02, oy); ctx.lineTo(ox + Math.cos(a - wd) * len, oy + Math.sin(a - wd) * len); ctx.lineTo(ox + Math.cos(a + wd) * len, oy + Math.sin(a + wd) * len); ctx.closePath(); ctx.fill();
          dot(ox, oy + H * 0.02, R * 0.35, gold, 0.9);
          // Lichtpfütze am Boden
          ctx.save(); ctx.translate(ox + Math.cos(a) * H * 0.05, H * 0.9); ctx.scale(1, 0.22); dot(0, 0, R * 0.75, gold, 0.55 + b * 0.2); ctx.restore();
        }
        for (const d of dust) {
          d.y -= 0.0004 * d.v * sp; d.x += Math.sin(tt * 0.5 + d.ph) * 0.0002 * sp; if (d.y < -0.02) { d.y = 1.02; d.x = rnd(); }
          ctx.fillStyle = rgba(gold || cols[3], 0.2 + 0.4 * Math.abs(Math.sin(tt * 0.8 + d.ph))); ctx.fillRect(d.x * W, d.y * H, d.s, d.s);
        }
        if (strobe && st.playing && !RMQ.matches && beatN !== lastB) { lastB = beatN; if (beatN % strobe === 0) flash = 1; }
        if (flash > 0.02) { ctx.fillStyle = rgba(lerp(cols[3], [255, 255, 255], 0.6), 0.1 * flash); ctx.fillRect(0, 0, W, H); flash *= 0.85 ** sp; }
        SRC();
      };
    },

    // 3 · Klang-Landschaft (Canva-Look): leuchtendes Neon-Drahtgitter über Zacken (energiegeladen) oder glatte Seidenwellen (ruhig)
    terrain(rng, e) {
      const spiky = e > 0.5; const rows = 30; const amp = spiky ? 0.16 + e * 0.12 : 0.06 + e * 0.06; const sharp = spiky ? 1.8 + e : 0.8;
      const f = 0.6 + rng() * 0.9; const v = 0.25 + e * 1.0; const so = rng() * 100; const valley = spiky ? 0.08 + rng() * 0.2 : 0;
      const stars = Array.from({ length: 90 }, () => [rng(), rng() * 0.4, rng()]);
      const hgt = (x, z) => { const n = Math.sin(x * 1.3 * f + z * 0.71 + so) * 0.5 + Math.sin(x * 2.9 * f - z * 1.13 + so * 1.7) * 0.3 + Math.sin(x * 5.3 * f + z * 2.31 + so * 0.3) * 0.2; return spiky ? Math.abs(n) ** sharp : 0.5 + n * 0.5; };
      return (tt, b, c) => {
        const near = viv(c[1], 58, 95); const far = viv(c[2], 60, 95); const hzC = viv(c[3], 70, 95);
        const hz = H * 0.4;
        ctx.fillStyle = vgrad(0, hz, [[0, '#020208'], [0.7, mix(viv(c[2], 22), 1)], [1, mix(viv(c[2], 40), 1)]]); ctx.fillRect(0, 0, W, hz + 2);
        ctx.fillStyle = mix(viv(c[0], 6), 1); ctx.fillRect(0, hz, W, H - hz);
        for (const s of stars) { ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.4 * Math.abs(Math.sin(tt * 0.6 + s[2] * 9)) * s[2]})`; ctx.fillRect(s[0] * W, s[1] * H, 1.3, 1.3); }
        const travel = tt * v; const fr = travel % 1; const base = Math.floor(travel); const cols = W < 600 ? 30 : 40;
        let prev = null;
        for (let r = rows; r >= 1; r--) {
          const d = r - fr + 0.35; const proj = 1 / d; const y0 = hz + (H * 1.15 - hz) * proj; const aS = proj * H * amp * 2.6 * (1 + b * 0.3 + kick * 0.3);
          const zW = base + r; const pts = [];
          for (let i = 0; i <= cols; i++) {
            const u = i / cols - 0.5; const x = W / 2 + u * W * 6.5 * proj; const edge = valley ? Math.min(1, Math.abs(u) * 2 / (1 - valley) + 0.25) : 1;
            pts.push([x, y0 - hgt(u * 8, zW * 0.42) * aS * edge]);
          }
          const k = r / rows; const col = lerp(near, far, k); const fade = Math.min(1, (1 - k) * 1.25 + 0.15);
          // Fläche verdeckt die Reihen dahinter; bei den Seidenwellen leicht eingefärbt
          ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineTo(W * 4, H * 1.3); ctx.lineTo(-W * 3, H * 1.3); ctx.closePath();
          ctx.fillStyle = spiky ? mix(viv(c[0], 5), 1) : rgba(lerp(viv(c[0], 8), col, 0.18 * fade), 1); ctx.fill();
          L();
          const line = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (prev && spiky) for (let i = 0; i <= cols; i += 1) { ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(prev[i][0], prev[i][1]); } };
          line(); if (k < 0.6) { ctx.strokeStyle = rgba(col, 0.22 * fade * (0.7 + b * 0.5)); ctx.lineWidth = 2 + proj * 10; ctx.stroke(); }
          ctx.strokeStyle = rgba(lerp(col, [255, 255, 255], 0.25), fade * (0.75 + b * 0.25)); ctx.lineWidth = 0.7 + proj * 2.2; ctx.stroke();
          SRC(); prev = pts;
        }
        // leuchtender Horizont
        L(); ctx.fillStyle = vgrad(hz - H * 0.05, hz + H * 0.03, [[0, rgba(hzC, 0)], [0.75, rgba(hzC, 0.55 + b * 0.2)], [1, rgba(hzC, 0)]]); ctx.fillRect(0, hz - H * 0.05, W, H * 0.08);
        ctx.fillStyle = rgba(lerp(hzC, [255, 255, 255], 0.5), 0.9); ctx.fillRect(0, hz - 1, W, 2); SRC();
      };
    },

    // 4 · Cover-Partikel (Canva-Look): das Cover zerbirst in glühende Funken (energiegeladen) oder zerfällt zu Staub mit Bokeh (ruhig)
    particles(rng, e) {
      const mv = moves(rng); const burst = e > 0.55; const wind = rng() * TAU; const cycB = burst ? 16 : 24; const swirl = (rng() - 0.5) * (burst ? 2 : 1);
      const bokeh = Array.from({ length: burst ? 10 : 18 }, () => ({ x: rng(), y: rng(), r: 0.03 + rng() * 0.09, ph: rng() * TAU, v: 0.01 + rng() * 0.03, k: 1 + ((rng() * 3) | 0) }));
      const sparks = Array.from({ length: burst ? Math.round(160 * K()) : 0 }, () => ({ a: rng() * TAU, d: rng(), v: 0.3 + rng(), s: 0.6 + rng() * 2 }));
      let ps = null; let src = null;
      const build = () => {
        src = G.px; const N = PXN; const grid = src || null; ps = [];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const u = (i + 0.5) / N - 0.5; const v2 = (j + 0.5) / N - 0.5; const col = grid ? grid[j * N + i] : null;
          const a = burst ? Math.atan2(v2, u) + (rng() - 0.5) * 0.9 : wind + (rng() - 0.5) * 0.8;
          ps.push({ u, v: v2, a, d: (burst ? 0.45 + rng() * 1.1 : 0.2 + rng() * 0.7) * (0.6 + Math.hypot(u, v2)), del: rng() * 0.12, w: (rng() - 0.5), col, css: col ? `rgb(${col[0]},${col[1]},${col[2]})` : null, k: 1 + ((rng() * 3) | 0), lum: col ? (col[0] + col[1] + col[2]) / 765 : 0.5 });
        }
      };
      const ss = (x) => x * x * (3 - 2 * x);
      return (tt, b, c) => {
        const hot = burst ? lerp(viv(c[3], 62), [255, 170, 40], 0.5) : lerp(viv(c[2], 70, 30), [200, 205, 215], 0.4);
        coverFlow(tt, b, c, mv, burst ? 0.72 : 0.62); blitLow();
        L(); for (const q of bokeh) { const x = (q.x + Math.sin(tt * q.v + q.ph) * 0.05) * W; const y = ((q.y - tt * q.v * 0.2) % 1 + 1) % 1 * H; dot(x, y, q.r * R * 1.6, burst ? viv(c[q.k], 55) : hot, burst ? 0.22 : 0.3); } SRC();
        if (!ps || src !== G.px) build();
        const cyc = (cycB * 60) / st.bpm; const p = (tt / cyc) % 1; const S2 = R * 0.86; const cx = W / 2; const cy = H / 2; const cell = S2 / PXN;
        const P0 = burst ? 0.12 : 0.3; const dAll = p < P0 ? 0 : p < P0 + 0.2 ? ss((p - P0) / 0.2) : p < 0.78 ? 1 : 1 - ss((p - 0.78) / 0.22);
        if (burst && dAll > 0.05) { L(); dot(cx, cy, R * (0.4 + dAll * 0.5), hot, 0.45 * dAll * (1 + b * 0.3)); SRC(); }
        for (const q of ps) {
          const pp = Math.min(1, Math.max(0, (p - q.del) / (1 - q.del)));
          const dd = pp < P0 ? 0 : pp < P0 + 0.2 ? ss((pp - P0) / 0.2) : pp < 0.78 ? 1 : 1 - ss((pp - 0.78) / 0.22);
          const off = q.d * R * dd * (1 + b * 0.12); const an = q.a + swirl * dd * (0.6 + Math.sin(tt * 0.3 + q.w * 6) * 0.3);
          const x = cx + q.u * S2 + Math.cos(an) * off; const y = cy + q.v * S2 + Math.sin(an) * off + (burst ? 0 : -dd * R * 0.05);
          if (dd < 0.05) { ctx.globalAlpha = 0.92; ctx.fillStyle = q.css || rgba(c[q.k], 1); const sz = cell * 0.9; ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz); continue; }
          L();
          if (burst) {
            // glühender Funke mit Schweif
            const col = q.col ? lerp(q.col, hot, 0.55) : hot; const tail = R * 0.05 * dd; ctx.globalAlpha = 0.9 - dd * 0.3;
            ctx.strokeStyle = rgba(col, 1); ctx.lineWidth = Math.max(1, cell * 0.35); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(an) * tail, y - Math.sin(an) * tail); ctx.stroke();
          } else {
            const sz = cell * (0.5 - dd * 0.25); ctx.globalAlpha = 0.85 - dd * 0.45; ctx.fillStyle = q.css ? rgba(lerp(q.col, hot, 0.5), 1) : rgba(hot, 1); ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
          }
          SRC();
        }
        ctx.globalAlpha = 1; L();
        if (dAll > 0.05) for (let i = 0; i < ps.length; i += burst ? 7 : 13) { const q = ps[i]; if (q.lum < 0.35) continue; const off = q.d * R * dAll; const an = q.a + swirl * dAll * 0.6; dot(cx + q.u * S2 + Math.cos(an) * off, cy + q.v * S2 + Math.sin(an) * off, cell * (burst ? 3.2 : 2), hot, 0.5 * dAll); }
        if (burst) for (const s of sparks) { const dd2 = ((s.d + tt * 0.12 * s.v) % 1); const x = cx + Math.cos(s.a) * dd2 * R * 0.9; const y = cy + Math.sin(s.a) * dd2 * R * 0.9; ctx.fillStyle = rgba(hot, (1 - dd2) * (0.4 + dAll * 0.6)); ctx.fillRect(x, y, s.s, s.s); }
        SRC();
      };
    },

    // 6 · Plattenteller: große, schräg liegende Vinylplatte; Rillen glänzen in den Cover-Farben, das Etikett ist das Cover
    vinyl(rng, e) {
      const tilt = 0.42 + rng() * 0.4; const ox = 0.5 + (rng() - 0.5) * 0.3; const oy = 0.5 + (rng() - 0.5) * 0.12; const rot = (rng() - 0.5) * 0.5;
      const shines = Array.from({ length: 2 + ((rng() * 2) | 0) }, (_, i) => ({ a: rng() * TAU, w: 0.25 + rng() * 0.35, k: 1 + (i % 3) }));
      const grooves = Array.from({ length: 46 }, (_, i) => 0.36 + (i / 45) * 0.62 + (rng() - 0.5) * 0.006); const arm = rng() < 0.6;
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(c[0], 0.35)], [1, mix(c[0], 0.12)]]); ctx.fillRect(0, 0, W, H);
        L(); glow(ox * W, oy * H, R * 1.1, c[1], 0.16 + b * 0.06); SRC();
        const RR = R * 0.95; const spin = tt * TAU * (st.bpm / 120) * 0.09 * (st.playing ? 1 : 0.15);
        ctx.save(); ctx.translate(ox * W, oy * H); ctx.rotate(rot); ctx.scale(1, tilt);
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(R * 0.04, R * 0.1, RR * 1.02, 0, TAU); ctx.fill(); // Schatten
        const dg = ctx.createRadialGradient(0, 0, RR * 0.3, 0, 0, RR); dg.addColorStop(0, '#111'); dg.addColorStop(1, '#050505'); ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 0, RR, 0, TAU); ctx.fill();
        ctx.lineWidth = Math.max(0.6, RR * 0.0025);
        for (const g of grooves) { ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.arc(0, 0, g * RR, 0, TAU); ctx.stroke(); }
        // Lichtreflexe stehen still, die Rillen drehen sich darunter – genau wie bei einer echten Platte
        L();
        for (const s of shines) {
          for (let i = 0; i < grooves.length; i += 2) {
            const g = grooves[i]; const wob = Math.sin(spin * 2 + i * 0.7) * 0.04; const o = (0.22 + b * 0.15) * (0.6 + 0.4 * Math.sin(i * 1.3 + spin));
            ctx.strokeStyle = rgba(c[s.k], o); ctx.lineWidth = RR * 0.012; ctx.beginPath(); ctx.arc(0, 0, g * RR, s.a - s.w + wob, s.a + s.w + wob); ctx.stroke();
            ctx.strokeStyle = rgba(c[s.k], o * 1.8); ctx.lineWidth = RR * 0.004; ctx.beginPath(); ctx.arc(0, 0, g * RR, s.a - s.w * 0.4 + wob, s.a + s.w * 0.4 + wob); ctx.stroke();
          }
        }
        SRC();
        // Etikett = Cover, dreht sich mit
        ctx.save(); ctx.rotate(spin); ctx.beginPath(); ctx.arc(0, 0, RR * 0.33, 0, TAU); ctx.clip();
        const art = G.sharp || G.art; if (art) ctx.drawImage(art, -RR * 0.33, -RR * 0.33, RR * 0.66, RR * 0.66);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-RR, -RR, RR * 2, RR * 2);
        ctx.fillStyle = '#0a0a0a'; ctx.beginPath(); ctx.arc(0, 0, RR * 0.02, 0, TAU); ctx.fill();
        ctx.restore(); ctx.restore();
        if (arm) {
          const ax = W * 0.94; const ay = H * 0.08; const ang = 2.1 + Math.sin(tt * 0.3) * 0.01;
          ctx.strokeStyle = 'rgba(210,210,220,0.75)'; ctx.lineWidth = Math.max(3, R * 0.012); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + Math.cos(ang) * R * 0.5, ay + Math.sin(ang) * R * 0.5); ctx.stroke();
          ctx.fillStyle = 'rgba(30,30,34,1)'; ctx.beginPath(); ctx.arc(ax, ay, R * 0.045, 0, TAU); ctx.fill();
          ctx.strokeStyle = rgba(c[3], 0.6); ctx.lineWidth = 2; ctx.stroke();
        }
      };
    },

    // 7 · Kaleidoskop: das Cover in 6–12 gespiegelte Segmente zerlegt, dreht und atmet im Takt
    kaleido(rng, e) {
      const n = [6, 8, 10, 12][(rng() * 4) | 0]; const dir = rng() < 0.5 ? 1 : -1; const v = 0.03 + e * 0.06; const zoom = 0.9 + rng() * 0.6; const ph = rng() * TAU;
      const rings = 2 + ((rng() * 3) | 0);
      return (tt, b, c) => {
        ctx.fillStyle = mix(c[0], 0.5); ctx.fillRect(0, 0, W, H);
        const art = G.sharp || G.art; const D = Math.hypot(W, H) * 0.55; const seg = TAU / n;
        const sc = D * zoom * (1 + b * 0.05 + kick * 0.08); const mx = Math.sin(tt * v * 3 + ph) * sc * 0.25; const my = Math.cos(tt * v * 2.3 + ph) * sc * 0.25;
        for (let k = 0; k < n; k++) {
          ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(k * seg + tt * v * dir); if (k % 2) ctx.scale(1, -1);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, D, -0.002, seg + 0.002); ctx.closePath(); ctx.clip();
          if (art) { ctx.rotate(tt * v * 0.7); ctx.drawImage(art, mx - sc / 2, my - sc / 2, sc, sc); }
          ctx.restore();
        }
        // feine Linien auf den Spiegelachsen und Ringe im Takt
        L(); ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(tt * v * dir);
        ctx.strokeStyle = rgba(c[3], 0.12 + b * 0.1); ctx.lineWidth = 1;
        for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k * seg) * D, Math.sin(k * seg) * D); ctx.stroke(); }
        for (let i = 1; i <= rings; i++) { const rr2 = R * (0.18 + i * 0.16) * (1 + b * 0.06); ctx.strokeStyle = rgba(c[1 + (i % 3)], 0.18 + b * 0.15); ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 0; k <= n * 2; k++) { const a = (k / (n * 2)) * TAU; const r2 = rr2 * (k % 2 ? 0.86 : 1); if (k) ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); else ctx.moveTo(r2, 0); } ctx.stroke(); }
        ctx.restore(); SRC();
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
      };
    },

    // 8 · Tinte im Wasser: Farbwolken blühen auf dem Beat auf, verwirbeln und verlaufen langsam
    ink(rng, e) {
      const every = e > 0.6 ? 2 : 4; let lastB = -1; const blooms = []; const drift = (rng() - 0.5) * 0.4; const r2 = mulberry((rng() * 1e9) | 0);
      const spawn = (x, y) => {
        const k = 1 + ((r2() * 3) | 0); const parts = Array.from({ length: 9 }, () => ({ a: r2() * TAU, d: 0.05 + r2() * 0.22, r: 0.07 + r2() * 0.12, sw: (r2() - 0.5) * 2 }));
        blooms.push({ x, y, t: 0, k, parts, life: 7 + r2() * 4 }); if (blooms.length > 9) blooms.shift();
      };
      for (let i = 0; i < 4; i++) { spawn(0.2 + rng() * 0.6, 0.2 + rng() * 0.6); blooms[i].t = 2 + i * 1.5; }
      return (tt, b, c) => {
        const [w, h] = lowres(); const M = Math.max(w, h);
        bgx.globalCompositeOperation = 'source-over'; bgx.globalAlpha = 1; bgx.fillStyle = mix(c[0], 0.6); bgx.fillRect(0, 0, w, h);
        if (beatN !== lastB) { lastB = beatN; if (beatN % every === 0 && st.playing) spawn(0.15 + rnd() * 0.7, 0.15 + rnd() * 0.7); }
        if (kick > 0.6 && blooms.length && blooms[blooms.length - 1].t > 0.5) spawn(0.2 + rnd() * 0.6, 0.2 + rnd() * 0.6);
        bgx.globalCompositeOperation = 'screen';
        for (const q of blooms) {
          q.t += (1 / 60) * sp; const p = Math.min(1, q.t / q.life); const grow = 1 - (1 - Math.min(1, q.t / 3)) ** 3; const fade = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
          for (const pt of q.parts) {
            const a = pt.a + pt.sw * q.t * 0.12; const d = pt.d * grow * M;
            const x = q.x * w + Math.cos(a) * d + drift * q.t * w * 0.02; const y = q.y * h + Math.sin(a) * d - q.t * h * 0.006;
            const rad = pt.r * M * (0.3 + grow * 0.9); const g = bgx.createRadialGradient(x, y, 0, x, y, rad);
            g.addColorStop(0, rgba(c[q.k], 0.32 * fade)); g.addColorStop(0.6, rgba(c[q.k], 0.12 * fade)); g.addColorStop(1, rgba(c[q.k], 0)); bgx.fillStyle = g; bgx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
          }
        }
        for (let i = blooms.length - 1; i >= 0; i--) if (blooms[i].t > blooms[i].life) blooms.splice(i, 1);
        blitLow();
        // feine Schlieren: dünne, helle Fäden am Rand der jüngsten Wolken
        L(); ctx.lineWidth = 1;
        for (const q of blooms) {
          if (q.t > 5) continue; const o = 0.18 * (1 - q.t / 5) * (0.7 + b * 0.5);
          for (const pt of q.parts) { const a = pt.a + pt.sw * q.t * 0.12; const d = pt.d * Math.min(1, q.t / 3) * Math.max(W, H); ctx.strokeStyle = rgba(c[3], o); ctx.beginPath(); ctx.arc(q.x * W + Math.cos(a) * d * 0.9, q.y * H + Math.sin(a) * d * 0.9, pt.r * R * 0.6, a - 0.6, a + 0.6); ctx.stroke(); }
        }
        SRC();
      };
    },

    // 9 · Polarlicht: wehende Lichtvorhänge über Bergen, gespiegelt in einem stillen See
    aurora(rng, e) {
      const bands = Array.from({ length: 3 }, (_, i) => ({ y: 0.2 + i * 0.07 + rng() * 0.05, f: 1.2 + rng() * 2, ph: rng() * TAU, amp: 0.04 + rng() * 0.05, h: 0.16 + rng() * 0.14, k: 1 + i, v: 0.15 + rng() * 0.25 }));
      const stars = Array.from({ length: 120 }, () => [rng(), rng() * 0.5, rng()]); const peaks = Array.from({ length: 11 }, () => rng());
      const strips = new Map();
      const strip = (col) => { const key = col.map((v) => v | 0).join(','); let s = strips.get(key); if (!s) { s = document.createElement('canvas'); s.width = 1; s.height = 64; const x = s.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.75, rgba(col, 0.7)); g.addColorStop(0.92, rgba(lerp(col, [255, 255, 255], 0.4), 1)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 1, 64); if (strips.size > 40) strips.clear(); strips.set(key, s); } return s; };
      return (tt, b, c) => {
        const lake = H * 0.66; const [w, h] = lowres(); const lh = Math.ceil(h * 0.66);
        bgx.globalCompositeOperation = 'source-over'; bgx.globalAlpha = 1;
        const sky = bgx.createLinearGradient(0, 0, 0, lh); sky.addColorStop(0, mix(c[0], 0.25)); sky.addColorStop(1, mix(lerp(c[0], c[2], 0.25), 0.5)); bgx.fillStyle = sky; bgx.fillRect(0, 0, w, h);
        bgx.globalCompositeOperation = 'lighter';
        for (const q of bands) {
          const s = strip(c[q.k]);
          for (let x = 0; x < w; x++) {
            const u = x / w; const yy = (q.y + Math.sin(u * q.f * TAU + tt * q.v + q.ph) * q.amp + Math.sin(u * 7 + tt * q.v * 2.3) * q.amp * 0.3) * lh / 0.66;
            const hh = q.h * lh / 0.66 * (0.6 + 0.4 * Math.sin(u * 13 + tt * 0.7 + q.ph)) * (1 + b * 0.2);
            bgx.globalAlpha = Math.max(0, 0.35 + 0.35 * Math.sin(u * 9 - tt * q.v * 1.7 + q.ph)) * (0.8 + b * 0.3); bgx.drawImage(s, x, yy - hh, 1.5, hh);
          }
        }
        bgx.globalAlpha = 1; bgx.globalCompositeOperation = 'source-over';
        ctx.imageSmoothingEnabled = true; ctx.drawImage(bgc, 0, 0, w, lh, 0, 0, W, lake);
        for (const s2 of stars) { ctx.fillStyle = `rgba(255,255,255,${0.1 + 0.5 * Math.abs(Math.sin(tt * 0.4 + s2[2] * 13)) * s2[2]})`; ctx.fillRect(s2[0] * W, s2[1] * lake, 1.2, 1.2); }
        // Spiegelung im See (leicht gewellt und dunkler)
        ctx.save(); ctx.globalAlpha = 0.45; ctx.translate(0, lake * 2); ctx.scale(1, -1);
        for (let y = 0; y < 8; y++) { const y0 = (lake / 8) * y; const off = Math.sin(tt * 1.2 + y) * 3; ctx.drawImage(bgc, 0, (lh / 8) * y, w, lh / 8 + 0.5, off, y0, W, lake / 8 + 0.5); }
        ctx.restore(); ctx.globalAlpha = 1;
        ctx.fillStyle = vgrad(lake, H, [[0, rgba(c[0], 0.35)], [1, rgba([0, 0, 0], 0.85)]]); ctx.fillRect(0, lake, W, H - lake);
        // Berge am Ufer
        ctx.fillStyle = mix(c[0], 0.15); ctx.beginPath(); ctx.moveTo(0, lake);
        peaks.forEach((p, i) => { ctx.lineTo(((i + 0.5) / peaks.length) * W, lake - (0.04 + p * 0.12) * H); ctx.lineTo(((i + 1) / peaks.length) * W, lake - p * 0.02 * H); }); ctx.lineTo(W, lake); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgba(lerp(c[1], [255, 255, 255], 0.5), 0.15 + b * 0.1); ctx.fillRect(0, lake, W, 1);
      };
    },

    // 10 · Lavalampe: große, weiche Blasen steigen und sinken langsam und verschmelzen miteinander
    lava(rng, e) {
      const blobs = Array.from({ length: 7 + ((rng() * 4) | 0) }, (_, i) => ({ x: 0.15 + rng() * 0.7, ph: rng() * TAU, v: 0.04 + rng() * 0.05 + e * 0.03, r: 0.1 + rng() * 0.12, k: 1 + (i % 3), wob: rng() * TAU }));
      return (tt, b, c) => {
        const [w, h] = lowres(); const M = Math.min(w, h);
        bgx.globalCompositeOperation = 'source-over'; bgx.globalAlpha = 1;
        const bgG = bgx.createLinearGradient(0, 0, 0, h); bgG.addColorStop(0, mix(c[0], 0.6)); bgG.addColorStop(1, mix(lerp(c[0], c[1], 0.35), 0.9)); bgx.fillStyle = bgG; bgx.fillRect(0, 0, w, h);
        const pos = blobs.map((q) => { const y = 0.5 + Math.sin(tt * q.v + q.ph) * 0.48; return [(q.x + Math.sin(tt * q.v * 0.7 + q.wob) * 0.08) * w, y * h, q.r * M * 1.6 * (1 + b * 0.06 + kick * 0.08) * (1 + 0.15 * Math.sin(tt * 0.9 + q.wob))]; });
        blobs.forEach((q, i) => {
          const [x, y, r] = pos[i]; const g = bgx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, rgba(lerp(c[q.k], [255, 255, 255], 0.15), 1)); g.addColorStop(0.55, rgba(c[q.k], 0.95)); g.addColorStop(0.8, rgba(c[q.k], 0.35)); g.addColorStop(1, rgba(c[q.k], 0));
          bgx.fillStyle = g; bgx.fillRect(x - r, y - r, r * 2, r * 2);
        });
        blitLow();
        // Glanzpunkte und Wärmeschimmer
        L(); const fx = W / w;
        blobs.forEach((q, i) => { const [x, y, r] = pos[i]; glow(x * fx - r * fx * 0.25, y * fx - r * fx * 0.3, r * fx * 0.25, [255, 255, 255], 0.12); });
        glow(W / 2, H * 1.05, R * 0.7, c[3], 0.25 + b * 0.1); SRC();
      };
    },

    // 11 · VHS-Glitch: Röhrenfernseher-Look mit Zeilen, Farbversatz, Rauschen und Bildfehlern auf dem Beat
    vhs(rng, e) {
      const mv = moves(rng); const every = e > 0.7 ? 2 : 4; let lastB = -1; let glitch = 0; let slices = [];
      const scan = document.createElement('canvas'); scan.width = 1; scan.height = 3; const sx = scan.getContext('2d'); sx.fillStyle = 'rgba(0,0,0,0.35)'; sx.fillRect(0, 0, 1, 1); let pat = null;
      const shift = 0.004 + rng() * 0.006; let tintSrc = null; let tints = null;
      return (tt, b, c) => {
        coverFlow(tt, b, c, mv, 0.25); blitLow();
        // Farbversatz: Cover-Bild leicht verschoben in Rot und Cyan darübergelegt
        const art = G.sharp || G.art; const S2 = R * 0.95; const off = W * shift * (1 + glitch * 4);
        if (art) {
          if (tintSrc !== art) { tintSrc = art; tints = [[255, 40, 60], [0, 220, 255]].map((col) => { const t2 = document.createElement('canvas'); t2.width = art.width; t2.height = art.height; const x = t2.getContext('2d'); x.drawImage(art, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = rgba(col, 1); x.fillRect(0, 0, t2.width, t2.height); return t2; }); }
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22;
          ctx.drawImage(tints[0], W / 2 - S2 / 2 - off, H / 2 - S2 / 2, S2, S2); ctx.drawImage(tints[1], W / 2 - S2 / 2 + off, H / 2 - S2 / 2, S2, S2);
          ctx.globalAlpha = 1; SRC();
        }
        if (beatN !== lastB) {
          lastB = beatN;
          if (beatN % every === 0 && st.playing && !RMQ.matches) { glitch = 1; slices = Array.from({ length: 3 + ri(0, 5) }, () => ({ y: rnd(), h: 0.01 + rnd() * 0.06, dx: (rnd() - 0.5) * 0.12 })); }
        }
        if (glitch > 0.05) {
          for (const s of slices) { const y = s.y * H; const hh = s.h * H; ctx.drawImage(cv, 0, y * DPR, cv.width, hh * DPR, s.dx * W * glitch, y, W, hh); }
          glitch *= 0.82 ** sp;
        }
        // Spurfehler-Band läuft langsam durchs Bild
        const ty = ((tt * 0.07) % 1.3 - 0.15) * H; ctx.fillStyle = vgrad(ty, ty + H * 0.05, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.07)'], [1, 'rgba(255,255,255,0)']]); ctx.fillRect(0, ty, W, H * 0.05);
        // Rauschen
        const nN = Math.round(160 * K() * (1 + glitch * 2)); ctx.fillStyle = 'rgba(255,255,255,0.22)';
        for (let i = 0; i < nN; i++) ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1);
        if (!pat) pat = ctx.createPattern(scan, 'repeat'); ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H);
        // Röhren-Vignette
        const vg = ctx.createRadialGradient(W / 2, H / 2, R * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        // Bildschirmanzeige wie beim Videorekorder
        ctx.font = `700 ${Math.round(Math.max(14, R * 0.035))}px ui-monospace, monospace`; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.textBaseline = 'alphabetic';
        const pad = Math.max(16, R * 0.04); ctx.fillText(st.playing ? '▶ PLAY' : '❚❚ PAUSE', pad, H * 0.2); ctx.fillText(`SP ${fmtT(progressMs(performance.now()))}`, W - pad - ctx.measureText('SP 00:00').width, H * 0.2);
      };
    },

    // 12 · Equalizer-Kreis: Frequenzbalken rund um die Mitte, die im Takt springen
    eqring(rng, e) {
      const N = 72 + ((rng() * 3) | 0) * 12; const vals = new Float32Array(N); const so = rng() * 50; const mirror = rng() < 0.6; const rot = (rng() - 0.5) * 0.1; const rounds = rng() < 0.5;
      const sparks = [];
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(c[0], 0.3)], [1, mix(c[0], 0.12)]]); ctx.fillRect(0, 0, W, H);
        L(); glow(W / 2, H / 2, R * 0.75, c[1], 0.18 + b * 0.12); SRC();
        const cx = W / 2; const cy = H / 2; const r0 = R * 0.4 * (1 + b * 0.03); const maxL = R * 0.2 * (0.7 + e * 0.6);
        const half = mirror ? N / 2 : N; const ang0 = tt * rot - Math.PI / 2;
        for (let i = 0; i < half; i++) {
          const f = i / half; const target = (0.25 + 0.75 * (1 - f) ** 1.3) * (0.35 + 0.65 * Math.abs(nz(i * 0.37 + so, tt * (1.5 + e * 2)))) * (0.45 + b * 0.9 + kick * 0.4) * (st.playing ? 1 : 0.25);
          vals[i] += (target - vals[i]) * Math.min(1, 0.35 * sp);
        }
        ctx.lineCap = rounds ? 'round' : 'butt'; ctx.lineWidth = Math.max(2, (TAU * r0) / N * 0.55);
        L();
        for (let i = 0; i < N; i++) {
          const j = mirror ? (i < half ? i : N - 1 - i) : i; const v = vals[j]; const a = ang0 + (i / N) * TAU;
          const col = lerp(lerp(c[1], c[2], j / half), c[3], v * 0.5); const l = maxL * v;
          ctx.strokeStyle = rgba(col, 0.9); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * (r0 + l), cy + Math.sin(a) * (r0 + l)); ctx.stroke();
          ctx.strokeStyle = rgba(col, 0.18); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0 * 0.96, cy + Math.sin(a) * r0 * 0.96); ctx.lineTo(cx + Math.cos(a) * (r0 * 0.96 - l * 0.35), cy + Math.sin(a) * (r0 * 0.96 - l * 0.35)); ctx.stroke();
          if (v > 0.95 && rnd() < 0.08 * sp && sparks.length < 120) sparks.push({ a, d: r0 + l, v: 2 + rnd() * 4, life: 1, col });
        }
        ctx.strokeStyle = rgba(c[3], 0.35 + b * 0.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r0 * 0.94, 0, TAU); ctx.stroke();
        for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.d += s.v * sp; s.life -= 0.02 * sp; if (s.life <= 0) { sparks.splice(i, 1); continue; } ctx.fillStyle = rgba(s.col, s.life); ctx.fillRect(cx + Math.cos(s.a) * s.d, cy + Math.sin(s.a) * s.d, 2.5, 2.5); }
        SRC();
      };
    },

    // 13 · Unterwasser: Lichtstrahlen von oben, aufsteigende Blasen und leuchtende Quallen
    underwater(rng, e) {
      const rays = Array.from({ length: 6 }, () => ({ x: rng(), w: 0.03 + rng() * 0.06, ph: rng() * TAU, v: 0.2 + rng() * 0.3 }));
      const bubbles = Array.from({ length: Math.round(50 * K()) }, () => ({ x: rng(), y: rng(), r: 1 + rng() * 5, v: 0.4 + rng(), ph: rng() * TAU }));
      const snow = Array.from({ length: Math.round(90 * K()) }, () => [rng(), rng(), 0.5 + rng() * 1.3]);
      const jelly = Array.from({ length: 2 + ((rng() * 3) | 0) }, (_, i) => ({ x: 0.15 + rng() * 0.7, y: rng(), s: 0.05 + rng() * 0.06, k: 1 + (i % 3), ph: rng() * TAU, v: 0.15 + rng() * 0.2 }));
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(lerp(c[0], c[2], 0.45), 0.8)], [0.5, mix(c[0], 0.45)], [1, mix(c[0], 0.12)]]); ctx.fillRect(0, 0, W, H);
        L();
        for (const r of rays) {
          const x = (r.x + Math.sin(tt * r.v * 0.3 + r.ph) * 0.05) * W; const w2 = r.w * W * (1 + 0.3 * Math.sin(tt * r.v + r.ph)); const g = ctx.createLinearGradient(0, 0, 0, H * 0.85);
          g.addColorStop(0, rgba(lerp(c[3], [255, 255, 255], 0.4), 0.2 + b * 0.06)); g.addColorStop(1, rgba(c[3], 0)); ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(x - w2 * 0.4, 0); ctx.lineTo(x + w2 * 0.4, 0); ctx.lineTo(x + w2 * 2 + W * 0.08, H * 0.85); ctx.lineTo(x - w2 * 0.5 + W * 0.08, H * 0.85); ctx.fill();
        }
        // Wasseroberfläche (Lichtnetz)
        ctx.strokeStyle = rgba(lerp(c[3], [255, 255, 255], 0.5), 0.08); ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); for (let x = 0; x <= W; x += 12) { const y = H * 0.02 + i * 9 + Math.sin(x * 0.03 + tt * 1.5 + i) * 4; if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
        for (const [x, y, s] of snow) { const yy = (y + tt * 0.004) % 1; ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x * W + Math.sin(tt + y * 20) * 3, yy * H, s, s); }
        // Quallen: pulsierender Schirm und wehende Tentakel
        for (const j of jelly) {
          j.y -= 0.0006 * j.v * sp * (0.6 + 0.4 * Math.max(0, Math.sin(tt * 2 + j.ph))); if (j.y < -0.15) { j.y = 1.15; j.x = 0.15 + rnd() * 0.7; }
          const x = (j.x + Math.sin(tt * 0.2 + j.ph) * 0.04) * W; const y = j.y * H; const s = j.s * R * Math.min(2.2, 900 / R); const pul = 1 + 0.12 * Math.sin(tt * 2 + j.ph) + b * 0.08;
          glow(x, y, s * 2.2, c[j.k], 0.22);
          ctx.fillStyle = rgba(lerp(c[j.k], [255, 255, 255], 0.25), 0.4); ctx.beginPath(); ctx.ellipse(x, y, s * pul, s * 0.75 / pul, 0, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = rgba(c[j.k], 0.45); ctx.lineWidth = 1.4;
          for (let k = 0; k < 6; k++) { const tx = x + (k / 5 - 0.5) * s * 1.6 * pul; ctx.beginPath(); ctx.moveTo(tx, y); for (let q = 1; q <= 10; q++) ctx.lineTo(tx + Math.sin(tt * 2 + q * 0.6 + k + j.ph) * s * 0.12 * q * 0.3, y + q * s * 0.22); ctx.stroke(); }
        }
        SRC();
        for (const p of bubbles) {
          p.y -= 0.0012 * p.v * sp; if (p.y < -0.03) { p.y = 1.03; p.x = rnd(); }
          const x = p.x * W + Math.sin(tt * 1.5 + p.ph) * 6; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, p.y * H, p.r, 0, TAU); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x - p.r * 0.4, p.y * H - p.r * 0.5, 1.5, 1.5);
        }
      };
    },

    // 5 · Genre-Welten: eine kleine Szene passend zum Genre, eingefärbt in die Cover-Farben
    worlds(rng, e, world) { return (WORLDS[world] || WORLDS.space)(rng, e); },
  };

  // Welten
  const WORLDS = {
    // Regenfenster bei Nacht (Lo-Fi, Blues, traurige Titel)
    window(rng, e) {
      const lights = Array.from({ length: 34 }, () => ({ x: rng(), y: 0.35 + rng() * 0.6, r: 0.02 + rng() * 0.07, k: 1 + ((rng() * 3) | 0), ph: rng() * TAU }));
      const drops = Array.from({ length: Math.round(70 * K()) }, () => ({ x: rng(), y: rng(), v: 0.2 + rng() * 0.9, s: 1.5 + rng() * 3.5, stop: rng() }));
      const dots = Array.from({ length: Math.round(120 * K()) }, () => [rng(), rng(), 0.6 + rng() * 1.8]);
      const mx = 0.3 + rng() * 0.4;
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(c[0], 0.3)], [1, mix(lerp(c[0], c[1], 0.3), 0.35)]]); ctx.fillRect(0, 0, W, H);
        L(); for (const l of lights) { const tw = 0.7 + 0.3 * Math.sin(tt * 0.5 + l.ph); glow(l.x * W, l.y * H, l.r * R * 1.4, c[l.k], (0.18 + b * 0.06) * tw); }
        SRC(); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(mx * W - 5, 0, 10, H); ctx.fillRect(0, H * 0.78, W, 10); // Fensterrahmen
        for (const [x, y, s] of dots) { ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.beginPath(); ctx.arc(x * W, y * H, s, 0, TAU); ctx.fill(); }
        for (const d of drops) {
          d.y += 0.0011 * d.v * (0.6 + e) * sp * (Math.sin(tt * 2 + d.x * 40) > 0.6 ? 0.2 : 1); if (d.y > 1.05) { d.y = -0.05; d.x = rnd(); }
          const x = d.x * W + Math.sin(d.y * 20 + d.x * 9) * 2; const y = d.y * H;
          ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = d.s * 0.5; ctx.beginPath(); ctx.moveTo(x, y - d.s * 9); ctx.lineTo(x, y); ctx.stroke();
          ctx.fillStyle = rgba(lerp(c[3], [255, 255, 255], 0.5), 0.35); ctx.beginPath(); ctx.ellipse(x, y, d.s * 0.8, d.s, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x - d.s * 0.35, y - d.s * 0.5, d.s * 0.3, d.s * 0.3);
        }
      };
    },
    // Synthwave-Straße mit Sonne und Bergen (Synthpop, 80er, Electronic)
    synth(rng, e) {
      const peaks = Array.from({ length: 9 }, () => [rng(), 0.05 + rng() * 0.12]);
      return (tt, b, c) => {
        const hz = H * 0.56; const c1 = viv(c[1], 55, 95); const c2 = viv(c[2], 60, 95); const c3 = viv(c[3], 68, 95); ctx.fillStyle = vgrad(0, hz, [[0, mix(viv(c[2], 10), 1)], [0.6, mix(viv(c[1], 30), 1)], [1, rgba(c1, 1)]]); ctx.fillRect(0, 0, W, hz);
        ctx.fillStyle = mix(c[0], 0.1); ctx.fillRect(0, hz, W, H - hz);
        const sr = R * 0.22 * (1 + b * 0.05); const sg = ctx.createLinearGradient(0, hz - sr * 1.4, 0, hz); sg.addColorStop(0, rgba(lerp(c3, [255, 240, 150], 0.4), 1)); sg.addColorStop(1, rgba(c1, 1));
        L(); dot(W / 2, hz - sr * 0.35, sr * 2.6, c1, 0.55 + b * 0.15); SRC();
        ctx.save(); ctx.beginPath(); ctx.arc(W / 2, hz - sr * 0.35, sr, 0, TAU); ctx.clip(); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = mix(c[0], 0.3); for (let i = 0; i < 6; i++) ctx.fillRect(0, hz - sr * 0.3 + i * sr * 0.14, W, 2 + i * 1.6); ctx.restore();
        ctx.fillStyle = mix(c[0], 0.16); ctx.beginPath(); ctx.moveTo(0, hz);
        peaks.forEach(([x, h], i) => { ctx.lineTo(((i + 0.5) / peaks.length) * W + (x - 0.5) * W * 0.06, hz - h * H); ctx.lineTo(((i + 1) / peaks.length) * W, hz); }); ctx.closePath(); ctx.fill();
        L(); ctx.strokeStyle = rgba(c2, 0.75 + b * 0.25); ctx.lineWidth = 2; const s = ((tt * st.bpm) / 120) % 1;
        for (let i = 0; i < 18; i++) { const z = (i + s) / 18; const y = hz + (H - hz) * z * z; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * W * 0.012, hz); ctx.lineTo(W / 2 + i * W * 0.16, H); ctx.stroke(); } SRC(); ctx.fillStyle = rgba(lerp(c2, [255, 255, 255], 0.5), 0.9); ctx.fillRect(0, hz - 1, W, 2);
      };
    },
    // Skyline bei Nacht (Hip-Hop, R&B, „Night“, „City“)
    city(rng, e) {
      const layers = [0.62, 0.72, 0.84].map((base, li) => {
        const bs = []; let x = -0.02; while (x < 1.02) { const w = 0.03 + rng() * (0.07 - li * 0.012); bs.push({ x, w, h: (0.12 + rng() * (0.3 - li * 0.05)) * (li === 0 ? 1.2 : 1), ant: rng() < 0.15, win: rng() }); x += w + rng() * 0.008; }
        return { base, bs, li };
      });
      const bok = Array.from({ length: 26 }, () => ({ x: rng(), y: 0.3 + rng() * 0.7, r: 0.03 + rng() * 0.08, k: 1 + ((rng() * 3) | 0), ph: rng() * TAU }));
      const stars = Array.from({ length: 70 }, () => [rng(), rng() * 0.5, rng()]); const moon = [0.15 + rng() * 0.7, 0.12 + rng() * 0.15];
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(viv(c[2], 10), 1)], [0.65, mix(viv(c[1], 35), 1)], [1, mix(viv(c[0], 8), 1)]]); ctx.fillRect(0, 0, W, H);
        for (const s of stars) { ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.5 * Math.abs(Math.sin(tt * 0.4 + s[2] * 7)) * s[2]})`; ctx.fillRect(s[0] * W, s[1] * H, 1.4, 1.4); }
        L(); glow(moon[0] * W, moon[1] * H, R * 0.18, c[3], 0.35); glow(W / 2, H * 0.75, R * 0.8, c[1], 0.18 + b * 0.12); SRC();
        ctx.fillStyle = rgba(lerp(c[3], [255, 255, 255], 0.5), 0.95); ctx.beginPath(); ctx.arc(moon[0] * W, moon[1] * H, R * 0.045, 0, TAU); ctx.fill();
        for (const l of layers) {
          const k = 0.1 + l.li * 0.035; const baseY = l.base * H + (1 - l.base) * H * 0.4;
          for (const q of l.bs) {
            const x = q.x * W; const w = q.w * W; const top = baseY - q.h * H; ctx.fillStyle = mix(lerp(c[0], c[2], 0.15 - l.li * 0.05), k); ctx.fillRect(x, top, w, H - top);
            if (q.ant) { ctx.fillRect(x + w / 2 - 1, top - H * 0.04, 2, H * 0.04); ctx.fillStyle = rgba(c[1], 0.5 + 0.5 * Math.sin(tt * 3 + q.win * 9)); ctx.fillRect(x + w / 2 - 2, top - H * 0.045, 4, 4); }
            if (l.li < 2) {
              const cw = Math.max(4, w / 5); const chh = 7 + l.li * 2;
              for (let yy = top + 6; yy < H - 8; yy += chh + 4) for (let xx = x + 3; xx < x + w - 4; xx += cw + 2) {
                const hsh = Math.sin(xx * 12.9898 + yy * 78.233 + q.win * 43) * 43758.5453; const r0 = hsh - Math.floor(hsh);
                if (r0 > 0.32 + l.li * 0.2) continue; const on = r0 < 0.03 ? 0.5 + 0.5 * Math.sin(tt * 1.5 + r0 * 900) : 1;
                ctx.fillStyle = rgba(lerp(c[3], [255, 230, 170], 0.4), (0.55 - l.li * 0.2) * on); ctx.fillRect(xx, yy, cw * 0.7, chh * 0.7);
              }
            }
          }
        }
        // Unschärfe-Lichter wie durch eine Scheibe fotografiert
        L(); for (const q of bok) dot(q.x * W + Math.sin(tt * 0.2 + q.ph) * 8, q.y * H, q.r * R * (1 + b * 0.1), viv(c[q.k], 60), 0.22 + 0.1 * Math.sin(tt * 0.7 + q.ph)); SRC();
      };
    },
    // Lagerfeuer im Wald unter Sternen (Folk, Country, Akustik)
    campfire(rng, e) {
      const trees = [0, 1, 2].map((li) => Array.from({ length: 10 + li * 6 }, () => ({ x: rng() * 1.1 - 0.05, h: (0.18 + rng() * 0.22) * (1 - li * 0.18), w: 0.04 + rng() * 0.04 })));
      const stars = Array.from({ length: 140 }, () => [rng(), rng() * 0.6, rng()]); const fx = 0.38 + rng() * 0.24;
      const emb = Array.from({ length: Math.round(70 * K()) }, () => ({ x: 0, y: 1.1, v: 0.4 + rng(), ph: rng() * TAU, s: 0.8 + rng() * 1.8 }));
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(c[0], 0.12)], [0.7, mix(lerp(c[0], c[2], 0.3), 0.3)], [1, mix(c[0], 0.1)]]); ctx.fillRect(0, 0, W, H);
        for (const s of stars) { ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.6 * Math.abs(Math.sin(tt * 0.5 + s[2] * 11)) * s[2]})`; ctx.fillRect(s[0] * W, s[1] * H, 1.3, 1.3); }
        trees.forEach((row, li) => {
          const baseY = H * (0.8 + li * 0.07); ctx.fillStyle = mix(c[0], 0.12 - li * 0.035);
          for (const t2 of row) { const x = t2.x * W; const hh = t2.h * H; const w = t2.w * W; ctx.beginPath(); ctx.moveTo(x, baseY - hh); ctx.lineTo(x + w, baseY); ctx.lineTo(x - w, baseY); ctx.closePath(); ctx.fill(); }
          ctx.fillRect(0, baseY - 1, W, H - baseY + 1);
        });
        // Feuer auf einer Lichtung oberhalb der Bedienknöpfe; Flammenfarbe = Cover-Akzent, ins Warme gezogen
        const fy = H * 0.76; const fxx = fx * W; const hot = lerp(c[3], [255, 150, 50], 0.55); const warm = lerp(c[1], [255, 90, 30], 0.45);
        const fl = 0.8 + 0.2 * Math.sin(tt * 7) * Math.sin(tt * 3.1) + b * 0.3;
        L(); glow(fxx, fy, R * 1.1 * fl, warm, 0.5); glow(fxx, fy, R * 0.4 * fl, hot, 0.8);
        for (let k = 0; k < 5; k++) {
          const ph = tt * (5 + k) + k * 1.7; const hh = R * (0.16 + 0.05 * Math.sin(ph)) * fl * (1 - Math.abs(k - 2) * 0.18); const ww = R * 0.035;
          const x0 = fxx + (k - 2) * ww * 0.9 + Math.sin(ph * 0.7) * ww * 0.3;
          ctx.fillStyle = rgba(k % 2 ? warm : hot, 0.55); ctx.beginPath(); ctx.moveTo(x0 - ww, fy); ctx.quadraticCurveTo(x0 - ww * 0.6, fy - hh * 0.6, x0 + Math.sin(ph) * ww * 0.6, fy - hh); ctx.quadraticCurveTo(x0 + ww * 0.6, fy - hh * 0.6, x0 + ww, fy); ctx.closePath(); ctx.fill();
        }
        SRC(); ctx.strokeStyle = 'rgba(20,10,5,0.9)'; ctx.lineWidth = Math.max(3, R * 0.018); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(fxx - R * 0.12, fy + R * 0.02); ctx.lineTo(fxx + R * 0.1, fy - R * 0.01); ctx.moveTo(fxx + R * 0.12, fy + R * 0.02); ctx.lineTo(fxx - R * 0.1, fy - R * 0.01); ctx.stroke();
        L();
        for (const p of emb) {
          p.y -= 0.0025 * p.v * (0.6 + e) * sp; p.x += Math.sin(tt * 1.7 + p.ph) * 0.0009 * sp; if (p.y < 0.2 || p.y > 0.76) { p.y = 0.75; p.x = (rnd() - 0.5) * 0.04; }
          const a = Math.max(0, (p.y - 0.2) / 0.56); ctx.fillStyle = rgba(p.ph > 3 ? hot : warm, a * (0.6 + 0.4 * Math.sin(tt * 9 + p.ph))); ctx.fillRect(fxx + p.x * W, p.y * H, p.s, p.s);
        }
        SRC();
      };
    },
    // Sonnenuntergang am Meer (Reggae, Latin, Sommer)
    ocean(rng, e) {
      const sx = 0.3 + rng() * 0.4; const sy = 0.38 + rng() * 0.08; const birds = Array.from({ length: 4 + ((rng() * 4) | 0) }, () => [rng(), 0.1 + rng() * 0.2, 0.5 + rng()]);
      return (tt, b, c) => {
        const hz = H * 0.55;
        ctx.fillStyle = vgrad(0, hz, [[0, mix(c[0], 0.3)], [0.6, mix(lerp(c[0], c[1], 0.6), 0.7)], [1, rgba(lerp(c[1], c[3], 0.5), 1)]]); ctx.fillRect(0, 0, W, hz + 1);
        L(); glow(sx * W, sy * H + hz * 0.3, R * 0.5, c[3], 0.45 + b * 0.1); SRC();
        ctx.fillStyle = rgba(lerp(c[3], [255, 255, 255], 0.3), 1); ctx.beginPath(); ctx.arc(sx * W, hz - R * 0.04, R * 0.11 * (1 + b * 0.03), Math.PI, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.6;
        for (const [bx, by, bs] of birds) { const x = ((bx + tt * 0.004 * bs) % 1.2 - 0.1) * W; const y = by * H + Math.sin(tt + bx * 9) * 6; const fl2 = Math.sin(tt * 5 * bs + bx * 20) * 4; ctx.beginPath(); ctx.moveTo(x - 8, y + fl2); ctx.quadraticCurveTo(x - 3, y - 3, x, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 8, y + fl2); ctx.stroke(); }
        for (let k = 0; k < 6; k++) {
          const yb = hz + k * (H - hz) / 6; const amp = H * 0.012 * (1 + k * 0.5) * (1 + b * 0.4 + e * 0.3); ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W + 16; x += 16) ctx.lineTo(x, yb + Math.sin(x * 0.006 * (1 + k * 0.2) + tt * (0.35 + k * 0.12) * (0.6 + e)) * amp + Math.sin(x * 0.017 - tt * 0.8 + k) * amp * 0.35);
          ctx.lineTo(W, H); ctx.fillStyle = mix(lerp(c[2], c[0], 0.35 + k / 9), 0.6 - k * 0.07); ctx.fill();
          ctx.fillStyle = rgba(c[3], 0.25 * (1 - k / 6)); for (let j = 0; j < 3; j++) ctx.fillRect(sx * W - R * (0.06 + j * 0.02) + Math.sin(tt + k + j) * 8, yb + 4 + j * 5, R * (0.12 + j * 0.04), 2);
        }
      };
    },
    // Weltall mit Planet und Nebel (Soundtrack, Ambient, Klassik)
    space(rng, e) {
      const st2 = Array.from({ length: Math.round(260 * K()) }, () => ({ x: rng(), y: rng(), z: 0.2 + rng() * 0.8 }));
      const neb = Array.from({ length: 5 }, (_, i) => ({ x: rng(), y: rng(), r: 0.35 + rng() * 0.4, k: 1 + (i % 3) }));
      const pl = { x: 0.2 + rng() * 0.6, y: 0.25 + rng() * 0.5, r: 0.12 + rng() * 0.12, ring: rng() < 0.6, tilt: (rng() - 0.5) * 0.8 }; let shoot = null;
      return (tt, b, c) => {
        ctx.fillStyle = mix(c[0], 0.12); ctx.fillRect(0, 0, W, H);
        L(); for (const n of neb) glow((n.x + Math.sin(tt * 0.01 + n.r * 9) * 0.05) * W, n.y * H, n.r * Math.max(W, H) * 0.6, c[n.k], 0.12 + b * 0.04);
        for (const s of st2) { s.x = (s.x + 0.00004 * s.z * (0.5 + e) * sp) % 1; ctx.fillStyle = `rgba(255,255,255,${0.3 + s.z * 0.6})`; ctx.fillRect(s.x * W, s.y * H, s.z * 1.8, s.z * 1.8); }
        SRC(); const px = pl.x * W; const py = pl.y * H; const pr = pl.r * R;
        const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr); g.addColorStop(0, rgba(lerp(c[2], [255, 255, 255], 0.2), 1)); g.addColorStop(0.7, rgba(c[2], 1)); g.addColorStop(1, mix(c[0], 0.5));
        const ring = (front) => { if (!pl.ring) return; ctx.save(); ctx.translate(px, py); ctx.rotate(pl.tilt); ctx.strokeStyle = rgba(c[3], 0.6); ctx.lineWidth = pr * 0.12; ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.8, pr * 0.45, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke(); ctx.restore(); };
        ring(false); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr * (1 + b * 0.02), 0, TAU); ctx.fill(); ring(true);
        L(); glow(px, py, pr * 1.6, c[2], 0.15);
        if (!shoot && st.playing && !RMQ.matches && rnd() < 0.004 * sp) shoot = { x: rnd() * W, y: rnd() * H * 0.4, p: 0 };
        if (shoot) { shoot.p += 0.03 * sp; const x = shoot.x + shoot.p * R * 0.6; const y = shoot.y + shoot.p * R * 0.3; ctx.strokeStyle = rgba(c[3], 1 - shoot.p); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - R * 0.12, y - R * 0.06); ctx.stroke(); if (shoot.p >= 1) shoot = null; }
      };
    },
    // Winternacht mit Bergen und Schnee (Weihnachten, „Snow“, „Winter“)
    winter(rng, e) {
      const flakes = Array.from({ length: Math.round(180 * K()) }, () => ({ x: rng(), y: rng(), s: 0.6 + rng() * 2.4, v: 0.4 + rng(), ph: rng() * TAU }));
      const ridges = [0, 1, 2].map(() => Array.from({ length: 8 }, () => [rng(), rng()])); const mx = 0.15 + rng() * 0.7;
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(c[0], 0.22)], [1, mix(lerp(c[0], c[2], 0.4), 0.5)]]); ctx.fillRect(0, 0, W, H);
        L(); glow(mx * W, H * 0.22, R * 0.3, c[3], 0.35); SRC();
        ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(mx * W, H * 0.22, R * 0.05, 0, TAU); ctx.fill();
        ridges.forEach((rd, li) => {
          const base = H * (0.62 + li * 0.12); ctx.beginPath(); ctx.moveTo(0, H);
          rd.forEach(([x, h], i) => { const px = (i / (rd.length - 1)) * W; ctx.lineTo(px, base - (0.08 + h * 0.18) * H * (1 - li * 0.25) + (x - 0.5) * 20); });
          ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = mix(lerp(c[2], [230, 240, 255], 0.55 - li * 0.15), 0.55 - li * 0.12); ctx.fill();
        });
        for (const p of flakes) { p.y += 0.0008 * p.v * (0.6 + e) * sp; p.x += Math.sin(tt * 0.8 + p.ph) * 0.0005 * sp; if (p.y > 1.03) { p.y = -0.03; p.x = rnd(); } ctx.fillStyle = `rgba(255,255,255,${0.4 + p.s * 0.15})`; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.s * (1 + b * 0.25), 0, TAU); ctx.fill(); }
      };
    },
    // Wüste bei Nacht: Dünen, großer Mond, Sternschnuppen (Titel mit Desert/Sand, arabische Musik)
    desert(rng, e) {
      const dunes = [0, 1, 2, 3].map((li) => ({ base: 0.62 + li * 0.1, f: 0.8 + rng() * 1.6, ph: rng() * TAU, a: 0.04 + rng() * 0.05, v: 0.004 * (li + 1) }));
      const stars = Array.from({ length: 160 }, () => [rng(), rng() * 0.6, rng()]); const mx = 0.2 + rng() * 0.6; let shoot = null;
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H * 0.7, [[0, mix(c[0], 0.25)], [1, mix(lerp(c[0], c[1], 0.45), 0.6)]]); ctx.fillRect(0, 0, W, H);
        for (const s of stars) { ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.55 * Math.abs(Math.sin(tt * 0.5 + s[2] * 11)) * s[2]})`; ctx.fillRect(s[0] * W, s[1] * H, 1.3, 1.3); }
        L(); glow(mx * W, H * 0.3, R * 0.45, c[3], 0.25 + b * 0.08); SRC();
        ctx.fillStyle = rgba(lerp(c[3], [255, 245, 225], 0.7), 1); ctx.beginPath(); ctx.arc(mx * W, H * 0.3, R * 0.11 * (1 + b * 0.02), 0, TAU); ctx.fill();
        dunes.forEach((d, li) => {
          ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W + 8; x += 8) { const u = x / W; ctx.lineTo(x, H * (d.base + Math.sin(u * d.f * TAU + d.ph + tt * d.v) * d.a + Math.sin(u * 9 + d.ph) * 0.008)); }
          ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = vgrad(H * (d.base - d.a), H, [[0, mix(lerp(c[1], c[3], 0.35), 0.8 - li * 0.15)], [1, mix(lerp(c[0], c[1], 0.3), 0.35)]]); ctx.fill();
          ctx.strokeStyle = rgba(lerp(c[3], [255, 240, 220], 0.5), 0.35 - li * 0.06); ctx.lineWidth = 1.5; ctx.stroke();
        });
        if (!shoot && rnd() < 0.003 * sp) shoot = { x: rnd() * W, y: rnd() * H * 0.3, p: 0 };
        if (shoot) { shoot.p += 0.03 * sp; const x = shoot.x + shoot.p * R * 0.5; const y = shoot.y + shoot.p * R * 0.25; ctx.strokeStyle = rgba(c[3], 1 - shoot.p); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - R * 0.1, y - R * 0.05); ctx.stroke(); if (shoot.p >= 1) shoot = null; }
      };
    },
    // Kirschblüten: Zweige am Rand, fallende Blütenblätter, weiche Sonne (J-/K-Pop, „Bloom“, „Spring“)
    blossom(rng, e) {
      const petals = Array.from({ length: Math.round(70 * K()) }, () => ({ x: rng(), y: rng(), s: 3 + rng() * 6, r: rng() * TAU, vr: (rng() - 0.5) * 0.06, v: 0.4 + rng(), ph: rng() * TAU }));
      const side = rng() < 0.5 ? 0 : 1; const branches = [];
      const grow = (x, y, a, len, w, depth) => { const x2 = x + Math.cos(a) * len; const y2 = y + Math.sin(a) * len; branches.push([x, y, x2, y2, w, depth]); if (depth < 5) { grow(x2, y2, a + 0.3 + rng() * 0.4, len * 0.7, w * 0.65, depth + 1); if (rng() < 0.8) grow(x2, y2, a - 0.3 - rng() * 0.4, len * 0.65, w * 0.6, depth + 1); } };
      grow(0, 0.05, 0.25 + rng() * 0.3, 0.28, 0.03, 0); const flowers = branches.filter((q) => q[5] >= 3).map((q) => [q[2], q[3], 0.6 + rng() * 0.8]);
      return (tt, b, c) => {
        const pink = lerp(c[3], [255, 190, 215], 0.45);
        ctx.fillStyle = vgrad(0, H, [[0, mix(lerp(c[0], c[2], 0.3), 0.55)], [1, mix(lerp(c[0], pink, 0.25), 0.5)]]); ctx.fillRect(0, 0, W, H);
        L(); glow(W * (side ? 0.25 : 0.75), H * 0.35, R * 0.6, pink, 0.2 + b * 0.08); SRC();
        ctx.save(); if (side) { ctx.translate(W, 0); ctx.scale(-1, 1); }
        const sway = Math.sin(tt * 0.5) * 0.004; ctx.strokeStyle = mix(c[0], 0.3); ctx.lineCap = 'round';
        for (const [x1, y1, x2, y2, w] of branches) { ctx.lineWidth = Math.max(1, w * R); ctx.beginPath(); ctx.moveTo(x1 * R, (y1 + sway * x1 * 4) * H); ctx.lineTo(x2 * R, (y2 + sway * x2 * 4) * H); ctx.stroke(); }
        L(); for (const [x, y, s] of flowers) { glow(x * R, (y + sway * x * 4) * H, R * 0.06 * s * (1 + b * 0.15), pink, 0.45); glow(x * R, (y + sway * x * 4) * H, R * 0.018 * s, [255, 255, 255], 0.5); }
        SRC(); ctx.restore();
        for (const p of petals) {
          p.y += 0.0007 * p.v * (0.6 + e) * sp; p.x += (Math.sin(tt * 0.7 + p.ph) * 0.0006 + 0.0003) * sp; p.r += p.vr * sp; if (p.y > 1.03) { p.y = -0.03; p.x = rnd(); } if (p.x > 1.03) p.x = -0.03;
          ctx.save(); ctx.translate(p.x * W, p.y * H); ctx.rotate(p.r); ctx.scale(1, Math.abs(Math.sin(tt * 1.3 + p.ph)) * 0.6 + 0.4);
          ctx.fillStyle = rgba(pink, 0.75); ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, TAU); ctx.fill(); ctx.restore();
        }
      };
    },
    // Gewitter: schwere Wolken, schräger Regen und Blitze auf dem Beat (Metal, Hard Rock, „Storm“, „Thunder“)
    storm(rng, e) {
      const clouds = Array.from({ length: 12 }, () => ({ x: rng() * 1.2 - 0.1, y: rng() * 0.32, r: 0.15 + rng() * 0.2, v: 0.004 + rng() * 0.006 }));
      const rain = Array.from({ length: Math.round(160 * K()) }, () => ({ x: rng(), y: rng(), v: 0.7 + rng() * 0.6, l: 10 + rng() * 18 }));
      const slant = 0.15 + rng() * 0.25; const every = e > 0.7 ? 4 : 8; let lastB = -1; let bolt = null; let flash = 0;
      const mkBolt = () => { const pts = [[0.15 + rnd() * 0.7, 0.18]]; while (pts[pts.length - 1][1] < 0.8) { const [x, y] = pts[pts.length - 1]; pts.push([x + (rnd() - 0.5) * 0.08, y + 0.03 + rnd() * 0.05]); } return { pts, life: 1 }; };
      return (tt, b, c) => {
        ctx.fillStyle = vgrad(0, H, [[0, mix(c[0], 0.35)], [1, mix(c[0], 0.12)]]); ctx.fillRect(0, 0, W, H);
        if (beatN !== lastB) { lastB = beatN; if (beatN % every === 0 && st.playing && !RMQ.matches && rnd() < 0.7) { bolt = mkBolt(); flash = 1; } }
        if (flash > 0.02) { ctx.fillStyle = rgba(lerp(c[3], [255, 255, 255], 0.7), 0.22 * flash); ctx.fillRect(0, 0, W, H); flash *= 0.8 ** sp; }
        for (const q of clouds) {
          const x = ((q.x + tt * q.v) % 1.4 - 0.2) * W; const y = q.y * H; const r = q.r * R * 1.3;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r); const lit = lerp(lerp(c[0], c[2], 0.25), [255, 255, 255], flash * 0.3);
          g.addColorStop(0, mix(lit, 0.55)); g.addColorStop(1, rgba(lit, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        if (bolt) {
          L(); ctx.lineJoin = 'round';
          for (const [lw, o] of [[10, 0.15], [3, 0.9]]) { ctx.strokeStyle = rgba(lerp(c[3], [255, 255, 255], 0.6), o * bolt.life); ctx.lineWidth = lw; ctx.beginPath(); bolt.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H))); ctx.stroke(); }
          SRC(); bolt.life -= 0.06 * sp; if (bolt.life <= 0) bolt = null;
        }
        ctx.strokeStyle = rgba(lerp(c[3], [255, 255, 255], 0.5), 0.28); ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (const d of rain) { d.y += 0.012 * d.v * sp; d.x += 0.012 * d.v * slant * sp * (H / W); if (d.y > 1.05) { d.y = -0.05; d.x = rnd() * 1.2 - 0.2; } const x = d.x * W; const y = d.y * H; ctx.moveTo(x, y); ctx.lineTo(x - d.l * slant, y - d.l); }
        ctx.stroke();
        ctx.fillStyle = mix(c[0], 0.08); ctx.fillRect(0, H * 0.93, W, H * 0.07);
      };
    },
  };

  // Aktuelles Design: id, für diesen Song gewählt (auto) oder von Hand für diesen Song umgestellt
  const S = { id: 'liquid', auto: 'liquid', world: 'space', seed: 1, draw: null, last: '' };
  function buildDesign(id) {
    S.id = id; const rng = mulberry(S.seed + DESIGNS.indexOf(id) * 7919);
    if (!G.art) G.art = paletteArt(st.tgt, mulberry(S.seed));
    S.draw = DF[id](rng, st.eT, S.world);
    if (root) { $('scene').textContent = designName(id); markGrid(); }
  }
  function drawDesign(tt, b, c) {
    if (!S.draw) buildDesign(S.id);
    ctx.save(); S.draw(tt, b, c); ctx.restore();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    glow(W / 2, H / 2, R * 0.6, [0, 0, 0], 0.22); // ruhige Mitte für Titel und Interpret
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
  // Design für den aktuellen Song umstellen (gilt nur bis zum nächsten Song)
  function choose(id) {
    if (id === S.id || !DF[id]) return;
    snapshot(); buildDesign(id);
  }
  function step(d) { const i = DESIGNS.indexOf(S.id); choose(DESIGNS[(i + d + DESIGNS.length) % DESIGNS.length]); }
  function renderGrid() {
    const g = $('grid'); g.textContent = '';
    for (const id of DESIGNS) {
      const bt = document.createElement('button'); bt.type = 'button'; bt.dataset.scene = id; bt.textContent = designName(id);
      const sm = document.createElement('small'); sm.textContent = id === S.auto ? `★ ${t('stage.autoPick')} · ${t(`stage.dd.${id}`)}` : t(`stage.dd.${id}`); bt.append(sm);
      bt.onclick = () => { choose(id); closePicker(); };
      g.append(bt);
    }
    markGrid();
  }
  function markGrid() { root?.querySelectorAll('.stage-grid button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.scene === S.id))); }
  function openPicker() { renderGrid(); $('picker').classList.add('open'); wake(); root.querySelector(`.stage-grid [data-scene="${S.id}"]`)?.focus(); }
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
    else if (k === 'a' || k === 'A') choose(S.auto);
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
    const beats = (clock * st.bpm) / 60; const ph = beats % 1; const bi = Math.floor(beats); lastBeat = bi; beatN = bi;
    // Farben gleiten in ca. 0,5 s zum Ziel
    const kc = 1 - 0.915 ** (dt * 60);
    for (let i = 0; i < 4; i++) st.cur[i] = lerp(st.cur[i], st.tgt[i], kc);
    st.e += (st.eT - st.e) * (1 - 0.94 ** (dt * 60));
    kick *= 0.9 ** (dt * 60);
    const b = Math.max(RM ? 0 : Math.exp(-ph * 5) * (0.3 + st.e * 0.7) * (st.playing ? 1 : 0.2), Math.min(1, kick));
    drawFx(now);
    if (vid.frame) { if (now - uiT > 250) { uiT = now; updateUI(now); } return; }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    drawDesign(clock, b, st.cur);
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
  const hsl = (hh, s2, l) => { hh = ((hh % 360) + 360) % 360; s2 /= 100; l /= 100; const f = (n) => { const k2 = (n + hh / 30) % 12; const a = s2 * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k2 - 3, 9 - k2, 1)))); }; return [f(0), f(8), f(4)]; };
  // Profil eines Songs: Farben (Hash, später Cover), Puls und Energie
  function profile(tr) {
    const h = hash(`${tr.name} ${tr.artists}`.toLowerCase());
    const hue = h % 360; const sh = [0, (h >>> 9) % 2 ? 150 : 35, (h >>> 11) % 2 ? 200 : -40, (h >>> 13) % 2 ? 60 : -150]; const sat = 60 + ((h >>> 4) % 30);
    const styles = (tr.styles || []).join(' ');
    const sty = STYLE.find((r) => r[0].test(styles));
    const gen = GENRE[tr.genre];
    let bpm; let energy;
    if (sty) [, , bpm, energy] = sty;
    else if (gen) [, bpm, energy] = gen;
    else { bpm = 84 + (h % 60); energy = 0.4 + (h % 50) / 100; }
    return { colors: [hsl(hue + sh[0], 50, 9), hsl(hue + sh[1], sat + 10, 58), hsl(hue + sh[2], sat, 55), hsl(hue + sh[3], 85, 70)], bpm, energy };
  }

  // Welches Design zu welchem Song: Grundgewichte je Hauptgenre (fehlende = 1.5), danach Stil, Energie und Titel
  const DW = {
    'Pop': { liquid: 2, lights: 2, terrain: 0.5, particles: 3, worlds: 1.5, vinyl: 1, kaleido: 2, ink: 1, aurora: 0.5, lava: 1.5, vhs: 1, eqring: 2, underwater: 1 },
    'Hip-Hop & Rap': { liquid: 1, lights: 2.5, terrain: 1, particles: 2, worlds: 2.5, vinyl: 2, kaleido: 1, ink: 0.5, aurora: 0.3, lava: 1, vhs: 3, eqring: 2.5, underwater: 0.5 },
    'Rock': { liquid: 1, lights: 3, terrain: 1.5, particles: 2, worlds: 1, vinyl: 2.5, kaleido: 1, ink: 0.5, aurora: 0.5, lava: 1, vhs: 2, eqring: 1.5, underwater: 0.3 },
    'Electronic & Dance': { liquid: 1, lights: 3, terrain: 3, particles: 1, worlds: 1.5, vinyl: 0.5, kaleido: 3, ink: 1, aurora: 1, lava: 0.5, vhs: 1.5, eqring: 3, underwater: 1 },
    'R&B & Soul': { liquid: 3, lights: 2, terrain: 0.3, particles: 1.5, worlds: 2, vinyl: 3, kaleido: 1, ink: 2, aurora: 1, lava: 2.5, vhs: 1, eqring: 1, underwater: 1.5 },
    'Indie & Alternative': { liquid: 2, lights: 1, terrain: 1, particles: 2.5, worlds: 2, vinyl: 2, kaleido: 1.5, ink: 2.5, aurora: 1.5, lava: 1.5, vhs: 2, eqring: 1, underwater: 2 },
    'Jazz': { liquid: 2, lights: 3, terrain: 0.2, particles: 1, worlds: 2, vinyl: 3.5, kaleido: 0.5, ink: 2.5, aurora: 0.5, lava: 1.5, vhs: 0.5, eqring: 0.5, underwater: 1 },
    'Klassik': { liquid: 3, lights: 1, terrain: 1.5, particles: 1, worlds: 2, vinyl: 2, kaleido: 1.5, ink: 3, aurora: 3, lava: 0.3, vhs: 0.1, eqring: 0.3, underwater: 1.5 },
    'Country & Folk': { liquid: 1, lights: 1, terrain: 0.5, particles: 1.5, worlds: 3.5, vinyl: 2.5, kaleido: 0.3, ink: 1, aurora: 2, lava: 0.5, vhs: 0.5, eqring: 0.5, underwater: 0.5 },
    'Metal': { liquid: 0.5, lights: 3, terrain: 2.5, particles: 2, worlds: 2, vinyl: 1, kaleido: 1, ink: 0.3, aurora: 0.3, lava: 0.3, vhs: 2.5, eqring: 2.5, underwater: 0.2 },
    'Latin': { liquid: 1.5, lights: 2, terrain: 0.5, particles: 2, worlds: 3, vinyl: 1, kaleido: 2, ink: 1, aurora: 0.3, lava: 2, vhs: 1, eqring: 2, underwater: 1.5 },
    'Reggae & Dancehall': { liquid: 2, lights: 1, terrain: 0.5, particles: 1, worlds: 3.5, vinyl: 2, kaleido: 1.5, ink: 1, aurora: 0.3, lava: 2.5, vhs: 1, eqring: 1, underwater: 2.5 },
    'Blues': { liquid: 2, lights: 2.5, terrain: 0.2, particles: 1, worlds: 2.5, vinyl: 3.5, kaleido: 0.3, ink: 2, aurora: 0.5, lava: 1.5, vhs: 1, eqring: 0.5, underwater: 0.5 },
    'Schlager & Volksmusik': { liquid: 1, lights: 2.5, terrain: 0.5, particles: 2.5, worlds: 2, vinyl: 2, kaleido: 1.5, ink: 0.5, aurora: 1, lava: 1.5, vhs: 0.5, eqring: 1.5, underwater: 0.5 },
    'Soundtrack': { liquid: 2.5, lights: 1, terrain: 2, particles: 1, worlds: 3, vinyl: 0.5, kaleido: 1, ink: 2.5, aurora: 3, lava: 0.3, vhs: 0.3, eqring: 0.5, underwater: 2.5 },
  };
  // Stile und Titelwörter, die bestimmte Designs nach vorn schieben
  const DSTYLE = [
    [/techno|house|trance|drum (and|&) bass|dnb|dubstep|edm|rave|hardstyle|bass music/i, { lights: 2, terrain: 2, eqring: 2, kaleido: 2 }],
    [/ambient|chill|new age|downtempo|lounge/i, { liquid: 2, worlds: 2, ink: 2, aurora: 2, underwater: 2, lights: -1 }],
    [/lo-?fi/i, { vhs: 2, vinyl: 1.5, worlds: 1 }], [/synthwave|80s|new wave|retrowave|outrun/i, { worlds: 3, terrain: 2, vhs: 2 }],
    [/psychedel|stoner|acid/i, { kaleido: 4, lava: 3 }], [/funk|disco|70s|motown|soul/i, { lava: 2.5, vinyl: 2 }], [/vaporwave|grunge|90s/i, { vhs: 3 }],
    [/jazz|blues|swing|bebop/i, { vinyl: 2 }], [/shoegaze|dream ?pop|ethereal/i, { underwater: 2.5, ink: 2 }],
  ];
  const DESIGN_KW = [
    [/vinyl|record|platte|groove|spin/i, 'vinyl'], [/kaleido|mirror|spiegel|prism|trip|illusion/i, 'kaleido'], [/ink|tinte|paint|colou?r|farbe/i, 'ink'],
    [/aurora|northern|polar|nordlicht|arctic/i, 'aurora'], [/lava|melt|psyche|groovy/i, 'lava'], [/tape|vhs|video|\btv\b|static|glitch|rewind/i, 'vhs'],
    [/bass|beat|drop|loud|pump|speaker|boom/i, 'eqring'], [/underwater|deep|dive|tauch|aqua|jelly|abyss|tiefsee/i, 'underwater'],
  ];
  // Energie: positive Werte = mag energiegeladene Songs, negative = ruhige
  const DENERGY = { liquid: -2, lights: 2, terrain: 1.5, particles: 0, worlds: -1, vinyl: -0.5, kaleido: 1, ink: -2, aurora: -2, lava: -1, vhs: 1.5, eqring: 2.5, underwater: -2 };
  // Welt für „Genre-Welten“: zuerst Schlüsselwörter im Titel, dann der Stil, dann das Hauptgenre
  const WORLD_KW = [
    [/christmas|weihnacht|xmas|snow|schnee|winter|holiday|neige|nieve|jul\b/i, 'winter'], [/storm|thunder|gewitter|donner|lightning|blitz|hurricane|tempest|sturm/i, 'storm'],
    [/desert|wüste|sand|dune|mirage|sahara|heat\b|hitze/i, 'desert'], [/bloom|blossom|flower|blume|blüte|spring|frühling|cherry|sakura|garden|petal/i, 'blossom'],
    [/rain|regen|cry|tears|alone|lonely|sad|pluie|lluvia|pioggia/i, 'window'],
    [/ocean|sea\b|meer|beach|strand|summer|sommer|island|surf|tropic|playa|sun\b|sonne/i, 'ocean'], [/star|stern|space|galax|universe|cosmic|moon|mond|planet|orbit/i, 'space'],
    [/night|nacht|city|stadt|street|midnight|downtown|nuit|noche|notte/i, 'city'], [/fire|feuer|forest|wald|home|country|river|camp/i, 'campfire'],
    [/80s|retro|neon|drive|synth|turbo|highway|cyber/i, 'synth'],
  ];
  const WORLD_STYLE = [
    [/christmas|holiday/i, 'winter'], [/k-pop|j-pop|city pop|anime|kawaii/i, 'blossom'], [/arabic|middle eastern|desert|tuareg|raï/i, 'desert'], [/metal|hard rock|grunge|industrial|hardcore/i, 'storm'],
    [/lo-?fi|blues|sad|chill/i, 'window'], [/synthwave|synth|new wave|80s|italo|retrowave|outrun|electro/i, 'synth'],
    [/folk|country|americana|acoustic|singer-songwriter|bluegrass/i, 'campfire'], [/reggae|dancehall|reggaeton|tropical|bossa|samba|salsa|afrobeat|latin/i, 'ocean'],
    [/ambient|soundtrack|score|classical|post-rock|new age|space/i, 'space'], [/hip ?hop|rap|trap|drill|r&b|soul|grime/i, 'city'],
  ];
  const WORLD_GENRE = { 'Hip-Hop & Rap': 'city', 'R&B & Soul': 'city', 'Jazz': 'city', 'Country & Folk': 'campfire', 'Rock': 'campfire', 'Metal': 'storm',
    'Reggae & Dancehall': 'ocean', 'Latin': 'ocean', 'Pop': 'ocean', 'Schlager & Volksmusik': 'ocean', 'Klassik': 'space', 'Soundtrack': 'space',
    'Blues': 'window', 'Indie & Alternative': 'window', 'Electronic & Dance': 'synth' };
  const WORLD_IDS = ['window', 'synth', 'city', 'campfire', 'ocean', 'space', 'winter', 'desert', 'blossom', 'storm'];
  function pickDesign(tr, pr) {
    const seed = hash(`${tr.id}|${tr.name}|${tr.artists}`); const rng = mulberry(seed);
    const styles = (tr.styles || []).join(' '); const base = DW[tr.genre] || {};
    const w = Object.fromEntries(DESIGNS.map((id) => [id, base[id] ?? 1.5])); const add = (id, v) => { w[id] = Math.max(0.05, w[id] + v); };
    for (const [re, m] of DSTYLE) if (re.test(styles)) for (const [id, v] of Object.entries(m)) add(id, v);
    const dk = DESIGN_KW.find((r) => r[0].test(tr.name || '')); if (dk) add(dk[1], 3);
    const kw = WORLD_KW.find((r) => r[0].test(tr.name || ''));
    if (kw) add('worlds', kw[1] === 'winter' ? 5 : 1.5);
    const e = pr.energy; for (const id of DESIGNS) add(id, (e - 0.5) * DENERGY[id]);
    if (!tr.image) { w.particles *= 0.2; w.kaleido *= 0.3; } // ohne Cover keine Cover-Partikel und kaum Kaleidoskop
    if (S.last) w[S.last] *= 0.35; // Abwechslung: dasselbe Design wie beim Song davor kommt seltener
    let x = rng() * DESIGNS.reduce((s2, id) => s2 + w[id], 0); let id = DESIGNS[DESIGNS.length - 1];
    for (const d of DESIGNS) { x -= w[d]; if (x <= 0) { id = d; break; } }
    if (kw?.[1] === 'winter' || /christmas|holiday/i.test(styles)) id = 'worlds'; // Weihnachtslieder: immer die Winterwelt
    const world = kw?.[1] || WORLD_STYLE.find((r) => r[0].test(styles))?.[1] || WORLD_GENRE[tr.genre] || WORLD_IDS[seed % WORLD_IDS.length];
    return { id, world, seed };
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
          const px2 = pixelGrid(img);
          const sharp = document.createElement('canvas'); sharp.width = sharp.height = 160; sharp.getContext('2d').drawImage(img, 0, 0, 160, 160);
          if (!top.length || sumS / n < 12) { resolve({ art, px: px2, sharp, colors: null }); return; }
          const pick = (bn) => [bn.h / bn.w, bn.s / bn.w, bn.l / bn.w];
          const [h1, s1] = pick(top[0]); const second = top[1] && top[1].w > top[0].w * 0.15 ? pick(top[1]) : [h1 + 40, s1, 55];
          resolve({ art, px: px2, sharp, colors: [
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
      if (!first) snapshot();
      setColors(pr.colors); st.bpm = pr.bpm; st.eT = pr.energy; st.e = pr.energy;
      const pick = pickDesign(tr, pr); S.seed = pick.seed; S.world = pick.world; S.auto = pick.id; S.last = pick.id;
      G.art = null; G.px = null; G.sharp = null; buildDesign(pick.id);
      updateUI(now);
      const cover = coverP || loadCover(tr.image);
      if (mode !== 'back' && curEntry && curEntry.track.id !== tr.id && hist[hist.length - 1]?.track.id !== curEntry.track.id) { hist.push(curEntry); if (hist.length > 30) hist.shift(); }
      curEntry = { duration_ms: d.duration_ms, timesPlayed: d.timesPlayed, track: tr, cover };
      if (hist.length) prevGuess = null;
      cover.then((cv2) => {
        if (!cv2 || st.key !== tr.id) return;
        if (cv2.colors) setColors(cv2.colors);
        snapshot();
        G.art = cv2.art; G.px = cv2.px || null; G.sharp = cv2.sharp || null;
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

  try { localStorage.removeItem('stage-cache'); localStorage.removeItem('stage-mode'); } catch { /* egal */ }
  window.SoundWaveStage = { open, close, get isOpen() { return isOpen; } };
})();
