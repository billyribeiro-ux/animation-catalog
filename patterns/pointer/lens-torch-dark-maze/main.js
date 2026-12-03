/**
 * Torch dark maze.
 *
 * Generates a deterministic architectural labyrinth across the viewport. Outside the torch
 * radius the stone maze recedes into near-black darkness; around the pointer a warm flickering
 * radial flame illuminates floor flagstones, brass corridor glyphs, and beveled stone walls
 * while projecting 2D occlusion shadows away from the flame behind every nearby wall segment.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAZE_COLS = 23; // horizontal cell count of the labyrinth
const MAZE_ROWS = 13; // vertical cell count of the labyrinth
const TORCH_RADIUS = 270; // outer illumination radius in px
const FLICKER_AMOUNT = 0.045; // subtle flame radius pulse amplitude
const WALL_THICKNESS = 5; // thickness of rendered stone walls in px
const FOLLOW_RATE = 12; // exponential smoothing rate for torch tracking (1/s)
const REST_ANCHOR = [0.73, 0.36]; // normalized resting torch location before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const cellOut = document.querySelector('[data-cell]');
const bearingOut = document.querySelector('[data-bearing]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let mazeRect = { x: 0, y: 0, w: 0, h: 0, cw: 40, ch: 40 };
let wallSegments = [];
let glyphMarkers = [];

const pointer = {
  tx: 0,
  ty: 0,
  x: 0,
  y: 0,
  active: false,
};

// Seeded PRNG so the architectural maze layout is balanced and deterministic
function makeRng(seedStart) {
  let s = seedStart;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Generate maze walls via recursive backtracker + a few architectural loops for richer shadows
function generateMaze() {
  const rand = makeRng(4219);
  const visited = Array.from({ length: MAZE_ROWS }, () => new Uint8Array(MAZE_COLS));
  // Each cell stores walls: top, right, bottom, left
  const cells = Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS }, () => ({ t: true, r: true, b: true, l: true })),
  );

  const stack = [[Math.floor(MAZE_ROWS / 2), Math.floor(MAZE_COLS / 2)]];
  visited[stack[0][0]][stack[0][1]] = 1;

  const dirs = [
    [-1, 0, 't', 'b'],
    [0, 1, 'r', 'l'],
    [1, 0, 'b', 't'],
    [0, -1, 'l', 'r'],
  ];

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const neighbors = [];
    for (const [dr, dc, wA, wB] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < MAZE_ROWS && nc >= 0 && nc < MAZE_COLS && !visited[nr][nc]) {
        neighbors.push([nr, nc, wA, wB]);
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const pick = neighbors[Math.floor(rand() * neighbors.length)];
      const [nr, nc, wA, wB] = pick;
      cells[r][c][wA] = false;
      cells[nr][nc][wB] = false;
      visited[nr][nc] = 1;
      stack.push([nr, nc]);
    }
  }

  // Open a small fraction of interior walls so torchlight spills gracefully across halls
  for (let r = 1; r < MAZE_ROWS - 1; r++) {
    for (let c = 1; c < MAZE_COLS - 1; c++) {
      if (rand() < 0.1) {
        cells[r][c].r = false;
        cells[r][c + 1].l = false;
      }
      if (rand() < 0.08) {
        cells[r][c].b = false;
        cells[r + 1][c].t = false;
      }
    }
  }

  const padX = Math.round(width * 0.045);
  const padTop = Math.round(height * 0.11);
  const padBottom = Math.round(height * 0.115);
  const mw = width - padX * 2;
  const mh = height - padTop - padBottom;
  const cw = mw / MAZE_COLS;
  const ch = mh / MAZE_ROWS;
  mazeRect = { x: padX, y: padTop, w: mw, h: mh, cw, ch };

  // Deduplicated wall segments for fast shadow projection and rendering
  wallSegments = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const x0 = padX + c * cw;
      const y0 = padTop + r * ch;
      const x1 = x0 + cw;
      const y1 = y0 + ch;
      const cell = cells[r][c];
      if (cell.t) wallSegments.push({ x1: x0, y1: y0, x2: x1, y2: y0 });
      if (cell.l) wallSegments.push({ x1: x0, y1: y0, x2: x0, y2: y1 });
      if (r === MAZE_ROWS - 1 && cell.b) wallSegments.push({ x1: x0, y1: y1, x2: x1, y2: y1 });
      if (c === MAZE_COLS - 1 && cell.r) wallSegments.push({ x1: x1, y1: y0, x2: x1, y2: y1 });
    }
  }

  // Ancient brass floor medallions tucked in scattered chambers
  glyphMarkers = [];
  const symbols = ['◈', '✦', '☉', '❖', '⟐'];
  for (let r = 1; r < MAZE_ROWS - 1; r += 2) {
    for (let c = 1; c < MAZE_COLS - 1; c += 3) {
      if (rand() < 0.65) {
        glyphMarkers.push({
          x: padX + (c + 0.5) * cw,
          y: padTop + (r + 0.5) * ch,
          glyph: symbols[Math.floor(rand() * symbols.length)],
        });
      }
    }
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.active) {
    pointer.tx = width * REST_ANCHOR[0];
    pointer.ty = height * REST_ANCHOR[1];
    pointer.x = pointer.tx;
    pointer.y = pointer.ty;
  }
  generateMaze();
  render(0, 0);
}

function render(nowSec, dt) {
  const alpha = dt > 0 ? 1 - Math.exp(-FOLLOW_RATE * dt) : 1;
  pointer.x += (pointer.tx - pointer.x) * alpha;
  pointer.y += (pointer.ty - pointer.y) * alpha;

  const lx = pointer.x;
  const ly = pointer.y;
  const flicker =
    1 +
    FLICKER_AMOUNT * Math.sin(nowSec * 9.3) +
    FLICKER_AMOUNT * 0.6 * Math.cos(nowSec * 16.7);
  const radius = Math.min(TORCH_RADIUS, Math.min(width, height) * 0.42) * flicker;

  // 1. Pitch dark obsidian ground
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  // 2. Whisper-faint blueprint contour of the unlit maze so the darkness feels architectural
  ctx.strokeStyle = 'rgba(130, 114, 92, 0.065)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < wallSegments.length; i++) {
    const s = wallSegments[i];
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
  }
  ctx.stroke();

  // 3. Clip to the warm circular torchlight zone
  ctx.save();
  ctx.beginPath();
  ctx.arc(lx, ly, radius, 0, Math.PI * 2);
  ctx.clip();

  // Warm stone floor illumination inside the torch cone
  const floorGrad = ctx.createRadialGradient(lx, ly, 6, lx, ly, radius);
  floorGrad.addColorStop(0, '#5a3a1e');
  floorGrad.addColorStop(0.28, '#3b2413');
  floorGrad.addColorStop(0.62, '#1d120b');
  floorGrad.addColorStop(0.88, '#0c0807');
  floorGrad.addColorStop(1, '#060608');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(lx - radius, ly - radius, radius * 2, radius * 2);

  // Flagstone corridor seams inside torch radius
  ctx.strokeStyle = 'rgba(255, 204, 138, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const minC = Math.max(0, Math.floor((lx - radius - mazeRect.x) / mazeRect.cw));
  const maxC = Math.min(MAZE_COLS, Math.ceil((lx + radius - mazeRect.x) / mazeRect.cw));
  const minR = Math.max(0, Math.floor((ly - radius - mazeRect.y) / mazeRect.ch));
  const maxR = Math.min(MAZE_ROWS, Math.ceil((ly + radius - mazeRect.y) / mazeRect.ch));
  for (let c = minC; c <= maxC; c++) {
    const gx = mazeRect.x + c * mazeRect.cw;
    ctx.moveTo(gx, Math.max(mazeRect.y, ly - radius));
    ctx.lineTo(gx, Math.min(mazeRect.y + mazeRect.h, ly + radius));
  }
  for (let r = minR; r <= maxR; r++) {
    const gy = mazeRect.y + r * mazeRect.ch;
    ctx.moveTo(Math.max(mazeRect.x, lx - radius), gy);
    ctx.lineTo(Math.min(mazeRect.x + mazeRect.w, lx + radius), gy);
  }
  ctx.stroke();

  // Brass floor medallions revealed by the torch
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 18px "Lora Var", Georgia, serif';
  for (let i = 0; i < glyphMarkers.length; i++) {
    const g = glyphMarkers[i];
    const d = Math.hypot(g.x - lx, g.y - ly);
    if (d < radius * 0.92) {
      const a = Math.max(0, 1 - d / (radius * 0.92));
      ctx.fillStyle = `rgba(247, 186, 94, ${0.15 + a * 0.72})`;
      ctx.fillText(g.glyph, g.x, g.y);
    }
  }

  // 4. Cast crisp 2D occlusion shadows radially outward behind every nearby wall segment
  const nearWalls = [];
  const reachSq = (radius + Math.max(mazeRect.cw, mazeRect.ch)) ** 2;
  ctx.fillStyle = 'rgba(5, 5, 7, 0.84)';
  for (let i = 0; i < wallSegments.length; i++) {
    const s = wallSegments[i];
    const mx = (s.x1 + s.x2) * 0.5;
    const my = (s.y1 + s.y2) * 0.5;
    const dSq = (mx - lx) * (mx - lx) + (my - ly) * (my - ly);
    if (dSq > reachSq) continue;
    nearWalls.push(s);

    const dx1 = s.x1 - lx;
    const dy1 = s.y1 - ly;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const dx2 = s.x2 - lx;
    const dy2 = s.y2 - ly;
    const len2 = Math.hypot(dx2, dy2) || 1;

    const proj = radius * 1.45;
    const px1 = s.x1 + (dx1 / len1) * proj;
    const py1 = s.y1 + (dy1 / len1) * proj;
    const px2 = s.x2 + (dx2 / len2) * proj;
    const py2 = s.y2 + (dy2 / len2) * proj;

    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.lineTo(px2, py2);
    ctx.lineTo(px1, py1);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Render the warmly lit masonry walls on top of the shadow polygons
  ctx.lineCap = 'square';
  for (let i = 0; i < nearWalls.length; i++) {
    const s = nearWalls[i];
    const mx = (s.x1 + s.x2) * 0.5;
    const my = (s.y1 + s.y2) * 0.5;
    const d = Math.hypot(mx - lx, my - ly);
    const falloff = Math.max(0, 1 - d / radius);

    // Dark stone wall body
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.strokeStyle = `rgb(${Math.round(28 + falloff * 78)}, ${Math.round(21 + falloff * 50)}, ${Math.round(16 + falloff * 30)})`;
    ctx.lineWidth = WALL_THICKNESS + 2;
    ctx.stroke();

    // Warm golden bevel top catching the torch flame
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.strokeStyle = `rgba(255, 198, 120, ${0.14 + falloff * 0.78})`;
    ctx.lineWidth = WALL_THICKNESS * 0.45;
    ctx.stroke();
  }

  // 6. Soft radial falloff feather at the torch perimeter so darkness blends seamlessly
  const edgeMask = ctx.createRadialGradient(lx, ly, radius * 0.48, lx, ly, radius);
  edgeMask.addColorStop(0, 'rgba(6, 6, 8, 0)');
  edgeMask.addColorStop(0.75, 'rgba(6, 6, 8, 0.36)');
  edgeMask.addColorStop(1, 'rgba(6, 6, 8, 1)');
  ctx.fillStyle = edgeMask;
  ctx.fillRect(lx - radius, ly - radius, radius * 2, radius * 2);

  // 7. Live torch flame core glow at pointer
  const flameGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 34 * flicker);
  flameGrad.addColorStop(0, 'rgba(255, 248, 224, 0.95)');
  flameGrad.addColorStop(0.28, 'rgba(255, 178, 72, 0.72)');
  flameGrad.addColorStop(0.7, 'rgba(224, 92, 24, 0.2)');
  flameGrad.addColorStop(1, 'rgba(224, 92, 24, 0)');
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.arc(lx, ly, 34 * flicker, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Telemetry readout
  const colIdx = Math.max(0, Math.min(MAZE_COLS - 1, Math.floor((lx - mazeRect.x) / mazeRect.cw)));
  const rowIdx = Math.max(0, Math.min(MAZE_ROWS - 1, Math.floor((ly - mazeRect.y) / mazeRect.ch)));
  cellOut.textContent = `R${String(rowIdx + 1).padStart(2, '0')} · C${String(colIdx + 1).padStart(2, '0')}`;

  const dxC = lx - width * 0.5;
  const dyC = ly - height * 0.5;
  let bearing = 'CTR';
  if (Math.hypot(dxC, dyC) > 40) {
    bearing = `${dyC < 0 ? 'N' : 'S'}${dxC < 0 ? 'W' : 'E'}`;
  }
  bearingOut.textContent = bearing;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = event.clientX - rect.left;
  pointer.ty = event.clientY - rect.top;
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = event.clientX - rect.left;
  pointer.ty = event.clientY - rect.top;
});

window.addEventListener('resize', resize);
resize();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
