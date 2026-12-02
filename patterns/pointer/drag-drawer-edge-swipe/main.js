/**
 * Edge-swipe drawer. Grabbing the left edge or grip handle drags the navigation drawer open
 * 1:1 with the pointer, shifting the underlying page and darkening the scrim. Release snaps
 * open or closed using position plus flick velocity. Hovering plays an ambient swipe preview.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAWER_WIDTH = 380; // px width of the sliding drawer
const EDGE_ZONE = 64; // px width along the left edge that initiates an open swipe
const SNAP_THRESHOLD = 0.42; // progress above which a slow release snaps open
const VELOCITY_SNAP = 420; // px/s horizontal flick speed that overrides position threshold
const PAGE_SHIFT = 96; // px the main page drifts rightward as the drawer opens
const SNAP_DURATION = 0.52; // seconds for the spring-like settle tween
const AMBIENT_OPEN_S = 1.45; // seconds for the hover preview to glide open
const AMBIENT_HOLD_S = 0.55; // seconds the hover preview rests open before closing
const AMBIENT_CLOSE_S = 1.15; // seconds for the hover preview to glide shut
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const drawer = document.querySelector('[data-drawer]');
const page = document.querySelector('[data-page]');
const scrim = document.querySelector('[data-scrim]');
const handle = document.querySelector('[data-handle]');
const closeBtn = document.querySelector('[data-close]');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-drawer-pct]');
const barEl = document.querySelector('[data-drawer-bar]');

const state = {
  progress: 0,
  dragging: false,
  hovering: false,
  manualControl: false,
  hoverStart: 0,
  startX: 0,
  startProgress: 0,
  lastX: 0,
  lastTime: 0,
  velocity: 0,
};

let activeTween = null;

function drawerWidth() {
  return Math.min(DRAWER_WIDTH, window.innerWidth * 0.82);
}

function applyProgress(raw) {
  const p = Math.max(0, Math.min(1, raw));
  state.progress = p;
  const width = drawerWidth();
  const tx = (p - 1) * width;

  drawer.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;
  page.style.transform = `translate3d(${(p * PAGE_SHIFT).toFixed(1)}px, 0, 0) scale(${(1 - p * 0.025).toFixed(4)})`;
  scrim.style.opacity = (p * 0.92).toFixed(3);
  scrim.style.pointerEvents = p > 0.04 ? 'auto' : 'none';
  handle.style.transform = `translate3d(${(p * width * 0.25).toFixed(1)}px, -50%, 0)`;
  handle.style.opacity = Math.max(0, 1 - p * 1.65).toFixed(3);

  const pct = Math.round(p * 100);
  const label = pct === 0 ? 'Edge closed' : pct >= 98 ? 'Drawer open' : 'Swiping edge';
  statusEl.textContent = `${label} · ${pct}%`;
  pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
  barEl.style.transform = `scaleX(${p.toFixed(3)})`;
}

function snapTo(target) {
  if (activeTween) activeTween.kill();
  const proxy = { p: state.progress };
  activeTween = gsap.to(proxy, {
    p: target,
    duration: SNAP_DURATION,
    ease: 'power3.out',
    onUpdate: () => applyProgress(proxy.p),
  });
}

function onPointerDown(event) {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  const onHandle = Boolean(event.target.closest('[data-handle]'));
  const onDrawer = Boolean(event.target.closest('[data-drawer]'));
  const nearEdge = event.clientX <= EDGE_ZONE;
  const canGrab = state.progress > 0.08 ? onDrawer || event.target === scrim : nearEdge || onHandle;
  if (!canGrab) return;

  if (activeTween) activeTween.kill();
  state.manualControl = true;
  state.dragging = true;
  state.startX = event.clientX;
  state.startProgress = state.progress;
  state.lastX = event.clientX;
  state.lastTime = performance.now();
  state.velocity = 0;
  viewport.setPointerCapture(event.pointerId);
}

function onPointerMove(event) {
  if (!state.dragging) return;
  const now = performance.now();
  const dt = Math.max(8, now - state.lastTime) / 1000;
  state.velocity = (event.clientX - state.lastX) / dt;
  state.lastX = event.clientX;
  state.lastTime = now;

  const delta = (event.clientX - state.startX) / drawerWidth();
  applyProgress(state.startProgress + delta);
}

function onPointerUp(event) {
  if (!state.dragging) return;
  state.dragging = false;
  if (viewport.hasPointerCapture(event.pointerId)) {
    viewport.releasePointerCapture(event.pointerId);
  }
  const open =
    state.velocity > VELOCITY_SNAP
      ? true
      : state.velocity < -VELOCITY_SNAP
        ? false
        : state.progress >= SNAP_THRESHOLD;
  snapTo(open ? 1 : 0);
}

viewport.addEventListener('pointerdown', onPointerDown);
viewport.addEventListener('pointermove', onPointerMove);
viewport.addEventListener('pointerup', onPointerUp);
viewport.addEventListener('pointercancel', onPointerUp);

scrim.addEventListener('click', () => {
  state.manualControl = true;
  snapTo(0);
});
closeBtn.addEventListener('click', () => {
  state.manualControl = true;
  snapTo(0);
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.progress > 0.1) {
    state.manualControl = true;
    snapTo(0);
  }
});

viewport.addEventListener('pointerenter', () => {
  state.hovering = true;
  state.manualControl = false;
  state.hoverStart = performance.now();
});

viewport.addEventListener('pointerleave', () => {
  state.hovering = false;
  if (!state.dragging && !state.manualControl) {
    snapTo(0);
  }
});

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

function ambientProgress(elapsed) {
  const cycle = AMBIENT_OPEN_S + AMBIENT_HOLD_S + AMBIENT_CLOSE_S + 0.4;
  const t = elapsed % cycle;
  if (t < AMBIENT_OPEN_S) return easeInOut(t / AMBIENT_OPEN_S);
  if (t < AMBIENT_OPEN_S + AMBIENT_HOLD_S) return 1;
  if (t < AMBIENT_OPEN_S + AMBIENT_HOLD_S + AMBIENT_CLOSE_S) {
    return 1 - easeInOut((t - AMBIENT_OPEN_S - AMBIENT_HOLD_S) / AMBIENT_CLOSE_S);
  }
  return 0;
}

applyProgress(0);

function tick(now) {
  if (state.hovering && !state.dragging && !state.manualControl) {
    const elapsed = Math.max(0, (now - state.hoverStart) / 1000);
    applyProgress(ambientProgress(elapsed));
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('resize', () => applyProgress(state.progress));
