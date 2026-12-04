/**
 * Screen-space ambient occlusion on white architectural volumes.
 *
 * A RenderPass lays the plaza into the composer's read buffer, then SSAOPass renders depth
 * and normals, blurs a kernel of occlusion samples, and multiplies the result back over the
 * beauty — darkening crevices, recesses and contact points the lights never shade. One
 * scrubbed ScrollTrigger timeline drives the camera along three stops and the captions.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the camera lags behind the scroll
const KERNEL_RADIUS = 11; // how far, in view units, an occluder darkens its neighbours
const MIN_DISTANCE = 0.003; // near clamp of the AO falloff, in normalized depth
const MAX_DISTANCE = 0.08; // far clamp of the AO falloff, in normalized depth
const PIXEL_RATIO = 1; // software WebGL budget: SSAO renders the scene twice
const CAMERA_STOPS = [
  [16, 3.4, 21],
  [-12, 5.2, 13],
  [0.5, 14, 5.5],
];
const TARGET_STOPS = [
  [0, 2.4, 0],
  [-2.5, 1.2, -2],
  [0, 0, -1],
];
// White masses: [x, z, width, depth, height]
const BLOCKS = [
  [0, 0, 6, 5, 8.5],
  [4.5, 1.5, 2.2, 2.2, 3.2],
  [-4.2, -1.5, 2.4, 3.6, 5.4],
  [-1.5, 4.6, 7.5, 1.4, 2.6],
  [1.2, -4.8, 1.4, 4.2, 1.8],
  [7.4, -2.2, 2.8, 4.6, 4.4],
  [-7.8, 2.6, 3.2, 2.8, 6.2],
  [6.8, 4.4, 1.8, 1.8, 1.2],
  [-6.5, -4.6, 1.6, 1.6, 2.9],
  [9.8, 1.2, 1.4, 5.5, 2.2],
  [-9.5, -1.2, 4.8, 1.3, 3.1],
  [0.5, 7.5, 3.6, 2.6, 1.1],
  // bridges between the masses, held at mid height
  { pos: [-2.6, -0.7, 2.9], size: [3.4, 0.35, 1.1], y: 3.1 },
  { pos: [2.9, 1.9, 2.4], size: [2.2, 0.35, 0.9], y: 1.9 },
  // colonnade beam
  { pos: [5.5, 8.5, 3.6], size: [6.4, 0.5, 0.7], y: 3.6 },
];
const PILLARS = [
  [3, 8.5],
  [4.3, 8.5],
  [5.6, 8.5],
  [6.9, 8.5],
  [8.2, 8.5],
];
// Dark recess panels on the main hall and a sunken court
const VOIDS = [
  { pos: [0, 2.53, 2.1], size: [2.8, 0.12, 2.3], y: 1.5 },
  { pos: [3.03, 0, 2.2], size: [0.12, 2.6, 2.0], y: 1.4 },
];
const COURT = { pos: [4.4, 6.4, 0.02], size: [4.2, 3.2, 0.04] };
// ---------------------------------------------------------------------------------------------

const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const width = () => window.innerWidth;
const height = () => window.innerHeight;

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(PIXEL_RATIO);
renderer.setSize(width(), height());
// No tone mapping: the fog colour then matches the background exactly, so the floor meets
// the sky without a seam.
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f1efe9');
scene.fog = new THREE.FogExp2('#f1efe9', 0.024);

const camera = new THREE.PerspectiveCamera(42, width() / height(), 0.5, 200);

const plaster = new THREE.MeshStandardMaterial({ color: '#f6f4ef', roughness: 0.95, metalness: 0 });
const basalt = new THREE.MeshStandardMaterial({ color: '#26241f', roughness: 0.9, metalness: 0 });
const paving = new THREE.MeshStandardMaterial({ color: '#e8e5dd', roughness: 1, metalness: 0 });

const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), paving);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

BLOCKS.forEach((block) => {
  const [x, z, w, d, h] = Array.isArray(block) ? block : [block.pos[0], block.pos[2], block.size[0], block.size[2], block.size[1]];
  const y = Array.isArray(block) ? h / 2 : block.y;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plaster);
  mesh.position.set(x, y, z);
  scene.add(mesh);
});
PILLARS.forEach(([x, z]) => {
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.6, 0.5), plaster);
  pillar.position.set(x, 1.8, z);
  scene.add(pillar);
});
VOIDS.forEach((voidSpec) => {
  const panel = new THREE.Mesh(new THREE.BoxGeometry(...voidSpec.size), basalt);
  panel.position.set(voidSpec.pos[0], voidSpec.y, voidSpec.pos[2]);
  scene.add(panel);
});
const court = new THREE.Mesh(new THREE.BoxGeometry(COURT.size[0], COURT.size[2], COURT.size[1]), basalt);
court.position.set(COURT.pos[0], COURT.size[2] / 2 + COURT.pos[2], COURT.pos[1]);
scene.add(court);

scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d4c9, 1.15));
const sun = new THREE.DirectionalLight(0xfff4e6, 1.5);
sun.position.set(10, 14, 6);
scene.add(sun);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const ssaoPass = new SSAOPass(scene, camera, width(), height());
ssaoPass.kernelRadius = KERNEL_RADIUS;
ssaoPass.minDistance = MIN_DISTANCE;
ssaoPass.maxDistance = MAX_DISTANCE;
composer.addPass(ssaoPass);
composer.addPass(new OutputPass());

const cameraPath = new THREE.CatmullRomCurve3(
  CAMERA_STOPS.map((stop) => new THREE.Vector3(...stop)),
  false,
  'centripetal'
);
const targetPath = new THREE.CatmullRomCurve3(
  TARGET_STOPS.map((stop) => new THREE.Vector3(...stop)),
  false,
  'centripetal'
);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
const position = new THREE.Vector3();
const target = new THREE.Vector3();

// One timeline drives the camera and every caption, so scroll progress maps to the same
// moment for all of them. Its total duration is 1 by construction.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while the camera is on a stop and crossfade while it travels.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

// Dwell easing: ease in and out between stops so the camera lingers on each framing.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

function update() {
  const progress = dwell(move.progress);
  cameraPath.getPointAt(progress, position);
  targetPath.getPointAt(progress, target);
  camera.position.copy(position);
  camera.lookAt(target);
  composer.render();
}

// Render one frame synchronously so the first capture never lands on a blank compile.
update();

renderer.setAnimationLoop(update);

window.addEventListener('resize', () => {
  camera.aspect = width() / height();
  camera.updateProjectionMatrix();
  renderer.setSize(width(), height());
  composer.setSize(width(), height());
});
