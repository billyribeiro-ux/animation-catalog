/**
 * Vignette iris aperture: a scroll-scrubbed circular clip-path expands from a pinhole
 * to cover the viewport half-diagonal while the photograph eases through a subtle lens-breath
 * scale settle and the optical reticle ring tracks the opening edge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the aperture lags behind scroll
const PINHOLE_RATIO = 0.11; // initial iris radius as fraction of viewport half-diagonal
const FINAL_RATIO = 1.04; // full-frame radius multiplier (>1 clears corners cleanly)
const INITIAL_SCALE = 1.24; // tight lens magnification inside the pinhole
const BREATH_SCALE = 1.045; // subtle mid-opening optical breath scale
const FSTOPS = [22, 16, 11, 8, 5.6, 4, 2.8, 2, 1.4];
// ---------------------------------------------------------------------------------------------

const mask = document.querySelector('[data-mask]');
const photo = document.querySelector('[data-photo]');
const ring = document.querySelector('[data-ring]');
const vignette = document.querySelector('[data-vignette]');
const crosshair = document.querySelector('[data-crosshair]');
const fstopEl = document.querySelector('[data-fstop]');
const percentEl = document.querySelector('[data-percent]');

const state = { t: 0 };

function halfDiagonal() {
  return Math.hypot(window.innerWidth / 2, window.innerHeight / 2);
}

function applyAperture(progress) {
  const eased = progress < 0.5
    ? 2 * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 2) / 2;

  const diag = halfDiagonal();
  const radius = diag * (PINHOLE_RATIO + (FINAL_RATIO - PINHOLE_RATIO) * eased);

  // Lens-breath curve: starts zoomed in, eases toward 1.0 with a gentle optical breath settle
  const breath = Math.sin(progress * Math.PI) * (BREATH_SCALE - 1);
  const scale = INITIAL_SCALE + (1 - INITIAL_SCALE) * Math.pow(progress, 0.72) + breath;
  const blur = Math.max(0, (1 - progress * 1.45) * 3.5);

  mask.style.clipPath = `circle(${radius.toFixed(1)}px at 50% 50%)`;
  photo.style.transform = `scale(${scale.toFixed(4)})`;
  photo.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px) saturate(${(0.88 + 0.14 * progress).toFixed(2)})` : 'saturate(1.02)';

  const ringSize = radius * 2;
  ring.style.width = `${ringSize.toFixed(1)}px`;
  ring.style.height = `${ringSize.toFixed(1)}px`;
  ring.style.opacity = String(Math.max(0, 1 - Math.max(0, progress - 0.72) / 0.24));

  vignette.style.opacity = String(0.82 - 0.52 * progress);
  crosshair.style.opacity = String(Math.max(0, 0.35 * (1 - progress * 1.25)));

  const stopPos = progress * (FSTOPS.length - 1);
  const idx = Math.min(FSTOPS.length - 2, Math.floor(stopPos));
  const fVal = FSTOPS[idx] + (FSTOPS[idx + 1] - FSTOPS[idx]) * (stopPos - idx);
  fstopEl.textContent = `f / ${fVal.toFixed(1)}`;
  percentEl.textContent = `${String(Math.round(8 + progress * 92)).padStart(2, '0')}% OPEN`;
}

// Render initial pinhole state immediately before timeline setup.
applyAperture(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  t: 1,
  onUpdate: () => applyAperture(state.t),
}, 0);

window.addEventListener('resize', () => {
  applyAperture(state.t);
  ScrollTrigger.refresh();
});
