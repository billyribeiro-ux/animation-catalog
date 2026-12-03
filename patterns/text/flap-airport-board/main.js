/**
 * Split-flap departures board. Every character lives in a tile with two static halves and two
 * folding leaves driven purely from a wall-clock timeline (zero layout thrashing): a diagonal
 * wash sweeps across the five rows, cycling changed tiles through a short drum of split-flap
 * characters over the hinge line before landing cleanly on the next departure schedule.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHARS = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ:·-';
const COLS = [
  { key: 'time', n: 5 },
  { key: 'dest', n: 10 },
  { key: 'gate', n: 2 },
  { key: 'remark', n: 9 },
];
const SCHEDULES = [
  [
    { time: '07:35', dest: 'REYKJAVIK', gate: 'B4', remark: 'BOARDING' },
    { time: '08:10', dest: 'OSLO', gate: 'A7', remark: 'CHECK-IN' },
    { time: '08:55', dest: 'COPENHAGEN', gate: 'C1', remark: 'ON TIME' },
    { time: '09:20', dest: 'HAMBURG', gate: 'D3', remark: 'DELAYED' },
    { time: '09:45', dest: 'VIENNA', gate: 'B9', remark: 'LAST CALL' },
  ],
  [
    { time: '10:05', dest: 'ZURICH', gate: 'A2', remark: 'BOARDING' },
    { time: '10:30', dest: 'PRAGUE', gate: 'C4', remark: 'ON TIME' },
    { time: '11:15', dest: 'WARSAW', gate: 'B1', remark: 'CHECK-IN' },
    { time: '11:40', dest: 'BRUSSELS', gate: 'D6', remark: 'DELAYED' },
    { time: '12:05', dest: 'HELSINKI', gate: 'A5', remark: 'ON TIME' },
  ],
  [
    { time: '12:30', dest: 'LISBON', gate: 'C8', remark: 'CHECK-IN' },
    { time: '12:55', dest: 'MILAN', gate: 'B3', remark: 'BOARDING' },
    { time: '13:20', dest: 'STOCKHOLM', gate: 'A9', remark: 'ON TIME' },
    { time: '13:50', dest: 'DUBLIN', gate: 'D1', remark: 'LAST CALL' },
    { time: '14:15', dest: 'ATHENS', gate: 'C2', remark: 'ON TIME' },
  ],
];
const CYCLE_SEC = 3.2; // seconds per full schedule transition + hold
const WASH_START = 0.28; // seconds of readable hold before the diagonal wash starts
const STEP_SEC = 0.14; // seconds per single flap turn
const MAX_STEPS = 5; // intermediate drum flaps per changed tile
const ROW_STAG = 0.16; // seconds between rows beginning their wash
const COL_STAG = 0.022; // seconds between tiles across a row
// ---------------------------------------------------------------------------------------------

const REMARK_COLORS = {
  BOARDING: '#8ce29b',
  'CHECK-IN': '#f6b75b',
  'ON TIME': '#d8d2c2',
  DELAYED: '#ff7a66',
  'LAST CALL': '#f6b75b',
};
const LEN = CHARS.length;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function makeTile(row, colIndex) {
  const el = document.createElement('div');
  el.className = 'tile';
  el.innerHTML =
    '<i class="h-top"><b> </b><span class="shade"></span></i>' +
    '<i class="h-bot"><b> </b><span class="shade"></span></i>' +
    '<i class="leaf l-top"><b> </b><span class="shade"></span></i>' +
    '<i class="leaf l-bot"><b> </b><span class="shade"></span></i>';
  const q = (s) => el.querySelector(s);
  return {
    el,
    row,
    colIndex,
    sTop: q('.h-top b'),
    sBot: q('.h-bot b'),
    lTop: q('.l-top'),
    lBot: q('.l-bot'),
    bTop: q('.l-top b'),
    bBot: q('.l-bot b'),
    lTopShade: q('.l-top .shade'),
    lBotShade: q('.l-bot .shade'),
  };
}

const rowsEl = document.querySelector('[data-rows]');
const rows = [];
for (let r = 0; r < 5; r++) {
  const rowEl = document.createElement('div');
  rowEl.className = 'row';
  let colCursor = 0;
  const fields = COLS.map((col) => {
    const fieldEl = document.createElement('div');
    fieldEl.className = 'field';
    const cell = [];
    for (let k = 0; k < col.n; k++) {
      const tile = makeTile(r, colCursor++);
      fieldEl.appendChild(tile.el);
      cell.push(tile);
    }
    rowEl.appendChild(fieldEl);
    return { key: col.key, n: col.n, cell, el: fieldEl };
  });
  rowsEl.appendChild(rowEl);
  rows.push({ fields });
}

function charIndex(ch) {
  const idx = CHARS.indexOf(ch);
  return idx >= 0 ? idx : 0;
}

function paintTile(tile, fromChar, toChar, elapsed) {
  if (fromChar === toChar || elapsed <= 0) {
    tile.sTop.textContent = fromChar;
    tile.sBot.textContent = fromChar;
    tile.lTop.style.visibility = 'hidden';
    tile.lBot.style.visibility = 'hidden';
    return;
  }

  const a = charIndex(fromChar);
  const b = charIndex(toChar);
  const rawSteps = ((b - a) % LEN + LEN) % LEN;
  const steps = Math.min(MAX_STEPS, Math.max(2, rawSteps));
  const totalDur = steps * STEP_SEC;

  if (elapsed >= totalDur) {
    tile.sTop.textContent = toChar;
    tile.sBot.textContent = toChar;
    tile.lTop.style.visibility = 'hidden';
    tile.lBot.style.visibility = 'hidden';
    return;
  }

  const f = elapsed / STEP_SEC;
  const stepIdx = Math.floor(f);
  const local = f - stepIdx;
  const glyphAt = (s) => {
    if (s <= 0) return fromChar;
    if (s >= steps) return toChar;
    return CHARS[(b - (steps - s) + LEN) % LEN];
  };
  const prev = glyphAt(stepIdx);
  const next = glyphAt(stepIdx + 1);

  tile.sTop.textContent = next;
  tile.sBot.textContent = prev;
  tile.bTop.textContent = prev;
  tile.bBot.textContent = next;

  if (local < 0.5) {
    const u = local * 2;
    const ease = u * u;
    tile.lTop.style.visibility = 'visible';
    tile.lBot.style.visibility = 'hidden';
    tile.lTop.style.transform = `rotateX(${(-90 * ease).toFixed(1)}deg)`;
    tile.lTopShade.style.opacity = (0.55 * ease).toFixed(2);
  } else {
    const u = (local - 0.5) * 2;
    const inv = 1 - u;
    tile.lTop.style.visibility = 'hidden';
    tile.lBot.style.visibility = 'visible';
    tile.lBot.style.transform = `rotateX(${(90 * inv * inv).toFixed(1)}deg)`;
    tile.lBotShade.style.opacity = (0.55 * inv).toFixed(2);
  }
}

function render(now) {
  const t = reduced ? 0 : now;
  const cycleIdx = Math.floor(t / CYCLE_SEC);
  const local = t - cycleIdx * CYCLE_SEC;
  const currSched = SCHEDULES[cycleIdx % SCHEDULES.length];
  const nextSched = SCHEDULES[(cycleIdx + 1) % SCHEDULES.length];

  rows.forEach((row, r) => {
    const fromRow = currSched[r];
    const toRow = nextSched[r];
    row.fields.forEach((field) => {
      const fromVal = String(fromRow[field.key]).padEnd(field.n, ' ').slice(0, field.n).toUpperCase();
      const toVal = String(toRow[field.key]).padEnd(field.n, ' ').slice(0, field.n).toUpperCase();
      if (field.key === 'remark') {
        const flipped = local > WASH_START + r * ROW_STAG + 0.4;
        field.el.style.color = REMARK_COLORS[flipped ? toRow.remark : fromRow.remark] || '#d8d2c2';
      }
      field.cell.forEach((tile, k) => {
        const start = WASH_START + r * ROW_STAG + tile.colIndex * COL_STAG;
        paintTile(tile, fromVal[k], toVal[k], local - start);
      });
    });
  });
}

const clockEl = document.querySelector('[data-clock]');
const two = (v) => String(v).padStart(2, '0');
function tickClock() {
  const d = new Date();
  clockEl.textContent = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
tickClock();
setInterval(tickClock, 1000);

render(0);
if (!reduced) {
  const frame = (ms) => {
    render(ms / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
