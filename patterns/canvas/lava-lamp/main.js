/**
 * Lava lamp. The wax is a metaball field summed on a coarse grid from a handful of sources: a
 * pool along the bottom, a thinner one along the top and a few free blobs in between. Blobs
 * pick up heat near the bottom and rise, give it up near the top and sink, so they keep
 * cycling and melt into each other, and into the pools, wherever they meet. The field is
 * written to a small ImageData through a colour table and scaled up with smoothing, which
 * gives the soft molten edge without any filter. The pointer is an extra blob that nearby wax
 * is drawn towards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 320; // field cells across; the row count follows the aspect ratio
const ISO = 1; // field value at the edge of the wax
const HOT = 2.7; // field value that maps to the hottest colour
const EDGE_FADE = 0.1; // share of the range over which the wax turns from clear to solid
const BLOBS = 8; // free blobs between the pools
const RISE = 34; // px/s: speed of a fully hot blob rising, or a cold one sinking
const HEAT_RATE = 1.5; // heat per second picked up near the bottom
const COOL_RATE = 0.9; // heat per second given up near the top
const WARM_AT = 0.84; // share of the height below which blobs warm up
const COOL_AT = 0.2; // share of the height above which blobs cool down
const POINTER_RADIUS = 70; // px: radius of the pointer's blob
const POINTER_STRENGTH = 0.85; // field strength of the pointer's blob, relative to ISO
const POINTER_PULL = 230; // px/s²: how hard nearby blobs are drawn to the pointer
const PULL_RADIUS = 300; // px: how far the pointer's pull reaches
const PULL_LIMIT = 64; // px/s: top speed of a pulled blob
const SOFT = 0.035; // softens the very centre of each source
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const field = document.createElement('canvas');
const fieldCtx = field.getContext('2d');

// Colour table from the cool edge to the hot core: deep raspberry, hot pink, orange, pale gold.
const STOPS = [
  [138, 18, 96],
  [255, 47, 142],
  [255, 138, 61],
  [255, 233, 168],
];
const table = new Uint32Array(256);
for (let index = 0; index < 256; index++) {
  const u = index / 255;
  const scaled = Math.min(2.999, u * STOPS.length);
  const stop = scaled | 0;
  const t = scaled - stop;
  const mix = (channel) => Math.round(STOPS[stop][channel] + (STOPS[stop + 1][channel] - STOPS[stop][channel]) * t);
  const alpha = Math.round(255 * Math.min(1, u / EDGE_FADE));
  // Pixels are ABGR on little-endian machines, which is every platform this runs on.
  table[index] = ((alpha << 24) | (mix(2) << 16) | (mix(1) << 8) | mix(0)) >>> 0;
}

const POOL = 3; // overlapping sources that make up each pool
const MAX_SOURCES = POOL * 2 + BLOBS + 1;
const srcX = new Float32Array(MAX_SOURCES);
const srcY = new Float32Array(MAX_SOURCES);
const srcInvR2 = new Float32Array(MAX_SOURCES);
const srcW = new Float32Array(MAX_SOURCES);

const bx = new Float32Array(BLOBS);
const by = new Float32Array(BLOBS);
const br = new Float32Array(BLOBS);
const heat = new Float32Array(BLOBS);
const phase = new Float32Array(BLOBS);
const pullX = new Float32Array(BLOBS);
const pullY = new Float32Array(BLOBS);

const pointer = { x: 0, y: 0, active: false, scale: 0 };

let width = 0;
let height = 0;
let dpr = 1;
let cols = 0;
let rows = 0;
let cell = 1;
let image; // the field's ImageData, reused every frame
let view; // a Uint32 view onto the same buffer

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  cols = GRID;
  cell = width / cols;
  rows = Math.max(1, Math.round(height / cell));
  field.width = cols;
  field.height = rows;
  image = fieldCtx.createImageData(cols, rows);
  view = new Uint32Array(image.data.buffer);

  for (let index = 0; index < BLOBS; index++) {
    br[index] = height * (0.055 + Math.random() * 0.045);
    bx[index] = br[index] + Math.random() * (width - br[index] * 2);
    by[index] = height * (0.25 + Math.random() * 0.55);
    heat[index] = Math.random() < 0.5 ? 0.95 : 0.05;
    phase[index] = Math.random() * Math.PI * 2;
    pullX[index] = 0;
    pullY[index] = 0;
  }
  pointer.active = false;
  pointer.scale = 0;
  for (let tick = 0; tick < 240; tick++) move(1 / 60, tick / 60); // let the wax find its rhythm
}

function move(dt, time) {
  pointer.scale += ((pointer.active ? 1 : 0) - pointer.scale) * Math.min(1, dt * 12);
  const decay = Math.max(0, 1 - dt * 1.4);

  for (let index = 0; index < BLOBS; index++) {
    if (by[index] > WARM_AT * height) heat[index] = Math.min(1, heat[index] + HEAT_RATE * dt);
    else if (by[index] < COOL_AT * height) heat[index] = Math.max(0, heat[index] - COOL_RATE * dt);

    if (pointer.scale > 0.01) {
      const dx = pointer.x - bx[index];
      const dy = pointer.y - by[index];
      const distance = Math.hypot(dx, dy);
      if (distance > 1 && distance < PULL_RADIUS) {
        const force = (POINTER_PULL * (1 - distance / PULL_RADIUS) * pointer.scale * dt) / distance;
        pullX[index] += dx * force;
        pullY[index] += dy * force;
      }
    }
    pullX[index] *= decay;
    pullY[index] *= decay;
    const pulled = Math.hypot(pullX[index], pullY[index]);
    if (pulled > PULL_LIMIT) {
      pullX[index] *= PULL_LIMIT / pulled;
      pullY[index] *= PULL_LIMIT / pulled;
    }

    // Wax wanders sideways, leans towards the middle, and floats or sinks with its heat.
    const drift = Math.cos(time * 0.35 + phase[index]) * 9 + (width * 0.5 - bx[index]) * 0.04;
    const buoyancy = -(heat[index] - 0.5) * 2 * RISE;
    bx[index] += (drift + pullX[index]) * dt;
    by[index] += (buoyancy + pullY[index]) * dt;
    bx[index] = Math.max(br[index], Math.min(width - br[index], bx[index]));
    by[index] = Math.max(-height * 0.3, Math.min(height * 1.3, by[index]));
  }
}

function render() {
  let count = 0;
  const poolR = height * 0.3;
  for (let index = 0; index < POOL; index++) {
    srcX[count] = width * (0.18 + (0.64 * index) / (POOL - 1));
    srcY[count] = height + poolR * 0.62;
    srcInvR2[count] = 1 / (poolR * poolR);
    srcW[count] = ISO;
    count++;
  }
  const capR = height * 0.18;
  for (let index = 0; index < POOL; index++) {
    srcX[count] = width * (0.2 + (0.6 * index) / (POOL - 1));
    srcY[count] = -capR * 0.75;
    srcInvR2[count] = 1 / (capR * capR);
    srcW[count] = ISO;
    count++;
  }
  for (let index = 0; index < BLOBS; index++) {
    srcX[count] = bx[index];
    srcY[count] = by[index];
    srcInvR2[count] = 1 / (br[index] * br[index]);
    srcW[count] = ISO;
    count++;
  }
  if (pointer.scale > 0.01) {
    srcX[count] = pointer.x;
    srcY[count] = pointer.y;
    srcInvR2[count] = 1 / (POINTER_RADIUS * POINTER_RADIUS);
    srcW[count] = ISO * POINTER_STRENGTH * pointer.scale;
    count++;
  }

  const scale = 255 / (HOT - ISO);
  let at = 0;
  for (let row = 0; row < rows; row++) {
    const cy = (row + 0.5) * cell;
    for (let col = 0; col < cols; col++, at++) {
      const cx = (col + 0.5) * cell;
      let value = 0;
      for (let source = 0; source < count; source++) {
        const dx = cx - srcX[source];
        const dy = cy - srcY[source];
        value += srcW[source] / ((dx * dx + dy * dy) * srcInvR2[source] + SOFT);
      }
      view[at] = value < ISO ? 0 : table[Math.min(255, ((value - ISO) * scale) | 0)];
    }
  }
  fieldCtx.putImageData(image, 0, 0);

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(field, 0, 0, width, height);
}

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;
  move(dt, elapsed);
  render();
  requestAnimationFrame(frame);
}

window.addEventListener(
  'pointermove',
  (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  },
  { passive: true },
);
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) pointer.active = false;
});
window.addEventListener('blur', () => {
  pointer.active = false;
});

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
