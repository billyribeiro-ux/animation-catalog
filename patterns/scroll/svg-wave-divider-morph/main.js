/**
 * Wave section divider: the boundary between two page fields is a sampled sine wave whose
 * amplitude is keyed to scroll progress — crest up at the top of the page, flat at the still
 * line, fully inverted at the end — so the seam visibly hands over from one field to the next.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the wave lags behind the scroll
const AMPLITUDE = 90; // px of crest above and below the still line at the extremes
const CYCLES = 1.5; // full waves across the width
const HARMONIC = 0.12; // share of a second, smaller wave for texture
const RANGE_M = 2.4; // metres of tide the readout spans
// ---------------------------------------------------------------------------------------------

const W = 1440;
const H = 720;
const STILL = 430;
const SAMPLES = 48;

const fill = document.querySelector('[data-fill]');
const crest = document.querySelector('[data-crest]');
const levelEl = document.querySelector('[data-level]');
const stateEl = document.querySelector('[data-state]');

const waveY = (x, amp) => {
  const t = (x / W) * Math.PI * 2 * CYCLES - Math.PI; // crest sits at centre when amp > 0
  return STILL - amp * Math.sin(t) - amp * HARMONIC * Math.sin(2 * t + 1.1);
};

function render(progress) {
  const amp = AMPLITUDE * Math.cos(progress * Math.PI);
  let curve = '';
  for (let i = 0; i <= SAMPLES; i++) {
    const x = (W * i) / SAMPLES;
    curve += (i ? ' L' : 'M') + x.toFixed(1) + ',' + waveY(x, amp).toFixed(1);
  }
  fill.setAttribute('d', curve + ' L' + W + ',' + H + ' L0,' + H + ' Z');
  crest.setAttribute('d', curve);
  const level = (amp / AMPLITUDE) * RANGE_M;
  levelEl.textContent = (level < 0 ? '-' : '+') + Math.abs(level).toFixed(2) + ' m';
  stateEl.textContent = progress < 1 / 3 ? 'High water' : progress < 2 / 3 ? 'Slack' : 'Low water';
}

const proxy = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, { p: 1, ease: 'none', duration: 1, onUpdate: () => render(proxy.p) });

render(0);
