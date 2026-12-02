/**
 * Cursor-anchored wheel zoom.
 *
 * Keeps the world coordinate directly underneath the pointer stationary as the scale changes:
 *   offset' = cursor - (cursor - offset) * (scale' / scale)
 * Smooth exponential damping softens discrete wheel detents while preserving exact anchor lock.
 * When hovered before any manual wheel input, a gentle preview zoom focuses on the hovered point
 * so the anchor math reads clearly without requiring a scroll gesture; any wheel input immediately
 * switches to direct manual wheel control.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_SCALE = 0.85; // minimum magnification
const MAX_SCALE = 4.6; // maximum magnification
const WHEEL_SENSITIVITY = 0.0022; // exponential zoom factor per pixel of wheel delta
const DAMPING = 11; // exponential smoothing rate (1/s)
const PLATE_WIDTH = 1120; // base plate width in px
const PLATE_HEIGHT = 620; // base plate height in px
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const world = document.querySelector('[data-world]');
const reticle = document.querySelector('[data-reticle]');
const reticleTag = document.querySelector('[data-reticle-tag]');
const anchorOut = document.querySelector('[data-anchor]');
const scaleOut = document.querySelector('[data-scale]');
const fillBar = document.querySelector('[data-fill]');

const state = {
  scale: 1,
  targetScale: 1,
  tx: 0,
  ty: 0,
  targetTx: 0,
  targetTy: 0,
  cursorX: 0,
  cursorY: 0,
  manualWheel: false,
  hoverStops: 0,
  firstZoomAt: 0,
  lastHoverX: -1,
  lastHoverY: -1,
  dragging: false,
  dragStartX: 0,
  dragStartY: 0,
  dragOriginTx: 0,
  dragOriginTy: 0,
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function centerPlate(immediate = false) {
  const rect = viewport.getBoundingClientRect();
  const fit = Math.min((rect.width - 64) / PLATE_WIDTH, (rect.height - 48) / PLATE_HEIGHT, 1);
  const scale = Math.max(MIN_SCALE, fit);
  const tx = (rect.width - PLATE_WIDTH * scale) / 2;
  const ty = (rect.height - PLATE_HEIGHT * scale) / 2;
  state.targetScale = scale;
  state.targetTx = tx;
  state.targetTy = ty;
  if (immediate) {
    state.scale = scale;
    state.tx = tx;
    state.ty = ty;
    applyTransform();
  }
}

function zoomAt(clientX, clientY, nextScale) {
  const rect = viewport.getBoundingClientRect();
  const cx = clientX - rect.left;
  const cy = clientY - rect.top;
  const clamped = clamp(nextScale, MIN_SCALE, MAX_SCALE);
  const ratio = clamped / state.targetScale;

  // Core cursor-anchored formula: keep world point under (cx, cy) fixed.
  state.targetTx = cx - (cx - state.targetTx) * ratio;
  state.targetTy = cy - (cy - state.targetTy) * ratio;
  state.targetScale = clamped;
  state.cursorX = cx;
  state.cursorY = cy;
}

function updateReticle(cx, cy) {
  reticle.classList.add('active');
  reticle.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
  const plateX = Math.round((cx - state.targetTx) / state.targetScale);
  const plateY = Math.round((cy - state.targetTy) / state.targetScale);
  const px = clamp(plateX, 0, PLATE_WIDTH);
  const py = clamp(plateY, 0, PLATE_HEIGHT);
  anchorOut.textContent = `${px}, ${py}`;
  reticleTag.textContent = `ANCHOR ${px} · ${py}`;
}

function applyTransform() {
  world.style.transform = `translate3d(${state.tx.toFixed(2)}px, ${state.ty.toFixed(2)}px, 0) scale(${state.scale.toFixed(4)})`;
  scaleOut.textContent = `${state.scale.toFixed(2)}×`;
  const norm = clamp((state.scale - MIN_SCALE) / (MAX_SCALE - MIN_SCALE), 0.04, 1);
  fillBar.style.transform = `scaleX(${norm.toFixed(3)})`;
}

viewport.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    state.manualWheel = true;
    const factor = Math.exp(-event.deltaY * WHEEL_SENSITIVITY);
    zoomAt(event.clientX, event.clientY, state.targetScale * factor);
    updateReticle(state.cursorX, state.cursorY);
  },
  { passive: false }
);

viewport.addEventListener('pointermove', (event) => {
  const rect = viewport.getBoundingClientRect();
  const cx = event.clientX - rect.left;
  const cy = event.clientY - rect.top;

  if (state.dragging) {
    state.targetTx = state.dragOriginTx + (event.clientX - state.dragStartX);
    state.targetTy = state.dragOriginTy + (event.clientY - state.dragStartY);
    updateReticle(cx, cy);
    return;
  }

  state.cursorX = cx;
  state.cursorY = cy;

  // Before any manual wheel event, hovering into distinct zones demonstrates anchored zoom steps.
  if (!state.manualWheel) {
    const now = performance.now();
    const nearCenter =
      cx > rect.width * 0.44 &&
      cx < rect.width * 0.56 &&
      cy > rect.height * 0.44 &&
      cy < rect.height * 0.56;
    if (state.hoverStops === 0 && nearCenter) {
      state.hoverStops = 1;
      state.firstZoomAt = now;
      state.lastHoverX = cx;
      state.lastHoverY = cy;
      zoomAt(event.clientX, event.clientY, 1.85);
    } else if (
      state.hoverStops === 1 &&
      now - state.firstZoomAt > 300 &&
      Math.hypot(cx - state.lastHoverX, cy - state.lastHoverY) > 130
    ) {
      state.hoverStops = 2;
      state.lastHoverX = cx;
      state.lastHoverY = cy;
      zoomAt(event.clientX, event.clientY, 2.85);
    }
  }
  updateReticle(cx, cy);
});

viewport.addEventListener('pointerleave', () => {
  state.dragging = false;
  reticle.classList.remove('active');
});

viewport.addEventListener('pointerdown', (event) => {
  state.dragging = true;
  state.dragStartX = event.clientX;
  state.dragStartY = event.clientY;
  state.dragOriginTx = state.targetTx;
  state.dragOriginTy = state.targetTy;
  viewport.setPointerCapture(event.pointerId);
});

viewport.addEventListener('pointerup', (event) => {
  state.dragging = false;
  if (viewport.hasPointerCapture(event.pointerId)) {
    viewport.releasePointerCapture(event.pointerId);
  }
});

viewport.addEventListener('dblclick', (event) => {
  state.manualWheel = true;
  const next = state.targetScale > 1.8 ? 1 : 2.6;
  zoomAt(event.clientX, event.clientY, next);
  updateReticle(state.cursorX, state.cursorY);
});

document.querySelector('[data-zoom-in]').addEventListener('click', () => {
  state.manualWheel = true;
  const rect = viewport.getBoundingClientRect();
  zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, state.targetScale * 1.45);
  updateReticle(rect.width / 2, rect.height / 2);
});

document.querySelector('[data-zoom-out]').addEventListener('click', () => {
  state.manualWheel = true;
  const rect = viewport.getBoundingClientRect();
  zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, state.targetScale / 1.45);
  updateReticle(rect.width / 2, rect.height / 2);
});

document.querySelector('[data-reset]').addEventListener('click', () => {
  state.manualWheel = true;
  centerPlate(false);
});

window.addEventListener('resize', () => centerPlate(true));
centerPlate(true);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-DAMPING * dt);
  state.scale += (state.targetScale - state.scale) * alpha;
  state.tx += (state.targetTx - state.tx) * alpha;
  state.ty += (state.targetTy - state.ty) * alpha;
  applyTransform();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
