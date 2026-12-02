/**
 * Camera roll: the camera dollies forward through a plaza of dark monoliths while rolling
 * around its own view axis, so the floor grid and the whole plaza lean from level to
 * twenty-one degrees of dutch angle as the page scrolls. The roll is applied with
 * camera.rotateZ after lookAt, which rotates strictly around the view axis.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2;       // seconds the camera lags behind the scroll
const ROLL_MAX = 21;     // degrees of roll at the end of the scroll
const DOLLY_FROM = 22;   // camera z at the start
const DOLLY_TO = -26;    // camera z at the end
const CAM_HEIGHT = 2.6;  // eye height, metres
const LOOK_AHEAD = 12;   // metres the gaze stays ahead of the camera
const FOV = 46;
const GRID = 4;          // metres between floor grid lines
const FOG_NEAR = 20;
const FOG_FAR = 62;
const BG = '#e9e4d8';
const INK = '#23201a';
const ACCENT = '#c73e2a';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
// Fog and background share a colour and tone mapping stays off, so the horizon is seamless.
scene.fog = new THREE.Fog(BG, FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 160);

scene.add(new THREE.HemisphereLight(0xfff8ea, 0xcdc4b0, 0.85));
const sun = new THREE.DirectionalLight(0xffeed6, 1.0);
sun.position.set(10, 16, 8);
scene.add(sun);

// The plaza floor: a tiled grid drawn on a canvas, fading into the fog at the horizon.
const tile = document.createElement('canvas');
tile.width = 128;
tile.height = 128;
const tileCtx = tile.getContext('2d');
tileCtx.fillStyle = '#eae5d8';
tileCtx.fillRect(0, 0, 128, 128);
tileCtx.fillStyle = 'rgba(35, 32, 26, 0.5)';
tileCtx.fillRect(0, 0, 128, 2);
tileCtx.fillRect(0, 0, 2, 128);
const floorTex = new THREE.CanvasTexture(tile);
floorTex.colorSpace = THREE.SRGBColorSpace;
floorTex.wrapS = THREE.RepeatWrapping;
floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(240 / GRID, 240 / GRID);
floorTex.anisotropy = 8;
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 240),
  new THREE.MeshLambertMaterial({ map: floorTex })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Monoliths flanking the dolly line. [x, z, width, height]
const MONOLITHS = [
  [-8.5, 10, 2.2, 7.5], [-12.5, 2, 1.8, 5.2], [-7.5, -8, 2.6, 9], [-13, -17, 2.0, 6.4],
  [8.8, 13, 2.0, 6.2], [12.5, 4, 2.4, 8.2], [7.8, -5, 1.8, 5.0], [13, -14, 2.2, 7.2],
  [-5.5, 18, 1.6, 4.2], [6.5, 18, 1.7, 4.4], [-2.5, -36, 2.8, 11], [3.5, -30, 1.6, 5],
];
const monolithMat = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.9, metalness: 0 });
MONOLITHS.forEach(([x, z, w, h]) => {
  const monolith = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), monolithMat);
  monolith.position.set(x, h / 2, z);
  scene.add(monolith);
});

// The ring gate the camera dollies through, and a red sphere near the far slab.
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(2.6, 0.2, 14, 60),
  new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.5, metalness: 0.1 })
);
ring.position.set(0, 3.4, -6);
scene.add(ring);
const orb = new THREE.Mesh(
  new THREE.SphereGeometry(1.05, 32, 24),
  new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.45, metalness: 0.05 })
);
orb.position.set(-5.2, 1.05, -31);
scene.add(orb);

// Scroll scrubs one progress value; the camera state is a pure function of it.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = (self.progress * ROLL_MAX).toFixed(1).padStart(4, '0') + '\u00B0';
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on each stop and crossfade while the camera travels.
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

const DEG = Math.PI / 180;
renderer.setAnimationLoop(() => {
  const p = move.progress;
  const z = DOLLY_FROM + (DOLLY_TO - DOLLY_FROM) * p;
  camera.position.set(0, CAM_HEIGHT, z);
  camera.lookAt(0, 2.4, z - LOOK_AHEAD);
  camera.rotateZ(-ROLL_MAX * DEG * p);
  ring.rotation.z = p * 0.9;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
