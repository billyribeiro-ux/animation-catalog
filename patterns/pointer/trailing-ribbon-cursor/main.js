/**
 * Trailing ribbon cursor.
 *
 * A chain of nodes follows the pointer via a spring-damped cascade so the ribbon curves
 * smoothly behind every gesture. Instantaneous speed modulates both the tapered half-width
 * and the warm-to-electric color gradient along the body.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 36; // segments making up the ribbon spine
const FOLLOW_RATE = 0.34; // how tightly each node tracks the one ahead
const MIN_WIDTH = 10; // base half-width at rest (px)
const MAX_WIDTH = 34; // peak half-width at high pointer speed (px)
const SPEED_SCALE = 1400; // px/s corresponding to peak width and hue shift
const IDLE_SWAY = 7; // subtle wave amplitude keeping the ribbon alive while resting
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, prevX: 0, prevY: 0, active: false, speed: 0, smoothSpeed: 0 };

const nodes = Array.from({ length: NODE_COUNT }, () => ({ x: 0, y: 0, speed: 0 }));

function seedIdleRibbon() {
  // Position a resting subtle ribbon arc at the right margin before the first pointer move.
  const cx = width * 0.82;
  const cy = height * 0.24;
  for (let i = 0; i < NODE_COUNT; i++) {
    const t = i / (NODE_COUNT - 1);
    nodes[i].x = cx + Math.sin(t * 2.2) * 34 + t * 55;
    nodes[i].y = cy - t * 90;
    nodes[i].speed = 0.22 * (1 - t);
  }
  pointer.x = nodes[0].x;
  pointer.y = nodes[0].y;
  pointer.prevX = pointer.x;
  pointer.prevY = pointer.y;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.active) seedIdleRibbon();
}

resize();
window.addEventListener('resize', resize);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = event.clientX - rect.left;
  const ny = event.clientY - rect.top;
  if (!pointer.active) {
    // Seed trail behind the entry point so the first frame already shows a sweeping tail.
    for (let i = 0; i < NODE_COUNT; i++) {
      const t = i / (NODE_COUNT - 1);
      nodes[i].x = nx - t * 210;
      nodes[i].y = ny - t * 110 + Math.sin(t * 3.1) * 28;
      nodes[i].speed = 0.65 * (1 - t * 0.6);
    }
    pointer.prevX = nx;
    pointer.prevY = ny;
  }
  pointer.active = true;
  pointer.x = nx;
  pointer.y = ny;
});

function paletteColor(t, energy) {
  // Blend from electric cyan/violet tail to vibrant coral-amber head based on velocity.
  const r = Math.round(255 * (1 - t * 0.58) + 60 * energy * t);
  const g = Math.round(122 + 90 * (1 - t) * (1 - energy * 0.35) + 40 * t * energy);
  const b = Math.round(96 + 159 * t + 30 * energy);
  return `rgb(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)})`;
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const time = now / 1000;

  const dx = pointer.x - pointer.prevX;
  const dy = pointer.y - pointer.prevY;
  const instSpeed = Math.hypot(dx, dy) / dt;
  pointer.prevX = pointer.x;
  pointer.prevY = pointer.y;

  // Hold energy gently so the velocity swell remains clearly legible between moves.
  const targetSpeed = Math.min(1, instSpeed / SPEED_SCALE);
  const rate = targetSpeed > pointer.smoothSpeed ? 0.38 : 0.045;
  pointer.smoothSpeed += (targetSpeed - pointer.smoothSpeed) * Math.min(1, rate * dt * 60);

  // Update ribbon chain with sub-stepping for smooth curves at any frame rate.
  const substeps = Math.max(1, Math.ceil(dt / 0.016));
  const stepFactor = 1 - Math.pow(1 - FOLLOW_RATE, (dt / substeps) * 60);

  for (let s = 0; s < substeps; s++) {
    if (pointer.active) {
      nodes[0].x += (pointer.x - nodes[0].x) * Math.min(1, stepFactor * 1.45);
      nodes[0].y += (pointer.y - nodes[0].y) * Math.min(1, stepFactor * 1.45);
      nodes[0].speed = Math.max(0.28, pointer.smoothSpeed);
    } else {
      const cx = width * 0.82 + Math.cos(time * 0.9) * 24;
      const cy = height * 0.24 + Math.sin(time * 1.2) * 18;
      nodes[0].x += (cx - nodes[0].x) * stepFactor;
      nodes[0].y += (cy - nodes[0].y) * stepFactor;
      nodes[0].speed = 0.22;
    }

    for (let i = 1; i < NODE_COUNT; i++) {
      const prev = nodes[i - 1];
      const curr = nodes[i];
      // Preserve a gentle minimum spacing so the ribbon retains an expressive tail when paused.
      const sx = curr.x - prev.x;
      const sy = curr.y - prev.y;
      const segDist = Math.hypot(sx, sy);
      const minSpacing = pointer.active ? 9.5 : 4.5;
      let goalX = prev.x;
      let goalY = prev.y;
      if (segDist > 0.001) {
        goalX = prev.x + (sx / segDist) * minSpacing;
        goalY = prev.y + (sy / segDist) * minSpacing;
      } else {
        goalX = prev.x - minSpacing;
      }
      const sway = Math.sin(time * 2.6 - i * 0.32) * IDLE_SWAY * (i / NODE_COUNT) * 0.08;
      curr.x += (goalX - curr.x) * stepFactor + sway;
      curr.y += (goalY - curr.y) * stepFactor + Math.cos(time * 2.1 - i * 0.28) * IDLE_SWAY * (i / NODE_COUNT) * 0.06;
      curr.speed += (prev.speed - curr.speed) * stepFactor;
    }
  }

  ctx.clearRect(0, 0, width, height);

  // Build left and right offset hulls along the spine normals for a clean tapered polygon.
  const left = new Array(NODE_COUNT);
  const right = new Array(NODE_COUNT);

  for (let i = 0; i < NODE_COUNT; i++) {
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(NODE_COUNT - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;

    const t = i / (NODE_COUNT - 1);
    const taper = Math.pow(1 - t, 0.72) * (0.28 + 0.72 * Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5));
    const halfW = (MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * nodes[i].speed) * taper;

    left[i] = { x: nodes[i].x + nx * halfW, y: nodes[i].y + ny * halfW };
    right[i] = { x: nodes[i].x - nx * halfW, y: nodes[i].y - ny * halfW };
  }

  const head = nodes[0];
  const tail = nodes[NODE_COUNT - 1];
  const grad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
  grad.addColorStop(0, '#ff8e6e');
  grad.addColorStop(0.32, '#f0549b');
  grad.addColorStop(0.68, '#6c63ff');
  grad.addColorStop(1, 'rgba(58, 214, 255, 0.04)');

  // Soft luminous under-glow ribbon pass.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < NODE_COUNT; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = NODE_COUNT - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.92;
  ctx.fill();

  // Crisp bright spine highlight running down the ribbon center.
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);
  for (let i = 1; i < NODE_COUNT; i++) {
    ctx.lineTo(nodes[i].x, nodes[i].y);
  }
  ctx.strokeStyle = 'rgba(255, 244, 236, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Head anchor halo around the live pointer position.
  const headR = 7 + pointer.smoothSpeed * 8;
  ctx.beginPath();
  ctx.arc(head.x, head.y, headR, 0, Math.PI * 2);
  ctx.fillStyle = '#fff5ef';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(head.x, head.y, headR + 10, 0, Math.PI * 2);
  ctx.strokeStyle = paletteColor(0.15, pointer.smoothSpeed);
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.65;
  ctx.stroke();
  ctx.restore();

  const pxSpeed = Math.round(pointer.smoothSpeed * SPEED_SCALE);
  const curWidth = (MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * pointer.smoothSpeed) * 2;
  readout.innerHTML = `<span>VEL <b>${String(pxSpeed).padStart(3, '0')}</b> PX/S</span><span>WIDTH <b>${curWidth.toFixed(1)}</b> PX</span>`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
