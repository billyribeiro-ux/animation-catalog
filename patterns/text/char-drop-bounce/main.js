/**
 * Char drop bounce: text is split into characters after the fonts are ready, and each
 * character falls onto its baseline and springs to rest with an elastic ease when the block
 * scrolls into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DROP_FROM = -150; // percent of its height a letter starts above its place
const DURATION = 1.5; // seconds for a letter to fall and spring to rest
const STAGGER = 0.045; // seconds between letters
const EASE = 'elastic.out(1, 0.6)'; // the fall and the bounce: (amplitude, period)
const FADE = 0.12; // fraction of the drop over which a letter fades in
const START = 'top 85%'; // when the block's top crosses 85% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const blocks = document.querySelectorAll('[data-drop]');
const show = (block) => block.classList.add('is-split');

if (reduced) {
  blocks.forEach(show);
} else {
  document.fonts.ready.then(() => {
    blocks.forEach((block) => {
      // autoSplit re-splits when the block's width or the fonts change; onSplit returns the
      // animation so SplitText can revert and replay it cleanly after a re-split.
      SplitText.create(block, {
        type: 'chars,words',
        autoSplit: true,
        onSplit(self) {
          const animation = gsap.timeline({
            scrollTrigger: { trigger: block, start: START, once: ONCE },
            defaults: { stagger: STAGGER },
          });
          animation
            .from(self.chars, { yPercent: DROP_FROM, duration: DURATION, ease: EASE }, 0)
            .from(self.chars, { autoAlpha: 0, duration: DURATION * FADE, ease: 'power1.out' }, 0)
            // A block may wait for the line above it (data-delay, in seconds).
            .delay(Number(block.dataset.delay) || 0);
          // The letters are lifted out of sight now, so the block can be shown.
          show(block);
          return animation;
        },
      });
    });
  });
}
