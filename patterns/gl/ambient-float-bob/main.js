/**
 * Ambient float-and-bob. Seven moored forms ride a shared swell: each rises and falls on a
 * sine of its own phase, tilts with the water and turns a touch, under a starfield and a
 * paper moon. Every position is a pure function of the clock, so the loop is seamless.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BACKDROP = '#090d18';
const FOG_DENSITY = 0.04;
const BOB_AMP = 0.26; // world units a buoy rises and falls
const BOB_PERIOD = 3.8; // seconds for one full swell
const SWAY = 0.14; // radians each buoy tilts with the swell
const TURN = 0.06; // radians per second of slow buoy turn
const BASE_Y = 0.6;
const STARS = 700;
const MOON_POSITION = [-7.5, 5.2, -16];
// [x, z, radius, squash, colour, phase, roughness]
const BUOYS = [
  [-3.4, 0.6, 0.62, 0.78, '#31435f', 0.0, 0.42],
  [-1.7, -1.4, 0.5, 0.7, '#5c6f83', 1.05, 0.6],
  [0.4, 0.9, 0.78, 0.72, '#1f2c40', 2.1, 0.35],
  [2.2, -0.9, 0.55, 0.8, '#7d8fa1', 3.0, 0.55],
  [3.9, 0.7, 0.66, 0.74, '#3d5a52', 4.2, 0.5],
  [-5.0, -1.8, 0.44, 0.72, '#8a9aa8', 5.15, 0.65],
  [5.6, -2.1, 0.4, 0.68, '#243447', 5.9, 0.6],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKDROP);
scene.fog = new THREE.FogExp2(BACKDROP, FOG_DENSITY);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 1.6, 8.5);
camera.lookAt(0, 0.5, 0);

scene.add(new THREE.HemisphereLight(0x2a3a58, 0x05070d, 0.7));
const moonlight = new THREE.DirectionalLight(0xbcd2f5, 1.1);
moonlight.position.set(-6, 8, 4);
scene.add(moonlight);
const dockLight = new THREE.PointLight(0xffa563, 26, 26, 2);
dockLight.position.set(5.5, -0.5, 3.5);
scene.add(dockLight);

// Starfield: kept out of the fog so the sky stays crisp.
const starPositions = new Float32Array(STARS * 3);
for (let index = 0; index < STARS; index++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 28 + Math.random() * 30;
  starPositions[index * 3] = Math.cos(angle) * radius;
  starPositions[index * 3 + 1] = -4 + Math.random() * 34;
  starPositions[index * 3 + 2] = Math.sin(angle) * radius;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(
  starGeometry,
  new THREE.PointsMaterial({ color: 0xcdd8ec, size: 0.1, transparent: true, opacity: 0.85 })
);
stars.material.fog = false;
scene.add(stars);

// Paper moon with a soft halo, both fog-free.
const halo = new THREE.Mesh(
  new THREE.CircleGeometry(2.4, 48),
  new THREE.MeshBasicMaterial({ color: 0x35465f, transparent: true, opacity: 0.4 })
);
halo.position.set(MOON_POSITION[0], MOON_POSITION[1], MOON_POSITION[2] - 0.05);
halo.material.fog = false;
scene.add(halo);
const moon = new THREE.Mesh(
  new THREE.CircleGeometry(1.3, 48),
  new THREE.MeshBasicMaterial({ color: 0xe3ecfc })
);
moon.position.set(...MOON_POSITION);
moon.material.fog = false;
scene.add(moon);

const buoys = BUOYS.map(([x, z, radius, squash, colour, phase, roughness]) => {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 40, 26),
    new THREE.MeshStandardMaterial({ color: colour, roughness, metalness: 0.08 })
  );
  mesh.scale.set(1, squash, 1);
  mesh.position.set(x, BASE_Y, z);
  mesh.rotation.y = Math.random() * Math.PI * 2;
  mesh.userData = { phase, baseRot: mesh.rotation.y };
  scene.add(mesh);
  return mesh;
});

const SWELL_READOUT = `Swell ${(BOB_AMP).toFixed(2)} m · tide +2`;

renderer.setAnimationLoop((time) => {
  const t = time * 0.001;
  const swell = (t * Math.PI * 2) / BOB_PERIOD;
  buoys.forEach((buoy) => {
    const p = swell + buoy.userData.phase;
    buoy.position.y = BASE_Y + Math.sin(p) * BOB_AMP;
    buoy.rotation.z = Math.cos(p) * SWAY;
    buoy.rotation.x = Math.sin(p * 0.8) * SWAY * 0.5;
    buoy.rotation.y = buoy.userData.baseRot + t * TURN;
  });
  dockLight.intensity = 24 + Math.sin(t * 2.1) * 6;
  if (readout.textContent !== SWELL_READOUT) readout.textContent = SWELL_READOUT;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
