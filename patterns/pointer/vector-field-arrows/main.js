/**
 * Vector Field Arrows.
 *
 * A clean architectural lattice of directional arrows rotates smoothly via shortest-angle
 * exponential damping toward the pointer position, scaling and tinting inside a soft
 * proximity radius.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SPACING = 62; // px between lattice centers
const ARROW_LENGTH = 26; // base arrow shaft length in px
const SMOOTHING = 10; // angular tracking responsiveness (higher = snappier)
const INFLUENCE_RADIUS = 270; // px around pointer that boosts scale and color
const REST_ANGLE = -Math.PI * 0.22; // calm diagonal flow angle before interaction
const INK_RGB = [24, 24, 27];
const ACCENT_RGB = [217, 72, 30];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const coordsEl = document.querySelector('[data-coords]');
const bearingEl = document.querySelector('[data-bearing]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let arrows = [];

const pointer = {
  x: 0,
  y: 0,
  active: false,
  strength: 0,
};

function shortestAngleDiff(current, target) {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function buildGrid() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const marginX = Math.max(48, width * 0.05);
  const topPad = Math.max(122, height * 0.18);
  const bottomPad = Math.max(76, height * 0.12);
  const usableW = Math.max(GRID_SPACING, width - marginX * 2);
  const usableH = Math.max(GRID_SPACING, height - topPad - bottomPad);
  const cols = Math.max(4, Math.floor(usableW / GRID_SPACING) + 1);
  const rows = Math.max(3, Math.floor(usableH / GRID_SPACING) + 1);
  const stepX = cols > 1 ? usableW / (cols - 1) : 0;
  const stepY = rows > 1 ? usableH / (rows - 1) : 0;

  arrows = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = marginX + c * stepX;
      const y = topPad + r * stepY;
      const wave = REST_ANGLE + Math.sin(c * 0.35 + r * 0.45) * 0.28;
      arrows.push({
        x,
        y,
        restAngle: wave,
        angle: wave,
        heat: 0,
      });
    }
  }
  countEl.textContent = String(arrows.length).padStart(3, '0');
}

function updatePointer(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  pointer.x = clientX - rect.left;
  pointer.y = clientY - rect.top;
  pointer.active = true;

  coordsEl.textContent = `${String(Math.round(pointer.x)).padStart(4, '0')} · ${String(Math.round(pointer.y)).padStart(3, '0')}`;
  const deg = Math.round(((Math.atan2(pointer.y - height / 2, pointer.x - width / 2) * 180) / Math.PI + 360) % 360);
  bearingEl.textContent = `${String(deg).padStart(3, '0')}°`;
}

stage.addEventListener('pointermove', (event) => updatePointer(event.clientX, event.clientY));
stage.addEventListener('pointerenter', (event) => updatePointer(event.clientX, event.clientY));
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  coordsEl.textContent = 'RESTING';
});

function render(dt, now) {
  const blend = 1 - Math.exp(-SMOOTHING * dt);
  pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * Math.min(1, dt * 8);

  ctx.clearRect(0, 0, width, height);

  // Faint coordinate hairlines through active focus
  if (pointer.strength > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(217, 72, 30, ${0.14 * pointer.strength})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(pointer.x, 0);
    ctx.lineTo(pointer.x, height);
    ctx.moveTo(0, pointer.y);
    ctx.lineTo(width, pointer.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Influence horizon ring
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, INFLUENCE_RADIUS * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(217, 72, 30, ${0.22 * pointer.strength})`;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(217, 72, 30, ${0.85 * pointer.strength})`;
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    let targetAngle = a.restAngle + Math.sin(now * 0.9 + a.x * 0.008) * 0.06;
    let targetHeat = 0;

    if (pointer.active) {
      const dx = pointer.x - a.x;
      const dy = pointer.y - a.y;
      const dist = Math.hypot(dx, dy);
      targetAngle = Math.atan2(dy, dx);
      targetHeat = Math.max(0, 1 - dist / INFLUENCE_RADIUS);
      targetHeat = targetHeat * targetHeat;
    }

    a.angle += shortestAngleDiff(a.angle, targetAngle) * blend;
    a.heat += (targetHeat - a.heat) * blend;

    const scale = 0.88 + a.heat * 0.42;
    const halfLen = (ARROW_LENGTH * scale) * 0.5;
    const headLen = 7.5 * scale;
    const r = Math.round(INK_RGB[0] + (ACCENT_RGB[0] - INK_RGB[0]) * a.heat);
    const g = Math.round(INK_RGB[1] + (ACCENT_RGB[1] - INK_RGB[1]) * a.heat);
    const b = Math.round(INK_RGB[2] + (ACCENT_RGB[2] - INK_RGB[2]) * a.heat);
    const alpha = 0.34 + a.heat * 0.66;

    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    ctx.lineWidth = 1.45 + a.heat * 1.15;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(-halfLen, 0);
    ctx.lineTo(halfLen, 0);
    ctx.moveTo(halfLen - headLen, -headLen * 0.58);
    ctx.lineTo(halfLen, 0);
    ctx.lineTo(halfLen - headLen, headLen * 0.58);
    ctx.stroke();
    ctx.restore();
  }
}

new ResizeObserver(() => {
  buildGrid();
  render(0.016, performance.now() / 1000);
}).observe(stage);

buildGrid();
render(0.016, 0);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
