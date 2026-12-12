/* SoundWave – fühlbare Rückmeldung (nur Android/Chrome; iOS ignoriert vibrate).
   Regel: kurzer Tick (8 ms), wenn eine Rubrik-Taste unten oder eine Haupttaste einrastet.
   Nicht bei jeder Taste – Rückmeldung soll mit Wiederholung nicht nerven. „Bewegung reduzieren“ schaltet sie ab. */
(() => {
  'use strict';
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tick = () => { if (!quiet.matches) navigator.vibrate?.(8); };
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const el = e.target.closest?.('.bottom-nav button:not(.on), .btn-primary:not(:disabled):not(.is-busy)');
    if (el) tick();
  }, { passive: true });
})();
