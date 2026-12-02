/**
 * Random blocks reveal. The picture sits under a grid of opaque blocks. Each block is given
 * its own moment on the scroll timeline by a seeded generator, so the order is random yet
 * identical on every load, and it clears by shrinking while drifting a short way in a random
 * direction. A bias toward the centre lets the image open from the middle out.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the blocks lag behind the scroll
const COLS = 10; // blocks across
const ROWS = 7; // blocks down; with a 10:7 frame each block is square
const SHADES = ['#1f2a44', '#26324f', '#1a2338']; // cover colours, picked at random per block
const FIRST = 0.03; // scroll progress at which the first block clears
const SPREAD = 0.8; // share of the scroll over which blocks start to clear
const DURATION = 0.14; // seconds a block takes to clear
const BIAS = 0.55; // 0 is pure random order, 1 clears strictly from the centre out
const DRIFT = 48; // px a block travels while it clears
const SEED = 7; // change for a different, still repeatable, order
// ---------------------------------------------------------------------------------------------

const host = document.querySelector('[data-blocks]');
const readout = document.querySelector('[data-readout]');

let seed = SEED;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const centre = [(COLS - 1) / 2, (ROWS - 1) / 2];
const reach = Math.hypot(centre[0], centre[1]);
const blocks = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const el = document.createElement('div');
    el.className = 'block';
    el.style.left = `${(col / COLS) * 100}%`;
    el.style.top = `${(row / ROWS) * 100}%`;
    el.style.width = `${100 / COLS + 0.1}%`;
    el.style.height = `${100 / ROWS + 0.1}%`;
    el.style.background = SHADES[Math.floor(random() * SHADES.length)];
    const dist = Math.hypot(col - centre[0], row - centre[1]) / reach; // 0 middle, 1 corner
    const order = random() * (1 - BIAS) + dist * BIAS; // blend of chance and distance
    blocks.push({
      el,
      at: FIRST + order * SPREAD,
      dx: (random() - 0.5) * DRIFT * 2,
      dy: (random() - 0.5) * DRIFT * 2,
    });
    host.appendChild(el);
  }
}

const state = { p: 0 };

function render() {
  let cleared = 0;
  for (const block of blocks) if (block.at <= state.p) cleared++;
  readout.textContent = `${String(cleared).padStart(2, '0')} / ${blocks.length}`;
}

const timeline = gsap.timeline({ defaults: { duration: 1, ease: 'none' } });
for (const { el, at, dx, dy } of blocks) {
  timeline.to(el, { scale: 0, x: dx, y: dy, duration: DURATION, ease: 'power2.in' }, at);
}
timeline.to(state, { p: 1, onUpdate: render }, 0); // spans the whole track, so progress maps 0–1

render();

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  timeline.progress(1);
} else {
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    animation: timeline,
  });
}
