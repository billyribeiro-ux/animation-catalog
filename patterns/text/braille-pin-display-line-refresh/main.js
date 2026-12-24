/**
 * Refreshable braille display as a pure function of the page clock: pins pop up in a
 * left-to-right wave, cell by cell in braille dot order, to print line one; after a hold the
 * same wave drops line one as line two rises; then the cells clear before the loop restarts.
 * The cell being read is lit orange and the printed sentence underlines the character the
 * head is on. Every value on screen is derived from the same clock, so seeking, looping and
 * the gate's captures all land on planned states.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINE1 = 'the hands read what'; // 19 characters → 19 cells
const LINE2 = 'light never prints'; // 18 characters, last cell rests blank
const CELL_STAGGER = 140; // ms between cells joining the wave
const PIN_STAGGER = 40; // ms between the six pins of one cell, in braille dot order
const POP = 300; // ms one pin takes to rise or fall
const SWAP_AT = 3400; // line one drops as line two rises
const SWAP_CELL_STAGGER = 110; // ms between cells joining the swap wave
const SWAP_PIN_STAGGER = 30;
const DROP_AT = 6400; // line two clears before the loop restarts
const LOOP = 8000;
// ---------------------------------------------------------------------------------------------

// Standard six-dot braille: each string is dots 1..6 (1 top-left, 2 mid-left, 3 bottom-left,
// 4 top-right, 5 mid-right, 6 bottom-right).
const BRAILLE = {
  a: '100000', b: '110000', c: '100100', d: '100110', e: '100010', f: '110100',
  g: '110110', h: '110010', i: '010100', j: '010110', k: '101000', l: '111000',
  m: '101100', n: '101110', o: '101010', p: '111100', q: '111110', r: '111010',
  s: '011100', t: '011110', u: '101001', v: '111001', w: '010111', x: '101101',
  y: '101111', z: '101011',
};
const dotUp = (line, cell, pin) => {
  const ch = line[cell];
  return ch && ch !== ' ' ? BRAILLE[ch][pin] === '1' : false;
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const prog = (t, start, dur) => clamp((t - start) / dur, 0, 1);

const cellsWrap = document.querySelector('[data-cells]');
const readout = document.querySelector('[data-readout]');
const line1El = document.querySelector('[data-l1]');
const line2El = document.querySelector('[data-l2]');

// Build 19 cells, each a 2×3 field of pins ordered as braille dots 1–6.
const cellEls = [];
const pins = [];
for (let c = 0; c < LINE1.length; c++) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  const well = document.createElement('div');
  well.className = 'well';
  cell.appendChild(well);
  const cellPins = [];
  for (let p = 0; p < 6; p++) {
    const pin = document.createElement('div');
    pin.className = 'pin';
    cell.appendChild(pin);
    cellPins.push(pin);
  }
  cellsWrap.appendChild(cell);
  cellEls.push(cell);
  pins.push(cellPins);
}

// The printed sentence, one span per character (spaces stay plain).
const buildLine = (text, holder) =>
  [...text].map((ch) => {
    if (ch === ' ') {
      holder.appendChild(document.createTextNode(' '));
      return null;
    }
    const span = document.createElement('span');
    span.textContent = ch;
    holder.appendChild(span);
    return span;
  });
const spans1 = buildLine(LINE1, line1El);
const spans2 = buildLine(LINE2, line2El);

// Pin state at time t: height v from blank to line one, swap to line two, then clear;
// m is how mid-wave the pin is (peaks halfway through any rise, swap or drop), used to
// shrink and dim the pins of the cells riding the wave so the refresh reads as a band.
const waveMid = (p) => Math.sin(Math.PI * clamp(p, 0, 1));

function pinState(cell, pin, t) {
  const has1 = dotUp(LINE1, cell, pin);
  const has2 = dotUp(LINE2, cell, pin);
  const r = has1 ? prog(t, cell * CELL_STAGGER + pin * PIN_STAGGER, POP) : 0;
  const s = prog(t, SWAP_AT + cell * SWAP_CELL_STAGGER + pin * SWAP_PIN_STAGGER, POP);
  const d = prog(t, DROP_AT + cell * 37 + pin * 25, 280);
  let v = has1 ? r : 0;
  v = (v * (1 - s) + (has2 ? s : 0)) * (1 - d);
  const m = Math.max(has1 ? waveMid(r) : 0, waveMid(s), waveMid(d));
  return { v, m };
}

// The read head: the cell the wave is working on, resting at the line's end between waves.
function headCell(t) {
  if (t < SWAP_AT) return Math.min(LINE1.length - 1, Math.floor(t / CELL_STAGGER));
  if (t < DROP_AT) return Math.min(LINE1.length - 1, Math.floor((t - SWAP_AT) / SWAP_CELL_STAGGER));
  if (t < 7400) return Math.min(LINE1.length - 1, Math.floor((t - DROP_AT) / 37));
  return -1;
}

let t0 = -1;
let lastHead = -2;
let lastSpan = null;

function render(now) {
  if (t0 < 0) t0 = now;
  const t = Math.max(0, now - t0) % LOOP;

  for (let c = 0; c < LINE1.length; c++) {
    for (let p = 0; p < 6; p++) {
      const { v, m } = pinState(c, p, t);
      const el = pins[c][p];
      el.style.transform = `scale(${(1 - 0.4 * m).toFixed(4)}, ${(0.28 + 0.72 * v).toFixed(4)})`;
      el.style.opacity = (1 - 0.45 * m).toFixed(3);
    }
  }

  const head = headCell(t);
  if (head !== lastHead) {
    if (lastHead >= 0) cellEls[lastHead].classList.remove('lit');
    if (head >= 0) cellEls[head].classList.add('lit');
    lastHead = head;
  }

  const lineIdx = t < SWAP_AT ? 0 : 1;
  const target = head >= 0 ? (lineIdx ? spans2 : spans1)[head] : null;
  if (target !== lastSpan) {
    if (lastSpan) lastSpan.classList.remove('read');
    if (target) target.classList.add('read');
    lastSpan = target;
  }

  readout.textContent =
    head < 0
      ? 'LINE 2 OF 2 · CELLS CLEARED'
      : `LINE ${lineIdx + 1} OF 2 · CELL ${String(head + 1).padStart(2, '0')} OF 19`;

  requestAnimationFrame(render);
}

document.fonts.ready.then(() => requestAnimationFrame(render));

// The page is composed at 1280×720 and scales to fit any viewport.
const fit = () => document.documentElement.style.setProperty('--s', String(Math.min(window.innerWidth / 1280, window.innerHeight / 720)));
window.addEventListener('resize', fit);
fit();
