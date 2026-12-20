/**
 * KWIC concordance align. Six corpus sentences are tokenised once. The page is a pure
 * function of the clock: the raw sentences snap into a keyword-in-context stack aligned on
 * one central keyword column, the key turns red, then the key swaps and every row re-threads
 * to the new word in a ripple.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ALIGN_AT = 1.15; // seconds in when the sentences snap into the column
const RIPPLE = 0.07;   // seconds between successive rows
const MOVE = 0.55;     // seconds one row takes to thread
const SWAP_AT = 2.8;   // seconds in when the keyword swaps and the rows re-thread
const WIN = 3;         // words of context kept on each side of the key
const REST = 2.1;      // seconds the re-threaded stack rests before the fade
const FADE = 0.45;     // seconds of fade out, then in, around the loop point
// ---------------------------------------------------------------------------------------------

const LINES = [
  'A signal lamp flashed light across the harbour every nine seconds.',
  'They read the light as a signal to hold the gate one more hour.',
  'Fog swallowed the light, yet the signal carried clean to the pier.',
  'One short light meant a signal received; two meant send it again.',
  'The keeper trimmed the wick so the light threw its signal farther.',
  'By midnight the light dimmed, but the signal never once failed.',
];
const KEYS = ['signal', 'light'];

const INK = '#2a2418';
const RED = '#c2401f';
const MUTED = '#a2977f';
const CHIP_BG = '#2a2418';
const CHIP_INK = '#f2ede1';
const RULE_RGB = '194, 64, 31';
const LORA = '"Lora Var", Georgia, serif';
const INTER = "'Inter Var', sans-serif";

const WORDS = LINES.map((line) => line.split(' ').map((t) => ({ t, w: 0 })));
const N = WORDS.length;

// Schedule, derived from the tunables.
const SWAP_END = SWAP_AT + (N - 1) * RIPPLE + MOVE;
const FADE_OUT = SWAP_END + REST;
const LOOP = FADE_OUT + FADE * 2;

const boardEl = document.querySelector('[data-board]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let font = 22;
let spaceW = 6;
let ellW = 14;
let padX = 0;
let topPad = 0;
let botPad = 0;
let rowH = 64;
let rawStartX = 0;
let centerX = 0;
let keyColX = 0;
let gutterX = 0;
const RAW = [];
const ALIGNED = [[], []];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (p) => 1 - (1 - p) ** 3;
const mix = (a, b, k) => {
  const ha = parseInt(a.slice(1), 16);
  const hb = parseInt(b.slice(1), 16);
  const ch = (sa, sb) => Math.round(sa + (sb - sa) * k);
  const r = ch((ha >> 16) & 255, (hb >> 16) & 255);
  const g = ch((ha >> 8) & 255, (hb >> 8) & 255);
  const bl = ch(ha & 255, hb & 255);
  return `rgb(${r}, ${g}, ${bl})`;
};

function alignRow(r, ki) {
  const words = WORDS[r];
  const key = KEYS[ki];
  const k = words.findIndex((word) => word.t.toLowerCase().includes(key));
  let li = Math.max(0, k - WIN);
  let ri = Math.min(words.length - 1, k + WIN);
  const maxLeft = rawStartX;
  const maxRight = W - padX - ellW;
  const build = () => {
    const pos = new Array(words.length).fill(0);
    pos[k] = keyColX; // the key itself sits on the column
    let x = keyColX - spaceW;
    for (let i = k - 1; i >= li; i--) {
      x -= words[i].w;
      pos[i] = x;
      x -= spaceW;
    }
    const leftEdge = li < k ? pos[li] : keyColX - spaceW;
    let rx = keyColX + words[k].w + spaceW;
    for (let i = k + 1; i <= ri; i++) {
      pos[i] = rx;
      rx += words[i].w + spaceW;
    }
    const rightEdge = ri > k ? pos[ri] + words[ri].w : keyColX + words[k].w + spaceW;
    return { pos, li, ri, k, leftEdge, rightEdge };
  };
  let alg = build();
  while (alg.leftEdge < maxLeft && li < k) {
    li++;
    alg = build();
  }
  while (alg.rightEdge > maxRight && ri > k) {
    ri--;
    alg = build();
  }
  return alg;
}

function layout() {
  const box = boardEl.getBoundingClientRect();
  W = Math.max(8, Math.round(box.width));
  H = Math.max(8, Math.round(box.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.25, Math.min(W / 1152, H / 560)));
  padX = Math.round(46 * unit);
  topPad = Math.round(84 * unit);
  botPad = Math.round(26 * unit);
  rowH = Math.max(30, Math.floor((H - topPad - botPad) / N));
  font = Math.max(12, Math.min(26, Math.round(rowH * 0.37)));
  ctx.font = `400 ${font}px ${LORA}`;
  spaceW = ctx.measureText(' ').width;
  ellW = ctx.measureText('…').width;
  let maxW = 0;
  WORDS.forEach((words) => {
    let w = 0;
    words.forEach((word) => {
      word.w = ctx.measureText(word.t).width;
      w += word.w + spaceW;
    });
    maxW = Math.max(maxW, w - spaceW);
  });
  rawStartX = padX + Math.round(56 * unit);
  const availW = W - rawStartX - padX;
  if (maxW > availW && maxW > 0) {
    font = Math.max(12, Math.floor((font * availW) / maxW));
    ctx.font = `400 ${font}px ${LORA}`;
    spaceW = ctx.measureText(' ').width;
    ellW = ctx.measureText('…').width;
    WORDS.forEach((words) => words.forEach((word) => { word.w = ctx.measureText(word.t).width; }));
  }
  centerX = Math.round(W / 2);
  const keyMaxW = Math.max(...KEYS.map((key) => ctx.measureText(key).width));
  keyColX = Math.round(centerX - keyMaxW / 2);
  gutterX = rawStartX - Math.round(34 * unit);
  for (let r = 0; r < N; r++) {
    RAW[r] = [];
    let x = rawStartX;
    WORDS[r].forEach((word) => {
      RAW[r].push(x);
      x += word.w + spaceW;
    });
    ALIGNED[0][r] = alignRow(r, 0);
    ALIGNED[1][r] = alignRow(r, 1);
  }
}

const rowBase = (r) => topPad + r * rowH + rowH / 2 + font * 0.36;

function render(nowMs) {
  let t = (nowMs / 1000) % LOOP;
  if (t > FADE_OUT + FADE) t -= LOOP; // the tail plays the next loop's raw state
  const fade = t < FADE_OUT ? (t < 0 ? 1 + t / FADE : 1) : 1 - (t - FADE_OUT) / FADE;
  const ki = t < SWAP_AT ? 0 : 1;
  ctx.clearRect(0, 0, W, H);

  // Gutter numbering.
  ctx.font = `500 ${Math.round(11 * unit)}px ${INTER}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = MUTED;
  for (let r = 0; r < N; r++) {
    ctx.globalAlpha = fade * 0.8;
    ctx.fillText(String(r + 1), gutterX, rowBase(r));
  }

  // The keyword column rule, present once the stack is aligned.
  const alignAmount = clamp01((t - ALIGN_AT) / MOVE);
  if (alignAmount > 0) {
    ctx.strokeStyle = `rgba(${RULE_RGB}, ${0.5 * alignAmount * fade})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(centerX, topPad * 0.7);
    ctx.lineTo(centerX, H - botPad * 0.9);
    ctx.stroke();
  }

  // The corpus: raw sentences until their row's turn, then the threaded stack.
  ctx.textAlign = 'left';
  ctx.font = `400 ${font}px ${LORA}`;
  for (let r = 0; r < N; r++) {
    const y = rowBase(r);
    const pa = outCubic(clamp01((t - (ALIGN_AT + r * RIPPLE)) / MOVE));
    const pb = outCubic(clamp01((t - (SWAP_AT + r * RIPPLE)) / MOVE));
    const a1 = ALIGNED[0][r];
    const a2 = ALIGNED[1][r];
    const in1 = (i) => i >= a1.li && i <= a1.ri;
    const in2 = (i) => i >= a2.li && i <= a2.ri;
    WORDS[r].forEach((word, i) => {
      let x = RAW[r][i];
      let alpha = 1;
      if (pa > 0) {
        x += (a1.pos[i] - RAW[r][i]) * pa;
        alpha += ((in1(i) ? 1 : 0) - 1) * pa;
      }
      if (pb > 0) {
        x += (a2.pos[i] - a1.pos[i]) * pb;
        alpha += ((in2(i) ? 1 : 0) - (in1(i) ? 1 : 0)) * pb;
      }
      if (alpha <= 0.02) return;
      let red = 0;
      if (i === a1.k) red = Math.max(red, pa * (1 - pb));
      if (i === a2.k) red = Math.max(red, pb);
      ctx.globalAlpha = fade * clamp01(alpha);
      ctx.fillStyle = mix(INK, RED, red);
      ctx.fillText(word.t, x, y);
    });
    const drawEll = (x, a) => {
      if (a <= 0.02) return;
      ctx.globalAlpha = fade * a * 0.7;
      ctx.fillStyle = MUTED;
      ctx.fillText('…', x, y);
    };
    if (pa > 0) {
      drawEll(a1.leftEdge - spaceW - ellW, pa * (1 - pb));
      drawEll(a1.rightEdge + spaceW, pa * (1 - pb));
    }
    if (pb > 0) {
      drawEll(a2.leftEdge - spaceW - ellW, pb);
      drawEll(a2.rightEdge + spaceW, pb);
    }
  }

  // Chip naming the current key; it swaps exactly when the rows start re-threading.
  const label = `KEY · ${KEYS[ki].toUpperCase()}`;
  ctx.font = `600 ${Math.round(11 * unit)}px ${INTER}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(1.2 * unit)}px`;
  const lw = ctx.measureText(label).width;
  const cw = lw + Math.round(40 * unit);
  const ch = Math.round(26 * unit);
  const cx = W - padX - cw;
  const cy = Math.round(20 * unit);
  ctx.globalAlpha = fade;
  ctx.fillStyle = CHIP_BG;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, ch / 2);
  ctx.fill();
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(cx + ch / 2, cy + ch / 2, Math.max(2.5, 3.2 * unit), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CHIP_INK;
  ctx.textAlign = 'left';
  ctx.fillText(label, cx + ch * 0.85, cy + ch * 0.66);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

const start = () => {
  layout();
  render(0);
  requestAnimationFrame(frame);
};

Promise.all([
  document.fonts.ready,
  document.fonts.load('400 24px "Lora Var"'),
  document.fonts.load('500 12px "Inter Var"'),
]).then(start, start);
new ResizeObserver(layout).observe(boardEl);
