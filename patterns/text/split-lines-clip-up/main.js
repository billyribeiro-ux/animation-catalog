/**
 * Line clip-up reveal. The headline and dek are split into lines after the fonts are ready,
 * each line is wrapped in an overflow-clipped mask by SplitText, and the lines rise into view
 * a beat apart while the masthead, kicker and byline settle around them. A live clock in the
 * masthead keeps the page moving after the entrance has finished.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 120; // percent of a line's height it starts below its mask
const LINE_DURATION = 1.15; // seconds for one line to arrive
const LINE_STAGGER = 0.16; // seconds between successive headline lines
const EASE = 'power4.out'; // a strong out curve reads best through a mask
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tick = () => {
  document.querySelector('[data-clock]').textContent = new Date().toTimeString().slice(0, 8);
};
tick();
setInterval(tick, 1000);

if (reduced) {
  document.querySelectorAll('[data-split], [data-split-dek]').forEach((el) => {
    el.style.visibility = 'visible';
  });
} else {
  gsap
    .timeline()
    .from('[data-rule]', { scaleX: 0, duration: 0.7, ease: 'power3.inOut' }, 0)
    .from('[data-kicker]', { autoAlpha: 0, y: 14, duration: 0.45, ease: 'power2.out' }, 0.05)
    .from('.byline > *', { autoAlpha: 0, y: 18, duration: 0.6, stagger: 0.12, ease: 'power2.out' }, 2.2);

  document.fonts.ready.then(() => {
    // autoSplit re-splits when the width or fonts change; onSplit returns the animation so
    // SplitText can revert and replay it cleanly after a re-split.
    SplitText.create('[data-split]', {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        gsap.set(self.elements, { autoAlpha: 1 });
        return gsap.from(self.lines, {
          yPercent: RISE,
          duration: LINE_DURATION,
          ease: EASE,
          stagger: LINE_STAGGER,
          delay: 0.15,
        });
      },
    });

    SplitText.create('[data-split-dek]', {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        gsap.set(self.elements, { autoAlpha: 1 });
        return gsap.from(self.lines, {
          yPercent: 110,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.09,
          delay: 1.6,
        });
      },
    });
  });
}
