/**
 * Points assemble into a mesh surface. A MeshSurfaceSampler scatters 16,000 particles across
 * a teapot held offstage — it is sampled for positions and normals, never rendered. Each
 * particle keeps a scattered start in a slow-swirling cloud, a target on the surface and a
 * delay keyed to its target's x, so the scroll assembles the vessel left to right. Lighting
 * is baked into per-point colours from the sampled normal.
 */
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { TeapotGeometry } from 'three/addons/geometries/TeapotGeometry.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the assembly lags behind the scroll
const COUNT = 16000; // particles
const SCATTER_MIN = 4.2; // cloud inner radius
const SCATTER_MAX = 8.5; // cloud outer radius
const DELAY_SHAPE = 0.62; // share of the delay keyed to the target's x (left-to-right sweep)
const DELAY_RAND = 0.3; // share of the delay that is per-point noise
const SPREAD = 0.6; // how far into the scroll the last point starts moving
const TRAVEL = 0.4; // scroll distance each point spends travelling
const JITTER = 0.016; // settle wobble once a point has arrived
const POINT_SIZE = 0.055;
const COLOR_DEEP = '#5e2408';
const COLOR_HIGH = '#ffc9a2';
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const countEl = document.querySelector('[data-count]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.2, 9.6);

// The donor surface: sampled for positions and normals, never added to the scene.
const source = new THREE.Mesh(new TeapotGeometry(1.7, 9), new THREE.MeshBasicMaterial());
source.geometry.center();
source.geometry.computeBoundingBox();
const sampler = new MeshSurfaceSampler(source).build();
const bounds = source.geometry.boundingBox;
const minX = bounds.min.x;
const spanX = Math.max(0.001, bounds.max.x - bounds.min.x);

const positions = new Float32Array(COUNT * 3);
const colors = new Float32Array(COUNT * 3);
const starts = new Float32Array(COUNT * 3);
const targets = new Float32Array(COUNT * 3);
const delays = new Float32Array(COUNT);
const phases = new Float32Array(COUNT);

const samplePosition = new THREE.Vector3();
const sampleNormal = new THREE.Vector3();
const lightDir = new THREE.Vector3(0.45, 0.85, 0.5).normalize();
const deep = new THREE.Color(COLOR_DEEP);
const high = new THREE.Color(COLOR_HIGH);
const shaded = new THREE.Color();
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

for (let i = 0; i < COUNT; i++) {
  sampler.sample(samplePosition, sampleNormal);
  targets[i * 3] = samplePosition.x;
  targets[i * 3 + 1] = samplePosition.y;
  targets[i * 3 + 2] = samplePosition.z;

  const radius = SCATTER_MIN + random() * (SCATTER_MAX - SCATTER_MIN);
  const theta = random() * Math.PI * 2;
  const phi = Math.acos(random() * 2 - 1);
  starts[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
  starts[i * 3 + 1] = radius * Math.cos(phi) * 0.75;
  starts[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

  delays[i] = Math.min(1, ((samplePosition.x - minX) / spanX) * DELAY_SHAPE + random() * DELAY_RAND);
  phases[i] = random() * Math.PI * 2;

  const shade = 0.28 + 0.72 * Math.max(0, sampleNormal.dot(lightDir));
  shaded.copy(deep).lerp(high, shade);
  colors[i * 3] = shaded.r;
  colors[i * 3 + 1] = shaded.g;
  colors[i * 3 + 2] = shaded.b;
  positions[i * 3] = starts[i * 3];
  positions[i * 3 + 1] = starts[i * 3 + 1];
  positions[i * 3 + 2] = starts[i * 3 + 2];
}

const geometry = new THREE.BufferGeometry();
const positionAttribute = new THREE.BufferAttribute(positions, 3);
positionAttribute.setUsage(THREE.DynamicDrawUsage);
geometry.setAttribute('position', positionAttribute);
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

const form = new THREE.Group();
const points = new THREE.Points(
  geometry,
  new THREE.PointsMaterial({
    size: POINT_SIZE,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })
);
form.add(points);
scene.add(form);

const state = { p: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      readoutEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
      const settled = Math.round(p * COUNT);
      countEl.textContent = settled.toLocaleString('en-US');
      gsap.set(fillEl, { scaleX: p });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const p = state.p;
  const swirlAngle = t * 0.05;
  const cosA = Math.cos(swirlAngle);
  const sinA = Math.sin(swirlAngle);
  for (let i = 0; i < COUNT; i++) {
    const local = Math.min(1, Math.max(0, (p - delays[i] * SPREAD) / TRAVEL));
    const ease = 1 - (1 - local) ** 3;
    const sx = starts[i * 3];
    const sy = starts[i * 3 + 1];
    const sz = starts[i * 3 + 2];
    const rx = sx * cosA - sz * sinA;
    const rz = sx * sinA + sz * cosA;
    const wobble = ease * ease * JITTER;
    const w = t * 2 + phases[i];
    positions[i * 3] = rx + (targets[i * 3] - rx) * ease + Math.sin(w) * wobble;
    positions[i * 3 + 1] = sy + (targets[i * 3 + 1] - sy) * ease + Math.sin(w * 1.31 + 1.7) * wobble;
    positions[i * 3 + 2] = rz + (targets[i * 3 + 2] - rz) * ease + Math.cos(w * 0.83) * wobble;
  }
  positionAttribute.needsUpdate = true;
  form.rotation.y = -0.45 + Math.sin(t * 0.12) * 0.06;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
