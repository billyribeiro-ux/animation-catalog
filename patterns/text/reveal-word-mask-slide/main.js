/**
 * Word mask slide. Each block is split into words after the fonts are ready, every word gets
 * its own overflow-clipped track, and the words slide up into place one after another when
 * the block enters the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.95; // seconds for one word to arrive
const STAGGER = 0.055; // seconds between successive words
const EASE = 'power3.out'; // a firm out curve keeps the slide crisp inside its track
const Y_PERCENT = 125; // how far below its track a word starts, in percent of its own height
const START = 'top 88%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    const split = SplitText.create(element, {
      type: 'words',
      mask: 'words',
      onSplit(self) {
        return gsap.from(self.words, {
          yPercent: Y_PERCENT,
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
