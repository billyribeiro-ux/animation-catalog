/**
 * Velvet sheen: a theatre curtain of MeshPhysicalMaterial with a dark, fully rough base and
 * a bright sheen layer that only wakes at grazing angles — exactly what the folds of a
 * curtain provide. The drape is displaced on the CPU and sways on a clock while the
 * spotlight pans slowly, so the sheen rims travel along the folds.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const WIDTH = 16;            // curtain width, world units
const HEIGHT = 10;           // curtain height
const SEG_X = 110;           // fold resolution across
const SEG_Y = 56;            // fold resolution down
const FOLD_DEPTH = 0.34;     // main fold amplitude
const FOLDS = 9;             // number of main folds across the width
const SWAY_SPEED = 0.55;     // radians per second of the fold drift
const SHEEN_COLOR = '#e77d5a';
const SHEEN_ROUGHNESS = 0.42;
const BASE_COLOR = '#470d16';
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#12070a');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 7.4);

const FOLD_WAVE = (FOLDS * Math.PI) / WIDTH;
const geometry = new THREE.PlaneGeometry(WIDTH, HEIGHT, SEG_X, SEG_Y);
const material = new THREE.MeshPhysicalMaterial({
  color: BASE_COLOR,
  roughness: 1,
  metalness: 0,
  sheen: 1,
  sheenColor: SHEEN_COLOR,
  sheenRoughness: SHEEN_ROUGHNESS,
  envMapIntensity: 0.3,
});
const curtain = new THREE.Mesh(geometry, material);
scene.add(curtain);

const positions = geometry.attributes.position;
const updateCurtain = (phase) => {
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    // Folds gather and deepen toward the bottom hem.
    const drape = 0.6 + 0.4 * (0.5 - y / HEIGHT);
    const z =
      FOLD_DEPTH *
      drape *
      (Math.sin(x * FOLD_WAVE + phase) * 0.85 +
        Math.sin(x * FOLD_WAVE * 2.3 - phase * 1.6 + 1.7) * 0.3 +
        Math.sin(y * 0.55 + x * 0.4 + phase * 0.5) * 0.12);
    positions.setZ(i, z);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
};
updateCurtain(0);

const spot = new THREE.SpotLight('#ffd9b0', 320, 0, 0.85, 1, 2);
spot.position.set(-3, 6.5, 6.5);
spot.target.position.set(1, -1, 0);
scene.add(spot, spot.target);
const rim = new THREE.DirectionalLight('#9db4ff', 1.0);
rim.position.set(5, 2, -5);
scene.add(rim);
scene.add(new THREE.HemisphereLight('#3a2030', '#0e0608', 0.6));

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  updateCurtain(t * SWAY_SPEED);
  spot.position.x = -3 + Math.sin(t * 0.15) * 1.3;
  camera.position.y = Math.sin(t * 0.1) * 0.15;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
