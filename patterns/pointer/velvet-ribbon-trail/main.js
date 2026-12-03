/**
 * Velvet Ribbon Trail.
 *
 * A 30-node constrained chain trails behind the pointer and is resampled through a
 * Catmull-Rom spline with parallel-transport normal smoothing. Local curvature modulates
 * fold width like twisting satin, rendered with soft feathered translucent layers and
 * crisp specular selvedge sheen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 30; // spine control points
const SEGMENT_REST = 22; // px natural spacing between spine nodes so the ribbon drapes cleanly
const MAX_WIDTH = 52; // px peak half-width of the silk band
const SUBDIVISIONS = 4; // Catmull-Rom sub-steps per spine segment
const HEAD_FOLLOW = 12; // smoothing rate for the ribbon head
const DRIFT_AMP = 14; // px gentle ambient silk float along the tail
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const curveEl = document.querySelector('[data-curve]');
const speedEl = document.querySelector('[data-speed]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

const nodes = Array.from({ length: NODE_COUNT }, () => ({ x: 0, y: 0 }));
const target = { x: 0, y: 0, active: false };
let prevHeadX = 0;
let prevHeadY = 0;
let smoothedSpeed = 0;

function seedRibbon() {
  const startX = width * 0.74;
  const startY = height * 0.28;
  for (let i = 0; i < NODE_COUNT; i++) {
    const u = i / (NODE_COUNT - 1);
    nodes[i].x = startX - u * width * 0.34 + Math.sin(u * Math.PI * 1.5) * 68;
    nodes[i].y = startY + u * height * 0.42 - Math.sin(u * Math.PI) * 58;
  }
  target.x = nodes[0].x;
  target.y = nodes[0].y;
  prevHeadX = nodes[0].x;
  prevHeadY = nodes[0].y;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!target.active) seedRibbon();
}

resize();
new ResizeObserver(resize).observe(stage);

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  target.active = true;
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function sampleSpline() {
  const samples = [];
  for (let i = 0; i < NODE_COUNT - 1; i++) {
    const p0 = nodes[Math.max(0, i - 1)];
    const p1 = nodes[i];
    const p2 = nodes[i + 1];
    const p3 = nodes[Math.min(NODE_COUNT - 1, i + 2)];
    for (let s = 0; s < SUBDIVISIONS; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / SUBDIVISIONS));
    }
  }
  samples.push({ x: nodes[NODE_COUNT - 1].x, y: nodes[NODE_COUNT - 1].y });
  return samples;
}

function traceBand(left, right, scaleL, scaleR, samples) {
  const count = samples.length;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = samples[i].x + (left[i].x - samples[i].x) * scaleL;
    const y = samples[i].y + (left[i].y - samples[i].y) * scaleL;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = count - 1; i >= 0; i--) {
    const x = samples[i].x + (right[i].x - samples[i].x) * scaleR;
    const y = samples[i].y + (right[i].y - samples[i].y) * scaleR;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const t = now * 0.001;

  const desiredX = target.active ? target.x : width * 0.74 + Math.sin(t * 0.85) * 28;
  const desiredY = target.active ? target.y : height * 0.28 + Math.cos(t * 0.65) * 20;
  const alpha = 1 - Math.exp(-HEAD_FOLLOW * dt);
  nodes[0].x += (desiredX - nodes[0].x) * alpha;
  nodes[0].y += (desiredY - nodes[0].y) * alpha;

  const instSpeed = Math.hypot(nodes[0].x - prevHeadX, nodes[0].y - prevHeadY) / dt;
  smoothedSpeed += (instSpeed - smoothedSpeed) * (1 - Math.exp(-6 * dt));
  prevHeadX = nodes[0].x;
  prevHeadY = nodes[0].y;

  // Distance-constrained chain + Laplacian smoothing pass to avoid sharp kinks
  for (let i = 1; i < NODE_COUNT; i++) {
    const prev = nodes[i - 1];
    const cur = nodes[i];
    const u = i / (NODE_COUNT - 1);
    cur.x += Math.sin(t * 1.5 - i * 0.3) * DRIFT_AMP * dt * (0.25 + u);
    cur.y += (Math.cos(t * 1.15 - i * 0.24) * DRIFT_AMP + 8) * dt * (0.25 + u);

    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const desiredDist = SEGMENT_REST * (1 - u * 0.14);
    const pull = (dist - desiredDist) / dist;
    cur.x -= dx * pull * 0.78;
    cur.y -= dy * pull * 0.78;
  }
  for (let i = 1; i < NODE_COUNT - 1; i++) {
    nodes[i].x = nodes[i].x * 0.86 + (nodes[i - 1].x + nodes[i + 1].x) * 0.07;
    nodes[i].y = nodes[i].y * 0.86 + (nodes[i - 1].y + nodes[i + 1].y) * 0.07;
  }

  const samples = sampleSpline();
  const count = samples.length;
  const leftEdge = new Array(count);
  const rightEdge = new Array(count);
  let totalTurn = 0;

  // Smooth perpendicular normals so curves never flip or pinch
  let smoothNx = 0;
  let smoothNy = 1;

  for (let i = 0; i < count; i++) {
    const prev = samples[Math.max(0, i - 2)];
    const next = samples[Math.min(count - 1, i + 2)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    let nx = -ty / len;
    let ny = tx / len;

    if (i === 0) {
      smoothNx = nx;
      smoothNy = ny;
    } else {
      if (nx * smoothNx + ny * smoothNy < 0) {
        nx = -nx;
        ny = -ny;
      }
      smoothNx = smoothNx * 0.72 + nx * 0.28;
      smoothNy = smoothNy * 0.72 + ny * 0.28;
      const nLen = Math.hypot(smoothNx, smoothNy) || 1;
      smoothNx /= nLen;
      smoothNy /= nLen;
    }

    const pPrev = samples[Math.max(0, i - 3)];
    const pNext = samples[Math.min(count - 1, i + 3)];
    const a1 = Math.atan2(samples[i].y - pPrev.y, samples[i].x - pPrev.x);
    const a2 = Math.atan2(pNext.y - samples[i].y, pNext.x - samples[i].x);
    let dAngle = a2 - a1;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;
    totalTurn += Math.abs(dAngle);

    const u = i / (count - 1);
    const taper = Math.sin(Math.pow(u, 0.58) * Math.PI);
    const twist = 0.56 + 0.44 * Math.cos(u * Math.PI * 1.9 + t * 0.8);
    const halfW = MAX_WIDTH * taper * (0.48 + 0.52 * twist);

    leftEdge[i] = { x: samples[i].x + smoothNx * halfW, y: samples[i].y + smoothNy * halfW };
    rightEdge[i] = { x: samples[i].x - smoothNx * halfW, y: samples[i].y - smoothNy * halfW };
  }

  ctx.clearRect(0, 0, width, height);

  const head = samples[0];
  const tail = samples[count - 1];

  ctx.save();
  // Soft atmospheric veil layers that follow the exact tapered silk contour (no blunt halo)
  const veilGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
  veilGrad.addColorStop(0, 'rgba(255, 206, 214, 0.22)');
  veilGrad.addColorStop(0.42, 'rgba(216, 118, 178, 0.16)');
  veilGrad.addColorStop(1, 'rgba(122, 84, 210, 0)');
  traceBand(leftEdge, rightEdge, 1.55, 1.55, samples);
  ctx.fillStyle = veilGrad;
  ctx.fill();

  // Main translucent velvet silk body
  const bodyGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
  bodyGrad.addColorStop(0, 'rgba(255, 228, 218, 0.68)');
  bodyGrad.addColorStop(0.28, 'rgba(232, 132, 180, 0.52)');
  bodyGrad.addColorStop(0.65, 'rgba(154, 102, 218, 0.36)');
  bodyGrad.addColorStop(1, 'rgba(94, 72, 174, 0.04)');
  traceBand(leftEdge, rightEdge, 1, 1, samples);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Offset satin fold highlight running down the ribbon
  const sheenGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
  sheenGrad.addColorStop(0, 'rgba(255, 248, 242, 0.54)');
  sheenGrad.addColorStop(0.45, 'rgba(255, 200, 224, 0.24)');
  sheenGrad.addColorStop(1, 'rgba(182, 146, 244, 0)');
  traceBand(leftEdge, rightEdge, 0.72, 0.12, samples);
  ctx.fillStyle = sheenGrad;
  ctx.fill();

  // Crisp luminous silk selvedge edge strokes
  const edgeGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
  edgeGrad.addColorStop(0, 'rgba(255, 246, 240, 0.96)');
  edgeGrad.addColorStop(0.38, 'rgba(255, 198, 222, 0.76)');
  edgeGrad.addColorStop(0.76, 'rgba(186, 152, 246, 0.38)');
  edgeGrad.addColorStop(1, 'rgba(150, 120, 220, 0)');

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = edgeGrad;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    if (i === 0) ctx.moveTo(leftEdge[i].x, leftEdge[i].y);
    else ctx.lineTo(leftEdge[i].x, leftEdge[i].y);
  }
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    if (i === 0) ctx.moveTo(rightEdge[i].x, rightEdge[i].y);
    else ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
  }
  ctx.stroke();

  // Fine luminous inner filament along the silk spine
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    if (i === 0) ctx.moveTo(samples[i].x, samples[i].y);
    else ctx.lineTo(samples[i].x, samples[i].y);
  }
  ctx.stroke();

  // Subtle luminous jewel pin at the cursor head
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = '#fff5ee';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  curveEl.textContent = `${(totalTurn * 0.06).toFixed(2)} rad`;
  speedEl.textContent = `${String(Math.min(999, Math.round(smoothedSpeed))).padStart(3, '0')} px/s`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
