/**
 * Word clock. A fixed letter matrix holds every word a clock might say; for each minute
 * the code works out the phrase ("it is half past eleven"), finds the cells those letters
 * occupy and crossfades exactly those letters bright while the rest dim back into the
 * face. A demo clock advances five minutes per beat so the sentence visibly rebuilds;
 * point MINUTES_PER_TICK at zero-change real time for a live clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = [
  'ITLISASAMPM',
  'ACQUARTERDC',
  'TWENTYFIVEX',
  'HALFSTENFTO',
  'PASTERUNINE',
  'ONESIXTHREE',
  'FOURFIVETWO',
  'EIGHTELEVEN',
  'SEVENTWELVE',
  'TENSEOCLOCK',
];
// word: [row, column, length]
const WORDS = {
  IT: [0, 0, 2], IS: [0, 3, 2], A: [1, 0, 1], QUARTER: [1, 2, 7],
  TWENTY: [2, 0, 6], MFIVE: [2, 6, 4], HALF: [3, 0, 4], MTEN: [3, 5, 3], TO: [3, 9, 2],
  PAST: [4, 0, 4], NINE: [4, 7, 4], ONE: [5, 0, 3], SIX: [5, 3, 3], THREE: [5, 6, 5],
  FOUR: [6, 0, 4], FIVE: [6, 4, 4], TWO: [6, 8, 3],
  EIGHT: [7, 0, 5], ELEVEN: [7, 5, 6], SEVEN: [8, 0, 5], TWELVE: [8, 5, 6],
  HTEN: [9, 0, 3], OCLOCK: [9, 5, 6],
};
const TICK_MS = 420; // one simulated beat
const MINUTES_PER_TICK = 15; // how far the demo clock jumps each beat
const FADE = 0.38; // seconds the letters take to brighten or dim
const STAGGER = 0.012; // seconds between letters of the changing phrase
const DIM = 0.15; // opacity of unlit letters
// ---------------------------------------------------------------------------------------------

const gridEl = document.querySelector('[data-grid]');
const readout = document.querySelector('[data-readout]');

const spans = new Map();
function layout() {
  const cell = Math.max(
    30,
    Math.min(46, Math.floor(window.innerWidth * 0.036), Math.floor(window.innerHeight * 0.075))
  );
  gridEl.style.setProperty('--cell', cell + 'px');
  gridEl.style.setProperty('--gf', Math.round(cell * 0.52) + 'px');
}

ROWS.forEach((row, r) => {
  [...row].forEach((ch, c) => {
    const span = document.createElement('span');
    span.className = 'l';
    span.textContent = ch;
    gridEl.appendChild(span);
    spans.set(r + '-' + c, span);
  });
});

const HOURS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'HTEN', 'ELEVEN', 'TWELVE'];
const MINUTES = {
  5: ['FIVE'],
  10: ['MTEN'],
  15: ['A', 'QUARTER'],
  20: ['TWENTY'],
  25: ['TWENTY', 'MFIVE'],
  30: ['HALF'],
};

// The set of lit "row-col" keys for a total minute count.
function phraseCells(total) {
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  let h = h24 % 12;
  if (h === 0) h = 12;
  let mm = Math.round(m / 5) * 5;
  if (mm === 60) {
    mm = 0;
    h = (h % 12) + 1;
  }
  const cells = new Set();
  const add = (key) => {
    const [r, c, len] = WORDS[key];
    for (let i = 0; i < len; i++) cells.add(r + '-' + (c + i));
  };
  add('IT');
  add('IS');
  if (mm === 0) {
    add(HOURS[h - 1]);
    add('OCLOCK');
  } else if (mm <= 30) {
    MINUTES[mm].forEach(add);
    add('PAST');
    add(HOURS[h - 1]);
  } else {
    MINUTES[60 - mm].forEach(add);
    add('TO');
    add(HOURS[h % 12]);
  }
  return cells;
}

const pad = (n) => String(n).padStart(2, '0');

let totalMin = new Date().getHours() * 60 + new Date().getMinutes();
let lit = new Set();

function render(animate) {
  const next = phraseCells(totalMin);
  const h24 = Math.floor(totalMin / 60) % 24;
  readout.textContent = pad(h24) + ':' + pad(totalMin % 60);
  if (animate) {
    const turnOn = [];
    const turnOff = [];
    next.forEach((key) => {
      if (!lit.has(key)) turnOn.push(spans.get(key));
    });
    lit.forEach((key) => {
      if (!next.has(key)) turnOff.push(spans.get(key));
    });
    if (turnOn.length) {
      gsap.to(turnOn, { opacity: 1, duration: FADE, ease: 'power2.out', stagger: STAGGER, overwrite: 'auto' });
    }
    if (turnOff.length) {
      gsap.to(turnOff, { opacity: DIM, duration: FADE, ease: 'power2.out', stagger: STAGGER, overwrite: 'auto' });
    }
  } else {
    spans.forEach((span, key) => {
      span.style.opacity = next.has(key) ? 1 : DIM;
    });
  }
  lit = next;
}

layout();
render(false);
setInterval(() => {
  totalMin += MINUTES_PER_TICK;
  render(true);
}, TICK_MS);

window.addEventListener('resize', layout);
