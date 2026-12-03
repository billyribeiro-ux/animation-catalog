/**
 * Lines Slide Opposite Skew: numbered manifesto lines slide in horizontally from alternating
 * sides with a shear that eases back to true, scrubbed along the scroll timeline so the skew
 * visibly settles as each line lands.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the slide lags behind scroll
const TRAVEL = 32; // xPercent offset each line starts from on alternating sides
const SKEW = 16; // degrees of shear at entry, eased to zero as the line settles
const START_OPACITY = 0.38; // initial visibility so opposing skew reads clearly at scroll 0
const LINE_DURATION = 0.52; // fraction of the scroll timeline each line takes to land
const STAGGER = 0.12; // fraction of the timeline between successive line starts
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('.statement')];
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(fill, { scaleX: 1 });
  readout.textContent = '100%';
} else {
  lines.forEach((line, index) => {
    const fromLeft = index % 2 === 0;
    gsap.set(line, {
      xPercent: fromLeft ? -TRAVEL : TRAVEL,
      skewX: fromLeft ? -SKEW : SKEW,
      opacity: START_OPACITY,
    });
  });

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
    timeline.to(
      line,
      {
        xPercent: 0,
        skewX: 0,
        opacity: 1,
        duration: LINE_DURATION,
        ease: EASE,
      },
      index * STAGGER
    );
  });
}
