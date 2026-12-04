/**
 * Gliding readout on a filling bar. One scrubbed timeline maps the page's scroll
 * to a release progress; the bar fills with that progress and the big percentage
 * numeral glides horizontally above the bar, riding its leading edge, clamped so
 * it never runs past the right end. Phase chips light up as thresholds pass.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the fill trails the scroll
const PHASE_STOPS = [0.28, 0.58, 0.85]; // progress at which each phase chip lights up
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const bar = document.querySelector('[data-bar]');
const fillbar = document.querySelector('[data-fill]');
const pct = document.querySelector('[data-pct]');
const num = document.querySelector('[data-num]');
const phases = [...document.querySelectorAll('[data-phase]')];

const state = { p: reduced ? 0.6 : 0 };

function apply() {
  const w = bar.clientWidth;
  fillbar.style.width = `${(state.p * 100).toFixed(2)}%`;
  num.textContent = String(Math.round(state.p * 100));
  const x = state.p * w;
  gsap.set(pct, { x: Math.min(x, w - pct.offsetWidth) });
  phases.forEach((chip, i) => chip.classList.toggle('on', state.p >= PHASE_STOPS[i]));
}

apply();

if (!reduced) {
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  timeline.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);
}

window.addEventListener('resize', apply);
