/**
 * Wireframe to solid. One geometry per crystal, two materials: a glowing amber wireframe and
 * a flat-shaded standard surface. Scroll progress crossfades their opacities against each
 * other, so the cluster starts as pure structure and ends as fully lit stone — the classic
 * blueprint-to-product handoff.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the crossfade lags behind the scroll
const WIRE_COLOR = '#ffb35c';
const SOLID_COLOR = '#b96a36';
const DUST_COUNT = 600;
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const wireEl = document.querySelector('[data-wire]');
const solidEl = document.querySelector('[data-solid]');
const phases = [...document.querySelectorAll('[data-phase]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.1, 8.4);

const cluster = new THREE.Group();
scene.add(cluster);

const wireMaterial = new THREE.MeshBasicMaterial({
  color: WIRE_COLOR,
  wireframe: true,
  transparent: true,
  opacity: 1,
  depthWrite: false,
});
const solidMaterial = new THREE.MeshStandardMaterial({
  color: SOLID_COLOR,
  roughness: 0.16,
  metalness: 0.45,
  flatShading: true,
  envMapIntensity: 1.35,
  transparent: true,
  opacity: 0,
  emissive: 0x2a1305,
  emissiveIntensity: 0.35,
});

const CRYSTALS = [
  { radius: 1.8, pos: [0, 0.25, 0], scale: [1, 1.55, 1], tilt: [0.1, 0, -0.14] },
  { radius: 0.85, pos: [-2.15, -1.0, -0.5], scale: [1, 1.65, 1], tilt: [0.2, 0.4, 0.35] },
  { radius: 0.6, pos: [1.95, -1.15, 0.35], scale: [1.15, 1.5, 1.05], tilt: [-0.25, 0.2, -0.3] },
  { radius: 0.45, pos: [0.9, 1.95, -0.7], scale: [1, 1.4, 1], tilt: [0.3, 0.1, 0.5] },
];
CRYSTALS.forEach(({ radius, pos, scale, tilt }) => {
  const group = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(radius, 1);
  const solid = new THREE.Mesh(geometry, solidMaterial);
  const wire = new THREE.Mesh(geometry, wireMaterial);
  solid.renderOrder = 1;
  wire.renderOrder = 2;
  group.add(solid, wire);
  group.position.set(...pos);
  group.scale.set(...scale);
  group.rotation.set(...tilt);
  cluster.add(group);
});

// Ambient dust for depth so the frame never reads as a flat cutout.
const dustSpots = new Float32Array(DUST_COUNT * 3);
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < DUST_COUNT; i++) {
  dustSpots[i * 3] = (random() * 2 - 1) * 9;
  dustSpots[i * 3 + 1] = random() * 6 - 2.5;
  dustSpots[i * 3 + 2] = -1 - random() * 7;
}
const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustSpots, 3));
const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({
    color: 0xc98a4a,
    size: 0.02,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
scene.add(dust);

scene.add(new THREE.DirectionalLight(0xffd9ae, 1.3).translateX(5).translateY(7).translateZ(4));
const rim = new THREE.PointLight(0xff8a3c, 35, 30, 2);
rim.position.set(-6, 2, -5);
scene.add(rim);

const smooth = (t) => t * t * (3 - 2 * t);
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
      const s = Math.round(smooth(p) * 100);
      readoutEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
      wireEl.textContent = `${100 - s}%`;
      solidEl.textContent = `${s}%`;
      gsap.set(fillEl, { scaleX: p });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

phases.forEach((phase, index) => {
  const stop = index / (phases.length - 1);
  const first = index === 0;
  const last = index === phases.length - 1;
  if (!first) {
    timeline.fromTo(phase, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out' }, stop - 0.1);
  } else {
    gsap.set(phase, { autoAlpha: 1 });
  }
  if (!last) timeline.to(phase, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, stop + 0.14);
});

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const s = smooth(state.p);
  solidMaterial.opacity = s;
  wireMaterial.opacity = 1 - s;
  wireMaterial.visible = s < 0.995;
  solidMaterial.visible = s > 0.005;
  cluster.rotation.y = t * 0.1;
  cluster.position.y = Math.sin(t * 0.5) * 0.08;
  dust.rotation.y = -t * 0.02;
  camera.lookAt(0, 0.1, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
