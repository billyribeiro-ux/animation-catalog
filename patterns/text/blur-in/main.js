/**
 * Blur in: text is split into characters after the fonts are ready. Each one starts blurred,
 * transparent and slightly low, and comes into focus a beat after the one before it. Blocks
 * marked `load` play on page load; blocks marked `enter` play when they scroll into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 14; // pixels of blur a character starts with
const RISE = 0.28; // em a character rises while it comes into focus
const DURATION = 0.9; // seconds for one character to come into focus
const STAGGER = 0.032; // seconds between characters
const EASE = 'power3.out';
const DELAY = 0.25; // seconds before the first character of a `load` block appears
const START = 'top 80%'; // when an `enter` block starts
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  document.querySelectorAll('[data-blur]').forEach((element) => element.classList.add('is-split'));
} else {
  document.fonts.ready.then(() => {
    document.querySelectorAll('[data-blur]').forEach((element) => {
      SplitText.create(element, {
        type: 'words,chars',
        onSplit(self) {
          element.classList.add('is-split');
          return gsap.from(self.chars, {
            opacity: 0,
            filter: `blur(${BLUR}px)`,
            y: RISE + 'em',
            duration: DURATION,
            ease: EASE,
            stagger: STAGGER,
            delay: element.dataset.blur === 'load' ? DELAY : 0,
            // Leave no filter behind, so the settled text is rasterised as plain text again.
            onComplete: () => gsap.set(self.chars, { clearProps: 'filter' }),
            scrollTrigger:
              element.dataset.blur === 'enter' && {
                trigger: element,
                start: START,
                toggleActions: 'play none none reverse',
              },
          });
        },
      });
    });
  });
}
