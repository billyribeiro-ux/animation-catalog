/**
 * Book open spread. The scroll scrubs one progress value; the front cover rotates
 * -160 degrees around its spine edge (CSS 3D, hinge on the cover's left side), a cast
 * shade on the first page lifts, and the whole block slides half a page so the closed
 * book starts centred and the open spread ends centred.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ANGLE = 160; // degrees the cover swings open around the spine
const SHIFT = 160; // px the block slides (half a page) so closed and open both read centred
const SCRUB = 1.1; // seconds the opening lags behind the scroll
// ---------------------------------------------------------------------------------------------

const book = document.querySelector('[data-book]');
const cover = document.querySelector('[data-cover]');
const shade = document.querySelector('[data-shade]');
const shadow = document.querySelector('[data-shadow]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const state = { p: 0 };

gsap.set(cover, { transformOrigin: 'left center', rotationY: 0 });

function apply() {
  const p = state.p;
  const e = p * p * (3 - 2 * p); // dwell: lingers closed, lingers open
  gsap.set(cover, { rotationY: -ANGLE * e });
  gsap.set(book, { x: -SHIFT * (1 - e), rotationX: 5 });
  gsap.set(shade, { opacity: 0.5 * (1 - e) });
  gsap.set(shadow, { scaleX: 0.62 + 0.4 * e, opacity: 0.55 + 0.2 * e });
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  gsap.set(fill, { scaleX: p });
}

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        state.p = self.progress;
        apply();
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

apply();
