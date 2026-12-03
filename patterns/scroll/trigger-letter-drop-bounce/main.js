/**
 * Bouncing letter drop. Headlines are split into chars inside clipped line masks after the
 * fonts are ready; when a headline enters the viewport its letters fall from above the mask
 * one after another and land with a bounce ease.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.1;  // seconds for one letter to fall and settle
const STAGGER = 0.045; // seconds between successive letters
const DROP = -125;     // start height above the baseline, % of the letter's own height
const EASE = 'bounce.out';
const START = 'top 78%'; // when a headline begins dropping
const ONCE = true;       // play only on the first entry
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-drop]').forEach((element) => {
    // autoSplit keeps the line masks correct on resize; onSplit returns the animation so a
    // re-split reverts the old one and rebuilds cleanly.
    const split = SplitText.create(element, {
      type: 'lines,chars',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.chars, {
          yPercent: DROP,
          duration: DURATION,
          ease: EASE,
          stagger: STAGGER,
          scrollTrigger: { trigger: element, start: START, once: ONCE },
        });
      },
    });
    if (reduced) split.revert();
  });
});
