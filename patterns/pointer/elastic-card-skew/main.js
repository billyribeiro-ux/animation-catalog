/**
 * Elastic card skew.
 *
 * A featured editorial monograph card combines smooth 3D perspective tilt from pointer
 * position with an elastic velocity-driven skew and image parallax that leans along the
 * pointer's motion vector before settling smoothly flat.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 15; // maximum 3D rotateX / rotateY tilt in degrees
const MAX_SKEW = 10.5; // maximum elastic velocity skewX / skewY in degrees
const VELOCITY_GAIN = 0.011; // how strongly pointer velocity impulses drive skew
const VELOCITY_DECAY = 1.75; // smooth exponential decay rate (s^-1) before settling flat
const SPRING_K = 28; // spring stiffness coupling visual skew to the decaying velocity vector
const SPRING_DAMP = 6.2; // spring damping (slightly underdamped for subtle elastic bounce)
const TILT_FOLLOW = 7.5; // follow rate for 3D perspective tilt
const IMAGE_PARALLAX = 22; // inner artwork parallax shift in px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-card]');
const img = document.querySelector('[data-img]');
const sheen = document.querySelector('[data-sheen]');
const tiltEl = document.querySelector('[data-tilt]');
const skewEl = document.querySelector('[data-skew]');

const state = {
  targetRx: 0,
  targetRy: 0,
  rx: 0,
  ry: 0,
  impulseX: 0,
  impulseY: 0,
  skewX: 0,
  skewY: 0,
  vSkewX: 0,
  vSkewY: 0,
  shiftX: 0,
  shiftY: 0,
  sheenX: 50,
  sheenY: 50,
  sheenAlpha: 0,
  hovering: false,
};

let prevX = null;
let prevY = null;
let prevTime = performance.now();

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmt = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`;

function handleMove(e) {
  const now = performance.now();
  const rect = card.getBoundingClientRect();
  const nx = clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2, -1.25, 1.25);
  const ny = clamp(((e.clientY - rect.top) / rect.height - 0.5) * 2, -1.25, 1.25);

  state.hovering = true;
  state.targetRy = nx * MAX_TILT;
  state.targetRx = -ny * MAX_TILT;
  state.sheenX = clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
  state.sheenY = clamp(((e.clientY - rect.top) / rect.height) * 100, 0, 100);

  if (prevX !== null) {
    const dt = Math.max(0.008, (now - prevTime) / 1000);
    const vx = (e.clientX - prevX) / dt;
    const vy = (e.clientY - prevY) / dt;
    // Blend new velocity impulse smoothly so rapid sweeps visibly lean the card.
    const nextIx = clamp(vx * VELOCITY_GAIN, -MAX_SKEW, MAX_SKEW);
    const nextIy = clamp(vy * VELOCITY_GAIN * 0.72, -MAX_SKEW * 0.75, MAX_SKEW * 0.75);
    state.impulseX = clamp(state.impulseX * 0.45 + nextIx * 0.85, -MAX_SKEW, MAX_SKEW);
    state.impulseY = clamp(state.impulseY * 0.45 + nextIy * 0.85, -MAX_SKEW * 0.75, MAX_SKEW * 0.75);
  } else {
    // First entry onto the card: derive an initial directional impulse from entry edge.
    state.impulseX = clamp(nx * -4.8 + 4.2, -MAX_SKEW, MAX_SKEW);
    state.impulseY = clamp(ny * -3.6 + 2.8, -MAX_SKEW * 0.75, MAX_SKEW * 0.75);
  }

  prevX = e.clientX;
  prevY = e.clientY;
  prevTime = now;
}

stage.addEventListener('pointermove', handleMove);
stage.addEventListener('pointerleave', () => {
  state.hovering = false;
  state.targetRx = 0;
  state.targetRy = 0;
  prevX = null;
  prevY = null;
});

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(elapsed / (1 / 60)));
  const dt = elapsed / steps;

  for (let s = 0; s < steps; s++) {
    // Velocity impulse decays gently back to zero so the card settles flat after movement stops.
    const decay = Math.exp(-VELOCITY_DECAY * dt);
    state.impulseX *= decay;
    state.impulseY *= decay;

    // Elastic spring tracks the decaying velocity vector with subtle overshoot.
    const ax = (state.impulseX - state.skewX) * SPRING_K - state.vSkewX * SPRING_DAMP;
    const ay = (state.impulseY - state.skewY) * SPRING_K - state.vSkewY * SPRING_DAMP;
    state.vSkewX += ax * dt;
    state.vSkewY += ay * dt;
    state.skewX += state.vSkewX * dt;
    state.skewY += state.vSkewY * dt;

    const tk = 1 - Math.exp(-TILT_FOLLOW * dt);
    state.rx += (state.targetRx - state.rx) * tk;
    state.ry += (state.targetRy - state.ry) * tk;
    state.shiftX += (state.skewX * 2.4 - state.shiftX) * tk;
    state.shiftY += (state.skewY * 2.1 - state.shiftY) * tk;
    const targetSheen = state.hovering ? 0.92 : 0;
    state.sheenAlpha += (targetSheen - state.sheenAlpha) * tk;
  }

  gsap.set(card, {
    x: state.shiftX,
    y: state.shiftY,
    rotationX: state.rx,
    rotationY: state.ry,
    skewX: state.skewX,
    skewY: state.skewY * 0.65,
    boxShadow: `${(-state.ry * 1.9 - state.skewX * 1.4).toFixed(1)}px ${(28 + state.rx * 1.6 + Math.abs(state.skewY) * 1.5).toFixed(1)}px 68px rgba(24, 18, 12, 0.26)`,
  });

  gsap.set(img, {
    x: (-state.ry / MAX_TILT) * IMAGE_PARALLAX - state.skewX * 1.2,
    y: (state.rx / MAX_TILT) * IMAGE_PARALLAX - state.skewY * 1.1,
  });

  sheen.style.opacity = state.sheenAlpha.toFixed(3);
  sheen.style.background = `radial-gradient(circle at ${state.sheenX.toFixed(1)}% ${state.sheenY.toFixed(1)}%, rgba(255, 246, 228, 0.46), rgba(255, 226, 184, 0.14) 38%, transparent 70%)`;

  tiltEl.textContent = `${fmt(state.rx)} , ${fmt(state.ry)}`;
  skewEl.textContent = `${fmt(state.skewX)} , ${fmt(state.skewY)}`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
