/**
 * Circle iris reveal. A film still sits inside a clip-path circle of radius zero; as the
 * stage travels toward mid-viewport, scroll scrubs the circle open to a radius that clears
 * the frame's diagonal while the image settles from a slight projector-warmup zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IRIS_START = 'circle(0% at 50% 50%)'; // closed: no image visible
const IRIS_END = 'circle(75% at 50% 50%)'; // 75% of the frame diagonal clears every corner
const IMG_SCALE = 1.28; // zoom the still settles down from as the iris opens
const START = 'top 110%'; // the iris begins while the stage is still below the fold
const END = 'center 42%'; // ... and completes as the stage passes mid-viewport
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const img = stage.querySelector('img');
const note = document.querySelector('[data-note]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(stage, { clipPath: IRIS_END });
} else {
  gsap
    .timeline({ scrollTrigger: { trigger: stage, start: START, end: END, scrub: true } })
    .fromTo(stage, { clipPath: IRIS_START }, { clipPath: IRIS_END, ease: 'none', duration: 1 }, 0)
    .fromTo(img, { scale: IMG_SCALE }, { scale: 1, ease: 'power1.out', duration: 1 }, 0)
    .fromTo(note, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.22 }, 0.74);
}
