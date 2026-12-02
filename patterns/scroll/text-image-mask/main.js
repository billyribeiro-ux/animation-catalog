/**
 * Text image mask. The headline exists twice, stacked: a stroked outline and the same words
 * filled with an artwork (background-clip: text). Scroll lifts a clip off the filled copy from
 * the bottom up, so the picture pours into the letters while the outline waits above it. The
 * artwork also drifts inside the letters as the level rises.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the fill lags behind the scroll
const START = 0.16; // scroll progress where the fill starts rising
const SPAN = 0.68; // share of the scroll the fill takes to reach the top
// ---------------------------------------------------------------------------------------------

const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const meter = document.querySelector('[data-meter]');

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const level = gsap.utils.clamp(0, 1, (self.progress - START) / SPAN);
        readout.textContent = String(Math.round(level * 100)).padStart(3, '0');
        gsap.set(meter, { scaleX: level });
      },
    },
  })
  .fromTo(
    fill,
    { clipPath: 'inset(100% 0% 0% 0%)', backgroundPosition: '50% 100%' },
    { clipPath: 'inset(0% 0% 0% 0%)', backgroundPosition: '50% 0%', ease: 'none', duration: SPAN },
    START,
  )
  .to({}, { duration: 1 - START - SPAN }, START + SPAN);
