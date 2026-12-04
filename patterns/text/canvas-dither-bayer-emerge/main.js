/**
 * 1-bit Bayer dither emerge. The word, a red mark and a soft background glow are sampled once
 * into a low-resolution intensity field. Every frame each cell compares its animated exposure
 * against an 8×8 Bayer threshold, so ordered dots condense into solid letterforms as the
 * exposure ramps; a slow shimmer band keeps re-dithering a strip afterwards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'PRINT';
const BUFFER_W = 480; // processing width in px; height follows the hero aspect
const START_AT = 0.45; // seconds before the exposure ramp begins
const RAMP = 4.4; // seconds the ramp takes
const EXPOSURE_LO = 0.3; // exposure before the ramp: sparse dots only
const EXPOSURE_HI = 1.45; // exposure after the ramp: solid letterforms
const BG_GLOW = 0.2; // strength of the background dot field at the start
const BG_KEEP = 0.24; // share of the glow that survives the ramp
const SHIMMER_EVERY = 3.4; // seconds between shimmer sweeps
const SHIMMER_W = 70; // shimmer band width, buffer px
const INK = [26, 22, 17];
const PAPER = [243, 239, 230];
const RED = [200, 54, 30];
// ---------------------------------------------------------------------------------------------

// Classic ordered 8×8 threshold matrix, normalised to 0..1.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let W = BUFFER_W;
let H = 270;
let glyph = null; // letterform intensity
let mark = null; // red underline + index block intensity
let bg = null; // background glow intensity
let img = null;
const shimmerCol = new Float32Array(BUFFER_W);

function sampleMask(draw) {
  const m = document.createElement('canvas');
  m.width = W;
  m.height = H;
  const mc = m.getContext('2d');
  draw(mc);
  const data = mc.getImageData(0, 0, W, H).data;
  const out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] / 255;
  return out;
}

function fitWord(mc) {
  let size = Math.round(H * 0.56);
  mc.font = `900 ${size}px "Mona Sans Var"`;
  const limit = W * 0.84;
  const wide = mc.measureText(WORD).width;
  if (wide > limit) size = Math.max(20, Math.floor((size * limit) / wide));
  mc.font = `900 ${size}px "Mona Sans Var"`;
  return size;
}

function buildField() {
  glyph = sampleMask((mc) => {
    const size = fitWord(mc);
    mc.textBaseline = 'alphabetic';
    mc.fillStyle = '#000';
    mc.fillText(WORD, (W - mc.measureText(WORD).width) / 2, H / 2 + size * 0.35);
  });
  mark = sampleMask((mc) => {
    const size = fitWord(mc);
    mc.textBaseline = 'alphabetic';
    const w = mc.measureText(WORD).width;
    const x = (W - w) / 2;
    const y = H / 2 + size * 0.35;
    mc.fillStyle = '#000';
    mc.fillRect(x, y + size * 0.16, w, Math.max(4, size * 0.075));
    mc.fillRect(x + w + size * 0.1, y - size * 0.7, size * 0.14, size * 0.7);
  });
  // Background glow + grain, sampled once.
  bg = new Float32Array(W * H);
  let seed = 9;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const cx = W / 2;
  const cy = H * 0.46;
  const maxR = Math.hypot(W, H) * 0.55;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - cx, y - cy) / maxR;
      const fall = Math.max(0, 1 - d);
      bg[y * W + x] = BG_GLOW * fall * fall + (rand() - 0.5) * 0.05;
    }
  }
  img = new ImageData(W, H);
}

function layout() {
  H = Math.min(340, Math.max(180, Math.round((BUFFER_W * hero.clientHeight) / Math.max(1, hero.clientWidth))));
  W = BUFFER_W;
  canvas.width = W;
  canvas.height = H;
  buildField();
}

function draw(t) {
  const p = Math.min(1, Math.max(0, (t - START_AT) / RAMP));
  const s = p * p * (3 - 2 * p);
  const exposure = EXPOSURE_LO + (EXPOSURE_HI - EXPOSURE_LO) * s;
  const bgKeep = 1 + (BG_KEEP - 1) * s;
  const bandX = ((t % SHIMMER_EVERY) / SHIMMER_EVERY) * (W + SHIMMER_W * 2) - SHIMMER_W;
  for (let x = 0; x < W; x++) {
    const dx = (x - bandX) / SHIMMER_W;
    shimmerCol[x] = Math.exp(-(dx * dx)) * 0.3;
  }
  const data = img.data;
  let i = 0;
  for (let y = 0; y < H; y++) {
    const row = (y & 7) << 3;
    for (let x = 0; x < W; x++, i++) {
      const inten = glyph[i] * exposure + bg[i] * bgKeep + mark[i] * exposure * 1.2 - shimmerCol[x];
      const on = inten > BAYER[row | (x & 7)];
      const col = on ? (mark[i] > 0.25 ? RED : INK) : PAPER;
      const o = i * 4;
      data[o] = col[0];
      data[o + 1] = col[1];
      data[o + 2] = col[2];
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
draw(0);
requestAnimationFrame(frame);
document.fonts.ready.then(() => document.fonts.load('900 100px "Mona Sans Var"')).then(buildField);
