/**
 * Exploded view on scroll. A product built from primitive parts carries two states per part:
 * an assembled position and an exploded offset. Scroll progress interpolates between them,
 * dashed guide lines fade out as each part slides home, and the whole assembly swings from a
 * wide three-quarter view to front-on as it closes.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the assembly lags behind the scroll
const SPREAD = 0.92; // multiplier on every exploded offset
const GUIDE_OPACITY = 0.5; // dashed guides at full explosion
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const rows = [...document.querySelectorAll('[data-part]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.5, 10.5);

const product = new THREE.Group();
scene.add(product);

const M = {
  shell: new THREE.MeshStandardMaterial({ color: 0x474e59, roughness: 0.42, metalness: 0.7 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd3d8df, roughness: 0.16, metalness: 1.0 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x31363e, roughness: 0.32, metalness: 0.75 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x262a31, roughness: 0.88, metalness: 0.1 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x131c2c, roughness: 0.06, metalness: 0.4, envMapIntensity: 1.6 }),
  accent: new THREE.MeshStandardMaterial({ color: 0xe2582a, roughness: 0.4, metalness: 0.25 }),
};

const parts = [];
const guides = [];
const guideMaterial = new THREE.LineDashedMaterial({
  color: 0x33455e,
  dashSize: 0.09,
  gapSize: 0.08,
  transparent: true,
  opacity: 0,
});

function addPart(name, geometry, material, at, out, spin = [0, 0, 0], decorate) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, material));
  if (decorate) decorate(group);
  group.position.set(...at);
  product.add(group);
  const from = new THREE.Vector3(...at);
  const to = from.clone().add(new THREE.Vector3(...out).multiplyScalar(SPREAD));
  if (out.some((v) => v !== 0)) {
    const guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), guideMaterial);
    guide.computeLineDistances();
    product.add(guide);
    guides.push(guide);
  }
  parts.push({ name, group, from, to, spin });
}

addPart('Body shell', new RoundedBoxGeometry(3.4, 2.1, 1.3, 3, 0.14), M.shell, [0, 0, 0], [0, 0, 0]);
addPart(
  'Top plate',
  new RoundedBoxGeometry(3.4, 0.32, 1.3, 2, 0.1),
  M.chrome,
  [0, 1.21, 0],
  [0, 1.8, 0],
  [0.3, 0.25, 0],
  (g) => {
    const shutter = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 24), M.accent);
    shutter.position.set(-1.05, 0.25, 0.12);
    const wind = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 24), M.dark);
    wind.position.set(1.15, 0.23, -0.05);
    g.add(shutter, wind);
  }
);
addPart('Base plate', new RoundedBoxGeometry(3.4, 0.28, 1.3, 2, 0.1), M.chrome, [0, -1.19, 0], [0, -1.6, 0], [-0.2, 0.15, 0]);

const barrelGeometry = new THREE.CylinderGeometry(0.74, 0.78, 1.15, 40);
barrelGeometry.rotateX(Math.PI / 2);
addPart('Lens barrel', barrelGeometry, M.dark, [0, 0, 1.08], [0, 0, 2.4], [0, 0.5, 0]);

addPart('Retention ring', new THREE.TorusGeometry(0.74, 0.07, 14, 48), M.accent, [0, 0, 1.62], [0, 0.35, 3.3], [0, 0.9, 0]);

const elementGeometry = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 36);
elementGeometry.rotateX(Math.PI / 2);
addPart('Front element', elementGeometry, M.glass, [0, 0, 1.52], [0, -0.3, 4.15], [0, 0.7, 0]);

addPart('Viewfinder', new RoundedBoxGeometry(0.85, 0.62, 0.72, 2, 0.08), M.rubber, [-1.02, 1.66, -0.18], [-1.1, 1.15, -0.9], [0.4, -0.3, 0.2]);

const dialGeometry = new THREE.CylinderGeometry(0.3, 0.33, 0.24, 24);
addPart('Shutter dial', dialGeometry, M.chrome, [0.95, 1.47, 0.12], [0.85, 1.1, 0.7], [0, 1.2, 0]);

addPart('Side grip', new RoundedBoxGeometry(0.62, 2.1, 1.32, 2, 0.14), M.rubber, [1.98, 0, 0], [1.9, 0, 0], [0, -0.4, 0.15]);

scene.add(new THREE.HemisphereLight(0xffffff, 0x96a0b5, 0.85));
scene.add(new THREE.DirectionalLight(0xffffff, 1.1).translateX(5).translateY(7).translateZ(5));
const cool = new THREE.DirectionalLight(0xdde6ff, 0.5);
cool.position.set(-6, 3, -4);
scene.add(cool);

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
      readoutEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
      gsap.set(fillEl, { scaleX: p });
      const lit = Math.round(p * rows.length);
      rows.forEach((row, i) => row.classList.toggle('on', i < lit));
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const k = 1 - state.p; // exploded amount
  for (const part of parts) {
    part.group.position.lerpVectors(part.to, part.from, state.p);
    part.group.rotation.set(part.spin[0] * k, part.spin[1] * k, part.spin[2] * k);
  }
  guideMaterial.opacity = GUIDE_OPACITY * k;
  guides.forEach((guide) => {
    guide.visible = k > 0.02;
  });
  product.rotation.y = 0.14 + k * 0.62 + Math.sin(t * 0.18) * 0.045;
  product.rotation.x = -0.04 - k * 0.1;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
