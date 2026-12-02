/**
 * Lines scrubbed by scroll. Every block is split into masked lines after the fonts are ready,
 * and each block's cascade is mapped onto that block's own passage through the viewport with
 * scrub: the lines are a function of scroll position, so scrolling back lowers them again.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.35; // seconds the lines trail the scroll
const START = 'top 98%'; // a block starts rising as its top enters the viewport
const END = 'top 40%'; // and is fully risen once it reaches mid-page
const OVERLAP = 0.55; // share of one line's travel that overlaps the next line's
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A quiet edge rail reports overall page progress.
gsap.to('[data-progress]', {
  scaleY: 1,
  ease: 'none',
  scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.3 },
});

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-scrub]').forEach((element) => {
    const split = SplitText.create(element, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        const timeline = gsap.timeline({
          scrollTrigger: { trigger: element, start: START, end: END, scrub: SCRUB },
        });
        self.lines.forEach((line, index) => {
          timeline.fromTo(line, { yPercent: 112 }, { yPercent: 0, duration: 1, ease: EASE }, index * OVERLAP);
        });
        return timeline;
      },
    });
    if (reduced) split.revert();
  });
});
