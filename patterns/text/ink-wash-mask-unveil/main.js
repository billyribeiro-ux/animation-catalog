/**
 * Ink wash mask unveil: an organic multi-lobe radial ink-wash clip-path expands behind a bold
 * serif title on scroll, revealing high-contrast cream lettering over deep sumi ink.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the ink wash lags behind scroll
const MIN_RADIUS = 12; // starting radius as a percentage of viewport diagonal
const MAX_RADIUS = 78; // ending radius as a percentage of viewport diagonal
const LOBES = 56; // polygon vertices for the organic ink edge
const WOBBLE = 0.14; // organic irregularity amplitude
// ---------------------------------------------------------------------------------------------

const inkLayer = document.querySelector('[data-ink]');
const state = { progress: 0 };

function buildOrganicPolygon(progress) {
  const rBase = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * progress;
  const phase = progress * 1.8;
  const pts = [];

  for (let i = 0; i < LOBES; i++) {
    const theta = (i / LOBES) * Math.PI * 2;
    const wave =
      Math.sin(theta * 3 + phase) * 0.5 +
      Math.cos(theta * 5 - phase * 1.3) * 0.32 +
      Math.sin(theta * 8 + phase * 0.7) * 0.18;
    const r = rBase * (1 + wave * WOBBLE * (1 - progress * 0.35));
    const x = 50 + Math.cos(theta) * r;
    const y = 50 + Math.sin(theta) * r * 1.25;
    pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${pts.join(', ')})`;
}

function render() {
  inkLayer.style.clipPath = buildOrganicPolygon(state.progress);
}

render();

gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: render,
});
