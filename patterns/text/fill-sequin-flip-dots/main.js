/**
 * Flip-dot sequin wall. A grid of discs sits on a dark board; each disc has a dark and a
 * bright face and takes a short, springy flip to turn over. Words are rasterised to the
 * dot grid from an offscreen canvas mask. Every frame is a pure function of the clock:
 * a radial wave assembles the current word, two shimmer passes sweep the whole board
 * (bright dots blink dark, dark dots flash bright), then a dissolve wave clears the
 * board for the next word.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['ENCORE', 'TONIGHT', 'SOLD OUT'];
const SEG = 5.4; // seconds each word holds the board
const FLIP = 0.22; // seconds one dot takes to flip over
const ASM = 1.15; // seconds the assemble wave takes to cross the board
const WAVES = 2; // shimmer passes per word
const WAVE_GAP = 1.4; // seconds between shimmer passes
const DISSOLVE = 0.9; // seconds the dissolve wave takes before the next word
const SPACING_MAX = 16; // widest gap between dot centres, px
const SPACING_MIN = 10; // narrowest gap between dot centres, px
const WARMUP = 2.1; // seconds of board time already played when the page opens
const BRIGHT = [246, 236, 210];
const DARK = [24, 27, 31];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const boardEl = document.querySelector('[data-board]');
const LOOP = WORDS.length * SEG;
const TAU = Math.PI * 2;

let width = 1;
let height = 1;
let dpr = 1;
let panel = { x: 0, y: 0, w: 10, h: 10 };
let spacing = 13;
let rad = 5;
let dots = [];
let masks = WORDS.map(() => []);

function hashDot(c, r) {
  let n = Math.imul(c + 7, 374761393) + Math.imul(r + 13, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  panel.w = Math.min(width * 0.8, 1040);
  panel.h = Math.min(height * 0.4, 400);
  panel.x = (width - panel.w) / 2;
  panel.y = height * 0.31;
  spacing = Math.max(SPACING_MIN, Math.min(SPACING_MAX, panel.w / 96));
  rad = spacing * 0.42;

  const pad = spacing * 1.1;
  const cols = Math.max(2, Math.floor((panel.w - pad * 2) / spacing));
  const rows = Math.max(2, Math.floor((panel.h - pad * 2) / spacing));
  const ox = panel.x + (panel.w - (cols - 1) * spacing) / 2;
  const oy = panel.y + (panel.h - (rows - 1) * spacing) / 2;
  dots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = cols > 1 ? c / (cols - 1) : 0;
      const v = rows > 1 ? r / (rows - 1) : 0;
      dots.push({
        x: ox + c * spacing,
        y: oy + r * spacing,
        u,
        v,
        dist: Math.sqrt(u * u + v * v) / Math.SQRT2,
        diag: (u + v) / 2,
        jit: hashDot(c, r),
        h: hashDot(c + 101, r + 57),
      });
    }
  }
  boardEl.textContent = `${cols} × ${rows} dots`;
  buildMasks();
}

// Rasterise each word into the dot grid.
function buildMasks() {
  const mc = document.createElement('canvas');
  mc.width = Math.max(2, Math.round(panel.w));
  mc.height = Math.max(2, Math.round(panel.h));
  const mx = mc.getContext('2d', { willReadFrequently: true });
  masks = WORDS.map((word) => {
    mx.setTransform(1, 0, 0, 1, 0, 0);
    mx.clearRect(0, 0, mc.width, mc.height);
    mx.font = '900 100px "Mona Sans Var", "Inter Var", sans-serif';
    const w = mx.measureText(word).width || 1;
    const size = Math.min((100 * mc.width * 0.86) / w, mc.height * 0.58);
    mx.font = `900 ${size}px "Mona Sans Var", "Inter Var", sans-serif`;
    mx.textAlign = 'center';
    mx.textBaseline = 'middle';
    mx.fillStyle = '#ffffff';
    mx.fillText(word, mc.width / 2, mc.height / 2);
    const data = mx.getImageData(0, 0, mc.width, mc.height).data;
    return dots.map((dot) => {
      const xi = Math.max(0, Math.min(mc.width - 1, Math.round(dot.x - panel.x)));
      const yi = Math.max(0, Math.min(mc.height - 1, Math.round(dot.y - panel.y)));
      return data[(yi * mc.width + xi) * 4 + 3] > 110 ? 1 : 0;
    });
  });
}

// A flip settles with a tiny physical overshoot.
function easeFlip(f) {
  const c1 = 1.3;
  const c3 = c1 + 1;
  const x = Math.min(1, Math.max(0, f));
  return 1 + c3 * ((x - 1) ** 3) + c1 * ((x - 1) ** 2);
}

// Dot value at local time lt within the current segment; 0 = dark face, 1 = bright face.
function dotValue(dot, mask, lt, di) {
  const on = mask[di];
  let value = 0;
  const apply = (at, target) => {
    if (lt >= at) value += (target - value) * easeFlip((lt - at) / FLIP);
  };
  if (on) apply(0.15 + dot.dist * ASM + dot.jit * 0.12, 1);
  for (let k = 0; k < WAVES; k++) {
    const tw = ASM + 0.5 + k * WAVE_GAP + dot.diag * 1.0;
    apply(tw, on ? 0 : 1);
    apply(tw + FLIP * 0.9, on ? 1 : 0);
  }
  apply(SEG - DISSOLVE + (1 - dot.diag) * 0.4, 0);
  return value;
}

const STOPS = 33;
const colorLUT = [];
const heightLUT = [];
for (let i = 0; i <= STOPS; i++) {
  const sm = i / STOPS;
  const e = sm * sm * (3 - 2 * sm);
  const r = Math.round(DARK[0] + (BRIGHT[0] - DARK[0]) * e);
  const g = Math.round(DARK[1] + (BRIGHT[1] - DARK[1]) * e);
  const b = Math.round(DARK[2] + (BRIGHT[2] - DARK[2]) * e);
  colorLUT.push(`rgb(${r},${g},${b})`);
}
for (let i = 0; i <= 48; i++) {
  heightLUT.push(Math.max(0.09, Math.abs(Math.cos((Math.PI * i) / 48))));
}
function render(now) {
  const t = (now / 1000 + WARMUP) % LOOP;
  const wi = Math.floor(t / SEG) % WORDS.length;
  const lt = t - wi * SEG;

  ctx.clearRect(0, 0, width, height);

  // The board plate and its fittings.
  ctx.beginPath();
  ctx.roundRect(panel.x - 22, panel.y - 22, panel.w + 44, panel.h + 44, 14);
  ctx.fillStyle = '#0e1013';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  const screws = [
    [panel.x - 10, panel.y - 10],
    [panel.x + panel.w + 10, panel.y - 10],
    [panel.x - 10, panel.y + panel.h + 10],
    [panel.x + panel.w + 10, panel.y + panel.h + 10],
  ];
  for (const [sx, sy] of screws) {
    ctx.beginPath();
    ctx.arc(sx, sy, 2.6, 0, TAU);
    ctx.stroke();
  }

  for (let di = 0; di < dots.length; di++) {
    const dot = dots[di];
    const value = dotValue(dot, masks[wi], lt, di);
    const ci = Math.max(0, Math.min(STOPS, Math.round(value * STOPS)));
    const hi = Math.max(0, Math.min(48, Math.round(Math.abs(value) * 48)));
    ctx.fillStyle = colorLUT[ci];
    ctx.beginPath();
    ctx.ellipse(dot.x, dot.y, rad, rad * heightLUT[hi], 0, 0, TAU);
    ctx.fill();
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(function first(now) {
  frame(now);
});
document.fonts.ready.then(layout);
new ResizeObserver(layout).observe(hero);
