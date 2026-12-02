/**
 * Character eyes following the cursor.
 *
 * Each eye measures the vector from its screen-space socket center to the pointer, clamps
 * radial travel to its sclera radius, and eases the pupil, brow and head lean with
 * framerate-independent smoothing so gaze stays fluid across frame rates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTHING = 10; // exponential follow rate (higher = snappier gaze)
const HEAD_FACTOR = 0.018; // subtle parallax head lean toward the pointer
const BROW_LIFT = 5.5; // px vertical brow shift when looking up or down
const REST_TARGET = { x: 0.88, y: 0.12 }; // resting gaze coordinates as viewport fractions
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const beacon = document.querySelector('[data-beacon]');
const angleEl = document.querySelector('[data-angle]');
const distEl = document.querySelector('[data-dist]');
const stateEl = document.querySelector('[data-state]');

const eyes = [...document.querySelectorAll('[data-eye]')].map((el) => ({
  el,
  pupil: el.querySelector('[data-pupil]'),
  maxRadius: Number(el.dataset.radius) || 16,
  cx: 0,
  cy: 0,
  x: 0,
  y: 0,
}));

const heads = [...document.querySelectorAll('[data-head]')].map((el) => ({
  el,
  limit: Number(el.dataset.head) || 8,
  brows: [...el.querySelectorAll('[data-brow]')],
  cx: 0,
  cy: 0,
  x: 0,
  y: 0,
}));

const target = {
  x: window.innerWidth * REST_TARGET.x,
  y: window.innerHeight * REST_TARGET.y,
  active: false,
};
const cursor = { x: target.x, y: target.y };

function measure() {
  for (const eye of eyes) {
    const rect = eye.el.getBoundingClientRect();
    eye.cx = rect.left + rect.width * 0.5;
    eye.cy = rect.top + rect.height * 0.5;
  }
  for (const head of heads) {
    const rect = head.el.getBoundingClientRect();
    head.cx = rect.left + rect.width * 0.5;
    head.cy = rect.top + rect.height * 0.5;
  }
}

function updatePointer(clientX, clientY) {
  target.x = clientX;
  target.y = clientY;
  target.active = true;
  beacon.style.opacity = '1';
  stateEl.textContent = 'Locked';
}

stage.addEventListener('pointermove', (event) => updatePointer(event.clientX, event.clientY));
stage.addEventListener('pointerenter', (event) => updatePointer(event.clientX, event.clientY));
stage.addEventListener('pointerleave', () => {
  target.active = false;
  target.x = window.innerWidth * REST_TARGET.x;
  target.y = window.innerHeight * REST_TARGET.y;
  beacon.style.opacity = '0';
  stateEl.textContent = 'Scanning';
});

window.addEventListener('resize', measure);
measure();

// Seed resting eye offset immediately so the first frame already shows the resting gaze.
function applyImmediate() {
  for (const eye of eyes) {
    const dx = target.x - eye.cx;
    const dy = target.y - eye.cy;
    const dist = Math.hypot(dx, dy);
    const travel = Math.min(eye.maxRadius, dist * 0.14);
    const angle = Math.atan2(dy, dx);
    eye.x = Math.cos(angle) * travel;
    eye.y = Math.sin(angle) * travel;
    eye.pupil.setAttribute('transform', `translate(${eye.x.toFixed(2)} ${eye.y.toFixed(2)})`);
  }
}
applyImmediate();

let lastTime = performance.now() / 1000;

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - lastTime));
  lastTime = now;
  const alpha = 1 - Math.exp(-SMOOTHING * dt);

  cursor.x += (target.x - cursor.x) * alpha;
  cursor.y += (target.y - cursor.y) * alpha;
  beacon.style.transform = `translate3d(${cursor.x.toFixed(1)}px, ${cursor.y.toFixed(1)}px, 0)`;

  for (const eye of eyes) {
    const dx = cursor.x - eye.cx;
    const dy = cursor.y - eye.cy;
    const dist = Math.hypot(dx, dy);
    const travel = Math.min(eye.maxRadius, dist * 0.16);
    const angle = Math.atan2(dy, dx);
    const tx = Math.cos(angle) * travel;
    const ty = Math.sin(angle) * travel;
    eye.x += (tx - eye.x) * alpha;
    eye.y += (ty - eye.y) * alpha;
    eye.pupil.setAttribute('transform', `translate(${eye.x.toFixed(2)} ${eye.y.toFixed(2)})`);
  }

  for (const head of heads) {
    const dx = cursor.x - head.cx;
    const dy = cursor.y - head.cy;
    const tx = Math.max(-head.limit, Math.min(head.limit, dx * HEAD_FACTOR));
    const ty = Math.max(-head.limit, Math.min(head.limit, dy * HEAD_FACTOR));
    head.x += (tx - head.x) * alpha;
    head.y += (ty - head.y) * alpha;
    head.el.setAttribute('transform', `translate(${head.x.toFixed(2)} ${head.y.toFixed(2)})`);
    const browShift = Math.max(-BROW_LIFT, Math.min(BROW_LIFT, (dy / 360) * BROW_LIFT));
    for (const brow of head.brows) {
      brow.setAttribute('transform', `translate(0 ${browShift.toFixed(2)})`);
    }
  }

  const refEye = eyes[0];
  if (refEye) {
    const dx = cursor.x - refEye.cx;
    const dy = cursor.y - refEye.cy;
    const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    const sign = deg >= 0 ? '+' : '-';
    angleEl.textContent = `${sign}${String(Math.abs(deg)).padStart(3, '0')}°`;
    distEl.textContent = `${Math.round(Math.hypot(dx, dy))} px`;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
