/**
 * Afterimage trails. The frame is accumulated against itself every render: AfterimagePass
 * keeps a fraction (damp) of the previous frame and blends the new one over it, so bright
 * moving forms print fading copies of their paths. Four emissive orbs ride Lissajous curves
 * at different phases, a thin ring spins through them, and a faint wireframe cage turns
 * behind everything to give the trails a structure to wrap around.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';

// --- Tunables ---------------------------------------------------------------------------------
const DAMP = 0.9; // fraction of the previous frame kept; 0.96 smears for seconds
const SPEED = 1.15; // global speed multiplier for the choreography
const ORBS = [
  // colour, Lissajous radii (x, y, z), angular frequencies, phase offsets
  { color: 0x4de3ff, radius: [7.4, 3.4, 4.4], freq: [1.21, 1.73, 1.42], phase: [0.0, 1.3, 2.1] },
  { color: 0xff4dd2, radius: [6.2, 4.0, 3.4], freq: [1.44, 0.92, 1.83], phase: [2.2, 0.4, 4.0] },
  { color: 0xffb454, radius: [8.2, 2.6, 3.0], freq: [0.74, 1.88, 0.98], phase: [4.1, 2.8, 1.1] },
  { color: 0xa6ff4d, radius: [4.8, 5.0, 4.2], freq: [1.82, 1.19, 1.47], phase: [1.7, 3.9, 5.2] },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04050a');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0, 14);

// Emissive forms need no lights; crisp bright shapes make the cleanest trails.
const orbMeshes = ORBS.map((orb) => {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 24, 16),
    new THREE.MeshBasicMaterial({ color: orb.color })
  );
  scene.add(mesh);
  return mesh;
});

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(5.6, 0.05, 8, 120),
  new THREE.MeshBasicMaterial({ color: 0xe9ecf5 })
);
scene.add(ring);

const cage = new THREE.Mesh(
  new THREE.IcosahedronGeometry(3.6, 1),
  new THREE.MeshBasicMaterial({ color: 0x2a3550, wireframe: true, transparent: true, opacity: 0.5 })
);
scene.add(cage);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const afterimagePass = new AfterimagePass(DAMP);
composer.addPass(afterimagePass);
composer.addPass(new OutputPass());

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((time) => {
  const t = time / 1000 * SPEED;
  ORBS.forEach((orb, index) => {
    orbMeshes[index].position.set(
      Math.sin(t * orb.freq[0] + orb.phase[0]) * orb.radius[0],
      Math.sin(t * orb.freq[1] + orb.phase[1]) * orb.radius[1],
      Math.sin(t * orb.freq[2] + orb.phase[2]) * orb.radius[2] - 2
    );
  });
  ring.rotation.set(t * 0.72, t * 0.4, 0);
  cage.rotation.set(t * 0.21, t * 0.17, t * 0.09);
  composer.render();
});
