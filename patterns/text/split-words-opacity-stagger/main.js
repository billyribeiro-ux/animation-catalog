/**
 * Word opacity stagger under a scroll scrub. The passage is split into words after the fonts
 * are ready; every word rests dim and low, and a single scrubbed timeline lights them up one
 * after another — each word brightening to full opacity while drifting up to its baseline —
 * so the scroll position decides how far through the sentence the light has travelled.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the reveal lags behind the scroll
const START_OPACITY = 0.13; // opacity a word rests at before the scroll reaches it
const DRIFT = 34; // percent of the word's height it rises while lighting up
const TAIL = 0.3; // share of the scroll range one word's own tween takes
// ---------------------------------------------------------------------------------------------

const passage = document.querySelector('[data-passage]');
const fill = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let split = null;
let timeline = null;

function build() {
  split = SplitText.create(passage, { type: 'words' });
  const words = split.words;
  if (reduced) {
    gsap.set(words, { opacity: 1, yPercent: 0 });
    return;
  }
  gsap.set(words, { opacity: START_OPACITY, yPercent: DRIFT });
  timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });
  timeline.to(
    words,
    {
      opacity: 1,
      yPercent: 0,
      duration: TAIL,
      stagger: (1 - TAIL) / Math.max(1, words.length - 1),
    },
    0
  );
}

document.fonts.ready.then(build);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (timeline) {
      timeline.scrollTrigger.kill();
      timeline.kill();
      timeline = null;
    }
    if (split) {
      split.revert();
      split = null;
    }
    build();
    ScrollTrigger.refresh();
  }, 200);
});
