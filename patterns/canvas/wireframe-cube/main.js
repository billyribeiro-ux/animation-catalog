/**
 * Rotating 3D wireframe cube projected on a 2D canvas.
 *
 * Uses pure 2D rotation matrices and perspective divide with face-normal visibility testing
 * so occluded back edges draw dashed like an architectural drafting view, while a nested inner
 * cube counter-rotates inside for parallax depth.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CUBE_SIZE = 1.15; // half-extent of the outer cube in world units
const INNER_SCALE = 0.46; // scale of the nested counter-rotating cube
const CAMERA_Z = 4.6; // camera distance from origin
const FOV = 2.6; // perspective focal length multiplier
const SPEED_Y = 0.85; // yaw radians per second
const SPEED_X = 0.52; // pitch radians per second
const SPEED_Z = 0.26; // roll radians per second
const PALETTE = {
  paper: '#efede7',
  grid: 'rgba(21, 24, 33, 0.065)',
  front: '#151821',
  hidden: 'rgba(21, 24, 33, 0.28)',
  inner: '#1d4ed8',
  strut: 'rgba(29, 78, 216, 0.24)',
  node: '#d94826',
};
// ---------------------------------------------------------------------------------------------

const BASE_VERTS = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];
const FACES = [
  [0, 3, 2, 1], // back (-z)
  [4, 5, 6, 7], // front (+z)
  [0, 1, 5, 4], // bottom (-y)
  [2, 3, 7, 6], // top (+y)
  [0, 4, 7, 3], // left (-x)
  [1, 2, 6, 5], // right (+x)
];
const EDGES = [
  [0, 1, 0, 2], [1, 2, 0, 5], [2, 3, 0, 3], [3, 0, 0, 4],
  [4, 5, 1, 2], [5, 6, 1, 5], [6, 7, 1, 3], [7, 4, 1, 4],
  [0, 4, 2, 4], [1, 5, 2, 5], [2, 6, 3, 5], [3, 7, 3, 4],
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const yawEl = document.querySelector('[data-yaw]');
const pitchEl = document.querySelector('[data-pitch]');
const rollEl = document.querySelector('[data-roll]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Preallocated projection buffers to avoid per-frame allocations.
const outerProj = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, s: 1 }));
const innerProj = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, s: 1 }));
const faceVisible = new Uint8Array(6);

let width = 1;
let height = 1;
let centerX = 0;
let centerY = 0;
let scalePx = 180;
let pointerX = 0;
let pointerY = 0;
const startAt = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  centerX = width >= 900 ? width * 0.67 : width * 0.5;
  centerY = height * 0.5;
  scalePx = Math.min(width * 0.44, height * 0.58) * 0.52;
}

function projectSet(target, size, rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  for (let i = 0; i < 8; i++) {
    let x = BASE_VERTS[i][0] * size;
    let y = BASE_VERTS[i][1] * size;
    let z = BASE_VERTS[i][2] * size;

    // Rotate X -> Y -> Z
    let y1 = y * cx - z * sx;
    let z1 = y * sx + z * cx;
    let x2 = x * cy + z1 * sy;
    let z2 = -x * sy + z1 * cy;
    let x3 = x2 * cz - y1 * sz;
    let y3 = x2 * sz + y1 * cz;

    const persp = FOV / (CAMERA_Z - z2);
    target[i].x = centerX + x3 * persp * scalePx;
    target[i].y = centerY - y3 * persp * scalePx;
    target[i].z = z2;
    target[i].s = persp;
  }
}

function drawGrid() {
  const step = 48;
  ctx.beginPath();
  for (let x = step; x < width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = step; y < height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle registration crosshairs behind the cube center.
  ctx.beginPath();
  ctx.arc(centerX, centerY, scalePx * 1.18, 0, Math.PI * 2);
  ctx.moveTo(centerX - scalePx * 1.38, centerY);
  ctx.lineTo(centerX + scalePx * 1.38, centerY);
  ctx.moveTo(centerX, centerY - scalePx * 1.38);
  ctx.lineTo(centerX, centerY + scalePx * 1.38);
  ctx.strokeStyle = 'rgba(21, 24, 33, 0.09)';
  ctx.stroke();
}

function render(t) {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, width, height);
  drawGrid();

  const rx = 0.45 + t * SPEED_X + pointerY * 0.45;
  const ry = 0.62 + t * SPEED_Y + pointerX * 0.65;
  const rz = 0.18 + t * SPEED_Z;

  projectSet(outerProj, CUBE_SIZE, rx, ry, rz);
  projectSet(innerProj, CUBE_SIZE * INNER_SCALE, -rx * 0.9, -ry * 1.15, rz * 1.4);

  // Determine front-facing faces from 2D projected winding order.
  for (let f = 0; f < 6; f++) {
    const a = outerProj[FACES[f][0]];
    const b = outerProj[FACES[f][1]];
    const c = outerProj[FACES[f][2]];
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    faceVisible[f] = cross < 0 ? 1 : 0;
  }

  // Radial struts connecting inner and outer vertices.
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    ctx.moveTo(outerProj[i].x, outerProj[i].y);
    ctx.lineTo(innerProj[i].x, innerProj[i].y);
  }
  ctx.strokeStyle = PALETTE.strut;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Inner counter-rotating cube.
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const p = innerProj[EDGES[i][0]];
    const q = innerProj[EDGES[i][1]];
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  ctx.strokeStyle = PALETTE.inner;
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // Outer hidden back edges (dashed).
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    if (faceVisible[EDGES[i][2]] || faceVisible[EDGES[i][3]]) continue;
    const p = outerProj[EDGES[i][0]];
    const q = outerProj[EDGES[i][1]];
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = PALETTE.hidden;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Outer visible front edges (solid, crisp).
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    if (!faceVisible[EDGES[i][2]] && !faceVisible[EDGES[i][3]]) continue;
    const p = outerProj[EDGES[i][0]];
    const q = outerProj[EDGES[i][1]];
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  ctx.strokeStyle = PALETTE.front;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Vertex nodes sized by perspective depth.
  for (let i = 0; i < 8; i++) {
    const v = outerProj[i];
    const r = Math.max(3, v.s * 7.2);
    ctx.beginPath();
    ctx.arc(v.x, v.y, r, 0, Math.PI * 2);
    ctx.fillStyle = v.z > 0 ? PALETTE.node : PALETTE.front;
    ctx.fill();
  }

  const deg = (rad) => `${String(Math.round((((rad * 180) / Math.PI) % 360 + 360) % 360)).padStart(3, '0')}°`;
  yawEl.textContent = deg(ry);
  pitchEl.textContent = deg(rx);
  rollEl.textContent = deg(rz);
}

window.addEventListener('pointermove', (event) => {
  pointerX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
  pointerY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
});

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render((now - startAt) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
