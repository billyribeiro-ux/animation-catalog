/**
 * End-credit roll scrubbed by scroll. The credits are one tall column translated under a
 * fixed viewport; every billing block eases from dim and slightly small to full brightness
 * and scale as it crosses the fixed credit line at screen centre — the way a film settles
 * names into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the roll lags behind the scroll
const TRACK_VH = 640; // scroll track length, in viewport heights
const SETTLE_RANGE = 0.42; // fraction of the viewport over which a credit settles in
const FIRST_REST = 0.62; // where the first credit sits at scroll 0, as a fraction of vh
const REEL_SECONDS = 450; // imaginary reel length behind the timecode readout
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const roll = document.querySelector('[data-roll]');
const credits = Array.from(document.querySelectorAll('[data-credit]'));
const readout = document.querySelector('[data-readout]');
track.style.height = TRACK_VH + 'vh';

let vh = window.innerHeight;
let y0 = 0;
let yEnd = 0;
let centers = [];
let progress = 0;

function measure() {
  vh = window.innerHeight;
  gsap.set(roll, { xPercent: -50 });
  centers = credits.map((el) => el.offsetTop + el.offsetHeight / 2);
  y0 = vh * FIRST_REST - centers[0];
  yEnd = vh * 0.5 - centers[centers.length - 1];
}

function render(p) {
  progress = p;
  const y = y0 + (yEnd - y0) * p;
  gsap.set(roll, { y });
  const line = vh * 0.5;
  const range = vh * SETTLE_RANGE;
  for (let i = 0; i < credits.length; i++) {
    let t = 1 - Math.abs(y + centers[i] - line) / range;
    t = t <= 0 ? 0 : t * t * (3 - 2 * t);
    const el = credits[i];
    el.style.opacity = (0.12 + 0.88 * t).toFixed(3);
    el.style.transform = 'scale(' + (0.93 + 0.07 * t).toFixed(4) + ')';
  }
  const secs = Math.round(p * REEL_SECONDS);
  readout.textContent =
    'REEL ' + String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0') + ' / 07:30';
}

document.fonts.ready.then(() => {
  measure();
  render(0);
  const state = { p: 0 };
  gsap.to(state, {
    p: 1,
    ease: 'none',
    duration: 1,
    onUpdate: () => render(state.p),
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
});

window.addEventListener('resize', () => {
  measure();
  render(progress);
});
