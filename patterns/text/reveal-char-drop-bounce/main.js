/**
 * Character drop with an elastic settle. Each block is split into characters and every
 * character falls in from above its final position, overshooting slightly and bouncing to a
 * rest on a decaying elastic curve, one character after another.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DROP = -190; // where a character starts, in percent of its own height (negative = above)
const DURATION = 1.5; // seconds for one character to fall and settle
const STAGGER = 0.03; // seconds between successive characters
const EASE = 'elastic.out(1, 0.62)'; // the settle; smaller second value = bouncier
const START = 'top 85%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    const split = SplitText.create(element, {
      type: 'chars,words', // words stay unbroken, so multi-line headings wrap at spaces
      onSplit(self) {
        return gsap.from(self.chars, {
          yPercent: DROP,
          duration: DURATION,
          ease: EASE,
          stagger: STAGGER,
          scrollTrigger: { trigger: element, start: START, once: true },
        });
      },
    });
    if (reduced) split.revert();
  });
});
