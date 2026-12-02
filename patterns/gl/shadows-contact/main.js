/**
 * Soft contact shadow.
 *
 * No shadow maps: the shadow is a canvas-painted radial gradient on a transparent plane
 * that tracks the floating pebble. Height drives scale and opacity — a low float means a
 * small, dark, sharp pool; a high float spreads it wide and faint — and that relationship
 * is what sells contact. The pointer moves the pebble across the stage; left alone it
 * drifts on a slow lissajous so the shadow keeps answering.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const BOB_AMP = 0.5; // metres the pebble breathes above its rest height
const BOB_FREQ = 1.9; // angular speed of the bob, radians per second
const REST_HEIGHT = 1.15; // metres the pebble floats at mid-bob
const SHADOW_SIZE_PER_UNIT = 0.5; // shadow scale added per metre of height
const SHADOW_FADE_PER_UNIT = 0.5; // shadow opacity shed per metre of height
const FOLLOW = 4.2; // how quickly the pebble chases the pointer, per second
const DRIFT_RADIUS = [2.4, 1.5]; // idle lissajous radius, x and z
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-read]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2e7d9');
scene.fog = new THREE.Fog('#f2e7d9', 26, 60);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 4.6, 10.5);
camera.lookAt(0, 1.0, 0);

const stageMat = new THREE.MeshStandardMaterial({ color: 0xf2e7d9, roughness: 0.96, metalness: 0 });
const floor = new THREE.Mesh(new THREE.CircleGeometry(32, 64), stageMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
// A cyclorama: the wall curves into the floor so the studio has no visible seam.
const cyclorama = new THREE.Mesh(
  new THREE.CylinderGeometry(26, 26, 16, 48, 1, true, Math.PI * 0.55, Math.PI * 0.9),
  stageMat,
);
cyclorama.material = stageMat;
cyclorama.position.y = 8;
scene.add(cyclorama);

// The painted shadow: a soft radial gradient, baked once, reused every frame.
const shadowTexture = (() => {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  for (const [radius, alpha] of [[size * 0.5, 1], [size * 0.42, 0.55]]) {
    const gradient = context.createRadialGradient(size / 2, size / 2, radius * 0.06, size / 2, size / 2, radius);
    gradient.addColorStop(0, `rgba(26, 16, 10, ${0.9 * alpha})`);
    gradient.addColorStop(0.4, `rgba(26, 16, 10, ${0.5 * alpha})`);
    gradient.addColorStop(0.72, `rgba(26, 16, 10, ${0.16 * alpha})`);
    gradient.addColorStop(1, 'rgba(26, 16, 10, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();

const shadowGeometry = new THREE.PlaneGeometry(3.6, 3.6);
shadowGeometry.rotateX(-Math.PI / 2);
const shadow = new THREE.Mesh(
  shadowGeometry,
  new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false }),
);
shadow.renderOrder = 1;
shadow.position.y = 0.02;
scene.add(shadow);

const restShadowGeometry = new THREE.PlaneGeometry(1.3, 1.3);
restShadowGeometry.rotateX(-Math.PI / 2);
const restShadow = new THREE.Mesh(
  restShadowGeometry,
  new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.72 }),
);
restShadow.renderOrder = 1;
restShadow.position.set(-2.7, 0.03, 1.7);
scene.add(restShadow);

// The floating pebble and a small resting companion.
const pebble = new THREE.Mesh(
  new THREE.SphereGeometry(0.95, 48, 32),
  new THREE.MeshPhysicalMaterial({
    color: 0xd95f45,
    roughness: 0.22,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.3,
  }),
);
pebble.scale.set(1, 0.86, 1.16);
scene.add(pebble);

const companion = new THREE.Mesh(
  new THREE.SphereGeometry(0.34, 32, 24),
  new THREE.MeshStandardMaterial({ color: 0xe8dbc8, roughness: 0.5 }),
);
companion.position.set(-2.7, 0.34, 1.7);
scene.add(companion);

scene.add(new THREE.HemisphereLight(0xfff4e6, 0xcbb9a4, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 1.35);
sun.position.set(5, 10, 7);
scene.add(sun);

// Pointer drives the pebble; before the first move the lissajous drift stands in.
const target = { x: 0, z: 0.8 };
let pointerSeen = false;
window.addEventListener('pointermove', (event) => {
  pointerSeen = true;
  target.x = (event.clientX / window.innerWidth - 0.5) * 7.2;
  target.z = (event.clientY / window.innerHeight - 0.5) * -4.6;
});

const position = new THREE.Vector3(0, REST_HEIGHT, 0.8);
let last = 0;

renderer.setAnimationLoop((time) => {
  const t = time / 1000; // ms -> s
  const dt = Math.min(0.05, Math.max(0.001, (time - last) / 1000));
  last = time;
  if (!pointerSeen) {
    target.x = Math.sin(t * 0.5) * DRIFT_RADIUS[0];
    target.z = Math.cos(t * 0.37) * DRIFT_RADIUS[1];
  }
  const height = REST_HEIGHT + BOB_AMP * (0.5 + 0.5 * Math.sin(t * BOB_FREQ));
  const k = 1 - Math.exp(-FOLLOW * dt);
  position.x += (target.x - position.x) * k;
  position.z += (target.z - position.z) * k;
  position.y = height;
  pebble.position.copy(position);
  const scale = 1 + (height - REST_HEIGHT) * SHADOW_SIZE_PER_UNIT;
  shadow.scale.set(scale, 1, scale);
  shadow.position.set(position.x, 0.02, position.z);
  const opacity = Math.max(0.16, 0.95 - (height - REST_HEIGHT) * SHADOW_FADE_PER_UNIT);
  shadow.material.opacity = opacity;
  readout.innerHTML = `HEIGHT <b>${height.toFixed(2)} M</b> · POOL <b>${Math.round(opacity * 100)}%</b>`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
