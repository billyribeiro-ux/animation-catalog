/**
 * Stencil mask zoom-through: bold display letters scale exponentially on scroll, anchored on
 * the central O's counter until the viewport passes straight through into the glowing hero scene.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the zoom lags behind scroll
const MAX_SCALE = 17; // final scale factor clearing the O's counter past the viewport edges
const ZOOM_CURVE = 1.24; // exponent shaping initial lettering hold vs mid-zoom plunge
const PHOTO_START_SCALE = 1.18; // subtle parallax zoom-out on the revealed background photo
// ---------------------------------------------------------------------------------------------

const stencil = document.querySelector('[data-stencil]');
const posterChrome = document.querySelector('[data-poster-chrome]');
const photo = document.querySelector('[data-photo]');
const innerCopy = document.querySelector('[data-inner-copy]');
const zoomReadout = document.querySelector('[data-zoom-readout]');

const state = { progress: 0 };

function apply(p) {
  const scale = Math.pow(MAX_SCALE, Math.pow(p, ZOOM_CURVE));
  const stencilAlpha = p > 0.9 ? Math.max(0, 1 - (p - 0.9) / 0.1) : 1;
  const chromeAlpha = Math.max(0, 1 - p * 4.5);

  gsap.set(stencil, { scale, autoAlpha: stencilAlpha });
  gsap.set(posterChrome, { opacity: chromeAlpha });

  const photoScale = PHOTO_START_SCALE - (PHOTO_START_SCALE - 1) * p;
  gsap.set(photo, { scale: photoScale });

  const copyProgress = Math.max(0, Math.min(1, (p - 0.56) / 0.34));
  gsap.set(innerCopy, {
    autoAlpha: copyProgress,
    y: (1 - copyProgress) * 28,
    scale: 0.94 + copyProgress * 0.06,
  });

  zoomReadout.textContent = `SCALE ${scale.toFixed(1).padStart(4, '0')}×`;
}

apply(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
