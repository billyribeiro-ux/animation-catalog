/**
 * Scale settle. Each full-bleed image enters the viewport rendered oversized inside its
 * clipped frame and settles down to exactly 1x as the block scrolls in; the scrub is tied
 * to the block's own traversal so a reader can hold the settle mid-way.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_FROM = 1.18; // oversized scale each image settles down from
const START = 'top 96%'; // a look begins settling as its top enters the viewport
const END = 'center 44%'; // ... and reaches its frame as its centre passes mid-viewport
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-look]').forEach((look) => {
  const img = look.querySelector('[data-img]');
  const caption = look.querySelector('[data-caption]');

  if (reduced) {
    gsap.set(img, { scale: 1 });
    return;
  }

  gsap
    .timeline({ scrollTrigger: { trigger: look, start: START, end: END, scrub: true } })
    .fromTo(img, { scale: SCALE_FROM }, { scale: 1, ease: 'power1.out', duration: 1 }, 0)
    .fromTo(caption, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.25 }, 0.62);
});
