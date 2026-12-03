/**
 * Elastic pendulum cursor.
 * A heavy glowing bob is attached to the pointer anchor via a damped harmonic spring with
 * gentle downward gravity, so it lags behind motion, stretches a luminous tether cord, and
 * swings smoothly on sudden stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING_STIFFNESS = 44; // restoring force constant (1/s^2)
const DAMPING = 2.9; // underdamped friction so sudden stops oscillate cleanly
const GRAVITY_SAG = 2100; // downward acceleration giving natural resting hang (~48px)
const BOB_RADIUS = 20; // radius in px of the heavy glowing bob
const TRAIL_POINTS = 28; // stored bob samples for the glowing swing arc
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const stretchEl = document.querySelector('[data-stretch]');
const speedEl = document.querySelector('[data-speed]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-render the bob's radial glow sprite once to avoid creating gradients inside the frame loop.
const glowSize = 180;
const glowCanvas = document.createElement('canvas');
glowCanvas.width = glowSize;
glowCanvas.height = glowSize;
const glowCtx = glowCanvas.getContext('2d');
const glowGrad = glowCtx.createRadialGradient(
  glowSize / 2,
  glowSize / 2,
  4,
  glowSize / 2,
  glowSize / 2,
  glowSize / 2,
);
glowGrad.addColorStop(0, 'rgba(255, 224, 152, 0.72)');
glowGrad.addColorStop(0.28, 'rgba(255, 166, 52, 0.38)');
glowGrad.addColorStop(0.65, 'rgba(255, 118, 28, 0.1)');
glowGrad.addColorStop(1, 'rgba(255, 118, 28, 0)');
glowCtx.fillStyle = glowGrad;
glowCtx.fillRect(0, 0, glowSize, glowSize);

let width = 1;
let height = 1;
let anchorX = 0;
let anchorY = 0;
let bobX = 0;
let bobY = 0;
let velX = 0;
let velY = 0;
let hasMoved = false;
const trail = [];

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (!hasMoved) {
    anchorX = width * 0.7;
    anchorY = height * 0.36;
    bobX = anchorX;
    bobY = anchorY + GRAVITY_SAG / SPRING_STIFFNESS;
    velX = 0;
    velY = 0;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  anchorX = event.clientX - rect.left;
  anchorY = event.clientY - rect.top;
  hasMoved = true;
});

function stepSpring(dt) {
  const ax = (anchorX - bobX) * SPRING_STIFFNESS - velX * DAMPING;
  const ay = (anchorY - bobY) * SPRING_STIFFNESS + GRAVITY_SAG - velY * DAMPING;
  velX += ax * dt;
  velY += ay * dt;
  bobX += velX * dt;
  bobY += velY * dt;
}

function drawSpringCord(x0, y0, x1, y1, stretch) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  // Draw a subtle helical coil near the middle of the elastic tether, straightening under high tension.
  const coils = 10;
  const amp = Math.max(2.5, Math.min(9, 10.5 - stretch * 0.025));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft outer glow of the spring filament.
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < coils * 2; i++) {
    const t = i / (coils * 2);
    const envelope = Math.sin(t * Math.PI);
    const side = i % 2 === 0 ? 1 : -1;
    const offset = side * amp * envelope;
    ctx.lineTo(x0 + dx * t + nx * offset, y0 + dy * t + ny * offset);
  }
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = 'rgba(255, 176, 59, 0.25)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Crisp core spring line.
  ctx.strokeStyle = 'rgba(255, 224, 168, 0.88)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, width, height);

  const stretch = Math.hypot(bobX - anchorX, bobY - anchorY);
  const speed = Math.hypot(velX, velY);

  // Subtle calibration arc centered on the pointer anchor showing swing radius.
  ctx.save();
  ctx.setLineDash([3, 7]);
  ctx.strokeStyle = 'rgba(255, 196, 108, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, Math.max(36, stretch), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Motion trail behind the swinging bob.
  if (trail.length > 1) {
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.strokeStyle = `rgba(255, 176, 59, ${(t * 0.42).toFixed(3)})`;
      ctx.lineWidth = 1 + t * 5.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // Visible spring cord from pointer anchor to heavy bob.
  drawSpringCord(anchorX, anchorY, bobX, bobY, stretch);

  // Pointer anchor node.
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 226, 175, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb03b';
  ctx.fill();

  // Heavy glowing bob (pre-rendered bloom + metallic warm sphere).
  const halo = glowSize * (0.95 + Math.min(0.4, speed / 1200));
  ctx.drawImage(glowCanvas, bobX - halo / 2, bobY - halo / 2, halo, halo);

  ctx.beginPath();
  ctx.arc(bobX, bobY, BOB_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb03b';
  ctx.fill();

  // Inner hot specular core for perceived mass.
  ctx.beginPath();
  ctx.arc(bobX - BOB_RADIUS * 0.28, bobY - BOB_RADIUS * 0.28, BOB_RADIUS * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3d6';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(bobX, bobY, BOB_RADIUS + 4, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 224, 152, 0.36)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  stretchEl.textContent = `${String(Math.round(stretch)).padStart(3, '0')}px`;
  speedEl.textContent = `${String(Math.round(speed)).padStart(3, '0')}px/s`;
}

new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0, (now - prevTime) / 1000));
  prevTime = now;

  // Sub-step physics in small increments for unconditional spring stability.
  let remaining = elapsed;
  while (remaining > 0.0001) {
    const step = Math.min(0.01, remaining);
    stepSpring(step);
    remaining -= step;
  }

  trail.push({ x: bobX, y: bobY });
  if (trail.length > TRAIL_POINTS) trail.shift();

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
