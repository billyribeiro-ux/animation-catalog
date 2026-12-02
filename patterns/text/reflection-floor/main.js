/**
 * Reflection floor: a mirrored copy of the headline sits beneath a glossy horizon line.
 * Scrolling lifts the headline upward while its reflection separates downward, softens in blur,
 * and fades like an object rising over polished obsidian.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_PX = 76; // upward travel of the main headline
const REFLECTION_DROP = 64; // downward separation of the reflection
const MAX_BLUR = 9; // peak blur in px when fully lifted
const SCRUB = 0.7; // seconds the motion lags behind scroll
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('[data-title]');
const reflection = document.querySelector('[data-reflection]');
const readout = document.querySelector('[data-readout]');

const state = { progress: 0 };

function update(p) {
  const lift = p * LIFT_PX;
  const drop = p * REFLECTION_DROP;
  const blur = 1.5 + p * MAX_BLUR;
  const opacity = 0.85 - p * 0.55;
  const scaleY = -(0.86 - p * 0.24);
  const skew = -4 - p * 10;

  gsap.set(title, { y: -lift, scale: 1 + p * 0.05 });
  gsap.set(reflection, {
    y: drop,
    scaleY,
    skewX: skew,
    opacity,
    filter: `blur(${blur.toFixed(1)}px)`,
  });
  readout.textContent = `ELEVATION ${String(Math.round(lift)).padStart(2, '0')} PX`;
}

update(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: () => update(state.progress),
}, 0);
