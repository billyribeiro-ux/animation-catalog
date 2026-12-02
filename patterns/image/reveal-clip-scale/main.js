/**
 * Clip-path reveal with a settling zoom. Each frame is wiped open by an animated `clip-path`
 * inset while the picture inside scales down from a slight zoom. The timeline is scrubbed by
 * the frame's own entry into the viewport, so the scroll position decides how far open it is.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the wipe lags behind the scroll
const FROM_SCALE = 1.25; // zoom the picture settles from
const START = 'top 100%'; // the frame's top crosses this line: wipe begins
const END = 'top 25%'; // ...and reaches this line: frame fully open
const EASE = 'power1.inOut'; // shape of the wipe between those two lines
const CLOSED = {
  // The closed inset for each direction; `data-reveal` names the way the wipe's edge travels.
  down: 'inset(0% 0% 100% 0%)',
  up: 'inset(100% 0% 0% 0%)',
  left: 'inset(0% 0% 0% 100%)',
  right: 'inset(0% 100% 0% 0%)',
};
const OPEN = 'inset(0% 0% 0% 0%)';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.utils.toArray('[data-reveal]').forEach((frame) => {
  if (reduced) return;
  const picture = frame.querySelector('img');
  gsap
    .timeline({ scrollTrigger: { trigger: frame, start: START, end: END, scrub: SCRUB } })
    .fromTo(frame, { clipPath: CLOSED[frame.dataset.reveal] ?? CLOSED.up }, { clipPath: OPEN, duration: 1, ease: EASE }, 0)
    .fromTo(picture, { scale: FROM_SCALE }, { scale: 1, duration: 1, ease: 'none' }, 0);
});
