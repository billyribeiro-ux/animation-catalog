/**
 * Line read: the essay is split into lines after the fonts are ready, every line starts dim,
 * and one scrubbed timeline brightens them strictly in order as the block travels up the
 * viewport. Nothing moves; only the light on the line changes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DIM = 0.13; // opacity of a line before the reader reaches it
const STEP = 0.6; // timeline position offset between successive lines (1 = no overlap)
const SCRUB = 0.4; // seconds the light lags behind the scroll
const START = 'top 82%'; // first line begins brightening here
const END = 'bottom 66%'; // last line is fully lit here
// ---------------------------------------------------------------------------------------------

const essay = document.querySelector('[data-essay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  // autoSplit re-splits on resize; onSplit returns the timeline so the re-split stays clean.
  SplitText.create(essay, {
    type: 'lines',
    autoSplit: true,
    onSplit(self) {
      if (reduced) {
        gsap.set(self.lines, { opacity: 1 });
        return;
      }
      const timeline = gsap.timeline({
        defaults: { ease: 'none', duration: 1 },
        scrollTrigger: { trigger: essay, start: START, end: END, scrub: SCRUB },
      });
      self.lines.forEach((line, index) => {
        timeline.fromTo(line, { opacity: DIM }, { opacity: 1 }, index * STEP);
      });
      return timeline;
    },
  });
});
