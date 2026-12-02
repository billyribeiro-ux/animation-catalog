/**
 * Char converge: text is split into characters after the fonts are ready, each character is
 * thrown to a random position, angle, scale and blur, and they all fly in to form the
 * headline when the block scrolls into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCATTER_X = 420; // px a letter can start left or right of its place
const SCATTER_Y = 260; // px a letter can start above or below its place
const SPIN = 90; // degrees a letter can start rotated, either way
const SCALE_MIN = 0.4; // smallest starting scale of a letter
const SCALE_MAX = 1.8; // largest starting scale of a letter
const BLUR = 12; // px of blur a letter starts with
const DURATION = 1.6; // seconds for a letter to arrive
const STAGGER = 0.014; // seconds between letters, in random order
const EASE = 'power4.out'; // one long deceleration into place
const START = 'top 85%'; // when the block's top crosses 85% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const blocks = document.querySelectorAll('[data-converge]');
const show = (block) => block.classList.add('is-split');
const pick = gsap.utils.random;

if (reduced) {
  blocks.forEach(show);
} else {
  document.fonts.ready.then(() => {
    // The page's real height, before any letter is scattered. A letter near the foot must not
    // start below it, or it would stretch the scrollable area until it lands.
    const floor = document.documentElement.scrollHeight;
    blocks.forEach((block) => {
      // autoSplit re-splits when the block's width or the fonts change; onSplit returns the
      // animation so SplitText can revert and replay it cleanly after a re-split.
      SplitText.create(block, {
        type: 'chars,words',
        autoSplit: true,
        onSplit(self) {
          const order = { each: STAGGER, from: 'random' };
          const startX = [];
          const startY = [];
          self.chars.forEach((char) => {
            const box = char.getBoundingClientRect();
            const swell = (box.height * (SCALE_MAX - 1)) / 2;
            const roomBelow = floor - (box.bottom + window.scrollY) - swell - 4;
            startX.push(pick(-SCATTER_X, SCATTER_X));
            startY.push(pick(-SCATTER_Y, Math.min(SCATTER_Y, roomBelow)));
          });
          const animation = gsap.timeline({
            scrollTrigger: { trigger: block, start: START, once: ONCE },
          });
          animation
            .from(
              self.chars,
              {
                x: (index) => startX[index],
                y: (index) => startY[index],
                rotation: () => pick(-SPIN, SPIN),
                scale: () => pick(SCALE_MIN, SCALE_MAX),
                duration: DURATION,
                ease: EASE,
                stagger: order,
              },
              0,
            )
            .from(
              self.chars,
              {
                autoAlpha: 0,
                filter: `blur(${BLUR}px)`,
                duration: DURATION * 0.6,
                ease: 'power2.out',
                stagger: order,
                clearProps: 'filter',
              },
              0,
            );
          // The letters are scattered now, so the block can be shown.
          show(block);
          return animation;
        },
      });
    });
  });
}
