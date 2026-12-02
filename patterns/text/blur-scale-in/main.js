/**
 * Blur scale-in: statements are split into characters once the fonts are ready. As a statement
 * rises through the lower half of the viewport, each character grows from small and blurred to
 * sharp, in reading order, with the scroll setting the pace.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const FROM_SCALE = 0.5; // starting size of each character
const FROM_BLUR = 14; // starting blur in px
const FROM_OPACITY = 0; // starting opacity
const STAGGER = 0.035; // seconds between characters, mapped onto the scroll range
const START = 'top 100%'; // begins when the statement's top meets the bottom of the viewport
const END = 'top 40%'; // fully sharp once the top reaches 40% of the viewport height
const SCRUB = 0.5; // seconds the characters lag behind the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-focus]').forEach((element) => {
    // autoSplit re-splits on resize; returning the tween from onSplit lets SplitText revert and
    // rebuild it cleanly after each re-split.
    const split = SplitText.create(element, {
      type: 'words,chars',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.chars, {
          scale: FROM_SCALE,
          opacity: FROM_OPACITY,
          filter: `blur(${FROM_BLUR}px)`,
          transformOrigin: '50% 100%',
          stagger: STAGGER,
          ease: 'power2.out',
          scrollTrigger: { trigger: element, start: START, end: END, scrub: SCRUB },
        });
      },
    });
    if (reduced) split.revert();
  });
});
