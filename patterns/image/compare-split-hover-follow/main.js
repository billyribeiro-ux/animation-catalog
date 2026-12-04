/**
 * Boundary follow: a vertical comparison line between a press proof and the original scan
 * tracks the pointer's x with an exponential lerp, so it keeps travelling briefly after the
 * pointer stops and settles gently. The boundary drives a clip-path and a marker readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START = 0.62; // boundary fraction on load, off-centre so the first move is visible
const FOLLOW = 3.2; // lerp rate per second; higher snaps harder, lower drifts longer
const EDGE = 0.02; // closest the boundary may come to either edge
const INTRO = 0.9; // seconds for the page chrome to settle in
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const marker = document.querySelector('[data-marker]');

let target = START;
let current = START;

const apply = () => {
  stage.style.setProperty('--b', current.toFixed(4));
  marker.textContent = `BOUNDARY ${String(Math.round(current * 100)).padStart(3, '0')}`;
};

stage.addEventListener('pointermove', (event) => {
  const box = stage.getBoundingClientRect();
  target = Math.min(1 - EDGE, Math.max(EDGE, (event.clientX - box.left) / box.width));
});

let last = performance.now();
const frame = (now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  current += (target - current) * (1 - Math.exp(-FOLLOW * dt));
  apply();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

gsap.from(['.head', '.foot', '.side'], {
  autoAlpha: 0,
  y: 16,
  duration: INTRO,
  stagger: 0.08,
  ease: 'power2.out',
  delay: 0.2,
});
