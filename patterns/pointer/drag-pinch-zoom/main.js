/**
 * Pinch-zoom image loupe. Supports two-finger pinch zoom around the midpoint, wheel zoom toward
 * the cursor, and clamped drag panning when magnified. While hovered without manual input, an
 * ambient slow zoom glides into the hovered focal point and updates the minimap readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_SCALE = 1; // minimum magnification (fit)
const MAX_SCALE = 3.4; // maximum magnification
const AMBIENT_PEAK = 2.55; // magnification reached during ambient hover zoom
const AMBIENT_CYCLE_S = 3.6; // full seconds for ambient zoom in and back out
const WHEEL_SENSITIVITY = 0.0022; // scale factor delta per wheel pixel
const SMOOTHING = 0.16; // damping factor toward target scale and pan
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const layer = document.querySelector('[data-layer]');
const reticle = document.querySelector('[data-reticle]');
const scaleEl = document.querySelector('[data-scale]');
const focusEl = document.querySelector('[data-focus]');
const minibox = document.querySelector('[data-minibox]');

const pointers = new Map();
const state = {
  scale: 1,
  targetScale: 1,
  x: 0,
  y: 0,
  targetX: 0,
  targetY: 0,
  hovering: false,
  manual: false,
  hoverStart: 0,
  pointerNormX: 0.5,
  pointerNormY: 0.5,
  focusNormX: 0.5,
  focusNormY: 0.5,
  pinchStartDist: 0,
  pinchStartScale: 1,
  dragStartX: 0,
  dragStartY: 0,
  dragOriginX: 0,
  dragOriginY: 0,
};

function clampPan(x, y, scale) {
  const rect = stage.getBoundingClientRect();
  const maxX = Math.max(0, (rect.width * (scale - 1)) / 2);
  const maxY = Math.max(0, (rect.height * (scale - 1)) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

function zoomAround(nextScale, clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScale));
  const cx = clientX - rect.left - rect.width / 2;
  const cy = clientY - rect.top - rect.height / 2;
  const ratio = clamped / state.targetScale;
  const nx = cx - (cx - state.targetX) * ratio;
  const ny = cy - (cy - state.targetY) * ratio;
  const pan = clampPan(nx, ny, clamped);
  state.targetScale = clamped;
  state.targetX = pan.x;
  state.targetY = pan.y;
}

function applyTransform() {
  const rect = stage.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);

  layer.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0) scale(${state.scale.toFixed(4)})`;
  stage.classList.toggle('zoomed', state.scale > 1.03);

  const visibleW = 100 / state.scale;
  const visibleH = 100 / state.scale;
  const centerNormX = 0.5 - state.x / (w * state.scale);
  const centerNormY = 0.5 - state.y / (h * state.scale);
  const leftPct = Math.max(0, Math.min(100 - visibleW, centerNormX * 100 - visibleW / 2));
  const topPct = Math.max(0, Math.min(100 - visibleH, centerNormY * 100 - visibleH / 2));

  minibox.style.width = `${visibleW.toFixed(2)}%`;
  minibox.style.height = `${visibleH.toFixed(2)}%`;
  minibox.style.left = `${leftPct.toFixed(2)}%`;
  minibox.style.top = `${topPct.toFixed(2)}%`;

  reticle.style.left = `${(state.focusNormX * 100).toFixed(1)}%`;
  reticle.style.top = `${(state.focusNormY * 100).toFixed(1)}%`;
  reticle.style.opacity = state.scale > 1.04 ? '0.9' : '0.35';

  scaleEl.textContent = `${state.scale.toFixed(2)}x`;
  focusEl.textContent = `${String(Math.round(centerNormX * 100)).padStart(2, '0')}, ${String(Math.round(centerNormY * 100)).padStart(2, '0')}`;
}

stage.addEventListener('pointerdown', (event) => {
  state.manual = true;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  stage.setPointerCapture(event.pointerId);

  if (pointers.size === 1) {
    stage.classList.add('dragging');
    state.dragStartX = event.clientX;
    state.dragStartY = event.clientY;
    state.dragOriginX = state.targetX;
    state.dragOriginY = state.targetY;
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    state.pinchStartDist = Math.hypot(b.x - a.x, b.y - a.y);
    state.pinchStartScale = state.targetScale;
  }
});

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  state.pointerNormX = Math.max(0.1, Math.min(0.9, (event.clientX - rect.left) / Math.max(1, rect.width)));
  state.pointerNormY = Math.max(0.1, Math.min(0.9, (event.clientY - rect.top) / Math.max(1, rect.height)));

  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (pointers.size === 1 && state.targetScale > 1.01) {
    const pan = clampPan(
      state.dragOriginX + (event.clientX - state.dragStartX),
      state.dragOriginY + (event.clientY - state.dragStartY),
      state.targetScale,
    );
    state.targetX = pan.x;
    state.targetY = pan.y;
  } else if (pointers.size === 2 && state.pinchStartDist > 0) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    zoomAround(state.pinchStartScale * (dist / state.pinchStartDist), midX, midY);
  }
});

function releasePointer(event) {
  pointers.delete(event.pointerId);
  if (stage.hasPointerCapture(event.pointerId)) {
    stage.releasePointerCapture(event.pointerId);
  }
  if (pointers.size === 0) {
    stage.classList.remove('dragging');
  }
}

stage.addEventListener('pointerup', releasePointer);
stage.addEventListener('pointercancel', releasePointer);

stage.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    state.manual = true;
    const factor = Math.exp(-event.deltaY * WHEEL_SENSITIVITY);
    zoomAround(state.targetScale * factor, event.clientX, event.clientY);
  },
  { passive: false },
);

stage.addEventListener('dblclick', (event) => {
  state.manual = true;
  if (state.targetScale > 1.2) {
    state.targetScale = 1;
    state.targetX = 0;
    state.targetY = 0;
  } else {
    zoomAround(2.4, event.clientX, event.clientY);
  }
});

document.querySelector('[data-zoom-in]').addEventListener('click', () => {
  state.manual = true;
  const r = stage.getBoundingClientRect();
  zoomAround(state.targetScale * 1.4, r.left + r.width / 2, r.top + r.height / 2);
});
document.querySelector('[data-zoom-out]').addEventListener('click', () => {
  state.manual = true;
  const r = stage.getBoundingClientRect();
  zoomAround(state.targetScale / 1.4, r.left + r.width / 2, r.top + r.height / 2);
});
document.querySelector('[data-zoom-reset]').addEventListener('click', () => {
  state.manual = true;
  state.targetScale = 1;
  state.targetX = 0;
  state.targetY = 0;
});

stage.addEventListener('pointerenter', () => {
  state.hovering = true;
  state.manual = false;
  state.hoverStart = performance.now();
});

stage.addEventListener('pointerleave', () => {
  state.hovering = false;
  if (!state.manual) {
    gsap.to(state, { targetScale: 1, targetX: 0, targetY: 0, duration: 0.45, ease: 'power2.out' });
  }
});

applyTransform();

function tick(now) {
  if (state.hovering && !state.manual && pointers.size === 0) {
    const elapsed = Math.max(0, (now - state.hoverStart) / 1000);
    const phase = (elapsed % AMBIENT_CYCLE_S) / AMBIENT_CYCLE_S;
    const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    const nextScale = MIN_SCALE + (AMBIENT_PEAK - MIN_SCALE) * wave;

    state.focusNormX += (state.pointerNormX - state.focusNormX) * 0.14;
    state.focusNormY += (state.pointerNormY - state.focusNormY) * 0.14;

    const rect = stage.getBoundingClientRect();
    const pan = clampPan(
      (0.5 - state.focusNormX) * rect.width * (nextScale - 1),
      (0.5 - state.focusNormY) * rect.height * (nextScale - 1),
      nextScale,
    );
    state.scale = nextScale;
    state.targetScale = nextScale;
    state.x = pan.x;
    state.y = pan.y;
    state.targetX = pan.x;
    state.targetY = pan.y;
  } else {
    state.scale += (state.targetScale - state.scale) * SMOOTHING;
    state.x += (state.targetX - state.x) * SMOOTHING;
    state.y += (state.targetY - state.y) * SMOOTHING;
    state.focusNormX += (state.pointerNormX - state.focusNormX) * 0.18;
    state.focusNormY += (state.pointerNormY - state.focusNormY) * 0.18;
  }

  applyTransform();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('resize', () => {
  const pan = clampPan(state.targetX, state.targetY, state.targetScale);
  state.targetX = pan.x;
  state.targetY = pan.y;
  applyTransform();
});
