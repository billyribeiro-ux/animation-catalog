/**
 * Phosphor matrix headline: a crisp green-on-black CRT terminal headline cycles through fixed-width
 * transmissions, decoding left-to-right from shifting ASCII block characters into sharp phosphor
 * text on a deterministic wall-clock timeline.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGES = [
  ['SIGNAL MATRIX', 'DECODE ONLINE'],
  ['OPTICAL RELAY', 'VECTOR LOCKED'],
  ['SECTOR SEVEN ', 'STREAM ACTIVE'],
];
const BLOCK_CHARS = '█▓▒░▐▌▀▄┼╬═║';
const SCRAMBLE_CHARS = '▓▒░#%&*+=<>/?';
const DECODE_SEC = 2.05; // seconds to sweep-decode a 2-line transmission
const HOLD_SEC = 0.72; // seconds the sharp decoded headline holds before next packet
const DISSOLVE_SEC = 0.38; // seconds of quick block scramble between transmissions
const CELL_STAGGER = 0.052; // seconds between successive character resolutions
const GLYPH_STEP_MS = 65; // milliseconds between ASCII block character shifts
const WARMUP_SEC = 0.72; // initial clock offset so decoding is immediately active
// ---------------------------------------------------------------------------------------------

const lineEls = [document.querySelector('[data-line="0"]'), document.querySelector('[data-line="1"]')];
const addrEl = document.querySelector('[data-addr]');
const packetEl = document.querySelector('[data-packet]');
const promptEl = document.querySelector('[data-prompt]');
const meterEl = document.querySelector('[data-meter]');
const pctEl = document.querySelector('[data-pct]');

const COLS = MESSAGES[0][0].length;
const TOTAL_CELLS = COLS * 2;
const CYCLE_SEC = DECODE_SEC + HOLD_SEC + DISSOLVE_SEC;

const cells = [];
lineEls.forEach((lineEl) => {
  for (let col = 0; col < COLS; col++) {
    const span = document.createElement('span');
    span.className = 'cell';
    span.textContent = '░';
    lineEl.appendChild(span);
    cells.push(span);
  }
});

const hashChar = (seed, charset) => {
  const n = Math.abs(Math.imul(seed ^ 0x9e3779b9, 0x45d9f3b));
  return charset[n % charset.length];
};

function render(now) {
  const t = now / 1000 + WARMUP_SEC;
  const cycleIndex = Math.floor(t / CYCLE_SEC);
  const msgIndex = cycleIndex % MESSAGES.length;
  const local = t - cycleIndex * CYCLE_SEC;
  const tick = Math.floor((now + WARMUP_SEC * 1000) / GLYPH_STEP_MS);
  const fullText = MESSAGES[msgIndex][0] + MESSAGES[msgIndex][1];

  const resolving = local < DECODE_SEC;
  const dissolving = local >= DECODE_SEC + HOLD_SEC;
  const progress = resolving
    ? Math.min(1, local / DECODE_SEC)
    : dissolving
      ? Math.max(0, 1 - (local - DECODE_SEC - HOLD_SEC) / DISSOLVE_SEC)
      : 1;

  let lockedCount = 0;

  for (let i = 0; i < TOTAL_CELLS; i++) {
    const target = fullText[i];
    const cell = cells[i];

    if (target === ' ') {
      cell.textContent = ' ';
      cell.className = 'cell';
      if (progress > i / TOTAL_CELLS) lockedCount++;
      continue;
    }

    if (dissolving) {
      const d = (local - DECODE_SEC - HOLD_SEC) / DISSOLVE_SEC;
      const threshold = (TOTAL_CELLS - 1 - i) / TOTAL_CELLS;
      if (d > threshold) {
        cell.textContent = hashChar(tick * 31 + i * 17, BLOCK_CHARS);
        cell.className = 'cell scrambling';
      } else {
        cell.textContent = target;
        cell.className = 'cell locked';
        lockedCount++;
      }
      continue;
    }

    const startAt = i * CELL_STAGGER;
    const endAt = startAt + 0.56;

    if (local >= endAt) {
      cell.textContent = target;
      cell.className = 'cell locked';
      lockedCount++;
    } else if (local >= startAt) {
      const nearLock = local > endAt - 0.11;
      cell.textContent = hashChar(tick * 29 + i * 13, SCRAMBLE_CHARS);
      cell.className = nearLock ? 'cell front' : 'cell scrambling';
    } else {
      cell.textContent = hashChar(tick * 19 + i * 23, BLOCK_CHARS);
      cell.className = 'cell';
    }
  }

  const pct = Math.round((lockedCount / TOTAL_CELLS) * 100);
  const filled = Math.round((pct / 100) * 12);
  meterEl.textContent = `[${'█'.repeat(filled)}${'░'.repeat(12 - filled)}]`;
  pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
  packetEl.textContent = `PKT 0${msgIndex + 1} / 0${MESSAGES.length}`;
  addrEl.textContent = `MEM 0x${((tick * 73) % 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
  promptEl.textContent =
    pct >= 100 ? '> SIGNAL LOCKED // INTEGRITY VERIFIED' : '> DECODING STREAM // BLOCK MATRIX';

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
