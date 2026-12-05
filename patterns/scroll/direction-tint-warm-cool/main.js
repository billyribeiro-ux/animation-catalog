/**
 * Direction-aware chromatic tint.
 *
 * A rAF loop integrates signed scroll distance into a warmth value: pixels scrolled down
 * push it toward +1 (amber), pixels scrolled up toward -1 (blue), clamped at both ends.
 * The value decays exponentially back to neutral, so the wash always settles. Each frame
 * the warmth drives a fixed colour veil, the page background, the chapter numerals and a
 * thermometer dial with a readout. Because it is integrative, scrolling the whole page in
 * one direction tints progressively deeper rather than snapping back.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GAIN = 1 / 1400; // warmth gained per pixel of signed scroll
const DECAY = 2.4; // seconds; time constant of the drift back to neutral
const MAXW = 1; // clamp on the warmth value
const VEIL = 0.38; // veil opacity at full warmth
const TRACK_HALF = 78; // px of dial travel either side of centre
// ---------------------------------------------------------------------------------------------

const veilWarm = document.querySelector('[data-veil-warm]');
const veilCool = document.querySelector('[data-veil-cool]');
const marker = document.querySelector('[data-marker]');
const valueEl = document.querySelector('[data-value]');
const wordEl = document.querySelector('[data-word]');
const tints = document.querySelectorAll('[data-tint]');

const NEUTRAL = [239, 233, 223];
const WARM = [248, 224, 190];
const COOL = [217, 229, 244];
const WARM_RGB = [255, 158, 66];
const COOL_RGB = [96, 156, 235];

let warmth = 0;
let lastY = window.scrollY;
let last = performance.now();
let lastValueShown = null;

const mix = (a, b, t) => Math.round(a + (b - a) * t);

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const y = window.scrollY;
  const dy = y - lastY;
  lastY = y;
  warmth += dy * GAIN;
  warmth = Math.max(-MAXW, Math.min(MAXW, warmth));
  warmth *= Math.exp(-dt / DECAY);
  if (Math.abs(warmth) < 0.0008) warmth = 0;

  const w = warmth;
  veilWarm.style.opacity = (Math.max(0, w) * VEIL).toFixed(3);
  veilCool.style.opacity = (Math.max(0, -w) * VEIL).toFixed(3);
  marker.style.transform = `translate(calc(-50% + ${(w * TRACK_HALF).toFixed(1)}px), -50%)`;

  const bg = w >= 0
    ? `rgb(${mix(NEUTRAL[0], WARM[0], w)}, ${mix(NEUTRAL[1], WARM[1], w)}, ${mix(NEUTRAL[2], WARM[2], w)})`
    : `rgb(${mix(NEUTRAL[0], COOL[0], -w)}, ${mix(NEUTRAL[1], COOL[1], -w)}, ${mix(NEUTRAL[2], COOL[2], -w)})`;
  document.body.style.backgroundColor = bg;

  const tint = w >= 0
    ? `rgb(${mix(29, WARM_RGB[0], w)}, ${mix(26, WARM_RGB[1], w)}, ${mix(21, WARM_RGB[2], w)})`
    : `rgb(${mix(29, COOL_RGB[0], -w)}, ${mix(26, COOL_RGB[1], -w)}, ${mix(21, COOL_RGB[2], -w)})`;
  tints.forEach((el) => {
    el.style.color = tint;
  });

  const value = Math.round(Math.abs(w) * 100);
  if (value !== lastValueShown) {
    lastValueShown = value;
    valueEl.textContent = `${w < 0 ? '-' : '+'}${String(value).padStart(2, '0')}`;
    wordEl.textContent = w === 0 ? 'neutral' : w > 0 ? 'warmer' : 'cooler';
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Keep the dial honest if the page is restored or resized mid-session.
window.addEventListener('resize', () => {
  lastY = window.scrollY;
});
