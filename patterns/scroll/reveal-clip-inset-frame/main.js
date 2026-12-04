/**
 * Inset frame reveal. Each editorial plate starts as a collapsed clip-path inset window at
 * the centre of its frame; a ScrollTrigger scrubbed by the plate's own traversal opens the
 * inset to the full frame while the print inside settles from an oversized scale.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CLIP_START = 'inset(50% 46%)'; // collapsed frame: no height, a narrow slit of width
const CLIP_END = 'inset(0% 0%)'; // the full frame
const IMAGE_SCALE = 1.35; // the print starts oversized and settles as the window opens
const START = 'top 96%'; // a plate begins unveiling as its top enters the viewport
const END = 'center 46%'; // ... and is fully open once its centre passes mid-viewport
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-plate]').forEach((plate) => {
  const frame = plate.querySelector('[data-frame]');
  const img = plate.querySelector('[data-img]');
  const caption = plate.querySelector('[data-caption]');

  if (reduced) {
    gsap.set(frame, { clipPath: CLIP_END });
    return;
  }

  gsap
    .timeline({ scrollTrigger: { trigger: plate, start: START, end: END, scrub: true } })
    .fromTo(frame, { clipPath: CLIP_START }, { clipPath: CLIP_END, ease: 'none', duration: 0.85 }, 0)
    .fromTo(img, { scale: IMAGE_SCALE }, { scale: 1, ease: 'power1.out', duration: 1 }, 0)
    .fromTo(caption, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.22 }, 0.72);
});
