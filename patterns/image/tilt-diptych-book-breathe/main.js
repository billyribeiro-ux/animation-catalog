/**
 * Tilt diptych book breathe.
 * Twin museum-framed folio plates hinge along a central spine in 3D perspective, breathing
 * rhythmically open and inward while gutter shading, page sheen, and floor shadow respond.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_FOLD_DEG = 8; // shallowest inward hinge angle per folio (degrees)
const MAX_FOLD_DEG = 36; // deepest inward hinge angle per folio (degrees)
const CYCLE_SEC = 5.4; // seconds for one full calm breathing cycle
const PITCH_DEG = 7; // gentle upward/downward spread pitch amplitude
const YAW_DEG = 8; // gentle horizontal rock across the viewing axis
const FLOAT_PX = 10; // vertical levitation amplitude of the catalog spread
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const spread = document.querySelector('[data-spread]');
const leftFolio = document.querySelector('[data-left]');
const rightFolio = document.querySelector('[data-right]');
const shadeLeft = document.querySelector('[data-shade-left]');
const shadeRight = document.querySelector('[data-shade-right]');
const sheenLeft = document.querySelector('[data-sheen-left]');
const sheenRight = document.querySelector('[data-sheen-right]');
const shadow = document.querySelector('[data-shadow]');
const angleOut = document.querySelector('[data-angle]');

let pointerX = 0;
let pointerY = 0;
let smoothX = 0;
let smoothY = 0;

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  pointerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
  pointerY = ((e.clientY - r.top) / r.height - 0.5) * 2;
});
stage.addEventListener('pointerleave', () => {
  pointerX = 0;
  pointerY = 0;
});

function render(nowSec) {
  smoothX += (pointerX - smoothX) * 0.08;
  smoothY += (pointerY - smoothY) * 0.08;

  const phase = (nowSec / CYCLE_SEC) * Math.PI * 2;
  const breath = 0.5 - 0.5 * Math.cos(phase); // 0 -> 1 -> 0
  const fold = MIN_FOLD_DEG + (MAX_FOLD_DEG - MIN_FOLD_DEG) * breath;
  const pitch = 5 + Math.sin(phase) * PITCH_DEG - smoothY * 5;
  const yaw = Math.cos(phase * 0.5) * YAW_DEG + smoothX * 7;
  const lift = Math.sin(phase) * FLOAT_PX;

  spread.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) rotateX(${pitch.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`;
  leftFolio.style.transform = `rotateY(${fold.toFixed(2)}deg)`;
  rightFolio.style.transform = `rotateY(${(-fold).toFixed(2)}deg)`;

  const gutterOpacity = 0.35 + breath * 0.65;
  shadeLeft.style.opacity = gutterOpacity.toFixed(3);
  shadeRight.style.opacity = gutterOpacity.toFixed(3);
  sheenLeft.style.opacity = (0.18 + (1 - breath) * 0.45).toFixed(3);
  sheenRight.style.opacity = (0.55 - (1 - breath) * 0.35).toFixed(3);

  const shadowScale = 1 - breath * 0.14;
  shadow.style.transform = `scaleX(${shadowScale.toFixed(3)}) scaleY(${(0.92 + breath * 0.18).toFixed(3)})`;
  shadow.style.opacity = (0.65 + breath * 0.3).toFixed(3);

  angleOut.textContent = `FOLD ${fold.toFixed(1)}° · PITCH ${pitch.toFixed(1)}°`;
}

render(0.4);

function tick(now) {
  render(now / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
