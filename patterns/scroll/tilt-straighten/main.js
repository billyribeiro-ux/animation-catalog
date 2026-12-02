/**
 * Tilt to straighten. Each print starts a few degrees off-axis and rotates to level while its top
 * edge travels from the bottom of the viewport up to END. The trigger is the print's slot, which
 * never transforms, so the scrub measures the layout position rather than the rotated box.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top bottom'; // the print's top edge enters the viewport
const END = 'top 40%'; // ...and it is level by the time that edge reaches 40% of the viewport height
const SCRUB = 0.6; // seconds the straightening lags behind the scroll
const SHRINK = 0.97; // scale of a print while it is still fully tilted
// ---------------------------------------------------------------------------------------------

gsap.utils.toArray('.print').forEach((print) => {
  gsap.fromTo(
    print,
    { rotation: Number(print.dataset.tilt), scale: SHRINK },
    { rotation: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: print.parentElement, start: START, end: END, scrub: SCRUB } }
  );
});
