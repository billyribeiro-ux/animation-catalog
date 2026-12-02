/**
 * Marching-cubes metaballs. Every ball follows a periodic path as a pure function of the
 * clock; two pairs are choreographed so their separation breathes to zero on a fixed
 * period — the isosurface visibly merges them into one body and lets them split again.
 * The field is re-polygonised every frame by the vendored MarchingCubes helper.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';

// --- Tunables ---------------------------------------------------------------------------------
const RESOLUTION = 40;      // field cells per side; update cost grows with the cube
const SUBTRACT = 12;        // how sharply the field falls off around each ball
const ISOLATION = 80;       // surface threshold of the marching cubes
const BIG_STRENGTH = 2.0;   // lone hero ball
const PAIR_STRENGTH = 1.15; // each half of a merging pair
const FREE_STRENGTH = 0.85; // small wanderer
const MERGE_A = 1.9;        // seconds between merges of the first pair
const MERGE_B = 1.5;        // seconds between merges of the second pair
const SCALE = 5.2;          // world size of the unit field cube
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.setClearColor('#0d0b09', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 13.5);

const lacquer = new THREE.MeshPhysicalMaterial({
  color: 0xd8331a,
  roughness: 0.24,
  metalness: 0.0,
  clearcoat: 1.0,
  clearcoatRoughness: 0.22,
  envMapIntensity: 1.0,
});

const mc = new MarchingCubes(RESOLUTION, lacquer, false, false, 120000);
mc.isolation = ISOLATION;
mc.scale.setScalar(SCALE);
mc.position.set(1.4, 0, 0);
mc.frustumCulled = false;
scene.add(mc);

scene.add(new THREE.DirectionalLight(0xffe3c4, 2.2).translateX(5).translateY(8).translateZ(6));
const rim = new THREE.PointLight(0xff2d00, 34, 40, 2);
rim.position.set(-6, -2.5, 6);
scene.add(rim);

// Separation of a merging pair: zero at the phase, PEAK apart halfway between merges.
const breathe = (t, period, phase) => 0.5 - 0.5 * Math.cos((Math.PI * 2 * (t + phase)) / period);
const pairOffset = (axis, sep) => {
  const l = Math.hypot(axis[0], axis[1], axis[2]);
  const half = (sep * 0.5) / l;
  return [axis[0] * half, axis[1] * half, axis[2] * half];
};

// Every position is a pure function of the clock, so the loop never accumulates state.
const balls = (t) => {
  const a = BIG_STRENGTH;
  const p = PAIR_STRENGTH;
  const f = FREE_STRENGTH;
  const sepA = 0.15 * breathe(t, MERGE_A, 0.95);
  const sepB = 0.13 * breathe(t, MERGE_B, 0.6);
  const offA = pairOffset([0.85, 0.4, 0.33], sepA);
  const offB = pairOffset([-0.5, 0.75, 0.43], sepB);
  return [
    [0.5 + 0.13 * Math.sin(0.31 * t + 1.2), 0.5 + 0.12 * Math.sin(0.47 * t + 2.6), 0.5 + 0.1 * Math.cos(0.38 * t), a],
    [0.52 + 0.15 * Math.sin(0.21 * t + 4.0) - offA[0], 0.5 + 0.12 * Math.sin(0.34 * t + 0.8) - offA[1], 0.5 + 0.1 * Math.cos(0.27 * t + 1.1) - offA[2], p],
    [0.52 + 0.15 * Math.sin(0.21 * t + 4.0) + offA[0], 0.5 + 0.12 * Math.sin(0.34 * t + 0.8) + offA[1], 0.5 + 0.1 * Math.cos(0.27 * t + 1.1) + offA[2], p],
    [0.44 + 0.16 * Math.sin(0.26 * t + 2.1) - offB[0], 0.46 + 0.14 * Math.cos(0.31 * t + 3.3) - offB[1], 0.48 + 0.11 * Math.sin(0.23 * t + 0.5) - offB[2], p],
    [0.44 + 0.16 * Math.sin(0.26 * t + 2.1) + offB[0], 0.46 + 0.14 * Math.cos(0.31 * t + 3.3) + offB[1], 0.48 + 0.11 * Math.sin(0.23 * t + 0.5) + offB[2], p],
    [0.63 + 0.1 * Math.sin(0.43 * t + 2.2), 0.62 + 0.12 * Math.cos(0.36 * t + 5.0), 0.52 + 0.09 * Math.sin(0.29 * t), f],
  ];
};

function frame(ms) {
  const t = ms / 1000;
  mc.reset();
  for (const [x, y, z, strength] of balls(t)) {
    mc.addBall(x, y, z, strength, SUBTRACT);
  }
  mc.update();
  mc.rotation.y = Math.sin(t * 0.1) * 0.3;
  clockEl.textContent = `t ${t.toFixed(2).padStart(5, '0')} s`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
