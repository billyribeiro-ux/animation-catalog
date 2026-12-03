/**
 * Starfield warp with layered parallax. Stars live in three lanes at different depths and
 * speeds; each star is one line segment along its motion, so at speed the segment stretches
 * into a streak whose length grows as the star closes in. A periodic warp envelope pumps the
 * speed, the field of view and the readout together, which is what sells the jump.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LANES = [
  { count: 4200, speed: 1.0, tint: [0.56, 0.66, 0.78], brightness: 0.5 }, // dim far drift
  { count: 3200, speed: 2.4, tint: [0.92, 0.95, 1.0], brightness: 0.85 },
  { count: 2100, speed: 4.6, tint: [1.0, 0.9, 0.74], brightness: 1.0 }, // hot near lane
];
const DEPTH = 60; // stars spawn this far out and fly past the camera
const BASE_SPEED = 3.2; // world units per second at warp 1
const WARP_MAX = 6.0; // peak of the warp envelope
const WARP_PERIOD = 9; // seconds between warp punches
const STREAK = 5.5; // streak length scale at full closeness
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutVel = document.querySelector('[data-vel]');
const readoutWarp = document.querySelector('[data-warp]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#02040a');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);

const COUNT = LANES.reduce((sum, lane) => sum + lane.count, 0);
const positions = new Float32Array(COUNT * 2 * 3);
const colors = new Float32Array(COUNT * 2 * 3);
const starLane = new Uint8Array(COUNT);
const starXY = new Float32Array(COUNT * 2);

let seed = 17;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let index = 0;
LANES.forEach((lane, laneIndex) => {
  for (let i = 0; i < lane.count; i++, index++) {
    const angle = random() * Math.PI * 2;
    const radius = 0.6 + Math.pow(random(), 0.7) * 14;
    starXY[index * 2] = Math.cos(angle) * radius;
    starXY[index * 2 + 1] = Math.sin(angle) * radius * 0.72;
    positions[index * 6 + 2] = -DEPTH + random() * DEPTH; // head z, tail z written per frame
    starLane[index] = laneIndex;
    // sprinkle a few cyan and amber strays into every lane
    const stray = random();
    const tint = stray < 0.06 ? [0.5, 0.91, 1.0] : stray < 0.12 ? [1.0, 0.82, 0.63] : lane.tint;
    const b = lane.brightness * (0.7 + random() * 0.3);
    colors[index * 6] = tint[0] * b;
    colors[index * 6 + 1] = tint[1] * b;
    colors[index * 6 + 2] = tint[2] * b;
    colors[index * 6 + 3] = tint[0] * b * 0.1;
    colors[index * 6 + 4] = tint[1] * b * 0.1;
    colors[index * 6 + 5] = tint[2] * b * 0.1;
  }
});

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
const field = new THREE.LineSegments(
  geo,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
field.frustumCulled = false;
scene.add(field);

// The faint vanishing point the lanes pour out of.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = glowCanvas.height = 128;
const gctx = glowCanvas.getContext('2d');
const glowGrad = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
glowGrad.addColorStop(0, 'rgba(190, 214, 255, 0.5)');
glowGrad.addColorStop(0.4, 'rgba(120, 150, 220, 0.12)');
glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
gctx.fillStyle = glowGrad;
gctx.fillRect(0, 0, 128, 128);
const glow = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowCanvas), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
);
glow.position.set(0, 0, -DEPTH + 4);
glow.scale.setScalar(9);
scene.add(glow);

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Cruise, punch, hold, fall off, cruise again.
function warpEnvelope(t) {
  const p = t % WARP_PERIOD;
  return Math.min(smoothstep(2.2, 3.6, p), 1 - smoothstep(5.2, 6.6, p));
}

function updateField(dt) {
  const t = positions.currentTime || 0;
  const warp = 1 + WARP_MAX * warpEnvelope(t);
  for (let i = 0; i < COUNT; i++) {
    const lane = LANES[starLane[i]];
    let z = positions[i * 6 + 2] + dt * BASE_SPEED * lane.speed * warp;
    if (z > 2.5) {
      z = -DEPTH - random() * 6;
      const angle = random() * Math.PI * 2;
      const radius = 0.6 + Math.pow(random(), 0.7) * 14;
      starXY[i * 2] = Math.cos(angle) * radius;
      starXY[i * 2 + 1] = Math.sin(angle) * radius * 0.72;
    }
    const closeness = (z + DEPTH) / DEPTH;
    const streak = Math.min(8, (0.25 + STREAK * closeness * closeness) * lane.speed * warp * 0.55);
    const x = starXY[i * 2];
    const y = starXY[i * 2 + 1];
    positions[i * 6] = x;
    positions[i * 6 + 1] = y;
    positions[i * 6 + 2] = z;
    positions[i * 6 + 3] = x;
    positions[i * 6 + 4] = y;
    positions[i * 6 + 5] = z + streak;
  }
  geo.getAttribute('position').needsUpdate = true;
  return warp;
}

const clock = new THREE.Clock();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.getElapsedTime();
  positions.currentTime = t;
  const warp = updateField(dt);

  camera.rotation.z = t * 0.055;
  camera.fov = 42 + (warp - 1) * 2.1;
  camera.updateProjectionMatrix();
  glow.material.opacity = 0.4 + (warp - 1) / WARP_MAX * 0.6;

  renderer.render(scene, camera);
  const boost = (warp - 1) / WARP_MAX;
  readoutVel.textContent = (0.08 + boost * 0.9).toFixed(2) + ' c';
  readoutWarp.textContent = warp.toFixed(1) + '×';
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateField(0);
renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
