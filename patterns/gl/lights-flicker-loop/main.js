/**
 * Lights flickering in a loop. Each fixture has a brightness envelope built from sine waves
 * whose cycle counts are integers and hard dropout bands, so every envelope repeats exactly
 * at the loop boundary and the whole scene loops seamlessly. The emissive fixture and its
 * point light share the envelope, so what glows is what lights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 5; // seconds; every envelope repeats exactly at this boundary
const TUBE_BASE = 150; // candela of the cold fluorescent tube
const SODIUM_BASE = 190; // candela of the sodium lamp
const NEON_BASE = 70; // candela of the neon sign
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const wave = (cycles, u) => 0.5 + 0.5 * Math.sin(TAU * cycles * u);
const inBand = (u, a, b) => (u > a && u < b ? 1 : 0);

// Fluorescent: steady buzz with a hard dropout band. Sodium: slow breathe with one dip.
// Neon: fast buzz with a short blackout.
const tubeLevel = (u) => (0.82 + 0.18 * wave(29, u)) * (1 - 0.88 * inBand(u, 0.42, 0.5));
const sodiumLevel = (u) => (0.68 + 0.32 * wave(3, u)) * (1 - 0.75 * inBand(u, 0.78, 0.83));
const neonLevel = (u) => (0.7 + 0.3 * wave(37, u)) * (1 - 0.9 * inBand(u, 0.12, 0.17));

const stage = document.querySelector('[data-stage]');
const cycleReadout = document.querySelector('[data-cycle]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0e');
scene.fog = new THREE.FogExp2('#0a0b0e', 0.05);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.6, 10.4);

// Room: floor, back wall, pillars, crates and a workbench under the tube.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshStandardMaterial({ color: '#141519', roughness: 0.85 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 14), new THREE.MeshStandardMaterial({ color: '#101115', roughness: 0.95 }));
wall.position.set(0, 7, -13);
scene.add(wall);
const concrete = new THREE.MeshStandardMaterial({ color: '#191b20', roughness: 0.9 });
[[-8.5, -9], [8.5, -9], [-10.5, 0], [10.5, -3]].forEach(([x, z]) => {
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 8, 1.3), concrete);
  pillar.position.set(x, 4, z);
  scene.add(pillar);
});
const crateMat = new THREE.MeshStandardMaterial({ color: '#22242b', roughness: 0.8 });
[[5.8, 0.45, 0.9, 0.9], [5.4, 1.3, 0.5, 0.7], [-4.6, 0.4, 1.7, 0.8]].forEach(([x, y, s, h]) => {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(s, h, s), crateMat);
  crate.position.set(x, y, -0.4);
  crate.rotation.y = x * 0.7;
  scene.add(crate);
});
const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1), new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.7 }));
bench.position.set(-2.6, 0.95, 1.5);
scene.add(bench);
[[-3.7, 1.5], [-1.5, 1.5]].forEach(([x, z]) => {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), concrete);
  leg.position.set(x, 0.47, z);
  scene.add(leg);
});

// Fixture A: fluorescent tube over the bench.
const tubeMat = new THREE.MeshStandardMaterial({ color: '#0f1114', emissive: '#d7ecff', emissiveIntensity: 3 });
const tube = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.14), tubeMat);
tube.position.set(-2.6, 4.7, 1.5);
scene.add(tube);
const tubeLight = new THREE.PointLight('#d7ecff', TUBE_BASE, 26, 2);
tubeLight.position.set(-2.6, 4.5, 1.5);
scene.add(tubeLight);

// Fixture B: sodium lamp on a pole.
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 5.4, 10), concrete);
pole.position.set(4.4, 2.7, 2.6);
scene.add(pole);
const sodiumMat = new THREE.MeshStandardMaterial({ color: '#14100a', emissive: '#ffb35c', emissiveIntensity: 2.6 });
const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.34), sodiumMat);
lampHead.position.set(4.4, 5.2, 2.6);
scene.add(lampHead);
const sodiumLight = new THREE.PointLight('#ffb35c', SODIUM_BASE, 30, 2);
sodiumLight.position.set(4.4, 4.9, 2.6);
scene.add(sodiumLight);

// Fixture C: neon sign on the back wall. Lettering is drawn to a canvas and used as a map.
const signCanvas = document.createElement('canvas');
signCanvas.width = 512;
signCanvas.height = 192;
const drawSign = () => {
  const ctx = signCanvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 192);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff4d3d';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ff6a55';
  ctx.font = '700 132px system-ui, sans-serif';
  ctx.fillText('BAY 9', 256, 100);
  signTexture.needsUpdate = true;
};
const signTexture = new THREE.CanvasTexture(signCanvas);
const neonMat = new THREE.MeshBasicMaterial({ map: signTexture, transparent: true });
const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.3), neonMat);
sign.position.set(-3.6, 4.7, -12.85);
scene.add(sign);
const neonLight = new THREE.PointLight('#ff4d3d', NEON_BASE, 18, 2);
neonLight.position.set(-3.6, 4.6, -11.6);
scene.add(neonLight);
drawSign();
document.fonts.ready.then(drawSign);

// Base light so silhouettes survive every dropout.
scene.add(new THREE.HemisphereLight('#2a3140', '#050608', 0.34));
const moon = new THREE.DirectionalLight('#31415e', 0.35);
moon.position.set(-8, 9, -2);
scene.add(moon);

const pad3 = (value) => String(value).padStart(3, '0');
const clock = { last: performance.now() / 1000 };
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - clock.last);
  clock.last = now;
  const u = frac(now / LOOP);

  const tubeLevelNow = tubeLevel(u);
  const sodiumLevelNow = sodiumLevel(u);
  const neonLevelNow = neonLevel(u);
  tubeMat.emissiveIntensity = 0.5 + 4.5 * tubeLevelNow;
  tubeLight.intensity = TUBE_BASE * tubeLevelNow;
  sodiumMat.emissiveIntensity = 0.4 + 3.6 * sodiumLevelNow;
  sodiumLight.intensity = SODIUM_BASE * sodiumLevelNow;
  neonMat.color.setScalar(0.12 + 0.88 * neonLevelNow);
  neonLight.intensity = NEON_BASE * neonLevelNow;

  // Slow handheld sway; one and two cycles per loop so it repeats too.
  camera.position.x = Math.sin(TAU * u) * 0.22;
  camera.position.y = 2.6 + Math.sin(TAU * 2 * u) * 0.08;
  camera.lookAt(0, 2.3, 0);

  const cycle = Math.round(u * 100);
  if (cycleReadout.textContent !== pad3(cycle)) cycleReadout.textContent = pad3(cycle);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
