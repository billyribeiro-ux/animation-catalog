/**
 * Circular Ripple Zoom Plate.
 *
 * A centered circular clip-path expands from an intimate medallion crop to full-bleed framing
 * (half the viewport diagonal) while the inner photograph settles smoothly in scale and a
 * concentric hairline ring trails behind the expanding aperture edge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // scroll smoothing lag in seconds
const START_RADIUS_PX = 148; // initial centered circular crop radius in px
const OUTER_RING_GAP = 22; // px breathing room for the outer framing ring at rest
const TRAIL_LAG = 0.24; // progress lag of the trailing concentric hairline ring
const START_SCALE = 1.20; // initial zoom factor of the cropped photograph
// ---------------------------------------------------------------------------------------------

const clipEl = document.querySelector('[data-clip]');
const photoEl = document.querySelector('[data-photo]');
const scrimEl = document.querySelector('[data-scrim]');
const ringOuter = document.querySelector('[data-ring-outer]');
const ringTrail = document.querySelector('[data-ring-trail]');
const chromeEl = document.querySelector('[data-chrome]');
const sideGroup = document.querySelector('[data-side-group]');
const fullCaption = document.querySelector('[data-full-caption]');
const statusEl = document.querySelector('[data-status]');
const radEl = document.querySelector('[data-rad]');
const trailEl = document.querySelector('[data-trail]');
const scaleEl = document.querySelector('[data-scale]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

let maxRadius = Math.hypot(window.innerWidth / 2, window.innerHeight / 2) + 8;

const state = { progress: 0 };

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function applyProgress(p) {
  const expandT = easeOutCubic(p);
  const cropR = START_RADIUS_PX + (maxRadius - START_RADIUS_PX) * expandT;

  // Trailing concentric hairline ring lags cleanly behind the expanding crop edge.
  const trailP = Math.max(0, Math.min(1, (p - TRAIL_LAG * 0.45) / (1 - TRAIL_LAG * 0.45)));
  const trailR = START_RADIUS_PX * 0.72 + (maxRadius * 0.94 - START_RADIUS_PX * 0.72) * easeOutCubic(trailP);

  // Outer framing hairline expands ahead and gently fades as the image nears full bleed.
  const outerR = cropR + OUTER_RING_GAP * (1 + p * 0.9);
  const outerAlpha = Math.max(0, 1 - p * 1.45);
  const trailAlpha = p < 0.08 ? 0.5 + p * 5 : Math.max(0.28, 0.88 - Math.max(0, p - 0.72) * 2.1);

  clipEl.style.clipPath = `circle(${cropR.toFixed(1)}px at 50% 50%)`;

  const photoScale = START_SCALE + (1 - START_SCALE) * expandT;
  gsap.set(photoEl, { scale: photoScale });
  gsap.set(scrimEl, { opacity: Math.min(1, p * 1.15) });

  ringOuter.style.width = `${(outerR * 2).toFixed(1)}px`;
  ringOuter.style.height = `${(outerR * 2).toFixed(1)}px`;
  ringOuter.style.opacity = outerAlpha.toFixed(3);

  ringTrail.style.width = `${(trailR * 2).toFixed(1)}px`;
  ringTrail.style.height = `${(trailR * 2).toFixed(1)}px`;
  ringTrail.style.opacity = trailAlpha.toFixed(3);

  // Fade side editorial copy before the crop crosses it; bring up full-bleed caption near end.
  const sideAlpha = Math.max(0, 1 - p * 2.4);
  sideGroup.style.opacity = sideAlpha.toFixed(3);
  fullCaption.style.opacity = Math.max(0, Math.min(1, (p - 0.62) / 0.28)).toFixed(3);

  // Switch chrome ink from dark paper tone to light ink once crop covers the top/bottom rails.
  chromeEl.style.color = p > 0.56 ? '#f4f1ea' : '#181614';

  radEl.textContent = `${Math.round(cropR)} px`;
  trailEl.textContent = `${Math.round(trailR)} px`;
  scaleEl.textContent = `${photoScale.toFixed(2)}×`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: p });
  statusEl.textContent = p > 0.94 ? 'FULL BLEED' : `CROP ${Math.round(cropR)} PX`;
}

// Explicit initial state before building the scrubbed timeline.
applyProgress(0);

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
    duration: 1,
    ease: 'none',
    onUpdate: () => applyProgress(state.progress),
  },
  0
);

window.addEventListener('resize', () => {
  maxRadius = Math.hypot(window.innerWidth / 2, window.innerHeight / 2) + 8;
  applyProgress(state.progress);
});
