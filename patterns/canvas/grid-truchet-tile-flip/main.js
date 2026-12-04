/**
 * Truchet tile flip. Each tile of the grid holds one of two arc orientations as a
 * 90-degree multiple of a single quarter-arc sprite. Wavefronts radiate from
 * alternating origins; when a front crosses a tile it eases through a quarter
 * turn, drawn in coral while it is hot, then back to ink.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 78; // tile size, px
const WAVE_PERIOD = 1.6; // seconds between wavefronts
const WAVE_SPEED = 1050; // px per second the front travels
const FLIP_DURATION = 0.65; // seconds for one quarter turn
const CORAL_HOLD = 1.05; // seconds a flipped tile stays coral
const STROKE = 0.17; // arc stroke as a fraction of the cell
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const waveEl = document.querySelector('[data-wave]');
const flipsEl = document.querySelector('[data-flips]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let width = 1;
let height = 1;
let inkSprite = null;
let coralSprite = null;
let staticLayer = null;
let tiles = [];
let origins = [];
let flipCount = 0;

function makeSprite(color) {
  const sprite = document.createElement('canvas');
  sprite.width = Math.ceil(CELL * DPR);
  sprite.height = Math.ceil(CELL * DPR);
  const c = sprite.getContext('2d');
  c.scale(DPR, DPR);
  c.strokeStyle = color;
  c.lineWidth = CELL * STROKE;
  const r = CELL / 2 - (CELL * STROKE) / 2 + 1;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI / 2);
  c.stroke();
  c.beginPath();
  c.arc(CELL, CELL, r, Math.PI, Math.PI * 1.5);
  c.stroke();
  return sprite;
}

function buildStatic() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.round(width * DPR);
  staticLayer.height = Math.round(height * DPR);
  const c = staticLayer.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = 'rgba(38, 32, 20, 0.14)';
  for (let j = 0; j <= Math.ceil(height / CELL); j++) {
    for (let i = 0; i <= Math.ceil(width / CELL); i++) {
      c.beginPath();
      c.arc(i * CELL, j * CELL, 1.6, 0, TAU);
      c.fill();
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  inkSprite = makeSprite('#262014');
  coralSprite = makeSprite('#cf4a2b');
  buildStatic();
  origins = [
    { x: width * 0.3, y: height * 0.52 },
    { x: width * 0.7, y: height * 0.4 },
  ];
  tiles = [];
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      tiles.push({
        x: (i + 0.5) * CELL,
        y: (j + 0.5) * CELL,
        from: 0,
        start: -99,
        lastWave: -1,
      });
    }
  }
}

const easeInOut = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);

function render(now) {
  const t = now / 1000;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(staticLayer, 0, 0, width, height);

  const emitted = Math.floor(t / WAVE_PERIOD);
  for (const tile of tiles) {
    // the newest wave whose front has crossed this tile starts its turn
    for (let k = Math.max(0, emitted - 1); k <= emitted; k++) {
      if (k <= tile.lastWave) continue;
      const origin = origins[k % origins.length];
      const t0 = k * WAVE_PERIOD;
      const dist = Math.hypot(tile.x - origin.x, tile.y - origin.y);
      if (t - t0 >= dist / WAVE_SPEED) {
        tile.lastWave = k;
        tile.from = (tile.from + (t - tile.start >= FLIP_DURATION ? 1 : 0)) % 4;
        tile.start = t;
        flipCount++;
      }
    }
    const progress = Math.min(1, (t - tile.start) / FLIP_DURATION);
    const angle = ((tile.from + easeInOut(progress)) * Math.PI) / 2;
    const hot = t - tile.start < CORAL_HOLD && tile.lastWave >= 0;
    const sprite = hot ? coralSprite : inkSprite;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    ctx.setTransform(cosA * DPR, sinA * DPR, -sinA * DPR, cosA * DPR, tile.x * DPR, tile.y * DPR);
    ctx.drawImage(sprite, -CELL / 2, -CELL / 2, CELL, CELL);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // faint front markers so the wave reads even where tiles have settled
  for (let k = Math.max(0, emitted - 1); k <= emitted; k++) {
    const origin = origins[k % origins.length];
    const r = (t - k * WAVE_PERIOD) * WAVE_SPEED;
    if (r <= 0) continue;
    ctx.strokeStyle = `rgba(207, 74, 43, ${Math.max(0, 0.22 - r / 2600)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, r, 0, TAU);
    ctx.stroke();
  }

  waveEl.textContent = String(emitted % 100).padStart(2, '0');
  flipsEl.textContent = String(flipCount % 10000).padStart(4, '0');
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
