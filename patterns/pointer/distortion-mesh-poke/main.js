/**
 * Distortion Mesh Poke.
 *
 * A wireframe membrane grid of spring-damped vertices deforms radially inward beneath the
 * pointer like an elastic sheet being poked. Local vertex displacement maps smoothly into
 * electric cyan and coral strain highlights.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 34; // wireframe columns across viewport
const GRID_ROWS = 20; // wireframe rows down viewport
const POKE_RADIUS = 240; // radius of elastic indentation in pixels
const POKE_STRENGTH = 0.64; // inward pinch ratio (0 = flat, 0.75 = deep pinch)
const PRESS_BOOST = 1.28; // extra pinch multiplier when pointer button is held
const SPRING_STIFFNESS = 190; // restoring spring stiffness per vertex
const DAMPING = 14; // viscous spring damping
const SUB_DT = 1 / 120; // fixed substep for rock-solid spring stability
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const resEl = document.querySelector('[data-res]');
const strainEl = document.querySelector('[data-strain]');
const pokeEl = document.querySelector('[data-poke]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let nodes = [];

const pointer = {
  x: 0,
  y: 0,
  active: false,
  pressed: false,
  strength: 0,
};

// Pre-rendered radial glow/well sprite for the poke depression (zero per-frame gradient allocations)
const WELL_SIZE = 160;
const wellSprite = document.createElement('canvas');
wellSprite.width = WELL_SIZE;
wellSprite.height = WELL_SIZE;
{
  const wctx = wellSprite.getContext('2d');
  const half = WELL_SIZE / 2;
  const g = wctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
  g.addColorStop(0.32, 'rgba(251, 113, 133, 0.14)');
  g.addColorStop(0.7, 'rgba(56, 189, 248, 0.04)');
  g.addColorStop(1, 'rgba(56, 189, 248, 0)');
  wctx.fillStyle = g;
  wctx.fillRect(0, 0, WELL_SIZE, WELL_SIZE);
}

function buildMesh() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const pad = -24;
  const stepX = (width - pad * 2) / (GRID_COLS - 1);
  const stepY = (height - pad * 2) / (GRID_ROWS - 1);

  nodes = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const rx = pad + c * stepX;
      const ry = pad + r * stepY;
      nodes.push({ rx, ry, x: rx, y: ry, vx: 0, vy: 0, strain: 0 });
    }
  }
  resEl.textContent = `${GRID_COLS} × ${GRID_ROWS}`;
}

function setPointer(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  pointer.x = clientX - rect.left;
  pointer.y = clientY - rect.top;
  pointer.active = true;
  pokeEl.textContent = `${String(Math.round(pointer.x)).padStart(4, '0')} · ${String(Math.round(pointer.y)).padStart(3, '0')}`;
}

stage.addEventListener('pointermove', (e) => setPointer(e.clientX, e.clientY));
stage.addEventListener('pointerenter', (e) => setPointer(e.clientX, e.clientY));
stage.addEventListener('pointerdown', (e) => {
  pointer.pressed = true;
  setPointer(e.clientX, e.clientY);
});
window.addEventListener('pointerup', () => {
  pointer.pressed = false;
});
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.pressed = false;
  pokeEl.textContent = 'STANDBY';
});

function stepPhysics(dt) {
  const targetStrength = pointer.active ? (pointer.pressed ? PRESS_BOOST : 1) : 0;
  pointer.strength += (targetStrength - pointer.strength) * (1 - Math.exp(-10 * dt));

  const steps = Math.min(10, Math.max(1, Math.ceil(dt / SUB_DT)));
  const h = dt / steps;
  const invR = 1 / POKE_RADIUS;

  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      let gx = n.rx;
      let gy = n.ry;

      if (pointer.strength > 0.005) {
        const dx = pointer.x - n.rx;
        const dy = pointer.y - n.ry;
        const dist = Math.hypot(dx, dy);
        if (dist < POKE_RADIUS) {
          const u = 1 - dist * invR;
          const bell = u * u * (3 - 2 * u);
          const pull = bell * POKE_STRENGTH * pointer.strength;
          gx = n.rx + dx * pull;
          gy = n.ry + dy * pull;
        }
      }

      const ax = (gx - n.x) * SPRING_STIFFNESS - n.vx * DAMPING;
      const ay = (gy - n.y) * SPRING_STIFFNESS - n.vy * DAMPING;
      n.vx += ax * h;
      n.vy += ay * h;
      n.x += n.vx * h;
      n.y += n.vy * h;
    }
  }

  let peak = 0;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const disp = Math.hypot(n.x - n.rx, n.y - n.ry);
    n.strain = Math.min(1, disp / (POKE_RADIUS * 0.34));
    if (n.strain > peak) peak = n.strain;
  }
  strainEl.textContent = peak.toFixed(2);
}

function strokeSegment(a, b) {
  const s = (a.strain + b.strain) * 0.5;
  if (s < 0.04) return false;
  // Blend cyan (#38bdf8) -> coral (#fb7185) at high elastic tension
  const r = Math.round(56 + (251 - 56) * s);
  const g = Math.round(189 + (113 - 189) * s);
  const bl = Math.round(248 + (133 - 248) * s);
  ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${0.28 + s * 0.72})`;
  ctx.lineWidth = 1.05 + s * 1.45;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  return true;
}

function render(dt) {
  stepPhysics(dt);

  ctx.clearRect(0, 0, width, height);

  // Soft tension glow beneath active poke
  if (pointer.strength > 0.02) {
    const r = POKE_RADIUS * 0.92;
    ctx.globalAlpha = Math.min(1, pointer.strength);
    ctx.drawImage(wellSprite, pointer.x - r, pointer.y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  // Pass 1: base relaxed wireframe in a single fast path
  ctx.strokeStyle = 'rgba(126, 152, 196, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const idx = r * GRID_COLS + c;
      const n = nodes[idx];
      if (c + 1 < GRID_COLS) {
        const right = nodes[idx + 1];
        if (n.strain + right.strain < 0.08) {
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(right.x, right.y);
        }
      }
      if (r + 1 < GRID_ROWS) {
        const down = nodes[idx + GRID_COLS];
        if (n.strain + down.strain < 0.08) {
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(down.x, down.y);
        }
      }
    }
  }
  ctx.stroke();

  // Pass 2: strained segments highlighted in cyan -> coral
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const idx = r * GRID_COLS + c;
      const n = nodes[idx];
      if (c + 1 < GRID_COLS) strokeSegment(n, nodes[idx + 1]);
      if (r + 1 < GRID_ROWS) strokeSegment(n, nodes[idx + GRID_COLS]);
    }
  }

  // Pass 3: luminous nodes at strained intersections + poke reticle
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.strain > 0.14) {
      ctx.fillStyle = n.strain > 0.55 ? 'rgba(255, 224, 232, 0.95)' : 'rgba(125, 211, 252, 0.85)';
      ctx.beginPath();
      ctx.arc(n.x, n.y, 1.6 + n.strain * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (pointer.strength > 0.04) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 16 * pointer.strength, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(251, 113, 133, ${0.65 * pointer.strength})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

new ResizeObserver(() => {
  buildMesh();
  render(0.016);
}).observe(stage);

buildMesh();
render(0.016);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
