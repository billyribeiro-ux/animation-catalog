/**
 * Spherical Voronoi shatter. An icosphere's triangles are bucketed to their nearest seed on
 * the sphere, so every seed owns one Voronoi patch; the patches become rigid shards that fly
 * outward along their seed direction, tumble, and are pulled back to their exact position,
 * looping forever. A molten core shows only through the gaps.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const SHARDS = 64; // Voronoi cells (seed points on the sphere)
const DETAIL = 4; // icosphere subdivision; 20 * 4^DETAIL triangles in total
const RADIUS = 1.95;
const LOOP = 7.5; // seconds for one shatter-and-reassemble cycle
const BURST = 1.0; // multiplier on how far shards travel from the surface
const SPIN = 1.6; // maximum shard tumble, radians
const TREMBLE = 0.012; // vibration amplitude while the sphere holds together
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutCycle = document.querySelector('[data-cycle]');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece7dd');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(3.6, 3.0, 8.8);
camera.lookAt(-1.1, 1.7, 0);

// Evenly spread seed points: a fibonacci sphere, one seed per Voronoi cell.
const sites = [];
const golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < SHARDS; i++) {
  const y = 1 - (i / (SHARDS - 1)) * 2;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const th = golden * i;
  sites.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
}

// Bucket every icosphere triangle to its nearest seed: that bucket is one Voronoi cell.
const source = new THREE.IcosahedronGeometry(RADIUS, DETAIL);
const pos = source.getAttribute('position');
const triCount = Math.floor(pos.count / 3);
const buckets = sites.map(() => []);
const centroid = new THREE.Vector3();
const v = new THREE.Vector3();
for (let t = 0; t < triCount; t++) {
  centroid.set(0, 0, 0);
  for (let k = 0; k < 3; k++) {
    v.fromBufferAttribute(pos, t * 3 + k);
    centroid.add(v);
  }
  centroid.normalize();
  let nearest = 0;
  let bestDot = -Infinity;
  for (let s = 0; s < SHARDS; s++) {
    const d = centroid.dot(sites[s]);
    if (d > bestDot) {
      bestDot = d;
      nearest = s;
    }
  }
  buckets[nearest].push(t);
}

const shardMaterial = new THREE.MeshStandardMaterial({
  color: 0x2b2e35,
  roughness: 0.34,
  metalness: 0.2,
  flatShading: true,
  side: THREE.DoubleSide,
});

const group = new THREE.Group();
group.position.y = 1.85;
scene.add(group);

const shards = [];
let seed = 5;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

buckets.forEach((tris, s) => {
  if (tris.length === 0) return;
  const array = new Float32Array(tris.length * 9);
  const origin = sites[s].clone().multiplyScalar(RADIUS);
  let o = 0;
  for (const t of tris) {
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(pos, t * 3 + k);
      array[o++] = v.x - origin.x;
      array[o++] = v.y - origin.y;
      array[o++] = v.z - origin.z;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(array, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, shardMaterial);
  mesh.position.copy(origin);
  const axis = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
  shards.push({
    mesh,
    dir: sites[s].clone(),
    origin,
    travel: RADIUS * (0.45 + random() * 0.95) * BURST,
    axis,
    tumble: (random() * 2 - 1) * SPIN,
    phase: random() * Math.PI * 2,
  });
  group.add(mesh);
});
source.dispose();

// The core that only shows where the shell has gone.
const core = new THREE.Mesh(
  new THREE.SphereGeometry(RADIUS * 0.62, 40, 28),
  new THREE.MeshStandardMaterial({ color: 0x2a1408, emissive: 0xff6a26, emissiveIntensity: 2.4, roughness: 0.6 })
);
group.add(core);
const coreLight = new THREE.PointLight(0xff7a30, 0, 16, 2);
scene.add(coreLight);

// Soft contact shadow under the sphere.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const sctx = shadowCanvas.getContext('2d');
const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, 'rgba(30, 24, 16, 0.4)');
grad.addColorStop(1, 'rgba(30, 24, 16, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(5.4, 5.4),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);

scene.add(new THREE.HemisphereLight(0xfff8ec, 0xcab9a2, 0.95));
scene.add(new THREE.DirectionalLight(0xfff1e0, 1.15).translateX(4).translateY(6).translateZ(3));
scene.add(new THREE.DirectionalLight(0xdfe6ee, 0.35).translateX(-5).translateY(3).translateZ(-2));

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Piecewise loop: hold intact, fly apart, hang open, reassemble, hold. The intact holds are
// long so a page load and the gate's first frame land on the whole sphere.
function burstCurve(p) {
  const up = smoothstep(0.3, 0.45, p);
  const down = 1 - smoothstep(0.55, 0.72, p);
  return Math.min(up, down, 1);
}

function updateShards(timeSec, p) {
  const burst = burstCurve(p);
  const still = 1 - Math.min(1, burst * 8);
  for (const s of shards) {
    s.mesh.position.set(
      s.origin.x + s.dir.x * s.travel * burst + Math.sin(timeSec * 43 + s.phase) * TREMBLE * still,
      s.origin.y + s.dir.y * s.travel * burst + Math.sin(timeSec * 39 + s.phase * 2) * TREMBLE * still,
      s.origin.z + s.dir.z * s.travel * burst + Math.sin(timeSec * 51 + s.phase * 3) * TREMBLE * still
    );
    s.mesh.setRotationFromAxisAngle(s.axis, s.tumble * burst);
  }
  core.material.emissiveIntensity = 0.5 + burst * 2.6;
  coreLight.intensity = burst * 26;
  shadow.material.opacity = 1 - burst * 0.45;
  return burst;
}

const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();
  const p = (t % LOOP) / LOOP;
  group.rotation.y = t * 0.16;
  const burst = updateShards(t, p);
  renderer.render(scene, camera);
  readoutCycle.textContent = String(Math.round(burst * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${burst})`;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

group.rotation.y = 0.6;
updateShards(0, 0.001); // hold the intact pose for the first synchronous frame
renderer.render(scene, camera);
requestAnimationFrame(frame);
