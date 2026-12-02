/**
 * Split-flap departure board: mechanical two-piece hinged tiles cycle through intermediate
 * glyphs on a 38-character wheel before locking onto each destination row.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WHEEL = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-';
const CYCLE_SECONDS = 2.35; // seconds per full board schedule transition
const STEP_SECONDS = 0.115; // seconds per single mechanical flap turn
const MAX_STEPS = 9; // cap intermediate flips per tile so waves lock cleanly
const ROW_STAGGER = 0.22; // delay in seconds between successive rows
const COL_STAGGER = 0.048; // delay in seconds between adjacent tiles
const SCHEDULES = [
  [
    { dest: 'ZURICH    ', flight: 'LX318', gate: 'B14', status: 'BOARDING' },
    { dest: 'KYOTO     ', flight: 'JL042', gate: 'C08', status: 'ON TIME ' },
    { dest: 'REYKJAVIK ', flight: 'FI451', gate: 'A22', status: 'FINAL   ' },
    { dest: 'LISBON    ', flight: 'TP109', gate: 'B03', status: 'ON TIME ' },
  ],
  [
    { dest: 'MILAN     ', flight: 'AZ204', gate: 'A11', status: 'GATE CHG' },
    { dest: 'OSLO      ', flight: 'SK809', gate: 'B19', status: 'BOARDING' },
    { dest: 'MONTREAL  ', flight: 'AC865', gate: 'D04', status: 'ON TIME ' },
    { dest: 'VIENNA    ', flight: 'OS412', gate: 'C15', status: 'FINAL   ' },
  ],
  [
    { dest: 'STOCKHOLM ', flight: 'SK526', gate: 'A07', status: 'ON TIME ' },
    { dest: 'SINGAPORE ', flight: 'SQ317', gate: 'D12', status: 'BOARDING' },
    { dest: 'GENEVA    ', flight: 'LX353', gate: 'B06', status: 'FINAL   ' },
    { dest: 'PORTO     ', flight: 'TP622', gate: 'C02', status: 'ON TIME ' },
  ],
];
// ---------------------------------------------------------------------------------------------

const rowsRoot = document.querySelector('[data-rows]');
const statusEl = document.querySelector('[data-status]');
const cycleEl = document.querySelector('[data-cycle]');
const COLUMNS = [
  { key: 'dest', len: 10, amber: false },
  { key: 'flight', len: 5, amber: true },
  { key: 'gate', len: 3, amber: true },
  { key: 'status', len: 8, amber: false },
];

const tiles = [];

for (let r = 0; r < SCHEDULES[0].length; r++) {
  const rowEl = document.createElement('div');
  rowEl.className = 'board-row';
  let colOffset = 0;

  COLUMNS.forEach((col) => {
    const group = document.createElement('div');
    group.className = 'flap-group';

    for (let c = 0; c < col.len; c++) {
      const flap = document.createElement('div');
      flap.className = col.amber ? 'flap amber' : 'flap';
      flap.innerHTML =
        '<div class="flap-half flap-top"><span></span></div>' +
        '<div class="flap-half flap-bot"><span></span></div>' +
        '<div class="flap-half flap-fold-top"><span></span></div>' +
        '<div class="flap-half flap-fold-bot"><span></span></div>';
      group.appendChild(flap);

      tiles.push({
        row: r,
        key: col.key,
        charIndex: c,
        delay: r * ROW_STAGGER + colOffset * COL_STAGGER,
        topSpan: flap.querySelector('.flap-top span'),
        botSpan: flap.querySelector('.flap-bot span'),
        foldTop: flap.querySelector('.flap-fold-top'),
        foldTopSpan: flap.querySelector('.flap-fold-top span'),
        foldBot: flap.querySelector('.flap-fold-bot'),
        foldBotSpan: flap.querySelector('.flap-fold-bot span'),
      });
      colOffset++;
    }
    rowEl.appendChild(group);
  });
  rowsRoot.appendChild(rowEl);
}

function wheelIndex(ch) {
  const idx = WHEEL.indexOf(ch);
  return idx >= 0 ? idx : 0;
}

function buildSteps(fromChar, toChar) {
  const a = wheelIndex(fromChar);
  const b = wheelIndex(toChar);
  if (a === b) return [fromChar];
  let dist = (b - a + WHEEL.length) % WHEEL.length;
  const count = Math.min(MAX_STEPS, Math.max(3, dist));
  const seq = [fromChar];
  for (let i = 1; i < count; i++) {
    const idx = (a + Math.round((dist * i) / count)) % WHEEL.length;
    seq.push(WHEEL[idx]);
  }
  seq.push(toChar);
  return seq;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(nowMs) {
  // Offset slightly so first capture already shows active mid-flip tiles
  const elapsed = reduced ? 0 : (nowMs - startTime) / 1000 + 0.55;
  const cycleIndex = Math.floor(elapsed / CYCLE_SECONDS);
  const localTime = elapsed - cycleIndex * CYCLE_SECONDS;

  const prevSched = SCHEDULES[cycleIndex % SCHEDULES.length];
  const nextSched = SCHEDULES[(cycleIndex + 1) % SCHEDULES.length];

  const schedNum = ((cycleIndex + 1) % SCHEDULES.length) + 1;
  const mins = 20 + (cycleIndex % 40);
  statusEl.textContent = `SCHEDULE 0${schedNum} / 0${SCHEDULES.length} · 14:${String(mins).padStart(2, '0')} UTC`;
  cycleEl.textContent = String(schedNum).padStart(2, '0');

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const fromChar = prevSched[tile.row][tile.key][tile.charIndex] || ' ';
    const toChar = nextSched[tile.row][tile.key][tile.charIndex] || ' ';
    const seq = buildSteps(fromChar, toChar);
    const transitions = seq.length - 1;
    const tTile = localTime - tile.delay;

    if (transitions === 0 || tTile <= 0) {
      const ch = seq[0];
      tile.topSpan.textContent = ch;
      tile.botSpan.textContent = ch;
      tile.foldTop.style.visibility = 'hidden';
      tile.foldBot.style.visibility = 'hidden';
      continue;
    }

    const rawStep = tTile / STEP_SECONDS;
    if (rawStep >= transitions) {
      const ch = seq[transitions];
      tile.topSpan.textContent = ch;
      tile.botSpan.textContent = ch;
      tile.foldTop.style.visibility = 'hidden';
      tile.foldBot.style.visibility = 'hidden';
      continue;
    }

    const stepIdx = Math.floor(rawStep);
    const frac = rawStep - stepIdx;
    const cur = seq[stepIdx];
    const nxt = seq[stepIdx + 1];

    tile.topSpan.textContent = nxt;
    tile.botSpan.textContent = cur;

    if (frac < 0.5) {
      const deg = -(frac * 2) * 90;
      tile.foldTopSpan.textContent = cur;
      tile.foldTop.style.visibility = 'visible';
      tile.foldTop.style.transform = `rotateX(${deg.toFixed(1)}deg)`;
      tile.foldBot.style.visibility = 'hidden';
    } else {
      const deg = (1 - (frac - 0.5) * 2) * 90;
      tile.foldBotSpan.textContent = nxt;
      tile.foldTop.style.visibility = 'hidden';
      tile.foldBot.style.visibility = 'visible';
      tile.foldBot.style.transform = `rotateX(${deg.toFixed(1)}deg)`;
    }
  }

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());
