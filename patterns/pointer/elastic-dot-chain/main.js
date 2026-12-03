/**
 * Elastic dot chain.
 *
 * Couples eight glowing nodes into a damped spring chain chasing the pointer. Connecting
 * line segments visually respond to stretch tension by tightening in width and shifting
 * from electric cyan toward luminous violet-white as strain rises.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 8; // number of glowing dots in the spring chain
const REST_LEN = 36; // px equilibrium spacing between consecutive dots
const HEAD_STIFFNESS = 68; // spring pull of the leading dot toward the pointer
const LINK_STIFFNESS = 92; // inter-node spring stiffness along the chain
const DAMPING = 0.8; // velocity damping per 60fps step
const MAX_RADIUS = 13; // px radius of the leading dot
const MIN_RADIUS = 5.5; // px radius of the trailing tail dot
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tensionEl = document.querySelector('[data-tension]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let lastTime = performance.now();

const pointer = { x: 0, y: 0, active: false };
const nodes = [];

// Pre-render a soft luminous glow sprite once to avoid per-frame gradient allocations
function makeGlowSprite(rgb) {
  const s = 96;
  const off = document.createElement('canvas');
  off.width = s;
  off.height = s;
  const octx = off.getContext('2d');
  const g = octx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, `rgba(${rgb}, 0.95)`);
  g.addColorStop(0.28, `rgba(${rgb}, 0.42)`);
  g.addColorStop(0.65, `rgba(${rgb}, 0.1)`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  octx.fillStyle = g;
  octx.fillRect(0, 0, s, s);
  return off;
}

const cyanGlow = makeGlowSprite('84, 232, 255');
const violetGlow = makeGlowSprite('176, 126, 255');

function initChain() {
  nodes.length = 0;
  // Rest in an inviting graceful curve in the upper-right quadrant before pointer enters
  const startX = width * 0.62;
  const startY = height * 0.34;
  for (let i = 0; i < NODE_COUNT; i++) {
    const t = i / (NODE_COUNT - 1);
    const x = startX + i * (REST_LEN * 0.92);
    const y = startY + Math.sin(t * Math.PI * 1.1) * 52 + i * 10;
    nodes.push({
      x,
      y,
      vx: 0,
      vy: 0,
      r: MAX_RADIUS + (MIN_RADIUS - MAX_RADIUS) * t,
      t,
    });
  }
  pointer.x = startX;
  pointer.y = startY;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (nodes.length === 0) {
    initChain();
  }
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

function stepPhysics(dt, timeSec) {
  const substeps = Math.min(8, Math.max(1, Math.ceil(dt / 0.016)));
  const h = dt / substeps;

  for (let s = 0; s < substeps; s++) {
    const head = nodes[0];
    const targetX = pointer.active ? pointer.x : width * 0.62 + Math.cos(timeSec * 1.1) * 18;
    const targetY = pointer.active ? pointer.y : height * 0.34 + Math.sin(timeSec * 1.4) * 16;

    head.vx += (targetX - head.x) * HEAD_STIFFNESS * h;
    head.vy += (targetY - head.y) * HEAD_STIFFNESS * h;

    // Coupled spring links along the 8-node spine
    for (let i = 1; i < nodes.length; i++) {
      const prev = nodes[i - 1];
      const curr = nodes[i];
      const dx = prev.x - curr.x;
      const dy = prev.y - curr.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const stretch = dist - REST_LEN;
      const nx = dx / dist;
      const ny = dy / dist;

      // Primary forward pull + subtle reciprocal tug for organic wave whip
      const force = stretch * LINK_STIFFNESS * h;
      curr.vx += nx * force;
      curr.vy += ny * force;
      if (i > 1) {
        prev.vx -= nx * force * 0.22;
        prev.vy -= ny * force * 0.22;
      }
    }

    const damp = Math.pow(DAMPING, h * 60);
    for (const n of nodes) {
      n.vx *= damp;
      n.vy *= damp;
      n.x += n.vx * h;
      n.y += n.vy * h;
    }
  }
}

function render(now) {
  const dt = Math.min(0.18, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now / 1000;

  stepPhysics(dt, timeSec);

  ctx.clearRect(0, 0, width, height);

  // Subtle coordinate crosshair at active pointer target
  if (pointer.active) {
    ctx.strokeStyle = 'rgba(94, 230, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 24, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw elastic tension links between consecutive dots
  let peakTension = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const strain = Math.max(0, Math.min(1, (dist - REST_LEN * 0.85) / (REST_LEN * 2.1)));
    if (strain > peakTension) peakTension = strain;

    // Color shifts from electric cyan toward violet-white as line tension climbs
    const r = Math.round(92 + 128 * strain);
    const g = Math.round(230 - 65 * strain + 40 * strain * strain);
    const bl = 255;

    // Outer tension halo
    ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(0.22 + 0.34 * strain).toFixed(3)})`;
    ctx.lineWidth = 8 - strain * 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // Crisp inner taut filament
    ctx.strokeStyle = `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 35)}, 255, ${(0.72 + 0.28 * strain).toFixed(3)})`;
    ctx.lineWidth = 2.6 - strain * 0.9;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Draw the 8 glowing dots from tail to head
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    const sprite = i % 2 === 0 ? cyanGlow : violetGlow;
    const glowSize = n.r * 6.4;
    ctx.drawImage(sprite, n.x - glowSize / 2, n.y - glowSize / 2, glowSize, glowSize);

    // Outer translucent ring
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? '#bff7ff' : i % 2 === 0 ? '#69eaff' : '#bc94ff';
    ctx.fill();

    // Bright specular white core
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  tensionEl.textContent = `LINE TENSION · ${(peakTension * 4.8).toFixed(2)} N`;
  requestAnimationFrame(render);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(render);
