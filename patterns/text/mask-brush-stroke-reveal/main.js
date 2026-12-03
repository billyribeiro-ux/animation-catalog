/**
 * Brush-stroke reveal. The headline is SVG text masked by a ragged ink band; the band sweeps
 * left to right as the page scrolls, laying the letters down behind its leading edge. A ghost
 * outline of the same type sits underneath, so the composition holds before, during and after
 * the sweep. The initial offset is applied with a plain set before the timeline is built.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = -1520; // brush x offset at scroll 0, in SVG user units; it travels to 0
const SCRUB = 0.7; // seconds the brush lags behind the scroll
// ---------------------------------------------------------------------------------------------

const brush = document.querySelector('[data-brush]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const apply = (x) => brush.setAttribute('transform', `translate(${x} 0)`);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  apply(0);
  readout.textContent = '100';
  gsap.set(fill, { scaleX: 1 });
} else {
  apply(SWEEP);

  const brushX = { x: SWEEP };
  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });
  timeline.to(
    brushX,
    {
      x: 0,
      ease: 'none',
      duration: 1,
      onUpdate: () => apply(brushX.x),
    },
    0
  );
}
