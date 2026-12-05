/**
 * Planar reflection floor. The obsidian floor is a Reflector: every frame the whole scene is
 * re-rendered from a camera mirrored across the floor plane into a render target, and the
 * floor shader projects that texture with a dark tint, so the monoliths and the hanging light
 * bars reflect in real time as they bob and turn. Camera on a slow orbit shows the reflection
 * moving correctly from every angle.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const FLOOR_SIZE = 44; // reflective floor extent
const REFLECT_RES = 768; // reflection render target resolution, kept small for software GL
const REFLECT_TINT = 0x8c8c8c; // mid tint: the dark scene keeps the floor obsidian, not chrome
const ORBIT = { radius: 10.5, height: 2.9, speed: 0.09 };
const MONOLITHS = [
  { x: -2.6, z: -1.2, w: 1.1, h: 4.6, d: 1.1, slant: 0.06, spin: 0.12, glow: '#d8a04c' },
  { x: 1.8, z: -2.6, w: 1.5, h: 3.1, d: 0.9, slant: -0.1, spin: -0.09, glow: '#48c8d8' },
  { x: 3.4, z: 1.4, w: 0.8, h: 5.2, d: 0.8, slant: 0.12, spin: 0.07, glow: '#d8a04c' },
  { x: -4.2, z: 1.8, w: 1.0, h: 2.4, d: 1.4, slant: -0.05, spin: 0.16, glow: '#8a5cff' },
  { x: 0.2, z: -4.8, w: 2.2, h: 1.6, d: 1.0, slant: 0.02, spin: -0.05, glow: '#48c8d8' },
];
const BARS = [
  { x: -2.2, y: 5.4, z: -1.6, len: 3.2 },
  { x: 2.6, y: 6.0, z: 0.6, len: 2.4 },
  { x: -0.2, y: 6.6, z: -3.4, len: 4.0 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const orbitEl = document.querySelector('[data-orbit]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0908');
scene.fog = new THREE.Fog('#0a0908', 14, 34);
// The monolith bodies are high-metalness: without an environment map they render almost black.
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);

// Lights: two low colour pools and a dim key, so the mirrors carry most of the image.
scene.add(new THREE.AmbientLight(0x322c26, 1.4));
const amber = new THREE.PointLight(0xd8a04c, 60, 26, 1.8);
amber.position.set(-4.5, 3.4, 2.5);
scene.add(amber);
const teal = new THREE.PointLight(0x48c8d8, 50, 26, 1.8);
teal.position.set(4.5, 3.0, -2.5);
scene.add(teal);
const key = new THREE.DirectionalLight(0xfff2df, 0.9);
key.position.set(3, 8, 5);
scene.add(key);

// The obsidian floor: a true planar Reflector, tinted dark.
const floor = new Reflector(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE), {
  clipBias: 0.003,
  textureWidth: REFLECT_RES,
  textureHeight: REFLECT_RES,
  color: REFLECT_TINT,
});
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Floating monoliths: dark polished prisms, each with one glowing slit facing the camera side.
const monoliths = [];
const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18161a, roughness: 0.16, metalness: 0.9, envMapIntensity: 0.5 });
const group = new THREE.Group();
scene.add(group);
MONOLITHS.forEach((cfg, i) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), bodyMat);
  mesh.position.set(cfg.x, cfg.h / 2 + 1.1, cfg.z);
  mesh.rotation.z = cfg.slant;
  const slitMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(cfg.glow).multiplyScalar(1.7), toneMapped: false });
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.08, cfg.h * 0.7), slitMat);
  slit.position.set(cfg.w / 2 + 0.012, 0, cfg.d * 0.28);
  mesh.add(slit);
  group.add(mesh);
  monoliths.push({ mesh, cfg, phase: i * 1.7 });
});

// Hanging light bars above; their reflections are the brightest thing in the floor.
const barMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.7, 1.2), toneMapped: false });
const bars = [];
BARS.forEach((cfg, i) => {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(cfg.len, 0.06, 0.12), barMat);
  bar.position.set(cfg.x, cfg.y, cfg.z);
  bar.rotation.y = i * 0.6;
  scene.add(bar);
  bars.push(bar);
});

let orbitDeg = 0;

renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  orbitDeg = (time * ORBIT.speed * 57.2958) % 360;
  const rad = time * ORBIT.speed;
  camera.position.set(Math.sin(rad) * ORBIT.radius, ORBIT.height + Math.sin(time * 0.18) * 0.18, Math.cos(rad) * ORBIT.radius);
  camera.lookAt(0, 2.1, 0);
  monoliths.forEach((m) => {
    m.mesh.position.y = m.cfg.h / 2 + 1.1 + Math.sin(time * 0.5 + m.phase) * 0.28;
    m.mesh.rotation.y = time * m.cfg.spin;
  });
  bars.forEach((bar, i) => {
    bar.position.y = BARS[i].y + Math.sin(time * 0.4 + i * 2.1) * 0.12;
  });
  amber.intensity = 54 + 10 * Math.sin(time * 1.3);
  teal.intensity = 44 + 9 * Math.sin(time * 1.1 + 2.0);
  renderer.render(scene, camera); // the Reflector re-renders the scene itself in onBeforeRender
});
// Render one frame synchronously so the first capture is never blank.
renderer.render(scene, camera);

setInterval(() => {
  orbitEl.textContent = String(Math.round((orbitDeg + 360) % 360)).padStart(3, '0') + '\u00b0';
}, 120);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
