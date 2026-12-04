/**
 * Scroll-driven KPI count-up. One scrubbed timeline maps the page's scroll to a
 * progress value; every figure applies a cubic ease-out to that progress, so the
 * numbers race upward early and glide into their final values. Tabular numerals
 * keep each intermediate reading from jittering as digits change.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TARGET = 84312; // the headline figure
const EASE_POWER = 3; // exponent of the ease-out: 3 is cubic
const SCRUB = 0.6; // seconds the count trails the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const big = document.querySelector('[data-big]');
const subs = [...document.querySelectorAll('[data-sub]')].map((el) => ({
  el,
  target: parseFloat(el.dataset.sub),
  decimals: Number(el.dataset.decimals || 0),
}));

const state = { p: reduced ? 1 : 0 };

function apply() {
  const eased = 1 - Math.pow(1 - state.p, EASE_POWER);
  big.textContent = Math.round(TARGET * eased).toLocaleString('en-US');
  subs.forEach((sub) => {
    sub.el.textContent = (sub.target * eased).toFixed(sub.decimals);
  });
}

apply();

if (!reduced) {
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  timeline.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);
}

window.addEventListener('resize', apply);
