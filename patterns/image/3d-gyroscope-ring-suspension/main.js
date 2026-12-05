/**
 * Gimbal suspension. A framed photograph hangs at the centre of three brass torus rings,
 * each turning slowly about a different axis inside its own pivot. The frame itself bobs and
 * sways on sine waves, so the whole piece drifts on a calm loop that never repeats exactly.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const RING_RADII = [2.05, 2.55, 3.05]; // radius of each gimbal ring
const RING_TUBES = [0.045, 0.055, 0.065]; // tube thickness of each ring
const RING_SPEEDS = [0.26, -0.19, 0.14]; // radians per second about each ring's axis
const FRAME_W = 1.9; // photo width
const FRAME_H = 2.5; // photo height
const BOB = 0.12; // vertical drift amplitude, world units
const SWAY = 0.055; // sway amplitude, radians
const TURN = 0.14; // the frame's own slow turn, radians per second
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readouts = ['a', 'b', 'c'].map((name) => document.querySelector(`[data-${name}]`));

const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0a0d');
scene.fog = new THREE.FogExp2('#0a0a0d', 0.045);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.3, 8.4);
camera.lookAt(0, 0, 0);

const brass = new THREE.MeshStandardMaterial({ color: 0xc9a86a, metalness: 1, roughness: 0.28 });

// Each ring sits in its own pivot; the pivot spins about an axis the torus does not share,
// which is what makes the ring visibly tumble instead of spinning invisibly in place.
const pivots = RING_RADII.map((radius, index) => {
  const pivot = new THREE.Object3D();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, RING_TUBES[index], 12, 96), brass);
  if (index === 1) ring.rotation.x = Math.PI / 2;
  if (index === 2) ring.rotation.set(Math.PI / 2, 0, 0.6);
  pivot.add(ring);
  scene.add(pivot);
  return pivot;
});

// The framed print: backing, cream mat, photograph and four brass bars.
const unit = new THREE.Group();
scene.add(unit);

const backing = new THREE.Mesh(new THREE.BoxGeometry(2.24, 2.84, 0.06), new THREE.MeshStandardMaterial({ color: 0x171512, roughness: 0.85 }));
backing.position.z = -0.05;
unit.add(backing);

const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 2.74), new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.9 }));
mat.position.z = -0.012;
unit.add(mat);

const photoMaterial = new THREE.MeshBasicMaterial({ toneMapped: false });
const photo = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W, FRAME_H), photoMaterial);
photo.position.z = 0.002;
unit.add(photo);

new THREE.TextureLoader().load('/assets/abstract-05.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  photoMaterial.map = texture;
  photoMaterial.needsUpdate = true;
  renderNow();
});

const barMaterial = brass;
const barV = new THREE.BoxGeometry(0.09, 2.78, 0.075);
const barH = new THREE.BoxGeometry(2.3, 0.09, 0.075);
[[-1.03, 0, barV], [1.03, 0, barV], [0, 1.345, barH], [0, -1.345, barH]].forEach(([x, y, geo]) => {
  const bar = new THREE.Mesh(geo, barMaterial);
  bar.position.set(x, y, 0);
  unit.add(bar);
});

scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const key = new THREE.DirectionalLight(0xffe8c8, 2.2);
key.position.set(5, 6, 6);
scene.add(key);
const rim = new THREE.PointLight(0x6ab0ff, 26, 40, 2);
rim.position.set(-6, -2, -4);
scene.add(rim);

function renderNow() {
  renderer.render(scene, camera);
}
renderNow();

let previous = performance.now();
let readoutClock = 1;
const pad = (value) => String(Math.round(((value % 360) + 360) % 360)).padStart(3, '0');

function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  const t = now / 1000;

  pivots[0].rotation.y = t * RING_SPEEDS[0];
  pivots[1].rotation.z = t * RING_SPEEDS[1];
  pivots[2].rotation.x = t * RING_SPEEDS[2];

  unit.position.y = Math.sin(t * 0.55) * BOB;
  unit.rotation.y = t * TURN;
  unit.rotation.z = Math.sin(t * 0.4) * SWAY;
  unit.rotation.x = Math.sin(t * 0.31) * SWAY * 0.6;

  renderer.render(scene, camera);

  readoutClock += dt;
  if (readoutClock > 0.12) {
    readoutClock = 0;
    readouts[0].textContent = `${pad(t * RING_SPEEDS[0] * 57.2958)}°`;
    readouts[1].textContent = `${pad(t * RING_SPEEDS[1] * 57.2958)}°`;
    readouts[2].textContent = `${pad(t * RING_SPEEDS[2] * 57.2958)}°`;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
