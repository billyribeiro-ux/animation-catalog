/**
 * Word-by-word reading reveal: each block is split into words at a muted ink opacity and
 * scrubbed to full strength as it crosses the viewport, so the reader's scroll is the light
 * source. Split after the fonts are ready; re-split on resize so lines never break stale.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const MUTED = 0.14; // opacity of the unlit ink; low but still readable as a shape
const DURATION = 0.3; // seconds one word spends brightening
const STAGGER = 0.035; // seconds between words; the overlap makes the paragraph a wave
const START = 'top 84%'; // when a block starts lighting
const END = 'bottom 58%'; // when a block is fully lit
const SCRUB = 0.5; // seconds the lighting lags the scroll
// ---------------------------------------------------------------------------------------------

const blocks = gsap.utils.toArray('[data-words]');
let splits = [];
let tweens = [];

function teardown() {
  tweens.forEach((tween) => {
    if (tween.scrollTrigger) tween.scrollTrigger.kill();
    tween.kill();
  });
  splits.forEach((split) => split.revert());
  splits = [];
  tweens = [];
}

function build() {
  teardown();
  blocks.forEach((block) => {
    const split = SplitText.create(block, { type: 'words' });
    splits.push(split);
    // A block at the very end of the page needs an end position past the last scroll
    // position, or its reveal can never complete.
    const end = block.closest('.colophon') ? 'bottom 115%' : END;
    tweens.push(
      gsap.fromTo(
        split.words,
        { opacity: MUTED },
        {
          opacity: 1,
          ease: 'none',
          duration: DURATION,
          stagger: STAGGER,
          scrollTrigger: { trigger: block, start: START, end, scrub: SCRUB },
        }
      )
    );
  });
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  document.fonts.ready.then(() => {
    build();
    let timer;
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(build, 250);
    });
  });
}
