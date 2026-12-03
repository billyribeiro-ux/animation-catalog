/**
 * Capsule Chain Softbody Spring.
 *
 * A chain of 12 capsules connected by damped Hookean distance springs and bending springs swings
 * under simulated gravity. The upper anchor periodically imparts a gentle lateral release impulse
 * so the softbody chain repeatedly arcs, stretches, and settles with realistic secondary recoil.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const LINK_COUNT = 10; // number of capsules in the chain
const REST_LENGTH = 0.54; // rest distance between spring nodes
const GRAVITY = -19.5; // downward acceleration (units / s^2)
const SPRING_K = 480.0; // axial spring stiffness
const BEND_K = 22.0; // angular/bending spring resistance between neighboring links
const DAMPING = 1.45; // viscous velocity damping
const SWING_PERIOD = 3.8; // seconds between anchor impulse releases
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const energyEl = document.querySelector('[data-energy]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9e4dc');
scene.fog = new THREE.Fog('#e9e4dc', 16, 36);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.65;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0.4, 0.2, 13.8);
camera.lookAt(0.4, -0.4, 0);

// Studio lighting with crisp soft ground shadow
const keyLight = new THREE.DirectionalLight(0xfff7eb, 1.9);
keyLight.position.set(5.5, 10, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 26;
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 7;
keyLight.shadow.camera.bottom = -7;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xcdd8ec, 0.8);
fillLight.position.set(-7, 3, 4);
scene.add(fillLight);

// Seamless matte studio shadow catcher floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.ShadowMaterial({ opacity: 0.16 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -3.85;
floor.receiveShadow = true;
scene.add(floor);

// Overhead mounting rail & bracket
const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, metalness: 0.72, roughness: 0.28 });
const brushedMat = new THREE.MeshStandardMaterial({ color: 0xbcc2cc, metalness: 0.82, roughness: 0.24 });
const coralMat = new THREE.MeshStandardMaterial({ color: 0xd95334, metalness: 0.12, roughness: 0.36 });
const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, metalness: 0.08, roughness: 0.42 });

const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 11, 16), metalMat);
rail.rotation.z = Math.PI / 2;
rail.position.set(0.8, 3.65, 0);
scene.add(rail);

const anchorMount = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 24), metalMat);
anchorMount.castShadow = true;
scene.add(anchorMount);

// Physics state: LINK_COUNT + 1 nodes (node 0 is the driven top anchor)
const nodeCount = LINK_COUNT + 1;
const pos = Array.from({ length: nodeCount }, () => new THREE.Vector3());
const vel = Array.from({ length: nodeCount }, () => new THREE.Vector3());
const force = Array.from({ length: nodeCount }, () => new THREE.Vector3());

function resetChainHigh() {
  const anchorX = 1.2;
  const anchorY = 3.45;
  for (let i = 0; i < nodeCount; i++) {
    // Start raised at a wide sweeping arc so the chain swings freely high above the floor
    const angle = 1.25 - i * 0.04;
    const prev = i === 0 ? new THREE.Vector3(anchorX, anchorY, 0) : pos[i - 1];
    if (i === 0) {
      pos[0].set(anchorX, anchorY, 0);
    } else {
      pos[i].set(
        prev.x - Math.sin(angle) * REST_LENGTH,
        prev.y - Math.cos(angle) * REST_LENGTH,
        Math.sin(i * 0.45) * 0.22,
      );
    }
    vel[i].set(i * 0.42, 0.2, Math.cos(i * 0.3) * 0.3);
  }
}
resetChainHigh();

// Visual meshes: alternating tactile terracotta/ivory capsules with brushed metal spring collars
const capsuleGeo = new THREE.CapsuleGeometry(0.2, REST_LENGTH * 0.48, 12, 20);
const jointGeo = new THREE.SphereGeometry(0.145, 16, 16);
const ringGeo = new THREE.TorusGeometry(0.175, 0.032, 10, 24);

const capsules = [];
const joints = [];
const coils = [];

for (let i = 0; i < LINK_COUNT; i++) {
  const isAccent = i === LINK_COUNT - 1 || i % 3 === 0;
  const mat = isAccent ? coralMat : ivoryMat;
  const cap = new THREE.Mesh(capsuleGeo, mat);
  cap.castShadow = true;
  cap.receiveShadow = true;
  scene.add(cap);
  capsules.push(cap);

  const joint = new THREE.Mesh(jointGeo, brushedMat);
  joint.castShadow = true;
  scene.add(joint);
  joints.push(joint);

  const coil = new THREE.Mesh(ringGeo, metalMat);
  coil.rotation.x = Math.PI / 2;
  scene.add(coil);
  coils.push(coil);
}

// Weighted end-bob at bottom of chain
const bob = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), coralMat);
bob.castShadow = true;
scene.add(bob);

const delta = new THREE.Vector3();
const dirA = new THREE.Vector3();
const dirB = new THREE.Vector3();
const upAxis = new THREE.Vector3(0, 1, 0);
const quat = new THREE.Quaternion();
const mid = new THREE.Vector3();

let simClock = 0;

function stepPhysics(dt) {
  simClock += dt;

  // Smooth lateral carriage slide along the top rail that injects energy periodically,
  // followed by a dwell so the chain visibly whips and then settles under gravity.
  const cycle = (simClock % SWING_PERIOD) / SWING_PERIOD;
  const anchorTargetX = 1.1 + Math.sin(cycle * Math.PI * 2) * 2.6 * Math.exp(-Math.max(0, cycle - 0.55) * 2.0);
  pos[0].set(anchorTargetX, 3.45, Math.sin(cycle * Math.PI * 2) * 0.4);
  vel[0].set(0, 0, 0);

  for (let i = 1; i < nodeCount; i++) {
    const mass = i === nodeCount - 1 ? 2.2 : 1.0;
    force[i].set(0, GRAVITY * mass, 0);
    // Viscous damping
    force[i].addScaledVector(vel[i], -DAMPING * mass);
  }

  // Axial spring forces between consecutive nodes
  let totalStrain = 0;
  for (let i = 0; i < LINK_COUNT; i++) {
    delta.subVectors(pos[i + 1], pos[i]);
    const dist = Math.max(0.0001, delta.length());
    const stretch = dist - REST_LENGTH;
    totalStrain += Math.abs(stretch);
    const fMag = SPRING_K * stretch;
    delta.multiplyScalar(fMag / dist);

    // Relative velocity damping along the spring axis
    const relVx = vel[i + 1].x - vel[i].x;
    const relVy = vel[i + 1].y - vel[i].y;
    const relVz = vel[i + 1].z - vel[i].z;
    const nx = (pos[i + 1].x - pos[i].x) / dist;
    const ny = (pos[i + 1].y - pos[i].y) / dist;
    const nz = (pos[i + 1].z - pos[i].z) / dist;
    const axisDamp = (relVx * nx + relVy * ny + relVz * nz) * 14.0;

    if (i > 0) {
      force[i].x += delta.x + nx * axisDamp;
      force[i].y += delta.y + ny * axisDamp;
      force[i].z += delta.z + nz * axisDamp;
    }
    force[i + 1].x -= delta.x + nx * axisDamp;
    force[i + 1].y -= delta.y + ny * axisDamp;
    force[i + 1].z -= delta.z + nz * axisDamp;
  }

  // Softbody bending resistance between triplets (i-1, i, i+1)
  for (let i = 1; i < LINK_COUNT; i++) {
    dirA.subVectors(pos[i], pos[i - 1]);
    dirB.subVectors(pos[i + 1], pos[i]);
    const bendForceX = (dirA.x - dirB.x) * BEND_K;
    const bendForceY = (dirA.y - dirB.y) * BEND_K;
    const bendForceZ = (dirA.z - dirB.z) * BEND_K;
    force[i + 1].x += bendForceX;
    force[i + 1].y += bendForceY;
    force[i + 1].z += bendForceZ;
    force[i].x -= bendForceX;
    force[i].y -= bendForceY;
    force[i].z -= bendForceZ;
  }

  // Symplectic Euler integration + floor bounce
  for (let i = 1; i < nodeCount; i++) {
    const mass = i === nodeCount - 1 ? 2.2 : 1.0;
    vel[i].addScaledVector(force[i], dt / mass);
    pos[i].addScaledVector(vel[i], dt);
    if (pos[i].y < -3.9) {
      pos[i].y = -3.9;
      vel[i].y *= -0.35;
    }
  }

  return totalStrain / LINK_COUNT;
}

function syncMeshes(avgStrain) {
  anchorMount.position.copy(pos[0]);
  let kinetic = 0;

  for (let i = 0; i < LINK_COUNT; i++) {
    const a = pos[i];
    const b = pos[i + 1];
    mid.addVectors(a, b).multiplyScalar(0.5);
    delta.subVectors(b, a);
    const len = Math.max(0.001, delta.length());
    delta.divideScalar(len);

    // Volume-preserving squash & stretch along the capsule axis
    const stretchRatio = Math.max(0.75, Math.min(1.38, len / REST_LENGTH));
    const radialScale = 1 / Math.sqrt(stretchRatio);

    capsules[i].position.copy(mid);
    quat.setFromUnitVectors(upAxis, delta);
    capsules[i].quaternion.copy(quat);
    capsules[i].scale.set(radialScale, stretchRatio, radialScale);

    joints[i].position.copy(a);
    coils[i].position.copy(mid);
    coils[i].quaternion.copy(quat);

    kinetic += 0.5 * vel[i + 1].lengthSq();
  }
  bob.position.copy(pos[nodeCount - 1]);
  energyEl.textContent = `KE ${kinetic.toFixed(1).padStart(4, '0')} J · STRAIN ${avgStrain.toFixed(2)}`;
}

// Warm up slightly so frame 0 catches a dramatic sweeping S-curve
let lastStrain = 0;
for (let k = 0; k < 28; k++) lastStrain = stepPhysics(1 / 120);
syncMeshes(lastStrain);
renderer.render(scene, camera);

let prevNow = performance.now();
const FIXED_DT = 1 / 120;
let accum = 0;

function frame(now) {
  // Wall-clock sub-stepping so motion stays consistent even at low software-WebGL fps
  const wallDt = Math.min(0.22, Math.max(0, (now - prevNow) / 1000));
  prevNow = now;
  accum += wallDt;

  let steps = 0;
  while (accum >= FIXED_DT && steps < 24) {
    lastStrain = stepPhysics(FIXED_DT);
    accum -= FIXED_DT;
    steps++;
  }

  syncMeshes(lastStrain);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
