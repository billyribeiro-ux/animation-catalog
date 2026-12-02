/**
 * Hover proximity rise.
 *
 * Moving the pointer across a horizontal shelf elevates each specimen card by a Gaussian
 * function of its horizontal distance to the cursor. Cards rise smoothly with deepening
 * elevation shadows, subtle scale lift, and a live millimeter readout while a marker glides
 * along the baseline rule beneath the peak.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_RISE = 112; // px peak vertical lift directly beneath the pointer
const INFLUENCE_RADIUS = 230; // px Gaussian width controlling how many neighbors rise together
const MAX_SCALE = 1.06; // subtle scale boost at the peak of the proximity wave
const RISE_SPEED = 9; // exponential smoothing rate for card elevation and wave travel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-target]');
const marker = document.querySelector('[data-marker]');
const items = [...document.querySelectorAll('[data-item]')].map((el) => ({
  el,
  bar: el.querySelector('[data-bar]'),
  elev: el.querySelector('[data-elev]'),
  cx: 0,
  current: 0,
  target: 0,
}));

const pointer = {
  inside: false,
  x: 0,
  smoothX: 0,
  markerAlpha: 0,
};

function measureCenters() {
  const stageRect = stage.getBoundingClientRect();
  items.forEach((item) => {
    item.cx = item.el.offsetLeft + item.el.offsetWidth * 0.5;
  });
  if (!pointer.inside) {
    pointer.x = stageRect.width * 0.5;
    pointer.smoothX = pointer.x;
  }
}

function updateFromEvent(event) {
  const rect = stage.getBoundingClientRect();
  pointer.x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
  if (!pointer.inside) {
    pointer.inside = true;
    pointer.smoothX = pointer.x;
  }
}

stage.addEventListener('pointerenter', updateFromEvent);
stage.addEventListener('pointermove', updateFromEvent);
stage.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

measureCenters();
window.addEventListener('resize', measureCenters);

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const alpha = 1 - Math.exp(-RISE_SPEED * dt);
  pointer.smoothX += (pointer.x - pointer.smoothX) * alpha;
  pointer.markerAlpha += ((pointer.inside ? 1 : 0) - pointer.markerAlpha) * alpha;

  gsap.set(marker, {
    x: pointer.smoothX - 4.5,
    opacity: pointer.markerAlpha,
  });

  items.forEach((item) => {
    if (pointer.inside) {
      const dx = item.cx - pointer.x;
      item.target = Math.exp(-((dx / INFLUENCE_RADIUS) ** 2));
    } else {
      item.target = 0;
    }

    item.current += (item.target - item.current) * alpha;
    const f = item.current;
    const rise = f * MAX_RISE;

    gsap.set(item.el, {
      y: -rise,
      scale: 1 + (MAX_SCALE - 1) * f,
      zIndex: Math.round(1 + f * 10),
    });
    gsap.set(item.bar, { scaleX: f });

    const shadowY = Math.round(6 + f * 30);
    const shadowBlur = Math.round(16 + f * 36);
    const shadowAlpha = (0.06 + f * 0.16).toFixed(3);
    item.el.style.boxShadow = `0 ${shadowY}px ${shadowBlur}px rgba(21, 20, 18, ${shadowAlpha})`;
    item.el.style.borderColor = f > 0.35
      ? `rgba(31, 90, 76, ${(0.25 + f * 0.55).toFixed(2)})`
      : 'rgba(21, 20, 18, 0.12)';
    item.elev.textContent = `+${String(Math.round(rise)).padStart(2, '0')}`;
  });
});
