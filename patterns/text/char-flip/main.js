/**
 * Char flip: text is split into characters after the fonts are ready, and each character
 * flips up into view around its X axis, hinged at the baseline, when the block scrolls into
 * view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_FROM = -92; // degrees: letters start lying back, almost edge-on
const DURATION = 0.9; // seconds for one character to flip upright
const STAGGER = 0.03; // seconds between characters
const EASE = 'back.out(1.5)'; // swings a little past upright, then settles
const HINGE = '50% 100%'; // transform origin: the bottom edge of the letter
const PERSPECTIVE = 700; // px; lower is more dramatic
const FADE = 0.4; // fraction of the flip over which a letter fades in
const START = 'top 85%'; // when the block's top crosses 85% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const blocks = document.querySelectorAll('[data-flip]');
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
            .from(
              self.chars,
              {
                rotationX: FLIP_FROM,
                transformOrigin: HINGE,
                transformPerspective: PERSPECTIVE,
                duration: DURATION,
                ease: EASE,
              },
              0,
            )
            .from(self.chars, { autoAlpha: 0, duration: DURATION * FADE, ease: 'power1.out' }, 0)
            // A block may wait for the line above it (data-delay, in seconds).
            .delay(Number(block.dataset.delay) || 0);
          // The letters are folded out of sight now, so the block can be shown.
          show(block);
          return animation;
        },
      });
    });
  });
}
