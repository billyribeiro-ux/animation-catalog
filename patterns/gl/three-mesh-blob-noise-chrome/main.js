/**
 * Chrome blob displaced by Perlin noise.
 *
 * Every frame, each vertex of a sphere is pushed along its radial direction by a
 * four-octave Perlin noise sampled on the unit sphere. The sample position drifts
 * through noise space over time, so the blob morphs without ever repeating. Normals
 * are rebuilt each frame and the material is a mirror whose environment is a small
 * custom studio — three bright panels — that is also visible in the scene, so the
 * reflections always match the room the object sits in.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 20240; // permutation seed for the noise field
const BASE_RADIUS = 1.55;
const AMPLITUDE = 0.26; // peak displacement as a share of the radius
const NOISE_SCALE = 1.35; // frequency of the first octave on the unit sphere
const FLOW_SPEED = 0.34; // how fast the sample point walks through noise space
const OCTAVES = 4;
const LACUNARITY = 2.05; // frequency multiplier per octave
const GAIN = 0.5; // amplitude multiplier per octave
const ROTATION_SPEED = 0.16; // yaw of the blob, radians per second
const BREATH_SPEED = 0.5; // slow swell of the overall amplitude
const SEGMENTS_X = 128;
const SEGMENTS_Y = 88;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0d');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.5, 7.6);
camera.lookAt(0, 0.1, 0);

// Classic improved Perlin noise (Ken Perlin, 2002) with a seeded permutation table.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePerlin(seed) {
  const rand = mulberry32(seed);
  const source = new Uint8Array(256);
  for (let i = 0; i < 256; i++) source[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const swap = source[i];
    source[i] = source[j];
    source[j] = swap;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = source[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (t, a, b) => a + t * (b - a);
  const grad = (hash, x, y, z) => {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  };
  return function noise(x, y, z) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const X = xi & 255;
    const Y = yi & 255;
    const Z = zi & 255;
    x -= xi;
    y -= yi;
    z -= zi;
    const u = fade(x);
    const v = fade(y);
    const w = fade(z);
    const A = perm[X] + Y;
    const AA = perm[A] + Z;
    const AB = perm[A + 1] + Z;
    const B = perm[X + 1] + Y;
    const BA = perm[B] + Z;
    const BB = perm[B + 1] + Z;
    return mix(
      w,
      mix(v, mix(u, grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z)),
             mix(u, grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z))),
      mix(v, mix(u, grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1)),
             mix(u, grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1)))
    );
  };
}

const noise = makePerlin(SEED);

// The studio: three bright panels baked into the environment map, and dimmed copies
// placed in the scene so the viewer sees the sources painted in the reflections.
const WARM = new THREE.Color(1, 0.93, 0.84);
const COOL = new THREE.Color(0.74, 0.84, 1);

function panel(width, height, tint, strength) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  material.color.copy(tint).multiplyScalar(strength);
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
}

const envScene = new THREE.Scene();
envScene.background = new THREE.Color(0x060607);
const panelSpots = [
  { w: 7, h: 3.6, tint: WARM, bake: 5.5, live: 0.8, pos: [-6.5, 2.8, 4.5] },
  { w: 5, h: 5, tint: COOL, bake: 3.2, live: 0.5, pos: [7, 2, -3.5] },
  { w: 7.5, h: 1.4, tint: WARM, bake: 6.5, live: 0.72, pos: [0, 7.5, 0.5] },
  { w: 8, h: 4.5, tint: WARM, bake: 2.4, live: 0.2, pos: [0, 1.4, 8.8] },
];
for (const spot of panelSpots) {
  const baked = panel(spot.w, spot.h, spot.tint, spot.bake);
  baked.position.set(...spot.pos);
  baked.lookAt(0, 0, 0);
  envScene.add(baked);
  const live = panel(spot.w, spot.h, spot.tint, spot.live);
  live.position.set(...spot.pos);
  live.lookAt(0, 0, 0);
  scene.add(live);
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(envScene, 0.035).texture;
pmrem.dispose();

// The blob. Unit directions are stored once; the radius per vertex is recomputed
// every frame from the noise field.
const blobGeo = new THREE.SphereGeometry(BASE_RADIUS, SEGMENTS_X, SEGMENTS_Y);
const dirs = new Float32Array(blobGeo.attributes.position.count * 3);
{
  const pos = blobGeo.attributes.position;
  const dir = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    dirs[i * 3] = dir.x;
    dirs[i * 3 + 1] = dir.y;
    dirs[i * 3 + 2] = dir.z;
  }
}
const blob = new THREE.Mesh(
  blobGeo,
  new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06, envMapIntensity: 1.3 })
);
scene.add(blob);

function deformBlob(time) {
  const pos = blobGeo.attributes.position;
  const phase = time * FLOW_SPEED;
  const breath = 0.82 + 0.18 * Math.sin(time * BREATH_SPEED);
  for (let i = 0; i < pos.count; i++) {
    const dx = dirs[i * 3];
    const dy = dirs[i * 3 + 1];
    const dz = dirs[i * 3 + 2];
    let value = 0;
    let amp = 1;
    let freq = NOISE_SCALE;
    let total = 0;
    for (let octave = 0; octave < OCTAVES; octave++) {
      value += amp * noise(dx * freq + phase, dy * freq + phase * 0.8, dz * freq - phase * 0.6);
      total += amp;
      amp *= GAIN;
      freq *= LACUNARITY;
    }
    const radius = BASE_RADIUS * (1 + AMPLITUDE * breath * (value / total));
    pos.setXYZ(i, dx * radius, dy * radius, dz * radius);
  }
  pos.needsUpdate = true;
  blobGeo.computeVertexNormals();
  return breath;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm the shaders with one synchronous frame so the first capture is never blank.
deformBlob(0);
renderer.render(scene, camera);

let lastDeg = -1;
renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  const breath = deformBlob(time);
  blob.rotation.y = time * ROTATION_SPEED;
  blob.rotation.z = Math.sin(time * 0.4) * 0.08;
  const deg = Math.floor((time * FLOW_SPEED * 57.2958) % 360);
  if (deg !== lastDeg) {
    lastDeg = deg;
    readout.textContent = `${String(deg).padStart(3, '0')}° · ×${breath.toFixed(2)}`;
    fill.style.transform = `scaleX(${(deg / 360).toFixed(3)})`;
  }
  renderer.render(scene, camera);
});
