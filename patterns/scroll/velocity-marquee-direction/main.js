/**
 * Velocity marquee. The band drifts leftward at a baseline speed on its own; scroll velocity
 * is fed into a smoothed boost, so a downward scroll makes it race, coasting decays back to
 * the baseline, and a strong upward scroll flips the net speed negative and the line walks
 * backward. A small HUD reads out the live direction and speed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 90;    // px/s the band drifts while the page is still
const BOOST_GAIN = 0.35;  // band px/s added per px/s of scroll velocity
const MAX_SPEED = 2200;   // clamp on the boost so a long fling never runs away
const SMOOTH = 5;         // how quickly the boost follows scroll velocity (per second)
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const seq = document.querySelector('[data-seq]');
const dirEl = document.querySelector('[data-dir]');
const speedEl = document.querySelector('[data-speed]');

// Duplicate the sequence until the strip is several viewports wide.
for (let i = 0; i < 5; i++) track.append(seq.cloneNode(true));

let width = seq.offsetWidth;
const measure = () => {
  width = seq.offsetWidth;
};
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);

const wrapX = gsap.utils.wrap(-width, 0);
let x = 0;
let boost = 0;
let lastY = window.scrollY;

gsap.ticker.add((time, deltaMs) => {
  const dt = Math.min(deltaMs, 100) / 1000;
  const y = window.scrollY;
  const scrollVelocity = dt > 0 ? (y - lastY) / dt : 0;
  lastY = y;
  const target = gsap.utils.clamp(-MAX_SPEED, MAX_SPEED, scrollVelocity * BOOST_GAIN);
  boost += (target - boost) * Math.min(1, dt * SMOOTH);
  const speed = BASE_SPEED + boost;
  x = wrapX(x - speed * dt);
  gsap.set(track, { x });
  dirEl.textContent = speed >= 0 ? '←' : '→';
  speedEl.textContent = String(Math.round(Math.abs(speed))).padStart(4, '0');
});
