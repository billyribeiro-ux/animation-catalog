/**
 * Staggered blur focus-in: SplitText separates an editorial statement into words that emerge
 * sequentially from soft Gaussian blur and low contrast into razor-sharp typography.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR_PX = 16; // initial Gaussian blur radius in px before a word focuses
const FOCUS_DURATION = 0.85; // seconds for a single word to sharpen into focus
const WORD_STAGGER = 0.11; // seconds between successive words sharpening
const HOLD = 0.75; // seconds the complete sharp statement rests before soft reset
const RESET_DURATION = 0.7; // seconds for words to dissolve back into soft blur
// ---------------------------------------------------------------------------------------------

const target = document.querySelector('[data-statement]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(target, { type: 'words', wordsClass: 'word' });

  if (reduced) return;

  const blurredState = { filter: `blur(${BLUR_PX}px)`, opacity: 0.22, y: 10 };
  const sharpState = { filter: 'blur(0px)', opacity: 1, y: 0 };

  gsap.set(split.words, blurredState);

  const focusTotal = FOCUS_DURATION + (split.words.length - 1) * WORD_STAGGER;
  const resetStart = focusTotal + HOLD;
  const resetTotal = RESET_DURATION + (split.words.length - 1) * (WORD_STAGGER * 0.45);

  const tl = gsap.timeline({ repeat: -1 });

  tl.fromTo(
    split.words,
    blurredState,
    {
      ...sharpState,
      duration: FOCUS_DURATION,
      stagger: WORD_STAGGER,
      ease: 'power2.out',
      immediateRender: false,
    },
    0
  );

  tl.to(
    split.words,
    {
      ...blurredState,
      duration: RESET_DURATION,
      stagger: WORD_STAGGER * 0.45,
      ease: 'power2.inOut',
    },
    resetStart
  );

  // Hold the end of the dissolve briefly so the loop wraps smoothly.
  tl.set(target, { opacity: 1 }, resetStart + resetTotal + 0.15);

  // Start slightly into the focus wave so the opening frame already shows crisp-to-blur contrast.
  tl.time(0.55);
});
