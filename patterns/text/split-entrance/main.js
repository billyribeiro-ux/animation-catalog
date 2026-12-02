/**
 * Split entrance. After the fonts are ready, each marked block is split into characters or
 * words and every piece is wrapped in its own clipped mask. When the block enters the
 * viewport the pieces rise into place with a stagger. Scrolling back out rewinds the block,
 * so it replays on its next entry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const PIECES = {
  chars: { split: 'chars,words', mask: 'chars', duration: 0.9, stagger: 0.022 }, // seconds for one character to arrive, and between neighbours
  words: { split: 'words', mask: 'words', duration: 0.7, stagger: 0.028 }, // the same for words
};
const RISE = 125; // percent of its own height each piece starts below its mask
const EASE = 'power4.out';
const START = 'top 88%'; // a block begins when its top crosses 88% of the viewport height
const TOGGLE = 'restart none none reverse'; // rewind on leaving upwards, replay on re-entry
const HERO_DELAY = { eyebrow: 0.1, title: 0.25, lede: 0.9, facts: 1.45 }; // hero sequence, in seconds
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without motion every block simply stays visible.
if (!reduced) {
  document.fonts.ready.then(() => {
    gsap.utils.toArray('[data-rise]').forEach((element) => {
      const kind = element.dataset.rise;
      const { split, mask, duration, stagger } = PIECES[kind];
      const delay = HERO_DELAY[element.dataset.delay] ?? Number(element.dataset.after ?? 0);

      SplitText.create(element, {
        type: split,
        mask,
        charsClass: 'char',
        wordsClass: 'word',
        autoSplit: true,
        onSplit(self) {
          return gsap.from(self[kind], {
            yPercent: RISE,
            duration,
            ease: EASE,
            stagger,
            delay,
            scrollTrigger: { trigger: element, start: START, toggleActions: TOGGLE },
          });
        },
      });
    });
  });
}
