/**
 * Magnetic button cluster.
 *
 * Each button measures its home center against the live pointer. Inside RADIUS, a smooth
 * falloff curve pulls the shell toward the pointer and shifts its inner label slightly
 * further, while a damped harmonic spring handles both attraction and snap-back on leave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 280; // px distance from button home center where attraction begins
const MAX_PULL = 26; // px maximum shell displacement toward pointer
const INNER_RATIO = 0.42; // extra inner label parallax ratio relative to shell pull
const STIFFNESS = 190; // spring stiffness for pull and return
const DAMPING = 17; // spring damping coefficient
const RING_LERP = 0.22; // smoothing factor for the visual proximity field ring
// ---------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-zone]');
const ring = document.querySelector('[data-ring]');
const telemetry = document.querySelector('[data-telemetry]');

const items = [...document.querySelectorAll('[data-magnetic]')].map((el) => ({
  el,
  inner: el.querySelector('[data-inner]'),
  slot: el.parentElement,
  homeX: 0,
  homeY: 0,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  tx: 0,
  ty: 0,
  active: false,
}));

const pointer = { x: 0, y: 0, active: false };
const ringPos = { x: 0, y: 0, alpha: 0 };
let zoneRect = zone.getBoundingClientRect();

function measure() {
  zoneRect = zone.getBoundingClientRect();
  for (const item of items) {
    const rect = item.slot.getBoundingClientRect();
    item.homeX = rect.left + rect.width * 0.5;
    item.homeY = rect.top + rect.height * 0.5;
  }
}

measure();
window.addEventListener('resize', measure);

zone.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  if (!pointer.active) {
    ringPos.x = pointer.x - zoneRect.left;
    ringPos.y = pointer.y - zoneRect.top;
  }
  pointer.active = true;
});

zone.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const elapsed = Math.min(0.12, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Sub-step integration keeps the spring crisp even under low-fps software rendering.
  const steps = Math.max(1, Math.ceil(elapsed / 0.016));
  const dt = elapsed / steps;

  let strongest = 0;

  for (const item of items) {
    if (pointer.active) {
      const dx = pointer.x - item.homeX;
      const dy = pointer.y - item.homeY;
      const dist = Math.hypot(dx, dy);
      if (dist < RADIUS && dist > 0.001) {
        const strength = 1 - dist / RADIUS;
        const eased = strength * (2 - strength);
        const pull = Math.min(MAX_PULL, dist * 0.42) * eased;
        item.tx = (dx / dist) * pull;
        item.ty = (dy / dist) * pull;
        item.active = strength > 0.14;
      } else {
        item.tx = 0;
        item.ty = 0;
        item.active = false;
      }
    } else {
      item.tx = 0;
      item.ty = 0;
      item.active = false;
    }

    for (let s = 0; s < steps; s++) {
      const ax = (item.tx - item.x) * STIFFNESS - item.vx * DAMPING;
      const ay = (item.ty - item.y) * STIFFNESS - item.vy * DAMPING;
      item.vx += ax * dt;
      item.vy += ay * dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
    }

    const disp = Math.hypot(item.x, item.y);
    if (disp > strongest) strongest = disp;

    item.el.classList.toggle('is-pulled', item.active);
    gsap.set(item.el, { x: item.x, y: item.y });
    gsap.set(item.inner, { x: item.x * INNER_RATIO, y: item.y * INNER_RATIO });
  }

  const targetAlpha = pointer.active ? 1 : 0;
  ringPos.alpha += (targetAlpha - ringPos.alpha) * Math.min(1, elapsed * 10);
  if (pointer.active) {
    const localX = pointer.x - zoneRect.left;
    const localY = pointer.y - zoneRect.top;
    const mix = 1 - Math.pow(1 - RING_LERP, elapsed * 60);
    ringPos.x += (localX - ringPos.x) * mix;
    ringPos.y += (localY - ringPos.y) * mix;
  }
  gsap.set(ring, { x: ringPos.x, y: ringPos.y, opacity: ringPos.alpha });

  const state = pointer.active ? 'ENGAGED' : 'IDLE';
  telemetry.textContent = `PULL ${strongest.toFixed(1).padStart(4, '0')} PX · ${state}`;
});
