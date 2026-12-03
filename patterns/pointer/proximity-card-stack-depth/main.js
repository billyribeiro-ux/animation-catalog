/**
 * Proximity card stack depth.
 *
 * A five-card monograph deck fans outward and separates in 3D depth in proportion to pointer
 * proximity, tilting smoothly toward the pointer's position and elevating whichever layers
 * lie closest along the horizontal axis.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FAN_X = 165; // px horizontal spread per layer step at full fan
const FAN_ARC_Y = 24; // px vertical arc drop at the outer edges of the fan
const FAN_ROT_Z = 9.5; // deg z-rotation per layer step when fanned
const DEPTH_Z = 44; // px z-separation between stacked layers
const MAX_TILT = 18; // deg 3D pitch and yaw tilt toward the pointer
const RADIUS = 520; // px proximity falloff radius from stack center
const SMOOTH = 10; // exponential smoothing rate (1/s)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const deck = document.querySelector('[data-deck]');
const readout = document.querySelector('[data-readout]');
const cards = [...deck.querySelectorAll('[data-card]')];
const mid = (cards.length - 1) * 0.5;

const state = {
  fan: 0,
  targetFan: 0,
  nx: 0,
  ny: 0,
  targetNx: 0,
  targetNy: 0,
};

let stageRect = stage.getBoundingClientRect();

function measure() {
  stageRect = stage.getBoundingClientRect();
}

function onMove(event) {
  const cx = stageRect.left + stageRect.width * 0.5;
  const cy = stageRect.top + stageRect.height * 0.5;
  const dx = event.clientX - cx;
  const dy = event.clientY - cy;
  const dist = Math.hypot(dx, dy);

  const prox = Math.exp(-((dist / RADIUS) ** 2));
  state.targetFan = 0.35 + 0.65 * prox;
  state.targetNx = Math.max(-1, Math.min(1, dx / (stageRect.width * 0.5)));
  state.targetNy = Math.max(-1, Math.min(1, dy / (stageRect.height * 0.5)));

  readout.textContent = `${Math.round(state.targetFan * 100)}% · TILT ${Math.round(state.targetNx * MAX_TILT)}°`;
}

function onLeave() {
  state.targetFan = 0;
  state.targetNx = 0;
  state.targetNy = 0;
  readout.textContent = 'REST';
}

stage.addEventListener('pointermove', onMove);
stage.addEventListener('pointerleave', onLeave);
window.addEventListener('resize', measure);
measure();

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-SMOOTH * dt);

  state.fan += (state.targetFan - state.fan) * alpha;
  state.nx += (state.targetNx - state.nx) * alpha;
  state.ny += (state.targetNy - state.ny) * alpha;

  const fan = state.fan;
  const deckRotX = -state.ny * MAX_TILT * (0.4 + 0.6 * fan);
  const deckRotY = state.nx * MAX_TILT * (0.4 + 0.6 * fan);
  deck.style.transform = `rotateX(${deckRotX.toFixed(2)}deg) rotateY(${deckRotY.toFixed(2)}deg)`;

  // Focal layer tracks pointer horizontally so left/right positions highlight different cards
  const focusIndex = mid + state.nx * mid * 1.15;

  cards.forEach((card, index) => {
    const offset = index - mid; // -2 .. +2
    const restX = offset * 8;
    const restY = Math.abs(offset) * 3;
    const restRot = offset * 2.1;

    const focusDist = Math.abs(index - focusIndex);
    const focusBoost = Math.exp(-((focusDist / 1.35) ** 2)) * fan;

    const tx = restX + offset * FAN_X * fan + state.nx * 36 * fan;
    const ty = restY + (offset * offset) * (FAN_ARC_Y * 0.45) * fan - focusBoost * 34 + state.ny * 18 * fan;
    const tz = (index - mid) * 14 + focusBoost * DEPTH_Z * 2.1 - Math.abs(offset) * DEPTH_Z * 0.35 * fan;
    const rotZ = restRot + offset * FAN_ROT_Z * fan + state.nx * 5 * fan;
    const rotY = -offset * 6.5 * fan + state.nx * 8 * fan;
    const scale = 1 + focusBoost * 0.08;

    card.style.zIndex = String(10 + Math.round(focusBoost * 20) + index);
    card.style.transform =
      `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) ` +
      `rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    card.style.boxShadow =
      `${Math.round(-state.nx * 18 * fan)}px ${Math.round(16 + 24 * fan + focusBoost * 16)}px ` +
      `${Math.round(30 + 30 * fan)}px rgba(27, 24, 21, ${(0.14 + 0.16 * fan).toFixed(3)})`;
  });

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
