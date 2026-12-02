/**
 * Depth of field with a focus rack.
 *
 * A still life of three subjects at increasing depth on one long table. BokehPass renders a
 * depth pre-pass and blurs the colour buffer by how far each pixel's view depth sits from a
 * focal distance, clamped to a maximum radius. Scroll racks that distance from the near
 * subject to the middle one and on to the far one, with holds in between; a viewfinder-style
 * bracket follows the subject that is in focus. OutputPass tone-maps last.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const APERTURE = 0.0042; // larger numbers give a shallower depth of field
const MAX_BLUR = 0.028; // cap on the blur radius, as a fraction of the screen height
const RACKS = [
  [0.2, 0.4],
  [0.62, 0.82],
]; // scroll ranges of the two focus racks
const RENDER_SCALE = 0.72; // internal resolution as a fraction of CSS pixels
const SPARKS = 18; // small lights in the far background: soft discs once they are out of focus
const SCRUB = 1; // seconds the focus lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const brackets = [...document.querySelectorAll('[data-bracket]')];
const focusReadout = document.querySelector('[data-focus]');
const marker = document.querySelector('[data-marker]');

const smooth = (value) => {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070d0a');
scene.fog = new THREE.Fog('#070d0a', 16, 42);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.5, 80);
camera.position.set(0.2, 1.7, 8.6);
camera.lookAt(0.5, 1.5, -8);

// Seeded so the still life is the same on every load.
let seed = 3;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// --- The set ---------------------------------------------------------------------------------
const table = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 30), new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.42 }));
table.position.set(0, -0.15, -6);
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial({ color: 0x0c1a14, roughness: 1 }));
backdrop.position.set(0, 10, -27);
scene.add(table, backdrop);

// Near: a polished brass sphere.
const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.8, 48, 32), new THREE.MeshStandardMaterial({ color: 0xd9a55a, metalness: 1, roughness: 0.2 }));
sphere.position.set(1.9, 0.8, 1.2);

// Middle: a terracotta vase.
const vaseProfile = [
  [0, 0],
  [0.6, 0],
  [0.8, 0.3],
  [0.84, 0.8],
  [0.68, 1.4],
  [0.44, 1.9],
  [0.38, 2.2],
  [0.46, 2.45],
  [0.52, 2.5],
  [0.44, 2.5],
  [0.36, 2.3],
  [0, 2.26],
].map(([x, y]) => new THREE.Vector2(x, y));
const vase = new THREE.Mesh(
  new THREE.LatheGeometry(vaseProfile, 64),
  new THREE.MeshStandardMaterial({ color: 0xb5562f, roughness: 0.62, side: THREE.DoubleSide }),
);
vase.position.set(-1.1, 0, -5.2);

// Far: an emerald glass bottle.
const bottleProfile = [
  [0, 0],
  [0.5, 0],
  [0.62, 0.2],
  [0.64, 0.7],
  [0.5, 1.3],
  [0.24, 1.8],
  [0.17, 2.3],
  [0.17, 3.0],
  [0.22, 3.12],
  [0.2, 3.2],
  [0.12, 3.2],
  [0.11, 2.4],
  [0, 2.3],
].map(([x, y]) => new THREE.Vector2(x, y));
const bottle = new THREE.Mesh(
  new THREE.LatheGeometry(bottleProfile, 64),
  new THREE.MeshPhysicalMaterial({
    color: 0x0f5a3a,
    roughness: 0.06,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 1.8,
    side: THREE.DoubleSide,
  }),
);
bottle.position.set(1.0, 0, -11.6);
scene.add(sphere, vase, bottle);

// Small warm lights far back in the room.
const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), SPARKS);
const dummy = new THREE.Object3D();
for (let index = 0; index < SPARKS; index++) {
  dummy.position.set((random() - 0.5) * 12, 0.8 + random() * 3.8, -15 - random() * 9);
  dummy.scale.setScalar(0.05 + random() * 0.06);
  dummy.updateMatrix();
  sparks.setMatrixAt(index, dummy.matrix);
  sparks.setColorAt(index, new THREE.Color(1, 0.72 + random() * 0.2, 0.42).multiplyScalar(3.5 + random() * 2));
}
scene.add(sparks);

scene.add(new THREE.HemisphereLight(0x24403a, 0x050806, 0.9));
const key = new THREE.SpotLight(0xffd2a0, 260, 40, 0.55, 0.9, 1.6);
key.position.set(-2, 9, 4);
key.target.position.set(0, 0, -4);
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x6fb0ff, 1.1);
rim.position.set(6, 5, -14);
scene.add(rim);
const practical = new THREE.PointLight(0xff9a4a, 40, 16, 2);
practical.position.set(3.2, 1.8, -13.5);
scene.add(practical);

// --- Post ------------------------------------------------------------------------------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 7.4, aperture: APERTURE, maxblur: MAX_BLUR });
composer.addPass(bokeh);
composer.addPass(new OutputPass());

// The three subjects the focus racks between, and the brackets that follow them.
const subjects = [
  { object: sphere, height: 1.6, width: 2.1, label: 'Near' },
  { object: vase, height: 2.6, width: 1.9, label: 'Middle' },
  { object: bottle, height: 3.3, width: 1.5, label: 'Far' },
];
const centres = subjects.map((subject) => subject.object.position.clone().setY(subject.height / 2));
const distances = centres.map(() => 0);
const projected = new THREE.Vector3();

// Progress lives on a plain object so one timeline can scrub the focus and every chapter.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Chapters hold while focus rests on a subject and crossfade while it racks.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
chapters.forEach((chapter, index) => {
  const centre = index / (chapters.length - 1);
  if (index > 0) {
    timeline.fromTo(chapter, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
  }
  if (index < chapters.length - 1) {
    timeline.to(chapter, { autoAlpha: 0, yPercent: -12, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
  }
});

const pixelsPerUnit = () => window.innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));

renderer.setAnimationLoop(() => {
  const progress = state.progress;
  subjects.forEach((subject, index) => {
    distances[index] = camera.position.distanceTo(centres[index]);
  });

  // Two windowed ramps carry the focal plane from the near subject to the middle, then far.
  const first = smooth((progress - RACKS[0][0]) / (RACKS[0][1] - RACKS[0][0]));
  const second = smooth((progress - RACKS[1][0]) / (RACKS[1][1] - RACKS[1][0]));
  const focus = distances[0] + (distances[1] - distances[0]) * first + (distances[2] - distances[1]) * second;
  bokeh.uniforms.focus.value = focus;

  // Viewfinder brackets: one per subject, visible only while that subject holds focus.
  subjects.forEach((subject, index) => {
    const gap = index === 0 ? distances[1] - distances[0] : index === 1 ? Math.min(distances[1] - distances[0], distances[2] - distances[1]) : distances[2] - distances[1];
    const holding = THREE.MathUtils.clamp(1 - Math.abs(focus - distances[index]) / (gap * 0.22), 0, 1);
    const bracket = brackets[index];
    bracket.style.opacity = holding.toFixed(2);
    if (holding <= 0) return;
    projected.copy(centres[index]).project(camera);
    const scale = pixelsPerUnit() / distances[index];
    const width = subject.width * scale + 28;
    const height = subject.height * scale + 28;
    bracket.style.width = width + 'px';
    bracket.style.height = height + 'px';
    bracket.style.left = (projected.x * 0.5 + 0.5) * window.innerWidth - width / 2 + 'px';
    bracket.style.top = (-projected.y * 0.5 + 0.5) * window.innerHeight - height / 2 + 'px';
  });

  focusReadout.textContent = focus.toFixed(1).padStart(4, '0');
  marker.style.left = Math.min(1, focus / 30) * 100 + '%';
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
