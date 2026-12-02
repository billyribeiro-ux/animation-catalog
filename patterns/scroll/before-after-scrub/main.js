/**
 * Before / after scrub. A full-bleed frame holds two copies of the same picture: the restored
 * one underneath and the faded one on top, clipped to the left of a divider. Scroll moves the
 * divider from the right edge to the left, so the restored image is swept in pixel by pixel.
 * No dragging, no handles to chase: the comparison is tied to the reader's scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the divider lags behind the scroll
const START = 0.12; // scroll progress where the divider starts moving
const SPAN = 0.74; // share of the scroll the sweep takes
const EDGE_FADE = 8; // percent of travel at each end where the handle fades out
// ---------------------------------------------------------------------------------------------

const before = document.querySelector('[data-before]');
const divider = document.querySelector('[data-divider]');
const handle = document.querySelector('.handle');
const readout = document.querySelector('[data-readout]');
const marker = document.querySelector('[data-ruler]');
const sweep = { x: 100 }; // divider position in percent of the frame width

function render() {
  const { x } = sweep;
  before.style.clipPath = `inset(0% ${100 - x}% 0% 0%)`;
  divider.style.left = `${x}%`;
  marker.style.left = `${100 - x}%`;
  gsap.set(handle, { autoAlpha: gsap.utils.clamp(0, 1, Math.min(x, 100 - x) / EDGE_FADE) });
  readout.textContent = String(Math.round(100 - x)).padStart(3, '0');
}

// One timeline spans the whole track, so scroll progress and sweep progress are the same number.
gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  })
  .to(sweep, { x: 0, ease: 'none', duration: SPAN, onUpdate: render }, START)
  .to({}, { duration: 1 - START - SPAN }, START + SPAN);

render();
