/**
 * Falling-sand cellular automata: stratified mineral grains pour from swaying emitters
 * into a framed glass vessel, piling, avalanching, and settling into natural dune strata.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 192; // cellular simulation columns
const GRID_H = 128; // cellular simulation rows
const TICKS_PER_SEC = 64; // cellular physics steps per wall-clock second
const WARMUP_TICKS = 640; // pre-simulated steps so rich layered dunes exist on first paint
const POUR_RADIUS = 3; // emitter stream half-width in cells
const STRATA = [
  { name: 'Terracotta', rgb: [194, 88, 56] },
  { name: 'Ochre', rgb: [218, 162, 68] },
  { name: 'Lapis', rgb: [48, 86, 134] },
  { name: 'Sage', rgb: [98, 132, 106] },
  { name: 'Umber', rgb: [78, 63, 52] },
  { name: 'Sandstone', rgb: [216, 192, 148] },
];
const STRATUM_TICKS = 95; // ticks per mineral colour band
const VESSEL_BG = [250, 247, 241];
const PAGE_BG = '#f3eee5';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const grainsEl = document.querySelector('[data-grains]');
const stratumEl = document.querySelector('[data-stratum]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let vessel = { x: 520, y: 72, w: 680, h: 576 };

// Cellular grid stores packed 0xRRGGBB (0 = empty).
const grid = new Uint32Array(GRID_W * GRID_H);
const offscreen = document.createElement('canvas');
offscreen.width = GRID_W;
offscreen.height = GRID_H;
const offCtx = offscreen.getContext('2d');
const imgData = offCtx.createImageData(GRID_W, GRID_H);
const pixels = imgData.data;

let seed = 9187;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let totalTicks = 0;
let grainCount = 0;

function packColor(rgb) {
  const jitter = Math.round((rand() - 0.5) * 26);
  const r = Math.max(0, Math.min(255, rgb[0] + jitter));
  const g = Math.max(0, Math.min(255, rgb[1] + jitter));
  const b = Math.max(0, Math.min(255, rgb[2] + jitter));
  return (r << 16) | (g << 8) | b;
}

function resetGrid() {
  grid.fill(0);
  totalTicks = 0;
  grainCount = 0;
}

function pourAt(cx, stratumIdx) {
  const rgb = STRATA[stratumIdx % STRATA.length].rgb;
  for (let dx = -POUR_RADIUS; dx <= POUR_RADIUS; dx++) {
    for (let dy = 0; dy <= 1; dy++) {
      if (rand() > 0.62) continue;
      const x = Math.max(2, Math.min(GRID_W - 3, cx + dx));
      const y = 2 + dy;
      const idx = y * GRID_W + x;
      if (grid[idx] === 0) {
        grid[idx] = packColor(rgb);
        grainCount++;
      }
    }
  }
}

function stepPhysics() {
  totalTicks++;

  // Reset gently if vessel fills past 72% so the waterfall never jams.
  if (grainCount > GRID_W * GRID_H * 0.72) {
    resetGrid();
  }

  const bandA = Math.floor(totalTicks / STRATUM_TICKS) % STRATA.length;
  const bandB = (bandA + 2) % STRATA.length;

  // Two counter-swaying mineral emitters create interweaving stratified peaks.
  const emitA = Math.round(GRID_W * (0.32 + 0.16 * Math.sin(totalTicks * 0.024)));
  const emitB = Math.round(GRID_W * (0.68 + 0.16 * Math.cos(totalTicks * 0.019 + 0.8)));
  pourAt(emitA, bandA);
  pourAt(emitB, bandB);

  // Bottom-up cellular update with alternating horizontal scan direction to eliminate bias.
  const leftToRight = (totalTicks & 1) === 0;
  for (let y = GRID_H - 2; y >= 0; y--) {
    const row = y * GRID_W;
    const below = (y + 1) * GRID_W;
    for (let i = 0; i < GRID_W; i++) {
      const x = leftToRight ? i : GRID_W - 1 - i;
      const idx = row + x;
      const cell = grid[idx];
      if (cell === 0) continue;

      if (grid[below + x] === 0) {
        grid[below + x] = cell;
        grid[idx] = 0;
      } else {
        const dir = rand() < 0.5 ? -1 : 1;
        const x1 = x + dir;
        const x2 = x - dir;
        if (x1 >= 0 && x1 < GRID_W && grid[below + x1] === 0) {
          grid[below + x1] = cell;
          grid[idx] = 0;
        } else if (x2 >= 0 && x2 < GRID_W && grid[below + x2] === 0) {
          grid[below + x2] = cell;
          grid[idx] = 0;
        }
      }
    }
  }
}

function flushPixels() {
  const [bgR, bgG, bgB] = VESSEL_BG;
  for (let i = 0; i < grid.length; i++) {
    const cell = grid[i];
    const p = i * 4;
    if (cell === 0) {
      pixels[p] = bgR;
      pixels[p + 1] = bgG;
      pixels[p + 2] = bgB;
      pixels[p + 3] = 255;
    } else {
      pixels[p] = (cell >> 16) & 255;
      pixels[p + 1] = (cell >> 8) & 255;
      pixels[p + 2] = cell & 255;
      pixels[p + 3] = 255;
    }
  }
  offCtx.putImageData(imgData, 0, 0);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 920;
  const padY = Math.round(height * 0.09);
  const padR = Math.round(width * 0.055);
  const vX = wide ? Math.round(width * 0.44) : padR;
  const vW = width - vX - padR;
  const vH = height - padY * 2;
  const aspect = GRID_W / GRID_H;
  let drawW = vW;
  let drawH = Math.round(drawW / aspect);
  if (drawH > vH) {
    drawH = vH;
    drawW = Math.round(drawH * aspect);
  }
  vessel = {
    x: vX + Math.round((vW - drawW) / 2),
    y: Math.round((height - drawH) / 2),
    w: drawW,
    h: drawH,
  };
}

let simTime = 0;

function render(now) {
  const targetTicks = WARMUP_TICKS + Math.floor(now * TICKS_PER_SEC);
  const steps = Math.min(18, Math.max(0, targetTicks - totalTicks));
  for (let i = 0; i < steps; i++) {
    stepPhysics();
  }
  flushPixels();

  ctx.fillStyle = PAGE_BG;
  ctx.fillRect(0, 0, width, height);

  // Subtle drop shadow and architectural frame around the sand vessel.
  ctx.save();
  ctx.fillStyle = 'rgba(28, 25, 21, 0.055)';
  ctx.fillRect(vessel.x + 10, vessel.y + 12, vessel.w, vessel.h);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(offscreen, vessel.x, vessel.y, vessel.w, vessel.h);

  // Minimal emitter nozzle markers along the top edge.
  const emitA = 0.32 + 0.16 * Math.sin(totalTicks * 0.024);
  const emitB = 0.68 + 0.16 * Math.cos(totalTicks * 0.019 + 0.8);
  ctx.fillStyle = '#1c1915';
  ctx.fillRect(vessel.x + emitA * vessel.w - 6, vessel.y - 5, 12, 5);
  ctx.fillRect(vessel.x + emitB * vessel.w - 6, vessel.y - 5, 12, 5);

  ctx.strokeStyle = 'rgba(28, 25, 21, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(vessel.x + 0.5, vessel.y + 0.5, vessel.w - 1, vessel.h - 1);
  ctx.restore();

  const band = STRATA[Math.floor(totalTicks / STRATUM_TICKS) % STRATA.length];
  grainsEl.textContent = String(grainCount).padStart(4, '0');
  stratumEl.textContent = band.name;
  simTime = now;
}

// Warm up dunes synchronously so the very first frame shows rich stratified topography.
for (let i = 0; i < WARMUP_TICKS; i++) stepPhysics();

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
