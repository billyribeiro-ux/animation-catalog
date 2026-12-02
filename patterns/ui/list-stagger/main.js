/**
 * List stagger. The rows of a list rise into place one after another as the list scrolls
 * into view. The stagger sits on a timeline that scroll scrubs, so the rows arrive in step
 * with the reader and can be caught half-way; set SCRUB to 0 to play the stagger once on entry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the rows lag behind the scroll; 0 plays the stagger once on entry
const ROW = 0.6; // seconds for one row to arrive
const STAGGER = 0.17; // seconds between successive rows
const RISE = 56; // px each row starts below its place
const START = 'top 62%'; // list top crosses 62% of the viewport height
const END = 'top 14%'; // list top crosses 14% of the viewport height; the last row has landed
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const rows = gsap.utils.toArray('[data-row]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  if (reduced) {
    gsap.set(rows, { clearProps: 'all' });
    return;
  }
  gsap.fromTo(
    rows,
    { y: RISE, autoAlpha: 0 },
    {
      y: 0,
      autoAlpha: 1,
      duration: ROW,
      ease: EASE,
      stagger: STAGGER,
      scrollTrigger: SCRUB
        ? { trigger: list, start: START, end: END, scrub: SCRUB }
        : { trigger: list, start: START, once: true },
    },
  );
  ScrollTrigger.refresh();
});
