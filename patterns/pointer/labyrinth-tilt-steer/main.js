/**
 * Labyrinth tilt-steer. A walnut maze on brass gimbal rings tilts toward the pointer; a steel
 * marble rolls under gravity, is caught by the wells (dark pits) and respawns in the start
 * tray. The brass-ringed well is the finish. A gentle ambient sway keeps the board alive
 * before the pointer arrives.
 */

// --- Tunables ----------------------------------------------------------------------------
const MAX_TILT = 0.15; // radians the board banks at full pointer deflection
const GRAVITY = 30; // acceleration of the marble at full bank
const FOLLOW = 3.0; // how fast the board's tilt chases the pointer
const REST = 0.38; // restitution against the walls
const MARBLE_R = 0.4;
// -----------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tiltOut = document.querySelector('[data-tilt]');
const fallsOut = document.querySelector('[data-falls]');
const stateOut = document.querySelector('[data-state]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#161009');
scene.fog = new THREE.Fog('#161009', 33, 63);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(-5.35, 20.85, 16.8);
camera.lookAt(-2.8, 0.6, 0);

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

scene.add(new THREE.HemisphereLight(0x5a4c38, 0x171009, 0.8));
const key = new THREE.DirectionalLight(0xfff2df, 1.7);
key.position.set(7, 12, 5);
scene.add(key);
const ember = new THREE.PointLight(0xff9a4a, 50, 40, 2);
ember.position.set(-7, 5, 7);
scene.add(ember);

// --- Materials ----------------------------------------------------------------------------
function makeWood() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#5b3d24';
  x.fillRect(0, 0, 512, 512);
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const y0 = rnd() * 512;
    const amp = 3 + rnd() * 10;
    const per = 0.008 + rnd() * 0.02;
    x.strokeStyle = rnd() > 0.5 ? `rgba(0,0,0,${0.05 + rnd() * 0.1})` : `rgba(255,220,170,${0.04 + rnd() * 0.07})`;
    x.lineWidth = 0.6 + rnd() * 2.4;
    x.beginPath();
    for (let px = 0; px <= 512; px += 8) {
      const py = y0 + Math.sin(px * per * Math.PI * 2 + i) * amp;
      if (px === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const woodMap = makeWood();
const walnut = new THREE.MeshStandardMaterial({ map: woodMap, color: 0xb59a78, roughness: 0.55, metalness: 0, envMapIntensity: 0.5 });
const darkWood = new THREE.MeshStandardMaterial({ map: woodMap, color: 0x6b4a2e, roughness: 0.6, metalness: 0, envMapIntensity: 0.4 });
const brass = new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 1, roughness: 0.28, envMapIntensity: 1.2 });
const steel = new THREE.MeshStandardMaterial({ color: 0xcfd6dd, metalness: 1, roughness: 0.16, envMapIntensity: 1.3 });

function makeRadial(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Board ---------------------------------------------------------------------------------
const board = new THREE.Group();
scene.add(board);

const top = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.6, 10.4), walnut);
board.add(top);
const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.8, 11.4), darkWood);
frameMesh.position.y = -0.14;
board.add(frameMesh);

// Walls: rim, start tray, and the maze. [cx, cz, width, depth]
const WALLS = [
  [0, -5.15, 10.9, 0.5], [0, 5.15, 10.9, 0.5], [-5.15, 0, 0.5, 10.9], [5.15, 0, 0.5, 10.9],
  [-3.3, -4.6, 2.6, 0.4], [-2.0, -3.6, 0.4, 2.2], [-3.5, -2.5, 0.8, 0.4],
  [-0.8, -2.3, 3.4, 0.4], [2.3, -3.2, 0.4, 2.6], [3.9, -0.7, 0.4, 3.0],
  [0.7, 0.3, 3.0, 0.4], [-2.3, 1.5, 0.4, 2.6], [0.1, 2.7, 2.4, 0.4],
  [3.0, 1.9, 0.4, 1.8], [-1.3, 4.1, 2.0, 0.4],
];
const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), darkWood, WALLS.length);
{
  const dummy = new THREE.Object3D();
  WALLS.forEach(([cx, cz, w, d], i) => {
    dummy.position.set(cx, 0.575, cz);
    dummy.scale.set(w, 0.55, d);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    wallMesh.setMatrixAt(i, dummy.matrix);
  });
}
board.add(wallMesh);

// Pits (the wells to avoid) and the brass-ringed finish.
const pitTex = makeRadial('#060302', '#3a2517');
const HOLES = [[-1.5, -3.4], [1.3, -1.1], [-3.2, -0.6], [1.9, 1.3], [-0.7, 1.9], [1.7, 4.2]];
const pitGeo = new THREE.CircleGeometry(0.42, 28);
const pitMat = new THREE.MeshBasicMaterial({ map: pitTex });
for (const [hx, hz] of HOLES) {
  const pit = new THREE.Mesh(pitGeo, pitMat);
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(hx, 0.312, hz);
  board.add(pit);
}
const FINISH = { x: 3.5, z: 3.5, r: 0.85 };
const well = new THREE.Mesh(new THREE.CircleGeometry(FINISH.r, 36), pitMat);
well.rotation.x = -Math.PI / 2;
well.position.set(FINISH.x, 0.312, FINISH.z);
board.add(well);
const finishRing = new THREE.Mesh(new THREE.TorusGeometry(FINISH.r + 0.06, 0.09, 12, 48), brass);
finishRing.rotation.x = Math.PI / 2;
finishRing.position.set(FINISH.x, 0.34, FINISH.z);
board.add(finishRing);

// Marble and its blob shadow.
const marble = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R, 32, 20), steel);
board.add(marble);
const blobTex = makeRadial('rgba(8,5,3,0.85)', 'rgba(8,5,3,0)');
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 }));
blob.rotation.x = -Math.PI / 2;
blob.position.y = 0.318;
board.add(blob);

// --- Gimbal stand ---------------------------------------------------------------------------
const ringMat = brass;
const ring1Group = new THREE.Group();
const ring1 = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.16, 12, 72), ringMat);
ring1.rotation.x = Math.PI / 2;
ring1Group.add(ring1);
ring1Group.position.y = -0.05;
scene.add(ring1Group);
const ring2Group = new THREE.Group();
const ring2 = new THREE.Mesh(new THREE.TorusGeometry(7.85, 0.11, 12, 72), ringMat);
ring2.rotation.x = Math.PI / 2;
ring2Group.add(ring2);
ring2Group.position.y = -0.45;
scene.add(ring2Group);
const basePlate = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.7, 13.6), darkWood);
basePlate.position.y = -1.5;
scene.add(basePlate);
for (const [px, pz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.3, 12), brass);
  post.position.set(px, -0.85, pz);
  scene.add(post);
}

// --- Simulation ------------------------------------------------------------------------------
const m = { x: 0.2, z: -3.9, vx: 0, vz: 0 };
const SPAWN = { x: 0.2, z: -3.9 };
// On load, before any pointer move, the marble waits at its start point on the board surface.
marble.position.set(SPAWN.x, 0.7, SPAWN.z);
blob.position.set(SPAWN.x, 0.318, SPAWN.z);
const KICK = { vx: -2.2, vz: 0.5 }; // the run's launch once the pointer arrives
const KICK_DELAY = 0.35; // s the marble waits for the tilt to settle before the run
let launched = false;
let launchT = -1;
let state = 'roll'; // roll | fall | solve | spawn
let stateT = 0;
let falls = 0;
const tilt = { x: 0, z: 0 };
const ringTilt = { x: 0, z: 0 };
const pointer = { x: 0, y: 0, has: false };
const boxes = WALLS.map(([cx, cz, w, d]) => ({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 }));

window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  pointer.has = true;
});

function physics(dt) {
  const steps = 3;
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    m.vx += GRAVITY * -tilt.z * h;
    m.vz += GRAVITY * tilt.x * h;
    m.vx *= 0.995;
    m.vz *= 0.995;
    m.x += m.vx * h;
    m.z += m.vz * h;
    for (const b of boxes) {
      const nx = Math.max(b.x0, Math.min(b.x1, m.x));
      const nz = Math.max(b.z0, Math.min(b.z1, m.z));
      let dx = m.x - nx;
      let dz = m.z - nz;
      let d2 = dx * dx + dz * dz;
      if (d2 < MARBLE_R * MARBLE_R) {
        let d = Math.sqrt(d2);
        if (d < 1e-4) {
          const pen = [m.x - b.x0 + MARBLE_R, b.x1 - m.x + MARBLE_R, m.z - b.z0 + MARBLE_R, b.z1 - m.z + MARBLE_R];
          const min = Math.min(...pen);
          if (min === pen[0]) { m.x = b.x0 - MARBLE_R; m.vx = -Math.abs(m.vx) * REST; }
          else if (min === pen[1]) { m.x = b.x1 + MARBLE_R; m.vx = Math.abs(m.vx) * REST; }
          else if (min === pen[2]) { m.z = b.z0 - MARBLE_R; m.vz = -Math.abs(m.vz) * REST; }
          else { m.z = b.z1 + MARBLE_R; m.vz = Math.abs(m.vz) * REST; }
        } else {
          const push = (MARBLE_R - d) / d;
          m.x += dx * push;
          m.z += dz * push;
          const vn = (m.vx * dx + m.vz * dz) / d;
          if (vn < 0) {
            m.vx -= (1 + REST) * vn * (dx / d);
            m.vz -= (1 + REST) * vn * (dz / d);
          }
        }
      }
    }
  }
}

function respawn() {
  m.x = SPAWN.x;
  m.z = SPAWN.z;
  m.vx = 1.6;
  m.vz = 2.2;
  marble.position.x = m.x;
  marble.position.z = m.z;
  state = 'spawn';
  stateT = 0;
}

function step(now) {
  const dt = Math.min(0.033, (now - (step.prev || now)) / 1000);
  step.prev = now;
  const t = now / 1000;

  // Ambient sway, blended toward the pointer's bank once it arrives.
  const swayX = Math.sin(t * 0.55) * 0.07 + Math.sin(t * 0.23) * 0.04;
  const swayZ = Math.cos(t * 0.41) * 0.07;
  let targetX = pointer.has ? pointer.y * MAX_TILT + swayX * 0.3 : swayX;
  let targetZ = pointer.has ? -pointer.x * MAX_TILT + swayZ * 0.3 : swayZ;
  tilt.x += (targetX - tilt.x) * Math.min(1, dt * FOLLOW);
  tilt.z += (targetZ - tilt.z) * Math.min(1, dt * FOLLOW);
  board.rotation.x = tilt.x;
  board.rotation.z = tilt.z;
  ringTilt.x += (-tilt.x * 0.55 - ringTilt.x) * Math.min(1, dt * FOLLOW * 0.6);
  ringTilt.z += (-tilt.z * 0.55 - ringTilt.z) * Math.min(1, dt * FOLLOW * 0.6);
  ring1Group.rotation.x = ringTilt.x;
  ring1Group.rotation.z = ringTilt.z;
  ring2Group.rotation.x += (-tilt.x * 0.28 - ring2Group.rotation.x) * Math.min(1, dt * FOLLOW * 0.35);
  ring2Group.rotation.z += (-tilt.z * 0.28 - ring2Group.rotation.z) * Math.min(1, dt * FOLLOW * 0.35);

  if (!pointer.has) {
    // Marble waits at the start while only the ambient sway moves the board.
    marble.position.set(SPAWN.x, 0.7, SPAWN.z);
    blob.position.set(SPAWN.x, 0.318, SPAWN.z);
  } else {
    if (!launched) {
      if (launchT < 0) launchT = t;
      if (t - launchT > KICK_DELAY) {
        launched = true;
        m.x = SPAWN.x;
        m.z = SPAWN.z;
        m.vx = KICK.vx;
        m.vz = KICK.vz;
      }
    }
    if (state === 'roll') {
    physics(dt);
    // Wells pull, catch and swallow the marble; the finish ring solves the run.
    for (const [hx, hz] of HOLES) {
      const dx = hx - m.x;
      const dz = hz - m.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.62) {
        m.vx += dx * 6 * dt;
        m.vz += dz * 6 * dt;
        if (d < 0.2) {
          state = 'fall';
          stateT = 0;
          falls++;
          stateOut.textContent = 'fell — restart';
        }
      }
    }
    const fdx = FINISH.x - m.x;
    const fdz = FINISH.z - m.z;
    const fd = Math.hypot(fdx, fdz);
    if (fd < FINISH.r) {
      m.vx += fdx * 10 * dt;
      m.vz += fdz * 10 * dt;
      if (fd < FINISH.r * 0.45) {
        state = 'solve';
        stateT = 0;
        stateOut.textContent = 'solved — resetting';
      }
    }
  } else {
    stateT += dt;
    if (state === 'fall' || state === 'solve') {
      marble.position.y = 0.7 - Math.min(0.5, stateT * stateT * 2.2);
      const sc = Math.max(0.15, 1 - stateT * 1.4);
      marble.scale.setScalar(sc);
      blob.material.opacity = Math.max(0, 0.55 - stateT * 0.9);
      if (state === 'solve') {
        finishRing.material.emissive = new THREE.Color(0xffa64d);
        finishRing.material.emissiveIntensity = Math.sin(Math.min(1, stateT / 1.2) * Math.PI) * 1.6;
      }
      if (stateT > 0.75) respawn();
    } else if (state === 'spawn') {
      marble.position.y = 0.7 + (1 - Math.min(1, stateT / 0.28)) * 1.2;
      marble.scale.setScalar(0.25 + 0.75 * Math.min(1, stateT / 0.28));
      blob.material.opacity = 0.3 * Math.min(1, stateT / 0.28);
      if (stateT > 0.32) {
        state = 'roll';
        stateOut.textContent = 'in play';
      }
    }
  }

  if (state === 'roll') {
    marble.position.set(m.x, 0.7, m.z);
    marble.scale.setScalar(1);
    marble.rotation.x += (m.vz / MARBLE_R) * dt;
    marble.rotation.z -= (m.vx / MARBLE_R) * dt;
    blob.position.set(m.x, 0.318, m.z);
    blob.material.opacity = 0.55;
  } else {
    blob.position.set(marble.position.x, 0.318, marble.position.z);
  }
  }

  tiltOut.textContent = (Math.hypot(tilt.x, tilt.z) * 57.3).toFixed(1) + '°';
  fallsOut.textContent = String(falls);

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function frame(now) {
  step(now);
  requestAnimationFrame(frame);
}
step(performance.now());
requestAnimationFrame(frame);
