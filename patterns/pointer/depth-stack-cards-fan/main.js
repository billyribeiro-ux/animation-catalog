/**
 * Depth stack cards fan: a centered stack of five translucent plates fans open in 3D space
 * on hover and tilts smoothly in perspective according to normalized pointer offset.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FAN_SPREAD_X = 148; // horizontal pixel spacing per card index when fully fanned
const FAN_ARC_Y = 22; // downward arc drop per card distance from center
const FAN_ROT_Z = 9.5; // roll angle in degrees per card slot
const FAN_ROT_Y = -12; // inward yaw per card slot for sculptural depth
const FAN_DEPTH_Z = 34; // z-axis separation between front and back fan layers
const TILT_X = 22; // maximum pitch tilt in degrees driven by pointer Y
const TILT_Y = 28; // maximum yaw tilt in degrees driven by pointer X
const PARALLAX_SHIFT = 32; // extra per-layer parallax shift in pixels
const SMOOTH = 7.5; // exponential smoothing rate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const deck = document.querySelector('[data-deck]');
const cards = [...document.querySelectorAll('[data-card]')];
const spreadEl = document.querySelector('[data-spread]');
const tiltEl = document.querySelector('[data-tilt]');

const mid = (cards.length - 1) * 0.5;
const state = {
  fan: 0,
  targetFan: 0,
  nx: 0,
  ny: 0,
  targetNx: 0,
  targetNy: 0,
};

function render(dt) {
  const k = 1 - Math.exp(-SMOOTH * dt);
  state.fan += (state.targetFan - state.fan) * k;
  state.nx += (state.targetNx - state.nx) * k;
  state.ny += (state.targetNy - state.ny) * k;

  const deckRotX = -state.ny * TILT_X * state.fan;
  const deckRotY = state.nx * TILT_Y * state.fan;

  gsap.set(deck, {
    rotationX: deckRotX,
    rotationY: deckRotY,
    x: state.nx * 26 * state.fan,
    y: state.ny * 16 * state.fan,
  });

  cards.forEach((card, i) => {
    const offset = i - mid; // -2, -1, 0, +1, +2
    const absOff = Math.abs(offset);

    // Resting stack shows a crisp layered deck; fanned state opens wide across X/Z with 3D tilt.
    const restX = offset * 8;
    const restY = offset * -5;
    const restZ = i * 14 - 28;
    const restRotZ = offset * 1.4;

    const fanX = offset * FAN_SPREAD_X + state.nx * offset * PARALLAX_SHIFT;
    const fanY = absOff * absOff * FAN_ARC_Y * 0.55 + state.ny * (i - mid) * 18;
    const fanZ = (mid - absOff) * FAN_DEPTH_Z + state.nx * offset * 24;
    const fanRotZ = offset * FAN_ROT_Z + state.nx * 5;
    const fanRotY = offset * FAN_ROT_Y + state.nx * 9;
    const fanRotX = -state.ny * 10;

    const f = state.fan;
    const x = restX + (fanX - restX) * f;
    const y = restY + (fanY - restY) * f;
    const z = restZ + (fanZ - restZ) * f;
    const rotZ = restRotZ + (fanRotZ - restRotZ) * f;
    const rotY = fanRotY * f;
    const rotX = fanRotX * f;

    gsap.set(card, {
      x,
      y,
      z,
      rotationX: rotX,
      rotationY: rotY,
      rotationZ: rotZ,
      zIndex: i + 1,
    });
  });

  spreadEl.textContent = `${Math.round(state.fan * 100)}%`;
  const sx = deckRotX >= 0 ? '+' : '';
  const sy = deckRotY >= 0 ? '+' : '';
  tiltEl.textContent = `${sx}${deckRotX.toFixed(0)}°, ${sy}${deckRotY.toFixed(0)}°`;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  state.targetNx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  state.targetNy = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  state.targetFan = 1;
});

stage.addEventListener('pointerleave', () => {
  state.targetFan = 0;
  state.targetNx = 0;
  state.targetNy = 0;
});

render(0.016);

let last = performance.now();
gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(dt);
});
