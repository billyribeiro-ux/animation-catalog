/**
 * Slide behind mask: every line is wrapped in a clipped mask and starts fully to one side of
 * it. As the block scrolls in, the lines glide across behind the mask and settle at x = 0.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the lines lag behind the scroll
const START = 'top 96%'; // a block starts sliding as its top enters the viewport
const END = 'top 82%'; // ...and has settled before it climbs past 82% — reachable even for
// the last row at full scroll, so every line lands settled instead of freezing mid-mask
const STAGGER = 0.12; // timeline time between the lines of one block
const OFFSET = 105; // percent of the mask width the lines start beyond its edge
const SIDE = -1; // -1 slides in from the left, 1 from the right
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  if (reduced) return;
  document.querySelectorAll('.js-slide').forEach((block) => {
    SplitText.create(block, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          xPercent: OFFSET * SIDE,
          duration: 1,
          ease: 'power2.out',
          stagger: STAGGER,
          scrollTrigger: { trigger: block, start: START, end: END, scrub: SCRUB },
        });
      },
    });
  });
});
