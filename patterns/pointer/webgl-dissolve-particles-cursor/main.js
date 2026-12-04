/**
 * Particle dissolve. The artwork is rebuilt as ~13,000 grains; each carries the colour of
 * the print at its home pixel. The pointer is a gust: a short trail of recent positions
 * blows grains radially outwards and along the sweep, with a little swirl; afterwards a
 * damped spring walks every grain home, so the image heals behind the hand. three.js Points
 * with CPU-simulated positions (a software-rendering-friendly count).
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 148;
const GRID_H = 92;
const GUST_R = 130;      // px radius of the gust around each trail point
const PUSH = 1400;       // radial blast acceleration, px/s²
const SWIRL = 0.45;      // tangential share of the blast
const WIND = 0.55;       // how much of the sweep velocity the grains inherit
const SPRING = 5.0;      // homecoming acceleration per px of displacement
const DAMP = 3.2;        // velocity damping, 1/s
const POINT_SIZE = 6.6;  // grain size, px
const TRAIL_AGE = 0.35;  // seconds a pointer position keeps pushing
const TRAIL_MAX = 6;     // recent positions kept in the gust trail
const MAX_DPR = 1.5;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const totalEl = document.querySelector('[data-total]');
const airEl = document.querySelector('[data-air]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0d0e12, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// Pixel-space ortho camera: x right, y down.
const camera = new THREE.OrthographicCamera(0, window.innerWidth, 0, window.innerHeight, -100, 100);

const N = GRID_W * GRID_H;
const positions = new Float32Array(N * 3);
const colors = new Float32Array(N * 3);
const homeX = new Float32Array(N);
const homeY = new Float32Array(N);
const posX = new Float32Array(N);
const posY = new Float32Array(N);
const velX = new Float32Array(N);
const velY = new Float32Array(N);
const uArr = new Float32Array(N);
const vArr = new Float32Array(N);

// Soft round grain sprite.
const spriteCanvas = document.createElement('canvas');
spriteCanvas.width = 64;
spriteCanvas.height = 64;
const sctx = spriteCanvas.getContext('2d');
const spriteGrad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
spriteGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
spriteGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.85)');
spriteGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
sctx.fillStyle = spriteGrad;
sctx.fillRect(0, 0, 64, 64);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
const material = new THREE.PointsMaterial({
  size: POINT_SIZE,
  map: new THREE.CanvasTexture(spriteCanvas),
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  sizeAttenuation: false,
});
scene.add(new THREE.Points(geometry, material));

// Initial dim grid until the print has been sampled.
for (let i = 0; i < N; i++) {
  const gx = i % GRID_W;
  const gy = (i / GRID_W) | 0;
  uArr[i] = (gx + 0.5) / GRID_W;
  vArr[i] = (gy + 0.5) / GRID_H;
}
layoutHomes();
for (let i = 0; i < N; i++) {
  colors[i * 3] = 0.09;
  colors[i * 3 + 1] = 0.1;
  colors[i * 3 + 2] = 0.12;
}

function layoutHomes() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (let i = 0; i < N; i++) {
    homeX[i] = uArr[i] * w;
    homeY[i] = vArr[i] * h;
    if (posX[i] === 0 && posY[i] === 0) {
      posX[i] = homeX[i];
      posY[i] = homeY[i];
    }
  }
}

function samplePrint(img) {
  const oc = document.createElement('canvas');
  oc.width = GRID_W;
  oc.height = GRID_H;
  const octx = oc.getContext('2d');
  const va = window.innerWidth / window.innerHeight;
  const ia = img.width / img.height;
  let sw = img.width;
  let sh = img.height;
  let sx = 0;
  let sy = 0;
  if (ia > va) {
    sw = img.height * va;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / va;
    sy = (img.height - sh) / 2;
  }
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, GRID_W, GRID_H);
  const data = octx.getImageData(0, 0, GRID_W, GRID_H).data;
  for (let i = 0; i < N; i++) {
    colors[i * 3] = (data[i * 4] / 255) ** 2.2;
    colors[i * 3 + 1] = (data[i * 4 + 1] / 255) ** 2.2;
    colors[i * 3 + 2] = (data[i * 4 + 2] / 255) ** 2.2;
  }
  geometry.attributes.color.needsUpdate = true;
}

const print = new Image();
print.onload = () => samplePrint(print);
print.src = '/assets/abstract-08.jpg';

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.right = window.innerWidth;
  camera.bottom = window.innerHeight;
  camera.updateProjectionMatrix();
  layoutHomes();
}
window.addEventListener('resize', resize);
resize();
totalEl.textContent = N.toLocaleString('en-US');

// --- Pointer ----------------------------------------------------------------------------------
let px = -1;
let py = -1;
const trail = [];

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  trail.push({ x: px, y: py, t: performance.now() / 1000 });
  if (trail.length > TRAIL_MAX) trail.shift();
});

// --- Simulation -------------------------------------------------------------------------------
let shownAir = -1;
let lastReadout = 0;

function update(now, dt) {
  while (trail.length && now - trail[0].t > TRAIL_AGE) trail.shift();

  // Sweep direction: from the oldest live gust to the newest.
  let windX = 0;
  let windY = 0;
  if (trail.length >= 2) {
    const a = trail[0];
    const b = trail[trail.length - 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const span = Math.max(0.05, b.t - a.t);
    const speed = Math.min(1400, len / span);
    if (len > 1) {
      windX = (dx / len) * speed;
      windY = (dy / len) * speed;
    }
  }

  const damp = Math.exp(-dt * DAMP);
  let airborne = 0;
  for (let i = 0; i < N; i++) {
    let ax = (homeX[i] - posX[i]) * SPRING;
    let ay = (homeY[i] - posY[i]) * SPRING;
    for (let k = 0; k < trail.length; k++) {
      const t = trail[k];
      const dx = posX[i] - t.x;
      const dy = posY[i] - t.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > GUST_R * GUST_R) continue;
      const d = Math.sqrt(d2) || 1;
      const fall = 1 - d / GUST_R;
      const f = fall * fall * (1 - (now - t.t) / TRAIL_AGE);
      const rx = dx / d;
      const ry = dy / d;
      ax += rx * PUSH * f + -ry * PUSH * SWIRL * f + windX * WIND * f;
      ay += ry * PUSH * f + rx * PUSH * SWIRL * f + windY * WIND * f;
    }
    velX[i] = (velX[i] + ax * dt) * damp;
    velY[i] = (velY[i] + ay * dt) * damp;
    posX[i] += velX[i] * dt;
    posY[i] += velY[i] * dt;
    const ddx = posX[i] - homeX[i];
    const ddy = posY[i] - homeY[i];
    if (ddx * ddx + ddy * ddy > 49) airborne++;
    positions[i * 3] = posX[i];
    positions[i * 3 + 1] = posY[i];
  }
  geometry.attributes.position.needsUpdate = true;

  if (now - lastReadout > 0.25) {
    lastReadout = now;
    if (airborne !== shownAir) {
      airEl.textContent = airborne.toLocaleString('en-US');
      shownAir = airborne;
    }
  }
}

let lastFrame = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrame) / 1000));
  lastFrame = nowMs;
  update(now, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
