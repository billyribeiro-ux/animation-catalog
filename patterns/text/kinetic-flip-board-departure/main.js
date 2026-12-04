/**
 * Split-flap board. Every character cell is a little card that squashes flat and grows back
 * while it steps through letters, and each cell starts a beat after its neighbour, so words
 * resolve left to right with the clack of an airport board. A ticker rotates the hero
 * destination and one row status at a time; the header clock runs on the wall clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DESTINATIONS = ['TOKYO', 'OSAKA', 'REYKJAVIK', 'MELBOURNE', 'VANCOUVER', 'HONG KONG'];
const STATUSES = ['ON TIME', 'BOARDING', 'DELAYED', 'FINAL CALL'];
const CELLS = 10; // character cells per flap line
const STEP = 0.055; // seconds per individual flap step
const CELL_STAGGER = 0.045; // seconds between neighbouring cells starting
const PERIOD = 2.7; // seconds between announcements
const POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// ---------------------------------------------------------------------------------------------

const clock = document.querySelector('[data-clock]');
const running = new Map(); // cell element -> its flip timeline, so a new word can interrupt

function buildLine(el) {
  const cells = [];
  for (let i = 0; i < CELLS; i++) {
    const cell = document.createElement('span');
    cell.className = 'cell';
    const ch = document.createElement('i');
    ch.textContent = ' ';
    cell.appendChild(ch);
    el.appendChild(cell);
    cells.push({ cell, ch });
  }
  return cells;
}

function show(cells, word) {
  const target = word.padEnd(CELLS, ' ').slice(0, CELLS).toUpperCase();
  cells.forEach(({ cell, ch }, i) => {
    if (ch.textContent === target[i]) return;
    running.get(cell)?.kill();
    const flips = 1 + (i % 3) + (target[i] === ' ' ? 0 : 1);
    const tl = gsap.timeline({ delay: i * CELL_STAGGER });
    for (let s = 0; s < flips; s++) {
      const last = s === flips - 1;
      tl.to(cell, { scaleY: 0.1, duration: STEP / 2, ease: 'power2.in' }, s * STEP)
        .add(() => {
          ch.textContent = last ? target[i] : POOL[Math.floor(Math.random() * POOL.length)];
        }, s * STEP + STEP / 2)
        .to(cell, { scaleY: 1, duration: STEP / 2, ease: 'power2.out' }, s * STEP + STEP / 2);
    }
    running.set(cell, tl);
  });
}

const hero = buildLine(document.querySelector('[data-flap="hero"]'));
show(hero, DESTINATIONS[0]);

const rows = ['s0', 's1', 's2', 's3'].map((key, i) => {
  const cells = buildLine(document.querySelector(`[data-flap="${key}"]`));
  const word = STATUSES[i % STATUSES.length];
  show(cells, word);
  return { cells, word };
});

let next = 1;
function announce() {
  show(hero, DESTINATIONS[next % DESTINATIONS.length]);
  const row = rows[next % rows.length];
  row.word = STATUSES[(STATUSES.indexOf(row.word) + 1) % STATUSES.length];
  show(row.cells, row.word);
  next += 1;
  gsap.delayedCall(PERIOD, announce);
}
gsap.delayedCall(PERIOD, announce);

function tickClock() {
  const now = new Date();
  clock.textContent = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}
tickClock();
setInterval(tickClock, 1000);
