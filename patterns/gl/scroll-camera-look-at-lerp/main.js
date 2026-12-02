/**
 * Look-at target easing. The camera drifts along a gentle arc while its look-at target
 * eases from one subject to the next: each hand-off is a smoothstep between two focus
 * points, so framing arrives before the eye does. A DOM reticle is projected from the
 * 3D focus point every frame to make the travelling attention visible.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the gaze lags behind the scroll
const SUBJECTS = [
  { pos: [-6.2, 3.05, -0.5], tag: 'I' },
  { pos: [0, 3.5, -1.4], tag: 'II' },
  { pos: [6.2, 2.9, 0.3], tag: 'III' },
];
const CAMERA_ARC = [
  [-3.6, 3.2, 10.8],
  [0, 3.6, 9.6],
  [3.6, 3.2, 10.8],
];
const MARKER_HOT = '#b8451a'; // marker colour at full attention
const MARKER_DIM = '#b9b2a4'; // marker colour when ignored
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const reticle = document.querySelector('[data-reticle]');
const reticleLabel = document.querySelector('[data-reticle-label]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eeebE4');
scene.fog = new THREE.Fog('#eeebE4', 16, 40);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
let vw = window.innerWidth;
let vh = window.innerHeight;

// Studio: floor, cyclorama, lights.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(30, 48),
  new THREE.MeshStandardMaterial({ color: 0xe3ded2, roughness: 1, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 22),
  new THREE.MeshStandardMaterial({ color: 0xe7e2d6, roughness: 1, metalness: 0 })
);
backdrop.position.set(0, 11, -20);
scene.add(backdrop);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c4, 0.9));
scene.add(new THREE.DirectionalLight(0xfff2df, 1.4).translateX(8).translateY(12).translateZ(6));

// Soft contact shadows under the plinths.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 128;
shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const gradient = shadowCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
gradient.addColorStop(0, 'rgba(30, 26, 20, 0.4)');
gradient.addColorStop(1, 'rgba(30, 26, 20, 0)');
shadowCtx.fillStyle = gradient;
shadowCtx.fillRect(0, 0, 128, 128);
const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
const shadowGeo = new THREE.PlaneGeometry(4.4, 4.4);

// The three works on their plinths.
const plinthMat = new THREE.MeshStandardMaterial({ color: 0xdcd6ca, roughness: 0.9, metalness: 0 });
const plinths = [
  { x: -6.2, h: 2.2 },
  { x: 0, h: 2.6, z: -1.4 },
  { x: 6.2, h: 2.0, z: 0.3 },
];
plinths.forEach((p) => {
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, p.h, 1.5), plinthMat);
  plinth.position.set(p.x, p.h / 2, p.z || 0);
  scene.add(plinth);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(p.x, 0.015, p.z || 0);
  scene.add(shadow);
});

const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.72, 0.26, 180, 28),
  new THREE.MeshStandardMaterial({ color: 0x8a6a48, metalness: 0.9, roughness: 0.28 })
);
knot.position.set(-6.2, 3.05, -0.5);
scene.add(knot);

const icosa = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.9, 0),
  new THREE.MeshStandardMaterial({ color: 0x24344e, roughness: 0.35, metalness: 0.1, flatShading: true })
);
icosa.position.set(0, 3.5, -1.4);
scene.add(icosa);

const stack = new THREE.Group();
const clay = new THREE.MeshStandardMaterial({ color: 0xb4552e, roughness: 0.8, metalness: 0 });
[[0.95, 0], [0.78, 0.5], [0.6, 1.05]].forEach(([size, y]) => {
  const box = new THREE.Mesh(new THREE.BoxGeometry(size, 0.52, size), clay);
  box.position.y = y;
  stack.add(box);
});
stack.position.set(6.2, 2.38, 0.3);
scene.add(stack);

// Focus markers: a dim dot over each work that warms as the target approaches it.
const markers = SUBJECTS.map((subject) => {
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 12),
    new THREE.MeshBasicMaterial({ color: MARKER_DIM })
  );
  marker.position.set(subject.pos[0], subject.pos[1] + 1.15, subject.pos[2]);
  scene.add(marker);
  return marker;
});
const hot = new THREE.Color(MARKER_HOT);
const dim = new THREE.Color(MARKER_DIM);

const camPath = new THREE.CatmullRomCurve3(CAMERA_ARC.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');

// The technique: one eased target point, handed from subject to subject.
const pointA = new THREE.Vector3();
const pointB = new THREE.Vector3();
const focusPoint = (p, out) => {
  const scaled = p * (SUBJECTS.length - 1);
  const index = Math.min(SUBJECTS.length - 2, Math.floor(scaled));
  const local = scaled - index;
  const eased = local * local * (3 - 2 * local);
  pointA.fromArray(SUBJECTS[index].pos);
  pointB.fromArray(SUBJECTS[index + 1].pos);
  out.copy(pointA).lerp(pointB, eased);
};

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
      const gaze = Math.min(SUBJECTS.length, Math.max(1, Math.round(self.progress * (SUBJECTS.length - 1)) + 1));
      readout.textContent = `${['I', 'II', 'III'][gaze - 1]} / III`;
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
      { autoAlpha: 0, y: 22 },
      { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' },
      stop - 0.12
    );
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, y: -14, duration: 0.06, ease: 'power2.in' }, stop + 0.16);
});

const focus = new THREE.Vector3();
const projected = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = state.progress;
  camera.position.copy(camPath.getPointAt(p));
  focusPoint(p, focus);
  camera.lookAt(focus);

  const scaled = p * (SUBJECTS.length - 1);
  markers.forEach((marker, index) => {
    const weight = Math.max(0, 1 - Math.abs(scaled - index));
    marker.material.color.copy(dim).lerp(hot, weight);
    marker.scale.setScalar(0.8 + weight * 0.7);
  });

  // Project the focus point to screen space and park the reticle on it.
  projected.copy(focus).project(camera);
  if (projected.z < 1) {
    reticle.style.opacity = '1';
    const x = ((projected.x * 0.5 + 0.5) * vw).toFixed(1);
    const y = ((-projected.y * 0.5 + 0.5) * vh).toFixed(1);
    reticle.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  } else {
    reticle.style.opacity = '0';
  }
  const gaze = Math.min(SUBJECTS.length - 1, Math.max(0, Math.round(scaled)));
  reticleLabel.textContent = SUBJECTS[gaze].tag;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  vw = window.innerWidth;
  vh = window.innerHeight;
  camera.aspect = vw / vh;
  camera.updateProjectionMatrix();
  renderer.setSize(vw, vh);
});
