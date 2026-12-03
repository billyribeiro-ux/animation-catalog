/**
 * Perspective tilt card loop.
 *
 * A gallery-framed photograph traces a continuous 3D figure-eight (Lissajous 1:2) tilt orbit
 * driven by wall-clock time. A specular sheen across the glass, inner artwork parallax, and
 * cast wall shadow all derive directly from the instantaneous yaw and pitch angles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_DURATION = 5.2; // seconds for one complete figure-eight 3D cycle
const MAX_YAW = 16; // peak horizontal rotation around Y axis in degrees
const MAX_PITCH = 10.5; // peak vertical rotation around X axis in degrees
const SHEEN_TRAVEL = 36; // percentage travel of the diagonal glass reflection band
const PHOTO_PARALLAX = 12; // px inner image counter-shift inside the recessed mat
const WARMUP = 0.45; // seconds offset on load so opening frame shows an unmistakable 3D tilt
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-card]');
const photo = document.querySelector('[data-photo]');
const sheen = document.querySelector('[data-sheen]');
const shadow = document.querySelector('[data-shadow]');
const yawEl = document.querySelector('[data-yaw]');
const pitchEl = document.querySelector('[data-pitch]');

const startWall = performance.now() / 1000;
let pointerBlend = 0;
let pointerYaw = 0;
let pointerPitch = 0;

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  pointerYaw = nx * MAX_YAW;
  pointerPitch = -ny * MAX_PITCH;
  pointerBlend = 1;
});
stage.addEventListener('pointerleave', () => {
  pointerBlend = 0;
});

let smoothYaw = 0;
let smoothPitch = 0;
let seeded = false;

function formatDeg(val) {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}${Math.abs(val).toFixed(1).padStart(4, '0')}°`;
}

function render(wallSec) {
  const theta = ((wallSec - startWall + WARMUP) / ORBIT_DURATION) * Math.PI * 2;
  const orbitYaw = Math.sin(theta) * MAX_YAW;
  const orbitPitch = Math.sin(theta * 2) * MAX_PITCH;

  const targetYaw = orbitYaw * (1 - pointerBlend * 0.65) + pointerYaw * (pointerBlend * 0.65);
  const targetPitch = orbitPitch * (1 - pointerBlend * 0.65) + pointerPitch * (pointerBlend * 0.65);

  if (!seeded) {
    smoothYaw = targetYaw;
    smoothPitch = targetPitch;
    seeded = true;
  } else {
    smoothYaw += (targetYaw - smoothYaw) * 0.14;
    smoothPitch += (targetPitch - smoothPitch) * 0.14;
  }

  const ny = smoothYaw / MAX_YAW;
  const nx = smoothPitch / MAX_PITCH;

  card.style.transform = `rotateX(${smoothPitch.toFixed(2)}deg) rotateY(${smoothYaw.toFixed(2)}deg)`;
  photo.style.transform = `translate3d(${(-ny * PHOTO_PARALLAX).toFixed(2)}px, ${(nx * PHOTO_PARALLAX).toFixed(2)}px, 0)`;

  const sheenShift = ny * SHEEN_TRAVEL - nx * (SHEEN_TRAVEL * 0.45);
  sheen.style.transform = `translate3d(${sheenShift.toFixed(2)}%, ${(nx * 10).toFixed(2)}%, 0)`;

  const shadowX = -ny * 36;
  const shadowY = 28 + nx * 24;
  shadow.style.transform = `translate3d(${shadowX.toFixed(2)}px, ${shadowY.toFixed(2)}px, -40px) scale(0.95)`;

  yawEl.textContent = formatDeg(smoothYaw);
  pitchEl.textContent = formatDeg(smoothPitch);
}

render(performance.now() / 1000);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
