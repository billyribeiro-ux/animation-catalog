/**
 * Proximity nav underline neighbors.
 *
 * Measures horizontal distance from the pointer to each navigation link and maps it through
 * a Gaussian falloff curve. Links near the pointer lift their underlines, thicken them,
 * and tint toward the accent color while neighboring links rise proportionally.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 240; // px horizontal falloff radius across neighboring links
const MAX_LIFT = 22; // px vertical lift of the underline at peak proximity
const MAX_LABEL_LIFT = 10; // px subtle lift of the link text itself
const MAX_THICKNESS = 2.8; // scaleY multiplier on the underline at peak proximity
const SMOOTH = 12; // exponential smoothing rate (1/s)
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const readout = document.querySelector('[data-readout]');
const items = [...field.querySelectorAll('[data-item]')].map((el) => ({
  el,
  label: el.querySelector('[data-label]'),
  index: el.querySelector('[data-index]'),
  bar: el.querySelector('[data-bar]'),
  glow: el.querySelector('[data-glow]'),
  name: el.querySelector('[data-label]').textContent.toUpperCase(),
  centerX: 0,
  value: 0,
  target: 0,
}));

const pointer = { x: 0, active: false };

function measure() {
  for (const item of items) {
    const rect = item.el.getBoundingClientRect();
    item.centerX = rect.left + rect.width * 0.5;
  }
}

function updateTargets() {
  let best = null;
  let bestVal = 0.08;
  for (const item of items) {
    if (!pointer.active) {
      item.target = 0;
      continue;
    }
    const dx = pointer.x - item.centerX;
    const prox = Math.exp(-((dx / RADIUS) ** 2));
    item.target = prox;
    if (prox > bestVal) {
      bestVal = prox;
      best = item;
    }
  }
  readout.textContent = best ? `${best.name} · ${Math.round(bestVal * 100)}%` : 'REST';
}

field.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.active = true;
  updateTargets();
});

field.addEventListener('pointerleave', () => {
  pointer.active = false;
  updateTargets();
});

for (const item of items) {
  item.el.addEventListener('click', (event) => event.preventDefault());
}

window.addEventListener('resize', measure);
measure();

function mix(a, b, t) {
  return Math.round(a + (b - a) * t);
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-SMOOTH * dt);

  for (const item of items) {
    item.value += (item.target - item.value) * alpha;
    const p = item.value;

    const barLift = -MAX_LIFT * p;
    const barScaleY = 1 + (MAX_THICKNESS - 1) * p;
    const barScaleX = 0.68 + 0.32 * p;
    const r = mix(38, 217, p);
    const g = mix(36, 72, p);
    const b = mix(32, 31, p);
    const barAlpha = 0.24 + 0.76 * p;

    item.bar.style.transform = `translate3d(0, ${barLift.toFixed(2)}px, 0) scale(${barScaleX.toFixed(3)}, ${barScaleY.toFixed(3)})`;
    item.bar.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${barAlpha.toFixed(3)})`;
    item.bar.style.boxShadow = p > 0.05 ? `0 8px ${Math.round(18 * p)}px rgba(217, 72, 31, ${(0.38 * p).toFixed(3)})` : 'none';

    const labelLift = -MAX_LABEL_LIFT * p;
    const labelScale = 1 + 0.08 * p;
    item.label.style.transform = `translate3d(0, ${labelLift.toFixed(2)}px, 0) scale(${labelScale.toFixed(3)})`;
    item.label.style.color = `rgb(${mix(44, 217, p * 0.88)}, ${mix(42, 72, p * 0.88)}, ${mix(38, 31, p * 0.88)})`;

    item.index.style.transform = `translate3d(0, ${(-MAX_LABEL_LIFT * 0.75 * p).toFixed(2)}px, 0)`;
    item.index.style.color = `rgb(${mix(139, 217, p)}, ${mix(132, 72, p)}, ${mix(120, 31, p)})`;
    item.glow.style.opacity = (p * 0.95).toFixed(3);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
