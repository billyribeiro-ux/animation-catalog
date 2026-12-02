/**
 * Double-tap zoom on an image.
 *
 * Tracks rapid consecutive taps (within TAP_WINDOW_MS and TAP_SLOP_PX) or native double-click
 * on the image frame, anchors the tapped coordinate, and smoothly zooms with edge clamping so
 * the image never reveals empty gutters. Dragging pans when zoomed; the inspect button fires
 * the same double-tap zoom at the marked focal landmark for one-click access.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_SCALE = 2.6; // target magnification on double-tap
const ZOOM_DURATION = 1.65; // seconds for the zoom transition
const ZOOM_EASE = 'power2.inOut';
const TAP_WINDOW_MS = 320; // max ms between two taps to count as a double-tap
const TAP_SLOP_PX = 40; // max pointer travel between the two taps
const DEFAULT_FOCUS = { fx: 0.62, fy: 0.44 }; // normalized landmark for the inspect trigger
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const plate = document.querySelector('[data-plate]');
const trigger = document.querySelector('[data-zoom-trigger]');
const scaleEl = document.querySelector('[data-scale]');
const focalEl = document.querySelector('[data-focal]');
const gestureEl = document.querySelector('[data-gesture]');
const hudEl = document.querySelector('[data-hud]');
const minimap = document.querySelector('[data-minimap]');
const reticle = document.querySelector('[data-reticle]');
const ringA = document.querySelector('[data-ring-a]');
const ringB = document.querySelector('[data-ring-b]');

const state = { scale: 1, x: 0, y: 0, zoomed: false };
let activeTween = null;
let lastTap = { time: 0, x: 0, y: 0 };
let drag = null;

function clampOffset(x, y, scale) {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const minX = w * (1 - scale);
  const minY = h * (1 - scale);
  return {
    x: Math.min(0, Math.max(minX, x)),
    y: Math.min(0, Math.max(minY, y)),
  };
}

function renderTransform() {
  const w = viewport.clientWidth || 1;
  const h = viewport.clientHeight || 1;
  plate.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0) scale(${state.scale.toFixed(4)})`;
  scaleEl.textContent = `${state.scale.toFixed(2)}×`;
  hudEl.textContent =
    state.scale > 1.05
      ? `${state.scale.toFixed(2)}× · DETAIL VIEW`
      : '1.00× · FULL FRAME';

  const inv = 1 / state.scale;
  const mapX = (-state.x / (w * state.scale)) * 100;
  const mapY = (-state.y / (h * state.scale)) * 100;
  minimap.style.transform = `translate(${mapX.toFixed(2)}%, ${mapY.toFixed(2)}%) scale(${inv.toFixed(4)})`;
}

function positionReticle(fx, fy) {
  reticle.style.left = `${(fx * 100).toFixed(1)}%`;
  reticle.style.top = `${(fy * 100).toFixed(1)}%`;
  focalEl.textContent = `${Math.round(fx * 100)}% · ${Math.round(fy * 100)}%`;
}

function playTapRipples(px, py) {
  [ringA, ringB].forEach((ring, index) => {
    gsap.killTweensOf(ring);
    gsap.set(ring, { left: px, top: py, scale: 0.35, opacity: 0.95 });
    gsap.to(ring, {
      scale: 2.35,
      opacity: 0,
      duration: 0.72,
      delay: index * 0.14,
      ease: 'power2.out',
    });
  });
}

function toggleZoomAt(localX, localY) {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const fx = Math.max(0, Math.min(1, localX / w));
  const fy = Math.max(0, Math.min(1, localY / h));
  positionReticle(fx, fy);
  playTapRipples(localX, localY);

  const nextZoomed = !state.zoomed;
  state.zoomed = nextZoomed;

  let targetScale = 1;
  let targetX = 0;
  let targetY = 0;

  if (nextZoomed) {
    targetScale = ZOOM_SCALE;
    const rawX = w * 0.5 - localX * targetScale;
    const rawY = h * 0.5 - localY * targetScale;
    const clamped = clampOffset(rawX, rawY, targetScale);
    targetX = clamped.x;
    targetY = clamped.y;
    gestureEl.textContent = 'Double-tap in';
    trigger.textContent = 'Reset to 1.0×';
    gsap.to(reticle, { opacity: 0.25, duration: 0.4 });
  } else {
    gestureEl.textContent = 'Double-tap out';
    trigger.textContent = `Double-tap ${ZOOM_SCALE}× inspect`;
    gsap.to(reticle, { opacity: 0.85, duration: 0.4 });
  }

  if (activeTween) activeTween.kill();
  activeTween = gsap.to(state, {
    scale: targetScale,
    x: targetX,
    y: targetY,
    duration: ZOOM_DURATION,
    ease: ZOOM_EASE,
    onUpdate: renderTransform,
  });
}

viewport.addEventListener('pointerdown', (event) => {
  const rect = viewport.getBoundingClientRect();
  const lx = event.clientX - rect.left;
  const ly = event.clientY - rect.top;
  const now = performance.now();

  if (now - lastTap.time < TAP_WINDOW_MS && Math.hypot(lx - lastTap.x, ly - lastTap.y) < TAP_SLOP_PX) {
    lastTap.time = 0;
    toggleZoomAt(lx, ly);
    return;
  }

  lastTap = { time: now, x: lx, y: ly };

  if (state.scale > 1.02) {
    viewport.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, ox: state.x, oy: state.y };
  }
});

viewport.addEventListener('pointermove', (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const clamped = clampOffset(
    drag.ox + (event.clientX - drag.startX),
    drag.oy + (event.clientY - drag.startY),
    state.scale,
  );
  state.x = clamped.x;
  state.y = clamped.y;
  renderTransform();
});

viewport.addEventListener('pointerup', (event) => {
  if (drag && event.pointerId === drag.id) drag = null;
});

trigger.addEventListener('click', () => {
  const lx = viewport.clientWidth * DEFAULT_FOCUS.fx;
  const ly = viewport.clientHeight * DEFAULT_FOCUS.fy;
  toggleZoomAt(lx, ly);
});

window.addEventListener('resize', () => {
  const clamped = clampOffset(state.x, state.y, state.scale);
  state.x = clamped.x;
  state.y = clamped.y;
  renderTransform();
});

positionReticle(DEFAULT_FOCUS.fx, DEFAULT_FOCUS.fy);
renderTransform();
