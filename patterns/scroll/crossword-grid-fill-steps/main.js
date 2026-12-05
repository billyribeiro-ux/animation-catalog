/**
 * Crossword solved by scroll. Scroll progress maps to a fixed list of 47 letter steps; each
 * step pops one letter into the grid, the entry being solved carries a highlight, its clue
 * row lights up and then strikes through when complete, and the across/down/letter counters
 * tick along. Reverse scrolling un-solves it cleanly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the solve lags behind the scroll
const TRACK_VH = 520; // scroll track length, in viewport heights
const SIZE = 9; // grid is SIZE x SIZE
// ---------------------------------------------------------------------------------------------

// entries in solve order
const ENTRIES = [
  { num: 1, dir: 'A', row: 0, col: 0, answer: 'ORIGAMI', clue: 'Folded paper art' },
  { num: 3, dir: 'A', row: 3, col: 2, answer: 'TANGENT', clue: 'Line that just grazes a curve' },
  { num: 3, dir: 'D', row: 3, col: 2, answer: 'TRUST', clue: 'Reliability' },
  { num: 5, dir: 'D', row: 3, col: 8, answer: 'TREND', clue: 'What everyone is into, briefly' },
  { num: 2, dir: 'D', row: 3, col: 0, answer: 'ANIMUS', clue: 'Hostile spirit' },
  { num: 4, dir: 'D', row: 3, col: 6, answer: 'EXTRA', clue: 'More than usual' },
  { num: 6, dir: 'A', row: 6, col: 0, answer: 'MOSAIC', clue: 'Picture of many small pieces' },
  { num: 7, dir: 'A', row: 8, col: 0, answer: 'SONNET', clue: 'Fourteen-line poem' },
];

const grid = document.querySelector('[data-grid]');
const acrossEl = document.querySelector('[data-across]');
const downEl = document.querySelector('[data-down]');
const lettersEl = document.querySelector('[data-letters]');
const cluesA = document.querySelector('[data-clues-a]');
const cluesD = document.querySelector('[data-clues-d]');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const used = new Set();
for (const e of ENTRIES) {
  for (let k = 0; k < e.answer.length; k++) {
    used.add((e.row + (e.dir === 'D' ? k : 0)) + ',' + (e.col + (e.dir === 'A' ? k : 0)));
  }
}
const startNums = new Map();
for (const e of ENTRIES) startNums.set(e.row + ',' + e.col, e.num);

// build the grid
const cellEls = new Map();
const letterEls = new Map();
for (let r = 0; r < SIZE; r++) {
  for (let c = 0; c < SIZE; c++) {
    const key = r + ',' + c;
    const cell = document.createElement('div');
    cell.className = 'cell';
    if (!used.has(key)) {
      cell.classList.add('block');
    } else {
      const num = startNums.get(key);
      if (num) {
        const n = document.createElement('span');
        n.className = 'num';
        n.textContent = num;
        cell.appendChild(n);
      }
      const b = document.createElement('b');
      cell.appendChild(b);
      letterEls.set(key, { el: b, cell });
    }
    grid.appendChild(cell);
    cellEls.set(key, cell);
  }
}

// clue rows in across-then-down display order
const clueRows = new Map();
for (const box of [cluesA, cluesD]) box.innerHTML = '';
for (const dir of ['A', 'D']) {
  for (const [idx, e] of ENTRIES.entries()) {
    if (e.dir !== dir) continue;
    const row = document.createElement('div');
    row.className = 'clue';
    const label = document.createElement('b');
    label.textContent = e.num + (dir === 'A' ? 'A' : 'D');
    const span = document.createElement('span');
    span.textContent = e.clue + ' (' + e.answer.length + ')';
    row.appendChild(label);
    row.appendChild(span);
    (dir === 'A' ? cluesA : cluesD).appendChild(row);
    clueRows.set(idx, row);
  }
}

// flatten the solve into one list of letter steps
const steps = [];
const entryCells = ENTRIES.map((e) => []);
for (const [idx, e] of ENTRIES.entries()) {
  for (let k = 0; k < e.answer.length; k++) {
    const key = (e.row + (e.dir === 'D' ? k : 0)) + ',' + (e.col + (e.dir === 'A' ? k : 0));
    const rec = letterEls.get(key);
    entryCells[idx].push(rec.cell);
    steps.push({ rec, ch: e.answer[k], entry: idx });
  }
}
const TOTAL = steps.length;
const STARTS = [];
let acc = 0;
for (const e of ENTRIES) {
  STARTS.push(acc);
  acc += e.answer.length;
}

let prevStep = 0;
let prevLive = -1;

function render(p) {
  const step = Math.min(TOTAL, Math.floor(p * TOTAL + 1e-4));
  if (step > prevStep) {
    for (let i = prevStep; i < step; i++) {
      steps[i].rec.el.textContent = steps[i].ch;
      steps[i].rec.el.classList.add('on');
    }
  } else if (step < prevStep) {
    for (let i = step; i < prevStep; i++) steps[i].rec.el.classList.remove('on');
  }
  prevStep = step;

  const live = step < TOTAL ? steps[Math.min(step, TOTAL - 1)].entry : -1;
  if (live !== prevLive) {
    if (prevLive >= 0) {
      for (const cell of entryCells[prevLive]) cell.classList.remove('live');
      clueRows.get(prevLive).classList.remove('live');
    }
    if (live >= 0) {
      for (const cell of entryCells[live]) cell.classList.add('live');
      clueRows.get(live).classList.add('live');
    }
    prevLive = live;
  }
  for (const [idx, e] of ENTRIES.entries()) {
    clueRows.get(idx).classList.toggle('done', step >= STARTS[idx] + e.answer.length);
  }
  let a = 0;
  let d = 0;
  for (const [idx, e] of ENTRIES.entries()) {
    if (step >= STARTS[idx] + e.answer.length) e.dir === 'A' ? a++ : d++;
  }
  acrossEl.textContent = a + '/4';
  downEl.textContent = d + '/4';
  lettersEl.textContent = step + '/' + TOTAL;
}

render(0);
const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  onUpdate: () => render(state.p),
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
