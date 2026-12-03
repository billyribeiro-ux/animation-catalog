/**
 * Spotlight Sweep Diagonal Bar.
 *
 * Stacks a crisp high-micro-contrast exposure directly above a dark low-key print and masks
 * the lit layer with a soft-edged diagonal gradient bar that sweeps cleanly from upper-left
 * to lower-right as you scroll, paired with a subtle warm optical sheen.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_ANGLE_DEG = 122; // diagonal angle of the light bar in degrees
const BEAM_HALF_WIDTH = 16; // half-width of the bright beam core in gradient percent
const BEAM_FEATHER = 12; // softness on each edge of the diagonal spotlight
const SWEEP_START = 16; // beam center at scroll 0% so the light visibly enters the top-left
const SWEEP_END = 84; // beam center at scroll 100% lighting the lower-right corner
const SCRUB = 0.5; // seconds the spotlight lags behind scroll
// ---------------------------------------------------------------------------------------------

const lit = document.querySelector('[data-lit]');
const sheen = document.querySelector('[data-sheen]');
const angleEl = document.querySelector('[data-angle]');
const posEl = document.querySelector('[data-pos]');
const dotEl = document.querySelector('[data-dot]');

angleEl.textContent = `${BEAM_ANGLE_DEG}°`;

const state = { progress: 0 };

function render() {
  const p = state.progress;
  const center = SWEEP_START + (SWEEP_END - SWEEP_START) * p;
  const s0 = center - BEAM_HALF_WIDTH - BEAM_FEATHER;
  const s1 = center - BEAM_HALF_WIDTH;
  const s2 = center + BEAM_HALF_WIDTH;
  const s3 = center + BEAM_HALF_WIDTH + BEAM_FEATHER;

  const maskGrad = `linear-gradient(${BEAM_ANGLE_DEG}deg, transparent ${s0.toFixed(1)}%, #000 ${s1.toFixed(1)}%, #000 ${s2.toFixed(1)}%, transparent ${s3.toFixed(1)}%)`;
  lit.style.webkitMaskImage = maskGrad;
  lit.style.maskImage = maskGrad;

  const sheenGrad = `linear-gradient(${BEAM_ANGLE_DEG}deg, transparent ${(s0 + 3).toFixed(1)}%, rgba(255, 240, 210, 0.14) ${center.toFixed(1)}%, transparent ${(s3 - 3).toFixed(1)}%)`;
  sheen.style.background = sheenGrad;

  posEl.textContent = `Sweep ${String(Math.round(center)).padStart(2, '0')}%`;
  gsap.set(dotEl, { x: p * (150 - 24) });
}

render();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: render,
  },
  0,
);
