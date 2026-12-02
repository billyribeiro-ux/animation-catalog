/**
 * Morph targets: one sphere-topology mesh carries two procedural targets (a rounded block and
 * a lobed bloom). Scroll scrubs the influences, so the form crossfades sphere -> block ->
 * bloom under studio light while captions name the shape on stage.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;        // seconds the morph lags behind the scroll
const SEG_X = 96;         // sphere resolution around the equator
const SEG_Y = 64;         // sphere resolution pole to pole
const RADIUS = 1.9;       // rest sphere radius
const BLOCK_POW = 6;      // superquadric exponent; higher reads boxier
const BLOCK_SIZE = 1.72;  // face distance of the rounded block
const LOBES = 7;          // petals around the bloom
const LOBE_DEPTH = 0.34;  // how far the petals push out
const BANDS = 3;          // petal rings from pole to pole
const SPIN = 0.62;        // turns the form makes across the full scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const nameOut = document.querySelector('[data-name]');
const pctOut = document.querySelector('[data-pct]');
const railFill = document.querySelector('[data-fill]');
const NAMES = ['Sphere', 'Block', 'Bloom'];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece7de');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.4, 7.6);

// Every target is a radial (star-shaped) function of the sphere direction, so the poles and
// the seam keep their neighbours and the surface never pinches while it blends.
const dirAt = (theta, phi, out) =>
  out.set(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi));
const radiusBlock = (dir) => {
  const sum =
    Math.pow(Math.abs(dir.x), BLOCK_POW) +
    Math.pow(Math.abs(dir.y), BLOCK_POW) +
    Math.pow(Math.abs(dir.z), BLOCK_POW);
  return BLOCK_SIZE / Math.pow(sum, 1 / BLOCK_POW);
};
const radiusBloom = (theta, phi) =>
  RADIUS * (1 + LOBE_DEPTH * Math.sin(LOBES * phi) * Math.sin(BANDS * theta));
const sampleShape = (kind, theta, phi, out) => {
  dirAt(theta, phi, out);
  if (kind === 0) return out.multiplyScalar(RADIUS);
  if (kind === 1) return out.multiplyScalar(radiusBlock(out));
  return out.multiplyScalar(radiusBloom(theta, phi));
};

const geometry = new THREE.SphereGeometry(RADIUS, SEG_X, SEG_Y);
const count = geometry.attributes.position.count;
const EPS = 0.004;
// Targets carry both positions and normals; the normals come from small finite differences
// of the same shape function, so the lighting stays correct through the whole blend.
const buildTarget = (kind) => {
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  const pT = new THREE.Vector3();
  const pP = new THREE.Vector3();
  const eT = new THREE.Vector3();
  const eP = new THREE.Vector3();
  const n = new THREE.Vector3();
  const dir = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    dir.fromBufferAttribute(geometry.attributes.position, i).normalize();
    const theta = Math.acos(THREE.MathUtils.clamp(dir.y, -1, 1));
    const phi = Math.atan2(dir.z, dir.x);
    sampleShape(kind, theta, phi, p);
    if (Math.abs(dir.y) > 0.999) {
      n.copy(dir);
    } else {
      sampleShape(kind, Math.min(Math.PI, theta + EPS), phi, pT);
      sampleShape(kind, theta, phi + EPS, pP);
      eT.copy(pT).sub(p);
      eP.copy(pP).sub(p);
      n.copy(eP).cross(eT).normalize();
      if (n.dot(dir) < 0) n.negate();
    }
    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;
    normals[i * 3] = n.x;
    normals[i * 3 + 1] = n.y;
    normals[i * 3 + 2] = n.z;
  }
  return {
    position: new THREE.BufferAttribute(positions, 3),
    normal: new THREE.BufferAttribute(normals, 3),
  };
};
const block = buildTarget(1);
const bloom = buildTarget(2);
geometry.morphAttributes.position = [block.position, bloom.position];
geometry.morphAttributes.normal = [block.normal, bloom.normal];

const mesh = new THREE.Mesh(
  geometry,
  new THREE.MeshStandardMaterial({ color: '#cfc4b4', roughness: 0.3, metalness: 0.08, envMapIntensity: 0.9 })
);
scene.add(mesh);
const key = new THREE.DirectionalLight('#fff1dc', 1.5);
key.position.set(4, 6, 5);
scene.add(key);
const cool = new THREE.DirectionalLight('#dfe7f2', 0.45);
cool.position.set(-5, -2, -4);
scene.add(cool);

// Dwell easing: the influence holds on each shape and blends quickly between them.
const dwell = (p) => {
  const scaled = p * 2;
  const segment = Math.min(1, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / 2;
};

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value; the
// timeline's total duration is 1 by construction.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(railFill, { scaleX: self.progress });
      const s = dwell(self.progress) * 2;
      nameOut.textContent = NAMES[Math.round(s)];
      pctOut.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while a shape is on stage and crossfade while the form travels.
captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const last = index === captions.length - 1;
  timeline.fromTo(
    caption,
    { autoAlpha: 0, yPercent: 14 },
    { autoAlpha: 1, yPercent: 0, duration: index === 0 ? 0 : 0.08, ease: 'power2.out' },
    index === 0 ? 0 : stop - 0.08
  );
  if (!last) {
    timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, stop + 0.08);
  }
});

renderer.setAnimationLoop((time) => {
  const s = dwell(state.progress) * 2;
  mesh.morphTargetInfluences[0] = THREE.MathUtils.clamp(1 - Math.abs(s - 1), 0, 1);
  mesh.morphTargetInfluences[1] = THREE.MathUtils.clamp(1 - Math.abs(s - 2), 0, 1);
  mesh.rotation.y = state.progress * Math.PI * 2 * SPIN + time * 0.00008;
  mesh.rotation.x = Math.sin(state.progress * Math.PI * 2) * 0.16 - 0.05;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
