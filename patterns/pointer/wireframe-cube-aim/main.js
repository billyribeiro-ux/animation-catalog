/**
 * Wireframe cube aim.
 * A central 3D-projected wireframe cube smoothly rotates along yaw and pitch to aim its front
 * reticle face toward the pointer's X/Y angle, with glowing depth-sorted edges and an inner core.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CUBE_SIZE = 148; // half-extent of the outer wireframe cube
const INNER_RATIO = 0.46; // scale of the nested inner cube
const MAX_YAW = 1.05; // max horizontal rotation in radians
const MAX_PITCH = 0.88; // max vertical rotation in radians
const SMOOTHING = 8.5; // exponential tracking speed per second
const FOCAL_LENGTH = 720; // perspective distance
const REST_YAW = -0.45; // initial idle yaw so frame 0 reads clearly in 3D
const REST_PITCH = 0.31; // initial idle pitch
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const yawEl = document.querySelector('[data-yaw]');
const pitchEl = document.querySelector('[data-pitch]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let centerX = 0;
let centerY = 0;

let rotY = REST_YAW;
let rotX = REST_PITCH;
let targetY = REST_YAW;
let targetX = REST_PITCH;
let pointer = null;

// 8 vertices of a unit cube; +z is the illuminated aiming face.
const BASE_VERTS = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];

const EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 0], // back face
  [4, 5], [5, 6], [6, 7], [7, 4], // front aiming face
  [0, 4], [1, 5], [2, 6], [3, 7], // connecting struts
];

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  centerX = width * 0.62;
  centerY = height * 0.5;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  pointer = { x: px, y: py };

  // Compute aim angles relative to the cube's screen anchor.
  const nx = Math.max(-1, Math.min(1, (px - centerX) / (width * 0.45)));
  const ny = Math.max(-1, Math.min(1, (py - centerY) / (height * 0.45)));
  targetY = nx * MAX_YAW;
  targetX = -ny * MAX_PITCH;
});

stage.addEventListener('pointerleave', () => {
  pointer = null;
  targetY = REST_YAW;
  targetX = REST_PITCH;
});

function projectPoint(x, y, z, scale) {
  const sx = x * scale;
  const sy = y * scale;
  const sz = z * scale;

  // Rotate around Y (yaw) then X (pitch) so +Z face aims cleanly at the pointer.
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = sx * cosY + sz * sinY;
  const z1 = -sx * sinY + sz * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = sy * cosX - z1 * sinX;
  const z2 = sy * sinX + z1 * cosX;

  const persp = FOCAL_LENGTH / (FOCAL_LENGTH - z2);
  return {
    x: centerX + x1 * persp,
    y: centerY + y2 * persp,
    z: z2,
    persp,
  };
}

function drawGridBackdrop() {
  ctx.save();
  ctx.strokeStyle = 'rgba(94, 242, 255, 0.08)';
  ctx.lineWidth = 1;
  const radius = Math.min(width, height) * 0.34;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle crosshairs through cube center
  ctx.strokeStyle = 'rgba(94, 242, 255, 0.1)';
  ctx.beginPath();
  ctx.moveTo(centerX - radius * 1.15, centerY);
  ctx.lineTo(centerX + radius * 1.15, centerY);
  ctx.moveTo(centerX, centerY - radius * 1.15);
  ctx.lineTo(centerX, centerY + radius * 1.15);
  ctx.stroke();
  ctx.restore();
}

function drawWireframe(scale, isOuter) {
  const projected = BASE_VERTS.map(([x, y, z]) => projectPoint(x, y, z, scale));

  // Depth-sort edges from back to front so brighter front edges layer cleanly on top.
  const sorted = EDGES.map(([a, b], index) => ({
    a: projected[a],
    b: projected[b],
    z: (projected[a].z + projected[b].z) * 0.5,
    frontFace: index >= 4 && index < 8,
  })).sort((e1, e2) => e1.z - e2.z);

  // Subtle translucent fill on the front aiming face for readable orientation.
  if (isOuter) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(projected[4].x, projected[4].y);
    ctx.lineTo(projected[5].x, projected[5].y);
    ctx.lineTo(projected[6].x, projected[6].y);
    ctx.lineTo(projected[7].x, projected[7].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(94, 242, 255, 0.07)';
    ctx.fill();
    ctx.restore();
  }

  for (const edge of sorted) {
    const depthNorm = Math.max(0, Math.min(1, (edge.z + scale) / (scale * 2)));
    const alpha = isOuter ? 0.25 + depthNorm * 0.75 : 0.18 + depthNorm * 0.45;
    const hueColor = isOuter
      ? edge.frontFace
        ? `rgba(118, 246, 255, ${alpha.toFixed(3)})`
        : `rgba(74, 198, 232, ${alpha.toFixed(3)})`
      : `rgba(255, 152, 74, ${alpha.toFixed(3)})`;

    // Outer glow stroke
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(edge.a.x, edge.a.y);
    ctx.lineTo(edge.b.x, edge.b.y);
    ctx.strokeStyle = isOuter
      ? `rgba(56, 226, 255, ${(alpha * 0.28).toFixed(3)})`
      : `rgba(255, 140, 66, ${(alpha * 0.24).toFixed(3)})`;
    ctx.lineWidth = isOuter ? (edge.frontFace ? 9 : 6) : 4.5;
    ctx.stroke();

    // Crisp core edge
    ctx.strokeStyle = hueColor;
    ctx.lineWidth = isOuter ? (edge.frontFace ? 2.2 : 1.5) : 1.25;
    ctx.stroke();
    ctx.restore();
  }

  if (isOuter) {
    // Corner vertex beacons
    for (let i = 0; i < projected.length; i++) {
      const v = projected[i];
      const front = i >= 4;
      const r = front ? 3.8 : 2.3;
      ctx.beginPath();
      ctx.arc(v.x, v.y, r, 0, Math.PI * 2);
      ctx.fillStyle = front ? '#d6fbff' : 'rgba(94, 242, 255, 0.55)';
      ctx.fill();
    }

    // Center aiming reticle on the +Z front face + outward aim vector ray
    const faceCenter = projectPoint(0, 0, 1, scale);
    const rayTip = projectPoint(0, 0, 1.55, scale);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 152, 74, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(faceCenter.x, faceCenter.y);
    ctx.lineTo(rayTip.x, rayTip.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(faceCenter.x, faceCenter.y, 12 * faceCenter.persp, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(94, 242, 255, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rayTip.x, rayTip.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ff984a';
    ctx.fill();
    ctx.restore();
  }
}

function drawPointerReticle() {
  if (!pointer) return;
  const faceCenter = projectPoint(0, 0, 1, CUBE_SIZE * Math.min(width / 1280, height / 720));
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = 'rgba(255, 152, 74, 0.38)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(faceCenter.x, faceCenter.y);
  ctx.lineTo(pointer.x, pointer.y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#ff984a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ff984a';
  ctx.fill();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, width, height);
  const unit = Math.max(0.65, Math.min(1.15, Math.min(width / 1280, height / 720)));
  const outerScale = CUBE_SIZE * unit;

  drawGridBackdrop();
  drawWireframe(outerScale * INNER_RATIO, false);
  drawWireframe(outerScale, true);
  drawPointerReticle();

  const yawDeg = (rotY * 180) / Math.PI;
  const pitchDeg = (rotX * 180) / Math.PI;
  yawEl.textContent = `${yawDeg >= 0 ? '+' : ''}${yawDeg.toFixed(1)}°`;
  pitchEl.textContent = `${pitchDeg >= 0 ? '+' : ''}${pitchDeg.toFixed(1)}°`;
}

new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now();
function frame(now) {
  const dt = Math.min(0.15, Math.max(0, (now - prevTime) / 1000));
  prevTime = now;
  const ease = 1 - Math.exp(-SMOOTHING * dt);
  rotY += (targetY - rotY) * ease;
  rotX += (targetX - rotX) * ease;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
