/**
 * Cursor magnifier: a circular glass loupe tracks the pointer across an artwork plate with
 * smooth inertia, aligning an enlarged inner copy of the image so the exact pixel beneath the
 * lens center is magnified.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 2.6; // magnification multiplier inside the glass loupe
const LENS_SIZE = 220; // diameter of the circular loupe in px
const FOLLOW_LERP = 0.2; // smoothing factor per frame for loupe travel
const REST_POS = [0.74, 0.28]; // initial normalized [x, y] inspection point on load
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const loupe = document.querySelector('[data-loupe]');
const loupeImg = document.querySelector('[data-loupe-img]');
const coordsEl = document.querySelector('[data-coords]');
const zoomEl = document.querySelector('[data-zoom]');
const badgeEl = document.querySelector('[data-badge]');

zoomEl.textContent = `${ZOOM.toFixed(1)}×`;
badgeEl.textContent = `${ZOOM.toFixed(1)}×`;
loupe.style.width = `${LENS_SIZE}px`;
loupe.style.height = `${LENS_SIZE}px`;

let rect = plate.getBoundingClientRect();
const state = {
  targetX: rect.width * REST_POS[0],
  targetY: rect.height * REST_POS[1],
  x: rect.width * REST_POS[0],
  y: rect.height * REST_POS[1],
};

function syncDimensions() {
  rect = plate.getBoundingClientRect();
  loupeImg.style.width = `${rect.width * ZOOM}px`;
  loupeImg.style.height = `${rect.height * ZOOM}px`;
  state.targetX = Math.max(0, Math.min(rect.width, state.targetX));
  state.targetY = Math.max(0, Math.min(rect.height, state.targetY));
}

function updateTarget(clientX, clientY) {
  const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
  const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
  state.targetX = x;
  state.targetY = y;
}

plate.addEventListener('pointerenter', (event) => {
  rect = plate.getBoundingClientRect();
  updateTarget(event.clientX, event.clientY);
  gsap.to(loupe, { scale: 1.04, duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
});

plate.addEventListener('pointermove', (event) => {
  updateTarget(event.clientX, event.clientY);
});

plate.addEventListener('pointerleave', () => {
  gsap.to(loupe, { scale: 1, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
});

new ResizeObserver(syncDimensions).observe(plate);
syncDimensions();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - lastTime) / 1000);
  lastTime = now;

  const factor = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
  state.x += (state.targetX - state.x) * factor;
  state.y += (state.targetY - state.y) * factor;

  const imgX = LENS_SIZE / 2 - state.x * ZOOM;
  const imgY = LENS_SIZE / 2 - state.y * ZOOM;

  loupe.style.left = `${state.x.toFixed(1)}px`;
  loupe.style.top = `${state.y.toFixed(1)}px`;
  loupeImg.style.transform = `translate3d(${imgX.toFixed(1)}px, ${imgY.toFixed(1)}px, 0)`;

  const nx = rect.width > 0 ? state.x / rect.width : 0;
  const ny = rect.height > 0 ? state.y / rect.height : 0;
  coordsEl.textContent = `${nx.toFixed(2)} · ${ny.toFixed(2)}`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
