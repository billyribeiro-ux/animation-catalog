/**
 * Dot-matrix LED scroller: compiles a scrolling message into a 5x7 bitmap column stream and
 * blits pre-rendered offscreen amber LED sprites across a hardware bezel canvas with subtle
 * phosphor persistence trails.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'DEPARTURE 04 · PLATFORM 12 · ZURICH EXPRESS · ON TIME 18:42 · NEXT TRAIN 03 MIN · ';
const COLS = 64; // visible LED columns across the display
const ROWS = 7; // LED rows (matches 5x7 bitmap font height)
const SCROLL_SPEED = 18; // LED columns scrolled per second
const CHAR_GAP = 1; // blank LED columns between glyphs
const WARMUP_COLS = 8; // initial column offset so text fills the display immediately
// ---------------------------------------------------------------------------------------------

const FONT_5X7 = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#..##', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  '·': ['.....', '.....', '..#..', '.###.', '..#..', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '..#..'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};

// Compile message into an array of column bitmasks (bit r = row r lit).
const stream = [];
for (const ch of MESSAGE.toUpperCase()) {
  const glyph = FONT_5X7[ch] || FONT_5X7[' '];
  const w = glyph[0].length;
  for (let x = 0; x < w; x++) {
    let mask = 0;
    for (let y = 0; y < ROWS; y++) {
      if (glyph[y][x] === '#') mask |= 1 << y;
    }
    stream.push(mask);
  }
  for (let g = 0; g < CHAR_GAP; g++) stream.push(0);
}

const well = document.querySelector('[data-well]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const colEl = document.querySelector('[data-col]');
const totalEl = document.querySelector('[data-total]');
totalEl.textContent = String(stream.length).padStart(3, '0');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let pitch = 16;
let padX = 16;
let padY = 16;
let spriteSize = 24;
let spriteOn = null;
let spriteTrail = null;
let spriteOff = null;

function makeLedSprite(size, coreColor, rimColor, glowColor) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const cx = size / 2;
  const r = size * 0.28;

  if (glowColor) {
    const halo = g.createRadialGradient(cx, cx, r * 0.2, cx, cx, size * 0.49);
    halo.addColorStop(0, glowColor);
    halo.addColorStop(1, 'rgba(255, 160, 20, 0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, size, size);
  }

  const body = g.createRadialGradient(cx - r * 0.25, cx - r * 0.25, r * 0.1, cx, cx, r);
  body.addColorStop(0, coreColor);
  body.addColorStop(0.65, rimColor);
  body.addColorStop(1, 'rgba(30, 18, 4, 0.9)');
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cx, r, 0, Math.PI * 2);
  g.fill();
  return off;
}

function layout() {
  width = Math.max(1, well.clientWidth);
  height = Math.max(1, well.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const usableW = width - 36;
  const usableH = height - 28;
  pitch = Math.min(usableW / COLS, usableH / ROWS);
  padX = (width - pitch * COLS) / 2;
  padY = (height - pitch * ROWS) / 2;

  spriteSize = Math.max(16, Math.round(pitch * 1.45 * DPR));
  spriteOn = makeLedSprite(spriteSize, '#fff3bf', '#ffab1f', 'rgba(255, 168, 28, 0.55)');
  spriteTrail = makeLedSprite(spriteSize, '#7a490c', '#452807', 'rgba(255, 145, 20, 0.15)');
  spriteOff = makeLedSprite(spriteSize, '#201a11', '#14100b', null);
}

const startTime = performance.now();

function render() {
  const elapsed = (performance.now() - startTime) / 1000;
  const colFloat = elapsed * SCROLL_SPEED + WARMUP_COLS;
  const headCol = Math.floor(colFloat) % stream.length;

  ctx.fillStyle = '#080705';
  ctx.fillRect(0, 0, width, height);

  const drawSize = pitch * 1.45;
  const halfOffset = (drawSize - pitch) / 2;

  for (let c = 0; c < COLS; c++) {
    const idx = (headCol + c) % stream.length;
    const prevIdx = (idx + 1) % stream.length;
    const mask = stream[idx];
    const trailMask = stream[prevIdx];
    const x = padX + c * pitch - halfOffset;

    for (let r = 0; r < ROWS; r++) {
      const bit = 1 << r;
      const lit = (mask & bit) !== 0;
      const trailing = !lit && (trailMask & bit) !== 0;
      const y = padY + r * pitch - halfOffset;
      ctx.drawImage(lit ? spriteOn : trailing ? spriteTrail : spriteOff, x, y, drawSize, drawSize);
    }
  }

  colEl.textContent = String(headCol).padStart(3, '0');
  requestAnimationFrame(render);
}

new ResizeObserver(layout).observe(well);
layout();
requestAnimationFrame(render);
