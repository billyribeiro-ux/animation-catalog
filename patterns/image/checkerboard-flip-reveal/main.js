/**
 * Checkerboard flip reveal.
 *
 * Builds a 6x4 matrix of double-sided 3D tiles mapped to two contrasting plates. A single
 * scrubbed ScrollTrigger timeline flips even-parity tiles in beat one and odd-parity tiles in
 * beat two so mid-scroll displays a crisp alternating checkerboard in 3D motion.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;
const ROWS = 4;
const TILE_DURATION = 0.24; // normalized duration of each tile's 180-degree flip
const SCRUB = 0.7; // seconds the flip lags behind scroll
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const plateLabel = document.querySelector('[data-plate-label]');
const statusEl = document.querySelector('[data-status]');
const dot1 = document.querySelector('[data-dot-1]');
const dot2 = document.querySelector('[data-dot-2]');

board.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
board.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const evenCards = [];
const oddCards = [];
const allCards = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const tile = document.createElement('div');
    tile.className = 'tile';

    const card = document.createElement('div');
    card.className = 'card';

    const bgPos = `${(c / (COLS - 1)) * 100}% ${(r / (ROWS - 1)) * 100}%`;
    const bgSize = `${COLS * 100}% ${ROWS * 100}%`;

    const faceA = document.createElement('div');
    faceA.className = 'face face-a';
    faceA.style.backgroundPosition = bgPos;
    faceA.style.backgroundSize = bgSize;

    const faceB = document.createElement('div');
    faceB.className = 'face face-b';
    faceB.style.backgroundPosition = bgPos;
    faceB.style.backgroundSize = bgSize;

    card.append(faceA, faceB);
    tile.appendChild(card);
    board.appendChild(tile);

    const entry = { card, faceA, faceB, diag: (c + r) / (COLS + ROWS - 2), angle: 0 };
    allCards.push(entry);
    if ((r + c) % 2 === 0) evenCards.push(entry);
    else oddCards.push(entry);
  }
}

gsap.set(
  allCards.map((item) => item.card),
  { rotateY: 0 },
);

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      let flipped = 0;
      allCards.forEach((item) => {
        const rot = gsap.getProperty(item.card, 'rotateY');
        if (rot > 90) flipped++;
        const glint = Math.sin((rot / 180) * Math.PI) * 0.72;
        item.faceA.style.setProperty('--glint', glint.toFixed(3));
        item.faceB.style.setProperty('--glint', glint.toFixed(3));
      });
      statusEl.textContent = `${String(flipped).padStart(2, '0')} / ${allCards.length} FLIPPED`;
      dot1.classList.toggle('active', p > 0.05);
      dot2.classList.toggle('active', p > 0.45);
      if (p < 0.25) plateLabel.textContent = 'PLATE A · CHROMATIC FIELD';
      else if (p > 0.85) plateLabel.textContent = 'PLATE B · LINEAR STUDY';
      else plateLabel.textContent = 'TWO-BEAT INTERLEAVE';
    },
  },
});

// Beat 1: even checkerboard tiles flip across 0.03 .. 0.44
evenCards.forEach((item) => {
  const start = 0.03 + item.diag * 0.17;
  timeline.to(item.card, { rotateY: 180, duration: TILE_DURATION }, start);
});

// Beat 2: odd checkerboard tiles flip across 0.47 .. 0.96
oddCards.forEach((item) => {
  const start = 0.47 + item.diag * 0.25;
  timeline.to(item.card, { rotateY: 180, duration: TILE_DURATION }, start);
});
