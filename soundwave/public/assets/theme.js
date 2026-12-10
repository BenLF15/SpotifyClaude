/* SoundWave – Darstellung & Zoom-Sperre.
   Wird synchron im <head> geladen, damit die richtige Farbwelt schon vor dem ersten Zeichnen steht. */
(() => {
  'use strict';
  const root = document.documentElement;
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* egal */ } };

  // ---------------------------------------------------------------- Jahreszeiten (meteorologisch, Nordhalbkugel)
  // Frühling ab 1.3., Sommer ab 1.6., Herbst ab 1.9., Winter ab 1.12. – passt besser zum gefühlten Wetter
  const SEASONS = {
    spring: { name: 'Frühling', icon: '🌸', start: [3, 1], next: 'summer' },
    summer: { name: 'Sommer', icon: '☀️', start: [6, 1], next: 'autumn' },
    autumn: { name: 'Herbst', icon: '🍂', start: [9, 1], next: 'winter' },
    winter: { name: 'Winter', icon: '❄️', start: [12, 1], next: 'spring' },
  };
  function seasonOf(date) {
    const m = date.getMonth() + 1;
    if (m === 12 || m < 3) return 'winter';
    if (m < 6) return 'spring';
    if (m < 9) return 'summer';
    return 'autumn';
  }
  function seasonEnd(key, date) {
    const [m, d] = SEASONS[SEASONS[key].next].start;
    let year = date.getFullYear();
    if (key === 'winter' && date.getMonth() >= 11) year += 1;
    return new Date(year, m - 1, d - 1);
  }
  // Admins können zum Testen ein Datum vorgeben (nur in diesem Browser)
  function effectiveDate() {
    const o = get('seasonDate');
    const d = o ? new Date(`${o}T12:00:00`) : new Date();
    return Number.isNaN(d.getTime()) ? new Date() : d;
  }

  // ---------------------------------------------------------------- Modus → Farbwelt
  const media = window.matchMedia('(prefers-color-scheme: light)');
  function resolve(mode) {
    if (mode === 'light' || mode === 'dark') return mode;
    if (mode === 'season') return seasonOf(effectiveDate());
    return media.matches ? 'light' : 'dark'; // system
  }
  const THEME_COLOR = { dark: '#140f24', light: '#f5f2fb', spring: '#f7f1f4', summer: '#fff8e8', autumn: '#140d08', winter: '#0b1018' };

  // Liquid-Glass-Hintergrund: vier Farbflecken, die mit dem Monat wechseln (immer passend zur Jahreszeit)
  const GLASS_BLOBS = [
    ['90,160,255', '170,160,255', '60,200,220', '200,220,255'], // Januar: Eis und Frost
    ['80,140,255', '150,120,255', '110,220,255', '255,120,170'], // Februar: Winterblau, ein Hauch Rosa
    ['110,220,140', '170,120,255', '255,220,90', '120,190,255'], // März: erstes Grün, Krokusse
    ['255,140,190', '120,220,120', '190,150,255', '130,200,255'], // April: Kirschblüte
    ['90,210,110', '200,140,255', '255,215,80', '255,130,170'], // Mai: Flieder und Löwenzahn
    ['255,200,60', '70,170,255', '255,120,100', '50,210,200'], // Juni: Sonne und Himmel
    ['255,150,50', '40,200,220', '255,220,80', '255,100,130'], // Juli: Hitze und Meer
    ['255,180,60', '40,140,255', '240,90,150', '170,130,255'], // August: Sonnenuntergang
    ['255,170,50', '150,180,60', '230,90,60', '170,90,160'], // September: Spätsommer
    ['255,130,30', '220,60,60', '240,190,60', '150,80,140'], // Oktober: Kürbis und Laub
    ['180,60,90', '90,110,180', '200,140,60', '140,120,170'], // November: Nebel und Beeren
    ['220,40,60', '40,160,90', '245,190,80', '90,150,255'], // Dezember: Weihnachten
  ];
  function applyBlobs() {
    const d = effectiveDate();
    GLASS_BLOBS[d.getMonth()].forEach((c, i) => root.style.setProperty(`--gb${i + 1}`, c));
    root.dataset.season = seasonOf(d);
  }

  function apply(mode) {
    const m = mode || get('theme') || 'dark';
    const theme = resolve(m);
    applyBlobs();
    root.dataset.mode = m;
    root.dataset.theme = theme;
    root.style.colorScheme = ['light', 'spring', 'summer'].includes(theme) ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
    window.dispatchEvent(new CustomEvent('soundwave:theme', { detail: { mode: m, theme } }));
    return theme;
  }
  // Liquid Glass: durchscheinende Glas-Oberflächen, unabhängig von der Farbwelt
  function applyGlass(on) {
    const v = on === undefined ? get('glass') === '1' : Boolean(on);
    if (v) root.dataset.glass = '1'; else delete root.dataset.glass;
    return v;
  }
  function setGlass(on) { set('glass', on ? '1' : null); return applyGlass(on); }
  function setMode(mode) {
    set('theme', mode);
    return apply(mode);
  }
  media.addEventListener?.('change', () => { if ((get('theme') || 'dark') === 'system') apply('system'); });

  window.SoundWaveTheme = {
    SEASONS, seasonOf, seasonEnd, effectiveDate, apply, setMode, resolve, setGlass,
    glass: () => get('glass') === '1',
    mode: () => get('theme') || 'dark',
    setSeasonDate(iso) { set('seasonDate', iso || null); return apply(); },
    seasonDate: () => get('seasonDate'),
  };
  apply();
  applyGlass();
  document.addEventListener('DOMContentLoaded', () => apply());

  // ---------------------------------------------------------------- Zoom sperren (Web-App-Gefühl)
  // iOS ignoriert user-scalable=no – daher Pinch- und Doppeltipp-Gesten zusätzlich abfangen.
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  // Doppeltipp-Zoom verhindert CSS (touch-action: manipulation), ohne schnelle Taps zu schlucken.
  // Desktop: Strg/Cmd + Mausrad bzw. +/- abfangen
  window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault();
  });
})();
