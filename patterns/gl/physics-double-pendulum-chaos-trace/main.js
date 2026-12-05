/**
 * Double pendulum chaos trace.
 *
 * The state [θ1, ω1, θ2, ω2] is integrated with RK4 at a fixed substep, accumulated from the
 * wall clock so the swing stays correct even when the page renders at a few frames per second.
 * The lower bob writes every integration step into a ring buffer of line segments whose colour
 * fades with age; additive blending lets the ribbon melt into the dark. A click restarts the
 * pendulum from a new random launch while the old ribbon is still dissolving.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const L1 = 1.35; // length of the upper arm
const L2 = 1.35; // length of the lower arm
const M1 = 1.0; // mass of the upper bob
const M2 = 1.6; // mass of the lower bob
const GRAVITY = 9.8; // gravitational acceleration
const SUBSTEP = 1 / 240; // fixed physics step in seconds
const MAX_FRAME_DT = 1 / 30; // longest wall-clock slice integrated per frame
const TRACE_SEGMENTS = 760; // size of the ribbon's ring buffer
const TRACE_LIFE = 3.0; // seconds a ribbon segment stays lit
const MIN_STEP_DISTANCE = 0.003; // bob travel below which no segment is written
const PIVOT = new THREE.Vector3(1.05, 2.55, 0);
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const th1Out = document.querySelector('[data-th1]');
const th2Out = document.querySelector('[data-th2]');
const energyOut = document.querySelector('[data-energy]');
const traceOut = document.querySelector('[data-trace]');
const runOut = document.querySelector('[data-run]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0f');
scene.fog = new THREE.FogExp2('#0a0b0f', 0.02);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

// Soft radial glow texture shared by the bob sprites.
function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.4)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const glowMap = makeGlowTexture();

// Pivot rig: a mounting plate with a small axle.
const rigMaterial = new THREE.MeshStandardMaterial({ color: 0x2b2f37, metalness: 0.6, roughness: 0.45 });
const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.3), rigMaterial);
plate.position.set(PIVOT.x, PIVOT.y + 0.09, PIVOT.z);
scene.add(plate);
const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 12), rigMaterial);
axle.rotation.z = Math.PI / 2;
axle.position.copy(PIVOT);
scene.add(axle);
scene.add(new THREE.AmbientLight(0x8a93a8, 0.5));
const key = new THREE.PointLight(0xffb26b, 26, 18, 2);
key.position.set(PIVOT.x - 2.4, PIVOT.y + 1.4, 3.2);
scene.add(key);

// Arms: unit cylinders re-aimed and re-scaled every frame.
const UP = new THREE.Vector3(0, 1, 0);
const armGeometry = new THREE.CylinderGeometry(0.032, 0.032, 1, 10);
const armMaterial = new THREE.MeshStandardMaterial({
  color: 0x3a3f49,
  metalness: 0.7,
  roughness: 0.35,
  emissive: 0xff8a45,
  emissiveIntensity: 0.22,
});
const arm1 = new THREE.Mesh(armGeometry, armMaterial);
const arm2 = new THREE.Mesh(armGeometry, armMaterial);
scene.add(arm1, arm2);

// Bobs: lit spheres wrapped in additive glow sprites.
const bobGeometry = new THREE.SphereGeometry(0.15, 20, 20);
const bobMaterial = new THREE.MeshStandardMaterial({
  color: 0xffd9ae,
  emissive: 0xff9950,
  emissiveIntensity: 2.4,
  roughness: 0.4,
});
const bob1Mesh = new THREE.Mesh(bobGeometry, bobMaterial);
const bob2Mesh = new THREE.Mesh(bobGeometry, bobMaterial);
const spriteMaterial = new THREE.SpriteMaterial({
  map: glowMap,
  color: 0xffb26b,
  blending: THREE.AdditiveBlending,
  transparent: true,
  depthWrite: false,
});
const glow1 = new THREE.Sprite(spriteMaterial);
const glow2 = new THREE.Sprite(spriteMaterial.clone());
glow1.scale.setScalar(0.95);
glow2.scale.setScalar(1.25);
scene.add(bob1Mesh, bob2Mesh, glow1, glow2);

// Ribbon: ring buffer of segments, coloured by age, additive.
const tracePositions = new Float32Array(TRACE_SEGMENTS * 2 * 3);
const traceColors = new Float32Array(TRACE_SEGMENTS * 2 * 3);
const traceBirth = new Float32Array(TRACE_SEGMENTS).fill(-1e4);
const traceGeometry = new THREE.BufferGeometry();
traceGeometry.setAttribute('position', new THREE.BufferAttribute(tracePositions, 3));
traceGeometry.setAttribute('color', new THREE.BufferAttribute(traceColors, 3));
const trace = new THREE.LineSegments(
  traceGeometry,
  new THREE.LineBasicMaterial({
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
);
scene.add(trace);
let traceHead = 0;

// --- Physics ----------------------------------------------------------------------------------
let state = [0, 0, 0, 0];
let run = 0;
let simTime = 0;
let armFlash = 0;
const bob1 = new THREE.Vector3();
const bob2 = new THREE.Vector3();
const prevTip = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

function deriv(s) {
  const [t1, w1, t2, w2] = s;
  const d = t1 - t2;
  const den = 2 * M1 + M2 - M2 * Math.cos(2 * d);
  const a1 =
    (-GRAVITY * (2 * M1 + M2) * Math.sin(t1) -
      M2 * GRAVITY * Math.sin(t1 - 2 * t2) -
      2 * Math.sin(d) * M2 * (w2 * w2 * L2 + w1 * w1 * L1 * Math.cos(d))) /
    (L1 * den);
  const a2 =
    (2 *
      Math.sin(d) *
      (w1 * w1 * L1 * (M1 + M2) + GRAVITY * (M1 + M2) * Math.cos(t1) + w2 * w2 * L2 * M2 * Math.cos(d))) /
    (L2 * den);
  return [w1, a1, w2, a2];
}

function rk4(s, h) {
  const k1 = deriv(s);
  const k2 = deriv([s[0] + h * 0.5 * k1[0], s[1] + h * 0.5 * k1[1], s[2] + h * 0.5 * k1[2], s[3] + h * 0.5 * k1[3]]);
  const k3 = deriv([s[0] + h * 0.5 * k2[0], s[1] + h * 0.5 * k2[1], s[2] + h * 0.5 * k2[2], s[3] + h * 0.5 * k2[3]]);
  const k4 = deriv([s[0] + h * k3[0], s[1] + h * k3[1], s[2] + h * k3[2], s[3] + h * k3[3]]);
  return [
    s[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    s[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    s[2] + (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    s[3] + (h / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
  ];
}

function bobPositions(s) {
  bob1.set(PIVOT.x + L1 * Math.sin(s[0]), PIVOT.y - L1 * Math.cos(s[0]), PIVOT.z);
  bob2.set(bob1.x + L2 * Math.sin(s[2]), bob1.y - L2 * Math.cos(s[2]), PIVOT.z);
}

function energy(s) {
  const [t1, w1, t2, w2] = s;
  const ke =
    0.5 * M1 * (L1 * w1) * (L1 * w1) +
    0.5 * M2 * ((L1 * w1) * (L1 * w1) + (L2 * w2) * (L2 * w2) + 2 * L1 * L2 * w1 * w2 * Math.cos(t1 - t2));
  const pe = -(M1 + M2) * GRAVITY * L1 * Math.cos(t1) - M2 * GRAVITY * L2 * Math.cos(t2);
  return ke + pe;
}

function restart() {
  state = [
    Math.PI + (Math.random() - 0.5) * 1.1,
    (Math.random() - 0.5) * 1.4,
    (Math.random() - 0.5) * 4.2,
    (Math.random() - 0.5) * 3.0,
  ];
  run += 1;
  armFlash = 1;
  bobPositions(state);
  prevTip.copy(bob2);
}

function setArm(mesh, a, b) {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  tmpDir.copy(b).sub(a);
  const len = tmpDir.length();
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, tmpDir.normalize());
}

function pushTrace(tip) {
  const base = traceHead * 6;
  tracePositions[base] = prevTip.x;
  tracePositions[base + 1] = prevTip.y;
  tracePositions[base + 2] = prevTip.z;
  tracePositions[base + 3] = tip.x;
  tracePositions[base + 4] = tip.y;
  tracePositions[base + 5] = tip.z;
  traceBirth[traceHead] = simTime;
  traceHead = (traceHead + 1) % TRACE_SEGMENTS;
  prevTip.copy(tip);
  traceGeometry.attributes.position.needsUpdate = true;
}

restart();

// --- Frame loop -------------------------------------------------------------------------------
function refreshRibbon() {
  const colors = traceColors;
  for (let i = 0; i < TRACE_SEGMENTS; i++) {
    const age = simTime - traceBirth[i];
    let k = Math.max(0, 1 - age / TRACE_LIFE);
    k = k * k * (3 - 2 * k);
    const base = i * 6;
    colors[base] = Math.min(2.0, k * 2.4);
    colors[base + 1] = k * 1.15;
    colors[base + 2] = k * 0.34;
  }
  traceGeometry.attributes.color.needsUpdate = true;
}

function updateReadouts() {
  const deg1 = ((state[0] * 180) / Math.PI) % 360;
  const deg2 = ((state[2] * 180) / Math.PI) % 360;
  th1Out.textContent = `${deg1.toFixed(1)}°`;
  th2Out.textContent = `${deg2.toFixed(1)}°`;
  energyOut.textContent = `${energy(state).toFixed(2)} J`;
  traceOut.textContent = `${TRACE_SEGMENTS} seg`;
  runOut.textContent = String(run).padStart(3, '0');
}

function frame() {
  const now = performance.now() / 1000;
  let dt = Math.min(MAX_FRAME_DT, now - last);
  last = now;
  let guard = 0;
  while (dt > 1e-5 && guard < 400) {
    const h = Math.min(SUBSTEP, dt);
    state = rk4(state, h);
    simTime += h;
    dt -= h;
    guard += 1;
    bobPositions(state);
    if (bob2.distanceToSquared(prevTip) > MIN_STEP_DISTANCE * MIN_STEP_DISTANCE) {
      pushTrace(bob2);
    } else {
      prevTip.copy(bob2);
    }
  }
  if (!Number.isFinite(state[1]) || !Number.isFinite(state[3])) restart();

  setArm(arm1, PIVOT, bob1);
  setArm(arm2, bob1, bob2);
  bob1Mesh.position.copy(bob1);
  bob2Mesh.position.copy(bob2);
  glow1.position.copy(bob1);
  glow2.position.copy(bob2);
  armFlash = Math.max(0, armFlash - 0.03);
  armMaterial.emissiveIntensity = 0.22 + armFlash * 1.4;

  refreshRibbon();
  updateReadouts();

  camera.position.set(1.05 + Math.sin(simTime * 0.1) * 0.25, 1.35, 9.2);
  camera.lookAt(1.05, 1.35, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// Render one frame synchronously so the first capture never lands on a blank compile.
bobPositions(state);
setArm(arm1, PIVOT, bob1);
setArm(arm2, bob1, bob2);
bob1Mesh.position.copy(bob1);
bob2Mesh.position.copy(bob2);
glow1.position.copy(bob1);
glow2.position.copy(bob2);
renderer.render(scene, camera);

let last = performance.now() / 1000;
requestAnimationFrame(frame);

document.querySelector('.restart').addEventListener('click', restart);
renderer.domElement.addEventListener('pointerdown', restart);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
