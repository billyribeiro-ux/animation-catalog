/**
 * Auto-rotating orbit. OrbitControls turn the camera around the pieces by themselves,
 * damping lets a drag keep coasting after release, and the turntable resumes once the
 * pointer has been idle for a moment. Over the stage it turns faster than unattended.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_SPEED = 0.8; // autoRotateSpeed with the pointer away; 2 is one turn every 30 s
const HOVER_SPEED = 3.6; // autoRotateSpeed while the pointer is over the stage
const SPEED_EASE = 3; // how quickly the turntable reaches its target speed
const DAMPING = 0.07; // share of a drag's velocity kept per frame; lower coasts for longer
const RESUME_DELAY = 2.4; // seconds after a drag before the turntable starts again
const POLAR_LIMITS = [0.55, 1.42]; // radians from vertical: how high and how low the camera may go
const DISTANCE = 8.6; // camera distance to the target; zoom is off so it never changes
const FRAME_SHIFT = 0.1; // share of the viewport the pieces sit right of centre, clear of the copy
const FOV = 30;
const PAPER = '#e8dfd0';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = Object.fromEntries(['azimuth', 'elevation', 'drive'].map((name) => [name, document.querySelector(`[data-${name}]`)]));
const needle = document.querySelector('[data-needle]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(PAPER, 9, 26);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;
// A backdrop sphere rather than a clear colour: it goes through the same tone mapping as
// the fogged floor, so the floor melts into it without a horizon line.
scene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 24, 12), new THREE.MeshBasicMaterial({ color: PAPER, side: THREE.BackSide, fog: false })));

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 100);
const target = new THREE.Vector3(0, 1.25, 0);
camera.position.setFromSphericalCoords(DISTANCE, 1.2, 0.9).add(target);

const stone = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness });
const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), stone(PAPER, 1));
floor.receiveShadow = true;
scene.add(floor);

const slab = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 0.18, 72), stone('#cdbfa8', 0.9));
slab.position.y = 0.09;
slab.castShadow = slab.receiveShadow = true;
scene.add(slab);

// Turned pieces: a handful of control points smoothed by a Catmull-Rom curve, then lathed.
const glaze = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.36, clearcoat: 0.65, clearcoatRoughness: 0.2 });
const vessel = (points, material) => {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const profile = curve.getPoints(56).map((point) => new THREE.Vector2(Math.max(0, point.x), point.y));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 80), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
const bottle = vessel(
  [[0, 0], [0.55, 0], [0.72, 0.14], [0.86, 0.95], [0.72, 1.7], [0.3, 2.3], [0.26, 2.9], [0.36, 3.15], [0.27, 3.12], [0.24, 2.9], [0, 2.88]],
  glaze('#b5502c'),
);
bottle.position.set(-1.5, 0.18, 0.2);
const jar = vessel(
  [[0, 0], [0.5, 0], [1.02, 0.4], [1.05, 1.05], [0.8, 1.55], [0.62, 1.72], [0.68, 1.82], [0.5, 1.8], [0.46, 1.6], [0, 1.58]],
  glaze('#22322d'),
);
jar.position.set(0.35, 0.18, -0.55);
const bowl = vessel(
  [[0, 0], [0.4, 0], [0.95, 0.22], [1.3, 0.66], [1.28, 0.74], [1.12, 0.7], [0.66, 0.28], [0, 0.26]],
  glaze('#c9d1bf'),
);
bowl.position.set(1.3, 0.18, 0.95);
scene.add(bottle, jar, bowl);

const key = new THREE.DirectionalLight(0xfff1df, 3.2);
key.position.set(-5, 9, 6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.02;
scene.add(key, new THREE.HemisphereLight(0xfff8ee, 0xcbb89c, 0.8));
const rim = new THREE.DirectionalLight(0xffe0c2, 1.2);
rim.position.set(6, 5, -7);
scene.add(rim);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(target);
controls.enableDamping = true;
controls.dampingFactor = DAMPING;
controls.enablePan = controls.enableZoom = false;
controls.minPolarAngle = POLAR_LIMITS[0];
controls.maxPolarAngle = POLAR_LIMITS[1];
controls.autoRotate = true;

let hovered = false;
let speed = IDLE_SPEED;
let resumeTimer;
stage.addEventListener('pointerenter', () => (hovered = true));
stage.addEventListener('pointerleave', () => (hovered = false));
// A drag hands the camera to the visitor; the turntable waits for RESUME_DELAY after release.
controls.addEventListener('start', () => {
  clearTimeout(resumeTimer);
  controls.autoRotate = false;
});
controls.addEventListener('end', () => {
  resumeTimer = setTimeout(() => (controls.autoRotate = true), RESUME_DELAY * 1000);
});

const frame = () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.setViewOffset(window.innerWidth, window.innerHeight, -window.innerWidth * FRAME_SHIFT, 0, window.innerWidth, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
};
frame();
window.addEventListener('resize', frame);

const clock = new THREE.Clock();
const degrees = THREE.MathUtils.radToDeg;
renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.1);
  speed += ((hovered ? HOVER_SPEED : IDLE_SPEED) - speed) * Math.min(1, delta * SPEED_EASE);
  controls.autoRotateSpeed = speed;
  // The real frame time goes in, so a slow machine turns at the same speed as a fast one.
  controls.update(delta);

  const azimuth = Math.round((degrees(controls.getAzimuthalAngle()) + 360) % 360);
  const elevation = Math.round(90 - degrees(controls.getPolarAngle()));
  needle.setAttribute('transform', `rotate(${azimuth} 22 22)`);
  readout.azimuth.textContent = `${String(azimuth).padStart(3, '0')}°`;
  readout.elevation.textContent = `+${String(elevation).padStart(2, '0')}°`;
  readout.drive.textContent = controls.autoRotate ? (hovered ? 'Auto · engaged' : 'Auto · idle') : 'Coasting';
  renderer.render(scene, camera);
});
