/**
 * Circular orbit ring. Eight framed photographs sit tangent to a circle, one
 * every 45°, inside a preserve-3d wheel that leans back under a perspective.
 * A gsap.ticker drives the wheel's rotateY straight off the clock, so the spin
 * is a pure function of time; the hub counter-rotates to keep facing the
 * viewer, and each frame's brightness follows its cosine depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REVOLUTION = 26; // seconds per full lap
const RADIUS = 340; // px from the hub to each frame
const TILT = 14; // degrees the ring leans away at the top
const COUNT = 8;
const SOURCES = [
  'abstract-01',
  'abstract-02',
  'abstract-03',
  'abstract-04',
  'abstract-05',
  'abstract-06',
  'abstract-07',
  'abstract-08',
];
// ---------------------------------------------------------------------------------------------

const wheel = document.querySelector('[data-wheel]');
const hub = document.querySelector('.hub');
const readout = document.querySelector('[data-readout]');

const STEP = (Math.PI * 2) / COUNT;
const SPEED = (Math.PI * 2) / REVOLUTION;

const cards = SOURCES.map((name, i) => {
  const el = document.createElement('figure');
  el.className = 'card';
  el.innerHTML = `<img src="/assets/${name}.jpg" alt="" />`;
  el.style.transform = `rotateY(${i * STEP}rad) translateZ(${RADIUS}px)`;
  wheel.appendChild(el);
  return el;
});

let laps = -1;

gsap.ticker.add((time) => {
  const spin = time * SPEED; // radians; time is already seconds on the gsap ticker
  wheel.style.transform = `rotateX(${TILT}deg) rotateY(${spin}rad)`;
  hub.style.transform = `rotateY(${-spin}rad)`;

  const lap = Math.floor(time / REVOLUTION);
  if (lap !== laps) {
    laps = lap;
    readout.textContent = `REV ${String(lap).padStart(3, '0')} · ${REVOLUTION} S / LAP`;
  }

  for (let i = 0; i < COUNT; i++) {
    const lit = Math.max(0, Math.cos(spin + i * STEP));
    cards[i].style.filter = `brightness(${(0.2 + 0.8 * (lit ** 1.6)).toFixed(3)})`;
  }
});
