/**
 * Pixel mosaic trail: the stage is a coarse grid of crisp 8-bit blocks. Blocks the pointer
 * passes over light up with a white flash and a colour from a fixed arcade palette, then
 * step back down through four quantised brightness levels until they go dark — no easing,
 * only discrete steps, so the trail reads as phosphor on an old tube. When the pointer
 * rests, the odd block still lights up on its own, like a board idling in attract mode.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 26; // px of one block
const DECAY = 2.6; // seconds a lit block takes to go dark, in four steps
const FLASH = 0.12; // seconds a fresh block flashes white
const AMBIENT_EVERY = 0.9; // seconds between idle blocks lighting up
const PALETTE = ['#42f06b', '#3cd5f0', '#f0e13c', '#f0653c', '#c94cf0'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Quantised brightness steps per palette colour, brightest first.
const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const STEPS = PALETTE.map((hex) => {
  const [r, g, b] = hexToRgb(hex);
  return [0.92, 0.62, 0.36, 0.15].map((a) => `rgba(${r}, ${g}, ${b}, ${a})`);
});

let width = 1;
let height = 1;
let cols = 1;
let rows = 1;
let lit = new Float64Array(1);
let hue = new Uint8Array(1);
let background = null;
const pointerCell = { x: -1, y: -1, seen: false };
let ambientAt = 1.2;
let lastFrameMs = performance.now();

function buildBackground() {
  background = document.createElement('canvas');
  background.width = Math.round(width * DPR);
  background.height = Math.round(height * DPR);
  const g = background.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#0a0d12';
  g.fillRect(0, 0, width, height);
  for (let x = 0; x <= cols; x++) {
    g.fillStyle = x % 4 === 0 ? 'rgba(255, 255, 255, 0.085)' : 'rgba(255, 255, 255, 0.05)';
    g.fillRect(x * CELL - 0.5, 0, 1, height);
  }
  for (let y = 0; y <= rows; y++) {
    g.fillStyle = y % 4 === 0 ? 'rgba(255, 255, 255, 0.085)' : 'rgba(255, 255, 255, 0.05)';
    g.fillRect(0, y * CELL - 0.5, width, 1);
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(width / CELL);
  rows = Math.ceil(height / CELL);
  lit = new Float64Array(cols * rows);
  hue = new Uint8Array(cols * rows);
  buildBackground();
}
new ResizeObserver(resize).observe(stage);
resize();

function light(cx, cy, now) {
  if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
  const index = cy * cols + cx;
  lit[index] = now;
  hue[index] = Math.floor(Math.random() * PALETTE.length);
}

let previous = null;
window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / CELL)));
  const cy = Math.max(0, Math.min(rows - 1, Math.floor(y / CELL)));
  pointerCell.x = cx;
  pointerCell.y = cy;
  pointerCell.seen = true;
  const now = performance.now() / 1000;
  if (previous) {
    // Walk the cells between the last and current position so fast sweeps leave no gaps.
    const steps = Math.max(Math.abs(cx - previous.x), Math.abs(cy - previous.y));
    for (let i = 0; i <= steps; i++) {
      const ix = Math.round(previous.x + ((cx - previous.x) * i) / steps);
      const iy = Math.round(previous.y + ((cy - previous.y) * i) / steps);
      light(ix, iy, now);
    }
  } else {
    light(cx, cy, now);
  }
  previous = { x: cx, y: cy };
});

function frame(nowMs) {
  const now = nowMs / 1000;
  if (now >= ambientAt) {
    ambientAt = now + AMBIENT_EVERY;
    light(
      Math.floor(Math.random() * cols),
      Math.floor(Math.random() * rows),
      now
    );
  }

  ctx.clearRect(0, 0, width, height);
  if (background) ctx.drawImage(background, 0, 0, width, height);

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const index = cy * cols + cx;
      const birth = lit[index];
      if (!birth) continue;
      const age = now - birth;
      if (age > DECAY) {
        lit[index] = 0;
        continue;
      }
      const level = 1 - age / DECAY;
      const step = Math.min(3, Math.floor(level * 4));
      const px = cx * CELL + 1;
      const py = cy * CELL + 1;
      const size = CELL - 2;
      ctx.fillStyle = STEPS[hue[index]][step];
      ctx.fillRect(px, py, size, size);
      if (age < FLASH) {
        ctx.globalAlpha = (1 - age / FLASH) * 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px, py, size, size);
        ctx.globalAlpha = 1;
      }
    }
  }

  if (pointerCell.seen) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      pointerCell.x * CELL + 1,
      pointerCell.y * CELL + 1,
      CELL - 2,
      CELL - 2
    );
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
