/**
 * Elastic grid distort: an architectural dot-and-line mesh where every intersection
 * tracks a spring-damped displacement toward the pointer with smooth Gaussian falloff.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_STEP = 44; // pixels between grid intersections
const INFLUENCE_RADIUS = 240; // pixels around the pointer that warp
const PULL_STRENGTH = 0.48; // fraction of radial distance nodes pull toward the pointer
const STIFFNESS = 110; // spring stiffness for displacement recovery
const DAMPING = 14; // spring damping coefficient
const DOT_RADIUS = 1.9; // resting radius of intersection dots
const ACCENT_RGB = '30, 79, 214'; // cobalt highlight color for displaced lines and dots
const BASE_RGB = '21, 23, 28'; // architectural graphite ink color
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const coordsEl = document.querySelector('[data-coords]');
const warpEl = document.querySelector('[data-warp]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 0;
let rows = 0;
let nodes = [];

const pointer = { x: 0, y: 0, active: false, energy: 0 };

function buildGrid() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cols = Math.ceil(width / GRID_STEP) + 2;
  rows = Math.ceil(height / GRID_STEP) + 2;
  const offsetX = (width - (cols - 1) * GRID_STEP) * 0.5;
  const offsetY = (height - (rows - 1) * GRID_STEP) * 0.5;

  nodes = new Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ox = offsetX + c * GRID_STEP;
      const oy = offsetY + r * GRID_STEP;
      nodes[r * cols + c] = { ox, oy, x: ox, y: oy, vx: 0, vy: 0, stress: 0 };
    }
  }
}

function stepPhysics(dt) {
  const targetEnergy = pointer.active ? 1 : 0;
  pointer.energy += (targetEnergy - pointer.energy) * (1 - Math.exp(-8 * dt));

  const subSteps = Math.max(1, Math.min(4, Math.ceil(dt / 0.016)));
  const h = Math.min(0.02, dt / subSteps);
  const invR = 1 / INFLUENCE_RADIUS;
  let peakStress = 0;

  for (let s = 0; s < subSteps; s++) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      let tx = n.ox;
      let ty = n.oy;

      if (pointer.energy > 0.002) {
        const dx = pointer.x - n.ox;
        const dy = pointer.y - n.oy;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < INFLUENCE_RADIUS * 2.2) {
          const norm = dist * invR;
          const falloff = Math.exp(-(norm ** 2)) * pointer.energy;
          const pull = Math.min(dist * 0.85, dist * PULL_STRENGTH * falloff);
          tx = n.ox + (dx / dist) * pull;
          ty = n.oy + (dy / dist) * pull;
        }
      }

      const ax = (tx - n.x) * STIFFNESS - n.vx * DAMPING;
      const ay = (ty - n.y) * STIFFNESS - n.vy * DAMPING;
      n.vx += ax * h;
      n.vy += ay * h;
      n.x += n.vx * h;
      n.y += n.vy * h;

      if (s === subSteps - 1) {
        const disp = Math.hypot(n.x - n.ox, n.y - n.oy);
        n.stress = Math.min(1, disp / (GRID_STEP * 0.9));
        if (n.stress > peakStress) peakStress = n.stress;
      }
    }
  }

  warpEl.textContent = peakStress.toFixed(2);
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient focal field around active pointer
  if (pointer.energy > 0.01) {
    const glow = ctx.createRadialGradient(
      pointer.x,
      pointer.y,
      4,
      pointer.x,
      pointer.y,
      INFLUENCE_RADIUS * 1.15
    );
    glow.addColorStop(0, `rgba(${ACCENT_RGB}, ${0.09 * pointer.energy})`);
    glow.addColorStop(0.55, `rgba(${ACCENT_RGB}, ${0.03 * pointer.energy})`);
    glow.addColorStop(1, `rgba(${ACCENT_RGB}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // Base grid lines (batched)
  ctx.beginPath();
  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const n = nodes[rowOff + c];
      if (c + 1 < cols) {
        const right = nodes[rowOff + c + 1];
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(right.x, right.y);
      }
      if (r + 1 < rows) {
        const down = nodes[rowOff + cols + c];
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(down.x, down.y);
      }
    }
  }
  ctx.strokeStyle = `rgba(${BASE_RGB}, 0.13)`;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Accent lines for stressed segments
  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const n = nodes[rowOff + c];
      if (c + 1 < cols) {
        const right = nodes[rowOff + c + 1];
        const s = (n.stress + right.stress) * 0.5;
        if (s > 0.06) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(right.x, right.y);
          ctx.strokeStyle = `rgba(${ACCENT_RGB}, ${0.14 + s * 0.62})`;
          ctx.lineWidth = 1 + s * 0.9;
          ctx.stroke();
        }
      }
      if (r + 1 < rows) {
        const down = nodes[rowOff + cols + c];
        const s = (n.stress + down.stress) * 0.5;
        if (s > 0.06) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(down.x, down.y);
          ctx.strokeStyle = `rgba(${ACCENT_RGB}, ${0.14 + s * 0.62})`;
          ctx.lineWidth = 1 + s * 0.9;
          ctx.stroke();
        }
      }
    }
  }

  // Architectural intersection dots
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const r = DOT_RADIUS + n.stress * 2.1;
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    if (n.stress > 0.08) {
      ctx.fillStyle = `rgba(${ACCENT_RGB}, ${0.35 + n.stress * 0.65})`;
    } else {
      ctx.fillStyle = `rgba(${BASE_RGB}, 0.34)`;
    }
    ctx.fill();
  }

  // Crisp drafting reticle at pointer
  if (pointer.energy > 0.02) {
    ctx.save();
    ctx.globalAlpha = pointer.energy;
    ctx.strokeStyle = `rgba(${ACCENT_RGB}, 0.55)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pointer.x - 24, pointer.y);
    ctx.lineTo(pointer.x - 10, pointer.y);
    ctx.moveTo(pointer.x + 10, pointer.y);
    ctx.lineTo(pointer.x + 24, pointer.y);
    ctx.moveTo(pointer.x, pointer.y - 24);
    ctx.lineTo(pointer.x, pointer.y - 10);
    ctx.moveTo(pointer.x, pointer.y + 10);
    ctx.lineTo(pointer.x, pointer.y + 24);
    ctx.stroke();
    ctx.fillStyle = `rgba(${ACCENT_RGB}, 0.95)`;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
  coordsEl.textContent = `${String(Math.round(pointer.x)).padStart(3, '0')}, ${String(Math.round(pointer.y)).padStart(3, '0')}`;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  coordsEl.textContent = '---, ---';
});

new ResizeObserver(buildGrid).observe(stage);
buildGrid();
render();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
  last = now;
  stepPhysics(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
