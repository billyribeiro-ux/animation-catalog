/**
 * Linear CSS mask wipe scrubbed by scroll.
 * Animates a linear-gradient mask-image stop across a layered editorial frame so the
 * top artwork wipes diagonally over the base plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the wipe lags behind the scroll
const ANGLE = 108; // gradient angle in degrees
const FEATHER = 14; // soft edge width in percentage points
// ---------------------------------------------------------------------------------------------

const wipeEl = document.querySelector('[data-wipe]');
const topImg = document.querySelector('[data-top-img]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const state = { pos: 14, progress: 0 };

function render() {
  wipeEl.style.setProperty('--pos', `${state.pos.toFixed(1)}%`);
  wipeEl.style.setProperty('--feather', `${FEATHER}%`);
  wipeEl.style.setProperty('--angle', `${ANGLE}deg`);
  topImg.style.transform = `scale(${(1.06 - state.progress * 0.06).toFixed(4)})`;
  fill.style.transform = `scaleX(${state.progress.toFixed(4)})`;
  readout.textContent = `WIPE ${String(Math.round(state.progress * 100)).padStart(3, '0')}% · ${ANGLE}°`;
}

render();

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  pos: 118,
  progress: 1,
  onUpdate: render,
}, 0);
