/**
 * Pinned cube rotation: a CSS 3D cube sits in a sticky stage. Scroll turns it a quarter
 * turn per step with dwell easing, so each face rests squarely on its stop before the next
 * quarter turn begins. A readout and four tick marks track which face is presented.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the cube lags behind the scroll
const QUARTER_TURNS = 3; // three 90-degree steps present the four side faces
const FACE_NAMES = ['01 — Quarry', '02 — Weave', '03 — Dye', '04 — Finish'];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const cube = document.querySelector('[data-cube]');
const label = document.querySelector('[data-face-label]');
const dots = [...document.querySelectorAll('[data-dots] span')];

const sizeStage = () => {
  const size = Math.round(Math.min(window.innerWidth * 0.36, window.innerHeight * 0.5));
  cube.style.width = `${size}px`;
  cube.style.height = `${size}px`;
  cube.style.setProperty('--half', `${size / 2}px`);
};
sizeStage();

// Dwell easing: rest on each quarter turn, travel smoothly between rests.
const dwell = (progress) => {
  const scaled = progress * QUARTER_TURNS;
  const segment = Math.min(QUARTER_TURNS - 1, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / QUARTER_TURNS;
};

let last = 0;
const apply = (progress) => {
  last = progress;
  const presented = dwell(progress) * QUARTER_TURNS;
  // Negative rotation presents faces 1, 2, 3, 4 in order.
  cube.style.transform = `rotateY(${(-presented * 90).toFixed(3)}deg)`;
  const active = Math.round(presented);
  label.textContent = FACE_NAMES[active];
  dots.forEach((dot, index) => dot.classList.toggle('on', index === active));
};
apply(0);

const proxy = { t: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(proxy, { t: 1, duration: 1, onUpdate: () => apply(proxy.t) }, 0);

window.addEventListener('resize', () => {
  sizeStage();
  apply(last);
});
