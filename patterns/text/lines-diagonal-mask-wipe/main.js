/**
 * Lines Diagonal Mask Wipe: splits a display headline into lines via SplitText and drives a
 * slanted CSS polygon clip-path across each line in staggered order along a scrubbed scroll
 * timeline, backed by a low-contrast ghost layer so the diagonal slice edge reads crisply.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the wipe lags behind scroll
const LINE_DURATION = 0.48; // fraction of the scroll timeline each line takes to wipe across
const STAGGER_SPAN = 0.52; // fraction of the timeline over which successive lines begin
const FIRST_PEEK = 0.24; // initial wipe on line 1 so the diagonal slice is visible at rest
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'lines',
    linesClass: 'wipe-line',
    autoSplit: true,
    onSplit(self) {
      const lines = self.lines;
      if (reduced) {
        gsap.set(lines, { '--wipe': 1 });
        gsap.set(fill, { scaleX: 1 });
        readout.textContent = '100%';
        return null;
      }

      lines.forEach((line, index) => {
        gsap.set(line, { '--wipe': index === 0 ? FIRST_PEEK : 0 });
      });

      const total = Math.max(1, lines.length - 1);
      const timeline = gsap.timeline({
        defaults: { duration: 1 },
        scrollTrigger: {
          trigger: '[data-track]',
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
          onUpdate(st) {
            gsap.set(fill, { scaleX: st.progress });
            readout.textContent = `${String(Math.round(st.progress * 100)).padStart(3, '0')}%`;
          },
        },
      });

      lines.forEach((line, index) => {
        const at = (index / total) * STAGGER_SPAN;
        timeline.to(
          line,
          {
            '--wipe': 1,
            duration: LINE_DURATION,
            ease: EASE,
          },
          at
        );
      });

      return timeline;
    },
  });

  if (reduced) split.revert();
});
