/**
 * Magnetic arrow circle: a circular CTA button pulls toward the pointer on a damped spring while
 * its inner arrow translates further along the same displacement vector for parallax depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 112; // maximum px the circular button travels from its anchor
const REACH = 220; // px distance over which the soft hyperbolic pull saturates
const ARROW_LEAD = 0.28; // extra inner arrow travel relative to button offset (same direction)
const SPRING_STIFFNESS = 140; // spring stiffness pulling the disk toward the pointer
const SPRING_DAMPING = 15; // viscous damping so the button settles smoothly with slight overshoot
const ARROW_STIFFNESS = 180; // snappier inner arrow spring for crisp secondary motion
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const cta = document.querySelector('[data-cta]');
const arrowWrap = document.querySelector('[data-arrow]');
const tether = document.querySelector('[data-tether]');
const pointerDot = document.querySelector('[data-pointer-dot]');
const btnVecEl = document.querySelector('[data-btn-vec]');
const arrowVecEl = document.querySelector('[data-arrow-vec]');
const stateEl = document.querySelector('[data-field-state]');

const ANCHOR_X_FRAC = 0.66;
const ANCHOR_Y_FRAC = 0.36;

const state = {
  targetX: 0,
  targetY: 0,
  btnX: 0,
  btnY: 0,
  btnVx: 0,
  btnVy: 0,
  arrX: 0,
  arrY: 0,
  arrVx: 0,
  arrVy: 0,
  angle: 0,
  targetAngle: 0,
  inside: false,
  px: 560 * ANCHOR_X_FRAC,
  py: 480 * ANCHOR_Y_FRAC,
};

const fmt = (value) => `${value >= 0 ? '+' : '-'}${String(Math.round(Math.abs(value))).padStart(2, '0')}`;

function updateTarget(clientX, clientY) {
  const rect = field.getBoundingClientRect();
  const anchorX = rect.width * ANCHOR_X_FRAC;
  const anchorY = rect.height * ANCHOR_Y_FRAC;
  const lx = clientX - rect.left;
  const ly = clientY - rect.top;
  const dx = lx - anchorX;
  const dy = ly - anchorY;
  const dist = Math.hypot(dx, dy);
  const mag = dist > 0.001 ? MAX_PULL * Math.tanh(dist / REACH) : 0;

  state.targetX = dist > 0.001 ? (dx / dist) * mag : 0;
  state.targetY = dist > 0.001 ? (dy / dist) * mag : 0;
  state.targetAngle = dist > 4 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0;
  state.px = (lx / rect.width) * 560;
  state.py = (ly / rect.height) * 480;
  state.inside = true;
  cta.classList.add('is-captured');
  stateEl.textContent = 'Captured';
}

field.addEventListener('pointermove', (event) => updateTarget(event.clientX, event.clientY));
field.addEventListener('pointerenter', (event) => updateTarget(event.clientX, event.clientY));
field.addEventListener('pointerleave', () => {
  state.targetX = 0;
  state.targetY = 0;
  state.targetAngle = 0;
  state.inside = false;
  cta.classList.remove('is-captured');
  stateEl.textContent = 'Releasing';
});

let lastNow = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  // Wall-clock fixed substeps keep spring response consistent even at low software frame rates.
  const substeps = Math.max(1, Math.min(10, Math.ceil(dt / (1 / 60))));
  const h = dt / substeps;
  const targetArrX = state.targetX * ARROW_LEAD;
  const targetArrY = state.targetY * ARROW_LEAD;

  for (let s = 0; s < substeps; s++) {
    state.btnVx += ((state.targetX - state.btnX) * SPRING_STIFFNESS - state.btnVx * SPRING_DAMPING) * h;
    state.btnVy += ((state.targetY - state.btnY) * SPRING_STIFFNESS - state.btnVy * SPRING_DAMPING) * h;
    state.btnX += state.btnVx * h;
    state.btnY += state.btnVy * h;

    state.arrVx += ((targetArrX - state.arrX) * ARROW_STIFFNESS - state.arrVx * (SPRING_DAMPING + 2)) * h;
    state.arrVy += ((targetArrY - state.arrY) * ARROW_STIFFNESS - state.arrVy * (SPRING_DAMPING + 2)) * h;
    state.arrX += state.arrVx * h;
    state.arrY += state.arrVy * h;
  }

  // Shortest-arc angular lerp so the arrow pivots smoothly toward the pull direction.
  let diff = state.targetAngle - state.angle;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  state.angle += diff * Math.min(1, dt * 10);

  gsap.set(cta, { x: state.btnX, y: state.btnY });
  gsap.set(arrowWrap, { x: state.arrX, y: state.arrY, rotation: state.angle });

  const svgAnchorX = 560 * ANCHOR_X_FRAC;
  const svgAnchorY = 480 * ANCHOR_Y_FRAC;
  tether.setAttribute('x2', (svgAnchorX + state.btnX).toFixed(1));
  tether.setAttribute('y2', (svgAnchorY + state.btnY).toFixed(1));
  tether.setAttribute('opacity', state.inside || Math.hypot(state.btnX, state.btnY) > 2 ? '0.85' : '0');

  pointerDot.setAttribute('cx', state.px.toFixed(1));
  pointerDot.setAttribute('cy', state.py.toFixed(1));
  pointerDot.setAttribute('opacity', state.inside ? '0.9' : '0');

  btnVecEl.textContent = `${fmt(state.btnX)}, ${fmt(state.btnY)}`;
  arrowVecEl.textContent = `${fmt(state.btnX + state.arrX)}, ${fmt(state.btnY + state.arrY)}`;
  if (!state.inside && Math.hypot(state.btnX, state.btnY) < 0.8) stateEl.textContent = 'At Rest';
});
