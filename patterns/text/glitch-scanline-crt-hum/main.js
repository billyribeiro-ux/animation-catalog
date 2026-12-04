/**
 * Scanline CRT hum. The rolling bright band and the fine raster lines are CSS; script
 * adds the hum on top: the whole screen image jitters vertically a pixel at a time with
 * occasional larger sync hiccups, the phosphor flickers in brightness, and a roll
 * register in the status bar ticks along.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const JITTER_EVERY = 0.16; // seconds between vertical jitter re-rolls (then randomised)
const JITTER_MAX = 1.6; // px of ordinary vertical jitter
const HICCUP_CHANCE = 0.09; // chance a jitter roll becomes a bigger sync hiccup
const FLICKER_EVERY = 0.11; // seconds between brightness flicker re-rolls
const FLICKER_MAX = 0.06; // deepest brightness dip as a fraction
const ROLL_TICK = 0.12; // seconds between roll-register updates
// ---------------------------------------------------------------------------------------------

const screen = document.querySelector('[data-screen]');
const rollEl = document.querySelector('[data-roll]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let nextJitter = 0;
let nextFlicker = 0;
let nextRoll = 0;

gsap.ticker.add((time) => {
  if (time >= nextJitter) {
    nextJitter = time + JITTER_EVERY * (0.5 + Math.random());
    if (!reduced) {
      const big = Math.random() < HICCUP_CHANCE;
      const y = (Math.random() < 0.5 ? -1 : 1) * (big ? 2 + Math.random() * 4 : Math.random() * JITTER_MAX);
      gsap.set(screen, { y });
    }
  }
  if (time >= nextFlicker) {
    nextFlicker = time + FLICKER_EVERY * (0.6 + Math.random());
    if (!reduced) gsap.set(screen, { opacity: 1 - Math.random() * FLICKER_MAX });
  }
  if (time >= nextRoll) {
    nextRoll = time + ROLL_TICK;
    const hex = (Math.floor(time * 927) & 0xffff).toString(16).padStart(4, '0').toUpperCase();
    rollEl.textContent = 'ROLL 0x' + hex;
  }
});
