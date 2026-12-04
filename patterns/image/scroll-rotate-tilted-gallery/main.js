/**
 * Rotate tilted gallery: each editorial plate enters on a slight list, alternating left and
 * right, and gently straightens to level as it crosses the centre of the viewport. The
 * untransformed figure is the trigger; only the inner print rotates, so ScrollTrigger's
 * measurements stay clean.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 6; // degrees each plate is listed by as it enters
const END_AT = 'center 52%'; // scroll position at which a plate is fully level
const SCRUB = 0.7; // seconds the straightening lags behind the scroll
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-plate]').forEach((plate, index) => {
  const print = plate.querySelector('.print');
  const direction = index % 2 === 0 ? -1 : 1;
  gsap.fromTo(
    print,
    { rotation: direction * TILT },
    {
      rotation: 0,
      ease: 'none',
      scrollTrigger: {
        trigger: plate,
        start: 'top bottom',
        end: END_AT,
        scrub: SCRUB,
      },
    }
  );
});
