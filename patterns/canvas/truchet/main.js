/**
 * Truchet tiles: a grid of Smith quarter-circle tiles whose random binary orientations join
 * seamlessly across edges to form meandering paths and loops. Diagonal waves flip subsets of
 * tiles smoothly by 90 degrees while luminous dashes travel along the curves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILE_SIZE = 72; // width and height of one square Truchet tile in CSS px
const LINE_WIDTH = 13; // outer ribbon width of each quarter-circle arc
const FLIP_PERIOD = 2.6; // seconds between diagonal re-routing waves
const FLIP_DURATION = 0.72; // seconds a tile takes to rotate 90 degrees
const PULSE_SPEED = 58; // pixels per second that the accent dash travels along the arcs
const SEED = 4219; // deterministic seed for initial tile orientations
const BG = '#0c0e12';
const GRID_COLOR = 'rgba(240, 235, 225, 0.055)';
const RIBBON_OUTER = '#ebe4d6';
const RIBBON_INNER = '#0c0e12';
const PULSE_COLOR = '#e86239';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const hud = document.querySelector('[data-hud]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 0;
let rows = 0;
let tiles = [];

function hash(n) {
  let x = (n ^ SEED) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function buildGrid() {
  cols = Math.ceil(width / TILE_SIZE) + 1;
  rows = Math.ceil(height / TILE_SIZE) + 1;
  tiles = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * 1009 + c * 37;
      const base = hash(idx) > 0.5 ? 1 : 0;
      const delay = (c * 0.065 + r * 0.085) + hash(idx + 7) * 0.35;
      const flips = hash(idx + 19) > 0.34;
      const accented = hash(idx + 53) > 0.42;
      tiles.push({ c, r, base, delay, flips, accented });
    }
  }
  hud.innerHTML = `TILES <span>${String(tiles.length).padStart(3, '0')}</span> · ROUTING`;
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildGrid();
}

function drawTileArcs(half, mode) {
  // Two quarter-circle arcs connecting adjacent edge midpoints.
  ctx.beginPath();
  ctx.arc(-half, -half, half, 0, Math.PI * 0.5);
  ctx.moveTo(half, 0);
  ctx.arc(half, half, half, Math.PI, Math.PI * 1.5);

  if (mode === 'outer') {
    ctx.lineWidth = LINE_WIDTH;
    ctx.strokeStyle = RIBBON_OUTER;
    ctx.stroke();
    // Hollow inner channel to give architectural double-line clarity.
    ctx.lineWidth = LINE_WIDTH * 0.44;
    ctx.strokeStyle = RIBBON_INNER;
    ctx.stroke();
  } else {
    ctx.lineWidth = Math.max(2, LINE_WIDTH * 0.24);
    ctx.strokeStyle = PULSE_COLOR;
    ctx.stroke();
  }
}

function render(now) {
  const t = now + 0.55; // warm start so the first wave is already mid-turn
  const half = TILE_SIZE * 0.5;
  const arcLen = Math.PI * half * 0.5;

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric tile grid.
  ctx.strokeStyle = GRID_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= cols; c++) {
    const x = c * TILE_SIZE + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let r = 0; r <= rows; r++) {
    const y = r * TILE_SIZE + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  ctx.lineCap = 'butt';

  // Pass 1: base double-line Truchet ribbons.
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    let angle = tile.base * (Math.PI * 0.5);
    let active = 0;

    if (tile.flips) {
      const local = t - tile.delay;
      if (local > 0) {
        const cycle = Math.floor(local / FLIP_PERIOD);
        const rem = local - cycle * FLIP_PERIOD;
        const progress = Math.min(1, rem / FLIP_DURATION);
        const eased = easeInOutCubic(progress);
        angle += (cycle + eased) * (Math.PI * 0.5);
        active = progress < 1 ? Math.sin(progress * Math.PI) : 0;
      }
    }

    const cx = tile.c * TILE_SIZE + half;
    const cy = tile.r * TILE_SIZE + half;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    if (active > 0.02) {
      ctx.fillStyle = `rgba(232, 98, 57, ${(active * 0.14).toFixed(3)})`;
      ctx.fillRect(-half + 1, -half + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    }

    drawTileArcs(half, 'outer');

    // Travelling copper signal dash along accented or actively turning tiles.
    if (tile.accented || active > 0.05) {
      ctx.setLineDash([arcLen * 0.42, arcLen * 0.58]);
      ctx.lineDashOffset = -(t * PULSE_SPEED + (tile.c + tile.r) * 14);
      ctx.globalAlpha = tile.accented ? 0.85 : active;
      drawTileArcs(half, 'pulse');
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}

new ResizeObserver(() => {
  resize();
  render(performance.now() / 1000);
}).observe(hero);

resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
