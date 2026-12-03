/**
 * Magnetic Grid Dots: a crisp 16x10 dot lattice pulls nearby nodes smoothly toward the
 * pointer using spring dynamics while scaling them up and tinting them bright cyan.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 16; // dot matrix columns
const ROWS = 10; // dot matrix rows
const INFLUENCE_RADIUS = 235; // px radius around the pointer that attracts dots
const PULL_STRENGTH = 34; // px maximum magnetic pull toward the pointer
const BASE_RADIUS = 3.2; // px resting radius of each dot
const ACTIVE_RADIUS = 7.4; // px peak radius under full attraction
const SPRING_K = 190; // spring stiffness returning dots to lattice home
const SPRING_DAMP = 14; // damping coefficient
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-rendered cyan glow sprite for active dots (zero per-frame gradient allocations).
const haloSize = 64;
const haloCanvas = document.createElement('canvas');
haloCanvas.width = haloSize;
haloCanvas.height = haloSize;
const hctx = haloCanvas.getContext('2d');
const hGrad = hctx.createRadialGradient(haloSize / 2, haloSize / 2, 2, haloSize / 2, haloSize / 2, haloSize / 2);
hGrad.addColorStop(0, 'rgba(34, 229, 255, 0.55)');
hGrad.addColorStop(0.45, 'rgba(34, 229, 255, 0.16)');
hGrad.addColorStop(1, 'rgba(34, 229, 255, 0)');
hctx.fillStyle = hGrad;
hctx.fillRect(0, 0, haloSize, haloSize);

const dots = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    dots.push({ c, r, hx: 0, hy: 0, x: 0, y: 0, vx: 0, vy: 0, energy: 0 });
  }
}

const pointer = { x: -9999, y: -9999, active: false };

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const padX = Math.max(64, width * 0.09);
  const padTop = Math.max(132, height * 0.2);
  const padBottom = Math.max(76, height * 0.12);
  const spanX = width - padX * 2;
  const spanY = height - padTop - padBottom;

  for (const dot of dots) {
    dot.hx = padX + (COLS > 1 ? (dot.c / (COLS - 1)) * spanX : spanX * 0.5);
    dot.hy = padTop + (ROWS > 1 ? (dot.r / (ROWS - 1)) * spanY : spanY * 0.5);
    if (!pointer.active) {
      dot.x = dot.hx;
      dot.y = dot.hy;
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
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    let tx = dot.hx;
    let ty = dot.hy;
    let targetEnergy = 0;

    if (pointer.active) {
      const dx = pointer.x - dot.hx;
      const dy = pointer.y - dot.hy;
      const dist = Math.hypot(dx, dy);
      if (dist < INFLUENCE_RADIUS) {
        const u = 1 - dist / INFLUENCE_RADIUS;
        const smooth = u * u * (3 - 2 * u);
        const pull = Math.min(PULL_STRENGTH * smooth, dist * 0.42);
        const inv = dist > 0.001 ? 1 / dist : 0;
        tx = dot.hx + dx * inv * pull;
        ty = dot.hy + dy * inv * pull;
        targetEnergy = smooth;
      }
    }

    const ax = (tx - dot.x) * SPRING_K - dot.vx * SPRING_DAMP;
    const ay = (ty - dot.y) * SPRING_K - dot.vy * SPRING_DAMP;
    dot.vx += ax * dt;
    dot.vy += ay * dt;
    dot.x += dot.vx * dt;
    dot.y += dot.vy * dt;
    dot.energy += (targetEnergy - dot.energy) * (1 - Math.exp(-12 * dt));
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle dashed field ring around the active pointer.
  if (pointer.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 229, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, INFLUENCE_RADIUS * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  let activeCount = 0;

  // Faint magnetic displacement vectors from home to pulled dot position.
  ctx.lineWidth = 1;
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    if (dot.energy > 0.06) {
      activeCount++;
      ctx.strokeStyle = `rgba(34, 229, 255, ${(dot.energy * 0.34).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(dot.hx, dot.hy);
      ctx.lineTo(dot.x, dot.y);
      ctx.stroke();
    }
  }

  // Soft additive cyan halo behind strongly captured dots.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    if (dot.energy > 0.12) {
      const size = 24 + dot.energy * 32;
      ctx.globalAlpha = dot.energy * 0.85;
      ctx.drawImage(haloCanvas, dot.x - size * 0.5, dot.y - size * 0.5, size, size);
    }
  }
  ctx.restore();

  // Draw the 16x10 dots with color interpolated from slate (#46566c) to bright cyan (#22e5ff).
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    const e = Math.max(0, Math.min(1, dot.energy));
    const r = Math.round(70 + (34 - 70) * e);
    const g = Math.round(86 + (229 - 86) * e);
    const b = Math.round(108 + (255 - 108) * e);
    const radius = BASE_RADIUS + (ACTIVE_RADIUS - BASE_RADIUS) * e;

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (e > 0.45) {
      ctx.fillStyle = `rgba(225, 252, 255, ${((e - 0.45) * 1.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, radius * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  countEl.textContent = `${String(activeCount).padStart(2, '0')} / ${COLS * ROWS}`;
}

new ResizeObserver(layout).observe(stage);
layout();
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
