/**
 * Index odometer. Each digit of the large index is a clipped column holding a 0–9 strip;
 * pointing at a plate rolls the strips to that plate's number, travelling through the
 * intermediate digits like a mechanical counter. The grid itself resolves the pointer to
 * the nearest tile, so the roll also fires when the pointer crosses the gaps.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_BASE = 0.7; // seconds for a single-step roll
const ROLL_PER_STEP = 0.14; // extra seconds per digit of travel
const EASE = 'power4.out'; // arrival curve; a strong out curve reads as a mechanical settle
const NAMES = ['Drift Study', 'Salt Basins', 'Meridian', 'Paper Fields', 'North Dunes', 'River Stones', 'Fault Lines', 'Last Light'];
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const tiles = [...grid.querySelectorAll('.tile')];
const strips = [...document.querySelectorAll('[data-col] .dstrip')];
const nameEl = document.querySelector('[data-name]');

// Build each digit column: ten stacked digits, one em tall, inside a one-em clip window.
strips.forEach((strip) => {
  for (let digit = 0; digit <= 9; digit++) {
    const cell = document.createElement('span');
    cell.textContent = String(digit);
    strip.appendChild(cell);
  }
});

let current = 1;
gsap.set(strips[0], { yPercent: 0 }); // tens digit rests on 0
gsap.set(strips[1], { yPercent: -10 }); // ones digit rests on 1 (yPercent is per own height: 10 digits = 10% each)

function rollTo(index) {
  const from = String(current).padStart(2, '0');
  const to = String(index).padStart(2, '0');
  current = index;
  to.split('').forEach((char, column) => {
    const travel = Math.abs(Number(char) - Number(from[column]));
    gsap.to(strips[column], {
      yPercent: -10 * Number(char),
      duration: ROLL_BASE + ROLL_PER_STEP * travel,
      ease: EASE,
      overwrite: true,
    });
  });
  nameEl.textContent = NAMES[index - 1];
  gsap.fromTo(nameEl, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', overwrite: true });
  tiles.forEach((tile) => tile.classList.toggle('is-active', Number(tile.dataset.index) === index));
}

// Nearest tile, so a pointer in a gap between cells still lands on a plate.
function resolveTile(x, y) {
  for (const tile of tiles) {
    const r = tile.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return tile;
  }
  let best = null;
  let bestDistance = Infinity;
  for (const tile of tiles) {
    const r = tile.getBoundingClientRect();
    const dx = x - (r.left + r.right) / 2;
    const dy = y - (r.top + r.bottom) / 2;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = tile;
    }
  }
  return best;
}

grid.addEventListener('pointermove', (event) => {
  const tile = resolveTile(event.clientX, event.clientY);
  if (!tile) return;
  const index = Number(tile.dataset.index);
  if (index !== current) rollTo(index);
});
