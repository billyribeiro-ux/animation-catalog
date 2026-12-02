/**
 * Hex and binary decode. Each character slot scrambles through hex digits (the headline) or
 * raw bits (the sub-line) while its byte code flickers above it; on its turn the slot locks
 * to its real character, its code locks to that character's byte, and the lock readout
 * climbs. The whole sequence is a pure function of a looping clock, so it rescrambles and
 * decodes forever without keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'SIGNAL ACQUIRED';
const SUB = 'UPLINK STABLE';
const STAGGER = 0.085; // seconds between successive locks
const LOCK_LEAD = 0.35; // seconds of scrambling before the first lock
const HOLD = 3.4; // seconds the clear text holds before rescrambling
const SCRAMBLE = 70; // ms between scramble ticks
const HEX = '0123456789ABCDEF';
// ---------------------------------------------------------------------------------------------

const lockEl = document.querySelector('[data-lock]');
const statusEl = document.querySelector('[data-status]');
const streamEl = document.querySelector('[data-stream]');

const lines = [
  { el: document.querySelector('[data-line="head"]'), text: HEADLINE, mode: 'hex', delay: 0 },
  { el: document.querySelector('[data-line="sub"]'), text: SUB, mode: 'bin', delay: 0.55 },
];

const cells = [];
lines.forEach((line) => {
  [...line.text].forEach((ch, i) => {
    const cell = document.createElement('span');
    cell.className = 'cell' + (ch === ' ' ? ' space' : '');
    const code = document.createElement('span');
    code.className = 'code';
    const glyph = document.createElement('span');
    glyph.className = 'g';
    cell.append(code, glyph);
    line.el.appendChild(cell);
    cells.push({ cell, code, glyph, ch, mode: line.mode, at: line.delay + LOCK_LEAD + i * STAGGER, locked: false });
  });
});
const TOTAL = cells.length;

const byteOf = (ch, mode) => {
  const value = ch.charCodeAt(0);
  return mode === 'hex'
    ? '0x' + HEX[(value >> 4) & 15] + HEX[value & 15]
    : value.toString(2).padStart(8, '0');
};

const scrambleGlyph = (cell) => {
  if (cell.mode === 'hex') {
    if (cell.ch !== ' ') cell.glyph.textContent = HEX[Math.floor(Math.random() * 16)];
    cell.code.textContent = '0x' + HEX[Math.floor(Math.random() * 16)] + HEX[Math.floor(Math.random() * 16)];
  } else {
    if (cell.ch !== ' ') cell.glyph.textContent = Math.random() < 0.5 ? '0' : '1';
    cell.code.textContent = Array.from({ length: 8 }, () => (Math.random() < 0.5 ? '0' : '1')).join('');
  }
};

cells.forEach(scrambleGlyph);

let bits = Array.from({ length: 54 }, () => (Math.random() < 0.5 ? '0' : '1')).join('');
let lastTick = -999;
let lastT = 0;
let resolved = 0;

const DURATION = LOCK_LEAD + 0.55 + STAGGER * (HEADLINE.length - 1) + 0.2;
const LOOP = DURATION + HOLD;

function frame(nowMs) {
  const t = nowMs / 1000;
  const tt = t % LOOP;
  if (tt < lastT) {
    resolved = 0;
    cells.forEach((cell) => {
      cell.locked = false;
      cell.cell.classList.remove('on');
    });
  }
  lastT = tt;

  cells.forEach((cell) => {
    if (!cell.locked && tt >= cell.at) {
      cell.locked = true;
      cell.cell.classList.add('on');
      cell.code.textContent = byteOf(cell.ch, cell.mode);
      cell.glyph.textContent = cell.ch;
      resolved += 1;
    }
  });

  if (nowMs - lastTick >= SCRAMBLE) {
    lastTick = nowMs;
    cells.forEach((cell) => {
      if (!cell.locked) scrambleGlyph(cell);
    });
    bits = bits.slice(6) + Array.from({ length: 6 }, () => (Math.random() < 0.5 ? '0' : '1')).join('');
    streamEl.textContent = bits;
  }

  const pct = String(Math.round((resolved / TOTAL) * 100)).padStart(3, '0');
  lockEl.textContent = 'LOCK ' + pct + '%';
  statusEl.textContent = tt < DURATION ? 'DECODING PAYLOAD' : 'CLEARTEXT — HOLDING';

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
