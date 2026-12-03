/**
 * Tilt Book Cover 3D.
 * A clothbound hardcover monograph tilts smoothly in 3D perspective toward the pointer,
 * shifting its volumetric shadow, 3D page edges, cover sheen, and spine-hinge glint.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_Y = 26; // max horizontal yaw in degrees
const MAX_TILT_X = 20; // max vertical pitch in degrees
const REST_ROT_Y = 16; // gentle gallery resting yaw before hover (deg)
const REST_ROT_X = 6; // gentle gallery resting pitch before hover (deg)
const DAMPING = 0.14; // exponential smoothing factor per 60fps tick
const HOVER_LIFT_Z = 28; // forward z-lift when actively inspected (px)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const book = document.querySelector('[data-book]');
const shadow = document.querySelector('[data-shadow]');
const specular = document.querySelector('[data-specular]');
const spineGlint = document.querySelector('[data-spine-glint]');
const angleReadout = document.querySelector('[data-angle]');

const state = {
  rx: REST_ROT_X,
  ry: REST_ROT_Y,
  tz: 0,
  specX: 18,
  specY: -12,
  spineY: 28,
  spineOp: 0.45,
};

const target = {
  rx: REST_ROT_X,
  ry: REST_ROT_Y,
  tz: 0,
  specX: 18,
  specY: -12,
  spineY: 28,
  spineOp: 0.45,
};

function applyTransform() {
  book.style.transform = `translateZ(${state.tz.toFixed(1)}px) rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(2)}deg)`;

  const shX = -state.ry * 1.65 + 14;
  const shY = state.rx * 1.45 + 32;
  const shScale = 0.94 + (state.tz / HOVER_LIFT_Z) * 0.04;
  shadow.style.transform = `translate3d(${shX.toFixed(1)}px, ${shY.toFixed(1)}px, -90px) scale(${shScale.toFixed(3)})`;
  shadow.style.opacity = (0.34 - (state.tz / HOVER_LIFT_Z) * 0.07).toFixed(3);

  specular.style.setProperty('--spec-x', `${state.specX.toFixed(1)}%`);
  specular.style.setProperty('--spec-y', `${state.specY.toFixed(1)}%`);
  spineGlint.style.setProperty('--spine-y', `${state.spineY.toFixed(1)}%`);
  spineGlint.style.setProperty('--spine-op', state.spineOp.toFixed(2));

  angleReadout.textContent = `${Math.round(state.ry)}° / ${Math.round(state.rx)}°`;
}

function updateFromPointer(e) {
  const rect = stage.getBoundingClientRect();
  // Reference origin slightly right of viewport center (where the book sits)
  const bookCenterX = rect.left + rect.width * 0.68;
  const bookCenterY = rect.top + rect.height * 0.5;

  const nx = Math.max(-1, Math.min(1, (e.clientX - bookCenterX) / (rect.width * 0.44)));
  const ny = Math.max(-1, Math.min(1, (e.clientY - bookCenterY) / (rect.height * 0.48)));

  target.ry = nx * MAX_TILT_Y;
  target.rx = -ny * MAX_TILT_X;
  target.tz = HOVER_LIFT_Z;
  target.specX = -nx * 36;
  target.specY = -ny * 28;
  target.spineY = 50 + ny * 34;
  target.spineOp = 0.55 + Math.abs(nx) * 0.42;
}

stage.addEventListener('pointerenter', updateFromPointer);
stage.addEventListener('pointermove', updateFromPointer);
stage.addEventListener('pointerleave', () => {
  target.rx = REST_ROT_X;
  target.ry = REST_ROT_Y;
  target.tz = 0;
  target.specX = 18;
  target.specY = -12;
  target.spineY = 28;
  target.spineOp = 0.45;
});

applyTransform();

gsap.ticker.add((_, deltaMs) => {
  const dt = Math.min(4, Math.max(0.25, deltaMs / 16.667));
  const ease = 1 - Math.pow(1 - DAMPING, dt);
  state.rx += (target.rx - state.rx) * ease;
  state.ry += (target.ry - state.ry) * ease;
  state.tz += (target.tz - state.tz) * ease;
  state.specX += (target.specX - state.specX) * ease;
  state.specY += (target.specY - state.specY) * ease;
  state.spineY += (target.spineY - state.spineY) * ease;
  state.spineOp += (target.spineOp - state.spineOp) * ease;
  applyTransform();
});
