/**
 * Split-flap proximity: letters within the pointer's radius clatter through the alphabet at a
 * rate set by closeness, squash on every character change, then decelerate and settle back
 * onto the timetable once the hand moves on. A lone tick elsewhere keeps the board alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHTS = [
  { flight: 'LH 845', city: 'REYKJAVIK', time: '21:35', status: 'BOARDING', tone: 'boarding' },
  { flight: 'DY 702', city: 'OSLO', time: '21:50', status: 'GATE C7', tone: 'gate' },
  { flight: 'UA 118', city: 'SAN FRANCISCO', time: '22:05', status: 'ON TIME', tone: 'ontime' },
  { flight: 'AF 039', city: 'PARIS CDG', time: '22:20', status: 'DELAYED', tone: 'delayed' },
  { flight: 'SK 564', city: 'COPENHAGEN', time: '22:40', status: 'GATE B12', tone: 'gate' },
];
const COLUMNS = 38; // characters per row, flight 8 + city 15 + time 5 + gap 2 + status 8
const STATUS_COL = 30; // first column of the status zone, which carries the tone colours
const RADIUS = 230; // px around the pointer inside which letters flip
const FLIP_SLOW = 0.11; // seconds between flips at the edge of the radius
const FLIP_FAST = 0.05; // seconds between flips under the pointer
const SETTLE_TIME = 1.0; // seconds a letter clatters after the hand leaves
const CLACK = 0.12; // seconds of squash pulse on each character change
const TICK_MIN = 1.3; // ambient board tick, minimum seconds between
const TICK_MAX = 2.9;
const SCRAMBLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*';
// ----------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const clockEl = document.querySelector('[data-clock]');
const rowText = (f) => `${f.flight.padEnd(8)}${f.city.padEnd(15)}${f.time.padEnd(5)}  ${f.status}`.padEnd(COLUMNS);

const cells = [];
FLIGHTS.forEach((flight) => {
  const rowEl = document.createElement('div');
  rowEl.className = 'row';
  for (const [col, ch] of [...rowText(flight)].entries()) {
    const cell = document.createElement('span');
    cell.className = 'cell' + (ch === ' ' ? ' blank' : '');
    if (col >= STATUS_COL && ch !== ' ') cell.classList.add('status', flight.tone);
    cell.innerHTML = '<span class="flip"><span class="top"><i></i></span><span class="bot"><i></i></span></span>';
    rowEl.appendChild(cell);
    const state = {
      flipEl: cell.firstElementChild,
      top: cell.querySelector('.top i'),
      bot: cell.querySelector('.bot i'),
      trueChar: ch,
      blank: ch === ' ',
      cx: 0,
      cy: 0,
      mode: 'idle', // idle | active | settle
      ch,
      nextAt: 0,
      lastSeen: -10,
      lastChange: -10,
      pulsed: false,
      intensity: 0,
      settleUntil: 0,
      settleSpan: 1,
    };
    if (!state.blank) {
      state.top.textContent = ch;
      state.bot.textContent = ch;
    }
    cells.push(state);
  }
  board.appendChild(rowEl);
});

function measure() {
  for (const cell of cells) {
    const box = cell.flipEl.getBoundingClientRect();
    cell.cx = box.left + box.width / 2;
    cell.cy = box.top + box.height / 2;
  }
}
new ResizeObserver(measure).observe(board);
measure();

window.addEventListener('pointermove', (event) => {
  const now = performance.now() / 1000;
  const r2 = RADIUS * RADIUS;
  for (const cell of cells) {
    if (cell.blank) continue;
    const dx = event.clientX - cell.cx;
    const dy = event.clientY - cell.cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < r2) {
      cell.lastSeen = now;
      cell.intensity = 1 - Math.sqrt(d2) / RADIUS;
      cell.mode = 'active';
    }
  }
});

const randomChar = () => SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
function setChar(cell, ch) {
  cell.ch = ch;
  cell.top.textContent = ch;
  cell.bot.textContent = ch;
}
function clack(cell, now) {
  cell.lastChange = now;
  cell.pulsed = true;
}

let lastClock = -1;
let nextTick = 1.4;
function frame(nowMs) {
  const now = nowMs / 1000;
  const seconds = Math.floor(now);
  if (seconds !== lastClock) {
    lastClock = seconds;
    clockEl.textContent = new Date().toTimeString().slice(0, 8);
  }

  if (now >= nextTick) {
    nextTick = now + TICK_MIN + Math.random() * (TICK_MAX - TICK_MIN);
    const live = cells.filter((c) => !c.blank && c.mode === 'idle');
    if (live.length) {
      const cell = live[(Math.random() * live.length) | 0];
      cell.mode = 'settle';
      cell.settleSpan = 0.4;
      cell.settleUntil = now + 0.4;
      setChar(cell, randomChar());
      clack(cell, now);
      cell.nextAt = now + FLIP_SLOW;
    }
  }

  for (const cell of cells) {
    if (cell.blank) continue;
    if (cell.mode === 'active') {
      if (now - cell.lastSeen > 0.15) {
        cell.mode = 'settle';
        cell.settleSpan = SETTLE_TIME * Math.max(0.25, cell.intensity);
        cell.settleUntil = now + cell.settleSpan;
      } else if (now >= cell.nextAt) {
        setChar(cell, randomChar());
        clack(cell, now);
        const speed = FLIP_SLOW + (FLIP_FAST - FLIP_SLOW) * cell.intensity;
        cell.nextAt = now + speed * (0.8 + Math.random() * 0.4);
      }
    } else if (cell.mode === 'settle') {
      const left = cell.settleUntil - now;
      if (left <= 0) {
        if (cell.ch !== cell.trueChar) {
          setChar(cell, cell.trueChar);
          clack(cell, now);
        }
        cell.mode = 'idle';
        cell.intensity = 0;
      } else if (now >= cell.nextAt) {
        setChar(cell, randomChar());
        clack(cell, now);
        const fade = left / cell.settleSpan;
        cell.nextAt = now + (FLIP_SLOW + (1 - fade) * 0.22) * (0.8 + Math.random() * 0.4);
      }
    }
    const p = (now - cell.lastChange) / CLACK;
    if (p < 1) {
      cell.flipEl.style.transform = `scaleY(${(0.85 + 0.15 * p).toFixed(3)})`;
    } else if (cell.pulsed) {
      cell.flipEl.style.transform = '';
      cell.pulsed = false;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
