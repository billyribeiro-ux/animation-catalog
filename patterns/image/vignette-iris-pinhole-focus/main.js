/**
 * Vignette Iris Pinhole Focus.
 *
 * Expands a centered circular clip-path from a tight darkroom pinhole to the full frame
 * diagonal while simultaneously clearing Gaussian soft-focus blur and relaxing scale.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_RADIUS_PX = 82; // starting pinhole radius in pixels
const MAX_BLUR_PX = 14; // initial soft-focus blur inside the pinhole
const START_SCALE = 1.14; // subtle focal breathing zoom at tight pinhole
const SCRUB = 0.55; // seconds the aperture lags behind scroll
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const mask = document.querySelector('[data-mask]');
const img = document.querySelector('[data-img]');
const ring = document.querySelector('[data-ring]');
const cross = document.querySelector('[data-cross]');
const fstopEl = document.querySelector('[data-fstop]');
const blurEl = document.querySelector('[data-blur]');
const irisEl = document.querySelector('[data-iris]');

const state = { progress: 0 };
let maxRadius = 800;

function measure() {
  const rect = box.getBoundingClientRect();
  // Half diagonal covers the entire gallery frame cleanly from center
  maxRadius = Math.hypot(rect.width * 0.5, rect.height * 0.5) + 4;
  apply(state.progress);
}

function apply(p) {
  // Smooth ease-in-out curve for aperture opening, steeper blur clear near the end
  const open = p * p * (3 - 2 * p);
  const radius = MIN_RADIUS_PX + (maxRadius - MIN_RADIUS_PX) * open;
  const blur = MAX_BLUR_PX * Math.pow(1 - p, 1.45);
  const scale = 1 + (START_SCALE - 1) * (1 - open);

  mask.style.clipPath = `circle(${radius.toFixed(1)}px at 50% 50%)`;
  img.style.filter = `blur(${blur.toFixed(2)}px) brightness(${(0.86 + 0.14 * open).toFixed(3)})`;
  img.style.transform = `scale(${scale.toFixed(4)})`;

  const diameter = radius * 2;
  ring.style.width = `${diameter.toFixed(1)}px`;
  ring.style.height = `${diameter.toFixed(1)}px`;
  ring.style.opacity = String(Math.max(0, 1 - Math.max(0, p - 0.72) / 0.28).toFixed(3));
  cross.style.opacity = String(Math.max(0.08, 1 - p * 0.92).toFixed(3));

  // Optical telemetry
  const fstop = 22 * Math.pow(1.4 / 22, open);
  fstopEl.textContent = `f/${fstop < 10 ? fstop.toFixed(1) : Math.round(fstop)}`;
  blurEl.textContent = `${blur.toFixed(1)} px`;
  irisEl.textContent = `${Math.round(14 + open * 86)}%`;
}

new ResizeObserver(measure).observe(box);
measure();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: () => apply(state.progress),
  },
  0,
);
