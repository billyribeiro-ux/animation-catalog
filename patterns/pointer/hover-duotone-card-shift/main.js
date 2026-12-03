/**
 * Hover Duotone Card Shift: hovering a dark portrait card separates complementary cyan and
 * crimson image channels in opposing directions while smoothly lifting inner scale and
 * responding directionally to pointer position inside the card.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPLIT_PX = 18; // baseline opposing channel shift when hovered at center
const POINTER_SPLIT_PX = 88; // directional split shift driven by pointer offset
const INNER_SCALE = 1.09; // inner portrait scale on hover
const CARD_TILT_DEG = 9; // subtle 3D card tilt on pointer motion
const FOLLOW_EASE = 0.16; // interpolation smoothness per 60fps frame
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const baseLayer = document.querySelector('[data-base]');
const cyanLayer = document.querySelector('[data-cyan]');
const coralLayer = document.querySelector('[data-coral]');
const statusEl = document.querySelector('[data-status]');
const splitEl = document.querySelector('[data-split]');
const scaleEl = document.querySelector('[data-scale]');
const vectorEl = document.querySelector('[data-vector]');

const state = {
  hover: 0,
  targetHover: 0,
  nx: 0,
  ny: 0,
  targetNx: 0,
  targetNy: 0,
};

function onPointer(event) {
  const rect = card.getBoundingClientRect();
  const rx = (event.clientX - rect.left) / Math.max(1, rect.width);
  const ry = (event.clientY - rect.top) / Math.max(1, rect.height);
  state.targetHover = 1;
  state.targetNx = (rx - 0.5) * 2;
  state.targetNy = (ry - 0.5) * 2;
  statusEl.textContent = 'SPLIT ACTIVE';
}

function onLeave() {
  state.targetHover = 0;
  state.targetNx = 0;
  state.targetNy = 0;
  statusEl.textContent = 'RESTING';
}

card.addEventListener('pointerenter', onPointer);
card.addEventListener('pointermove', onPointer);
card.addEventListener('pointerleave', onLeave);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const blend = 1 - Math.pow(1 - FOLLOW_EASE, dt * 60);

  state.hover += (state.targetHover - state.hover) * blend;
  state.nx += (state.targetNx - state.nx) * blend;
  state.ny += (state.targetNy - state.ny) * blend;

  const h = state.hover;
  const scale = 1 + (INNER_SCALE - 1) * h;
  const shiftX = (BASE_SPLIT_PX + state.nx * POINTER_SPLIT_PX) * h;
  const shiftY = (-BASE_SPLIT_PX * 0.55 + state.ny * POINTER_SPLIT_PX * 0.8) * h;

  const tiltX = -state.ny * CARD_TILT_DEG * h;
  const tiltY = state.nx * CARD_TILT_DEG * h;

  card.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
  card.style.borderColor = `rgba(255, 255, 255, ${(0.14 + h * 0.24).toFixed(3)})`;

  baseLayer.style.transform = `translate3d(${(-state.nx * 6 * h).toFixed(2)}px, ${(-state.ny * 6 * h).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  baseLayer.style.opacity = (0.78 - h * 0.62).toFixed(3);

  cyanLayer.style.transform = `translate3d(${(-shiftX).toFixed(2)}px, ${(-shiftY).toFixed(2)}px, 0) scale(${(scale + 0.02 * h).toFixed(4)})`;
  cyanLayer.style.opacity = (0.24 + h * 0.72).toFixed(3);

  coralLayer.style.transform = `translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, 0) scale(${(scale + 0.04 * h).toFixed(4)})`;
  coralLayer.style.opacity = (0.24 + h * 0.72).toFixed(3);

  const mag = Math.hypot(shiftX, shiftY);
  splitEl.textContent = `${mag.toFixed(1)} px`;
  scaleEl.textContent = `${scale.toFixed(3)}×`;
  vectorEl.textContent = `${shiftX >= 0 ? '+' : ''}${Math.round(shiftX)} / ${shiftY >= 0 ? '+' : ''}${Math.round(shiftY)}`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
