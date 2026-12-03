/**
 * Scroll-scrubbed z-axis camera dolly through a 3D architectural corridor.
 *
 * The camera stays centered on the axis and dollies strictly forward in z as scroll progresses,
 * passing through evenly spaced monolithic light portals toward a brass centerpiece. Rendering
 * runs on demand (initial load, scroll scrub ticks, and resize) so the scene stays lightweight
 * and settles deterministically at every scroll stop.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the camera lags behind scroll
const Z_START = 34; // starting camera z position
const Z_END = -18; // ending camera z position
const FOV = 46; // perspective field of view in degrees
const PORTAL_COUNT = 12; // number of architectural arches along the corridor
const PORTAL_SPACING = 5.4; // world units between consecutive portals
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const zReadout = document.querySelector('[data-z-readout]');
const gateReadout = document.querySelector('[data-gate]');
const fill = document.querySelector('[data-fill]');
const marker = document.querySelector('[data-marker]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08090c');
scene.fog = new THREE.FogExp2('#08090c', 0.032);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 130);
camera.position.set(0, 1.65, Z_START);
camera.lookAt(0, 1.65, -40);

// Materials: dark volcanic stone, satin brass, warm linear light emitters.
const basalt = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.72, metalness: 0.18 });
const floorMat = new THREE.MeshStandardMaterial({ color: 0x0e1015, roughness: 0.42, metalness: 0.35 });
const brass = new THREE.MeshStandardMaterial({ color: 0xe6b576, roughness: 0.2, metalness: 0.94 });
const warmLight = new THREE.MeshStandardMaterial({
  color: 0xffd5a4,
  emissive: 0xff9a44,
  emissiveIntensity: 2.2,
  roughness: 0.3,
});
const coolTick = new THREE.MeshStandardMaterial({
  color: 0x9bc4ff,
  emissive: 0x4b89f0,
  emissiveIntensity: 1.5,
  roughness: 0.3,
});

// Recessed corridor floor and subtle guide strips running down -z.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 120), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -1.8, 0);
scene.add(floor);

const railGeo = new THREE.BoxGeometry(0.08, 0.04, 96);
[-2.6, 2.6].forEach((x) => {
  const rail = new THREE.Mesh(railGeo, brass);
  rail.position.set(x, -1.76, -4);
  scene.add(rail);
});

// Architectural portals spaced evenly along z using InstancedMesh for low draw overhead.
const pillarGeo = new THREE.BoxGeometry(1.15, 9.2, 1.05);
const lintelGeo = new THREE.BoxGeometry(11.4, 1.25, 1.25);
const stripGeo = new THREE.BoxGeometry(8.2, 0.08, 0.16);
const plinthGeo = new THREE.BoxGeometry(0.45, 0.06, 1.4);

const pillars = new THREE.InstancedMesh(pillarGeo, basalt, PORTAL_COUNT * 2);
const lintels = new THREE.InstancedMesh(lintelGeo, basalt, PORTAL_COUNT);
const strips = new THREE.InstancedMesh(stripGeo, warmLight, PORTAL_COUNT);
const ticks = new THREE.InstancedMesh(plinthGeo, coolTick, PORTAL_COUNT * 2);

const dummy = new THREE.Object3D();
const firstPortalZ = 27;

for (let i = 0; i < PORTAL_COUNT; i++) {
  const z = firstPortalZ - i * PORTAL_SPACING;
  const span = 4.9 + (i % 2) * 0.45;

  dummy.scale.set(1, 1, 1);
  dummy.rotation.set(0, 0, 0);

  dummy.position.set(-span, 2.8, z);
  dummy.updateMatrix();
  pillars.setMatrixAt(i * 2, dummy.matrix);

  dummy.position.set(span, 2.8, z);
  dummy.updateMatrix();
  pillars.setMatrixAt(i * 2 + 1, dummy.matrix);

  dummy.position.set(0, 7.2, z);
  dummy.updateMatrix();
  lintels.setMatrixAt(i, dummy.matrix);

  dummy.position.set(0, 6.52, z + 0.35);
  dummy.updateMatrix();
  strips.setMatrixAt(i, dummy.matrix);

  dummy.position.set(-2.6, -1.72, z);
  dummy.updateMatrix();
  ticks.setMatrixAt(i * 2, dummy.matrix);

  dummy.position.set(2.6, -1.72, z);
  dummy.updateMatrix();
  ticks.setMatrixAt(i * 2 + 1, dummy.matrix);
}

scene.add(pillars, lintels, strips, ticks);

// Distant sanctuary sculpture at the far end of the corridor.
const sanctuary = new THREE.Group();
sanctuary.position.set(0, 1.9, -27.5);
scene.add(sanctuary);

const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.15, 0), brass);
sanctuary.add(core);

const outerRing = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.09, 20, 96), brass);
outerRing.rotation.x = Math.PI * 0.16;
sanctuary.add(outerRing);

const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.055, 16, 80), warmLight);
innerRing.rotation.y = Math.PI * 0.35;
sanctuary.add(innerRing);

const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.9, 1.3, 6), basalt);
plinth.position.set(0, -3.1, 0);
sanctuary.add(plinth);

// Subtle volumetric dust motes distributed along the corridor depth.
const moteCount = 420;
const motePositions = new Float32Array(moteCount * 3);
let seed = 19;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < moteCount; i++) {
  motePositions[i * 3] = (nextRand() - 0.5) * 16;
  motePositions[i * 3 + 1] = nextRand() * 8 - 1.2;
  motePositions[i * 3 + 2] = Z_START - nextRand() * (Z_START - Z_END + 18);
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
const motes = new THREE.Points(
  moteGeo,
  new THREE.PointsMaterial({ color: 0xf4cfa2, size: 0.08, transparent: true, opacity: 0.65 })
);
scene.add(motes);

// Lighting tuned for depth contrast along the corridor.
const keyLight = new THREE.DirectionalLight(0xffe7c8, 1.4);
keyLight.position.set(4, 12, 18);
scene.add(keyLight);

const sanctuaryGlow = new THREE.PointLight(0xff9b42, 95, 42, 1.6);
sanctuaryGlow.position.set(0, 2.5, -24);
scene.add(sanctuaryGlow);

const midLight = new THREE.PointLight(0x6fa6ff, 42, 34, 1.8);
midLight.position.set(0, 5.2, 6);
scene.add(midLight);

const dolly = { z: Z_START, progress: 0 };

function renderScene() {
  camera.position.z = dolly.z;
  camera.lookAt(0, 1.65, dolly.z - 26);

  core.rotation.y = 0.4 + dolly.progress * Math.PI * 1.4;
  core.rotation.x = Math.sin(dolly.progress * Math.PI) * 0.25;
  outerRing.rotation.z = dolly.progress * Math.PI * 0.85;
  innerRing.rotation.x = 0.5 + dolly.progress * Math.PI * 1.1;

  const sign = dolly.z >= 0 ? '+' : '-';
  zReadout.textContent = `${sign}${Math.abs(dolly.z).toFixed(1).padStart(4, '0')} m`;
  const portalIndex = Math.min(PORTAL_COUNT, Math.max(1, Math.round(dolly.progress * (PORTAL_COUNT - 1)) + 1));
  gateReadout.textContent = `PORTAL ${String(portalIndex).padStart(2, '0')} / ${PORTAL_COUNT}`;
  gsap.set(fill, { scaleX: dolly.progress });
  gsap.set(marker, { left: `${dolly.progress * 100}%` });

  renderer.render(scene, camera);
}

// Establish initial caption states before creating the scrubbed timeline.
captions.forEach((caption, index) => {
  gsap.set(caption, { autoAlpha: index === 0 ? 1 : 0, yPercent: index === 0 ? 0 : 12 });
});

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  onUpdate: renderScene,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(dolly, { z: Z_END, progress: 1, duration: 1 }, 0);

// Caption windows centered around 0%, 50%, and 100%.
timeline
  .to(captions[0], { autoAlpha: 0, yPercent: -12, duration: 0.14, ease: 'power2.in' }, 0.18)
  .fromTo(captions[1], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.14, ease: 'power2.out' }, 0.34)
  .to(captions[1], { autoAlpha: 0, yPercent: -12, duration: 0.14, ease: 'power2.in' }, 0.62)
  .fromTo(captions[2], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.14, ease: 'power2.out' }, 0.8);

renderScene();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderScene();
});
