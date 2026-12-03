/**
 * Spiral-order reveal. The image is cut into an eleven-by-seven grid; the cells are ordered
 * along a single clockwise spiral path starting at the centre cell, and scroll scrubs the
 * tiles in one after another along that path — each fading in with a small zoom settle —
 * until the picture is whole at the outermost ring.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 11; // cells across (odd, so the spiral has a true centre column)
const ROWS = 7; // cells down (odd, so the spiral has a true centre row)
const SCALE_FROM = 1.18; // scale a cell starts at before settling into register
const DURATION = 0.24; // seconds one cell takes to land, on the 0-1 scrub timeline
const SPREAD = 0.76; // seconds from the first cell starting to the last one starting
const SCRUB = 0.8; // seconds the spiral lags behind the scroll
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
    cells.push(cell);
  }
}

// Walk a clockwise square spiral from the centre cell outward: right 1, down 1, left 2,
// up 2, right 3, down 3, ... Cells outside the grid are skipped, so the path covers every
// cell exactly once and returns them in spiral order.
function spiralOrder(cols, rows) {
  const order = [];
  const seen = new Set();
  let x = Math.floor((cols - 1) / 2);
  let y = Math.floor((rows - 1) / 2);
  const visit = () => {
    const key = `${x}:${y}`;
    if (x >= 0 && x < cols && y >= 0 && y < rows && !seen.has(key)) {
      seen.add(key);
      order.push(y * cols + x);
    }
  };
  visit();
  const dirs = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  let leg = 1;
  let dir = 0;
  let guard = 0;
  while (order.length < cols * rows && guard++ < 4000) {
    for (let turn = 0; turn < 2; turn++) {
      const [dx, dy] = dirs[dir % 4];
      for (let step = 0; step < leg; step++) {
        x += dx;
        y += dy;
        visit();
      }
      dir++;
    }
    leg++;
  }
  return order;
}

const ordered = spiralOrder(COLS, ROWS).map((index) => cells[index]);

gsap.set(cells, { autoAlpha: 0, scale: SCALE_FROM });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const landed = Math.min(COUNT, Math.round(self.progress * COUNT));
      readout.textContent = `${String(landed).padStart(2, '0')} / ${COUNT}`;
    },
  },
});

// DURATION + SPREAD equals 1, so the pass spans the scroll range exactly once.
timeline.to(ordered, {
  autoAlpha: 1,
  scale: 1,
  duration: DURATION,
  stagger: { amount: SPREAD },
  ease: 'power2.out',
});
