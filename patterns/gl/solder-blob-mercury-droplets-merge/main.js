/**
 * Mercury droplets on a plate. One MarchingCubes field carries every droplet as a ball, so
 * when two droplets roll close their fields blend and the surface grows a neck between them
 * — a true geometric merge, not a trick of scale. Droplets roll toward whichever neighbour
 * outweighs them, fuse into bigger blobs, and the heaviest blob periodically splits to keep
 * the cycle running.
 */
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const RESOLUTION = 44; // marching cubes grid resolution
const FIELD_SCALE = 1.4; // world half-extent of the simulated volume
const BALL_Y = 0.14; // droplet height in field space; the volume floor cuts them into domes
const STRENGTH_PER_R2 = 22; // field strength of a droplet, proportional to its radius squared
const SUBTRACT = 12; // field falloff sharpness, as in the marching-cubes example
const MAX_RADIUS = 0.3; // a droplet heavier than this splits
const SPLIT_EVERY = [5, 9]; // seconds between forced splits of the heaviest droplet
const PULL = 0.05; // rolling acceleration toward a bigger neighbour, field units / s^2
const WANDER = 0.045; // idle wander amplitude, field units / s
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutCount = document.querySelector('[data-count]');
const readoutMass = document.querySelector('[data-mass]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e1013');
scene.fog = new THREE.FogExp2('#0e1013', 0.09);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(1.2, 1.05, 2.5);
camera.lookAt(0, 0.12, 0);

// The plate the droplets roll on.
const plate = new THREE.Mesh(
  new THREE.CircleGeometry(9, 48),
  new THREE.MeshStandardMaterial({ color: 0x14171c, metalness: 0.6, roughness: 0.5, envMapIntensity: 0.4 })
);
plate.rotation.x = -Math.PI / 2;
scene.add(plate);

const chrome = new THREE.MeshStandardMaterial({
  color: 0xe6eaf0,
  metalness: 1,
  roughness: 0.07,
  envMapIntensity: 1.15,
});

const effect = new MarchingCubes(RESOLUTION, chrome, false, false, 50000);
effect.position.y = FIELD_SCALE; // field floor sits on the plate
effect.scale.setScalar(FIELD_SCALE);
effect.isolation = 80;
effect.frustumCulled = false;
scene.add(effect);

// --- droplet simulation, all coordinates in field space (0..1) --------------------------------
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const droplets = [];
function spawnDroplet(x, z, r) {
  droplets.push({ x, z, r, phase: random() * Math.PI * 2 });
}
for (let i = 0; i < 6; i++) {
  spawnDroplet(0.2 + random() * 0.6, 0.2 + random() * 0.6, 0.15 + random() * 0.07);
}

let splitTimer = SPLIT_EVERY[0] + random() * (SPLIT_EVERY[1] - SPLIT_EVERY[0]);

function stepDroplets(dt, t) {
  // wander: every droplet drifts on its own sinusoids
  for (const d of droplets) {
    d.x += (Math.sin(t * 0.7 + d.phase * 5) * WANDER + Math.sin(t * 1.9 + d.phase * 11) * WANDER * 0.4) * dt;
    d.z += (Math.cos(t * 0.6 + d.phase * 7) * WANDER + Math.cos(t * 2.2 + d.phase * 13) * WANDER * 0.4) * dt;
  }
  // roll toward the nearest bigger neighbour
  for (const d of droplets) {
    let target = null;
    let best = Infinity;
    for (const o of droplets) {
      if (o === d || o.r <= d.r) continue;
      const dist = Math.hypot(o.x - d.x, o.z - d.z);
      if (dist < best) {
        best = dist;
        target = o;
      }
    }
    if (target && best > 0.001) {
      d.x += ((target.x - d.x) / best) * PULL * dt;
      d.z += ((target.z - d.z) / best) * PULL * dt;
    }
  }
  // keep off the field walls
  for (const d of droplets) {
    if (d.x < 0.2) d.x += (0.2 - d.x) * dt * 5;
    if (d.x > 0.8) d.x -= (d.x - 0.8) * dt * 5;
    if (d.z < 0.2) d.z += (0.2 - d.z) * dt * 5;
    if (d.z > 0.8) d.z -= (d.z - 0.8) * dt * 5;
  }
  // merge: the bigger droplet absorbs the smaller one
  for (let a = droplets.length - 1; a >= 0; a--) {
    const d = droplets[a];
    for (let b = droplets.length - 1; b >= 0; b--) {
      if (a === b) continue;
      const o = droplets[b];
      if (Math.hypot(o.x - d.x, o.z - d.z) < (d.r + o.r) * 0.7) {
        const big = d.r >= o.r ? d : o;
        const small = d.r >= o.r ? o : d;
        if (droplets.length > 3) {
          big.r = Math.cbrt(big.r ** 3 + small.r ** 3);
          droplets.splice(droplets.indexOf(small), 1);
        }
        break;
      }
    }
  }
  // split: heaviest droplet divides to keep the population alive
  splitTimer -= dt;
  let heaviest = droplets[0];
  for (const d of droplets) if (d.r > heaviest.r) heaviest = d;
  if (splitTimer <= 0 || heaviest.r > MAX_RADIUS) {
    if (droplets.length < 9) {
      const angle = random() * Math.PI * 2;
      const half = heaviest.r * 0.72;
      const nx = Math.min(0.82, Math.max(0.18, heaviest.x + Math.cos(angle) * half * 2.2));
      const nz = Math.min(0.82, Math.max(0.18, heaviest.z + Math.sin(angle) * half * 2.2));
      heaviest.r = half;
      spawnDroplet(nx, nz, half * (0.92 + random() * 0.1));
    }
    splitTimer = SPLIT_EVERY[0] + random() * (SPLIT_EVERY[1] - SPLIT_EVERY[0]);
  }
}

function updateField() {
  effect.reset();
  // no floor plane inside the field: droplets sit at BALL_Y and the volume floor itself
  // slices them into hemispheres resting on the plate
  for (const d of droplets) {
    effect.addBall(d.x, BALL_Y, d.z, STRENGTH_PER_R2 * d.r * d.r, SUBTRACT);
  }
  effect.update();
}

// A key light and a roaming specular so the chrome never sits still.
scene.add(new THREE.DirectionalLight(0xdfe8f4, 1.1).translateX(4).translateY(7).translateZ(3));
const roam = new THREE.PointLight(0xbfd8ff, 40, 14, 2);
scene.add(roam);
const warm = new THREE.PointLight(0xff9a56, 22, 12, 2);
warm.position.set(-2.2, 1.4, -1.6);
scene.add(warm);

const clock = new THREE.Clock();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.getElapsedTime();
  // integrate in fixed sub-steps so slow renderers still advance by wall-clock time
  let rest = dt;
  while (rest > 0) {
    const step = Math.min(rest, 0.033);
    stepDroplets(step, t - rest + step);
    rest -= step;
  }
  updateField();

  roam.position.set(Math.sin(t * 0.4) * 1.8, 2.1, Math.cos(t * 0.4) * 1.8);
  renderer.render(scene, camera);

  let mass = 0;
  for (const d of droplets) mass += d.r ** 3;
  readoutCount.textContent = String(droplets.length).padStart(2, '0');
  readoutMass.textContent = mass.toFixed(2);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateField();
renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
