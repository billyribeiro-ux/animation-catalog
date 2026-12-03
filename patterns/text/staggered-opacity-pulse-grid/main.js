/**
 * Staggered opacity pulse grid.
 * A 5x3 architectural grid of studio keywords pulses individual cells through dual-harmonic
 * phase interference, creating a calm, non-repetitive algorithmic rhythm.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const KEYWORDS = [
  'FORM', 'LIGHT', 'PACE', 'GRID', 'SCALE',
  'TONE', 'TYPE', 'AXIS', 'DEPTH', 'CRAFT',
  'FRAME', 'VOID', 'FLOW', 'PULSE', 'QUIET',
];
const COLS = 5;
const WAVE_SPEED = 1.65; // radians per second driving the primary harmonic
const MIN_OPACITY = 0.16; // resting opacity for quiet cells
const PEAK_SHARPNESS = 2.4; // exponent sharpening which cells crest into full brightness
const SURFACE_LIFT = 0.11; // subtle background highlight alpha on illuminated cells
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const activeEl = document.querySelector('[data-active]');
const clockEl = document.querySelector('[data-clock]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const cells = KEYWORDS.map((word, index) => {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const el = document.createElement('article');
  el.className = 'cell';
  el.innerHTML = `
    <div class="cell-head">
      <span>${String(index + 1).padStart(2, '0')}</span>
      <span class="cell-dot" data-dot aria-hidden="true"></span>
    </div>
    <div class="cell-word" data-word>${word}</div>
    <div class="cell-bar" aria-hidden="true"><div class="cell-fill" data-fill></div></div>
  `;
  grid.appendChild(el);
  return {
    el,
    col,
    row,
    index,
    wordEl: el.querySelector('[data-word]'),
    dotEl: el.querySelector('[data-dot]'),
    fillEl: el.querySelector('[data-fill]'),
  };
});

function render(seconds) {
  let lit = 0;

  for (const cell of cells) {
    // Two incommensurate diagonal waves produce an organic, calm algorithmic pulse.
    const w1 = Math.sin(seconds * WAVE_SPEED - cell.col * 0.92 - cell.row * 1.18);
    const w2 = Math.cos(seconds * (WAVE_SPEED * 0.67) + cell.col * 1.31 - cell.row * 0.84);
    const norm = Math.max(0, Math.min(1, 0.5 + 0.34 * w1 + 0.24 * w2));
    const energy = Math.pow(norm, PEAK_SHARPNESS);

    if (energy > 0.45) lit++;

    const wordOpacity = MIN_OPACITY + (1 - MIN_OPACITY) * energy;
    const scale = 0.98 + 0.045 * energy;

    cell.el.style.background = `rgba(232, 197, 137, ${(energy * SURFACE_LIFT).toFixed(3)})`;
    cell.wordEl.style.opacity = wordOpacity.toFixed(3);
    gsap.set(cell.wordEl, { scale });
    cell.dotEl.style.opacity = (0.12 + 0.88 * energy).toFixed(3);
    cell.dotEl.style.boxShadow = energy > 0.45 ? `0 0 ${Math.round(12 * energy)}px rgba(232, 197, 137, 0.8)` : 'none';
    gsap.set(cell.fillEl, { scaleX: 0.08 + 0.92 * energy, opacity: 0.2 + 0.8 * energy });
  }

  activeEl.textContent = `${String(lit).padStart(2, '0')} / ${String(cells.length).padStart(2, '0')}`;
  clockEl.textContent = `${seconds.toFixed(1).padStart(4, '0')}S`;
}

render(0.5);

if (!reduced) {
  const start = performance.now();
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - start) / 1000;
    render(elapsed + 0.5);
  });
}
