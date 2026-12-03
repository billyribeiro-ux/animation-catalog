/**
 * Grid arrow vortex.
 *
 * Aligns a 10x6 matrix of minimal architectural arrows tangentially around the moving
 * pointer to form a living swirling vortex, tinting and scaling vectors near the eye.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10; // columns in the arrow matrix
const ROWS = 6; // rows in the arrow matrix
const SWIRL_BIAS = 0.22; // inward spiral angle in radians added to the pure tangent
const VORTEX_RADIUS = 380; // px distance over which vortex intensity and tint peak
const ARROW_LEN = 34; // base length of each minimal arrow in px
const TURN_SPEED = 0.18; // angular smoothing factor per 60fps tick
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let lastTime = performance.now();

const pointer = { x: 0, y: 0, sx: 0, sy: 0, active: false };
const arrows = [];

function buildGrid() {
  const padX = width * 0.085;
  const padTop = height * 0.21;
  const padBottom = height * 0.13;
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBottom;

  if (arrows.length === 0) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        arrows.push({ r, c, x: 0, y: 0, angle: 0, heat: 0 });
      }
    }
  }

  for (const a of arrows) {
    a.x = padX + (a.c / (COLS - 1)) * usableW;
    a.y = padTop + (a.r / (ROWS - 1)) * usableH;
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildGrid();
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.sx = pointer.x;
    pointer.sy = pointer.y;
    pointer.active = true;
  }
  readout.textContent = `VORTEX CORE · ${Math.round(pointer.x)} , ${Math.round(pointer.y)}`;
});

function shortestAngleDiff(from, to) {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function drawArrow(x, y, angle, length, heat) {
  const half = length * 0.5;
  const head = Math.max(6.5, length * 0.24);

  // Blend from deep ink (#191c24) to electric cobalt (#1e56f0) near the vortex core
  const r = Math.round(25 + (30 - 25) * heat);
  const g = Math.round(28 + (86 - 28) * heat);
  const b = Math.round(36 + (240 - 36) * heat);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.lineWidth = 1.7 + heat * 1.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.lineTo(half, 0);
  ctx.moveTo(half - head, -head * 0.62);
  ctx.lineTo(half, 0);
  ctx.lineTo(half - head, head * 0.62);
  ctx.stroke();
  ctx.restore();
}

function render(now) {
  const dt = Math.min(0.18, (now - lastTime) / 1000);
  lastTime = now;
  const tSec = now / 1000;
  const blend = 1 - Math.pow(1 - TURN_SPEED, dt * 60);

  if (pointer.active) {
    pointer.sx += (pointer.x - pointer.sx) * blend;
    pointer.sy += (pointer.y - pointer.sy) * blend;
  }

  ctx.clearRect(0, 0, width, height);

  // Draw subtle swirling rings around the active vortex eye
  if (pointer.active) {
    ctx.save();
    ctx.translate(pointer.sx, pointer.sy);
    ctx.rotate(tSec * 0.65);
    ctx.strokeStyle = 'rgba(30, 86, 240, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([8, 12]);
    for (const rad of [46, 118, 198]) {
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#1e56f0';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Update and draw all 60 arrows
  for (const a of arrows) {
    let targetAngle = 0;
    let targetHeat = 0;

    if (pointer.active) {
      const dx = a.x - pointer.sx;
      const dy = a.y - pointer.sy;
      const dist = Math.hypot(dx, dy);
      const radial = Math.atan2(dy, dx);
      // Tangential orientation + gentle inward spiral creates a swirling vortex
      const proximity = Math.max(0, 1 - dist / VORTEX_RADIUS);
      targetAngle = radial + Math.PI / 2 + SWIRL_BIAS * (0.4 + 0.6 * proximity) + Math.sin(tSec * 2.2 - dist * 0.015) * 0.06;
      targetHeat = Math.pow(proximity, 1.35);
    }

    a.angle += shortestAngleDiff(a.angle, targetAngle) * blend;
    a.heat += (targetHeat - a.heat) * blend;

    const len = ARROW_LEN * (0.94 + a.heat * 0.36);
    drawArrow(a.x, a.y, a.angle, len, a.heat);
  }

  requestAnimationFrame(render);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(render);
