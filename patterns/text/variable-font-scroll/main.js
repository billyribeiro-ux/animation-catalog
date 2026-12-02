/**
 * Variable font scroll. A giant word is pinned while scroll drives two axes of a variable
 * font at once: weight from hairline to black and width from condensed to extended. The
 * letters are staggered, so the change sweeps across the word from left to right.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const PIN_LENGTH = '+=200%'; // how long the word stays pinned, in viewport heights
const WGHT = [200, 900]; // weight axis, from and to
const WDTH = [75, 125]; // width axis in percent, from and to
const WAVE = 0.54; // share of the timeline one letter takes to change
const STAGGER = 0.06; // timeline time between neighbouring letters
const EASE = 'power1.inOut';
const SCRUB = 0.8; // seconds the letters lag behind the scroll
const REST = [500, 100]; // weight and width shown when motion is reduced
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const word = document.querySelector('[data-word]');
const count = document.querySelector('[data-count]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const letters = SplitText.create(word, { type: 'chars' }).chars;

  if (reduced) {
    gsap.set(letters, { fontWeight: REST[0], fontStretch: REST[1] + '%' });
    return;
  }

  gsap
    .timeline({
      scrollTrigger: {
        trigger: stage,
        start: 'top top',
        end: PIN_LENGTH,
        pin: true,
        anticipatePin: 1,
        scrub: SCRUB,
        onUpdate(self) {
          count.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        },
      },
    })
    .fromTo(
      letters,
      { fontWeight: WGHT[0], fontStretch: WDTH[0] + '%' },
      { fontWeight: WGHT[1], fontStretch: WDTH[1] + '%', duration: WAVE, ease: EASE, stagger: STAGGER },
      0,
    )
    .fromTo('[data-fill]', { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: 1 }, 0);
});
