/**
 * Ambient color cycle: a field of lacquered spheres whose material colors are driven around
 * the hue wheel by a clock, each sphere offset a step behind its neighbour, so the grid reads
 * as one slow gradient rolling through color. Reach for it when color itself is the subject:
 * brand heroes, palette reveals, ambient backdrops.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;         // spheres across
const ROWS = 4;         // spheres deep
const GAP = 1.42;       // world units between sphere centres
const RADIUS = 0.5;     // sphere radius
const CYCLE = 9;        // seconds for one sphere to travel the full hue wheel
const STAGGER = 0.017;  // hue offset between neighbours, as a fraction of a turn
const SATURATION = 0.85;
const LIGHTNESS = 0.5;
const EMISSIVE = 0.28;  // share of each color that is self-lit, so hues stay vivid
const BOB = 0.1;        // world units each sphere bobs
const SWAY = 0.06;      // radians the whole field sways either side
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const strip = document.querySelector('[data-strip]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0c10');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 9.8);

const field = new THREE.Group();
field.position.set(2.0, -0.35, 0);
scene.add(field);

const geometry = new THREE.SphereGeometry(RADIUS, 40, 28);
const spheres = [];
for (let iy = 0; iy < ROWS; iy++) {
  for (let ix = 0; ix < COLS; ix++) {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05, envMapIntensity: 0.55 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((ix - (COLS - 1) / 2) * GAP, (iy - (ROWS - 1) / 2) * GAP * 0.92, 0);
    field.add(mesh);
    spheres.push({ mesh, material, index: spheres.length, base: mesh.position.y, column: ix, row: iy });
  }
}

const key = new THREE.DirectionalLight('#fff1e0', 1.5);
key.position.set(5, 7, 6);
scene.add(key);
const rim = new THREE.PointLight('#3d6bff', 26, 30, 2);
rim.position.set(-6, 2, 5);
scene.add(rim);

const cells = [];
for (let i = 0; i < spheres.length; i++) {
  const cell = document.createElement('i');
  strip.appendChild(cell);
  cells.push(cell);
}

const color = new THREE.Color();
const stripColor = `hsl(H ${Math.round(SATURATION * 100)}% ${Math.round(LIGHTNESS * 100)}%)`;

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  field.rotation.y = Math.sin(t * 0.22) * SWAY;
  field.rotation.x = Math.sin(t * 0.16) * 0.02;
  for (const s of spheres) {
    const hue = (((t / CYCLE + s.index * STAGGER) % 1) + 1) % 1;
    color.setHSL(hue, SATURATION, LIGHTNESS);
    s.material.color.copy(color);
    s.material.emissive.copy(color).multiplyScalar(EMISSIVE);
    s.mesh.position.y = s.base + Math.sin(t * 0.9 + s.column * 0.7 + s.row * 1.3) * BOB;
    cells[s.index].style.backgroundColor = stripColor.replace('H', String(Math.round(hue * 360)));
  }
  const masterHue = Math.round(((((t / CYCLE) % 1) + 1) % 1) * 360);
  readout.textContent = `${String(masterHue).padStart(3, '0')}°`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
