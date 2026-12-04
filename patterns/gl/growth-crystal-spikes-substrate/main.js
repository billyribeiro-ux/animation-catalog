/**
 * Scroll-grown crystal spikes.
 *
 * Every spike is a hexagonal prism plus a pyramidal tip, flat-shaded so the facets read.
 * One scrubbed timeline drives a single progress value; each spike maps that progress
 * through its own staggered window, so length and thickness arrive year by year. An aqua
 * point light and additive glow sprites at the tips intensify as the crystals extend.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPIKE_COUNT = 22; // crystals seeded on the slab
const GROW_WINDOW = 0.38; // progress span one spike takes to reach full length
const GROW_SPREAD = 0.5; // how far the staggered onsets spread across the scroll
const GLOW_MAX = 34; // peak intensity of the aqua refraction light
const SCRUB = 0.6; // seconds the growth lags behind the scroll
const SEED = 11; // deterministic layout seed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const spikeEl = document.querySelector('[data-spike]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0e11');
scene.fog = new THREE.FogExp2('#0b0e11', 0.05);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

// Deterministic layout
let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The stone slab
const slab = new THREE.Mesh(
  new THREE.BoxGeometry(4.6, 0.5, 3.4),
  new THREE.MeshStandardMaterial({ color: 0x33373c, roughness: 0.86, metalness: 0.08 }),
);
slab.position.y = -0.25;
scene.add(slab);

// Shared crystal material: flat facets, faint emissive core, strong environment sheen
const crystalMat = new THREE.MeshStandardMaterial({
  color: 0x9fb6c9,
  metalness: 0.22,
  roughness: 0.14,
  envMapIntensity: 1.5,
  emissive: 0x0f3038,
  emissiveIntensity: 0.6,
  flatShading: true,
});

const spikes = [];
for (let i = 0; i < SPIKE_COUNT; i++) {
  const hero = i === 0;
  const angle = hero ? 0.4 : rnd() * Math.PI * 2;
  const dist = hero ? 0.24 : 0.3 + rnd() * 1.35;
  const x = Math.cos(angle) * dist;
  const z = Math.sin(angle) * dist * 0.62;
  const h = hero ? 2.7 : 0.5 + rnd() * 1.35;
  const r = hero ? 0.34 : 0.1 + rnd() * 0.17;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.set((rnd() - 0.5) * 0.16, rnd() * Math.PI, (rnd() - 0.5) * 0.16);

  const prism = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h * 0.7, 6, 1, false), crystalMat);
  prism.position.y = h * 0.35;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.94, h * 0.3, 6), crystalMat);
  tip.position.y = h * 0.85;
  group.add(prism, tip);
  scene.add(group);

  spikes.push({
    group,
    h,
    tipY: h * 0.97,
    onset: hero ? 0 : (i / (SPIKE_COUNT - 1)) * GROW_SPREAD + rnd() * 0.05,
  });
}

// Additive glow sprites at the tips, driven by growth
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 64;
glowCanvas.height = 64;
const gctx = glowCanvas.getContext('2d');
const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
grad.addColorStop(0, 'rgba(210, 255, 250, 1)');
grad.addColorStop(0.35, 'rgba(90, 224, 222, 0.55)');
grad.addColorStop(1, 'rgba(90, 224, 222, 0)');
gctx.fillStyle = grad;
gctx.fillRect(0, 0, 64, 64);

const tipPositions = new Float32Array(SPIKE_COUNT * 3);
const tipGeometry = new THREE.BufferGeometry();
tipGeometry.setAttribute('position', new THREE.BufferAttribute(tipPositions, 3).setUsage(THREE.DynamicDrawUsage));
const tipGlow = new THREE.Points(
  tipGeometry,
  new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    size: 0.55,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
scene.add(tipGlow);

// Lights: warm key from above, aqua refraction light rising from the seam
scene.add(new THREE.DirectionalLight(0xfff0dd, 2.0).translateX(5).translateY(9).translateZ(4));
const aqua = new THREE.PointLight(0x37d8e8, 0, 10, 2);
aqua.position.set(0, 1.1, 0);
scene.add(aqua);

// Scroll state: one progress, one camera move, all scrubbed on one timeline
const state = { p: 0, camY: 1.55, camX: 3.4 };
const smoothstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readoutEl.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.to(state, { camY: 2.45, camX: 2.85, ease: 'none', duration: 1 }, 0);

// Captions hold at each stop and crossfade while the growth travels between them.
const captionAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = captionAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.08;
  const hidden = last ? 1 : stop + 0.14;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -8, duration: 0.06, ease: 'power2.in' }, hidden);
});

function updateScene() {
  let longest = 0;
  for (let i = 0; i < spikes.length; i++) {
    const spike = spikes[i];
    const g = smoothstep(spike.onset, spike.onset + GROW_WINDOW, state.p);
    const visible = 0.03 + 0.97 * g;
    spike.group.scale.set(0.55 + 0.45 * g, visible, 0.55 + 0.45 * g);
    tipPositions[i * 3] = spike.group.position.x;
    tipPositions[i * 3 + 1] = spike.tipY * visible + 0.06;
    tipPositions[i * 3 + 2] = spike.group.position.z;
    longest = Math.max(longest, spike.h * visible);
  }
  tipGeometry.attributes.position.needsUpdate = true;
  tipGlow.material.opacity = 0.25 + 0.65 * state.p;
  aqua.intensity = GLOW_MAX * state.p;
  spikeEl.textContent = (longest * 12.1).toFixed(1).padStart(4, '0');

  camera.position.set(state.camX, state.camY, 4.6);
  camera.lookAt(0, 0.8, 0);
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(updateScene);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
