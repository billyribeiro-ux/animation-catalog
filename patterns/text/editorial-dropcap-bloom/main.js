/**
 * Editorial drop cap bloom. The oversized serif capital scales up and slides into its float
 * pocket while the rest of the paragraph follows it into view. A single scrubbed ScrollTrigger
 * timeline drives the whole entrance, so scroll position is the assembly progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the entrance lags behind the scroll
const START = 'top 88%'; // when the article begins arriving
const END = 'top 30%'; // when the entrance is complete
const CAP_SCALE_FROM = 0.3; // scale the drop cap blooms from
const CAP_SLIDE = 36; // percent of its own width the cap slides in from
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cap = document.querySelector('[data-cap]');
const fades = gsap.utils.toArray('[data-fade]');

gsap.set(cap, { autoAlpha: 0, scale: CAP_SCALE_FROM, xPercent: CAP_SLIDE, yPercent: 22, transformOrigin: '18% 82%' });
gsap.set(fades, { autoAlpha: 0, y: 26 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '.article', start: START, end: END, scrub: SCRUB },
});

// The cap blooms first; the lede follows, then the body paragraphs trail in.
timeline
  .to(cap, { autoAlpha: 1, scale: 1, xPercent: 0, yPercent: 0, duration: 0.42, ease: 'power2.out' }, 0)
  .to(fades[0], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power1.out' }, 0.3)
  .to(fades.slice(1), { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.12, ease: 'power1.out' }, 0.52);

if (reduced) {
  timeline.scrollTrigger.disable();
  gsap.set([cap, fades], { autoAlpha: 1, xPercent: 0, yPercent: 0, y: 0, scale: 1 });
}
