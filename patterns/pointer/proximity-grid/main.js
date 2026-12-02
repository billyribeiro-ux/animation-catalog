/**
 * Proximity Grid: a 2D canvas lattice of dots magnetically attracted toward the pointer within
 * an influence radius, returning smoothly to their grid anchors via spring-damped integration.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 34; // distance in pixels between adjacent grid dots
const RADIUS = 235; // pointer attraction radius in pixels
const PULL_STRENGTH = 0.56; // maximum share of the vector toward the cursor a dot travels
const SPRING = 18; // spring stiffness pulling dots toward their target position
const FRICTION = 0.82; // velocity damping per 60fps step
const ORBIT_RADIUS = 96; // gentle focal drift radius in pixels while hovered
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const totalEl = document.querySelector('[data-total]');
const pulledEl = document.querySelector('[data-pulled]');
const coordsEl = document.querySelector('[data-coords]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Flat typed-array-friendly dot structure (preallocated on resize, zero per-frame allocations)
let dots = [];

const pointer = {
  x: 0,
  y: 0,
  active: false,
  enteredAt: 0,
};

function buildGrid() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cols = Math.floor((width - SPACING) / SPACING) + 1;
  const rows = Math.floor((height - SPACING) / SPACING) + 1;
  const startX = (width - (cols - 1) * SPACING) * 0.5;
  const startY = (height - (rows - 1) * SPACING) * 0.5;

  dots = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const hx = startX + col * SPACING;
      const hy = startY + row * SPACING;
      dots.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, energy: 0 });
    }
  }
  totalEl.textContent = String(dots.length).padStart(3, '0');
}

function render(nowSec, dt) {
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient background vignette fill
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, width, height);

  // Active focal point orbits gently around the hovered pointer so attraction stays dynamic
  const elapsed = pointer.active ? nowSec - pointer.enteredAt : 0;
  const fx = pointer.active ? pointer.x + Math.cos(elapsed * 1.9) * ORBIT_RADIUS : -9999;
  const fy = pointer.active ? pointer.y + Math.sin(elapsed * 1.45) * (ORBIT_RADIUS * 0.65) : -9999;

  // Draw crisp concentric magnetic field rings around the focal attractor
  if (pointer.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 232, 198, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(fx, fy, RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(75, 139, 255, 0.34)';
    ctx.beginPath();
    ctx.arc(fx, fy, RADIUS * 0.48, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 232, 198, 0.85)';
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const radiusSq = RADIUS * RADIUS;
  const stepScale = Math.min(1.6, dt * 60);
  const damp = Math.pow(FRICTION, stepScale);
  let pulledCount = 0;

  // First pass: update physics and draw displacement tethers for pulled dots
  ctx.lineWidth = 1;
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    let tx = dot.hx;
    let ty = dot.hy;
    let influence = 0;

    if (pointer.active) {
      const dx = fx - dot.hx;
      const dy = fy - dot.hy;
      const distSq = dx * dx + dy * dy;
      if (distSq < radiusSq && distSq > 1) {
        const dist = Math.sqrt(distSq);
        const norm = 1 - dist / RADIUS;
        // Smooth bell attraction that pulls strongest in the mid-ring without collapsing to one point
        influence = norm * norm;
        const pull = influence * PULL_STRENGTH * (0.35 + 0.65 * Math.min(1, dist / 60));
        tx = dot.hx + dx * pull;
        ty = dot.hy + dy * pull;
        pulledCount++;
      }
    }

    dot.vx = (dot.vx + (tx - dot.x) * SPRING * dt) * damp;
    dot.vy = (dot.vy + (ty - dot.y) * SPRING * dt) * damp;
    dot.x += dot.vx * stepScale;
    dot.y += dot.vy * stepScale;
    dot.energy += (influence - dot.energy) * Math.min(1, dt * 9);

    if (dot.energy > 0.04) {
      ctx.strokeStyle = `rgba(56, 232, 198, ${(dot.energy * 0.48).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(dot.hx, dot.hy);
      ctx.lineTo(dot.x, dot.y);
      ctx.stroke();
    }
  }

  // Second pass: draw dots with size and luminance scaled by magnetic attraction
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    const e = dot.energy;
    const radius = 2.1 + e * 3.6;

    if (e > 0.03) {
      const r = Math.round(75 + (170 - 75) * e);
      const g = Math.round(139 + (255 - 139) * e);
      const b = Math.round(215 + (235 - 215) * e);
      const a = 0.45 + e * 0.55;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
    } else {
      ctx.fillStyle = 'rgba(130, 158, 204, 0.34)';
    }

    ctx.beginPath();
    ctx.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  pulledEl.textContent = String(pulledCount).padStart(3, '0');
  coordsEl.textContent = pointer.active ? `${Math.round(fx)} × ${Math.round(fy)}` : 'IDLE';
}

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.enteredAt = performance.now() / 1000;
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
});

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(buildGrid).observe(stage);
buildGrid();

// Draw initial calm grid immediately
let lastSec = performance.now() / 1000;
render(lastSec, 0.016);

function frame(nowMs) {
  const nowSec = nowMs / 1000;
  const dt = Math.min(0.06, Math.max(0.001, nowSec - lastSec));
  lastSec = nowSec;
  render(nowSec, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
