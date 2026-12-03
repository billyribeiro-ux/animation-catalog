/**
 * Spotlight sweep darkroom.
 *
 * A warm safelight cone sweeps across a dark underexposed print plate, uncovering rich amber
 * detail inside a feathered radial mask. The sweep runs deterministically from wall time so
 * every frame advances smoothly, and smoothly yields to pointer tracking when hovered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_PERIOD = 4.2; // seconds for one full left-right-left sweep cycle
const CONE_RADIUS_X = 27; // horizontal cone radius (% of plate width)
const CONE_RADIUS_Y = 44; // vertical cone radius (% of plate height)
const WARMUP = 0.0; // starting phase offset in seconds
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const coordsEl = document.querySelector('[data-coords]');
const timerEl = document.querySelector('[data-timer]');

plate.style.setProperty('--rx', `${CONE_RADIUS_X}%`);
plate.style.setProperty('--ry', `${CONE_RADIUS_Y}%`);

let pointerActive = false;
const target = { x: 20, y: 46 };
const current = { x: 20, y: 46 };
const startTime = performance.now();

plate.addEventListener('pointerenter', () => {
  pointerActive = true;
});

plate.addEventListener('pointerleave', () => {
  pointerActive = false;
});

plate.addEventListener('pointermove', (event) => {
  const rect = plate.getBoundingClientRect();
  target.x = Math.max(8, Math.min(92, ((event.clientX - rect.left) / rect.width) * 100));
  target.y = Math.max(12, Math.min(88, ((event.clientY - rect.top) / rect.height) * 100));
});

function update() {
  const elapsed = (performance.now() - startTime) / 1000;
  const t = elapsed + WARMUP;

  if (!pointerActive) {
    // Cosine sweep from left (18%) across center to right (82%) with a gentle vertical arc.
    const phase = (t / SWEEP_PERIOD) * Math.PI * 2;
    target.x = 50 - 33 * Math.cos(phase);
    target.y = 50 + 16 * Math.sin(phase * 1.5);
    current.x = target.x;
    current.y = target.y;
  } else {
    current.x += (target.x - current.x) * 0.14;
    current.y += (target.y - current.y) * 0.14;
  }

  plate.style.setProperty('--lx', `${current.x.toFixed(2)}%`);
  plate.style.setProperty('--ly', `${current.y.toFixed(2)}%`);
  coordsEl.textContent = `X ${String(Math.round(current.x)).padStart(2, '0')}% · Y ${String(Math.round(current.y)).padStart(2, '0')}%`;
  timerEl.textContent = `${elapsed.toFixed(1).padStart(4, '0')}s`;
}

update();
gsap.ticker.add(update);
