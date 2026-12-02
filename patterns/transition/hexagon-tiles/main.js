/**
 * Hexagon tiles transition.
 *
 * A 2D canvas honeycomb overlay tessellates the viewport with pointy-top regular hexagons.
 * Clicking the trigger sweeps a diagonal wave of beveled hex tiles shut to cover the screen,
 * swaps the active view behind the sealed mosaic, and peels the honeycomb away to reveal the
 * incoming page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HEX_RADIUS = 62; // outer circumradius in CSS pixels for each hexagon tile
const TOTAL_DURATION = 1.18; // total seconds for cover + swap + uncover
const WAVE_SPREAD = 0.26; // normalized timeline span across which the diagonal wave starts
const TILE_DURATION = 0.22; // normalized timeline duration for a single tile to close or open
const TILE_SPIN = 0.34; // radians each hexagon rotates as it scales in or out
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const canvas = document.querySelector('[data-hex-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Precompute unit pointy-top hexagon vertices so the render loop allocates nothing.
const UNIT_X = new Float32Array(6);
const UNIT_Y = new Float32Array(6);
for (let vertex = 0; vertex < 6; vertex++) {
  const angle = (Math.PI / 3) * vertex - Math.PI / 6;
  UNIT_X[vertex] = Math.cos(angle);
  UNIT_Y[vertex] = Math.sin(angle);
}

const SHADES = ['#181e24', '#1d252c', '#151b20', '#202930', '#1a2228'];

let width = 1;
let height = 1;
let tiles = [];
let activeIndex = 0;
let busy = false;
let swapped = false;

const state = { progress: 0 };

function hash(col, row) {
  const n = Math.sin(col * 127.1 + row * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function buildGrid() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const dx = Math.sqrt(3) * HEX_RADIUS;
  const dy = 1.5 * HEX_RADIUS;
  const cols = Math.ceil(width / dx) + 2;
  const rows = Math.ceil(height / dy) + 2;

  tiles = [];
  for (let row = -1; row <= rows; row++) {
    const offsetX = (row & 1) === 0 ? 0 : dx * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * dx + offsetX;
      const y = row * dy;
      const jitter = (hash(col, row) - 0.5) * 0.08;
      const diag = Math.max(0, Math.min(1, (x / width) * 0.65 + (y / height) * 0.35 + jitter));
      const shade = SHADES[Math.floor(hash(col + 7, row + 13) * SHADES.length)];
      tiles.push({ x, y, wave: diag, shade });
    }
  }
}

function easeOutCubic(t) {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeInCubic(t) {
  return t * t * t;
}

function drawHex(x, y, radius, angle, shade, rimAlpha) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  ctx.beginPath();
  for (let vertex = 0; vertex < 6; vertex++) {
    const rx = (UNIT_X[vertex] * cos - UNIT_Y[vertex] * sin) * radius;
    const ry = (UNIT_X[vertex] * sin + UNIT_Y[vertex] * cos) * radius;
    if (vertex === 0) ctx.moveTo(x + rx, y + ry);
    else ctx.lineTo(x + rx, y + ry);
  }
  ctx.closePath();

  ctx.fillStyle = shade;
  ctx.fill();

  ctx.lineWidth = 1.25;
  ctx.strokeStyle = `rgba(79, 209, 165, ${rimAlpha.toFixed(3)})`;
  ctx.stroke();

  // Subtle inner facet ring for tactile tile separation.
  if (radius > 16) {
    const inner = radius * 0.72;
    ctx.beginPath();
    for (let vertex = 0; vertex < 6; vertex++) {
      const rx = (UNIT_X[vertex] * cos - UNIT_Y[vertex] * sin) * inner;
      const ry = (UNIT_X[vertex] * sin + UNIT_Y[vertex] * cos) * inner;
      if (vertex === 0) ctx.moveTo(x + rx, y + ry);
      else ctx.lineTo(x + rx, y + ry);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(239, 243, 245, 0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function renderTiles(nextIndex) {
  const p = state.progress;

  // Swap views once every tile has reached full cover.
  if (!swapped && p >= WAVE_SPREAD + TILE_DURATION + 0.01) {
    swapped = true;
    views[activeIndex].classList.remove('is-active');
    views[nextIndex].classList.add('is-active');
    activeIndex = nextIndex;
    triggerLabel.textContent = activeIndex === 0 ? 'Shift Hex Grid' : 'Restore Hex Grid';
  }

  ctx.clearRect(0, 0, width, height);

  const openBase = WAVE_SPREAD + TILE_DURATION + 0.03;
  for (let index = 0; index < tiles.length; index++) {
    const tile = tiles[index];
    const closeStart = tile.wave * WAVE_SPREAD;
    const closeEnd = closeStart + TILE_DURATION;
    const openStart = openBase + tile.wave * WAVE_SPREAD;
    const openEnd = openStart + TILE_DURATION;

    let scale = 0;
    let angle = 0;
    let rim = 0.45;

    if (p < closeStart || p > openEnd) {
      continue;
    } else if (p < closeEnd) {
      const t = easeOutCubic((p - closeStart) / TILE_DURATION);
      scale = t * 1.04;
      angle = (1 - t) * -TILE_SPIN;
      rim = 0.25 + 0.55 * (1 - Math.abs(t - 0.5) * 2);
    } else if (p <= openStart) {
      scale = 1.04;
      angle = 0;
      rim = 0.38;
    } else {
      const t = easeInCubic((p - openStart) / TILE_DURATION);
      scale = (1 - t) * 1.04;
      angle = t * TILE_SPIN;
      rim = 0.25 + 0.6 * (1 - Math.abs(t - 0.5) * 2);
    }

    if (scale > 0.02) {
      drawHex(tile.x, tile.y, HEX_RADIUS * scale, angle, tile.shade, rim);
    }
  }
}

function runHexagons() {
  if (busy) return;
  busy = true;
  swapped = false;

  const nextIndex = (activeIndex + 1) % views.length;
  state.progress = 0;
  canvas.style.visibility = 'visible';

  gsap.to(state, {
    progress: 1,
    duration: TOTAL_DURATION,
    ease: 'none',
    onUpdate() {
      renderTiles(nextIndex);
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      canvas.style.visibility = 'hidden';
      busy = false;
    },
  });
}

trigger.addEventListener('click', runHexagons);
window.addEventListener('resize', buildGrid);
buildGrid();
