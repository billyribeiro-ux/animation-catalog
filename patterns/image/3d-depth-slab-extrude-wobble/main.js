/**
 * Depth-map relief slab. The luminance of /assets/depth-map.jpg displaces a dense plane
 * forward, so the photo becomes a shallow physical relief mounted on a dark slab. The
 * pointer tilts the whole piece toward the cursor with a short ease, and a slow sine wobble
 * keeps it drifting like a piece hung on an imperfect wire.
 */

import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DISPLACEMENT = 0.55; // peak height of the relief, world units
const TILT_YAW = 0.48; // yaw at the screen edge, radians
const TILT_PITCH = 0.3; // pitch at the screen edge, radians
const WOBBLE_AMP = 0.05; // idle wobble amplitude, radians
const EASE = 3.4; // how quickly the slab chases the pointer, per second
const SLAB_W = 6.4;
const SLAB_H = 4;
const SEG_X = 150;
const SEG_Y = 94;
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ede8dd');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.35, 7.4);
camera.lookAt(0, 0, 0);

const group = new THREE.Group();
group.position.y = 0.1;
scene.add(group);

const walnut = new THREE.MeshStandardMaterial({ color: 0x262019, roughness: 0.82, metalness: 0.05 });
const base = new THREE.Mesh(new THREE.BoxGeometry(SLAB_W + 0.7, SLAB_H + 0.7, 0.34), walnut);
base.position.z = -0.22;
group.add(base);

const geometry = new THREE.PlaneGeometry(SLAB_W, SLAB_H, SEG_X, SEG_Y);
const reliefMaterial = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.04 });
const relief = new THREE.Mesh(geometry, reliefMaterial);
relief.position.z = 0.02;
group.add(relief);

new THREE.TextureLoader().load('/assets/depth-color.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  reliefMaterial.map = texture;
  reliefMaterial.needsUpdate = true;
  renderNow();
});

// Sample the depth map once on the CPU; the uv grid keeps the relief aligned with the print.
const depthImage = new Image();
depthImage.src = '/assets/depth-map.jpg';
depthImage.onload = () => {
  const sampleW = 200;
  const sampleH = 125;
  const buffer = document.createElement('canvas');
  buffer.width = sampleW;
  buffer.height = sampleH;
  const bctx = buffer.getContext('2d', { willReadFrequently: true });
  bctx.drawImage(depthImage, 0, 0, sampleW, sampleH);
  const data = bctx.getImageData(0, 0, sampleW, sampleH).data;

  const positions = geometry.attributes.position;
  const uvs = geometry.attributes.uv;
  for (let i = 0; i < positions.count; i++) {
    const px = Math.min(sampleW - 1, Math.round(uvs.getX(i) * (sampleW - 1)));
    const py = Math.min(sampleH - 1, Math.round(uvs.getY(i) * (sampleH - 1)));
    const lum = data[(py * sampleW + px) * 4] / 255;
    positions.setZ(i, (lum - 0.45) * DISPLACEMENT);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  renderNow();
};

scene.add(new THREE.AmbientLight(0xffffff, 0.75));
const key = new THREE.DirectionalLight(0xfff1e0, 2.4);
key.position.set(4.5, 6, 6.5);
scene.add(key);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7);
fill.position.set(-5, 2, 3);
scene.add(fill);

let targetYaw = 0;
let targetPitch = 0;
window.addEventListener('pointermove', (event) => {
  const nx = event.clientX / window.innerWidth - 0.5;
  const ny = event.clientY / window.innerHeight - 0.5;
  targetYaw = nx * 2 * TILT_YAW;
  targetPitch = ny * 2 * TILT_PITCH;
});

function renderNow() {
  renderer.render(scene, camera);
}
renderNow();

let yaw = 0;
let pitch = 0;
let previous = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  const t = now / 1000;

  const k = 1 - Math.exp(-dt * EASE);
  yaw += (targetYaw - yaw) * k;
  pitch += (targetPitch - pitch) * k;

  group.rotation.y = yaw + Math.sin(t * 0.9) * WOBBLE_AMP;
  group.rotation.x = pitch + Math.sin(t * 0.7 + 1.3) * WOBBLE_AMP * 0.8;
  group.rotation.z = Math.sin(t * 0.5) * WOBBLE_AMP * 0.5;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
