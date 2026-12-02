/**
 * Knockout image: a giant headline is knocked out of a solid panel and a photograph shows
 * through the letterforms. The headline starts as an outline only; as the reader scrolls, the
 * image fills the letters from the baseline up (a clip-path wipe on the photo-filled copy
 * laid over an identical outlined copy) while the photograph settles back from a zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const REVEAL = [0.06, 0.82]; // scroll progress over which the image fills the letterforms
const ZOOM = { start: '132% auto', end: '112% auto' }; // background size before and after the reveal
const SCRUB = 1.2; // seconds the wipe lags behind the scroll
const PIN_LENGTH = '200%'; // scroll distance spent revealing
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const photo = document.querySelector('[data-photo]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const shown = { clipPath: 'inset(0% 0% 0% 0%)', backgroundSize: ZOOM.end };
const hidden = { clipPath: 'inset(100% 0% 0% 0%)', backgroundSize: ZOOM.start };

document.fonts.ready.then(() => {
  if (reduced) {
    gsap.set(photo, shown);
    return;
  }

  gsap.set(photo, hidden);

  gsap
    .timeline({
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: `+=${PIN_LENGTH}`,
        scrub: SCRUB,
        pin: true,
      },
    })
    .to(photo, { ...shown, ease: 'power1.inOut', duration: REVEAL[1] - REVEAL[0] }, REVEAL[0]);
});
