/**
 * Multiple Langton's Ant automata carving crisp geometric highways across a dark grid.
 *
 * Each ant follows the classic RL turning rule on a shared integer lattice (GRID_W x GRID_H).
 * Pre-warmed at staggered ages so chaotic nests and crisp 104-step diagonal highways coexist from
 * frame 0, rendered through a crisp pixel offscreen buffer with cached additive head halos.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 160; // horizontal lattice cells
const GRID_H = 90; // vertical lattice cells (16:9 ratio)
const STEPS_PER_SEC = 540; // simulation steps per ant per wall-clock second
const TAIL_LEN = 26; // recent step trail highlighted behind each glowing ant head
const RESET_AFTER = 120000; // total steps before gently reseeding a clean board
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsEl = document.querySelector('[data-steps]');
const cellsEl = document.querySelector('[data-cells]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Six distinct high-contrast ant trail colors (index 0 is dark empty cell).
const COLORS_RGB = [
  [9, 12, 18],       // 0: empty lattice
  [78, 240, 181],    // 1: electric mint
  [255, 190, 79],    // 2: solar amber
  [82, 200, 255],    // 3: glacier cyan
  [255, 107, 107],   // 4: vermilion coral
  [180, 138, 255],   // 5: ultraviolet
  [208, 255, 96],    // 6: chartreuse
];
const COLORS_HEX = ['#090c12', '#4ef0b5', '#ffbe4f', '#52c8ff', '#ff6b6b', '#b48aff', '#d0ff60'];

// Pre-rendered glow sprites per ant color.
const headSprites = COLORS_RGB.slice(1).map(([r, g, b]) => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const gc = c.getContext('2d');
  const grad = gc.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.25, `rgba(${r}, ${g}, ${b}, 0.88)`);
  grad.addColorStop(0.6, `rgba(${r}, ${g}, ${b}, 0.26)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  gc.fillStyle = grad;
  gc.fillRect(0, 0, 64, 64);
  return c;
});

const offscreen = document.createElement('canvas');
offscreen.width = GRID_W;
offscreen.height = GRID_H;
const offCtx = offscreen.getContext('2d');
const imgData = offCtx.createImageData(GRID_W, GRID_H);
const pixels = imgData.data;

const grid = new Uint8Array(GRID_W * GRID_H);
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

let ants = [];
let totalSteps = 0;
let activeCells = 0;

function writePixel(idx, colorId) {
  const rgb = COLORS_RGB[colorId];
  const p = idx * 4;
  pixels[p] = rgb[0];
  pixels[p + 1] = rgb[1];
  pixels[p + 2] = rgb[2];
  pixels[p + 3] = 255;
}

function stepAnt(ant) {
  const idx = ant.y * GRID_W + ant.x;
  const current = grid[idx];
  if (current === 0) {
    ant.dir = (ant.dir + 1) & 3;
    grid[idx] = ant.color;
    writePixel(idx, ant.color);
    activeCells++;
  } else {
    ant.dir = (ant.dir + 3) & 3;
    grid[idx] = 0;
    writePixel(idx, 0);
    activeCells--;
  }

  ant.x = (ant.x + DX[ant.dir] + GRID_W) % GRID_W;
  ant.y = (ant.y + DY[ant.dir] + GRID_H) % GRID_H;
  ant.tailX[ant.tailHead] = ant.x;
  ant.tailY[ant.tailHead] = ant.y;
  ant.tailHead = (ant.tailHead + 1) % TAIL_LEN;
  if (ant.tailCount < TAIL_LEN) ant.tailCount++;
  totalSteps++;
}

function initColony() {
  grid.fill(0);
  activeCells = 0;
  totalSteps = 0;
  for (let i = 0; i < GRID_W * GRID_H; i++) writePixel(i, 0);

  // Staggered ant starting coordinates and warmup counts so geometric highways and nests appear immediately.
  const specs = [
    { x: 46, y: 28, dir: 0, color: 1, warm: 10900 },
    { x: 112, y: 34, dir: 1, color: 2, warm: 11200 },
    { x: 84, y: 50, dir: 2, color: 3, warm: 5400 },
    { x: 132, y: 62, dir: 3, color: 4, warm: 10600 },
    { x: 64, y: 60, dir: 1, color: 5, warm: 4200 },
    { x: 96, y: 24, dir: 2, color: 6, warm: 2600 },
  ];

  ants = specs.map((s) => ({
    x: s.x,
    y: s.y,
    dir: s.dir,
    color: s.color,
    tailX: new Int16Array(TAIL_LEN),
    tailY: new Int16Array(TAIL_LEN),
    tailHead: 0,
    tailCount: 0,
    warm: s.warm,
  }));

  // Warm up the highway-builders individually first, then interleave remaining steps.
  for (const ant of ants) {
    for (let i = 0; i < ant.warm; i++) stepAnt(ant);
  }
}

function render() {
  offCtx.putImageData(imgData, 0, 0);

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, width, height);

  // Scale cellular grid to fill viewport with crisp pixel edges.
  const cellW = width / GRID_W;
  const cellH = height / GRID_H;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(offscreen, 0, 0, width, height);

  // Crisp subtle lattice lines over the pixel grid.
  ctx.strokeStyle = 'rgba(7, 9, 13, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 0; gx <= GRID_W; gx += 2) {
    const sx = Math.round(gx * cellW) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
  }
  for (let gy = 0; gy <= GRID_H; gy += 2) {
    const sy = Math.round(gy * cellH) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(width, sy);
  }
  ctx.stroke();

  // Luminous recent trails + glowing active ant heads.
  ctx.globalCompositeOperation = 'lighter';
  for (let a = 0; a < ants.length; a++) {
    const ant = ants[a];
    const color = COLORS_HEX[ant.color];
    const base = (ant.tailHead - ant.tailCount + TAIL_LEN) % TAIL_LEN;

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.8, cellW * 0.36);
    ctx.lineCap = 'round';
    ctx.beginPath();
    let prevX = -999;
    let prevY = -999;
    for (let i = 0; i < ant.tailCount; i++) {
      const idx = (base + i) % TAIL_LEN;
      const gx = ant.tailX[idx];
      const gy = ant.tailY[idx];
      const sx = (gx + 0.5) * cellW;
      const sy = (gy + 0.5) * cellH;
      if (i === 0 || Math.abs(gx - prevX) > 2 || Math.abs(gy - prevY) > 2) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
      prevX = gx;
      prevY = gy;
    }
    ctx.stroke();

    const hx = (ant.x + 0.5) * cellW;
    const hy = (ant.y + 0.5) * cellH;
    ctx.drawImage(headSprites[ant.color - 1], hx - 28, hy - 28, 56, 56);

    // Crisp bright directional marker at the ant head.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx - cellW * 0.45, hy - cellH * 0.45, cellW * 0.9, cellH * 0.9);
  }
  ctx.globalCompositeOperation = 'source-over';

  stepsEl.textContent = String(totalSteps).padStart(6, '0');
  cellsEl.textContent = String(activeCells).padStart(4, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

initColony();
new ResizeObserver(layout).observe(hero);
layout();

let lastNow = performance.now();
let budget = 0;

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.008, (now - lastNow) / 1000));
  lastNow = now;
  budget += dt * STEPS_PER_SEC;
  const steps = Math.min(260, Math.floor(budget));
  budget -= steps;

  for (let s = 0; s < steps; s++) {
    for (let a = 0; a < ants.length; a++) stepAnt(ants[a]);
  }
  if (totalSteps > RESET_AFTER) initColony();
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
