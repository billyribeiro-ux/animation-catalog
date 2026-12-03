/**
 * Framed mat border expand: a museum gallery mat opens smoothly outward on scroll via a
 * scrubbed inset clip-path and synchronized bevel frame until the photograph fills the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the mat opening lags behind scroll
const MAT_TOP = 16; // initial top mat inset (%)
const MAT_BOTTOM = 24; // initial bottom mat inset (%) to leave room for the plaque
const MAT_SIDE = 24; // initial left/right mat inset (%)
const START_SCALE = 1.16; // initial image scale inside the tight mat
const END_SCALE = 1.0; // final settled image scale at full bleed
// ---------------------------------------------------------------------------------------------

const photoLayer = document.querySelector('[data-photo-layer]');
const photo = document.querySelector('[data-photo]');
const bevel = document.querySelector('[data-bevel]');
const scrim = document.querySelector('[data-scrim]');
const plaque = document.querySelector('[data-plaque]');
const topBar = document.querySelector('[data-top]');
const bleedCaption = document.querySelector('[data-bleed-caption]');
const apertureLabel = document.querySelector('[data-aperture]');

const state = { progress: 0 };

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function apply(raw) {
  const p = Math.max(0, Math.min(1, raw));
  const open = easeInOutCubic(p);

  const top = MAT_TOP * (1 - open);
  const bottom = MAT_BOTTOM * (1 - open);
  const side = MAT_SIDE * (1 - open);

  photoLayer.style.clipPath = `inset(${top.toFixed(3)}% ${side.toFixed(3)}% ${bottom.toFixed(3)}% ${side.toFixed(3)}%)`;

  bevel.style.top = `${top.toFixed(3)}%`;
  bevel.style.bottom = `${bottom.toFixed(3)}%`;
  bevel.style.left = `${side.toFixed(3)}%`;
  bevel.style.right = `${side.toFixed(3)}%`;
  bevel.style.opacity = String(Math.max(0, 1 - open * 1.18));

  const scale = START_SCALE + (END_SCALE - START_SCALE) * open;
  photo.style.transform = `scale(${scale.toFixed(4)})`;

  const plaqueFade = Math.max(0, 1 - p * 2.2);
  plaque.style.opacity = String(plaqueFade);
  plaque.style.transform = `translate(-50%, ${(p * 36).toFixed(1)}px)`;

  const topFade = Math.max(0, 1 - p * 1.45);
  topBar.style.opacity = String(topFade);

  const bleedIn = Math.max(0, Math.min(1, (p - 0.58) / 0.36));
  scrim.style.opacity = String(bleedIn);
  bleedCaption.style.opacity = String(bleedIn);
  bleedCaption.style.transform = `translateY(${((1 - bleedIn) * 18).toFixed(1)}px)`;

  const visibleShare = Math.round(((100 - side * 2) * (100 - top - bottom)) / 100);
  apertureLabel.textContent = `Mat Aperture ${visibleShare}%`;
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
