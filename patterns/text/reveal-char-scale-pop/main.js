/**
 * Character scale pop. Headlines are split into characters; on entry each character scales
 * up from zero with a back-eased overshoot, and a stagger carries the pop across the line
 * like a wave.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const OVERSHOOT = 2.2; // back.out amount; higher pops further past full size
const DURATION = 0.8; // seconds for one character to reach full size
const STAGGER = 0.045; // seconds between successive characters
const ORIGIN = '50% 62%'; // transform origin of the pop, around the optical centre
const START = 'top 85%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    const split = SplitText.create(element, {
      type: 'chars,words', // words stay unbroken, so multi-line headings wrap at spaces
      onSplit(self) {
        return gsap.from(self.chars, {
          scale: 0,
          transformOrigin: ORIGIN,
          duration: DURATION,
          ease: `back.out(${OVERSHOOT})`,
          stagger: STAGGER,
          scrollTrigger: { trigger: element, start: START, once: true },
        });
      },
    });
    if (reduced) split.revert();
  });
});
