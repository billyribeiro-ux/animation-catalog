/**
 * Orbit crosshair snap.
 *
 * Renders six calibrated orbital waypoints on a cartographic chart. A rotating precision
 * crosshair follows the pointer and smoothly snaps its ring, brackets and telemetry lock
 * onto whichever waypoint enters the capture radius.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_RADIUS = 155; // px distance within which the crosshair locks onto a waypoint
const RING_BASE_R = 26; // px crosshair ring radius when free-tracking
const RING_SNAP_R = 44; // px crosshair ring radius when snapped to a node
const SPIN_FREE = 0.55; // radians/sec crosshair rotation while unlocked
const SPIN_LOCKED = 1.45; // radians/sec crosshair rotation while locked
const SPRING = 0.16; // smoothing factor for crosshair position and radius
const WAYPOINTS = [
  { id: 'WP-01', name: 'ALTAIR', u: 0.21, v: 0.34, az: '042.4°', el: '+28.1°' },
  { id: 'WP-02', name: 'CYGNUS', u: 0.46, v: 0.25, az: '118.9°', el: '+44.6°' },
  { id: 'WP-03', name: 'LYRA', u: 0.77, v: 0.33, az: '204.2°', el: '+19.8°' },
  { id: 'WP-04', name: 'ZENITH', u: 0.5, v: 0.5, az: '180.0°', el: '+89.4°' },
  { id: 'WP-05', name: 'ORION', u: 0.3, v: 0.7, az: '261.7°', el: '+12.5°' },
  { id: 'WP-06', name: 'VELA', u: 0.72, v: 0.71, az: '319.3°', el: '+07.2°' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lockEl = document.querySelector('[data-lock]');
const coordsEl = document.querySelector('[data-coords]');
const statusEl = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const pointer = { x: 0, y: 0, active: false };
const reticle = { x: 0, y: 0, r: RING_BASE_R, angle: 0, lock: 0 };
let lockedNode = null;
let lastTime = performance.now();

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.active) {
    reticle.x = width * 0.77;
    reticle.y = height * 0.33;
    pointer.x = reticle.x;
    pointer.y = reticle.y;
  }
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

function nodePos(node) {
  return { x: node.u * width, y: node.v * height };
}

function drawGrid() {
  const cx = width * 0.5;
  const cy = height * 0.5;

  // Fine architectural grid lines
  ctx.strokeStyle = 'rgba(22, 24, 29, 0.055)';
  ctx.lineWidth = 1;
  const step = 72;
  ctx.beginPath();
  for (let x = cx % step; x < width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = cy % step; y < height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Concentric orbital range arcs
  ctx.save();
  ctx.setLineDash([4, 7]);
  ctx.strokeStyle = 'rgba(22, 24, 29, 0.14)';
  for (const frac of [0.16, 0.3, 0.44]) {
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(width, height) * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Constellation links between waypoints
  const pairs = [
    [0, 1],
    [1, 2],
    [0, 3],
    [1, 3],
    [2, 3],
    [3, 4],
    [3, 5],
    [4, 5],
  ];
  ctx.strokeStyle = 'rgba(22, 24, 29, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [a, b] of pairs) {
    const pa = nodePos(WAYPOINTS[a]);
    const pb = nodePos(WAYPOINTS[b]);
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
  }
  ctx.stroke();
}

function render(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Find nearest waypoint within SNAP_RADIUS
  let nearest = null;
  let bestDist = SNAP_RADIUS;
  if (pointer.active) {
    for (const node of WAYPOINTS) {
      const p = nodePos(node);
      const d = Math.hypot(pointer.x - p.x, pointer.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = node;
      }
    }
  }
  lockedNode = nearest;

  const targetX = lockedNode ? lockedNode.u * width : pointer.x;
  const targetY = lockedNode ? lockedNode.v * height : pointer.y;
  const targetR = lockedNode ? RING_SNAP_R : RING_BASE_R;
  const targetLock = lockedNode ? 1 : 0;

  const blend = 1 - Math.pow(1 - SPRING, dt * 60);
  reticle.x += (targetX - reticle.x) * blend;
  reticle.y += (targetY - reticle.y) * blend;
  reticle.r += (targetR - reticle.r) * blend;
  reticle.lock += (targetLock - reticle.lock) * blend;
  reticle.angle += (SPIN_FREE + (SPIN_LOCKED - SPIN_FREE) * reticle.lock) * dt;

  if (lockedNode) {
    lockEl.textContent = `LOCKED · ${lockedNode.id} ${lockedNode.name}`;
    coordsEl.textContent = `AZ ${lockedNode.az} · EL ${lockedNode.el}`;
    statusEl.textContent = `Beacon ${lockedNode.name} acquired`;
  } else {
    lockEl.textContent = 'STANDBY · FREE TRACK';
    const az = ((reticle.x / width) * 360).toFixed(1).padStart(5, '0');
    const el = ((0.5 - reticle.y / height) * 90).toFixed(1);
    coordsEl.textContent = `AZ ${az}° · EL ${Number(el) >= 0 ? '+' : ''}${el}°`;
    statusEl.textContent = 'Move near a node to acquire lock';
  }

  ctx.clearRect(0, 0, width, height);
  drawGrid();

  // Draw waypoints
  for (const node of WAYPOINTS) {
    const p = nodePos(node);
    const isLocked = node === lockedNode;

    // Outer halo ring
    ctx.beginPath();
    ctx.arc(p.x, p.y, isLocked ? 22 : 16, 0, Math.PI * 2);
    ctx.fillStyle = isLocked ? 'rgba(214, 69, 34, 0.14)' : 'rgba(22, 24, 29, 0.04)';
    ctx.fill();
    ctx.lineWidth = isLocked ? 1.8 : 1.2;
    ctx.strokeStyle = isLocked ? '#d64522' : 'rgba(22, 24, 29, 0.42)';
    ctx.stroke();

    // Inner core dot
    ctx.beginPath();
    ctx.arc(p.x, p.y, isLocked ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = isLocked ? '#d64522' : '#16181d';
    ctx.fill();

    // Label
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = isLocked ? '#d64522' : '#4a4842';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${node.id} · ${node.name}`, p.x + 24, p.y - 6);
    ctx.font = '400 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#7e786d';
    ctx.fillText(node.az, p.x + 24, p.y + 8);
  }

  // Draw subtle tether line from pointer to snapped crosshair
  if (lockedNode) {
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(214, 69, 34, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pointer.x, pointer.y);
    ctx.lineTo(reticle.x, reticle.y);
    ctx.stroke();
    ctx.restore();
  }

  // Draw rotating crosshair ring
  ctx.save();
  ctx.translate(reticle.x, reticle.y);

  // Subtle horizontal & vertical hairlines across viewport when locked
  if (reticle.lock > 0.05) {
    ctx.strokeStyle = `rgba(214, 69, 34, ${(0.14 * reticle.lock).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-width, 0);
    ctx.lineTo(-reticle.r - 12, 0);
    ctx.moveTo(reticle.r + 12, 0);
    ctx.lineTo(width, 0);
    ctx.moveTo(0, -height);
    ctx.lineTo(0, -reticle.r - 12);
    ctx.moveTo(0, reticle.r + 12);
    ctx.lineTo(0, height);
    ctx.stroke();
  }

  ctx.rotate(reticle.angle);
  const accent = reticle.lock > 0.4 ? '#d64522' : '#16181d';

  // Four precision arc segments
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const start = i * (Math.PI / 2) + 0.22;
    const end = (i + 1) * (Math.PI / 2) - 0.22;
    ctx.beginPath();
    ctx.arc(0, 0, reticle.r, start, end);
    ctx.stroke();
  }

  // Outer rotating dashed ring
  ctx.save();
  ctx.rotate(-reticle.angle * 1.7);
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = reticle.lock > 0.4 ? 'rgba(214, 69, 34, 0.6)' : 'rgba(22, 24, 29, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, reticle.r + 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Four inward crosshair ticks
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (reticle.r - 9), Math.sin(a) * (reticle.r - 9));
    ctx.lineTo(Math.cos(a) * (reticle.r + 5), Math.sin(a) * (reticle.r + 5));
    ctx.stroke();
  }

  ctx.restore();
  requestAnimationFrame(render);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(render);
