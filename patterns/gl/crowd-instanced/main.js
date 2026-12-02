/**
 * Instanced crowd. Every figure is one merged capsule-and-head geometry drawn as an instance,
 * with a matching painted contact shadow, so 380 people cost two instanced draw calls. The
 * crowd idles on a gentle bob; the pointer pushes figures away with a smooth distance falloff
 * and they ease back once it moves on. No physics engine — just per-frame matrices.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 380;          // figures on the plaza
const SPACING = 1.35;       // grid spacing between figures
const PUSH_RADIUS = 3.4;    // falloff radius of the pointer's push
const PUSH_STRENGTH = 1.9;  // how far the nearest figures step back
const RESPONSE = 6.5;       // how quickly offsets chase their target
const BOB_AMPLITUDE = 0.035;// idle bob height
const PLAZA_W = 34;         // grid width in world units
const PLAZA_D = 21;         // grid depth in world units
// -----------------------------------------------------------------------------------------------

let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe7da');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 5.4, 13.8);

// One figure: capsule body plus head, both offset upward so instances stand on the floor.
const figure = mergeGeometries([
  new THREE.CapsuleGeometry(0.16, 0.55, 3, 8).translate(0, 0.68, 0),
  new THREE.SphereGeometry(0.125, 10, 8).translate(0, 1.34, 0),
]);
const figures = new THREE.InstancedMesh(
  figure,
  new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02 }),
  COUNT
);
const shadows = new THREE.InstancedMesh(
  new THREE.CircleGeometry(0.26, 12).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#d9ccb6', transparent: true, opacity: 0.5, depthWrite: false }),
  COUNT
);

// Jittered grid on the plaza.
const cols = Math.floor(PLAZA_W / SPACING);
const rows = Math.ceil(COUNT / cols);
const home = new Float32Array(COUNT * 2);
const off = new Float32Array(COUNT * 2);
const phaseA = new Float32Array(COUNT);
const sizeA = new Float32Array(COUNT);
const hVar = new Float32Array(COUNT);
const ACCENTS = ['#c4552e', '#d9a441', '#7c8f6d', '#3e5c76'];
const color = new THREE.Color();
for (let i = 0; i < COUNT; i++) {
  const col = i % cols;
  const row = Math.floor(i / cols);
  home[i * 2] = (col - (cols - 1) / 2) * SPACING + (random() - 0.5) * 0.5;
  home[i * 2 + 1] = (row - (rows - 1) / 2) * SPACING + (random() - 0.5) * 0.5;
  phaseA[i] = random() * Math.PI * 2;
  sizeA[i] = 0.85 + random() * 0.3;
  hVar[i] = 0.9 + random() * 0.28;
  if (random() < 0.09) figures.setColorAt(i, color.set(ACCENTS[Math.floor(random() * ACCENTS.length)]));
  else figures.setColorAt(i, color.setHSL(0.6 + random() * 0.06, 0.08 + random() * 0.06, 0.14 + random() * 0.06));
}
figures.instanceColor.needsUpdate = true;
scene.add(figures, shadows);

// Pale stone floor with a soft painted pool of light.
const floor = document.createElement('canvas');
floor.width = floor.height = 512;
const fc = floor.getContext('2d');
const grad = fc.createRadialGradient(256, 256, 40, 256, 256, 370);
grad.addColorStop(0, '#f4ede0');
grad.addColorStop(1, '#e2d8c4');
fc.fillStyle = grad;
fc.fillRect(0, 0, 512, 512);
const floorTex = new THREE.CanvasTexture(floor);
floorTex.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(220, 150).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 })
);
scene.add(ground);

scene.add(new THREE.HemisphereLight('#fff7ea', '#cdbfa6', 1.05));
const key = new THREE.DirectionalLight('#ffe9cf', 1.7);
key.position.set(16, 26, 12);
scene.add(key);

// The pointer drives the parting. The gate hovers the centre of the stage, so the crowd
// around the middle of the plaza is the one that reacts.
const raycaster = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
const pointer = new THREE.Vector3();
let pointerActive = false;
window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  if (raycaster.ray.intersectPlane(plane, hit)) {
    pointer.copy(hit);
    pointerActive = true;
  }
});
document.documentElement.addEventListener('mouseleave', () => {
  pointerActive = false;
});
window.addEventListener('blur', () => {
  pointerActive = false;
});

const dummy = new THREE.Object3D();
let last = performance.now();
renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;
  const k = 1 - Math.exp(-dt * RESPONSE);
  for (let i = 0; i < COUNT; i++) {
    let tx = 0;
    let tz = 0;
    if (pointerActive) {
      const dx = home[i * 2] - pointer.x;
      const dz = home[i * 2 + 1] - pointer.z;
      const r = Math.hypot(dx, dz) || 0.001;
      const fall = Math.exp(-(r * r) / (PUSH_RADIUS * PUSH_RADIUS));
      if (fall > 0.001) {
        const push = PUSH_STRENGTH * fall;
        tx = (dx / r) * push;
        tz = (dz / r) * push;
      }
    }
    off[i * 2] += (tx - off[i * 2]) * k;
    off[i * 2 + 1] += (tz - off[i * 2 + 1]) * k;
    const ox = off[i * 2];
    const oz = off[i * 2 + 1];
    const lean = Math.min(0.42, Math.hypot(ox, oz) * 0.5);
    const bob = (Math.sin(t * 1.9 + phaseA[i]) * 0.5 + 0.5) * BOB_AMPLITUDE;
    dummy.position.set(home[i * 2] + ox, bob, home[i * 2 + 1] + oz);
    dummy.rotation.set(lean > 0.001 ? (oz / Math.hypot(ox, oz)) * lean : 0, Math.sin(t * 0.5 + phaseA[i]) * 0.07, lean > 0.001 ? (-ox / Math.hypot(ox, oz)) * lean : 0);
    dummy.scale.set(sizeA[i], sizeA[i] * hVar[i], sizeA[i]);
    dummy.updateMatrix();
    figures.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 0.015;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(sizeA[i]);
    dummy.updateMatrix();
    shadows.setMatrixAt(i, dummy.matrix);
  }
  figures.instanceMatrix.needsUpdate = true;
  shadows.instanceMatrix.needsUpdate = true;
  camera.position.set(0.7 * Math.sin(t * 0.1), 5.9 + 0.18 * Math.sin(t * 0.21), 13.8);
  camera.lookAt(0, 0.7, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
