/**
 * Clearcoat car paint: a speedform turns slowly on a turntable wearing a metallic base coat
 * under a glass-clear lacquer (MeshPhysicalMaterial clearcoat), so a sharp white highlight
 * rides on top of the deeper coloured reflection. A key light circles the form so the two
 * layers keep reading separately; the chips below repaint the base coat live.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN = 0.3;              // turntable speed, radians per second
const KEY_ORBIT = 9;           // seconds for the key light to circle the form
const METALNESS = 0.85;
const ROUGHNESS = 0.42;
const CLEARCOAT_ROUGHNESS = 0.07;
const PAINTS = [
  { name: 'Candy Apple', base: '#8f0f1e' },
  { name: 'Marina Blue', base: '#0d2f6d' },
  { name: 'Racing Green', base: '#0e3a2a' },
];
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const paintOut = document.querySelector('[data-paint]');
const buttons = [...document.querySelectorAll('[data-chip]')];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101114');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.0, 7.2);

const material = new THREE.MeshPhysicalMaterial({
  color: PAINTS[0].base,
  metalness: METALNESS,
  roughness: ROUGHNESS,
  clearcoat: 1,
  clearcoatRoughness: CLEARCOAT_ROUGHNESS,
  envMapIntensity: 1.15,
});

// The speedform: a car-mockup silhouette revolved into a smooth solid.
const PROFILE = [
  [0.02, -1.7], [0.95, -1.6], [1.55, -1.25], [1.88, -0.65], [1.95, 0.05],
  [1.68, 0.85], [1.1, 1.45], [0.5, 1.9], [0.02, 2.1],
];
const profile = new THREE.CatmullRomCurve3(PROFILE.map(([r, y]) => new THREE.Vector3(r, y, 0)));
const lathePoints = profile.getPoints(72).map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y));

const turntable = new THREE.Group();
turntable.position.set(0.9, 0, 0);
scene.add(turntable);
turntable.add(new THREE.Mesh(new THREE.LatheGeometry(lathePoints, 96), material));
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(2.5, 2.5, 0.22, 64),
  new THREE.MeshStandardMaterial({ color: '#171920', roughness: 0.35, metalness: 0.6, envMapIntensity: 0.8 })
);
pedestal.position.y = -1.8;
turntable.add(pedestal);

function makeShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(7.5, 7.5),
  new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, opacity: 0.6, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -1.96;
turntable.add(shadow);

const key = new THREE.PointLight('#ffffff', 30, 40, 2);
scene.add(key);
const fillLight = new THREE.DirectionalLight('#ffd9b0', 0.7);
fillLight.position.set(-5, 3, 4);
scene.add(fillLight);

buttons.forEach((button) => {
  button.addEventListener('click', () => {
    const paint = PAINTS[Number(button.dataset.chip)];
    const target = new THREE.Color(paint.base);
    gsap.to(material.color, { r: target.r, g: target.g, b: target.b, duration: 0.9, ease: 'power2.inOut' });
    paintOut.textContent = paint.name;
    buttons.forEach((b) => b.classList.toggle('active', b === button));
  });
});

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  turntable.rotation.y = t * SPIN;
  const a = (t / KEY_ORBIT) * Math.PI * 2;
  key.position.set(Math.cos(a) * 6.5, 4.2, Math.sin(a) * 6.5);
  camera.position.y = 1.0 + Math.sin(t * 0.12) * 0.12;
  camera.lookAt(0.9, -0.1, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
