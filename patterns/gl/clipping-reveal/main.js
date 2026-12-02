/**
 * Clipping-plane reveal. The renderer keeps one global clipping plane whose constant climbs
 * with the scroll: the solid vessel is discarded above the plane while a wireframe ghost of
 * the same geometry holds the full volume, and a scan ring rides the cut so the eye reads
 * exactly where the surface exists and where it is still only structure.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the reveal lags behind the scroll
const PLANE_LOW = -2.75; // plane constant at 0% — everything clipped away
const PLANE_HIGH = 2.75; // plane constant at 100% — everything shown
const GHOST_OPACITY = 0.12; // resting opacity of the wireframe ghost
const SCAN_COLOR = '#3fe8d4';
const PORCELAIN = '#dcd7cb';
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const planeEl = document.querySelector('[data-plane]');
const dotEl = document.querySelector('[data-dot]');
const phases = [...document.querySelectorAll('[data-phase]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.35, 7.8);

// The plane keeps everything below its constant: normal (0, -1, 0) + constant h means y <= h.
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), PLANE_LOW);

const PROFILE = [
  [0.02, -2.3],
  [0.4, -2.26],
  [0.72, -1.9],
  [0.92, -1.3],
  [0.78, -0.5],
  [0.9, 0.3],
  [1.2, 1.05],
  [1.32, 1.7],
  [1.04, 2.2],
  [0.64, 2.42],
  [0.72, 2.52],
];
const vesselGeometry = new THREE.LatheGeometry(
  PROFILE.map(([x, y]) => new THREE.Vector2(x, y)),
  96
);

const vesselMaterial = new THREE.MeshStandardMaterial({
  color: PORCELAIN,
  roughness: 0.5,
  metalness: 0.05,
  side: THREE.DoubleSide,
  clippingPlanes: [clipPlane],
});
const vessel = new THREE.Mesh(vesselGeometry, vesselMaterial);
scene.add(vessel);

const ghostMaterial = new THREE.MeshBasicMaterial({
  color: SCAN_COLOR,
  wireframe: true,
  transparent: true,
  opacity: GHOST_OPACITY,
  depthWrite: false,
});
const ghost = new THREE.Mesh(vesselGeometry, ghostMaterial);
scene.add(ghost);

// The scan ring rides the cut so the plane itself is visible on screen.
const scan = new THREE.Group();
const ringMaterial = new THREE.MeshBasicMaterial({
  color: SCAN_COLOR,
  transparent: true,
  opacity: 0.8,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const ring = new THREE.Mesh(new THREE.RingGeometry(2.28, 2.42, 96), ringMaterial);
ring.rotation.x = -Math.PI / 2;
const discMaterial = new THREE.MeshBasicMaterial({
  color: SCAN_COLOR,
  transparent: true,
  opacity: 0.06,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const disc = new THREE.Mesh(new THREE.CircleGeometry(2.28, 64), discMaterial);
disc.rotation.x = -Math.PI / 2;
scan.add(ring, disc);
scene.add(scan);

scene.add(new THREE.HemisphereLight(0x9fb4c8, 0x141a20, 0.9));
scene.add(new THREE.DirectionalLight(0xeaf6ff, 1.35).translateX(4).translateY(6).translateZ(5));
const rim = new THREE.PointLight(0x3fe8d4, 26, 22, 2);
rim.position.set(-5, 1, 4);
scene.add(rim);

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
      planeEl.textContent = (PLANE_LOW + (PLANE_HIGH - PLANE_LOW) * p).toFixed(2);
      gsap.set(fillEl, { scaleX: p });
      gsap.set(dotEl, { top: `${p * 100}%` });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

phases.forEach((phase, index) => {
  const stop = index / (phases.length - 1);
  const first = index === 0;
  const last = index === phases.length - 1;
  if (!first) {
    timeline.fromTo(phase, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out' }, stop - 0.1);
  } else {
    gsap.set(phase, { autoAlpha: 1 });
  }
  if (!last) timeline.to(phase, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, stop + 0.14);
});

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const h = PLANE_LOW + (PLANE_HIGH - PLANE_LOW) * state.p;
  clipPlane.constant = h;
  scan.position.y = h;
  const edge = Math.min(1, Math.max(0, Math.min(h - PLANE_LOW, PLANE_HIGH - h) / 0.3));
  ringMaterial.opacity = (0.68 + Math.sin(t * 5) * 0.14) * edge;
  discMaterial.opacity = 0.06 * edge;
  ghostMaterial.opacity = GHOST_OPACITY + Math.sin(t * 1.7) * 0.03;
  camera.position.x = Math.sin(t * 0.12) * 0.8;
  camera.position.y = 0.35 + Math.sin(t * 0.07) * 0.12;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
