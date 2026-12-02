/**
 * Scroll-scrubbed camera on a Catmull-Rom spline.
 *
 * The camera position and its look-at target each follow their own spline, so the move and
 * the framing are composed independently. Field of view is keyed along the same progress,
 * which is what gives the "dolly zoom" feel at the second stop.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the camera lags behind the scroll
const CAMERA_STOPS = [
  [0, 1.6, 15],
  [8.5, 3.4, 6.5],
  [0, 13, 12],
];
const TARGET_STOPS = [
  [0, 1.5, 0],
  [-3.6, 1.7, 0.4],
  [0, 2.2, 0],
];
const FOV_KEYS = [38, 56, 42]; // one per camera stop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07080a');
scene.fog = new THREE.FogExp2('#07080a', 0.034);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 120);

const chrome = new THREE.MeshStandardMaterial({ color: 0xd9dde6, metalness: 1, roughness: 0.12 });
const matte = new THREE.MeshStandardMaterial({ color: 0x14161b, metalness: 0.2, roughness: 0.55 });
const ember = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff3d00, emissiveIntensity: 2.4, roughness: 0.4 });

// The sculpture: one large knot, smaller knots around it, and a field of pillars.
const hero = new THREE.Mesh(new THREE.TorusKnotGeometry(2.1, 0.62, 300, 48, 2, 3), chrome);
hero.position.set(0, 2.2, 0);
scene.add(hero);
[[5.5, 0.6, -4, 0.7], [-5.2, 4.4, -3.2, 0.55], [3.8, 6.6, -6.5, 0.42]].forEach(([x, y, z, radius]) => {
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(radius, radius * 0.34, 200, 32), chrome);
  knot.position.set(x, y, z);
  scene.add(knot);
});
const count = 190;
const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1, 0.5), matte, count);
const dummy = new THREE.Object3D();
let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let index = 0; index < count; index++) {
  const angle = random() * Math.PI * 2;
  const distance = 11 + random() * 34;
  dummy.position.set(Math.cos(angle) * distance, random() * 9 - 5.5, Math.sin(angle) * distance - 6);
  dummy.scale.set(1, 2 + random() * 17, 1);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  pillars.setMatrixAt(index, dummy.matrix);
}
scene.add(pillars);
const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 12, 12), ember, 40);
for (let index = 0; index < 40; index++) {
  const angle = random() * Math.PI * 2;
  const distance = 9 + random() * 26;
  dummy.position.set(Math.cos(angle) * distance, random() * 12 - 3, Math.sin(angle) * distance - 6);
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  beacons.setMatrixAt(index, dummy.matrix);
}
scene.add(beacons);
scene.add(new THREE.DirectionalLight(0xfff1e0, 1.6).translateX(6).translateY(10).translateZ(8));
const rim = new THREE.PointLight(0xff5a1f, 60, 40, 2);
rim.position.set(-7, 3, 5);
scene.add(rim);

const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const fovCurve = new THREE.CatmullRomCurve3(FOV_KEYS.map((fov) => new THREE.Vector3(fov, 0, 0)), false, 'centripetal');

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

renderer.setAnimationLoop((time) => {
  const progress = dwell(move.progress);
  cameraPath.getPointAt(progress, position);
  targetPath.getPointAt(progress, target);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.fov = fovCurve.getPointAt(progress).x;
  camera.updateProjectionMatrix();
  hero.rotation.y = time * 0.00012;
  hero.rotation.x = Math.sin(time * 0.0001) * 0.2;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
