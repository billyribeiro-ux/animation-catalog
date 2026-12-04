/**
 * Four-sided typographic prism. The cube carries one headline phrase per face; a clock
 * turns it exactly 90 degrees with a quintic in-out ease, holds the arriving phrase, and
 * turns again — while a slow sinusoidal sway on rotateX keeps the object feeling physical.
 * Everything is a pure function of the ticker clock, so the loop seeks and repeats cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 1.25; // seconds for one 90-degree quarter turn
const HOLD = 1.05; // seconds a phrase holds facing the viewer
const SWAY = 6; // degrees the prism tips as it breathes
const SWAY_PERIOD = 4.6; // seconds for one full sway cycle
const FACE_COUNT = 4;
const PHRASES = ['mass', 'void', 'light', 'order'];
// ---------------------------------------------------------------------------------------------

const cube = document.querySelector('[data-cube]');
const faceNo = document.querySelector('[data-face-no]');
const faceName = document.querySelector('[data-face-name]');
const ticks = [...document.querySelectorAll('[data-tick]')];

let pull = 168;

function layout() {
  const w = cube.offsetWidth || 560;
  pull = Math.round(w * 0.3);
}
window.addEventListener('resize', layout);
layout();

// Quintic in-out: the quarter turn leaves and arrives gently, travelling fast through 45°.
function turn(u) {
  const x = Math.min(1, Math.max(0, u));
  return x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2;
}

let current = -1;
function setFace(index) {
  if (index === current) return;
  current = index;
  faceNo.textContent = `0${index + 1}`;
  faceName.textContent = PHRASES[index];
  ticks.forEach((tick, i) => tick.classList.toggle('on', i === index));
}

gsap.ticker.add(() => {
  const t = gsap.ticker.time;
  const cycle = STEP + HOLD;
  const k = Math.floor(t / cycle);
  const local = t - k * cycle;
  const angle = -(k + turn(local / STEP)) * 90;
  const sway = SWAY * Math.sin((Math.PI * 2 * t) / SWAY_PERIOD);
  cube.style.transform = `translateZ(${-pull}px) rotateX(${sway.toFixed(3)}deg) rotateY(${angle.toFixed(3)}deg)`;
  const shown = local < STEP * 0.5 ? k : k + 1;
  setFace(((shown % FACE_COUNT) + FACE_COUNT) % FACE_COUNT);
});
