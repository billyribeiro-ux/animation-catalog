/**
 * Crossed polarizers over the whole page. The pointer's angle around the viewport centre is
 * the analyser's rotation: transmission follows Malus' law, cos² of the angle between the
 * filters, so the spread swings from fully lit to near-black extinction. What survives
 * between crossed filters is the stress pattern — the glass blank blooms rainbow fringes and
 * a rim glint exactly as the page goes dark.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THETA0 = 78;        // pointer direction (deg, screen coords) that lands on extinction
const DAMP = 7;           // how fast transmission eases toward the pointer's angle
const MAX_DARK = 0.86;    // analyser opacity at full extinction; the page stays readable as a ghost
const HOLD_RADIUS = 16;   // px around the centre where the last travel direction is kept
const FRINGE_GAMMA = 1.15; // curve of fringe brightness against darkness
// ---------------------------------------------------------------------------------------------

const analyser = document.querySelector('[data-analyser]');
const fringe = document.querySelector('[data-fringe]');
const glint = document.querySelector('[data-glint]');
const core = document.querySelector('[data-core]');
const needle = document.querySelector('[data-needle]');
const angleEl = document.querySelector('[data-angle]');
const transEl = document.querySelector('[data-trans]');

let dirX = -1;
let dirY = 0;
let hasPointer = false;
let trans = 1;

window.addEventListener('pointermove', (event) => {
  const dx = event.clientX - window.innerWidth / 2;
  const dy = event.clientY - window.innerHeight / 2;
  const dist = Math.hypot(dx, dy);
  if (dist > HOLD_RADIUS) {
    dirX = dx / dist;
    dirY = dy / dist;
    hasPointer = true;
  }
});
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) hasPointer = false;
});
window.addEventListener('blur', () => {
  hasPointer = false;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  let target = 1;
  let deg = 0;
  if (hasPointer) {
    deg = (Math.atan2(dirY, dirX) * 180 / Math.PI + 360) % 360;
    const c = Math.cos((deg - THETA0) * Math.PI / 180);
    target = c * c;
  }
  trans += (target - trans) * Math.min(1, dt * DAMP);
  const dark = 1 - trans;

  analyser.style.opacity = (dark * MAX_DARK).toFixed(3);
  const fringeV = Math.pow(dark, FRINGE_GAMMA);
  fringe.style.opacity = fringeV.toFixed(3);
  glint.style.opacity = Math.min(1, dark * 1.3).toFixed(3);
  core.style.opacity = (fringeV * 0.9).toFixed(3);
  needle.style.transform = `translate(-50%, -100%) rotate(${(hasPointer ? deg - THETA0 : 0).toFixed(1)}deg)`;
  angleEl.textContent = `${String(Math.round(hasPointer ? deg : 0)).padStart(3, '0')}°`;
  transEl.textContent = `${String(Math.round(trans * 100)).padStart(3, '0')}%`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
