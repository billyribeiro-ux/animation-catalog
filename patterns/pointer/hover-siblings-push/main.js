/**
 * Hover siblings push.
 *
 * Hovering any card in a grid turns it into a radial repulsion source: every sibling card
 * recoils outward along the vector away from the hovered item with smooth distance falloff,
 * subtle counter-rotation, and slight scale recession, while moving the pointer inside the
 * hovered card shifts the repulsion center live.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH_STRENGTH = 42; // px peak radial displacement for immediate neighbors
const FALLOFF_RADIUS = 380; // px distance over which radial repulsion decays
const ACTIVE_SCALE = 1.08; // scale lift of the hovered card
const SIBLING_SCALE = 0.94; // minimum scale of pushed sibling cards
const POINTER_BIAS = 72; // px shift of the repulsion center as pointer moves inside hovered card
const MAX_ROTATION = 4.5; // degrees subtle outward tilt on pushed diagonal siblings
const SMOOTH_SPEED = 6.2; // exponential smoothing rate for push motion
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const statusEl = document.querySelector('[data-status]');
const cards = [...document.querySelectorAll('[data-card]')].map((el, index) => ({
  el,
  index,
  title: el.querySelector('strong').textContent,
  cx: 0,
  cy: 0,
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  opacity: 1,
  tx: 0,
  ty: 0,
  tScale: 1,
  tRotation: 0,
  tOpacity: 1,
}));

const state = {
  active: -1,
  normX: 0,
  normY: 0,
};

function measureRestCenters() {
  // offsetLeft / offsetTop read layout coordinates unaffected by CSS transforms.
  cards.forEach((card) => {
    card.cx = card.el.offsetLeft + card.el.offsetWidth * 0.5;
    card.cy = card.el.offsetTop + card.el.offsetHeight * 0.5;
  });
}

function updateTargets() {
  if (state.active < 0) {
    statusEl.textContent = '08 Printed Plates · Radial Repulsion';
    cards.forEach((card) => {
      card.el.classList.remove('is-active');
      card.tx = 0;
      card.ty = 0;
      card.tScale = 1;
      card.tRotation = 0;
      card.tOpacity = 1;
    });
    return;
  }

  const originCard = cards[state.active];
  const originX = originCard.cx + state.normX * POINTER_BIAS;
  const originY = originCard.cy + state.normY * POINTER_BIAS;
  statusEl.textContent = `Active 0${state.active + 1} · ${originCard.title.toUpperCase()}`;

  cards.forEach((card) => {
    const isActive = card.index === state.active;
    card.el.classList.toggle('is-active', isActive);

    if (isActive) {
      card.tx = state.normX * 12;
      card.ty = state.normY * 10;
      card.tScale = ACTIVE_SCALE;
      card.tRotation = state.normX * 1.8;
      card.tOpacity = 1;
      return;
    }

    const dx = card.cx - originX;
    const dy = card.cy - originY;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;

    // Smooth inverse-distance falloff so immediate neighbors recoil strongly and far ones yield gently.
    const falloff = FALLOFF_RADIUS / (dist + FALLOFF_RADIUS * 0.35);
    const clamped = Math.min(1, falloff);

    card.tx = ux * PUSH_STRENGTH * clamped;
    card.ty = uy * PUSH_STRENGTH * clamped;
    card.tScale = 1 - (1 - SIBLING_SCALE) * clamped;
    card.tRotation = ux * uy * MAX_ROTATION * clamped * 2;
    card.tOpacity = 0.62 + 0.24 * (1 - clamped);
  });
}

function updatePointer(event, card) {
  const rect = card.el.getBoundingClientRect();
  state.normX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
  state.normY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
}

cards.forEach((card) => {
  card.el.addEventListener('pointerenter', (event) => {
    state.active = card.index;
    updatePointer(event, card);
    updateTargets();
  });

  card.el.addEventListener('pointermove', (event) => {
    if (state.active !== card.index) state.active = card.index;
    updatePointer(event, card);
    updateTargets();
  });
});

grid.addEventListener('pointerleave', () => {
  state.active = -1;
  state.normX = 0;
  state.normY = 0;
  updateTargets();
});

measureRestCenters();
window.addEventListener('resize', () => {
  measureRestCenters();
  updateTargets();
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const alpha = 1 - Math.exp(-SMOOTH_SPEED * dt);

  cards.forEach((card) => {
    card.x += (card.tx - card.x) * alpha;
    card.y += (card.ty - card.y) * alpha;
    card.scale += (card.tScale - card.scale) * alpha;
    card.rotation += (card.tRotation - card.rotation) * alpha;
    card.opacity += (card.tOpacity - card.opacity) * alpha;

    gsap.set(card.el, {
      x: card.x,
      y: card.y,
      scale: card.scale,
      rotation: card.rotation,
      opacity: card.opacity,
    });
  });
});
