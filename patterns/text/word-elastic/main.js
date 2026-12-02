/**
 * Elastic word pop: each headline is split into words and every word scales up from a point
 * with an elastic overshoot, staggered a beat apart, when its block scrolls into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.15; // seconds for one word to pop in
const STAGGER = 0.07; // seconds between successive words
const EASE = 'elastic.out(1, 0.52)'; // lower second value wobbles longer
const FROM_SCALE = 0.25; // scale each word starts from
const START = 'top 82%'; // when a block begins popping
const ONCE = true; // play only on first entry
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-pop]').forEach((element) => {
    const split = SplitText.create(element, { type: 'words' });
    const tween = gsap.from(split.words, {
      opacity: 0,
      scale: FROM_SCALE,
      transformOrigin: '50% 62%',
      duration: DURATION,
      ease: EASE,
      stagger: STAGGER,
      scrollTrigger: { trigger: element, start: START, once: ONCE },
    });
    if (reduced) {
      if (tween.scrollTrigger) tween.scrollTrigger.kill();
      tween.kill();
      split.revert();
    }
  });
});
