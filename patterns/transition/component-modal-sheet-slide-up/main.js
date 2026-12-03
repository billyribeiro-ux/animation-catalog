/**
 * Bottom sheet with a spring: integrates a damped harmonic spring (STIFFNESS, DAMPING, MASS)
 * in fixed wall-clock sub-steps so the sheet slides up from below the viewport, overshoots
 * its resting position slightly, and settles smoothly into place while interior rows stagger in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STIFFNESS = 11; // spring constant k (higher = snappier rise)
const DAMPING = 5.4; // damping coefficient c (lower = livelier overshoot)
const MASS = 2.0; // virtual mass of the sheet
const OVERSHOOT_SKIRT = 44; // px extra apron below the sheet so upward overshoot never exposes a gap
const DIM_DURATION = 1.25; // seconds for the backdrop scrim to fade in
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-sheet-layer]');
const dim = document.querySelector('[data-sheet-dim]');
const sheet = document.querySelector('[data-sheet]');
const items = [...document.querySelectorAll('[data-sheet-item]')];
const openBtn = document.querySelector('[data-open-sheet]');
const closeBtns = [...document.querySelectorAll('[data-close-sheet]')];

// Extend the bottom skirt cleanly so upward spring overshoot stays anchored to the bottom edge.
sheet.style.bottom = `${-OVERSHOOT_SKIRT}px`;
sheet.style.paddingBottom = `${34 + OVERSHOOT_SKIRT}px`;

let open = false;
let sheetHeight = 520;
let y = 560; // current offset in px (0 = resting open, sheetHeight + 40 = closed offscreen)
let vy = 0;
let targetY = 560;
let animating = false;
let lastTime = 0;

function measure() {
  sheetHeight = Math.max(360, sheet.offsetHeight);
  if (!open && !animating) {
    y = sheetHeight + 40;
    targetY = y;
    applySheet();
  }
}

function applySheet() {
  sheet.style.transform = `translate3d(-50%, ${y.toFixed(2)}px, 0)`;
}

gsap.set(layer, { autoAlpha: 0 });
gsap.set(dim, { opacity: 0 });
gsap.set(items, { opacity: 0, y: 24 });
measure();

function tick(now) {
  if (!animating) return;
  const elapsed = Math.min(0.15, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Fixed sub-steps keep spring integration stable even under slow software rendering.
  const step = 1 / 120;
  let remaining = elapsed;
  while (remaining > 0) {
    const dt = Math.min(step, remaining);
    const force = -STIFFNESS * (y - targetY) - DAMPING * vy;
    vy += (force / MASS) * dt;
    y += vy * dt;
    remaining -= dt;
  }

  applySheet();

  if (Math.abs(y - targetY) < 0.35 && Math.abs(vy) < 1.2) {
    y = targetY;
    vy = 0;
    applySheet();
    animating = false;
    if (!open) {
      gsap.set(layer, { autoAlpha: 0 });
      layer.classList.remove('is-open');
      layer.setAttribute('aria-hidden', 'true');
    }
    return;
  }
  requestAnimationFrame(tick);
}

function startSpring(nextTarget) {
  targetY = nextTarget;
  if (!animating) {
    animating = true;
    lastTime = performance.now();
    requestAnimationFrame(tick);
  }
}

function openSheet() {
  if (open) return;
  open = true;
  measure();
  layer.classList.add('is-open');
  layer.setAttribute('aria-hidden', 'false');
  gsap.set(layer, { autoAlpha: 1 });
  gsap.killTweensOf([dim, items]);
  gsap.to(dim, { opacity: 1, duration: DIM_DURATION, ease: 'power2.out' });
  gsap.fromTo(
    items,
    { opacity: 0, y: 26 },
    { opacity: 1, y: 0, duration: 0.75, stagger: 0.14, delay: 0.5, ease: 'power2.out' }
  );
  startSpring(0);
}

function closeSheet() {
  if (!open) return;
  open = false;
  gsap.killTweensOf([dim, items]);
  gsap.to(dim, { opacity: 0, duration: DIM_DURATION * 0.75, ease: 'power2.in' });
  gsap.to(items, { opacity: 0, y: 14, duration: 0.35, ease: 'power2.in' });
  startSpring(sheetHeight + 40);
}

openBtn.addEventListener('click', openSheet);
dim.addEventListener('click', closeSheet);
closeBtns.forEach((btn) => btn.addEventListener('click', closeSheet));
window.addEventListener('resize', measure);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSheet();
});
