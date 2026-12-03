/**
 * Arch portal mask zoom: a tall architectural arch clip-path expands from the center of the
 * viewport to full bleed on scroll while the photograph inside settles smoothly in scale.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the portal lags behind scroll
const ARCH_SIDE_INSET = 34; // initial left and right inset (%) forming the tall arch
const ARCH_TOP_INSET = 10; // initial top inset (%)
const ARCH_BOTTOM_INSET = 8; // initial bottom inset (%)
const START_SCALE = 1.28; // inner photograph scale inside the narrow portal
const END_SCALE = 1.0; // final settled photograph scale at full bleed
// ---------------------------------------------------------------------------------------------

const portal = document.querySelector('[data-portal]');
const photo = document.querySelector('[data-photo]');
const outline = document.querySelector('[data-outline]');
const scrim = document.querySelector('[data-scrim]');
const leftFlank = document.querySelector('[data-left]');
const rightFlank = document.querySelector('[data-right]');
const arrival = document.querySelector('[data-arrival]');
const zoomReadout = document.querySelector('[data-zoom-readout]');

const state = { progress: 0 };

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function apply(raw) {
  const p = Math.max(0, Math.min(1, raw));
  const open = easeInOutQuad(p);

  const side = ARCH_SIDE_INSET * (1 - open);
  const top = ARCH_TOP_INSET * (1 - open);
  const bottom = ARCH_BOTTOM_INSET * (1 - open);

  // Arch crown radius shrinks smoothly from a full semicircular arch to square corners
  const archWidthPx = Math.max(0, window.innerWidth * ((100 - side * 2) / 100));
  const crownCurve = Math.max(0, 1 - Math.pow(p, 1.35));
  const radiusPx = Math.round((archWidthPx * 0.5) * crownCurve);

  portal.style.clipPath = `inset(${top.toFixed(3)}% ${side.toFixed(3)}% ${bottom.toFixed(3)}% ${side.toFixed(3)}% round ${radiusPx}px ${radiusPx}px 0px 0px)`;

  outline.style.top = `calc(${top.toFixed(3)}% - 12px)`;
  outline.style.bottom = `calc(${bottom.toFixed(3)}% - 12px)`;
  outline.style.left = `calc(${side.toFixed(3)}% - 12px)`;
  outline.style.right = `calc(${side.toFixed(3)}% - 12px)`;
  outline.style.borderRadius = `${radiusPx + 12}px ${radiusPx + 12}px 0px 0px`;
  outline.style.opacity = String(Math.max(0, 1 - open * 1.25));

  const scale = START_SCALE + (END_SCALE - START_SCALE) * open;
  photo.style.transform = `scale(${scale.toFixed(4)})`;

  const flankOpacity = Math.max(0, 1 - p * 2.1);
  const drift = p * 72;
  leftFlank.style.opacity = String(flankOpacity);
  leftFlank.style.transform = `translate(${(-drift).toFixed(1)}px, -50%)`;
  rightFlank.style.opacity = String(flankOpacity);
  rightFlank.style.transform = `translate(${drift.toFixed(1)}px, -50%)`;

  const arrive = Math.max(0, Math.min(1, (p - 0.62) / 0.34));
  scrim.style.opacity = String(arrive);
  arrival.style.opacity = String(arrive);
  arrival.style.transform = `translateY(${((1 - arrive) * 20).toFixed(1)}px)`;

  zoomReadout.textContent = `Scale ${scale.toFixed(2)}\u00d7`;
}

gsap.set(photo, { scale: START_SCALE });
apply(0);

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
  0
);

window.addEventListener('resize', () => apply(state.progress));
