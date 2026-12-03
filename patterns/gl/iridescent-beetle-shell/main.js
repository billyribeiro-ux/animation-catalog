/**
 * A beetle shell with layered thin-film iridescence.
 *
 * The elytra and pronotum carry a MeshPhysicalMaterial with iridescence on — a real
 * thin-film stack over a dark clearcoat, with the film thickness swept from 160 to 560 nm
 * so viewing angle maps to hue. The shell turns slowly while a cyan and a copper point
 * light orbit on independent paths, so the angle between light, surface and eye keeps
 * changing and the coating sweeps from emerald to copper continuously. A studio
 * environment supplies the base reflections; a dark plinth and contact shadow stage it.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const FILM_MIN = 160; // nm, thin end of the film stack (cool hues)
const FILM_MAX = 560; // nm, thick end of the film stack (warm hues)
const SHELL_TILT_SPEED = 0.22; // rad/s the shell turns
const SHELL_ROCK = 0.05; // rad of gentle rocking
const ORBIT_A = { color: 0x86e7ff, intensity: 42, radius: 3.0, height: 2.4, speed: 0.5 };
const ORBIT_B = { color: 0xffa07a, intensity: 34, radius: 3.4, height: 1.6, speed: 0.34 };
const GROUP_Y = 0.92; // height of the body above the floor
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#081009');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(2.6, 2.2, 3.9);
camera.lookAt(0, 0.95, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;

// The iridescent shell material: dark base, clearcoat gloss, real thin-film stack.
const shellMat = new THREE.MeshPhysicalMaterial({
  color: 0x0d2014,
  metalness: 0.65,
  roughness: 0.3,
  clearcoat: 1,
  clearcoatRoughness: 0.12,
  iridescence: 1,
  iridescenceIOR: 1.55,
  iridescenceThicknessRange: [FILM_MIN, FILM_MAX],
  envMapIntensity: 1.3,
});
const darkMat = new THREE.MeshStandardMaterial({ color: 0x101510, metalness: 0.4, roughness: 0.55 });
const legMat = new THREE.MeshStandardMaterial({ color: 0x131a14, metalness: 0.3, roughness: 0.6 });

const beetle = new THREE.Group();
beetle.position.y = GROUP_Y;
beetle.scale.setScalar(0.9);
scene.add(beetle);

// Elytra: two overlapping domes meeting at the centre seam.
const elytronGeo = new THREE.SphereGeometry(1, 40, 26);
const elytronL = new THREE.Mesh(elytronGeo, shellMat);
elytronL.scale.set(0.5, 0.42, 1.18);
elytronL.position.set(-0.1, 0, 0.25);
elytronL.rotation.y = -0.06;
beetle.add(elytronL);
const elytronR = new THREE.Mesh(elytronGeo, shellMat);
elytronR.scale.set(0.5, 0.42, 1.18);
elytronR.position.set(0.1, 0, 0.25);
elytronR.rotation.y = 0.06;
beetle.add(elytronR);

// Pronotum and head.
const pronotum = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), shellMat);
pronotum.scale.set(0.44, 0.36, 0.5);
pronotum.position.set(0, 0.02, 1.42);
beetle.add(pronotum);
const head = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), darkMat);
head.scale.set(0.26, 0.22, 0.3);
head.position.set(0, 0.02, 1.86);
beetle.add(head);
for (const sx of [-1, 1]) {
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.2 }));
  eye.position.set(sx * 0.15, 0.1, 1.98);
  beetle.add(eye);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.55, 6), legMat);
  antenna.position.set(sx * 0.22, 0.16, 2.1);
  antenna.rotation.z = sx * -0.9;
  antenna.rotation.x = -0.5;
  beetle.add(antenna);
}

// Legs: three per side, splayed out and down.
for (const sx of [-1, 1]) {
  for (const [z, splay] of [[1.2, 1.15], [0.7, 1.25], [0.1, 1.3]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 6), legMat);
    leg.position.set(sx * 0.42, -0.08, z);
    leg.rotation.z = sx * splay;
    beetle.add(leg);
  }
}

// Plinth, floor, contact shadow.
const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(1.9, 2.2, 0.4, 48),
  new THREE.MeshStandardMaterial({ color: 0x141a1d, roughness: 0.6, metalness: 0.15 })
);
plinth.position.y = 0.2;
scene.add(plinth);
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(20, 64),
  new THREE.MeshStandardMaterial({ color: 0x0a0f0c, roughness: 0.75 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const shadowCv = document.createElement('canvas');
shadowCv.width = 256;
shadowCv.height = 256;
const sctx = shadowCv.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 12, 128, 128, 126);
sgrad.addColorStop(0, 'rgba(0, 0, 0, 0.8)');
sgrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 256);
const contact = new THREE.Mesh(
  new THREE.PlaneGeometry(3.6, 3.6),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCv), transparent: true, opacity: 0.5, depthWrite: false })
);
contact.rotation.x = -Math.PI / 2;
contact.position.y = 0.405;
scene.add(contact);

scene.add(new THREE.DirectionalLight(0xe8f4ff, 1.4).translateX(3).translateY(5).translateZ(3));
const lightA = new THREE.PointLight(ORBIT_A.color, ORBIT_A.intensity, 16, 2);
const lightB = new THREE.PointLight(ORBIT_B.color, ORBIT_B.intensity, 16, 2);
scene.add(lightA, lightB);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  beetle.rotation.y = t * SHELL_TILT_SPEED;
  beetle.rotation.z = Math.sin(t * 0.8) * SHELL_ROCK;
  beetle.rotation.x = Math.sin(t * 0.6) * SHELL_ROCK * 0.6;
  beetle.position.y = GROUP_Y + Math.sin(t * 1.3) * 0.015;

  const angA = t * ORBIT_A.speed;
  lightA.position.set(Math.cos(angA) * ORBIT_A.radius, ORBIT_A.height + Math.sin(t * 0.9) * 0.3, Math.sin(angA) * ORBIT_A.radius);
  const angB = t * ORBIT_B.speed + Math.PI * 0.7;
  lightB.position.set(Math.cos(angB) * ORBIT_B.radius, ORBIT_B.height + Math.sin(t * 1.1) * 0.25, Math.sin(angB) * ORBIT_B.radius);

  const deg = String(Math.round(((t * SHELL_TILT_SPEED * 180) / Math.PI) % 360)).padStart(3, '0');
  readout.innerHTML = `FILM ${FILM_MIN}–${FILM_MAX} NM<br />KEY ${deg}°`;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
