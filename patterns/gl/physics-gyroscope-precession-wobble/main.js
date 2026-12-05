/**
 * Gyroscope precession wobble.
 *
 * A brass rotor spins fast about its axis while the whole assembly, balanced on the pedestal
 * pivot, yaws slowly about the vertical (precession) and nods a few degrees with nutation.
 * The assembly quaternion is qYaw · qTilt applied to a local frame whose +X is the rotor
 * axis, so the pivot stays planted on the pedestal top while the far tip of the axis draws a
 * circle. The tip writes into a fading ink trail, and a faint guide ring marks the path.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const PRECESSION_PERIOD = 9.5; // seconds for one full sweep of the axis
const NUTATION_PERIOD = 1.9; // seconds per gentle nod
const NUTATION_AMPLITUDE = 0.055; // radians of nod around the mean tilt
const MEAN_TILT = 0.07; // resting elevation of the axis, radians
const SPIN_RATE = 11.0; // rotor spin, radians per second
const TRAIL_SEGMENTS = 900; // ink trail ring buffer
const TRAIL_LIFE = 8.0; // seconds a trail segment survives
const PIVOT = new THREE.Vector3(1.35, 1.72, 0);
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const spinOut = document.querySelector('[data-spin]');
const precOut = document.querySelector('[data-prec]');
const azOut = document.querySelector('[data-az]');
const tiltOut = document.querySelector('[data-tilt]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const BG = '#ece7db';
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);

scene.add(new THREE.HemisphereLight(0xfff8ea, 0xc9bfa8, 0.85));
const key = new THREE.DirectionalLight(0xfff2dc, 1.5);
key.position.set(4, 7, 3);
scene.add(key);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.4);
fill.position.set(-5, 3, -4);
scene.add(fill);

// Grounding: a soft stage disc and fake contact shadows.
function makeRadialTexture(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}
const stageDisc = new THREE.Mesh(
  new THREE.CircleGeometry(9, 48),
  new THREE.MeshBasicMaterial({ map: makeRadialTexture('rgba(224, 218, 205, 1)', 'rgba(236, 231, 219, 0)'), transparent: true })
);
stageDisc.rotation.x = -Math.PI / 2;
stageDisc.position.y = 0.004;
scene.add(stageDisc);

const shadowTexture = makeRadialTexture('rgba(50, 45, 35, 0.5)', 'rgba(50, 45, 35, 0)');
function makeBlob(scale, opacity) {
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.setScalar(scale);
  scene.add(blob);
  return blob;
}
const pedestalShadow = makeBlob(1.6, 0.34);
pedestalShadow.position.set(PIVOT.x, 0.008, 0);
const rotorShadow = makeBlob(1.5, 0.12);
rotorShadow.position.y = 0.012;

// Pedestal.
const inkMat = new THREE.MeshStandardMaterial({ color: 0x33302a, metalness: 0.3, roughness: 0.55 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 1.0, roughness: 0.24 });
const brassDark = new THREE.MeshStandardMaterial({ color: 0x8a6428, metalness: 1.0, roughness: 0.34 });
const steelMat = new THREE.MeshStandardMaterial({ color: 0xb9bdc4, metalness: 1.0, roughness: 0.18 });

const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.16, 36), inkMat);
base.position.y = 0.08;
scene.add(base);
const column = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 1.5, 24), inkMat);
column.position.y = 0.91;
scene.add(column);
const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 10, 28), brassMat);
collar.rotation.x = Math.PI / 2;
collar.position.y = 1.6;
scene.add(collar);
const pivotBall = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), brassMat);
pivotBall.position.copy(PIVOT);
scene.add(pivotBall);

// Gyroscope assembly: local +X is the rotor axis, the origin sits on the pivot.
const gyro = new THREE.Group();
gyro.position.copy(PIVOT);
scene.add(gyro);

const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.5, 12), steelMat);
rod.rotation.z = Math.PI / 2;
rod.position.x = 0.35;
gyro.add(rod);

const counterweight = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 20), inkMat);
counterweight.rotation.z = Math.PI / 2;
counterweight.position.x = -0.55;
gyro.add(counterweight);

const rotor = new THREE.Group();
rotor.position.x = 1.05;
gyro.add(rotor);

const flywheelGeometry = new THREE.TorusGeometry(0.55, 0.115, 14, 44);
flywheelGeometry.rotateY(Math.PI / 2); // torus axis now along local X
rotor.add(new THREE.Mesh(flywheelGeometry, brassMat));

const spokeGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.38, 8);
const hubGeometry = new THREE.CylinderGeometry(0.09, 0.09, 0.16, 14);
hubGeometry.rotateZ(Math.PI / 2);
rotor.add(new THREE.Mesh(hubGeometry, steelMat));
[[0, 0.26, 0, 0], [0, -0.26, 0, 0], [0, 0, 0.26, Math.PI / 2], [0, 0, -0.26, Math.PI / 2]].forEach(([x, y, z, rx]) => {
  const spoke = new THREE.Mesh(spokeGeometry, steelMat);
  spoke.position.set(x, y, z);
  spoke.rotation.x = rx;
  rotor.add(spoke);
});

const gimbalGeometry = new THREE.TorusGeometry(0.8, 0.02, 8, 60);
gimbalGeometry.rotateY(Math.PI / 2);
const gimbal = new THREE.Mesh(gimbalGeometry, brassDark);
gimbal.position.x = 1.05;
gyro.add(gimbal);

// Guide ring marking the tip's precession path.
const ringY = PIVOT.y + 1.55 * Math.sin(MEAN_TILT);
const ringRadius = 1.55 * Math.cos(MEAN_TILT);
const guidePoints = [];
for (let i = 0; i < 128; i++) {
  const a = (i / 128) * Math.PI * 2;
  guidePoints.push(new THREE.Vector3(PIVOT.x + Math.cos(a) * ringRadius, ringY, Math.sin(a) * ringRadius));
}
const guide = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints(guidePoints),
  new THREE.LineBasicMaterial({ color: 0x3a352c, transparent: true, opacity: 0.14 })
);
scene.add(guide);

// Axis line, pivot to tip.
const axisGeometry = new THREE.BufferGeometry();
axisGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
const axisLine = new THREE.Line(
  axisGeometry,
  new THREE.LineBasicMaterial({ color: 0x3a352c, transparent: true, opacity: 0.3 })
);
axisLine.frustumCulled = false;
scene.add(axisLine);

// Ink trail of the tip: segments fading toward the background colour.
const trailPositions = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
const trailColors = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
const trailBirth = new Float32Array(TRAIL_SEGMENTS).fill(-1e4);
const trailGeometry = new THREE.BufferGeometry();
trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeometry.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
const trail = new THREE.LineSegments(
  trailGeometry,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
);
trail.frustumCulled = false;
scene.add(trail);
let trailHead = 0;

const bgColor = new THREE.Color(BG);
const inkColor = new THREE.Color(0x4a4438);
const tmpColor = new THREE.Color();
const tipWorld = new THREE.Vector3();
const prevTip = new THREE.Vector3();
const endLocal = new THREE.Vector3(1.6, 0, 0);
const startLocal = new THREE.Vector3(-0.9, 0, 0);
const qYaw = new THREE.Quaternion();
const qTilt = new THREE.Quaternion();
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function pushTrail(now) {
  const base = trailHead * 6;
  trailPositions[base] = prevTip.x;
  trailPositions[base + 1] = prevTip.y;
  trailPositions[base + 2] = prevTip.z;
  trailPositions[base + 3] = tipWorld.x;
  trailPositions[base + 4] = tipWorld.y;
  trailPositions[base + 5] = tipWorld.z;
  trailBirth[trailHead] = now;
  trailHead = (trailHead + 1) % TRAIL_SEGMENTS;
  prevTip.copy(tipWorld);
  trailGeometry.attributes.position.needsUpdate = true;
}

function refreshTrail(now) {
  for (let i = 0; i < TRAIL_SEGMENTS; i++) {
    const age = now - trailBirth[i];
    let k = Math.max(0, 1 - age / TRAIL_LIFE);
    k = k * k * (3 - 2 * k);
    tmpColor.copy(bgColor).lerp(inkColor, k * 0.85);
    const base = i * 6;
    trailColors[base] = tmpColor.r;
    trailColors[base + 1] = tmpColor.g;
    trailColors[base + 2] = tmpColor.b;
    trailColors[base + 3] = tmpColor.r;
    trailColors[base + 4] = tmpColor.g;
    trailColors[base + 5] = tmpColor.b;
  }
  trailGeometry.attributes.color.needsUpdate = true;
}

function updateScene(T) {
  const yaw = (T * Math.PI * 2) / PRECESSION_PERIOD;
  const tilt = MEAN_TILT + NUTATION_AMPLITUDE * Math.sin((T * Math.PI * 2) / NUTATION_PERIOD);
  qYaw.setFromAxisAngle(Y_AXIS, yaw);
  qTilt.setFromAxisAngle(Z_AXIS, tilt);
  gyro.quaternion.copy(qYaw).multiply(qTilt);
  rotor.rotation.x = T * SPIN_RATE;

  tipWorld.copy(endLocal);
  gyro.localToWorld(tipWorld);

  if (tipWorld.distanceToSquared(prevTip) > 0.0001) pushTrail(T);
  refreshTrail(T);

  const attr = axisGeometry.attributes.position;
  const startWorld = gyro.localToWorld(startLocal.clone());
  attr.setXYZ(0, startWorld.x, startWorld.y, startWorld.z);
  attr.setXYZ(1, tipWorld.x, tipWorld.y, tipWorld.z);
  attr.needsUpdate = true;

  rotorShadow.position.x = rotor.getWorldPosition(new THREE.Vector3()).x;
  rotorShadow.position.z = rotor.getWorldPosition(new THREE.Vector3()).z;

  spinOut.textContent = `${((SPIN_RATE * 60) / (Math.PI * 2)).toFixed(0)} rpm`;
  precOut.textContent = `${(360 / PRECESSION_PERIOD).toFixed(1)} °/s`;
  azOut.textContent = `${(((yaw * 180) / Math.PI) % 360).toFixed(0)}°`;
  tiltOut.textContent = `${((tilt * 180) / Math.PI).toFixed(1)}°`;
}

updateScene(0);
renderer.render(scene, camera);

let last = performance.now() / 1000;
let clock = 0;

function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(1 / 30, now - last);
  last = now;
  clock += dt;
  updateScene(clock);
  camera.position.set(0.7 + Math.sin(clock * 0.13) * 0.18, 1.65, 7.4);
  camera.lookAt(0.7, 1.5, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
