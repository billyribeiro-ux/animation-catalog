/**
 * Orbiting luminous bodies leaving painterly feedback trails.
 *
 * An AfterimagePass blends the previous composited frame into the current one with weight
 * `damp`. Anything bright that moves — here five flat-coloured spheres on inclined orbits —
 * therefore drags a decaying wake behind it. Flat MeshBasicMaterial colours give the pass a
 * clean signal to smear, and the wake decays over roughly half a second.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const TRAIL_PERSIST = 0.92; // how much of the previous frame each frame keeps
const ORBIT_SPEED = 0.4; // base orbital speed, radians per second
const CAMERA_DRIFT = 0.07; // camera sway speed, radians per second
const PIXEL_RATIO = 1; // software WebGL budget: feedback runs at 1x
const ORBITS = [
  { radius: 3.2, speed: 1.35, tilt: 0.5, size: 0.42, color: '#ffd166' },
  { radius: 4.4, speed: -1.05, tilt: -0.9, size: 0.5, color: '#ef476f' },
  { radius: 5.6, speed: 0.85, tilt: 0.2, size: 0.46, color: '#06d6a0' },
  { radius: 6.8, speed: -0.7, tilt: 1.1, size: 0.55, color: '#4cc9f0' },
  { radius: 8.0, speed: 0.55, tilt: -0.4, size: 0.5, color: '#9b5de5' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const width = () => window.innerWidth;
const height = () => window.innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(PIXEL_RATIO);
renderer.setSize(width(), height());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07060a');

const camera = new THREE.PerspectiveCamera(46, width() / height(), 0.1, 120);

// A quiet dark core the bodies orbit around.
const core = new THREE.Mesh(
  new THREE.SphereGeometry(0.7, 32, 24),
  new THREE.MeshBasicMaterial({ color: '#dfe9ff' })
);
scene.add(core);

// Each body sits on the arm of its own inclined pivot; the loop spins the pivot.
const pivots = ORBITS.map((orbit) => {
  const pivot = new THREE.Group();
  pivot.rotation.z = orbit.tilt;
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(orbit.size, 24, 18),
    new THREE.MeshBasicMaterial({ color: orbit.color })
  );
  body.position.x = orbit.radius;
  pivot.add(body);
  scene.add(pivot);
  return pivot;
});

// A faint shell of stars, far enough away that the feedback barely ghosts them.
const STAR_COUNT = 2600;
const starPositions = new Float32Array(STAR_COUNT * 3);
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let index = 0; index < STAR_COUNT; index++) {
  const theta = random() * Math.PI * 2;
  const phi = Math.acos(random() * 2 - 1);
  const radius = 16 + random() * 26;
  starPositions[index * 3] = Math.sin(phi) * Math.cos(theta) * radius;
  starPositions[index * 3 + 1] = Math.cos(phi) * radius;
  starPositions[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(
  starGeometry,
  new THREE.PointsMaterial({
    color: 0x9aa8c0,
    size: 0.08,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  })
);
scene.add(stars);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const afterimagePass = new AfterimagePass(TRAIL_PERSIST);
composer.addPass(afterimagePass);
composer.addPass(new OutputPass());

function update(t) {
  pivots.forEach((pivot, index) => {
    pivot.rotation.y = t * ORBIT_SPEED * ORBITS[index].speed;
  });
  core.scale.setScalar(1 + Math.sin(t * 2.1) * 0.05);
  camera.position.set(Math.sin(t * CAMERA_DRIFT) * 1.6, 4.2 + Math.sin(t * 0.1) * 0.5, 13.5);
  camera.lookAt(0, 0, 0);
}

// Render one frame synchronously so the first capture never lands on a blank compile.
update(0);
composer.render();

renderer.setAnimationLoop((ms) => {
  update(ms / 1000);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = width() / height();
  camera.updateProjectionMatrix();
  renderer.setSize(width(), height());
  composer.setSize(width(), height());
});
