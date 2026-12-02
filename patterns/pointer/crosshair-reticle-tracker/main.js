/**
 * Crosshair reticle tracker.
 *
 * Drives full-viewport hairline X/Y axes and a corner-bracket reticle toward the live
 * pointer. When the pointer enters a target node's lock radius, the reticle expands smoothly
 * to frame the target bounds and switches telemetry into locked state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_LERP = 0.24; // smoothing factor for crosshair and reticle movement
const LOCK_RADIUS = 120; // px distance from a target center to engage lock-on framing
const BASE_RETICLE = 44; // px resting square size of the corner reticle
const LOCK_PAD = 18; // px extra framing padding around a locked target card
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const axisX = document.querySelector('[data-axis-x]');
const axisY = document.querySelector('[data-axis-y]');
const xTag = document.querySelector('[data-x-tag]');
const yTag = document.querySelector('[data-y-tag]');
const reticle = document.querySelector('[data-reticle]');
const reticleLabel = document.querySelector('[data-reticle-label]');
const txOut = document.querySelector('[data-tx]');
const tyOut = document.querySelector('[data-ty]');
const statusOut = document.querySelector('[data-lock-status]');

const nodes = [...document.querySelectorAll('[data-node]')].map((el) => ({
  el,
  code: el.dataset.code || 'NODE',
  cx: 0,
  cy: 0,
  w: 146,
  h: 82,
}));

const pointer = { x: 0, y: 0, active: false };
const state = { x: 0, y: 0, w: BASE_RETICLE, h: BASE_RETICLE };

function measure() {
  const stageRect = stage.getBoundingClientRect();
  for (const node of nodes) {
    const r = node.el.getBoundingClientRect();
    node.cx = r.left - stageRect.left + r.width * 0.5;
    node.cy = r.top - stageRect.top + r.height * 0.5;
    node.w = r.width;
    node.h = r.height;
  }
  if (!pointer.active) {
    pointer.x = stageRect.width * 0.82;
    pointer.y = stageRect.height * 0.24;
    state.x = pointer.x;
    state.y = pointer.y;
  }
}

measure();
window.addEventListener('resize', measure);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  let locked = null;
  if (pointer.active) {
    let bestDist = LOCK_RADIUS;
    for (const node of nodes) {
      const dist = Math.hypot(pointer.x - node.cx, pointer.y - node.cy);
      if (dist < bestDist) {
        bestDist = dist;
        locked = node;
      }
    }
  }

  for (const node of nodes) {
    node.el.classList.toggle('is-locked', node === locked);
  }

  const goalX = locked ? locked.cx : pointer.x;
  const goalY = locked ? locked.cy : pointer.y;
  const goalW = locked ? locked.w + LOCK_PAD : BASE_RETICLE;
  const goalH = locked ? locked.h + LOCK_PAD : BASE_RETICLE;

  const mix = 1 - Math.pow(1 - TRACK_LERP, dt * 60);
  state.x += (goalX - state.x) * mix;
  state.y += (goalY - state.y) * mix;
  state.w += (goalW - state.w) * mix;
  state.h += (goalH - state.h) * mix;

  gsap.set(axisX, { y: state.y });
  gsap.set(axisY, { x: state.x });
  gsap.set(reticle, {
    x: state.x,
    y: state.y,
    width: state.w,
    height: state.h,
    marginLeft: -state.w * 0.5,
    marginTop: -state.h * 0.5,
  });

  const isLocked = Boolean(locked);
  axisX.classList.toggle('is-locked', isLocked);
  axisY.classList.toggle('is-locked', isLocked);
  reticle.classList.toggle('is-locked', isLocked);

  const rx = String(Math.round(state.x)).padStart(4, '0');
  const ry = String(Math.round(state.y)).padStart(4, '0');
  xTag.textContent = `X ${rx}`;
  yTag.textContent = `Y ${ry}`;
  txOut.textContent = rx;
  tyOut.textContent = ry;
  statusOut.textContent = locked ? locked.code : pointer.active ? 'TRACKING' : 'STANDBY';
  reticleLabel.textContent = locked
    ? `LOCKED · ${locked.code} (${rx}, ${ry})`
    : `${pointer.active ? 'TRACK' : 'STANDBY'} · ${rx}, ${ry}`;
});
