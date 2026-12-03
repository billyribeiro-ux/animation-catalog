/**
 * Diagonal zoom pulse. The image is cut into a nine-by-six grid of cells; cells are ordered
 * by their diagonal band (column plus row), and scroll sweeps that wave corner to corner.
 * Each cell fades in zoomed and overshoots slightly before settling into register, so the
 * front of the wave reads as a pulse travelling along the diagonal.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 9; // cells across
const ROWS = 6; // cells down
const ZOOM_FROM = 1.45; // scale a cell starts at; the back ease dips past 1 before settling
const DURATION = 0.28; // seconds one cell takes to land, on the 0-1 scrub timeline
const SPREAD = 0.72; // seconds from the first cell starting to the last one starting
const SCRUB = 0.8; // seconds the wave lags behind the scroll
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const COUNT = COLS * ROWS;

const cells = [];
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
    // Each face is the whole picture, shifted so this cell's slice lines up with its cell;
    // the extra 2px overlaps the neighbours and hides hairline seams.
    face.style.width = `calc(${COLS * 100}% + 2px)`;
    face.style.height = `calc(${ROWS * 100}% + 2px)`;
    face.style.left = `calc(${(col * -100) / COLS}% - 1px)`;
    face.style.top = `calc(${(row * -100) / ROWS}% - 1px)`;
    cell.appendChild(face);
    stage.appendChild(cell);
    cell.userData = { band: col + row, col };
    cells.push(cell);
  }
}

// Wave order: by diagonal band first, left to right within a band.
const ordered = cells
  .slice()
  .sort((a, b) => a.userData.band - b.userData.band || a.userData.col - b.userData.col);

gsap.set(cells, { autoAlpha: 0, scale: ZOOM_FROM });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const landed = Math.min(COUNT, Math.round(self.progress * COUNT));
      readout.textContent = `cells ${String(landed).padStart(2, '0')} / ${COUNT}`;
    },
  },
});

// DURATION + SPREAD equals 1, so the wave spans the scroll range exactly once.
timeline.to(ordered, {
  autoAlpha: 1,
  scale: 1,
  duration: DURATION,
  stagger: { amount: SPREAD },
  ease: 'back.out(2.4)',
});
