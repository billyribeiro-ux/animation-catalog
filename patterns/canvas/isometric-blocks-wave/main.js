/**
 * Isometric Blocks Wave.
 *
 * Projects a regular 2D grid of rectangular columns into classic 2:1 isometric space, renders
 * them in strict back-to-front painter's order, and modulates each column's elevation and
 * facet shading with intersecting travelling sine waves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 13; // columns per side of the isometric matrix
const WAVE_SPEED = 2.6; // angular speed of the travelling waves
const BASE_HEIGHT = 28; // minimum column extrusion height in px
const WAVE_HEIGHT = 76; // peak additional extrusion height in px
const TILE_GAP = 0.88; // footprint fill ratio (1.0 = touching, <1 = visible channels)
const WARMUP = 0.7; // initial time offset so wave crests are cleanly framed on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let tileW = 36;
let tileH = 18;
let originX = 0;
let originY = 0;
let scale = 1;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(c0, c1, t) {
  const r = Math.round(lerp(c0[0], c1[0], t));
  const g = Math.round(lerp(c0[1], c1[1], t));
  const b = Math.round(lerp(c0[2], c1[2], t));
  return `rgb(${r},${g},${b})`;
}

// Low valley limestone -> mid warm sandstone -> high terracotta crest.
const TOP_LOW = [214, 206, 194];
const TOP_MID = [245, 238, 226];
const TOP_HIGH = [226, 98, 56];

const LEFT_LOW = [164, 155, 142];
const LEFT_MID = [196, 184, 168];
const LEFT_HIGH = [178, 66, 36];

const RIGHT_LOW = [120, 113, 103];
const RIGHT_MID = [148, 138, 125];
const RIGHT_HIGH = [132, 44, 22];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const minDim = Math.min(width, height);
  scale = Math.max(0.68, Math.min(1.3, minDim / 720));
  tileW = Math.round(42 * scale);
  tileH = Math.round(tileW * 0.5);
  originX = width >= 920 ? width * 0.65 : width * 0.5;
  originY = height * 0.55 - (GRID_SIZE - 1) * tileH * 0.5;
}

function drawBlock(cx, cy, halfW, halfH, h, norm) {
  // Two-stop elevation color ramp: limestone -> warm cream -> terracotta crest.
  let topCol, leftCol, rightCol;
  if (norm < 0.58) {
    const t = norm / 0.58;
    topCol = mixRgb(TOP_LOW, TOP_MID, t);
    leftCol = mixRgb(LEFT_LOW, LEFT_MID, t);
    rightCol = mixRgb(RIGHT_LOW, RIGHT_MID, t);
  } else {
    const t = (norm - 0.58) / 0.42;
    topCol = mixRgb(TOP_MID, TOP_HIGH, t);
    leftCol = mixRgb(LEFT_MID, LEFT_HIGH, t);
    rightCol = mixRgb(RIGHT_MID, RIGHT_HIGH, t);
  }

  const topY = cy - h;

  // Left vertical face.
  ctx.fillStyle = leftCol;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, topY);
  ctx.lineTo(cx, topY + halfH);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
  ctx.fill();

  // Right vertical face (deepest shadow side).
  ctx.fillStyle = rightCol;
  ctx.beginPath();
  ctx.moveTo(cx + halfW, topY);
  ctx.lineTo(cx, topY + halfH);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.closePath();
  ctx.fill();

  // Top sunlit diamond face.
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.moveTo(cx, topY - halfH);
  ctx.lineTo(cx + halfW, topY);
  ctx.lineTo(cx, topY + halfH);
  ctx.lineTo(cx - halfW, topY);
  ctx.closePath();
  ctx.fill();

  // Subtle architectural edge crispness on top diamond.
  ctx.strokeStyle = 'rgba(28, 26, 23, 0.12)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function render(now) {
  const t = now + WARMUP;
  ctx.clearRect(0, 0, width, height);

  // Grounded isometric contact shadow directly beneath the matrix footprint.
  const spanW = GRID_SIZE * tileW;
  const spanH = GRID_SIZE * tileH;
  const baseCenterY = originY + (GRID_SIZE - 1) * tileH * 0.5 + 18 * scale;
  ctx.fillStyle = 'rgba(28, 26, 23, 0.11)';
  ctx.beginPath();
  ctx.moveTo(originX, baseCenterY - spanH * 0.53);
  ctx.lineTo(originX + spanW * 0.53, baseCenterY);
  ctx.lineTo(originX, baseCenterY + spanH * 0.53);
  ctx.lineTo(originX - spanW * 0.53, baseCenterY);
  ctx.closePath();
  ctx.fill();

  const halfW = tileW * 0.5 * TILE_GAP;
  const halfH = tileH * 0.5 * TILE_GAP;
  const centerIdx = (GRID_SIZE - 1) * 0.5;

  // Iterate row + col in ascending order for exact back-to-front painter's sorting.
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const dx = col - centerIdx;
      const dy = row - centerIdx;
      const dist = Math.hypot(dx, dy);

      // Intersecting radial ripple + diagonal swell for lively architectural waves.
      const w1 = Math.sin(dist * 0.68 - t * WAVE_SPEED);
      const w2 = Math.cos((dx - dy) * 0.44 + t * (WAVE_SPEED * 0.72));
      const combined = (w1 * 0.64 + w2 * 0.36 + 1) * 0.5; // normalized [0, 1]
      const eased = combined * combined * (3 - 2 * combined);

      const h = (BASE_HEIGHT + eased * WAVE_HEIGHT) * scale;
      const isoX = originX + (col - row) * tileW * 0.5;
      const isoY = originY + (col + row) * tileH * 0.5;

      drawBlock(isoX, isoY, halfW, halfH, h, eased);
    }
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
