/**
 * Word rise rotate: text is split into words after the fonts are ready, each line is wrapped
 * in a mask, and the words climb into view from below with a slight tilt when the block
 * scrolls into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.15; // seconds for one word to climb into place
const STAGGER = 0.07; // seconds between words
const RISE = 120; // percent of its height a word starts below its resting place
const TILT = 8; // degrees a word starts tilted, alternating left and right
const EASE = 'power3.out'; // climb curve
const SETTLE = 'back.out(1.4)'; // tilt curve: straightens a touch past level, then rests
const HINGE = '50% 100%'; // transform origin, so the word leans over its bottom edge
const FADE = 0.45; // fraction of the climb over which the word fades in
const START = 'top 85%'; // when the block's top crosses 85% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const blocks = document.querySelectorAll('[data-rise]');
const show = (block) => block.classList.add('is-split');

if (reduced) {
  blocks.forEach(show);
} else {
  document.fonts.ready.then(() => {
    blocks.forEach((block) => {
      // autoSplit re-splits when the block's width or the fonts change; onSplit returns the
      // animation so SplitText can revert and replay it cleanly after a re-split.
      SplitText.create(block, {
        type: 'lines,words',
        mask: 'lines',
        linesClass: 'rise-line',
        autoSplit: true,
        onSplit(self) {
          const animation = gsap.timeline({
            scrollTrigger: { trigger: block, start: START, once: ONCE },
            defaults: { stagger: STAGGER },
          });
          animation
            .from(self.words, { yPercent: RISE, duration: DURATION, ease: EASE }, 0)
            .from(
              self.words,
              {
                rotation: (index) => (index % 2 ? -TILT : TILT),
                transformOrigin: HINGE,
                duration: DURATION,
                ease: SETTLE,
              },
              0,
            )
            .from(self.words, { autoAlpha: 0, duration: DURATION * FADE, ease: 'power1.out' }, 0);
          // The words are parked below their masks now, so the block can be shown.
          show(block);
          return animation;
        },
      });
    });
  });
}
