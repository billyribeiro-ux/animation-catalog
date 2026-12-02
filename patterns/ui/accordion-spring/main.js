/**
 * Accordion with a springy open.
 *
 * Each item is driven by a closed-form damped harmonic spring evaluated directly against
 * wall-clock timestamps, so expanding an item genuinely overshoots its natural height, bounces
 * back into resting alignment, and spins the toggle icon with matching elasticity regardless of
 * frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STIFFNESS = 14.5; // spring stiffness k (higher snaps faster)
const DAMPING = 2.55; // damping coefficient c (lower gives larger overshoot)
const MASS = 1.0; // spring mass m
const CONTENT_LAG = 26; // extra pixels content rides along the spring overshoot
const ICON_ROTATION = 135; // degrees the plus icon turns when open (overshoots past this)
// ---------------------------------------------------------------------------------------------

const omega0 = Math.sqrt(STIFFNESS / MASS);
const zeta = DAMPING / (2 * Math.sqrt(STIFFNESS * MASS));
const omegaD = omega0 * Math.sqrt(Math.max(0.0001, 1 - zeta * zeta));

function evaluateSpring(x0, v0, target, t) {
  if (t <= 0) return { x: x0, v: v0 };
  const a = x0 - target;
  const b = (v0 + zeta * omega0 * a) / omegaD;
  const decay = Math.exp(-zeta * omega0 * t);
  const cos = Math.cos(omegaD * t);
  const sin = Math.sin(omegaD * t);
  const x = target + decay * (a * cos + b * sin);
  const v = decay * ((b * omegaD - zeta * omega0 * a) * cos - (a * omegaD + zeta * omega0 * b) * sin);
  return { x, v };
}

const items = [...document.querySelectorAll('[data-item]')].map((el, index) => {
  const open = index === 0;
  return {
    el,
    trigger: el.querySelector('[data-trigger]'),
    clip: el.querySelector('[data-clip]'),
    inner: el.querySelector('[data-inner]'),
    plus: el.querySelector('[data-plus]'),
    open,
    target: open ? 1 : 0,
    x0: open ? 1 : 0,
    v0: 0,
    x: open ? 1 : 0,
    v: 0,
    startTime: performance.now(),
    naturalHeight: 0,
  };
});

function measureHeights() {
  items.forEach((item) => {
    item.naturalHeight = item.inner.scrollHeight + 12;
  });
}

function renderItem(item) {
  const heightPx = Math.max(0, item.x * item.naturalHeight);
  item.clip.style.height = `${heightPx.toFixed(1)}px`;

  // Content gently rides the overshoot and fades cleanly on collapse
  const overshootOffset = (item.x - 1) * CONTENT_LAG;
  const opacity = Math.max(0, Math.min(1, item.x * 1.25));
  gsap.set(item.inner, { y: item.open ? overshootOffset : (1 - item.x) * -12, opacity });

  // Icon rotates with the same spring value, visibly overshooting past 135 deg
  gsap.set(item.plus, { rotation: item.x * ICON_ROTATION });
}

function setItemOpen(item, shouldOpen) {
  const now = performance.now();
  const elapsed = (now - item.startTime) / 1000;
  const current = evaluateSpring(item.x0, item.v0, item.target, elapsed);
  item.x0 = current.x;
  item.v0 = current.v;
  item.target = shouldOpen ? 1 : 0;
  item.open = shouldOpen;
  item.startTime = now;
  item.el.classList.toggle('is-open', shouldOpen);
  item.trigger.setAttribute('aria-expanded', String(shouldOpen));
}

function tick() {
  const now = performance.now();
  items.forEach((item) => {
    const elapsed = (now - item.startTime) / 1000;
    const { x, v } = evaluateSpring(item.x0, item.v0, item.target, elapsed);
    if (Math.abs(x - item.target) < 0.0008 && Math.abs(v) < 0.002) {
      item.x = item.target;
      item.v = 0;
    } else {
      item.x = x;
      item.v = v;
    }
    renderItem(item);
  });
}

items.forEach((item) => {
  item.trigger.addEventListener('click', () => {
    const opening = !item.open;
    items.forEach((other) => {
      if (other !== item && other.open) setItemOpen(other, false);
    });
    setItemOpen(item, opening);
  });
});

measureHeights();
items.forEach(renderItem);

window.addEventListener('resize', () => {
  measureHeights();
  items.forEach(renderItem);
});

gsap.ticker.add(tick);
