/**
 * Galton board into a bell curve. Balls spawn at the top, fall under gravity and ricochet
 * off pegs with a jittered bounce; at the floor each one joins a lattice of stacked balls in
 * its bin. The growing histogram is traced by a dotted curve that refits a Gaussian to the
 * bin counts on every landing. Physics runs in fixed wall-clock sub-steps so it is identical
 * at any frame rate, and the board is pre-warmed so the curve is already forming at load.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_INTERVAL = 0.14; // seconds between dropped balls
const PREWARM = 16; // seconds of simulated drops before the first frame
const GRAVITY = 9.8;
const RESTITUTION = 0.52; // peg bounce energy kept
const WALL_BOUNCE = 0.5; // side rail energy kept
const PEG_ROWS = 8; // rows of pegs = coin flips per ball
const PEG_GAP = 0.8; // horizontal spacing of pegs
const PEG_R = 0.1;
const BALL_R = 0.15;
const BINS = 12; // bins across the board
const MAX_ROWS = 12; // stacked-ball rows before a bin stops counting
const FIT_DOTS = 44; // dots tracing the fitted bell curve
// ---------------------------------------------------------------------------------------------

const BOARD_W = 11.5;
const HALF = BOARD_W / 2;
const FLOOR_Y = 0.52;
const SLOT_D = 2 * BALL_R + 0.01;
const BIN_W = BOARD_W / BINS;
const H_STEP = 1 / 120;

const stage = document.querySelector('.stage');
const landedEl = document.querySelector('[data-landed]');
const fallingEl = document.querySelector('[data-falling]');
const muEl = document.querySelector('[data-mu]');
const sigmaEl = document.querySelector('[data-sigma]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece4d0');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3.4, 5.9, 17.5);
camera.lookAt(1.2, 5.1, 0);

scene.add(new THREE.AmbientLight(0xfff6e8, 1.1));
const key = new THREE.DirectionalLight(0xffffff, 1.5);
key.position.set(4, 10, 8);
scene.add(key);
const fill = new THREE.DirectionalLight(0xdde6ff, 0.5);
fill.position.set(-6, 4, 6);
scene.add(fill);

// Deterministic randomness so the pre-warm histogram is reproducible.
let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const navy = new THREE.MeshStandardMaterial({ color: 0x26314b, roughness: 0.55, metalness: 0.1 });
const panelMat = new THREE.MeshStandardMaterial({ color: 0xf8f2e3, roughness: 0.85 });

// Board, frame, rails, funnel, dividers, floor.
const PANEL_H = 12.2;
const panel = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.5, PANEL_H, 0.16), panelMat);
panel.position.set(0, 5.6, -0.3);
scene.add(panel);
const frameMat = navy;
[[BOARD_W + 0.8, 0.22, 0, 11.82], [BOARD_W + 0.8, 0.22, 0, -0.62], [0.22, 12.6, -(HALF + 0.4), 5.6], [0.22, 12.6, HALF + 0.4, 5.6]].forEach(
  ([w, h, x, y]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.34), frameMat);
    bar.position.set(x, y, -0.3);
    scene.add(bar);
  }
);
// Funnel guides above the peg field.
[[-1], [1]].forEach(([s]) => {
  const guide = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.3), frameMat);
  guide.position.set(s * 1.65, 10.75, 0);
  guide.rotation.z = s * -0.28;
  scene.add(guide);
});
// Bin floor and dividers.
const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.36, 0.3, 0.62), frameMat);
floorMesh.position.set(0, FLOOR_Y - 0.15, 0);
scene.add(floorMesh);
for (let i = 1; i < BINS; i++) {
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.5), frameMat);
  divider.position.set(-HALF + i * BIN_W, FLOOR_Y + 1.15, 0);
  scene.add(divider);
}

// Pegs.
const pegRows = [];
for (let r = 0; r < PEG_ROWS; r++) {
  const y = 9.85 - r * 0.62;
  const xs = [];
  const start = -HALF + 0.9 + (r % 2) * (PEG_GAP / 2);
  for (let x = start; x <= HALF - 0.9 + 0.001; x += PEG_GAP) xs.push(x);
  pegRows.push({ y, xs });
}
const pegCount = pegRows.reduce((n, row) => n + row.xs.length, 0);
const pegs = new THREE.InstancedMesh(new THREE.CylinderGeometry(PEG_R, PEG_R, 0.3, 14), navy, pegCount);
{
  const dummy = new THREE.Object3D();
  let i = 0;
  for (const row of pegRows) {
    for (const x of row.xs) {
      dummy.position.set(x, row.y, 0);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      pegs.setMatrixAt(i++, dummy.matrix);
    }
  }
}
scene.add(pegs);

// Glass front, drawn over the balls for a display-case feel.
const glass = new THREE.Mesh(
  new THREE.PlaneGeometry(BOARD_W + 0.3, 12.1),
  new THREE.MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0.07, depthWrite: false })
);
glass.position.set(0, 5.6, 0.44);
glass.renderOrder = 3;
scene.add(glass);

// Stacked balls: one InstancedMesh, count grows with every landing.
const stackCap = BINS * MAX_ROWS * 3;
const stack = new THREE.InstancedMesh(
  new THREE.SphereGeometry(BALL_R, 10, 8),
  new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 }),
  stackCap
);
stack.count = 0;
scene.add(stack);

// Dotted live fit of the bell curve.
const fitDots = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.055, 8, 6),
  new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: 0.5 }),
  FIT_DOTS
);
scene.add(fitDots);
const fitDummy = new THREE.Object3D();

// Falling-ball pool.
const ballGeo = new THREE.SphereGeometry(BALL_R, 12, 10);
const ballMat = new THREE.MeshStandardMaterial({ color: 0xe0563a, roughness: 0.4, metalness: 0.05 });
const POOL = 34;
const pool = [];
for (let i = 0; i < POOL; i++) {
  const mesh = new THREE.Mesh(ballGeo, ballMat);
  mesh.visible = false;
  scene.add(mesh);
  pool.push(mesh);
}

// --- Simulation state -------------------------------------------------------------------------
const rows = new Array(BINS).fill(0);
let landed = 0;
const binColor = new THREE.Color();
const stackDummy = new THREE.Object3D();

const binOf = (x) => Math.max(0, Math.min(BINS - 1, Math.floor((x + HALF) / BIN_W)));
const binCenter = (b) => -HALF + (b + 0.5) * BIN_W;

function spawnBall() {
  const mesh = pool.find((m) => !m.visible);
  if (!mesh) return;
  mesh.visible = true;
  mesh.userData.x = (rand() - 0.5) * 0.7;
  mesh.userData.y = 11.05;
  mesh.userData.vx = (rand() - 0.5) * 0.6;
  mesh.userData.vy = -0.5;
}

function landBall(mesh, bin) {
  const idx = rows[bin];
  if (idx < MAX_ROWS * 3) {
    const col = idx % 3;
    stackDummy.position.set(binCenter(bin) + (col - 1) * 0.315, FLOOR_Y + 0.15 + idx * SLOT_D, 0.05);
    stackDummy.rotation.set(0, 0, 0);
    stackDummy.scale.setScalar(1);
    stackDummy.updateMatrix();
    stack.setMatrixAt(landed, stackDummy.matrix);
    binColor.setHSL(0.02 + rand() * 0.025, 0.72, 0.52 + rand() * 0.08);
    stack.setColorAt(landed, binColor);
    stack.count = landed + 1;
    stack.instanceMatrix.needsUpdate = true;
    if (stack.instanceColor) stack.instanceColor.needsUpdate = true;
  }
  rows[bin]++;
  landed++;
  mesh.visible = false;
  updateFit();
  updateReadout();
}

function stepPhysics(h) {
  spawnTimer += h;
  if (spawnTimer >= SPAWN_INTERVAL) {
    spawnTimer -= SPAWN_INTERVAL;
    spawnBall();
  }
  for (const mesh of pool) {
    if (!mesh.visible) continue;
    const b = mesh.userData;
    b.vy -= GRAVITY * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    const rr = BALL_R + PEG_R;
    for (const row of pegRows) {
      if (Math.abs(row.y - b.y) > rr + 0.05) continue;
      for (const px of row.xs) {
        const dx = b.x - px;
        const dy = b.y - row.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          b.x = px + nx * rr;
          b.y = row.y + ny * rr;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= (1 + RESTITUTION) * vn * nx;
            b.vy -= (1 + RESTITUTION) * vn * ny;
            b.vx += (rand() - 0.5) * 0.9;
          }
        }
      }
    }
    if (b.x < -HALF + BALL_R) {
      b.x = -HALF + BALL_R;
      b.vx = Math.abs(b.vx) * WALL_BOUNCE;
    } else if (b.x > HALF - BALL_R) {
      b.x = HALF - BALL_R;
      b.vx = -Math.abs(b.vx) * WALL_BOUNCE;
    }
    const bin = binOf(b.x);
    if (b.y < FLOOR_Y + rows[bin] * SLOT_D + BALL_R) {
      landBall(mesh, bin);
    } else {
      mesh.position.set(b.x, b.y, 0.05);
    }
  }
}

let spawnTimer = 0;

function updateFit() {
  let total = 0;
  let sx = 0;
  for (let b = 0; b < BINS; b++) {
    total += rows[b];
    sx += rows[b] * binCenter(b);
  }
  let maxCount = 0;
  let variance = 0;
  if (total > 0) {
    const mu = sx / total;
    for (let b = 0; b < BINS; b++) {
      variance += rows[b] * (binCenter(b) - mu) * (binCenter(b) - mu);
      maxCount = Math.max(maxCount, rows[b]);
    }
    const sigma = Math.sqrt(variance / total);
    for (let i = 0; i < FIT_DOTS; i++) {
      const x = -HALF + ((i + 0.5) / FIT_DOTS) * BOARD_W;
      const d2 = (x - mu) * (x - mu);
      const hCount = maxCount * Math.exp(-d2 / (2 * sigma * sigma));
      fitDummy.position.set(x, FLOOR_Y + 0.15 + hCount * SLOT_D + 0.12, 0.42);
      fitDummy.scale.setScalar(hCount > 0.25 ? 1 : 0.0001);
      fitDummy.updateMatrix();
      fitDots.setMatrixAt(i, fitDummy.matrix);
    }
    fitDots.instanceMatrix.needsUpdate = true;
    fitMu = mu;
    fitSigma = sigma;
  }
}

let fitMu = 0;
let fitSigma = 0;

function updateReadout() {
  landedEl.textContent = String(landed);
  fallingEl.textContent = String(pool.filter((m) => m.visible).length);
  muEl.textContent = landed >= 8 ? fitMu.toFixed(2) : '—';
  sigmaEl.textContent = landed >= 8 ? fitSigma.toFixed(2) : '—';
}

// Pre-warm the board so the curve is already forming in the first frame.
for (let i = 0; i < PREWARM / H_STEP; i++) stepPhysics(H_STEP);
updateFit();
updateReadout();

// Live loop: fixed wall-clock sub-steps, then one render.
let prev = performance.now() / 1000;
let acc = 0;
let readoutClock = 0;
function frameLoop() {
  const now = performance.now() / 1000;
  acc += Math.min(0.05, now - prev);
  prev = now;
  let steps = 0;
  while (acc >= H_STEP && steps < 12) {
    stepPhysics(H_STEP);
    acc -= H_STEP;
    steps++;
  }
  if (steps === 12) acc = 0;
  readoutClock += 1;
  if (readoutClock % 30 === 0) fallingEl.textContent = String(pool.filter((m) => m.visible).length);
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
renderer.render(scene, camera);
requestAnimationFrame(frameLoop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
