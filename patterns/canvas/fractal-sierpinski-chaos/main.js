/**
 * Chaos-game Sierpinski triangle accumulating thousands of shimmering points.
 * Points are pre-generated deterministically from the 3-vertex midpoint rule so every frame is a
 * pure function of wall-clock time, with active midpoint hops and a sweeping shimmer wave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_POINTS = 5600; // total chaos-game samples accumulated per cycle
const CYCLE = 8.4; // seconds per full accumulation loop
const WARMUP = 1.4; // seconds already elapsed when the page opens
const HOP_TRAIL = 20; // active recent chaos-game jumps drawn as hairlines
const SHIMMER_SPEED = 2.6; // radians/sec of the shimmering resonance wave
const COLORS = ['#c2411d', '#1d4f8a', '#b68116']; // vermilion (A), cobalt (B), ochre (C)
const BRIGHT = ['#f06538', '#3c84d6', '#e0a92d']; // highlighted shimmer shades
// ---------------------------------------------------------------------------------------------

// Equilateral triangle vertices in normalized coordinates centered near (0, 0).
const VX = [0, -0.5, 0.5];
const VY = [-0.46, 0.406, 0.406];
const LABELS = ['A', 'B', 'C'];

const PT_X = new Float32Array(MAX_POINTS);
const PT_Y = new Float32Array(MAX_POINTS);
const PT_V = new Uint8Array(MAX_POINTS);
const PT_P = new Float32Array(MAX_POINTS);

// Deterministic PRNG for repeatable chaos-game trajectory.
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let cx = 0;
let cy = 0;
for (let i = 0; i < 16; i++) {
  const v = Math.floor(rand() * 3);
  cx = (cx + VX[v]) * 0.5;
  cy = (cy + VY[v]) * 0.5;
}
for (let i = 0; i < MAX_POINTS; i++) {
  const v = Math.floor(rand() * 3);
  cx = (cx + VX[v]) * 0.5;
  cy = (cy + VY[v]) * 0.5;
  PT_X[i] = cx;
  PT_Y[i] = cy;
  PT_V[i] = v;
  PT_P[i] = rand() * Math.PI * 2;
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let originX = 0;
let originY = 0;
let scale = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  scale = Math.min(side ? width * 0.52 : width * 0.84, side ? height * 0.92 : height * 0.56);
  originX = side ? width * 0.68 : width * 0.5;
  originY = side ? height * 0.53 : height * 0.69;
}

function render(now) {
  const t = now + WARMUP;
  const phase = (t % CYCLE) / CYCLE;
  // Ease accumulation across 85% of the cycle, hold & shimmer briefly, then dissolve softly.
  const grow = Math.min(1, phase / 0.82);
  const eased = 1 - Math.pow(1 - grow, 1.6);
  const fade = phase > 0.92 ? Math.max(0, (1 - phase) / 0.08) : 1;
  const visible = Math.max(180, Math.floor(eased * MAX_POINTS));

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, width, height);

  // Subtle compass circle and bounding triangle outline.
  ctx.strokeStyle = 'rgba(23, 21, 18, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(originX, originY + scale * 0.117, scale * 0.577, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(23, 21, 18, 0.16)';
  ctx.beginPath();
  ctx.moveTo(originX + VX[0] * scale, originY + VY[0] * scale);
  ctx.lineTo(originX + VX[1] * scale, originY + VY[1] * scale);
  ctx.lineTo(originX + VX[2] * scale, originY + VY[2] * scale);
  ctx.closePath();
  ctx.stroke();

  // Draw vertex markers and labels.
  ctx.font = '600 12px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v < 3; v++) {
    const px = originX + VX[v] * scale;
    const py = originY + VY[v] * scale;
    ctx.fillStyle = COLORS[v];
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    const ox = v === 0 ? 0 : v === 1 ? -18 : 18;
    const oy = v === 0 ? -18 : 14;
    ctx.fillStyle = '#3b362e';
    ctx.fillText(LABELS[v], px + ox, py + oy);
  }

  // Render settled chaos-game points grouped by attractor color, plus shimmering crests.
  const waveY = -0.5 + ((t * 0.36) % 1.05);
  const dot = Math.max(1.8, scale * 0.0042);
  ctx.globalAlpha = 0.82 * fade;

  for (let v = 0; v < 3; v++) {
    ctx.fillStyle = COLORS[v];
    for (let i = 0; i < visible; i++) {
      if (PT_V[i] !== v) continue;
      const sx = originX + PT_X[i] * scale;
      const sy = originY + PT_Y[i] * scale;
      ctx.fillRect(sx - dot * 0.5, sy - dot * 0.5, dot, dot);
    }
  }

  // Shimmering band sweeping through points with enlarged bright highlights.
  ctx.globalAlpha = 0.95 * fade;
  for (let v = 0; v < 3; v++) {
    ctx.fillStyle = BRIGHT[v];
    for (let i = 0; i < visible; i += 2) {
      if (PT_V[i] !== v) continue;
      const dy = Math.abs(PT_Y[i] - waveY);
      const pulse = Math.sin(t * SHIMMER_SPEED + PT_P[i]);
      if (dy < 0.095 && pulse > 0.25) {
        const s = dot * (1.55 + (1 - dy / 0.095) * 1.15);
        const sx = originX + PT_X[i] * scale;
        const sy = originY + PT_Y[i] * scale;
        ctx.fillRect(sx - s * 0.5, sy - s * 0.5, s, s);
      }
    }
  }

  // Active chaos-game hop trace showing the latest midpoint jumps.
  const startHop = Math.max(0, visible - HOP_TRAIL);
  ctx.lineWidth = 1.15;
  for (let i = startHop + 1; i < visible; i++) {
    const k = (i - startHop) / HOP_TRAIL;
    ctx.globalAlpha = k * 0.7 * fade;
    ctx.strokeStyle = COLORS[PT_V[i]];
    ctx.beginPath();
    ctx.moveTo(originX + PT_X[i - 1] * scale, originY + PT_Y[i - 1] * scale);
    ctx.lineTo(originX + PT_X[i] * scale, originY + PT_Y[i] * scale);
    ctx.stroke();
  }

  // Current jumping particle halo.
  const last = visible - 1;
  const lx = originX + PT_X[last] * scale;
  const ly = originY + PT_Y[last] * scale;
  ctx.globalAlpha = 0.28 * fade;
  ctx.fillStyle = COLORS[PT_V[last]];
  ctx.beginPath();
  ctx.arc(lx, ly, 11 + 3 * Math.sin(t * 8), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#171512';
  ctx.beginPath();
  ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  countEl.textContent = visible.toLocaleString('en-US');
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
