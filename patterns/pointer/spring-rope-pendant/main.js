/**
 * Spring Rope Pendant: a multi-segment Verlet rope hangs from the pointer anchor and
 * carries a glowing faceted geometric pendant that swings naturally with gravity and inertia.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 15; // number of Verlet links along the cord
const SEGMENT_LENGTH = 9.8; // px rest length of each cord link
const GRAVITY = 2100; // px/s^2 downward pull on the cord and pendant
const DAMPING = 0.988; // per-substep velocity retention
const CONSTRAINT_ITERS = 12; // relaxation passes per substep for an inextensible cord
const PENDANT_SIZE = 28; // px half-height of the glowing geometric diamond pendant
const ANCHOR_LERP = 16; // exponential speed at which the pin tracks the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const speedEl = document.querySelector('[data-speed]');
const nodesEl = document.querySelector('[data-nodes]');
nodesEl.textContent = String(SEGMENTS);

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-render the warm amber glow sprite once to avoid allocating gradients in the render loop.
const glowSize = 260;
const glowCanvas = document.createElement('canvas');
glowCanvas.width = glowSize;
glowCanvas.height = glowSize;
const gctx = glowCanvas.getContext('2d');
const radial = gctx.createRadialGradient(glowSize / 2, glowSize / 2, 4, glowSize / 2, glowSize / 2, glowSize / 2);
radial.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
radial.addColorStop(0.22, 'rgba(255, 184, 77, 0.55)');
radial.addColorStop(0.55, 'rgba(232, 126, 38, 0.16)');
radial.addColorStop(1, 'rgba(232, 126, 38, 0)');
gctx.fillStyle = radial;
gctx.fillRect(0, 0, glowSize, glowSize);

const nodes = Array.from({ length: SEGMENTS + 1 }, () => ({ x: 0, y: 0, ox: 0, oy: 0 }));
const target = { x: 0, y: 0 };
const anchor = { x: 0, y: 0 };
let pointerActive = false;

function initRope(ax, ay, initialSwingX = 0) {
  anchor.x = ax;
  anchor.y = ay;
  target.x = ax;
  target.y = ay;
  for (let i = 0; i < nodes.length; i++) {
    const t = i / SEGMENTS;
    const x = ax + initialSwingX * t * t;
    const y = ay + i * SEGMENT_LENGTH;
    nodes[i].x = x;
    nodes[i].y = y;
    nodes[i].ox = x - initialSwingX * 0.014 * t;
    nodes[i].oy = y;
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointerActive) {
    initRope(width * 0.72, height * 0.18, 52);
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
  pointerActive = true;
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
  target.x = width * 0.72;
  target.y = height * 0.18;
});

const FIXED_DT = 1 / 120;
let accumulator = 0;

function stepPhysics(dt) {
  const blend = 1 - Math.exp(-ANCHOR_LERP * dt);
  anchor.x += (target.x - anchor.x) * blend;
  anchor.y += (target.y - anchor.y) * blend;

  nodes[0].x = anchor.x;
  nodes[0].y = anchor.y;
  nodes[0].ox = anchor.x;
  nodes[0].oy = anchor.y;

  const gStep = GRAVITY * dt * dt;
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const vx = (n.x - n.ox) * DAMPING;
    const vy = (n.y - n.oy) * DAMPING;
    n.ox = n.x;
    n.oy = n.y;
    const massBoost = i === nodes.length - 1 ? 1.45 : 1;
    n.x += vx;
    n.y += vy + gStep * massBoost;
  }

  for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
    nodes[0].x = anchor.x;
    nodes[0].y = anchor.y;
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - SEGMENT_LENGTH) / dist;
      if (i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        const half = diff * 0.5;
        a.x += dx * half;
        a.y += dy * half;
        b.x -= dx * half;
        b.y -= dy * half;
      }
    }
  }
}

function render(nowSec) {
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural arcs behind the pendulum for spatial reference.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, SEGMENTS * SEGMENT_LENGTH, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(anchor.x, anchor.y + SEGMENTS * SEGMENT_LENGTH + 44);
  ctx.stroke();
  ctx.restore();

  const tail = nodes[nodes.length - 1];
  const prev = nodes[nodes.length - 2];
  const tangent = Math.atan2(tail.y - prev.y, tail.x - prev.x);

  // Warm glow halo behind the pendant.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 1 + 0.06 * Math.sin(nowSec * 3.4);
  const gHalf = (glowSize * 0.62) * pulse;
  ctx.drawImage(glowCanvas, tail.x - gHalf, tail.y - gHalf, gHalf * 2, gHalf * 2);
  ctx.restore();

  // Cord body: smooth quadratic curve through the Verlet nodes.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);
  for (let i = 1; i < nodes.length - 1; i++) {
    const mx = (nodes[i].x + nodes[i + 1].x) * 0.5;
    const my = (nodes[i].y + nodes[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
  }
  ctx.lineTo(tail.x, tail.y);
  ctx.strokeStyle = 'rgba(255, 206, 132, 0.22)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#e7cfa6';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Small metallic beads along every 3rd node to reveal segment articulation.
  ctx.fillStyle = '#ffcb7d';
  for (let i = 3; i < nodes.length - 1; i += 3) {
    ctx.beginPath();
    ctx.arc(nodes[i].x, nodes[i].y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Anchor pin ring at the pointer.
  ctx.strokeStyle = 'rgba(255, 203, 125, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Faceted geometric diamond pendant aligned to the cord's exit tangent.
  ctx.save();
  ctx.translate(tail.x, tail.y);
  ctx.rotate(tangent - Math.PI / 2);

  const s = PENDANT_SIZE;
  const w = s * 0.58;

  // Top bezel clasp.
  ctx.strokeStyle = '#ffd592';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.stroke();

  // Left luminous facet.
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(-w, s * 0.88);
  ctx.lineTo(0, s * 1.92);
  ctx.closePath();
  ctx.fillStyle = '#ffd584';
  ctx.fill();

  // Right warm-amber facet.
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(w, s * 0.88);
  ctx.lineTo(0, s * 1.92);
  ctx.closePath();
  ctx.fillStyle = '#d9822b';
  ctx.fill();

  // Inner bright core diamond.
  ctx.beginPath();
  ctx.moveTo(0, s * 0.42);
  ctx.lineTo(w * 0.42, s * 0.88);
  ctx.lineTo(0, s * 1.38);
  ctx.lineTo(-w * 0.42, s * 0.88);
  ctx.closePath();
  ctx.fillStyle = '#fff8e7';
  ctx.fill();

  // Crisp outer rim stroke.
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(w, s * 0.88);
  ctx.lineTo(0, s * 1.92);
  ctx.lineTo(-w, s * 0.88);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Live swing telemetry.
  const swingRad = Math.atan2(tail.x - anchor.x, tail.y - anchor.y);
  const swingDeg = (swingRad * 180) / Math.PI;
  const speed = Math.round(Math.hypot(tail.x - tail.ox, tail.y - tail.oy) / FIXED_DT);
  angleEl.textContent = `${swingDeg >= 0 ? '+' : '-'}${Math.abs(swingDeg).toFixed(1).padStart(4, '0')}°`;
  speedEl.textContent = `${String(Math.min(9999, speed)).padStart(3, '0')} px/s`;
}

new ResizeObserver(resize).observe(stage);
resize();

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
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
