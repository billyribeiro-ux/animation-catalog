/**
 * Sonar Distance Rings.
 * Four fixed target beacons emit concentric acoustic rings whose cadence, radius and brightness
 * react to pointer proximity, accompanied by crisp range vectors and live pixel-distance labels.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODES = [
  { id: 'N-01', name: 'DELTA SW', fx: 0.25, fy: 0.64 },
  { id: 'N-02', name: 'CORE C2', fx: 0.56, fy: 0.44 },
  { id: 'N-03', name: 'RIDGE NE', fx: 0.80, fy: 0.34 },
  { id: 'N-04', name: 'BASIN SE', fx: 0.72, fy: 0.75 },
];
const MAX_RANGE = 520; // distance in px where proximity intensity tapers to baseline
const RING_COUNT = 4; // concentric sonar rings per node
const MAX_RING_RADIUS = 168; // maximum expansion radius of emitted rings (px)
const BASE_SPEED = 0.24; // idle pulse cycles per second
const PROX_SPEED_BOOST = 0.68; // extra pulse speed when pointer is right over a node
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const lockEl = document.querySelector('[data-lock]');
const coordsEl = document.querySelector('[data-coords]');
const nearestEl = document.querySelector('[data-nearest]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false };
const nodeState = NODES.map((n, i) => ({ ...n, x: 0, y: 0, phase: i * 0.27, prox: 0 }));

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const n of nodeState) {
    n.x = n.fx * width;
    n.y = n.fy * height;
  }
}

function onPointer(e) {
  const rect = stage.getBoundingClientRect();
  pointer.tx = e.clientX - rect.left;
  pointer.ty = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.x = pointer.tx;
    pointer.y = pointer.ty;
    pointer.active = true;
  }
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function drawPill(x, y, text, highlight) {
  ctx.font = `600 11px ${MONO}`;
  const padX = 8;
  const w = Math.ceil(ctx.measureText(text).width) + padX * 2;
  const h = 21;
  ctx.beginPath();
  ctx.roundRect(x, y - h * 0.5, w, h, 4);
  ctx.fillStyle = highlight ? 'rgba(11, 46, 52, 0.94)' : 'rgba(6, 20, 25, 0.88)';
  ctx.fill();
  ctx.strokeStyle = highlight ? 'rgba(72, 248, 218, 0.85)' : 'rgba(72, 216, 200, 0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = highlight ? '#d8fff8' : '#8fd3d1';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + 0.5);
}

function render(dt) {
  pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 16);
  pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 16);

  ctx.clearRect(0, 0, width, height);

  // Subtle polar measurement grid
  ctx.strokeStyle = 'rgba(62, 242, 209, 0.05)';
  ctx.lineWidth = 1;
  const step = 80;
  ctx.beginPath();
  for (let x = step; x < width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = step; y < height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  let nearestNode = null;
  let nearestDist = Infinity;

  for (const n of nodeState) {
    const dist = pointer.active ? Math.hypot(pointer.x - n.x, pointer.y - n.y) : Infinity;
    const targetProx = pointer.active ? Math.max(0, 1 - dist / MAX_RANGE) : 0;
    n.prox += (targetProx - n.prox) * Math.min(1, dt * 10);
    n.phase = (n.phase + dt * (BASE_SPEED + n.prox * PROX_SPEED_BOOST)) % 1;
    n.dist = dist;
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestNode = n;
    }
  }

  // Range lines from each node to pointer
  if (pointer.active) {
    for (const n of nodeState) {
      const isNear = n === nearestNode;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash(isNear ? [6, 4] : [3, 6]);
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.strokeStyle = isNear
        ? 'rgba(72, 248, 218, 0.72)'
        : `rgba(62, 218, 204, ${(0.16 + n.prox * 0.34).toFixed(3)})`;
      ctx.lineWidth = isNear ? 1.5 : 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Emit crisp sonar rings and labels per node
  for (const n of nodeState) {
    const isNear = pointer.active && n === nearestNode;
    const maxR = MAX_RING_RADIUS * (0.72 + n.prox * 0.55);

    // Distance-matched live ring when pointer is inside max range
    if (pointer.active && n.dist < MAX_RANGE * 0.95) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, Math.max(18, n.dist), 0, Math.PI * 2);
      ctx.strokeStyle = isNear
        ? 'rgba(110, 255, 232, 0.42)'
        : `rgba(62, 242, 209, ${(0.08 + n.prox * 0.16).toFixed(3)})`;
      ctx.lineWidth = isNear ? 1.35 : 0.9;
      ctx.stroke();
    }

    // Expanding concentric sonar pulses
    for (let r = 0; r < RING_COUNT; r++) {
      const p = (n.phase + r / RING_COUNT) % 1;
      const radius = 14 + p * maxR;
      const fade = (1 - p) * (1 - p);
      const alpha = fade * (0.28 + n.prox * 0.68);
      ctx.beginPath();
      ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = isNear
        ? `rgba(116, 255, 234, ${alpha.toFixed(3)})`
        : `rgba(46, 230, 197, ${alpha.toFixed(3)})`;
      ctx.lineWidth = isNear ? 1.8 : 1.15;
      ctx.stroke();
    }

    // Anchor node reticle
    ctx.beginPath();
    ctx.arc(n.x, n.y, isNear ? 8.5 : 6, 0, Math.PI * 2);
    ctx.fillStyle = isNear ? '#7effec' : '#2ee6c5';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(n.x, n.y, isNear ? 15 : 11, 0, Math.PI * 2);
    ctx.strokeStyle = isNear ? 'rgba(126, 255, 236, 0.9)' : 'rgba(46, 230, 197, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Crosshair ticks around anchor
    const tick = isNear ? 22 : 16;
    ctx.beginPath();
    ctx.moveTo(n.x - tick, n.y);
    ctx.lineTo(n.x - 10, n.y);
    ctx.moveTo(n.x + 10, n.y);
    ctx.lineTo(n.x + tick, n.y);
    ctx.moveTo(n.x, n.y - tick);
    ctx.lineTo(n.x, n.y - 10);
    ctx.moveTo(n.x, n.y + 10);
    ctx.lineTo(n.x, n.y + tick);
    ctx.strokeStyle = 'rgba(94, 245, 222, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Live pixel-range badge
    const rangeText = pointer.active ? `${n.id} · ${Math.round(n.dist)} PX` : `${n.id} · STANDBY`;
    drawPill(n.x + 20, n.y - 18, rangeText, isNear);
  }

  // Pointer target reticle
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 12, 0, Math.PI * 2);
    ctx.strokeStyle = '#9dffef';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    lockEl.textContent = `LOCKED · ${nearestNode.id}`;
    coordsEl.textContent = `POINTER ${Math.round(pointer.x)} · ${Math.round(pointer.y)}`;
    nearestEl.textContent = `${nearestNode.id} ${nearestNode.name} (${Math.round(nearestDist)} PX)`;
  } else {
    lockEl.textContent = 'STANDBY';
    coordsEl.textContent = 'POINTER — · —';
    nearestEl.textContent = 'AWAITING SIGNAL';
  }
}

new ResizeObserver(layout).observe(stage);
layout();
render(0.016);

let prevTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.1, Math.max(0.001, (ts - prevTs) / 1000));
  prevTs = ts;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
