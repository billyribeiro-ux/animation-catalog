/**
 * Flicker cycle: every letter of a headline flickers through random glyphs, then locks to its
 * real character as a wave travels through the lines. After a pause the headline dissolves back
 * into noise from the other end, and the next wave sets off from somewhere else.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINES = ['FROM STATIC', 'TO SIGNAL']; // each line becomes a row of fixed-width cells
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&+=<>/'; // noise alphabet
const FLICKER = 0.07; // seconds between random glyph swaps
const LEAD = 0.55; // seconds of pure noise before the first letter resolves
const WAVE = 1.5; // seconds for a wave to travel through the whole headline
const HOLD = 1.8; // seconds the resolved headline stays lit
const UNWAVE = 0.7; // seconds for the dissolve to travel back through
const WAVES = ['start', 'end', 'center', 'edges']; // where successive waves set out from
// ---------------------------------------------------------------------------------------------

// Where a wave reaches letter i: 0 first, 1 last.
const last = (LINES.join('').length - 1) / 2;
const PATHS = {
  start: (i) => i / (last * 2),
  end: (i) => 1 - i / (last * 2),
  center: (i) => Math.abs(i - last) / last,
  edges: (i) => 1 - Math.abs(i - last) / last,
};

const headline = document.querySelector('.headline');
headline.setAttribute('aria-label', LINES.join(' '));

const cells = [];
LINES.forEach((line) => {
  const row = document.createElement('div');
  row.className = 'row';
  row.setAttribute('aria-hidden', 'true');
  [...line].forEach((char) => {
    const el = document.createElement('span');
    el.className = 'cell is-noise';
    row.append(el);
    cells.push({ el, char, locked: char === ' ' });
  });
  headline.append(row);
});

const lock = (cell) => {
  cell.locked = true;
  cell.el.textContent = cell.char;
  cell.el.classList.remove('is-noise', 'is-dim');
};
const unlock = (cell) => {
  cell.locked = false;
  cell.el.classList.add('is-noise');
};

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  cells.forEach((cell) => (cell.el.textContent = cell.char));
} else {
  // Noise: every unlocked cell keeps swapping glyphs at a steady flicker rate.
  let lastSwap = 0;
  gsap.ticker.add((time) => {
    if (time - lastSwap < FLICKER) return;
    lastSwap = time;
    for (const cell of cells) {
      if (cell.locked) continue;
      cell.el.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
      cell.el.classList.toggle('is-dim', Math.random() < 0.45);
    }
  });

  // One cycle: a resolve wave, a hold, then the dissolve running the other way.
  let cycle = 0;
  const run = () => {
    const path = PATHS[WAVES[cycle++ % WAVES.length]];
    const tl = gsap.timeline({ onComplete: run });
    cells.forEach((cell, i) => {
      if (cell.char === ' ') return;
      tl.call(lock, [cell], LEAD + path(i) * WAVE);
      tl.call(unlock, [cell], LEAD + WAVE + HOLD + (1 - path(i)) * UNWAVE);
    });
  };
  run();
}
