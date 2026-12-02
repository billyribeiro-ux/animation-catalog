/**
 * Text inversion over moving plates. Each chapter pins a viewport-high stage; a contrasting
 * plate translates through it while the chapter is scrolled. The word is rendered twice, once
 * in each ink, and every copy is clipped to its own side of the plate edge, so the boundary
 * appears to invert the letters as it sweeps through them. --split is the distance from the
 * top of the stage to the plate edge, in pixels; the CSS derives the clip and the plate's
 * transform from it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the inversion boundary lags behind the scroll
const PANEL_TRAVEL = 1; // viewport heights the plate travels per chapter; above 1 arrives early and lingers
// ---------------------------------------------------------------------------------------------

const chapters = document.querySelectorAll('[data-invert]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const splitPx = (progress) => {
  const viewport = window.innerHeight;
  const raw = (0.5 - progress) * 2 * PANEL_TRAVEL * viewport;
  return Math.max(0, Math.min(viewport, raw));
};

chapters.forEach((chapter) => {
  if (reduced) {
    chapter.style.setProperty('--split', `${window.innerHeight / 2}px`);
    return;
  }
  const state = { progress: 0 };
  gsap.to(state, {
    progress: 1,
    ease: 'none',
    duration: 1,
    scrollTrigger: { trigger: chapter, start: 'top top', end: 'bottom bottom', scrub: SCRUB },
    onUpdate() {
      chapter.style.setProperty('--split', `${splitPx(state.progress).toFixed(1)}px`);
    },
  });
});

if (reduced) {
  window.addEventListener('resize', () => {
    chapters.forEach((chapter) => {
      chapter.style.setProperty('--split', `${window.innerHeight / 2}px`);
    });
  });
}
