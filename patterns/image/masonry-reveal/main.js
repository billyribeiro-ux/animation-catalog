/**
 * Masonry reveal. Three staggered columns of prints. Each print is scrubbed in by its own
 * entry into the viewport: it rises, settles from a slight tilt and fades up. Prints in the
 * second and third columns start a beat later, so neighbours never land together.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds each print lags behind the scroll
const START = 'top 92%'; // a print's top crosses this line: it begins to arrive
const END = 'top 30%'; // ...and here it has fully landed
const COLUMNS = 3; // columns in the wall; each print carries data-column, counting from 0
const LAG = 0.14; // share of the scroll range each column waits after the one before it
const RISE = 90; // pixels prints rise from
const TILT = 7; // degrees of the starting tilt, alternating print by print
const SCALE = 0.9; // scale prints grow from
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  gsap.utils.toArray('.tile').forEach((tile, index) => {
    gsap
      .timeline({ scrollTrigger: { trigger: tile, start: START, end: END, scrub: SCRUB } })
      .fromTo(
        tile,
        { autoAlpha: 0, y: RISE, rotation: (index % 2 ? 1 : -1) * TILT, scale: SCALE },
        { autoAlpha: 1, y: 0, rotation: 0, scale: 1, duration: 1 - (COLUMNS - 1) * LAG, ease: EASE },
        Number(tile.dataset.column) * LAG,
      );
  });
}
