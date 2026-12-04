/**
 * Neon torus rings amplified by an UnrealBloom post-pass.
 *
 * The scene is five emissive toroids precessing around a pulsing core in a dark void. The
 * composer renders the scene, then UnrealBloomPass thresholds the bright pixels and adds
 * them back across five progressively smaller mip levels — that halo chain is what turns
 * thin emissive geometry into wide, layered neon glow.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const BLOOM_STRENGTH = 0.85; // overall glow gain of the bloom pass
const BLOOM_RADIUS = 0.5; // how far the glow spreads between bloom mips
const BLOOM_THRESHOLD = 0.5; // luminance above which a pixel feeds the bloom
const EMISSIVE = 1.7; // emissive intensity of the ring material
const SPIN = 0.55; // base spin speed of a ring, radians per second
const CORE_PULSE = 3.1; // pulse frequency of the central core, radians per second
const CAMERA_ORBIT = 0.13; // camera orbit speed, radians per second
const PIXEL_RATIO = 1; // software WebGL budget: bloom runs at 1x
const RINGS = [
  { radius: 2.3, tube: 0.14, color: '#35e0ff', tilt: 0.1, spin: 1 },
  { radius: 3.5, tube: 0.17, color: '#ff3d9e', tilt: -0.16, spin: -0.72 },
  { radius: 4.7, tube: 0.2, color: '#ffb347', tilt: 0.22, spin: 0.54 },
  { radius: 5.9, tube: 0.22, color: '#7c5cff', tilt: -0.28, spin: -0.4 },
  { radius: 7.1, tube: 0.24, color: '#48ffbf', tilt: 0.34, spin: 0.3 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const width = () => window.innerWidth;
const height = () => window.innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(PIXEL_RATIO);
renderer.setSize(width(), height());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06070b');

const camera = new THREE.PerspectiveCamera(45, width() / height(), 0.1, 120);

// The rings: each torus lies nearly flat in its own pivot group, which the loop precesses.
const spinners = [];
const ringMeshes = [];
RINGS.forEach((ring) => {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(ring.radius, ring.tube, 20, 140),
    new THREE.MeshStandardMaterial({
      color: '#02030a',
      emissive: ring.color,
      emissiveIntensity: EMISSIVE,
      roughness: 0.5,
      metalness: 0,
    })
  );
  mesh.rotation.x = Math.PI / 2 + ring.tilt;
  pivot.add(mesh);
  scene.add(pivot);
  spinners.push(pivot);
  ringMeshes.push(mesh);
});

// The core every ring encircles: a faceted gem whose scale breathes.
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.85, 1),
  new THREE.MeshStandardMaterial({
    color: '#04252c',
    emissive: '#c8f6ff',
    emissiveIntensity: 3.2,
    roughness: 0.35,
  })
);
scene.add(core);

// A sparse annulus of dust so the bloom has faint points to smear between the rings.
const DUST_COUNT = 5200;
const dustPositions = new Float32Array(DUST_COUNT * 3);
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let index = 0; index < DUST_COUNT; index++) {
  const angle = random() * Math.PI * 2;
  const radius = 2.4 + random() * 10.6;
  dustPositions[index * 3] = Math.cos(angle) * radius;
  dustPositions[index * 3 + 1] = (random() * 2 - 1) * 1.8;
  dustPositions[index * 3 + 2] = Math.sin(angle) * radius;
}
const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({
    color: 0x86cfe0,
    size: 0.05,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
scene.add(dust);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(width(), height()),
  BLOOM_STRENGTH,
  BLOOM_RADIUS,
  BLOOM_THRESHOLD
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

function update(t) {
  spinners.forEach((pivot, index) => {
    pivot.rotation.y = t * SPIN * RINGS[index].spin;
  });
  ringMeshes.forEach((mesh, index) => {
    // A slow wobble on each tilt, and a flicker on each ring's glow.
    mesh.rotation.x = Math.PI / 2 + RINGS[index].tilt + Math.sin(t * 0.5 + index * 1.4) * 0.1;
    mesh.material.emissiveIntensity = EMISSIVE * (1 + 0.22 * Math.sin(t * 1.9 + index * 2.1));
  });
  core.rotation.y = t * 0.5;
  core.rotation.x = t * 0.23;
  core.scale.setScalar(1 + Math.sin(t * CORE_PULSE) * 0.14);
  dust.rotation.y = t * 0.06;
  camera.position.set(
    Math.sin(t * CAMERA_ORBIT) * 14.5,
    6.2 + Math.sin(t * 0.11) * 0.9,
    Math.cos(t * CAMERA_ORBIT) * 14.5
  );
  camera.lookAt(0, 0.3, 0);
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
