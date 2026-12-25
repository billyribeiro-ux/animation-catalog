import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const SEG_A_LOCK_P = 0.5;   // Segment A ("FIRST") locks brightly at mid-scroll
const SEG_B_LOCK_P = 0.94;  // Segment B ("LIGHT") locks just before bottom for full plaintext
const MAX_SHIFT_CELLS = 3.6;
const REDUCED_STOP = 1.0;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MESSAGE = 'FIRST LIGHT';
const KEY_SHIFTS = [7, 14, 3, 21, 11, null, 15, 4, 18, 9, 12];

// Compute genuine mod-26 ciphertext & key characters
const CELLS = Array.from(MESSAGE).map((ch, i) => {
  if (ch === ' ') {
    return { idx: i, plain: '·', cipher: '·', key: '·', shift: null, spacer: true };
  }
  const pCode = ALPHABET.indexOf(ch);
  const k = KEY_SHIFTS[i];
  const cCode = (pCode + k) % 26;
  return {
    idx: i,
    plain: ch,
    cipher: ALPHABET[cCode],
    key: ALPHABET[k],
    shift: k,
    spacer: false,
  };
});

// Scramble glyphs shown while a cell is unaligned
const NOISE_POOL = 'XQKZVJBRWMYHGDNFPCLTS';

const bench = document.getElementById('bench');
const cipherStrip = document.getElementById('cipher-strip');
const decodeStrip = document.getElementById('decode-strip');
const keyViewport = document.getElementById('key-viewport');
const keySegA = document.getElementById('key-seg-a');
const keySegB = document.getElementById('key-seg-b');
const beamA = document.getElementById('beam-a');
const beamB = document.getElementById('beam-b');

const lockDot = document.getElementById('lock-dot');
const lockLabel = document.getElementById('lock-label');
const apertureReadout = document.getElementById('aperture-readout');
const offsetReadout = document.getElementById('offset-readout');
const deckEyebrow = document.getElementById('deck-eyebrow');
const deckCopy = document.getElementById('deck-copy');
const syncLabel = document.getElementById('sync-label');
const pctLabel = document.getElementById('pct-label');
const meterFill = document.getElementById('meter-fill');

// Build fixed Ciphertext and Decoded cells
const cipherEls = [];
const decodeEls = [];

CELLS.forEach((cell) => {
  const cBox = document.createElement('div');
  cBox.className = cell.spacer ? 'cipher-cell is-spacer' : 'cipher-cell';
  if (!cell.spacer) {
    const idxTag = document.createElement('span');
    idxTag.className = 'cell-idx';
    idxTag.textContent = String(cell.idx).padStart(2, '0');
    cBox.appendChild(idxTag);
  }
  const cChar = document.createElement('span');
  cChar.className = 'cipher-char';
  cChar.textContent = cell.cipher;
  cBox.appendChild(cChar);
  cipherStrip.appendChild(cBox);
  cipherEls.push(cBox);

  const dBox = document.createElement('div');
  dBox.className = cell.spacer ? 'decode-cell is-spacer' : 'decode-cell';
  const dChar = document.createElement('span');
  dChar.className = 'decode-char';
  dChar.textContent = cell.spacer ? '·' : '—';
  dBox.appendChild(dChar);

  const dMath = document.createElement('span');
  dMath.className = 'decode-math';
  dMath.textContent = cell.spacer ? '' : 'LOCKED';
  dBox.appendChild(dMath);

  decodeStrip.appendChild(dBox);
  decodeEls.push({ box: dBox, char: dChar, math: dMath, cell });
});

// Helper to append key cells + wing decoy cells inside a sliding key segment
function buildKeySegment(container, cells, leftDecoys, rightDecoys) {
  container.style.gridTemplateColumns = `repeat(${cells.length + leftDecoys.length + rightDecoys.length}, 1fr)`;
  const appendCell = (letter, shift, isDecoy) => {
    const kBox = document.createElement('div');
    kBox.className = isDecoy ? 'key-cell is-decoy' : 'key-cell';
    const lEl = document.createElement('span');
    lEl.className = 'key-letter';
    lEl.textContent = letter;
    const sEl = document.createElement('span');
    sEl.className = 'key-shift';
    sEl.textContent = shift === null ? 'PAD' : `−${String(shift).padStart(2, '0')}`;
    kBox.appendChild(lEl);
    kBox.appendChild(sEl);
    container.appendChild(kBox);
  };

  leftDecoys.forEach(([l, s]) => appendCell(l, s, true));
  cells.forEach((c) => appendCell(c.key, c.shift, false));
  rightDecoys.forEach(([l, s]) => appendCell(l, s, true));
}

// Segment A: cells 0..4 ("FIRST") + decoy padding on outer left only (clean gap at center spacer)
buildKeySegment(
  keySegA,
  CELLS.slice(0, 5),
  [['R', 17], ['K', 10], ['B', 1]],
  []
);

// Segment B: cells 6..10 ("LIGHT") + decoy padding on outer right only
buildKeySegment(
  keySegB,
  CELLS.slice(6, 11),
  [],
  [['T', 19], ['G', 6], ['W', 22]]
);

let segAMetrics = { targetX: 0, cellStep: 90 };
let segBMetrics = { targetX: 0, cellStep: 90 };

// Measure exact pixel geometry of the cipher strip cells so sliding key tape snaps flush
function measureLayout() {
  const benchRect = bench.getBoundingClientRect();
  const viewRect = keyViewport.getBoundingClientRect();
  const c0 = cipherEls[0].getBoundingClientRect();
  const c1 = cipherEls[1].getBoundingClientRect();
  const c4 = cipherEls[4].getBoundingClientRect();
  const c6 = cipherEls[6].getBoundingClientRect();
  const c10 = cipherEls[10].getBoundingClientRect();

  const cellW = c0.width;
  const gap = Math.max(0, c1.left - c0.right);
  const cellStep = cellW + gap;
  const padX = 8;

  // Segment A has 3 left decoy cells before cell 0, 0 right decoy cells after cell 4 (total 8 cells)
  const segACells = 8;
  const segAWidth = segACells * cellW + (segACells - 1) * gap + padX * 2;
  keySegA.style.width = `${segAWidth}px`;
  const segATargetX = c0.left - viewRect.left - padX - 3 * cellStep;

  // Segment B has 0 left decoy cells before cell 6, 3 right decoy cells after cell 10 (total 8 cells)
  const segBCells = 8;
  const segBWidth = segBCells * cellW + (segBCells - 1) * gap + padX * 2;
  keySegB.style.width = `${segBWidth}px`;
  const segBTargetX = c6.left - viewRect.left - padX;

  segAMetrics = { targetX: segATargetX, cellStep };
  segBMetrics = { targetX: segBTargetX, cellStep };

  // Position optical vertical amber aperture beams exactly over words A and B
  beamA.style.left = `${c0.left - benchRect.left - 8}px`;
  beamA.style.width = `${c4.right - c0.left + 16}px`;
  beamB.style.left = `${c6.left - benchRect.left - 8}px`;
  beamB.style.width = `${c10.right - c6.left + 16}px`;
}

// Smooth ease-in-out curve for sliding tape segments
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function updateCellsForGroup(indices, alignFrac, lockAmt, p) {
  indices.forEach((i, localIdx) => {
    const rec = decodeEls[i];
    const cEl = cipherEls[i];
    const locked = lockAmt > 0.88;

    cEl.classList.toggle('is-locked', locked);
    rec.box.classList.toggle('is-lit', locked);

    if (locked) {
      rec.char.textContent = rec.cell.plain;
      rec.math.textContent = `${rec.cell.cipher}−${rec.cell.shift} → ${rec.cell.plain}`;
    } else if (alignFrac > 0.35) {
      // Flicker briefly across nearby alphabet characters as the pad glides past
      const step = Math.floor((p * 42 + localIdx * 3) % NOISE_POOL.length);
      rec.char.textContent = NOISE_POOL[step];
      rec.math.textContent = 'SEEKING';
    } else {
      rec.char.textContent = '—';
      rec.math.textContent = 'LOCKED';
    }
  });
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));

  // Segment A glides left -> exact 0 offset by p = 0.50 (holds steady through p = 1.0)
  const fracA = smoothstep(0.06, SEG_A_LOCK_P, clamped);
  const offsetCellsA = (1 - fracA) * -MAX_SHIFT_CELLS;

  // Segment B stays far right during p=0..0.46, then glides into exact 0 offset by p = 0.94
  const fracB = smoothstep(0.46, SEG_B_LOCK_P, clamped);
  const offsetCellsB = (1 - fracB) * MAX_SHIFT_CELLS;

  keySegA.style.transform = `translate3d(${(segAMetrics.targetX + offsetCellsA * segAMetrics.cellStep).toFixed(1)}px, 0, 0)`;
  keySegB.style.transform = `translate3d(${(segBMetrics.targetX + offsetCellsB * segBMetrics.cellStep).toFixed(1)}px, 0, 0)`;

  const lockA = smoothstep(0.84, 1.0, fracA);
  const lockB = smoothstep(0.84, 1.0, fracB);

  keySegA.classList.toggle('is-locked', lockA > 0.88);
  keySegB.classList.toggle('is-locked', lockB > 0.88);

  beamA.style.opacity = (lockA * 0.95).toFixed(3);
  beamB.style.opacity = (lockB * 0.95).toFixed(3);

  updateCellsForGroup([0, 1, 2, 3, 4], fracA, lockA, clamped);
  updateCellsForGroup([6, 7, 8, 9, 10], fracB, lockB, clamped);

  // Spacer dot illuminates once both words lock
  const spacerEl = decodeEls[5];
  spacerEl.char.style.color =
    lockA > 0.88 && lockB > 0.88 ? 'var(--amber-bright)' : 'rgba(240, 179, 74, 0.25)';

  // HUD readouts
  const lockedCount = (lockA > 0.88 ? 5 : 0) + (lockB > 0.88 ? 5 : 0);
  const syncPct = Math.round((fracA * 0.5 + fracB * 0.5) * 100);
  const scrollPct = Math.round(clamped * 100);

  offsetReadout.textContent = `Offset ${offsetCellsA >= 0 ? '+' : '−'}${Math.abs(offsetCellsA).toFixed(1)} / ${offsetCellsB >= 0 ? '+' : '−'}${Math.abs(offsetCellsB).toFixed(1)} Cells`;
  syncLabel.textContent = `SYNC ${String(syncPct).padStart(2, '0')}%`;
  pctLabel.textContent = `${String(scrollPct).padStart(2, '0')}%`;
  meterFill.style.transform = `scaleX(${clamped.toFixed(4)})`;

  if (lockedCount === 0) {
    lockLabel.textContent = 'Unaligned · 00/10 Cells';
    lockDot.style.background = '#c85c48';
    apertureReadout.textContent = 'Signal Opaque';
    deckEyebrow.textContent = 'Ciphertext Intercepted';
    deckCopy.textContent =
      'Without exact vertical registration between ciphertext and key pad, every channel remains opaque noise.';
  } else if (lockedCount === 5) {
    lockLabel.textContent = 'Alignment Glow · 05/10 Locked';
    lockDot.style.background = '#f0b34a';
    apertureReadout.textContent = 'Word 01 Decoded';
    deckEyebrow.textContent = 'Partial Pad Alignment';
    deckCopy.textContent =
      'Segment A snaps beneath the cipher strip, surfacing “FIRST” in the lit optical band while Segment B approaches.';
  } else {
    lockLabel.textContent = 'Pad Verified · 10/10 Locked';
    lockDot.style.background = '#69d996';
    apertureReadout.textContent = 'Plaintext Clear';
    deckEyebrow.textContent = 'Full Plaintext Revealed';
    deckCopy.textContent =
      'Both key segments register at zero offset, resolving the entire intercepted message: “FIRST LIGHT.”';
  }
}

measureLayout();
window.addEventListener('resize', () => {
  measureLayout();
  render(proxy.p);
});

const proxy = { p: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  proxy.p = REDUCED_STOP;
  render(proxy.p);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
