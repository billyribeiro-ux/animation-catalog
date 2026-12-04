/**
 * Vertical-axis pivot reveal. Each block is split into characters; on entry every character
 * pivots around its own vertical axis from roughly edge-on into place, one after another,
 * like a row of small cards turning to face the reader.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const PIVOT_FROM = 96; // degrees a character starts rotated around the Y axis
const PERSPECTIVE = 780; // px perspective per character; smaller is more dramatic
const DURATION = 0.75; // seconds for one character to pivot into place
const STAGGER = 0.05; // seconds between successive characters
const START = 'top 85%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    const split = SplitText.create(element, {
      type: 'chars,words',
      onSplit(self) {
        return gsap.fromTo(
          self.chars,
          { rotationY: PIVOT_FROM, transformPerspective: PERSPECTIVE, opacity: 0 },
          {
            rotationY: 0,
            opacity: 1,
            duration: DURATION,
            ease: 'power3.out',
            stagger: STAGGER,
            scrollTrigger: { trigger: element, start: START, once: true },
          }
        );
      },
    });
    if (reduced) split.revert();
  });
});
