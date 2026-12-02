/**
 * Soft PCF shadows with a large radius. One warm key light swings across a pastel studio set
 * on scroll; its shadow map is blurred with a wide PCF radius, so every contact shadow lands
 * as a broad, gentle penumbra on the floor and the cyclorama wall instead of a hard edge.
 * A strong hemisphere fill keeps the shadow side readable, which is what makes the falloff
 * visible.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the key lags behind the scroll
const SWEEP_START = -55; // key azimuth in degrees at the top of the page
const SWEEP_END = 45; // key azimuth in degrees at the bottom
const ELEVATION = 26; // key altitude in degrees; lower stretches the penumbra
const KEY_DISTANCE = 30; // how far the key sits from its target
const SHADOW_RADIUS = 26; // PCF blur radius, in shadow-map texels
// ---------------------------------------------------------------------------------------------

const DEG = Math.PI / 180;
const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const sweepLabel = document.querySelector('[data-sweep]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
// Plain PCF, not PCFSoft: it is the mode that actually honours shadow.radius.
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2e9dd');
scene.fog = new THREE.FogExp2('#f2e9dd', 0.03);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 2.7, 9.8);
camera.lookAt(0, 1, -0.5);

// Cyclorama: a floor plus an open cylinder behind the set, so the shadows have somewhere to
// climb. Both fade into the fog, and the fog colour equals the background, so the far edge of
// the studio has no seam.
const floorMat = new THREE.MeshStandardMaterial({ color: 0xefe5d8, roughness: 0.95 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), floorMat);
floor.receiveShadow = true;
scene.add(floor);
const wallMat = new THREE.MeshStandardMaterial({ color: 0xefe5d8, roughness: 0.95, side: THREE.BackSide });
const wall = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 15, 48, 1, true, Math.PI / 2, Math.PI), wallMat);
wall.position.set(0, 7.5, 0);
wall.receiveShadow = true;
scene.add(wall);

// The still life.
const props = [
  { geo: new THREE.SphereGeometry(0.85, 40, 28), pos: [-2.2, 0.85, 0.4], color: 0xd9a38a },
  { geo: new THREE.CapsuleGeometry(0.45, 0.9, 8, 24), pos: [2.3, 0.9, -0.4], color: 0xb9c4c9 },
  { geo: new THREE.TorusGeometry(0.7, 0.28, 18, 40), pos: [0.4, 0.98, 1.6], rot: [0, 0.5, 0], color: 0xe6d3b5 },
  { geo: new THREE.CylinderGeometry(0.5, 0.5, 1.6, 28), pos: [-0.7, 0.8, -1.6], color: 0xc7bdb0 },
  { geo: new THREE.SphereGeometry(0.4, 28, 20), pos: [1.1, 0.4, 1.1], color: 0x9fb0a4 },
];
for (const prop of props) {
  const mesh = new THREE.Mesh(prop.geo, new THREE.MeshStandardMaterial({ color: prop.color, roughness: 0.55 }));
  mesh.position.set(...prop.pos);
  if (prop.rot) mesh.rotation.set(...prop.rot);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// The key. The blur radius is measured in shadow-map texels, so the map stays dense (a tight
// ortho frame) and the radius wide — that combination gives a clean, banded penumbra.
const key = new THREE.DirectionalLight(0xfff0dd, 3.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -12;
key.shadow.camera.right = 12;
key.shadow.camera.top = 12;
key.shadow.camera.bottom = -12;
key.shadow.camera.near = 4;
key.shadow.camera.far = 70;
key.shadow.camera.updateProjectionMatrix();
key.shadow.radius = SHADOW_RADIUS;
key.shadow.bias = -0.0003;
key.shadow.normalBias = 0.02;
key.target.position.set(0, 0.6, 0);
scene.add(key, key.target);

scene.add(new THREE.HemisphereLight(0xfdeedd, 0xcdbaa6, 0.9));
const bounce = new THREE.DirectionalLight(0xdfe9f2, 0.35);
bounce.position.set(-4, 6, -6);
scene.add(bounce);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const degrees = Math.round(SWEEP_START + (SWEEP_END - SWEEP_START) * self.progress);
      readout.textContent = `${degrees}°`;
      sweepLabel.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const keyDirection = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = move.progress;
  const azimuth = (SWEEP_START + (SWEEP_END - SWEEP_START) * p) * DEG;
  const altitude = ELEVATION * DEG;
  keyDirection.set(
    Math.sin(azimuth) * Math.cos(altitude),
    Math.sin(altitude),
    Math.cos(azimuth) * Math.cos(altitude)
  );
  key.position.copy(keyDirection).multiplyScalar(KEY_DISTANCE).add(key.target.position);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
