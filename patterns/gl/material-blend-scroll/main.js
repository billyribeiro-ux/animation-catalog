/**
 * Material blend on scroll. One MeshPhysicalMaterial is keyframed through matte, polished
 * metal and clear glass: roughness, metalness, transmission, thickness, base colour and
 * envMapIntensity each lerp between three stops as the page scrolls, so the sculpture never
 * swaps materials — the same surface simply changes what it does with light.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the surface lags behind the scroll
const ROUGHNESS = [0.9, 0.07, 0.06]; // matte → polished → glass
const METALNESS = [0.0, 1.0, 0.0];
const TRANSMISSION = [0.0, 0.0, 1.0];
const THICKNESS = [0.0, 0.0, 1.2]; // refraction depth once glass
const ENV_INTENSITY = [0.5, 1.3, 0.7];
const ATTENUATION_COLOR = '#e8c9a0'; // warm tint light picks up travelling through the glass
const ATTENUATION_DISTANCE = 2.5;
const COLORS = ['#37332c', '#f3f1ea', '#eef6f6'];
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const roughEl = document.querySelector('[data-rough]');
const metalEl = document.querySelector('[data-metal]');
const glassEl = document.querySelector('[data-glass]');
const phases = [...document.querySelectorAll('[data-phase]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
// The glass stop runs one half-resolution transmission pass; keep it light for software GL.
if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = 0.5;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// A real background (not CSS behind a transparent canvas) gives the transmission pass
// something to refract, so the glass stop reads as tinted glass instead of a white blob.
scene.background = new THREE.Color('#e7e2d5');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.15, 8.4);

// Transmission starts a hair above zero so the glass code path compiles up front and the
// later blend into it never hitches.
const surface = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(COLORS[0]),
  roughness: ROUGHNESS[0],
  metalness: METALNESS[0],
  transmission: 0.001,
  thickness: THICKNESS[2],
  ior: 1.45,
  envMapIntensity: ENV_INTENSITY[0],
  clearcoat: 0,
  attenuationColor: new THREE.Color(ATTENUATION_COLOR),
  attenuationDistance: ATTENUATION_DISTANCE,
});

const hero = new THREE.Mesh(new THREE.TorusKnotGeometry(1.6, 0.5, 220, 36), surface);
scene.add(hero);
const satelliteSpots = [
  [-3.1, 0.9, -1.6, 0.42],
  [2.9, -0.8, -1.2, 0.5],
  [1.7, 2.0, -2.5, 0.3],
  [-1.9, -1.7, -1.0, 0.26],
  [0.5, -2.3, -1.9, 0.34],
  [-1.0, 2.5, -3.1, 0.22],
];
satelliteSpots.forEach(([x, y, z, r]) => {
  const satellite = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), surface);
  satellite.position.set(x, y, z);
  scene.add(satellite);
});

scene.add(new THREE.DirectionalLight(0xfff4e6, 1.1).translateX(5).translateY(7).translateZ(6));
const warmth = new THREE.PointLight(0xffd9c2, 18, 30, 2);
warmth.position.set(-6, -2, 4);
scene.add(warmth);

// --- Key interpolation ------------------------------------------------------------------------
const COLOR_KEYS = COLORS.map((hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
});
const smooth = (t) => t * t * (3 - 2 * t);
function mix(keys, p) {
  const scaled = Math.min(0.999, Math.max(0, p)) * (keys.length - 1);
  const i = Math.floor(scaled);
  const t = smooth(scaled - i);
  return keys[i] + (keys[i + 1] - keys[i]) * t;
}
function mixColor(p, target) {
  const scaled = Math.min(0.999, Math.max(0, p)) * (COLOR_KEYS.length - 1);
  const i = Math.floor(scaled);
  const t = smooth(scaled - i);
  const a = COLOR_KEYS[i];
  const b = COLOR_KEYS[i + 1];
  return target.setRGB(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

const state = { p: 0 };
const tint = new THREE.Color();
function applySurface(p) {
  surface.roughness = mix(ROUGHNESS, p);
  surface.metalness = mix(METALNESS, p);
  surface.transmission = Math.max(0.001, mix(TRANSMISSION, p));
  surface.thickness = mix(THICKNESS, p);
  surface.envMapIntensity = mix(ENV_INTENSITY, p);
  surface.color.copy(mixColor(p, tint));
}

// --- Scroll choreography ----------------------------------------------------------------------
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
      gsap.set(fillEl, { scaleX: p });
      roughEl.textContent = surface.roughness.toFixed(2);
      metalEl.textContent = surface.metalness.toFixed(2);
      glassEl.textContent = surface.transmission.toFixed(2);
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

// Phase notes hold on a stop and crossfade while the surface travels between stops.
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
  applySurface(state.p);
  hero.rotation.y = t * 0.16;
  hero.rotation.x = Math.sin(t * 0.21) * 0.16;
  camera.position.x = Math.sin(t * 0.1) * 0.4;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
