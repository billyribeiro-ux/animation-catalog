/**
 * Matrix rain. Each column is a stream with its own speed and trail length. The leading glyph
 * is drawn near-white and the glyphs behind it fade along a tail; a few glyphs rewrite
 * themselves as they fall. Every glyph is rasterised once into an atlas, so a frame is only
 * sprite blits: no text layout, nothing allocated per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 18; // px: width of a column and height of a glyph row
const MIN_SPEED = 90; // px/s: speed of the slowest columns
const MAX_SPEED = 430; // px/s: speed of the fastest columns
const TRAIL_MIN = 10; // glyphs kept behind the head, for the shortest streams
const TRAIL_MAX = 34; // glyphs kept behind the head, for the longest streams
const FADE = 1.3; // exponent of the tail falloff: a higher value reads as a shorter tail
const MUTATIONS = 3; // glyphs rewritten per second, per ten columns
const TRAIL_COLOR = '#3ff582';
const HEAD_COLOR = '#eafff1';
const BACKGROUND = '#030a06';
const GLOW_COLOR = 'rgba(22, 96, 54, 0.13)'; // haze that lifts the rain off the black
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const GLYPH_FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const TABLE = 128; // glyph rows remembered per column; the pattern wraps every 128 rows

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// Glyph set: half-width katakana when the system has a font that can draw them, plus digits
// and symbols, which keeps the rain readable on a machine without a CJK font.
const hasKatakana = (() => {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `20px ${GLYPH_FONT}`;
  return probe.measureText('\u30a2').width !== probe.measureText('\u0378').width;
})();
const GLYPHS = [];
if (hasKatakana) for (let code = 0x30a1; code <= 0x30fa; code++) GLYPHS.push(String.fromCharCode(code));
for (const glyph of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ*+=<>/\\|:_-') GLYPHS.push(glyph);

function makeAtlas(color, size, ratio) {
  const cell = Math.ceil(size * ratio);
  const sheet = document.createElement('canvas');
  sheet.width = cell * GLYPHS.length;
  sheet.height = cell;
  const g = sheet.getContext('2d');
  g.font = `600 ${Math.round(size * 1.02 * ratio)}px ${GLYPH_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  GLYPHS.forEach((glyph, index) => g.fillText(glyph, index * cell + cell / 2, cell / 2 + cell * 0.05));
  return sheet;
}

const glow = (() => {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 64;
  const g = sheet.getContext('2d');
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(150, 255, 185, 0.6)');
  gradient.addColorStop(0.4, 'rgba(57, 224, 122, 0.16)');
  gradient.addColorStop(1, 'rgba(57, 224, 122, 0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  return sheet;
})();

let width = 0;
let height = 0;
let columns = 0;
let rows = 0;
let cellPx = 0;
let head; // px: y of the leading glyph, per column
let speed;
let trail;
let glyphs; // glyph index per column and row
let atlasTrail;
let atlasHead;
let haze; // a soft green gradient behind the rain, rebuilt on resize
let mutationBudget = 0;

const resetStream = (column, anywhere) => {
  trail[column] = TRAIL_MIN + Math.floor((TRAIL_MAX - TRAIL_MIN) * Math.random() ** 2);
  speed[column] = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.random() ** 1.6;
  const reach = height + trail[column] * CELL * 2;
  head[column] = anywhere ? Math.random() * reach - trail[column] * CELL : -Math.random() * height * 0.18;
};

function build() {
  const ratio = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.imageSmoothingEnabled = false;

  columns = Math.ceil(width / CELL);
  rows = Math.ceil(height / CELL);
  head = new Float32Array(columns);
  speed = new Float32Array(columns);
  trail = new Uint8Array(columns);
  glyphs = new Uint8Array(columns * TABLE);
  for (let i = 0; i < glyphs.length; i++) glyphs[i] = (Math.random() * GLYPHS.length) | 0;
  for (let column = 0; column < columns; column++) resetStream(column, true);

  haze = ctx.createRadialGradient(width * 0.74, height * 0.5, 0, width * 0.74, height * 0.5, width * 0.62);
  haze.addColorStop(0, GLOW_COLOR);
  haze.addColorStop(1, 'rgba(3, 10, 6, 0)');

  atlasTrail = makeAtlas(TRAIL_COLOR, CELL, ratio);
  atlasHead = makeAtlas(HEAD_COLOR, CELL, ratio);
  cellPx = atlasTrail.width / GLYPHS.length;
};

function step(dt) {
  for (let column = 0; column < columns; column++) {
    head[column] += speed[column] * dt;
    if (head[column] - trail[column] * CELL > height) resetStream(column, false);
  }
  mutationBudget += MUTATIONS * 0.1 * columns * dt;
  while (mutationBudget >= 1) {
    mutationBudget -= 1;
    glyphs[((Math.random() * glyphs.length) | 0)] = (Math.random() * GLYPHS.length) | 0;
  }
}

function draw() {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, width, height);
  const lastRow = rows - 1;
  for (let column = 0; column < columns; column++) {
    const first = Math.floor(head[column] / CELL);
    const length = trail[column];
    const x = column * CELL;
    const base = column * TABLE;

    const headY = first * CELL + CELL * 0.5;
    if (headY > -CELL && headY < height + CELL) {
      ctx.globalAlpha = 0.6;
      ctx.drawImage(glow, x - CELL, headY - CELL * 1.5, CELL * 3, CELL * 3);
    }

    for (let i = length; i >= 0; i--) {
      const row = first - i;
      if (row < 0) break;
      if (row > lastRow) continue;
      const source = glyphs[base + (row & (TABLE - 1))] * cellPx;
      const y = row * CELL;
      if (i === 0) {
        ctx.globalAlpha = 1;
        ctx.drawImage(atlasHead, source, 0, cellPx, cellPx, x, y, CELL, CELL);
      } else {
        ctx.globalAlpha = (1 - i / length) ** FADE;
        ctx.drawImage(atlasTrail, source, 0, cellPx, cellPx, x, y, CELL, CELL);
      }
    }
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05) * MOTION;
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
