/**
 * Pull quote border draw. The vertical accent rule draws down the margin first; only then do
 * the quote's words fade in one after another, and the attribution last. One scrubbed timeline
 * inside SplitText's onSplit keeps the whole sequence tied to scroll progress and re-builds
 * cleanly when the lines re-flow on resize.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the reveal lags behind the scroll
const START = 'top 80%'; // when the pull quote begins arriving
const END = 'top 28%'; // when the reveal is complete
const RULE_TIME = 0.34; // share of the timeline spent drawing the rule
const WORD_STAGGER = 0.028; // seconds between successive words
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const figure = document.querySelector('.pullquote');
  const rule = figure.querySelector('.rule');
  const quote = figure.querySelector('blockquote');
  const caption = figure.querySelector('figcaption');

  gsap.set(rule, { scaleY: 0 });
  gsap.set(caption, { autoAlpha: 0, y: 10 });

  const split = SplitText.create(quote, {
    type: 'words',
    autoSplit: true,
    onSplit(self) {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: figure, start: START, end: END, scrub: SCRUB },
      });
      tl.fromTo(rule, { scaleY: 0 }, { scaleY: 1, duration: RULE_TIME, ease: 'power2.inOut' }, 0)
        .fromTo(
          self.words,
          { autoAlpha: 0, yPercent: 60 },
          { autoAlpha: 1, yPercent: 0, duration: 0.16, stagger: WORD_STAGGER, ease: 'power2.out' },
          RULE_TIME - 0.04
        )
        .fromTo(caption, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.14 }, 0.9);
      return tl;
    },
  });

  if (reduced) {
    split.revert();
    gsap.set(rule, { scaleY: 1 });
    gsap.set(caption, { autoAlpha: 1, y: 0 });
  }
});
