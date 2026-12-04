/**
 * Architectural blueprint in depth: survey grid, plan walls and dimension callouts
 * sit on separate SVG groups. A scrubbed timeline drifts each group upward and
 * scales it about the drawing centre, proportionally to its depth weight, so the
 * schematic separates like layers of acetate as the page scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the layers lag behind the scroll
const SHIFT = 230; // px the deepest layer travels by the end of the scroll
const SCALE_GAIN = 0.14; // extra scale per unit of depth; 1 is the near layer
// ---------------------------------------------------------------------------------------------

const layers = [...document.querySelectorAll('[data-depth]')];
const readout = document.querySelector('[data-readout]');

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = self.progress.toFixed(2);
    },
  },
});

layers.forEach((layer) => {
  const depth = parseFloat(layer.dataset.depth);
  timeline.to(
    layer,
    {
      y: -SHIFT * depth,
      scale: 1 + depth * SCALE_GAIN,
      svgOrigin: '600 400',
      ease: 'none',
      duration: 1,
    },
    0,
  );
});

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
});
