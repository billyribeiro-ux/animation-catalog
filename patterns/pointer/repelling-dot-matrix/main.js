/**
 * Repelling dot matrix.
 *
 * Builds an even lattice of spring-anchored points across the viewport. Inside REPEL_RADIUS
 * the pointer pushes dots smoothly outward while hairline anchor ticks and a cobalt color
 * shift reveal each dot's elastic displacement from home.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 30; // px pitch between neighboring dots in the lattice
const BASE_RADIUS = 2.6; // resting dot radius in pixels
const MAX_RADIUS = 5.4; // enlarged dot radius at peak displacement
const REPEL_RADIUS = 185; // px radius of the pointer repulsion field
const REPEL_FORCE = 88; // maximum outward push displacement in pixels
const STIFFNESS = 140; // elastic return spring stiffness
const DAMPING = 14; // harmonic damping for crisp spring-back
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let dots = [];
const pointer = { x: -9999, y: -9999, active: false };

function buildGrid() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cols = Math.floor(width / SPACING);
  const rows = Math.floor(height / SPACING);
  const offsetX = (width - (cols - 1) * SPACING) * 0.5;
  const offsetY = (height - (rows - 1) * SPACING) * 0.5;

  dots = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const hx = offsetX + col * SPACING;
      const hy = offsetY + row * SPACING;
      dots.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0 });
    }
  }
}

buildGrid();
window.addEventListener('resize', buildGrid);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let lastTime = performance.now();

function frame(now) {
  const elapsed = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const steps = Math.max(1, Math.ceil(elapsed / 0.016));
  const dt = elapsed / steps;

  ctx.clearRect(0, 0, width, height);

  // Subtle field boundary halo around the active pointer.
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, REPEL_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(27, 75, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  let displacedCount = 0;

  // Draw tether hairlines first so dots sit cleanly on top.
  ctx.beginPath();
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    let goalX = dot.hx;
    let goalY = dot.hy;

    if (pointer.active) {
      const dx = dot.hx - pointer.x;
      const dy = dot.hy - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < REPEL_RADIUS) {
        const safe = Math.max(dist, 0.001);
        const t = 1 - dist / REPEL_RADIUS;
        const push = t * t * (3 - 2 * t) * REPEL_FORCE;
        goalX = dot.hx + (dx / safe) * push;
        goalY = dot.hy + (dy / safe) * push;
      }
    }

    for (let s = 0; s < steps; s++) {
      const ax = (goalX - dot.x) * STIFFNESS - dot.vx * DAMPING;
      const ay = (goalY - dot.y) * STIFFNESS - dot.vy * DAMPING;
      dot.vx += ax * dt;
      dot.vy += ay * dt;
      dot.x += dot.vx * dt;
      dot.y += dot.vy * dt;
    }

    const disp = Math.hypot(dot.x - dot.hx, dot.y - dot.hy);
    dot.disp = disp;
    if (disp > 3) {
      displacedCount++;
      ctx.moveTo(dot.hx, dot.hy);
      ctx.lineTo(dot.x, dot.y);
    }
  }
  ctx.strokeStyle = 'rgba(27, 75, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Draw resting dots in one batched path, and displaced cobalt dots individually for size/color.
  ctx.beginPath();
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    if (dot.disp <= 2.5) {
      ctx.moveTo(dot.x + BASE_RADIUS, dot.y);
      ctx.arc(dot.x, dot.y, BASE_RADIUS, 0, Math.PI * 2);
    }
  }
  ctx.fillStyle = '#1c1f26';
  ctx.fill();

  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    if (dot.disp > 2.5) {
      const ratio = Math.min(1, dot.disp / (REPEL_FORCE * 0.72));
      const r = BASE_RADIUS + (MAX_RADIUS - BASE_RADIUS) * ratio;
      const red = Math.round(28 + (27 - 28) * ratio);
      const green = Math.round(31 + (75 - 31) * ratio);
      const blue = Math.round(38 + (255 - 38) * ratio);
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      ctx.fill();
    }
  }

  readout.textContent = `DISPLACED ${String(displacedCount).padStart(3, '0')} NODES`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
