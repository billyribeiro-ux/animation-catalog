/**
 * Key light rig.
 *
 * One spot is the whole show: a scrubbed timeline keys its position along an arc across the
 * studio while colour and intensity travel three stops — cool dawn, white noon, amber dusk.
 * The chrome knot has no colour of its own worth naming; whatever the scroll does to the
 * key is what the visitor sees.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the key lags behind the scroll
const KEY_STOPS = [
  { position: [-12, 2.6, 7.5], color: '#7d8cff', intensity: 1150, label: 'FIRST LIGHT · 6800 K' },
  { position: [0.5, 15, 3.5], color: '#fff3e0', intensity: 2000, label: 'HIGH KEY · 5200 K' },
  { position: [11.5, 2.4, 8], color: '#ff8748', intensity: 950, label: 'LAST LIGHT · 2400 K' },
];
const RIM_COLOR = '#9fb4ff'; // constant cool rim so the silhouette reads between keys
const RIM_INTENSITY = 120;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const progressLabel = document.querySelector('[data-progress]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08090c');
scene.fog = new THREE.FogExp2('#08090c', 0.05);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 3.1, 11.5);
camera.lookAt(0, 2.3, 0);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(30, 56),
  new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.42, metalness: 0.3 }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(1.7, 1.95, 1.0, 44),
  new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.6, metalness: 0.2 }),
);
pedestal.position.y = 0.5;
scene.add(pedestal);

const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.35, 0.44, 240, 36),
  new THREE.MeshStandardMaterial({ color: 0xd8dce4, metalness: 1, roughness: 0.14 }),
);
knot.position.y = 2.8;
scene.add(knot);

const key = new THREE.SpotLight(0xffffff, KEY_STOPS[0].intensity, 0, 0.55, 0.7, 2);
key.target.position.set(0, 2.3, 0);
scene.add(key);
scene.add(key.target);

const rim = new THREE.PointLight(new THREE.Color(RIM_COLOR), RIM_INTENSITY, 34, 2);
rim.position.set(2.5, 4.5, -8.5);
scene.add(rim);
scene.add(new THREE.HemisphereLight(0x39414f, 0x0a0a0c, 0.5));

const stops = KEY_STOPS.map((stop) => ({
  position: new THREE.Vector3(...stop.position),
  color: new THREE.Color(stop.color),
  intensity: stop.intensity,
  label: stop.label,
}));

// Linear blend between neighbouring stops; the dwell easing below does the lingering.
const applyKey = (progress) => {
  const scaled = progress * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(scaled));
  const local = scaled - index;
  const a = stops[index];
  const b = stops[index + 1];
  key.position.lerpVectors(a.position, b.position, local);
  key.color.copy(a.color).lerp(b.color, local);
  key.intensity = a.intensity + (b.intensity - a.intensity) * local;
  return local < 0.5 ? a.label : b.label;
};

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      progressLabel.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none' }, 0);

// Captions hold while the key sits on a stop and crossfade while it travels.
captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  timeline.fromTo(
    caption,
    { autoAlpha: 0, yPercent: 10 },
    { autoAlpha: 1, yPercent: 0, duration: first ? 0 : 0.06, ease: 'power2.out' },
    first ? 0 : stop - 0.1,
  );
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, stop + 0.1);
});

// Dwell easing: the key lingers on each stop instead of sweeping straight through.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

renderer.setAnimationLoop(() => {
  const label = applyKey(dwell(move.progress));
  readout.innerHTML = `${label}<br>KEY <b>${Math.round(key.intensity)} CD</b>`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
