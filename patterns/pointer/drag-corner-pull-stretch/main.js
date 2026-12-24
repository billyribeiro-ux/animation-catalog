/**
 * Corner pull. Dragging sideways stretches the card's top-right corner: the card widens by the
 * pull, the corner's radius grows while its shape runs from round through bevel to scoop
 * (corner-shape: superellipse), and the two far corners square off. The readout, the dashed
 * measure and the geometry are all driven from one pull value, live while the pointer moves.
 * On release the corner springs back on an elastic ease, overshoot included.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_W = 960; // card width at rest, px
const PULL_MAX = 180; // farthest the corner stretches, px
const DRAG_RANGE = 320; // pointer travel that reaches the limit, px
const PULL_CURVE = 1.6; // exponent; a halfway drag lands about a third of the pull
const SQUARE_RATE = 1.8; // how early in the pull the far corners finish squaring off
const SPRING = 'elastic.out(1, 0.4)'; // release ease, overshoot included
// ---------------------------------------------------------------------------------------------
const REST_R = 16; // pulled corner's radius at rest
const SCOOP_RH = 358; // pulled corner radius at full pull, along the top edge
const SCOOP_RV = 260; // pulled corner radius at full pull, down the right edge
const SQUARE_R = 28; // far corners' radius at rest

const card = document.querySelector('.card');
const pullVal = document.querySelector('[data-pull]');
const measure = document.querySelector('[data-measure]');
const measureVal = document.querySelector('[data-measure-val]');

const state = { p: 0 };
let target = 0;
let dragging = false;
let startX = 0;

function render() {
  const p = Math.max(-0.1, Math.min(1.06, state.p));
  const t = Math.max(0, Math.min(1, p));
  const ext = Math.max(0, PULL_MAX * p);
  card.style.width = `${BASE_W + ext}px`;
  card.style.borderTopRightRadius = `${REST_R + t * (SCOOP_RH - REST_R)}px ${REST_R + t * (SCOOP_RV - REST_R)}px`;
  card.style.cornerTopRightShape = `superellipse(${(1 - 2 * t).toFixed(3)})`;
  const leftR = SQUARE_R * Math.max(0, 1 - t * SQUARE_RATE);
  card.style.borderTopLeftRadius = `${leftR}px`;
  card.style.borderBottomLeftRadius = `${leftR}px`;
  pullVal.textContent = String(Math.round(ext)).padStart(3, '0');
  measure.style.width = `${ext}px`;
  measure.style.opacity = ext > 2 ? '1' : '0';
  measureVal.textContent = `${Math.round(ext)} px`;
}

card.addEventListener('pointerdown', (event) => {
  dragging = true;
  startX = event.clientX;
  gsap.killTweensOf(state);
  card.setPointerCapture(event.pointerId);
});
card.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const t = Math.max(0, Math.min(1, (event.clientX - startX) / (DRAG_RANGE * 0.97)));
  target = Math.pow(t, PULL_CURVE);
});
const release = () => {
  if (!dragging) return;
  dragging = false;
  gsap.to(state, { p: 0, duration: 1.1, ease: SPRING });
};
card.addEventListener('pointerup', release);
card.addEventListener('pointercancel', release);

function frame() {
  state.p += (target - state.p) * 0.42;
  render();
  requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);
