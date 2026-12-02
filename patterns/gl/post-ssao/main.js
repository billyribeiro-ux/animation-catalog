/**
 * Ambient occlusion pass.
 *
 * The composer runs the room through three's SSAOPass: it renders depth and view-space
 * normals to hidden targets, gathers a hemisphere kernel per pixel, blurs the occlusion
 * term and multiplies it into the beauty. The slow orbit exists so you can watch corners,
 * creases and plinth contact lines stay dark while flat-lit surfaces stay clean.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const KERNEL_RADIUS = 1.1; // world-space search radius of the occlusion kernel
const KERNEL_SIZE = 16; // samples in the hemisphere kernel
const MIN_DISTANCE = 0.0012; // depth deltas below this are treated as one surface
const MAX_DISTANCE = 0.055; // depth deltas beyond this stop occluding
const RES_SCALE = 0.35; // internal render scale; CSS upscales the canvas (SSAO is fill-rate bound)
const ORBIT_SPEED = 0.12; // radians per second around the room centre
const ORBIT_RADIUS = 7.4; // keeps the camera clear of the arch and inside the room
const ORBIT_HEIGHT = 5.4;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-read]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
const setSize = () => {
  renderer.setSize(
    Math.max(2, Math.round(window.innerWidth * RES_SCALE)),
    Math.max(2, Math.round(window.innerHeight * RES_SCALE)),
    false,
  );
};
setSize();
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe9df');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 90);

const matte = new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.92 });
const bone = new THREE.MeshStandardMaterial({ color: 0xe4ddcb, roughness: 0.95 });
const clay = new THREE.MeshStandardMaterial({ color: 0xc65a32, roughness: 0.5 });
const steel = new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 0.4, roughness: 0.35 });
const floorMat = new THREE.MeshStandardMaterial({ color: 0xded5c4, roughness: 0.98 });
const wallMat = new THREE.MeshStandardMaterial({ color: 0xefe9dd, roughness: 0.96 });

const place = (geometry, material, x, y, z, rotationY = 0) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotationY;
  scene.add(mesh);
  return mesh;
};

// The room: a floor slab and three walls, open toward the camera's orbit.
place(new THREE.BoxGeometry(26, 0.4, 26), floorMat, 0, -0.2, 0);
place(new THREE.BoxGeometry(26, 9.5, 0.5), wallMat, 0, 4.75, -12.8);
place(new THREE.BoxGeometry(0.5, 9.5, 26), wallMat, -12.8, 4.75, 0);
place(new THREE.BoxGeometry(0.5, 9.5, 26), wallMat, 12.8, 4.75, 0);

// Plinths and pieces — every contact line is a place the occlusion pass should darken.
place(new THREE.BoxGeometry(1.7, 1.1, 1.7), matte, -3.4, 0.55, -1.6);
place(new THREE.SphereGeometry(0.62, 40, 28), clay, -3.4, 1.72, -1.6);
place(new THREE.BoxGeometry(1.5, 2.0, 1.5), matte, 0.3, 1.0, 1.1);
place(new THREE.TorusKnotGeometry(0.52, 0.17, 140, 24), steel, 0.3, 2.7, 1.1);
place(new THREE.BoxGeometry(1.5, 0.75, 1.5), matte, 3.5, 0.375, -2.7);
place(new THREE.BoxGeometry(1.05, 0.5, 1.05), bone, 3.5, 1.0, -2.7, 0.3);
place(new THREE.BoxGeometry(0.7, 0.5, 0.7), bone, 3.5, 1.5, -2.7, 0.9);
place(new THREE.BoxGeometry(0.85, 3.2, 0.85), matte, 6.2, 1.6, 1.8);
place(new THREE.BoxGeometry(0.85, 3.2, 0.85), matte, 8.6, 1.6, 1.8);
place(new THREE.BoxGeometry(3.3, 0.7, 0.95), matte, 7.4, 3.55, 1.8);
place(new THREE.BoxGeometry(3.4, 0.54, 1.4), bone, -6.4, 0.27, 3.6);
place(new THREE.BoxGeometry(3.4, 0.36, 1.4), bone, -6.4, 0.18, 5.0);
place(new THREE.BoxGeometry(3.4, 0.18, 1.4), bone, -6.4, 0.09, 6.4);
place(new THREE.BoxGeometry(3.2, 0.45, 1.15), matte, -1.6, 0.225, 5.2);

const sun = new THREE.DirectionalLight(0xfff1dc, 1.7);
sun.position.set(9, 13, 7);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xfaf3e6, 0x9a8d7a, 0.75));

const composer = new EffectComposer(renderer);
// SSAOPass only multiplies its AO term over whatever is already in the buffer, so a plain
// RenderPass has to lay the beauty down first.
composer.addPass(new RenderPass(scene, camera));
const ssaoPass = new SSAOPass(
  scene,
  camera,
  renderer.domElement.width,
  renderer.domElement.height,
  KERNEL_SIZE,
);
ssaoPass.kernelRadius = KERNEL_RADIUS;
ssaoPass.minDistance = MIN_DISTANCE;
ssaoPass.maxDistance = MAX_DISTANCE;
composer.addPass(ssaoPass);
composer.addPass(new OutputPass());

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const azimuth = t * ORBIT_SPEED + 0.9;
  camera.position.set(
    Math.sin(azimuth) * ORBIT_RADIUS,
    ORBIT_HEIGHT + Math.sin(t * 0.4) * 0.3,
    Math.cos(azimuth) * ORBIT_RADIUS,
  );
  camera.lookAt(0, 1.1, 0);
  const degrees = (((azimuth * 180) / Math.PI) % 360 + 360) % 360;
  readout.innerHTML = `AZ <b>${String(Math.round(degrees)).padStart(3, '0')}°</b><br>KERNEL <b>${KERNEL_RADIUS.toFixed(2)} M</b>`;
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  setSize();
  composer.setSize(renderer.domElement.width, renderer.domElement.height);
});
