/**
 * Domino chain. Forty-eight instanced dominoes stand along a serpentine path; each one is a
 * pure function of the loop clock — gravity-like quadratic fall from its leading bottom
 * edge, staggered start times, a rest hold, then an exact time-reverse that stands them all
 * back up in reverse order. No physics engine, one draw call.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 48;         // dominoes on the path
const SPACING = 1.9;      // arc distance between pivots
const FALL = 0.26;        // seconds a domino takes to reach the ground
const INTERVAL = 0.215;   // seconds between neighbours starting to fall
const HOLD = 1.3;         // seconds the fallen cascade rests
const REWIND = 2.2;       // seconds of the time-reverse
const END_HOLD = 0.8;     // seconds standing still before the next run
const HEIGHT = 2.8;
const THICK = 0.26;
const WIDTH = 1.55;
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101216');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 300);

// Ivory pip texture: portrait face, centre divider, 4-over-6 pips, clean margins so the
// narrow edges sample plain ivory.
const face = document.createElement('canvas');
face.width = 256;
face.height = 448;
const fc = face.getContext('2d');
fc.fillStyle = '#f2e9d6';
fc.fillRect(0, 0, 256, 448);
fc.fillStyle = '#1d1712';
fc.fillRect(0, 218, 256, 12);
const pip = (x, y) => {
  fc.beginPath();
  fc.arc(x, y, 16, 0, Math.PI * 2);
  fc.fill();
};
[[74, 66], [182, 66], [74, 160], [182, 160]].forEach(([x, y]) => pip(x, y));
[[62, 258], [128, 258], [194, 258], [62, 362], [128, 362], [194, 362]].forEach(([x, y]) => pip(x, y));
const faceTex = new THREE.CanvasTexture(face);
faceTex.colorSpace = THREE.SRGBColorSpace;
faceTex.anisotropy = 4;

// Pivot at the bottom leading edge: the box spans -THICK..0 in local x, so rotating about
// its origin tips it forward exactly like a real domino.
const dominoGeo = new THREE.BoxGeometry(THICK, HEIGHT, WIDTH);
dominoGeo.translate(-THICK / 2, HEIGHT / 2, 0);
const dominoes = new THREE.InstancedMesh(
  dominoGeo,
  new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42, metalness: 0.05 }),
  COUNT
);
scene.add(dominoes);

// Serpentine path and per-domino heading.
const pathX = (s) => (s - 0.5) * 40;
const pathZ = (s) => 6.5 * Math.sin(s * Math.PI * 1.7 - 0.2);
const UP = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);
const pivots = [];
const yawQuat = [];
for (let i = 0; i < COUNT; i++) {
  const s = i / (COUNT - 1);
  const e = 0.002;
  const dx = pathX(Math.min(1, s + e)) - pathX(Math.max(0, s - e));
  const dz = pathZ(Math.min(1, s + e)) - pathZ(Math.max(0, s - e));
  const q = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-dz, dx));
  yawQuat.push(q);
  pivots.push(new THREE.Vector3(pathX(s), 0, pathZ(s)));
}

// Slate floor with a warm painted pool of light; sized so its edges leave the frame.
const slate = document.createElement('canvas');
slate.width = slate.height = 512;
const sc = slate.getContext('2d');
const pool = sc.createRadialGradient(256, 300, 30, 256, 256, 380);
pool.addColorStop(0, '#2e2a24');
pool.addColorStop(1, '#141519');
sc.fillStyle = pool;
sc.fillRect(0, 0, 512, 512);
const slateTex = new THREE.CanvasTexture(slate);
slateTex.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(220, 140).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.95 })
);
scene.add(ground);

scene.add(new THREE.HemisphereLight('#454a55', '#141519', 0.85));
const key = new THREE.DirectionalLight('#ffe0b0', 1.9);
key.position.set(16, 26, 14);
scene.add(key);

// Clockwork. The whole choreography is one loop: forward wave, rest, exact time-reverse.
const T_FALL = (COUNT - 1) * INTERVAL + FALL;
const LOOP = T_FALL + HOLD + REWIND + END_HOLD;
const tiltQuat = new THREE.Quaternion();
const dummy = new THREE.Object3D();
const maxAngle = (i) => ((88 - (i % 2) * 3.2) * Math.PI) / 180; // alternating rest angle
const profile = (T, i) => {
  const p = Math.max(0, Math.min(1, (T - i * INTERVAL) / FALL));
  return maxAngle(i) * p * p; // gravity: angle grows with the square of time
};

function anglesAt(tLoop) {
  if (tLoop < T_FALL + HOLD) return tLoop;
  if (tLoop < T_FALL + HOLD + REWIND) {
    const q = Math.max(0, 1 - (tLoop - T_FALL - HOLD) / REWIND);
    return q * T_FALL;
  }
  return 0;
}

let lastRead = -1;
renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const tLoop = t % LOOP;
  const clock = anglesAt(tLoop);
  for (let i = 0; i < COUNT; i++) {
    const theta = profile(clock, i);
    dummy.position.copy(pivots[i]);
    dummy.quaternion.copy(yawQuat[i]).multiply(tiltQuat.setFromAxisAngle(AXIS_Z, -theta));
    dummy.updateMatrix();
    dominoes.setMatrixAt(i, dummy.matrix);
  }
  dominoes.instanceMatrix.needsUpdate = true;

  camera.position.set(2.8 * Math.sin(t * 0.045), 23 + 1.1 * Math.sin(t * 0.03), 29);
  camera.lookAt(0, 1.2, 0);

  if (t - lastRead > 0.15) {
    lastRead = t;
    if (tLoop < T_FALL) {
      const head = Math.min(COUNT, Math.floor(tLoop / INTERVAL) + 1);
      readout.textContent = `${head} / ${COUNT} falling`;
    } else if (tLoop < T_FALL + HOLD) {
      readout.textContent = `${COUNT} / ${COUNT} resting`;
    } else if (tLoop < T_FALL + HOLD + REWIND) {
      readout.textContent = 'rewinding';
    } else {
      readout.textContent = 'ready';
    }
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
