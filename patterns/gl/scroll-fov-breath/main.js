/**
 * Dolly zoom, scrubbed by scroll. The field of view breathes open and closed while the
 * camera distance is solved from the fov so the subject's screen size never changes:
 * distance = baseDistance * tan(fovMin / 2) / tan(fov / 2). Telephoto stacks the corridor;
 * wide spreads it apart — the classic vertigo effect, read out as a 35mm focal length.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the lens lags behind the scroll
const FOV_MIN = 30; // telephoto end, degrees
const FOV_MAX = 88; // wide end, degrees
const BREATHS = 1.5; // full in-out cycles across the scroll (fractional ends wide)
const SUBJECT_DISTANCE = 34; // camera distance at FOV_MIN
const MONOLITH_Z = -30;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8ccb9');
scene.fog = new THREE.Fog('#d8ccb9', 18, 64);

const camera = new THREE.PerspectiveCamera(FOV_MIN, window.innerWidth / window.innerHeight, 0.1, 200);

const stone = new THREE.MeshStandardMaterial({ color: 0xc2ac8e, roughness: 0.95, metalness: 0 });
const darkStone = new THREE.MeshStandardMaterial({ color: 0x9d8a6e, roughness: 1, metalness: 0 });

// Floor.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 160), darkStone);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -30;
scene.add(floor);

// Colonnade.
for (let i = 0; i < 7; i++) {
  const z = 2 - i * 5;
  [-5.6, 5.6].forEach((x) => {
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.64, 7.5, 14), stone);
    column.position.set(x, 3.75, z);
    scene.add(column);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), darkStone);
    base.position.set(x, 0.25, z);
    scene.add(base);
  });
}
// Lintels tying each colonnade together.
[-5.6, 5.6].forEach((x) => {
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 36), stone);
  lintel.position.set(x, 7.6, -13);
  scene.add(lintel);
});

// The subject: a dark monolith with one lit edge.
const monolith = new THREE.Mesh(
  new THREE.BoxGeometry(2.2, 9.5, 1.1),
  new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.5, metalness: 0.15 })
);
monolith.position.set(0, 4.75, MONOLITH_Z);
scene.add(monolith);
const edge = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 9.5, 0.14),
  new THREE.MeshBasicMaterial({ color: 0xffb877 })
);
edge.position.set(1.12, 4.75, MONOLITH_Z + 0.5);
scene.add(edge);

// A far portal behind the monolith: telephoto swells it, wide shrinks it.
[-8.5, 8.5].forEach((x) => {
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 16, 12), stone);
  pillar.position.set(x, 8, -58);
  scene.add(pillar);
});
const portal = new THREE.Mesh(new THREE.BoxGeometry(21, 1.8, 2.6), stone);
portal.position.set(0, 16.8, -58);
scene.add(portal);

scene.add(new THREE.HemisphereLight(0xfff3e0, 0x8a7a63, 0.85));
scene.add(new THREE.DirectionalLight(0xffe2bd, 1.5).translateX(-14).translateY(18).translateZ(8));

const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) {
    // Standalone set: a timeline tween positioned at 0 still renders its start state
    // when the scrub sits exactly at 0, leaving the opening caption hidden in frame one.
    gsap.set(caption, { autoAlpha: 1, y: 0 });
  } else {
    timeline.fromTo(
      caption,
      { autoAlpha: 0, y: 24 },
      { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' },
      stop - 0.12
    );
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, y: -14, duration: 0.06, ease: 'power2.in' }, stop + 0.16);
});

const target = new THREE.Vector3(0, 4.4, MONOLITH_Z);
const halfMin = Math.tan(((FOV_MIN / 2) * Math.PI) / 180);

renderer.setAnimationLoop(() => {
  const p = state.progress;
  // The breath: a full cosine cycle per BREATHS across the scroll.
  const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * BREATHS * p);
  const fov = FOV_MIN + (FOV_MAX - FOV_MIN) * wave;
  // Distance solved so the subject's screen size never changes.
  const half = Math.tan(((fov / 2) * Math.PI) / 180);
  const dist = (SUBJECT_DISTANCE * halfMin) / half;

  camera.fov = fov;
  camera.position.set(0, 3.1, MONOLITH_Z + dist);
  camera.lookAt(target);
  camera.updateProjectionMatrix();

  const focal = Math.round(24 / half);
  readout.textContent = `${String(focal).padStart(3, '0')}mm · FOV ${Math.round(fov)}°`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
