/**
 * Spring mesh: a grid of nodes joined by ruled lines, every node a damped spring. The
 * pointer is a weight pressing the sheet down with a Gaussian falloff; nodes sag toward it
 * and keep wobbling after it moves on. Physics integrates in fixed sub-steps so slow
 * renderers wobble at the same rate as fast ones.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 30; // px between mesh nodes
const RADIUS = 205; // px reach of the pressed weight
const SAG = 44; // deepest sag in px under the weight
const STIFF = 110; // spring constant, 1/s^2
const DAMP = 7.5; // damping, 1/s
const FOLLOW = 10; // how fast the weight follows the cursor
const WANDER_AFTER = 1600; // ms of stillness before the weight wanders on its own
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered soft shadow under the weight: no gradients inside the frame loop.
const sprite = document.createElement('canvas');
sprite.width = 220;
sprite.height = 220;
{
  const sctx = sprite.getContext('2d');
  const grad = sctx.createRadialGradient(110, 110, 0, 110, 110, 110);
  grad.addColorStop(0, 'rgba(209, 74, 42, 0.3)');
  grad.addColorStop(0.45, 'rgba(209, 74, 42, 0.12)');
  grad.addColorStop(1, 'rgba(209, 74, 42, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 220, 220);
}

let cols = 1;
let rows = 1;
let off = new Float32Array(1);
let vel = new Float32Array(1);
let width = 1;
let height = 1;
let targetX = window.innerWidth / 2;
let targetY = window.innerHeight / 2;
let pointerX = targetX;
let pointerY = targetY;
let lastMove = -1e9;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(width / SPACING) + 1;
  rows = Math.ceil(height / SPACING) + 1;
  off = new Float32Array(cols * rows);
  vel = new Float32Array(cols * rows);
}

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
  lastMove = performance.now();
});
window.addEventListener('resize', layout);

let last = performance.now();
let lastText = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  let goalX = targetX;
  let goalY = targetY;
  let speed = FOLLOW;
  if (now - lastMove > WANDER_AFTER) {
    goalX = width * (0.5 + 0.32 * Math.sin(now * 0.00047));
    goalY = height * (0.44 + 0.28 * Math.sin(now * 0.00071 + 1.2));
    speed = 2.2;
  }
  const pk = 1 - Math.exp(-speed * dt);
  pointerX += (goalX - pointerX) * pk;
  pointerY += (goalY - pointerY) * pk;

  const steps = Math.max(1, Math.ceil(dt / 0.008));
  const sdt = dt / steps;
  const radius2 = RADIUS * RADIUS;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < off.length; i++) {
      const bx = (i % cols) * SPACING;
      const by = ((i / cols) | 0) * SPACING;
      const dx = bx - pointerX;
      const dy = by - pointerY;
      const target = SAG * Math.exp(-((dx * dx + dy * dy) / radius2));
      const a = STIFF * (target - off[i]) - DAMP * vel[i];
      vel[i] += a * sdt;
      off[i] += vel[i] * sdt;
    }
  }

  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(43, 54, 66, 0.56)';
  ctx.lineWidth = 1;
  for (let j = 0; j < rows; j++) {
    ctx.beginPath();
    for (let i = 0; i < cols; i++) {
      const x = i * SPACING;
      const y = j * SPACING + off[j * cols + i];
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < cols; i++) {
    ctx.beginPath();
    for (let j = 0; j < rows; j++) {
      const x = i * SPACING;
      const y = j * SPACING + off[j * cols + i];
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(191, 60, 30, 0.85)';
  let maxDeflection = 0;
  for (let i = 0; i < off.length; i++) {
    const o = off[i];
    if (o > 1.2) ctx.fillRect((i % cols) * SPACING - 1.5, ((i / cols) | 0) * SPACING + o - 1.5, 3, 3);
    if (o > maxDeflection) maxDeflection = o;
  }
  ctx.drawImage(sprite, pointerX - 110, pointerY - 110);
  ctx.fillStyle = '#c24a2a';
  ctx.beginPath();
  ctx.arc(pointerX, pointerY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 230, 0.85)';
  ctx.beginPath();
  ctx.arc(pointerX - 3, pointerY - 3, 2.6, 0, Math.PI * 2);
  ctx.fill();

  const text = `deflection ${String(Math.round(maxDeflection)).padStart(3, '0')} px`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }
  requestAnimationFrame(frame);
}

layout();
if (!reduced) requestAnimationFrame(frame);
