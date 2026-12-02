/**
 * Line slide: text is split into lines after the fonts are ready, each line is wrapped in an
 * overflow mask, and the line slides in from the left or right edge of its block when the
 * block scrolls into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.25; // seconds for one line to cross its mask
const STAGGER = 0.09; // seconds between lines
const EASE = 'power4.out'; // a long, decisive arrival with no overshoot
const TRAVEL = 105; // percent of the line's width that a line starts away from its place
const START = 'top 85%'; // when the block's top crosses 85% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const blocks = document.querySelectorAll('[data-slide]');

// Reading direction of a line: blocks marked `left` always enter from the left, the rest alternate.
const side = (block, index) => (block.dataset.slide === 'left' || index % 2 === 0 ? -1 : 1);
const show = (block) => block.classList.add('is-split');

if (reduced) {
  blocks.forEach(show);
} else {
  document.fonts.ready.then(() => {
    blocks.forEach((block) => {
      // autoSplit re-splits when the block's width or the fonts change; onSplit returns the
      // animation so SplitText can revert and replay it cleanly after a re-split.
      SplitText.create(block, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'slide-line',
        autoSplit: true,
        onSplit(self) {
          const animation = gsap.from(self.lines, {
            xPercent: (index) => side(block, index) * TRAVEL,
            duration: DURATION,
            ease: EASE,
            stagger: STAGGER,
            scrollTrigger: { trigger: block, start: START, once: ONCE },
          });
          // The lines are parked outside their masks now, so the block can be shown.
          show(block);
          return animation;
        },
      });
    });
  });
}
