/**
 * Radial loupe lens: a circular window rides the pressed pointer across a scanned plate.
 * Inside the ring the warm print grade shows; outside it, the cool camera original stays.
 * The lens position drives a circle() clip-path, the ring and an x/y readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_R = 150; // loupe radius in px
const START = { x: 0.5, y: 0.5 }; // loupe centre on load, as fractions of the stage
const INTRO = 0.9; // seconds for the page chrome to settle in
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

stage.style.setProperty('--r', `${LENS_R}px`);

let fx = START.x;
let fy = START.y;
let box = null;
let dragging = false;

const pad4 = (value) => String(Math.round(value)).padStart(4, '0');

const apply = () => {
  const x = fx * box.width;
  const y = fy * box.height;
  stage.style.setProperty('--lx', `${x.toFixed(1)}px`);
  stage.style.setProperty('--ly', `${y.toFixed(1)}px`);
  readout.textContent = `X ${pad4(x)} · Y ${pad4(y)}`;
};

const measure = () => {
  box = stage.getBoundingClientRect();
  apply();
};

const follow = (event) => {
  fx = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  fy = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
  apply();
};

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  stage.classList.add('dragging');
  try {
    stage.setPointerCapture(event.pointerId);
  } catch {}
  follow(event);
});
// A native image drag would swallow the pointermove stream mid-drag.
stage.addEventListener('dragstart', (event) => event.preventDefault());
stage.addEventListener('pointermove', (event) => {
  if (dragging) follow(event);
});
const release = () => {
  dragging = false;
  stage.classList.remove('dragging');
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
window.addEventListener('blur', release);

window.addEventListener('resize', measure);
measure();

gsap.from(['.head', '.readout', '.foot'], {
  autoAlpha: 0,
  y: 16,
  duration: INTRO,
  stagger: 0.09,
  ease: 'power2.out',
  delay: 0.2,
});
