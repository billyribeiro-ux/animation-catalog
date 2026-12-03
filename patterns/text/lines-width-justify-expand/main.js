/**
 * Lines Width Justify Expand: each line is a flex-justified row of words set inside a narrow
 * column; scrubbing scroll grows every line's width in staggered sequence from the narrow
 * measure out to 100% full justified width while widening Mona Sans font-stretch alongside it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the measure expansion lags behind scroll
const START_WIDTH = 48; // narrow column starting width in percent
const END_WIDTH = 100; // full justified column width in percent
const START_STRETCH = 86; // condensed Mona Sans width percentage at narrow measure
const END_STRETCH = 114; // expanded Mona Sans width percentage at full measure
const LINE_DURATION = 0.56; // fraction of the scroll timeline each line takes to expand
const STAGGER_SPAN = 0.44; // fraction of the timeline across which successive lines begin
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('.jline')];
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(lines, { width: `${END_WIDTH}%`, fontStretch: `${END_STRETCH}%` });
  gsap.set(fill, { scaleX: 1 });
  readout.textContent = `WIDTH ${END_WIDTH}%`;
} else {
  gsap.set(lines, {
    width: `${START_WIDTH}%`,
    fontStretch: `${START_STRETCH}%`,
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
        const pct = Math.round(START_WIDTH + (END_WIDTH - START_WIDTH) * st.progress);
        gsap.set(fill, { scaleX: st.progress });
        readout.textContent = `WIDTH ${String(pct).padStart(3, '0')}%`;
      },
    },
  });

  lines.forEach((line, index) => {
    const at = (index / total) * STAGGER_SPAN;
    timeline.to(
      line,
      {
        width: `${END_WIDTH}%`,
        fontStretch: `${END_STRETCH}%`,
        duration: LINE_DURATION,
        ease: EASE,
      },
      at
    );
  });
}
