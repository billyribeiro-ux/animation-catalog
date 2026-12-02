/**
 * Frame border draw-in: hairline outer and inner museum mat borders draw cleanly around
 * a centered archival mount via DrawSVGPlugin on scroll before the photograph fades up
 * with a gentle scale settle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the gallery entrance lags behind scroll
const INITIAL_BORDER = '0% 16%'; // starting hairline trace already visible at scroll 0
const INITIAL_SCALE = 1.09; // gentle photograph magnification before settling to 1.0
const BORDER_END = 0.56; // scroll progress fraction where both hairline borders complete
const PHOTO_START = 0.44; // scroll progress fraction where the photograph begins fading up
// ---------------------------------------------------------------------------------------------

const outerBorder = document.querySelector('[data-outer-border]');
const innerBorder = document.querySelector('[data-inner-border]');
const photo = document.querySelector('[data-photo]');
const ghost = document.querySelector('[data-ghost]');
const phaseEl = document.querySelector('[data-phase]');
const borderPctEl = document.querySelector('[data-border-pct]');
const imagePctEl = document.querySelector('[data-image-pct]');

// Set explicit initial state before constructing the scrubbed timeline.
gsap.set(outerBorder, { drawSVG: INITIAL_BORDER });
gsap.set(innerBorder, { drawSVG: '0% 0%' });
gsap.set(photo, { opacity: 0.04, scale: INITIAL_SCALE });
gsap.set(ghost, { opacity: 1 });

function updateReadout(progress) {
  const borderP = Math.min(1, 0.16 + (progress / BORDER_END) * 0.84);
  const imageP = Math.max(0, Math.min(1, (progress - PHOTO_START) / (1 - PHOTO_START)));
  borderPctEl.textContent = `${String(Math.round(borderP * 100)).padStart(2, '0')}%`;
  imagePctEl.textContent = `${String(Math.round(imageP * 100)).padStart(2, '0')}%`;
  phaseEl.textContent =
    progress < 0.4
      ? 'PHASE 01 · DRAWING MAT'
      : progress < 0.78
        ? 'PHASE 02 · FADING PRINT'
        : 'PHASE 03 · ARCHIVAL LOCK';
}

updateReadout(0);

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateReadout(self.progress);
    },
  },
});

// Phase 1: Outer and inner hairline gallery mat borders trace around the mount.
timeline.to(
  outerBorder,
  { drawSVG: '0% 100%', duration: BORDER_END - 0.04, ease: 'power1.inOut' },
  0,
);
timeline.to(
  innerBorder,
  { drawSVG: '0% 100%', duration: BORDER_END - 0.1, ease: 'power1.inOut' },
  0.1,
);

// Phase 2: Once borders are drawn, the photograph fades up with a gentle scale settle.
timeline.to(
  ghost,
  { opacity: 0, duration: 0.2, ease: 'power1.out' },
  PHOTO_START,
);
timeline.to(
  photo,
  { opacity: 1, scale: 1, duration: 1 - PHOTO_START, ease: 'power2.out' },
  PHOTO_START,
);

window.addEventListener('resize', () => ScrollTrigger.refresh());
