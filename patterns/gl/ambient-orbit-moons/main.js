/**
 * Ambient orbit-moons. Three moons circle a planet on tilted rails, each with its own
 * radius, inclination and period, drawn over faint orbit rings. Every moon angle is a pure
 * function of the clock, so the system loops seamlessly and a readout tracks each lap.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BACKDROP = '#05070d';
const STAR_COUNT = 800;
const PLANET_POSITION = [1.6, 1.35, 0];
const CAMERA = [0, 2.6, 9.4];
const LOOK_AT = [1.2, 1.2, 0];
// name, orbit radius, period in seconds, moon radius, rail inclination, phase, colour
const MOONS = [
  { name: 'castor', radius: 2.6, period: 7, size: 0.2, tilt: 0.18, phase: 0.8, colour: '#b9c2cf' },
  { name: 'pollux', radius: 3.7, period: 12, size: 0.3, tilt: -0.3, phase: 2.4, colour: '#8d97a8' },
  { name: 'elara', radius: 4.9, period: 21, size: 0.14, tilt: 0.42, phase: 4.4, colour: '#d4c9b8' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutEl = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKDROP);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

const sun = new THREE.DirectionalLight(0xfff0dd, 2.2);
sun.position.set(8, 4, 6);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x2b3a55, 0x05070d, 0.4));

// Starfield.
const starPositions = new Float32Array(STAR_COUNT * 3);
for (let index = 0; index < STAR_COUNT; index++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 30 + Math.random() * 60;
  starPositions[index * 3] = Math.cos(angle) * radius;
  starPositions[index * 3 + 1] = -8 + Math.random() * 44;
  starPositions[index * 3 + 2] = Math.sin(angle) * radius;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(
  starGeometry,
  new THREE.PointsMaterial({ color: 0xbcc8e0, size: 0.09, transparent: true, opacity: 0.8 })
);
scene.add(stars);

const planet = new THREE.Mesh(
  new THREE.SphereGeometry(1.5, 56, 40),
  new THREE.MeshStandardMaterial({ color: 0x3f5c8f, roughness: 0.85, metalness: 0.05, emissive: 0x0d1b33, emissiveIntensity: 0.5 })
);
planet.position.set(...PLANET_POSITION);
scene.add(planet);

// Thin atmosphere shell.
const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(1.56, 48, 32),
  new THREE.MeshBasicMaterial({
    color: 0x6f9fe8,
    transparent: true,
    opacity: 0.14,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
atmosphere.position.copy(planet.position);
scene.add(atmosphere);

const system = MOONS.map((moon) => {
  const orbit = new THREE.Object3D();
  orbit.position.copy(planet.position);
  orbit.rotation.x = moon.tilt;
  scene.add(orbit);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(moon.radius - 0.015, moon.radius + 0.015, 160),
    new THREE.MeshBasicMaterial({ color: 0x9fb6dd, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  orbit.add(ring);

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(moon.size, 32, 20),
    new THREE.MeshStandardMaterial({ color: moon.colour, roughness: 0.9, metalness: 0.02 })
  );
  orbit.add(body);
  return { ...moon, body };
});

let readoutText = '';
renderer.setAnimationLoop((time) => {
  const t = time * 0.001;
  planet.rotation.y = t * 0.1;
  const parts = system.map((moon) => {
    const angle = moon.phase + (t * Math.PI * 2) / moon.period;
    moon.body.position.set(Math.cos(angle) * moon.radius, 0, Math.sin(angle) * moon.radius);
    moon.body.rotation.y = angle;
    const degrees = String(Math.round(((angle * 180) / Math.PI) % 360)).padStart(3, '0');
    return `${moon.name} ${degrees}°`;
  });
  const text = parts.join(' · ');
  if (text !== readoutText) {
    readoutText = text;
    readoutEl.textContent = text;
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
