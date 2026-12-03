/**
 * Pixel dissolve grid fade: a fine 12x8 grid of tonal pixel cells quantizes the outgoing scene
 * briefly, swaps the view underneath, and dissolves out in staggered organic waves to uncover
 * the crisp incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12; // horizontal pixel cell count
const ROWS = 8; // vertical pixel cell count
const COVER_DURATION = 0.24; // quick pixelation sweep covering the outgoing view
const DISSOLVE_DURATION = 0.62; // seconds each pixel cell takes to fade out
const WAVE_SPREAD = 1.05; // seconds from first dissolving wave to last trailing wave
const WAVE_JITTER = 0.22; // subtle organic ripple amplitude inside each diagonal wave
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const grid = document.querySelector('[data-grid]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Dissolve · Vector 01', 'Dissolve · Raster 96'];
const DARK_PALETTE = ['#0b0d12', '#10141c', '#161b26', '#1e2533', '#23353a', '#c95324'];
const LIGHT_PALETTE = ['#f3f1ec', '#e9e5dc', '#dfd9cd', '#d1cabd', '#e8c4b8', '#e0472b'];

let current = 0;
let busy = false;

grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
grid.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const cells = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    grid.appendChild(cell);
    // Deterministic diagonal wave position plus subtle harmonic ripple
    const normDiag = (col / (COLS - 1) + row / (ROWS - 1)) * 0.5;
    const ripple = (Math.sin(col * 1.9 + row * 2.7) * 0.5 + 0.5) * WAVE_JITTER;
    cells.push({ el: cell, col, row, normDiag, ripple });
  }
}

function paintCells(fromDark) {
  const swatches = fromDark ? DARK_PALETTE : LIGHT_PALETTE;
  cells.forEach(({ el, col, row }) => {
    const onArtSide = col >= 6 && row >= 1 && row <= 6;
    const hash = Math.abs(Math.sin(col * 12.9898 + row * 78.233) * 43758.5453) % 1;
    let color = swatches[Math.floor(hash * 4)];
    if (onArtSide && hash > 0.58) {
      color = swatches[hash > 0.78 ? 5 : 4];
    }
    el.style.background = color;
  });
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = scenes[current];
  const incoming = scenes[next];
  paintCells(current === 0);

  gsap.set(grid, { visibility: 'visible' });
  gsap.set(
    cells.map((c) => c.el),
    { opacity: 0, scale: 0.88 }
  );

  const swapAt = COVER_DURATION + 0.16;
  const dissolveStart = swapAt + 0.04;

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(grid, { visibility: 'hidden' });
      current = next;
      label.textContent = LABELS[current];
      trigger.classList.toggle('is-vector', current === 1);
      busy = false;
    },
  });

  cells.forEach(({ el, normDiag, ripple }) => {
    const inAt = normDiag * 0.14;
    const outAt = dissolveStart + normDiag * WAVE_SPREAD + ripple;
    tl.to(el, { opacity: 1, scale: 1, duration: COVER_DURATION, ease: 'power2.out' }, inAt).to(
      el,
      { opacity: 0, scale: 0.78, duration: DISSOLVE_DURATION, ease: EASE },
      outAt
    );
  });

  tl.call(
    () => {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
    },
    [],
    swapAt
  );
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
