/**
 * Hoop shot with a simulated net. On click a basketball launches along a parabola solved to
 * pass through the rim centre at a fixed flight time. The net is a verlet lattice: twelve
 * strands over seven rings, held by distance constraints, pinned to the rim; the ball simply
 * collides with the nodes, so the swish, the bulge and the settle all emerge from the cloth
 * simulation. The ball continues ballistically, bounces on the hardwood, and a fresh one
 * waits at the same spot for the next click.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHOT_T = 1.15; // seconds of flight from launch to rim centre
const GRAVITY = 8.6; // ball gravity
const START = [-1.9, 1.1, 0.8]; // launch spot
const BALL_R = 0.121;
const RIM_R = 0.2286;
const RIM_Y = 3.05;
const NET_RINGS = 7; // rings of the net lattice
const NET_SEGS = 12; // strands around
const NET_LEN = 0.42; // net depth below the rim
const ITER = 3; // constraint relaxation iterations
const NET_DAMP = 0.96; // velocity kept per verlet step
// ---------------------------------------------------------------------------------------------

const H_STEP = 1 / 120;
const stage = document.querySelector('.stage');
const shootBtn = document.querySelector('.shoot-btn');
const shotsEl = document.querySelector('[data-shots]');
const madeEl = document.querySelector('[data-made]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17130e');
scene.fog = new THREE.FogExp2(0x17130e, 0.075);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(-2.9, 1.5, 3.2);
camera.lookAt(-0.2, 2.2, 0);

scene.add(new THREE.HemisphereLight(0x8a7a68, 0x241c14, 0.65));
const spot = new THREE.SpotLight(0xffe0ae, 65, 16, 1.0, 0.55, 2);
spot.position.set(0, 6.5, 1.2);
spot.target.position.set(0, 2.5, 0);
scene.add(spot, spot.target);

// --- Hardwood with court markings -------------------------------------------------------------
function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  for (let x = 0; x < 1024; x += 64) {
    const tone = 52 + ((x / 64) % 3) * 4;
    ctx.fillStyle = `hsl(33, 42%, ${tone}%)`;
    ctx.fillRect(x, 0, 64, 768);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 0, 2, 768);
  }
  // The floor plane spans x -9..9, z -6.5..6.5; hoop baseline sits at z = -1.3.
  const u = (wx) => ((wx + 9) / 18) * 1024;
  const v = (wz) => ((wz + 6.5) / 13) * 768;
  ctx.fillStyle = 'rgba(122, 44, 36, 0.42)';
  ctx.fillRect(u(-1.8), v(-1.3), u(1.8) - u(-1.8), v(2.9) - v(-1.3));
  ctx.strokeStyle = '#f3ead8';
  ctx.lineWidth = 5;
  ctx.strokeRect(u(-1.8), v(-1.3), u(1.8) - u(-1.8), v(2.9) - v(-1.3));
  ctx.beginPath();
  ctx.arc(u(0), v(2.9), 60, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(u(0), v(-1.3), 6.75 * (1024 / 18), -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(18, 13),
  new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.75 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Back wall and hoop structure.
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 10),
  new THREE.MeshStandardMaterial({ color: 0x1d1712, roughness: 1 })
);
wall.position.set(0, 4, -7.2);
scene.add(wall);

const backboard = new THREE.Mesh(
  new THREE.BoxGeometry(1.83, 1.07, 0.05),
  new THREE.MeshPhysicalMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.28, roughness: 0.15, metalness: 0 })
);
backboard.position.set(0, 3.44, -0.42);
scene.add(backboard);

function squareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = 'rgba(245, 240, 228, 0.95)';
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 26, 80, 56);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const square = new THREE.Mesh(
  new THREE.PlaneGeometry(0.59, 0.45),
  new THREE.MeshBasicMaterial({ map: squareTexture(), transparent: true })
);
square.position.set(0, 3.36, -0.392);
scene.add(square);

const pole = new THREE.Mesh(
  new THREE.BoxGeometry(0.13, 3.95, 0.13),
  new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6, metalness: 0.3 })
);
pole.position.set(0, 1.97, -1.15);
scene.add(pole);
const pad = new THREE.Mesh(
  new THREE.BoxGeometry(0.3, 0.7, 0.3),
  new THREE.MeshStandardMaterial({ color: 0xc75222, roughness: 0.7 })
);
pad.position.set(0, 0.36, -1.15);
scene.add(pad);
const arm = new THREE.Mesh(
  new THREE.BoxGeometry(0.1, 0.08, 0.85),
  new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6, metalness: 0.3 })
);
arm.position.set(0, 3.62, -0.78);
scene.add(arm);
const plate = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 0.12, 0.1),
  new THREE.MeshStandardMaterial({ color: 0xe0521f, roughness: 0.5, metalness: 0.4 })
);
plate.position.set(0, RIM_Y, -0.32);
scene.add(plate);

const rim = new THREE.Mesh(
  new THREE.TorusGeometry(RIM_R, 0.021, 10, 28),
  new THREE.MeshStandardMaterial({ color: 0xe0521f, roughness: 0.45, metalness: 0.35 })
);
rim.rotation.x = Math.PI / 2;
rim.position.set(0, RIM_Y, 0);
scene.add(rim);

// --- The net: verlet lattice ------------------------------------------------------------------
const nodes = [];
const pairs = [];
for (let k = 0; k < NET_RINGS; k++) {
  const radius = RIM_R * 0.98 * (1 - (0.55 * k) / (NET_RINGS - 1));
  const y = RIM_Y - 0.02 - (k * NET_LEN) / (NET_RINGS - 1);
  for (let i = 0; i < NET_SEGS; i++) {
    const a = ((i + (k % 2) * 0.5) / NET_SEGS) * Math.PI * 2;
    const p = new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius);
    nodes.push({ p, prev: p.clone(), pinned: k === 0 });
  }
}
const idx = (k, i) => k * NET_SEGS + i;
for (let k = 0; k < NET_RINGS - 1; k++) {
  for (let i = 0; i < NET_SEGS; i++) {
    pairs.push([idx(k, i), idx(k + 1, i)]);
    pairs.push([idx(k, i), idx(k + 1, (i + 1) % NET_SEGS)]);
  }
}
for (let i = 0; i < NET_SEGS; i++) pairs.push([idx(NET_RINGS - 1, i), idx(NET_RINGS - 1, (i + 1) % NET_SEGS)]);
const REST = pairs.map(([a, b]) => nodes[a].p.distanceTo(nodes[b].p));

const netGeo = new THREE.BufferGeometry();
const netPos = new Float32Array(pairs.length * 6);
netGeo.setAttribute('position', new THREE.BufferAttribute(netPos, 3).setUsage(THREE.DynamicDrawUsage));
const net = new THREE.LineSegments(
  netGeo,
  new THREE.LineBasicMaterial({ color: 0xf5f5f0, transparent: true, opacity: 0.92 })
);
net.frustumCulled = false;
scene.add(net);

function updateNetGeometry() {
  let o = 0;
  for (const [a, b] of pairs) {
    const pa = nodes[a].p;
    const pb = nodes[b].p;
    netPos[o++] = pa.x;
    netPos[o++] = pa.y;
    netPos[o++] = pa.z;
    netPos[o++] = pb.x;
    netPos[o++] = pb.y;
    netPos[o++] = pb.z;
  }
  netGeo.attributes.position.needsUpdate = true;
}

function stepNet(h, ballPos, ballOn) {
  const g = 5.5 * h * h;
  for (const node of nodes) {
    if (node.pinned) continue;
    const vx = (node.p.x - node.prev.x) * NET_DAMP;
    const vy = (node.p.y - node.prev.y) * NET_DAMP;
    const vz = (node.p.z - node.prev.z) * NET_DAMP;
    node.prev.copy(node.p);
    node.p.x += vx;
    node.p.y += vy - g;
    node.p.z += vz;
  }
  // A faint idle sway so the net never looks frozen (applied to prev too, so it stays a
  // position nudge rather than injecting momentum).
  const sway = Math.sin(performance.now() * 0.0013) * 0.00035;
  for (const node of nodes) {
    if (!node.pinned) {
      node.p.x += sway;
      node.prev.x += sway;
    }
  }
  for (let it = 0; it < ITER; it++) {
    for (let pi = 0; pi < pairs.length; pi++) {
      const na = nodes[pairs[pi][0]];
      const nb = nodes[pairs[pi][1]];
      const dx = nb.p.x - na.p.x;
      const dy = nb.p.y - na.p.y;
      const dz = nb.p.z - na.p.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const diff = (d - REST[pi]) / d;
      const wa = na.pinned ? 0 : 0.5;
      const wb = nb.pinned ? 0 : 0.5;
      const s = wa + wb || 1;
      na.p.x += dx * diff * ((wa / s) * 0.9);
      na.p.y += dy * diff * ((wa / s) * 0.9);
      na.p.z += dz * diff * ((wa / s) * 0.9);
      nb.p.x -= dx * diff * ((wb / s) * 0.9);
      nb.p.y -= dy * diff * ((wb / s) * 0.9);
      nb.p.z -= dz * diff * ((wb / s) * 0.9);
    }
    if (ballOn) {
      for (const node of nodes) {
        if (node.pinned) continue;
        const dx = node.p.x - ballPos.x;
        const dy = node.p.y - ballPos.y;
        const dz = node.p.z - ballPos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        const minD = BALL_R + 0.012;
        if (d2 < minD * minD && d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = (minD - d) / d;
          node.p.x += dx * push;
          node.p.y += dy * push;
          node.p.z += dz * push;
        }
      }
    }
  }
}

// --- The ball ---------------------------------------------------------------------------------
function ballTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e8712a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#241408';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(256, 64);
  ctx.stroke();
  for (const x of [0, 128, 256]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.quadraticCurveTo(96, 64, 32, 128);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(224, 0);
  ctx.quadraticCurveTo(160, 64, 224, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_R, 24, 18),
  new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.62 })
);
scene.add(ball);

const ballPos = new THREE.Vector3(...START);
const ballVel = new THREE.Vector3();
let ballState = 'ready'; // ready | flying | fading
let restClock = 0;
let fadeK = 1;
let shots = 0;
let made = 0;
const launchVel = new THREE.Vector3(
  (0 - START[0]) / SHOT_T,
  (RIM_Y - START[1]) / SHOT_T + 0.5 * GRAVITY * SHOT_T,
  (0 - START[2]) / SHOT_T
);

function shoot() {
  ballPos.set(START[0], START[1], START[2]);
  ballVel.copy(launchVel);
  ballState = 'flying';
  fadeK = 1;
  ball.scale.setScalar(1);
  ball.visible = true;
  shots++;
  shotsEl.textContent = String(shots);
}

function stepBall(h) {
  if (ballState !== 'flying') return;
  const prevY = ballPos.y;
  ballVel.y -= GRAVITY * h;
  ballPos.addScaledVector(ballVel, h);
  // Swish: on the way down through the rim plane, kill most of the horizontal carry.
  if (
    prevY >= RIM_Y &&
    ballPos.y < RIM_Y &&
    ballVel.y < 0 &&
    Math.hypot(ballPos.x, ballPos.z) < RIM_R * 1.15 &&
    !ball.userData.scored
  ) {
    ballVel.x *= 0.22;
    ballVel.z *= 0.22;
    ball.userData.scored = true;
    made++;
    madeEl.textContent = String(made);
  }
  if (ballPos.y < BALL_R) {
    ballPos.y = BALL_R;
    ballVel.y = -ballVel.y * 0.52;
    ballVel.x *= 0.72;
    ballVel.z *= 0.72;
    if (ballVel.length() < 0.5) {
      ballState = 'fading';
      restClock = 0;
    }
  }
  // Rolling spin.
  const sp = Math.hypot(ballVel.x, ballVel.z);
  if (sp > 0.05) {
    const axis = new THREE.Vector3(ballVel.z / sp, 0, -ballVel.x / sp);
    ball.rotateOnWorldAxis(axis, (sp * h) / BALL_R * 0.7);
  }
  ball.position.copy(ballPos);
}

function stepFade(h) {
  if (ballState !== 'fading') return;
  restClock += h;
  if (restClock > 0.8) {
    fadeK -= h / 0.3;
    if (fadeK <= 0) {
      ballState = 'ready';
      ballPos.set(START[0], START[1], START[2]);
      ballVel.set(0, 0, 0);
      ball.userData.scored = false;
      ball.rotation.set(0, 0, 0);
      ball.position.copy(ballPos);
      ball.scale.setScalar(1);
    } else {
      ball.scale.setScalar(fadeK);
    }
  }
}

ball.position.copy(ballPos);

// --- Loop -------------------------------------------------------------------------------------
let prev = performance.now() / 1000;
let acc = 0;
function frameLoop() {
  const now = performance.now() / 1000;
  acc += Math.min(0.05, now - prev);
  prev = now;
  let steps = 0;
  while (acc >= H_STEP && steps < 8) {
    stepBall(H_STEP);
    stepNet(H_STEP, ballPos, ballState === 'flying' || ballState === 'fading');
    stepFade(H_STEP);
    acc -= H_STEP;
    steps++;
  }
  if (steps === 8) acc = 0;
  updateNetGeometry();
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
renderer.render(scene, camera);
updateNetGeometry();
requestAnimationFrame(frameLoop);

shootBtn.addEventListener('click', shoot);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
