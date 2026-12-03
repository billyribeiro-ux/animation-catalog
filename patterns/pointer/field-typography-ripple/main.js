/**
 * Typography ripple. A wall of small glyphs sits on a canvas grid; moving the pointer emits
 * expanding wavefronts from its position. A glyph crossed by a front lifts, boldens and tints
 * accent-red, then the wall settles back to a quiet shimmer. Weight and lift come from the
 * summed Gaussian of every front passing through the cell.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 46;            // px between glyphs
const CORPUS = 'the wave carries every word through the wall of type ';
const RIPPLE_SPEED = 520;   // px/s
const RIPPLE_LIFE = 2.4;    // s
const BAND = 42;            // px width of one wavefront
const AMP = 24;             // px lift at the front
const EMIT_EVERY = 0.1;     // s between emitted rings while moving
const EMIT_MOVE = 46;       // px of travel that counts as moving
const MAX_RIPPLES = 9;
const INK = '#14110d';
const ACCENT = '#c8401c';
const PAPER = '#f4efe6';
const GLYPH = 26; // px glyph size inside the cell
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const WEIGHTS = [300, 400, 500, 650, 750, 800];
const FONTS = WEIGHTS.map((w) => `${w} ${GLYPH}px "Inter Var", sans-serif`);

let W = 2;
let H = 2;
let cols = 0;
let rows = 0;
let count = 0;
let gx = new Float32Array(1);
let gy = new Float32Array(1);
let chIdx = new Uint16Array(1);
let phA = new Float32Array(1);
let liftA = new Float32Array(1);
let enA = new Float32Array(1);
let bucket = new Uint8Array(1);

const rX = new Float32Array(MAX_RIPPLES);
const rY = new Float32Array(MAX_RIPPLES);
const rT = new Float32Array(MAX_RIPPLES).fill(-99);
let head = 0;

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const top = Math.max(96, H * 0.17);
  const bottom = H - Math.max(64, H * 0.11);
  cols = Math.max(1, Math.ceil(W / CELL));
  rows = Math.max(1, Math.floor((bottom - top) / CELL));
  count = cols * rows;
  gx = new Float32Array(count);
  gy = new Float32Array(count);
  chIdx = new Uint16Array(count);
  phA = new Float32Array(count);
  liftA = new Float32Array(count);
  enA = new Float32Array(count);
  bucket = new Uint8Array(count);
  const ox = (W - cols * CELL) / 2 + CELL / 2;
  const oy = top + CELL / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      gx[i] = ox + c * CELL;
      gy[i] = oy + r * CELL;
      chIdx[i] = i % CORPUS.length;
      phA[i] = c * 0.55 + r * 1.3;
    }
  }
}

let lastEmit = -9;
let emitX = 0;
let emitY = 0;
window.addEventListener('pointermove', (e) => {
  const now = performance.now() / 1000;
  if (now - lastEmit > EMIT_EVERY && Math.hypot(e.clientX - emitX, e.clientY - emitY) > EMIT_MOVE) {
    rX[head] = e.clientX;
    rY[head] = e.clientY;
    rT[head] = now;
    head = (head + 1) % MAX_RIPPLES;
    lastEmit = now;
    emitX = e.clientX;
    emitY = e.clientY;
  }
});

const INV2 = 1 / (2 * BAND * BAND);

function frame(nowMs) {
  const t = nowMs / 1000;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < count; i++) {
    let lift = 0;
    let en = 0;
    for (let r = 0; r < MAX_RIPPLES; r++) {
      const age = t - rT[r];
      if (age < 0 || age > RIPPLE_LIFE) continue;
      const dx = gx[i] - rX[r];
      const dy = gy[i] - rY[r];
      const x = Math.sqrt(dx * dx + dy * dy) - age * RIPPLE_SPEED;
      const g = Math.exp(-x * x * INV2);
      if (g < 0.01) continue;
      const wv = g * (1 - age / RIPPLE_LIFE);
      if (wv > en) en = wv;
      lift += AMP * wv;
    }
    if (lift > AMP) lift = AMP;
    liftA[i] = lift;
    enA[i] = en;
    bucket[i] = en >= 0.98 ? 5 : (en * 6) | 0;
  }

  let mode = -1; // -1 unset, 0 ink, 1 accent
  for (let b = 0; b < 6; b++) {
    ctx.font = FONTS[b];
    for (let i = 0; i < count; i++) {
      if (bucket[i] !== b) continue;
      const ch = CORPUS[chIdx[i]];
      if (ch === ' ') continue;
      const hot = enA[i] > 0.62 ? 1 : 0;
      if (hot !== mode) {
        ctx.fillStyle = hot ? ACCENT : INK;
        mode = hot;
      }
      const base = 0.38 + 0.14 * Math.sin(t * 0.8 + phA[i]);
      ctx.globalAlpha = Math.min(1, base + enA[i] * 0.95);
      ctx.fillText(ch, gx[i], gy[i] - liftA[i]);
    }
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

Promise.all([
  document.fonts.load(`300 ${GLYPH}px "Inter Var"`),
  document.fonts.load(`800 ${GLYPH}px "Inter Var"`),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});

new ResizeObserver(layout).observe(stage);
