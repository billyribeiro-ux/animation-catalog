/**
 * Random-order tile assembly. The image is cut into a ten-by-six grid of sixty tiles, a
 * seeded Fisher-Yates shuffle fixes the reveal order so it is random but identical on every
 * load, and scroll scrubs the tiles in one after another — a fade plus a small scale settle
 * — until the print is whole again.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10; // tiles across
const ROWS = 6; // tiles down
const DURATION = 0.32; // seconds one tile takes to land, on the 0-1 scrub timeline
const SPREAD = 0.68; // seconds from the first tile starting to the last one starting
const SCRUB = 0.8; // seconds the assembly lags behind the scroll
const SEED = 20260501; // shuffle seed; change it for a different random order
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const COUNT = COLS * ROWS;

const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.style.left = `calc(100% / ${COLS} * ${col})`;
    cell.style.top = `calc(100% / ${ROWS} * ${row})`;
    cell.style.width = `calc(100% / ${COLS} + 1px)`;
    cell.style.height = `calc(100% / ${ROWS} + 1px)`;
    const face = document.createElement('div');
    face.className = 'face';
    // Each face is the whole picture, shifted so this tile's slice lines up with its cell;
    // the extra 2px overlaps the neighbouring tile and hides hairline seams.
    face.style.width = `calc(${COLS * 100}% + 2px)`;
    face.style.height = `calc(${ROWS * 100}% + 2px)`;
    face.style.left = `calc(${(col * -100) / COLS}% - 1px)`;
    face.style.top = `calc(${(row * -100) / ROWS}% - 1px)`;
    cell.appendChild(face);
    stage.appendChild(cell);
    tiles.push(cell);
  }
}

// Seeded shuffle: random-looking, but the order is the same on every load and every frame.
let seed = SEED;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const shuffled = tiles.slice();
for (let i = shuffled.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}

gsap.set(shuffled, { autoAlpha: 0, scale: 1.14 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const shown = Math.min(COUNT, Math.round(self.progress * COUNT));
      readout.textContent = `${String(shown).padStart(2, '0')} / ${COUNT}`;
    },
  },
});

// DURATION + SPREAD equals 1, so the assembly spans the scroll range exactly once.
timeline.to(shuffled, {
  autoAlpha: 1,
  scale: 1,
  duration: DURATION,
  stagger: { amount: SPREAD },
  ease: 'power2.out',
});
