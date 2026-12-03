/**
 * Proximity gallery magnify neighbors.
 *
 * Measures Euclidean distance from the pointer to each thumbnail's resting center. Cards
 * near the pointer scale up along a Gaussian falloff curve, elevate in stacking order,
 * brighten their image, and gently push surrounding neighbors outward so the magnified
 * cluster reads cleanly without crowding.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 280; // px radial falloff distance across the gallery grid
const MAX_SCALE = 0.36; // additional scale at peak proximity (1.36x)
const REPEL = 26; // px gentle radial offset applied to neighboring cards
const SMOOTH = 11; // exponential smoothing rate (1/s)
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const readout = document.querySelector('[data-readout]');

const cards = [...field.querySelectorAll('[data-card]')].map((el) => ({
  el,
  img: el.querySelector('img'),
  title: el.querySelector('span').textContent.toUpperCase(),
  cx: 0,
  cy: 0,
  scale: 1,
  targetScale: 1,
  ox: 0,
  oy: 0,
  targetOx: 0,
  targetOy: 0,
  prox: 0,
  targetProx: 0,
}));

const pointer = { x: 0, y: 0, active: false };

function measure() {
  for (const card of cards) {
    card.el.style.transform = 'none';
  }
  for (const card of cards) {
    const rect = card.el.getBoundingClientRect();
    card.cx = rect.left + rect.width * 0.5;
    card.cy = rect.top + rect.height * 0.5;
  }
}

function updateTargets() {
  let peak = 0;
  let peakTitle = '';
  for (const card of cards) {
    if (!pointer.active) {
      card.targetProx = 0;
      card.targetScale = 1;
      card.targetOx = 0;
      card.targetOy = 0;
      continue;
    }
    const dx = card.cx - pointer.x;
    const dy = card.cy - pointer.y;
    const dist = Math.hypot(dx, dy);
    const prox = Math.exp(-((dist / RADIUS) ** 2));
    card.targetProx = prox;
    card.targetScale = 1 + MAX_SCALE * prox;

    // Gentle outward displacement peaking on mid-distance neighbors
    const repelWeight = prox * (1 - prox) * 3.6;
    const inv = dist > 1 ? 1 / dist : 0;
    card.targetOx = dx * inv * REPEL * repelWeight;
    card.targetOy = dy * inv * REPEL * repelWeight;

    if (prox > peak) {
      peak = prox;
      peakTitle = card.title;
    }
  }
  readout.textContent = pointer.active && peak > 0.05
    ? `${peakTitle} · ${(1 + MAX_SCALE * peak).toFixed(2)}×`
    : '1.00×';
}

field.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  updateTargets();
});

field.addEventListener('pointerleave', () => {
  pointer.active = false;
  updateTargets();
});

window.addEventListener('resize', measure);
measure();

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-SMOOTH * dt);

  for (const card of cards) {
    card.prox += (card.targetProx - card.prox) * alpha;
    card.scale += (card.targetScale - card.scale) * alpha;
    card.ox += (card.targetOx - card.ox) * alpha;
    card.oy += (card.targetOy - card.oy) * alpha;

    const p = card.prox;
    card.el.style.zIndex = String(1 + Math.round(p * 30));
    card.el.style.transform = `translate3d(${card.ox.toFixed(2)}px, ${card.oy.toFixed(2)}px, 0) scale(${card.scale.toFixed(4)})`;
    card.el.style.borderColor = `rgba(226, 180, 109, ${(0.12 + 0.78 * p).toFixed(3)})`;
    card.el.style.boxShadow = `0 ${Math.round(10 + 26 * p)}px ${Math.round(24 + 34 * p)}px rgba(0, 0, 0, ${(0.42 + 0.36 * p).toFixed(3)}), 0 0 ${Math.round(28 * p)}px rgba(226, 180, 109, ${(0.24 * p).toFixed(3)})`;
    card.img.style.filter = `brightness(${(0.72 + 0.38 * p).toFixed(3)}) saturate(${(0.9 + 0.25 * p).toFixed(3)})`;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
