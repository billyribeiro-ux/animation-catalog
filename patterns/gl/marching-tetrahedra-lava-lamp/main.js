/**
 * Metaball lava lamp on a marching-tetrahedra isosurface.
 *
 * Six metaballs move through a scalar field inside the lamp's glass column; the vendored
 * MarchingCubes add-on (tetrahedra decomposer) rebuilds the triangle surface from the
 * 40-cubed field every frame, so rises, merges and splits are re-marched live. A warm
 * light inside the column and a cool rim from behind model the glass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 40; // field resolution per axis
const BALLS = 6; // metaballs in the column
const FIELD_STRENGTH = 1.25; // total field strength shared by the balls
const LAP_MIN = 0.45; // slowest vertical cycle, radians per second
const LAP_MAX = 0.95; // fastest vertical cycle
// ---------------------------------------------------------------------------------------------

import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';

const stage = document.querySelector('[data-stage]');
const clockOut = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#120d0f');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.9, 7.2);
camera.lookAt(0, 1.75, 0);

// Warm light inside the column, cool rim behind it.
const inner = new THREE.PointLight('#ff7847', 30, 9, 2);
inner.position.set(0, 1.1, 0.5);
scene.add(inner);
const rim = new THREE.DirectionalLight('#5a78b8', 0.9);
rim.position.set(-4, 3.4, -4);
scene.add(rim);
scene.add(new THREE.HemisphereLight('#3a2c2c', '#160f11', 0.5));

// The isosurface.
const lavaMaterial = new THREE.MeshStandardMaterial({
  color: '#ff6a3d',
  emissive: '#d6391f',
  emissiveIntensity: 0.42,
  roughness: 0.3,
  metalness: 0.05,
});
const effect = new MarchingCubes(GRID, lavaMaterial, false, false, 80000);
effect.position.set(0, 1.75, 0);
effect.scale.set(1.02, 1.42, 1.02);
scene.add(effect);

// Glass column, metal cap, turned base.
const glass = new THREE.Mesh(
  new THREE.CylinderGeometry(1.16, 1.16, 3.2, 36, 1, true),
  new THREE.MeshPhysicalMaterial({
    color: '#cfe4ec',
    transparent: true,
    opacity: 0.13,
    roughness: 0.08,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
);
glass.position.y = 1.75;
scene.add(glass);

const cap = new THREE.Mesh(
  new THREE.CylinderGeometry(1.22, 1.22, 0.24, 36),
  new THREE.MeshStandardMaterial({ color: '#2c2e34', metalness: 0.8, roughness: 0.35 })
);
cap.position.y = 3.5;
scene.add(cap);

const base = new THREE.Mesh(
  new THREE.CylinderGeometry(1.3, 1.52, 0.55, 36),
  new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 0.5, metalness: 0.3 })
);
base.position.y = 0.27;
scene.add(base);

// A warm halo behind the lamp so the blobs silhouette against it.
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,130,60,0.5)');
  gradient.addColorStop(1, 'rgba(120,40,20,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const halo = new THREE.Mesh(
  new THREE.PlaneGeometry(9, 9),
  new THREE.MeshBasicMaterial({
    map: glowTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
halo.position.set(0, 2, -3.4);
scene.add(halo);

// Deterministic ball choreography.
const balls = [];
{
  let seedState = 60509;
  const random = () => {
    seedState = (seedState * 16807) % 2147483647;
    return seedState / 2147483647;
  };
  for (let i = 0; i < BALLS; i++) {
    balls.push({
      cx: 0.5 + 0.17 * Math.sin(i * 2.1),
      cz: 0.5 + 0.17 * Math.cos(i * 1.3),
      phase: i * 1.7,
      speed: LAP_MIN + random() * (LAP_MAX - LAP_MIN),
      share: 0.75 + random() * 0.5,
      wobble: 0.6 + random() * 0.6,
    });
  }
}

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', layout);

const two = (v) => String(Math.floor(v)).padStart(2, '0');
let lastClock = '';

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;

  effect.reset();
  for (const ball of balls) {
    const x = ball.cx + 0.07 * Math.sin(seconds * ball.speed * ball.wobble + ball.phase * 2);
    const z = ball.cz + 0.07 * Math.cos(seconds * ball.speed * ball.wobble + ball.phase * 2);
    const y = 0.5 + 0.34 * Math.sin(seconds * ball.speed + ball.phase);
    const strength = (FIELD_STRENGTH / BALLS) * ball.share * (1 + 0.3 * Math.sin(seconds * 1.3 + ball.phase));
    effect.addBall(x, y, z, strength, 12);
  }
  effect.update();

  camera.position.x = Math.sin(seconds * 0.1) * 0.35;
  camera.lookAt(0, 1.75, 0);

  const text = two(seconds / 60) + ':' + two(seconds % 60);
  if (text !== lastClock) {
    lastClock = text;
    clockOut.textContent = text;
  }
  renderer.render(scene, camera);
});

// One synchronous frame so the first capture shows a formed surface.
effect.reset();
for (const ball of balls) {
  effect.addBall(ball.cx, 0.5 + 0.34 * Math.sin(1.4 + ball.phase), ball.cz, (FIELD_STRENGTH / BALLS) * ball.share, 12);
}
effect.update();
renderer.render(scene, camera);
