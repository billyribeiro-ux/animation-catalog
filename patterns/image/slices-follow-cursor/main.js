/**
 * Slices follow cursor: an image is split into horizontal strips that follow the pointer along
 * the X axis with staggered spring lag, shearing the image into a wave. While hovered, a gentle
 * phase sway keeps the ribbons alive even when the pointer pauses.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_COUNT = 10; // number of horizontal image bands
const MAX_SHIFT_PX = 96; // maximum horizontal offset in pixels
const BASE_LAG = 0.2; // smoothing speed of the leading slice
const LAG_DECAY = 0.015; // extra lag added per subsequent slice
const HOVER_SWAY_PX = 44; // ambient ribbon wave amplitude while hovered
const HOVER_SWAY_SPEED = 2.6; // radians per second of ambient hover wave
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const stack = document.querySelector('[data-stack]');
const countEl = document.querySelector('[data-count]');
const offsetEl = document.querySelector('[data-offset]');
const stateEl = document.querySelector('[data-state]');

countEl.textContent = `${SLICE_COUNT} bands`;

const slices = [];
for (let i = 0; i < SLICE_COUNT; i++) {
  const band = document.createElement('div');
  band.className = 'slice';
  const inner = document.createElement('div');
  inner.className = 'slice-inner';
  band.appendChild(inner);
  stack.appendChild(band);
  slices.push({
    inner,
    index: i,
    currentX: 0,
    lag: Math.max(0.045, BASE_LAG - i * LAG_DECAY),
  });
}

function layout() {
  const rect = frame.getBoundingClientRect();
  const innerWidth = rect.width * 1.28;
  const height = Math.max(1, rect.height);
  const bandH = height / SLICE_COUNT;
  slices.forEach(({ inner, index }) => {
    inner.style.backgroundSize = `${innerWidth}px ${height}px`;
    inner.style.backgroundPosition = `center ${-index * bandH}px`;
  });
}

let hovered = false;
let pointerNorm = 0; // -1 to 1 across frame width
let hoverStart = 0;
let lastTime = performance.now();

frame.addEventListener('pointerenter', (e) => {
  hovered = true;
  hoverStart = performance.now();
  stateEl.textContent = 'Tracking';
  updatePointer(e);
});

frame.addEventListener('pointermove', (e) => {
  if (!hovered) {
    hovered = true;
    hoverStart = performance.now();
    stateEl.textContent = 'Tracking';
  }
  updatePointer(e);
});

frame.addEventListener('pointerleave', () => {
  hovered = false;
  pointerNorm = 0;
  stateEl.textContent = 'Settling';
});

function updatePointer(e) {
  const rect = frame.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
  pointerNorm = Math.max(-1, Math.min(1, ratio * 2 - 1));
}

function tick(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = (now - hoverStart) / 1000;

  let leadOffset = 0;
  for (let i = 0; i < slices.length; i++) {
    const s = slices[i];
    const phase = (i / (SLICE_COUNT - 1)) * Math.PI * 1.6;
    const wave = hovered ? Math.sin(elapsed * HOVER_SWAY_SPEED - phase) * HOVER_SWAY_PX : 0;
    const pointerPull = hovered ? pointerNorm * MAX_SHIFT_PX : 0;
    const targetX = pointerPull + wave;
    // Frame-rate independent exponential smoothing
    const alpha = 1 - Math.exp(-s.lag * 60 * dt);
    s.currentX += (targetX - s.currentX) * alpha;
    s.inner.style.transform = `translate3d(${s.currentX.toFixed(2)}px, 0, 0)`;
    if (i === 0) leadOffset = s.currentX;
  }

  offsetEl.textContent = `${leadOffset >= 0 ? '+' : ''}${leadOffset.toFixed(1)} px`;
  requestAnimationFrame(tick);
}

new ResizeObserver(layout).observe(frame);
layout();
requestAnimationFrame(tick);
