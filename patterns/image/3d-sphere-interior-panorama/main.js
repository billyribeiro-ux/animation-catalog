/**
 * Interior panorama. The photograph is mapped onto the inside of a giant sphere
 * (BackSide, mirrored horizontally so the 360-degree wrap is seamless) and the camera sits
 * at the sphere's centre. Dragging swings the look direction, which the view chases with a
 * short exponential ease; a slow idle drift keeps the room panning when nobody drags.
 */

import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_SENS = 0.0026; // radians of view per pixel of drag
const LAT_LIMIT = 0.62; // how far up or down the camera may look, radians
const IDLE_DRIFT = 0.045; // radians per second of slow pan when nobody drags
const FOV = 74; // camera field of view
const LERP = 4.2; // how quickly the view chases the drag, per second
const TILE = 3; // mirrored repeats of the photo around the sphere
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 200);
const direction = new THREE.Vector3();

const material = new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.BackSide });
scene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 64, 40), material));

new THREE.TextureLoader().load('/assets/abstract-08.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(TILE, 1);
  material.map = texture;
  material.color.set(0xffffff);
  material.needsUpdate = true;
  renderNow();
});

let lon = 0;
let lat = 0.05;
let lonTarget = 0;
let latTarget = 0.05;

let dragging = false;
let lastX = 0;
let lastY = 0;

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('grabbing');
});
stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  lonTarget += (lastX - event.clientX) * DRAG_SENS;
  latTarget = Math.max(-LAT_LIMIT, Math.min(LAT_LIMIT, latTarget + (event.clientY - lastY) * DRAG_SENS * 0.8));
  lastX = event.clientX;
  lastY = event.clientY;
});
const release = () => {
  dragging = false;
  stage.classList.remove('grabbing');
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

function renderNow() {
  direction.set(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
  camera.lookAt(direction);
  renderer.render(scene, camera);
}

let headingText = '';
let previous = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;

  lonTarget += IDLE_DRIFT * dt;
  const k = 1 - Math.exp(-dt * LERP);
  lon += (lonTarget - lon) * k;
  lat += (latTarget - lat) * k;

  renderNow();

  const heading = ((((lon * 180) / Math.PI) % 360) + 360) % 360;
  const text = `${heading.toFixed(1).padStart(5, '0')}° · ${lat >= 0 ? '+' : '−'}${(Math.abs((lat * 180) / Math.PI)).toFixed(1).padStart(4, '0')}°`;
  if (text !== headingText) {
    headingText = text;
    readout.textContent = text;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
