/**
 * Billiard break. A cue ball fires into a racked set; equal-mass elastic collisions scatter
 * the pack, cushions reflect with restitution minus pocket mouths, rolling friction bleeds
 * speed off, and any ball that reaches a pocket mouth sinks away with a short animation.
 * The table is a real 2:1 plane simulated in 2D and dressed as a lit pool hall in 3D.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CUE_SPEED = 7.2; // cue ball speed on the strike
const BALL_R = 0.062;
const FRICTION = 1.05; // exponential speed loss per second
const CUSHION_REST = 0.75; // speed kept off a cushion
const BALL_REST = 0.94; // speed kept in a ball-to-ball hit
const POCKET_R = 0.088; // capture radius of a pocket mouth
const STRIKE_TIME = 0.12; // seconds of cue-stick travel before contact
// ---------------------------------------------------------------------------------------------

const BX = 1.12; // half length of the playfield
const BZ = 0.505; // half width of the playfield
const H_STEP = 1 / 120;

const stage = document.querySelector('.stage');
const breakBtn = document.querySelector('.break-btn');
const pottedEl = document.querySelector('[data-potted]');
const speedEl = document.querySelector('[data-speed]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#14110d');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.5, 1.62);
camera.lookAt(0, 0, -0.06);

scene.add(new THREE.AmbientLight(0xffe9cf, 0.32));
const lamp = new THREE.SpotLight(0xffe3b0, 42, 9, 0.95, 0.6, 2);
lamp.position.set(0, 2.6, 0);
lamp.target.position.set(0, 0, 0);
scene.add(lamp, lamp.target);

// Floor, table body, felt, wood frame, cushions.
const room = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 16),
  new THREE.MeshStandardMaterial({ color: 0x12100c, roughness: 1 })
);
room.rotation.x = -Math.PI / 2;
room.position.y = -0.55;
scene.add(room);

const body = new THREE.Mesh(
  new THREE.BoxGeometry(2 * BX + 0.5, 0.42, 2 * BZ + 0.5),
  new THREE.MeshStandardMaterial({ color: 0x2c1e13, roughness: 0.7 })
);
body.position.y = -0.21;
scene.add(body);

const felt = new THREE.Mesh(
  new THREE.PlaneGeometry(2 * BX + 0.02, 2 * BZ + 0.02),
  new THREE.MeshStandardMaterial({ color: 0x1d5c40, roughness: 0.9 })
);
felt.rotation.x = -Math.PI / 2;
felt.position.y = 0.001;
scene.add(felt);

const wood = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.55, metalness: 0.08 });
const cushionMat = new THREE.MeshStandardMaterial({ color: 0x174d36, roughness: 0.85 });
[
  [2 * BX + 0.5, 0.24, 0, BZ + 0.19],
  [2 * BX + 0.5, 0.24, 0, -BZ - 0.19],
  [0.24, 2 * BZ + 0.5, BX + 0.19, 0],
  [0.24, 2 * BZ + 0.5, -BX - 0.19, 0],
].forEach(([w, d, x, z]) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), wood);
  rail.position.set(x, 0.07, z);
  scene.add(rail);
});
[
  [2 * BX + 0.26, 0.13, 0, BZ + 0.065],
  [2 * BX + 0.26, 0.13, 0, -BZ - 0.065],
].forEach(([w, d, x, z]) => {
  const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.075, d), cushionMat);
  c.position.set(x, 0.037, z);
  scene.add(c);
});
[[BX + 0.065, 0], [-BX - 0.065, 0]].forEach(([x]) => {
  const c = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 2 * BZ + 0.26), cushionMat);
  c.position.set(x, 0.037, 0);
  scene.add(c);
});

// Pockets and rail sights.
const pocketMat = new THREE.MeshBasicMaterial({ color: 0x05070a });
const POCKETS = [
  [BX, BZ], [BX, -BZ], [-BX, BZ], [-BX, -BZ], [0, BZ + 0.01], [0, -BZ - 0.01],
];
for (const [x, z] of POCKETS) {
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.078, 20), pocketMat);
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(x, 0.002, z);
  scene.add(hole);
}
{
  const sightMat = new THREE.MeshStandardMaterial({ color: 0xe8ddc4, roughness: 0.5 });
  const sights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.024, 0.006, 0.012), sightMat, 18);
  const dummy = new THREE.Object3D();
  let i = 0;
  for (let k = 1; k <= 7; k++) {
    if (k === 4) continue;
    const x = -BX + (k / 4) * BX;
    dummy.position.set(x, 0.075, BZ + 0.19);
    dummy.updateMatrix();
    sights.setMatrixAt(i++, dummy.matrix);
    dummy.position.set(x, 0.075, -BZ - 0.19);
    dummy.updateMatrix();
    sights.setMatrixAt(i++, dummy.matrix);
  }
  for (let k = 1; k <= 3; k++) {
    const z = -BZ + (k / 2) * BZ;
    dummy.position.set(BX + 0.19, 0.075, z);
    dummy.updateMatrix();
    sights.setMatrixAt(i++, dummy.matrix);
    dummy.position.set(-BX - 0.19, 0.075, z);
    dummy.updateMatrix();
    sights.setMatrixAt(i++, dummy.matrix);
  }
  scene.add(sights);
}

// Hanging lamp over the table.
const lampBar = new THREE.Mesh(
  new THREE.BoxGeometry(1.7, 0.06, 0.55),
  new THREE.MeshStandardMaterial({ color: 0x242a20, emissive: 0xffe9b8, emissiveIntensity: 1.6, roughness: 0.4 })
);
lampBar.position.set(0, 1.55, 0);
scene.add(lampBar);
for (const x of [-0.7, 0.7]) {
  const wire = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.9, 0.008), new THREE.MeshBasicMaterial({ color: 0x0c0a08 }));
  wire.position.set(x, 2.0, 0);
  scene.add(wire);
}

// --- Balls ------------------------------------------------------------------------------------
function ballTexture(n) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const COLORS = ['#eab63c', '#2d5da7', '#c33627', '#6d4a9c', '#df7226', '#2e7d4f', '#8a3038'];
  if (n === 0) {
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#c33627';
    ctx.beginPath();
    ctx.arc(64, 32, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const striped = n >= 9;
    const color = COLORS[(striped ? n - 9 : n - 1) % 7];
    ctx.fillStyle = striped ? '#f4f1ea' : color;
    ctx.fillRect(0, 0, 128, 64);
    if (striped) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 18, 128, 28);
    }
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath();
    ctx.arc(64, 32, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17181c';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), 64, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ballGeo = new THREE.SphereGeometry(BALL_R, 24, 16);
const RACK_ORDER = [1, 9, 2, 10, 8, 3, 11, 14, 4, 7, 12, 6, 13, 5, 15];
const balls = [];
for (let n = 0; n <= 15; n++) {
  const mat = new THREE.MeshStandardMaterial({ map: ballTexture(n), roughness: 0.18, metalness: 0 });
  const mesh = new THREE.Mesh(ballGeo, mat);
  scene.add(mesh);
  balls.push({ mesh, n, x: 0, z: 0, vx: 0, vz: 0, active: true, sinking: false, sinkT: 0, pocket: null });
}
const cue = balls[0];

function rackPositions() {
  let seed = 3;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  cue.x = -0.62;
  cue.z = (rnd() - 0.5) * 0.02;
  let i = 0;
  for (let row = 0; row < 5; row++) {
    for (let j = 0; j <= row; j++) {
      const b = balls[RACK_ORDER[i++]];
      b.x = 0.58 + row * (2 * BALL_R * 0.876);
      b.z = (j - row / 2) * (2 * BALL_R + 0.004) + (rnd() - 0.5) * 0.004;
    }
  }
}

let potted = 0;
function resetRack() {
  rackPositions();
  for (const b of balls) {
    b.vx = 0;
    b.vz = 0;
    b.active = true;
    b.sinking = false;
    b.sinkT = 0;
    b.mesh.visible = true;
    b.mesh.scale.setScalar(1);
    b.mesh.position.set(b.x, BALL_R, b.z);
    b.mesh.rotation.set(0, 0, 0);
  }
  potted = 0;
  pottedEl.textContent = '00';
}

// Cue stick, shown only for the strike.
const stick = new THREE.Group();
const stickBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.011, 0.02, 1.5, 12),
  new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.5 })
);
stickBody.rotation.z = -Math.PI / 2;
const stickTip = new THREE.Mesh(
  new THREE.CylinderGeometry(0.011, 0.011, 0.03, 10),
  new THREE.MeshStandardMaterial({ color: 0x7a92a8, roughness: 0.6 })
);
stickTip.rotation.z = -Math.PI / 2;
stickTip.position.x = 0.75;
stick.add(stickBody, stickTip);
stick.visible = false;
scene.add(stick);

// --- Simulation -------------------------------------------------------------------------------
let state = 'idle'; // idle -> striking -> live
let strikeT = 0;

function breakRack() {
  resetRack();
  state = 'striking';
  strikeT = 0;
  stick.visible = true;
}

function nearMouth(x, z) {
  for (const [px, pz] of POCKETS) {
    if (Math.abs(x - px) < 0.18 && Math.abs(z - pz) < 0.18) return true;
  }
  return false;
}

function step(h) {
  if (state === 'striking') {
    strikeT += h;
    const pull = Math.max(0, 0.35 * (1 - strikeT / STRIKE_TIME));
    stick.position.set(cue.x - 0.75 - pull, 0.09, cue.z);
    if (strikeT >= STRIKE_TIME) {
      cue.vx = CUE_SPEED;
      cue.vz = (Math.random() - 0.5) * 0.24;
      state = 'live';
    }
  } else if (state === 'live' && strikeT > 0) {
    strikeT += h;
    stick.position.x += h * 2.2;
    if (strikeT > STRIKE_TIME + 0.22) {
      stick.visible = false;
      strikeT = 0;
    }
  }

  for (const b of balls) {
    if (!b.active) continue;
    if (b.sinking) {
      b.sinkT += h;
      const k = Math.min(1, b.sinkT / 0.45);
      const [px, pz] = POCKETS[b.pocket];
      b.mesh.position.set(b.x + (px - b.x) * k, BALL_R - 0.14 * k, b.z + (pz - b.z) * k);
      b.mesh.scale.setScalar(1 - 0.55 * k);
      if (k >= 1) {
        b.active = false;
        b.mesh.visible = false;
        potted++;
        pottedEl.textContent = String(potted).padStart(2, '0');
      }
      continue;
    }
    const sp0 = Math.hypot(b.vx, b.vz);
    if (sp0 > 0) {
      const drag = Math.exp(-FRICTION * h);
      b.vx *= drag;
      b.vz *= drag;
      if (Math.hypot(b.vx, b.vz) < 0.04) {
        b.vx = 0;
        b.vz = 0;
      }
      b.x += b.vx * h;
      b.z += b.vz * h;
    }
    // Pocket capture.
    for (let pi = 0; pi < POCKETS.length; pi++) {
      const [px, pz] = POCKETS[pi];
      const dx = b.x - px;
      const dz = b.z - pz;
      if (dx * dx + dz * dz < POCKET_R * POCKET_R) {
        b.sinking = true;
        b.sinkT = 0;
        b.pocket = pi;
        b.vx = 0;
        b.vz = 0;
        break;
      }
    }
    if (b.sinking) continue;
    // Cushions, with pocket mouths left open.
    if (!nearMouth(b.x, b.z)) {
      if (b.x > BX - BALL_R) {
        b.x = BX - BALL_R;
        b.vx = -Math.abs(b.vx) * CUSHION_REST;
      } else if (b.x < -(BX - BALL_R)) {
        b.x = -(BX - BALL_R);
        b.vx = Math.abs(b.vx) * CUSHION_REST;
      }
      if (b.z > BZ - BALL_R) {
        b.z = BZ - BALL_R;
        b.vz = -Math.abs(b.vz) * CUSHION_REST;
      } else if (b.z < -(BZ - BALL_R)) {
        b.z = -(BZ - BALL_R);
        b.vz = Math.abs(b.vz) * CUSHION_REST;
      }
    } else {
      b.x = Math.max(-BX - 0.04, Math.min(BX + 0.04, b.x));
      b.z = Math.max(-BZ - 0.04, Math.min(BZ + 0.04, b.z));
    }
    b.mesh.position.set(b.x, BALL_R, b.z);
    // Rolling rotation.
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0.01) {
      const axis = new THREE.Vector3(b.vz / sp, 0, -b.vx / sp);
      b.mesh.rotateOnWorldAxis(axis, (sp * h) / BALL_R);
    }
  }

  // Ball-to-ball elastic collisions.
  const minD = 2 * BALL_R;
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (!a.active || a.sinking) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const c = balls[j];
      if (!c.active || c.sinking) continue;
      const dx = c.x - a.x;
      const dz = c.z - a.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = (minD - d) / 2;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        c.x += nx * overlap;
        c.z += nz * overlap;
        const rvn = (c.vx - a.vx) * nx + (c.vz - a.vz) * nz;
        if (rvn < 0) {
          const imp = (-(1 + BALL_REST) * rvn) / 2;
          a.vx -= imp * nx;
          a.vz -= imp * nz;
          c.vx += imp * nx;
          c.vz += imp * nz;
        }
      }
    }
  }
}

resetRack();

let prev = performance.now() / 1000;
let acc = 0;
let speedReadout = '';
function frameLoop() {
  const now = performance.now() / 1000;
  acc += Math.min(0.05, now - prev);
  prev = now;
  let steps = 0;
  while (acc >= H_STEP && steps < 14) {
    step(H_STEP);
    acc -= H_STEP;
    steps++;
  }
  if (steps === 14) acc = 0;
  let fastest = 0;
  for (const b of balls) {
    if (b.active && !b.sinking) fastest = Math.max(fastest, Math.hypot(b.vx, b.vz));
  }
  const text = fastest.toFixed(1);
  if (text !== speedReadout) {
    speedReadout = text;
    speedEl.textContent = text;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
renderer.render(scene, camera);
requestAnimationFrame(frameLoop);

breakBtn.addEventListener('click', breakRack);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
