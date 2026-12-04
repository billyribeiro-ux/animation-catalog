/**
 * Duotone split wipe. Two identical copies of the headline sit in the same box:
 * an ink original below and a vermilion ghost above. Scroll scrubs a diagonal
 * clip polygon across the ghost, so a crisp colour boundary sweeps across the
 * type, and a paper-coloured hairline rides the boundary like a print slit.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the wipe trails the scroll
const LEAN = 0.3; // diagonal lean of the boundary, as a fraction of the width
const SLIT = 3; // px of paper between the two inks
const TRAVEL = 1.5; // the boundary crosses this fraction of the width, from -50% to 100%
// ---------------------------------------------------------------------------------------------

const duo = document.querySelector('[data-duo]');
const wipe = document.querySelector('[data-wipe]');
const edge = document.querySelector('[data-edge]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = { p: reduced ? 0.5 : 0 };

function apply() {
  const w = duo.clientWidth;
  const h = duo.clientHeight;
  const lean = LEAN * w;
  const xt = (state.p * TRAVEL - 0.5) * w; // boundary x at the top of the block
  const xb = xt + lean; // boundary x at the bottom
  wipe.style.clipPath = `polygon(0px 0px, ${(xt + SLIT).toFixed(1)}px 0px, ${(xb + SLIT).toFixed(1)}px ${h}px, 0px ${h}px)`;
  gsap.set(edge, {
    height: Math.hypot(h, lean) + 8,
    x: (xt + xb) / 2,
    xPercent: -50,
    yPercent: -50,
    rotation: -(Math.atan(lean / h) * 180) / Math.PI,
  });
  readout.textContent = String(Math.round(state.p * 100)).padStart(3, '0');
  gsap.set(fill, { scaleX: state.p });
}

apply();

if (!reduced) {
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  timeline.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);
}

window.addEventListener('resize', apply);
