/**
 * Type specimen sheet: the grid is the sheet, the loupe is the magnifier. Hovering a cell lifts
 * that glyph into the loupe — it flies in from the cell's own position and scale while the
 * previous glyph dissolves, and the codepoint readouts swap. Positions are measured live, so a
 * resize never invalidates the flight.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&?!@%#*€§ßaegkqsym';
const COLS = 9;
const LIFT = 0.65; // seconds a glyph takes to land in the loupe
const LIFT_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const stageEl = document.querySelector('[data-stage]');
const spans = [document.querySelector('[data-glyph-a]'), document.querySelector('[data-glyph-b]')];
const codeEl = document.querySelector('[data-meta-code]');
const nameEl = document.querySelector('[data-meta-name]');

const NAMES = {
  '&': 'Ampersand',
  '?': 'Question mark',
  '!': 'Exclamation mark',
  '@': 'Commercial at',
  '%': 'Percent sign',
  '#': 'Number sign',
  '*': 'Asterisk',
  '€': 'Euro sign',
  '§': 'Section sign',
  'ß': 'Eszett',
};

function nameFor(ch) {
  if (NAMES[ch]) return NAMES[ch];
  if (ch >= 'A' && ch <= 'Z') return `Latin capital ${ch}`;
  if (ch >= 'a' && ch <= 'z') return `Latin small ${ch.toUpperCase()}`;
  if (ch >= '0' && ch <= '9') return `Digit ${ch}`;
  return 'Glyph';
}

const cells = [];
let current = null;
let front = 0;

[...CHARS].forEach((ch) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.textContent = ch;
  cell.dataset.char = ch;
  grid.appendChild(cell);
  cells.push(cell);
});

// keep the sheet a clean rectangle even if the glyph set is not a multiple of the columns
while (cells.length % COLS !== 0) {
  const filler = document.createElement('span');
  filler.className = 'cell';
  filler.style.visibility = 'hidden';
  grid.appendChild(filler);
  cells.push(filler);
}

function show(cell) {
  if (cell === current || !cell.dataset.char) return;
  current = cell;
  cells.forEach((c) => c.classList.toggle('is-hot', c === cell));
  const ch = cell.dataset.char;
  const back = spans[front];
  const live = spans[1 - front];
  front = 1 - front;
  live.textContent = ch;
  gsap.killTweensOf(spans);
  gsap.set(live, { zIndex: 2 });
  gsap.set(back, { zIndex: 1 });
  const stageBox = stageEl.getBoundingClientRect();
  const cellBox = cell.getBoundingClientRect();
  const dx = cellBox.left + cellBox.width / 2 - (stageBox.left + stageBox.width / 2);
  const dy = cellBox.top + cellBox.height / 2 - (stageBox.top + stageBox.height / 2);
  gsap.fromTo(
    live,
    { x: dx, y: dy, scale: 0.14, autoAlpha: 0 },
    { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: LIFT, ease: LIFT_EASE }
  );
  gsap.to(back, { autoAlpha: 0, scale: 0.92, duration: 0.32, ease: 'power2.in' });
  codeEl.textContent = `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
  nameEl.textContent = nameFor(ch);
  gsap.killTweensOf([codeEl, nameEl]);
  gsap.fromTo(
    [codeEl, nameEl],
    { y: 7, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out', stagger: 0.05 }
  );
}

grid.addEventListener('pointerover', (event) => {
  const cell = event.target.closest('.cell');
  if (cell) show(cell);
});
