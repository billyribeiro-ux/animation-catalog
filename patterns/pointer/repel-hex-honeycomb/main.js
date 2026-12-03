/**
 * Repel Hex Honeycomb: a pointy-top hexagonal honeycomb tessellation parts radially
 * and scales down around the pointer, springing smoothly back into alignment via
 * fixed-timestep damped harmonic physics.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEX_RADIUS = 38; // px outer circumradius of each hexagon cell
const HEX_GAP = 3.5; // px seam spacing between adjacent tiles
const REPEL_RADIUS = 225; // px radius of cursor repulsion field
const REPEL_FORCE = 46; // px maximum outward radial displacement
const MIN_SCALE = 0.42; // minimum tile scale at the core of the repulsion field
const SPRING_K = 180; // spring stiffness returning each hex to its resting slot
const SPRING_DAMP = 13.5; // spring damping ratio
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const activeEl = document.querySelector('[data-active]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SQRT3 = Math.sqrt(3);
const HEX_ANGLES = Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i - Math.PI / 6;
  return [Math.cos(a), Math.sin(a)];
});

let width = 1;
let height = 1;
let cells = [];
const pointer = { x: -9999, y: -9999, active: false };

function buildGrid() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const stepX = SQRT3 * HEX_RADIUS;
  const stepY = 1.5 * HEX_RADIUS;
  const cols = Math.ceil(width / stepX) + 3;
  const rows = Math.ceil(height / stepY) + 3;
  const startX = (width - (cols - 1) * stepX) * 0.5;
  const startY = (height - (rows - 1) * stepY) * 0.5;

  cells = [];
  for (let r = 0; r < rows; r++) {
    const rowOffset = (r % 2) * (stepX * 0.5);
    for (let c = 0; c < cols; c++) {
      const hx = startX + c * stepX + rowOffset;
      const hy = startY + r * stepY;
      cells.push({ hx, hy, ox: 0, oy: 0, vx: 0, vy: 0, scale: 1, vs: 0, energy: 0 });
    }
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

const FIXED_DT = 1 / 120;
let accumulator = 0;

function stepPhysics(dt) {
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    let targetOx = 0;
    let targetOy = 0;
    let targetScale = 1;
    let targetEnergy = 0;

    if (pointer.active) {
      const dx = cell.hx - pointer.x;
      const dy = cell.hy - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < REPEL_RADIUS) {
        const u = 1 - dist / REPEL_RADIUS;
        const smooth = u * u * (3 - 2 * u);
        const inv = dist > 0.001 ? 1 / dist : 0;
        targetOx = dx * inv * REPEL_FORCE * smooth;
        targetOy = dy * inv * REPEL_FORCE * smooth;
        targetScale = 1 - (1 - MIN_SCALE) * smooth;
        targetEnergy = smooth;
      }
    }

    const ax = (targetOx - cell.ox) * SPRING_K - cell.vx * SPRING_DAMP;
    const ay = (targetOy - cell.oy) * SPRING_K - cell.vy * SPRING_DAMP;
    const as = (targetScale - cell.scale) * SPRING_K - cell.vs * SPRING_DAMP;
    cell.vx += ax * dt;
    cell.vy += ay * dt;
    cell.vs += as * dt;
    cell.ox += cell.vx * dt;
    cell.oy += cell.vy * dt;
    cell.scale = Math.max(0.2, cell.scale + cell.vs * dt);
    cell.energy += (targetEnergy - cell.energy) * (1 - Math.exp(-12 * dt));
  }
}

function drawHex(cx, cy, radius) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const px = cx + HEX_ANGLES[i][0] * radius;
    const py = cy + HEX_ANGLES[i][1] * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function render() {
  ctx.clearRect(0, 0, width, height);

  const drawRadius = Math.max(4, HEX_RADIUS - HEX_GAP * 0.5);
  let displacedCount = 0;

  // Faint blueprint home outlines underneath displaced cells so the shift reads clearly.
  ctx.strokeStyle = 'rgba(44, 85, 229, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (cell.energy > 0.08) {
      displacedCount++;
      drawHex(cell.hx, cell.hy, drawRadius * 0.92);
      ctx.stroke();
    }
  }

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const cx = cell.hx + cell.ox;
    const cy = cell.hy + cell.oy;
    const r = drawRadius * cell.scale;
    const e = Math.max(0, Math.min(1, cell.energy));

    // Interpolate ceramic white (#faf8f4) to crisp cobalt wash (#d4e0ff).
    const fr = Math.round(250 + (212 - 250) * e);
    const fg = Math.round(248 + (224 - 248) * e);
    const fb = Math.round(244 + (255 - 244) * e);

    // Interpolate border from warm stone (#c8c2b6) to rich cobalt (#2c55e5).
    const sr = Math.round(200 + (44 - 200) * e);
    const sg = Math.round(194 + (85 - 194) * e);
    const sb = Math.round(182 + (229 - 182) * e);

    drawHex(cx, cy, r);
    ctx.fillStyle = `rgb(${fr}, ${fg}, ${fb})`;
    ctx.fill();
    ctx.strokeStyle = `rgb(${sr}, ${sg}, ${sb})`;
    ctx.lineWidth = 1.1 + e * 1.1;
    ctx.stroke();

    if (e > 0.14) {
      ctx.fillStyle = `rgba(44, 85, 229, ${(e * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2 + e * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (pointer.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(44, 85, 229, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2c55e5';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  activeEl.textContent = String(displacedCount).padStart(2, '0');
}

new ResizeObserver(buildGrid).observe(stage);
buildGrid();
render();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  accumulator += dt;
  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 14) {
    stepPhysics(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
