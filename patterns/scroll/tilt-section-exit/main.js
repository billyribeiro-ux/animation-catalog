/**
 * Tilt section exit: every full-height section is hinged at its top edge. As a section scrolls
 * out of the viewport it rotates back into perspective, so its bottom edge recedes, narrows and
 * lifts off the page, while a scrim fades it into the backdrop and its content trails a little
 * behind. The next section stays in flow, so a wedge of the dark backdrop opens between them.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 24; // degrees a section has rotated back by the time it is mostly gone
const PERSPECTIVE = 1100; // px focal length of the perspective applied to each section
const START = 'top 18%'; // section's top passes here: the tilt begins
const END = 'bottom 45%'; // section's bottom passes here: the tilt is complete
const DIM = 0.55; // how far a leaving section darkens into the backdrop
const LAG = 60; // px the content trails behind its section
const SCRUB = 0.5; // seconds the tilt lags behind the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const panels = [...document.querySelectorAll('[data-panel]')];

panels.forEach((panel, index) => {
  if (reduced) return;
  gsap.set(panel, { transformPerspective: PERSPECTIVE, transformOrigin: '50% 0%' });
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: panel,
        // The first section is at the top of the page already, so it only begins once it leaves.
        start: index ? START : 'top top',
        end: END,
        scrub: SCRUB,
      },
    })
    .fromTo(panel, { rotationX: 0 }, { rotationX: -TILT, duration: 1 }, 0)
    .fromTo(panel.querySelector('.panel__scrim'), { opacity: 0 }, { opacity: DIM, duration: 1 }, 0)
    .fromTo(panel.querySelector('.panel__inner'), { y: 0 }, { y: LAG, duration: 1 }, 0);
});
