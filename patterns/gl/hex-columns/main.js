/**
 * Hex field: an instanced grid of hexagonal prisms whose heights form a radial wave.
 * Scroll scrubs the wave phase, so crests travel outward from the centre of the field
 * while column colour tracks height from pale clay to terracotta. The camera glides in
 * gently over the same progress.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2;      // seconds the wave lags behind the scroll
const COLS = 32;        // columns across
const ROWS = 19;        // rows deep
const HEX_R = 0.42;     // hexagon radius
const GAP = 1.14;       // breathing room between columns
const H_BASE = 0.55;    // resting column height
const H_AMP = 3.4;      // extra height at a wave crest
const WAVE_FREQ = 0.58; // how tightly the wave bends around the centre
const WAVE_LOOPS = 2.5; // crests that cross the field over the full scroll
const CAMERA_Y = [11.2, 8.4]; // eye height at the start and end of the scroll
const CAMERA_Z = [17.8, 13.4]; // camera distance at the start and end
const LOOK_AT = [0, 0.8, -3];
const FOV = 40;
const CLAY = '#ded3bd';       // column colour in the troughs
const TERRACOTTA = '#b4552a'; // column colour at the crests
const BG = '#ece6d9';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
// Fog and background are the same colour with no tone mapping, so the horizon is seamless.
scene.fog = new THREE.Fog(BG, 16, 48);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 140);

scene.add(new THREE.HemisphereLight(0xfff8ec, 0xd8c9ae, 0.9));
const sun = new THREE.DirectionalLight(0xffefd8, 0.9);
sun.position.set(8, 14, 6);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(70, 48),
  new THREE.MeshStandardMaterial({ color: '#e6dfce', roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

// The column field: one instanced hex prism per cell of a staggered honeycomb grid.
const STEP_X = HEX_R * Math.sqrt(3) * GAP;
const STEP_Z = HEX_R * 1.5 * GAP;
const TOTAL = COLS * ROWS;
const columns = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(HEX_R, HEX_R, 1, 6, 1),
  new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, flatShading: true }),
  TOTAL
);
const px = new Float32Array(TOTAL);
const pz = new Float32Array(TOTAL);
const pd = new Float32Array(TOTAL);
let cell = 0;
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const x = (col - (COLS - 1) / 2) * STEP_X + (row % 2 ? STEP_X / 2 : 0);
    const z = (row - (ROWS - 1) / 2) * STEP_Z;
    px[cell] = x;
    pz[cell] = z;
    pd[cell] = Math.hypot(x, z);
    cell++;
  }
}
const CLAY_C = new THREE.Color(CLAY);
const TERRA_C = new THREE.Color(TERRACOTTA);
const dummy = new THREE.Object3D();
const tint = new THREE.Color();
for (let i = 0; i < TOTAL; i++) {
  dummy.position.set(px[i], H_BASE / 2, pz[i]);
  dummy.scale.set(1, H_BASE, 1);
  dummy.updateMatrix();
  columns.setMatrixAt(i, dummy.matrix);
  columns.setColorAt(i, CLAY_C);
}
scene.add(columns);

// Scroll scrubs the wave phase. One tween of duration 1 so progress maps to the whole track.
const move = { progress: 0 };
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

renderer.setAnimationLoop(() => {
  const p = move.progress;
  for (let i = 0; i < TOTAL; i++) {
    const ring = Math.sin(pd[i] * WAVE_FREQ - p * Math.PI * 2 * WAVE_LOOPS);
    const cross = Math.sin(px[i] * 0.22 + p * 4.4) * 0.28;
    const h = H_BASE + H_AMP * (ring * 0.5 + 0.5) + cross * H_AMP * 0.3;
    dummy.position.set(px[i], h / 2, pz[i]);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    columns.setMatrixAt(i, dummy.matrix);
    tint.copy(CLAY_C).lerp(TERRA_C, Math.min(1, Math.max(0, (h - H_BASE) / H_AMP)));
    columns.setColorAt(i, tint);
  }
  columns.instanceMatrix.needsUpdate = true;
  columns.instanceColor.needsUpdate = true;
  camera.position.set(
    0,
    CAMERA_Y[0] + (CAMERA_Y[1] - CAMERA_Y[0]) * p,
    CAMERA_Z[0] + (CAMERA_Z[1] - CAMERA_Z[0]) * p
  );
  camera.lookAt(LOOK_AT[0], LOOK_AT[1], LOOK_AT[2]);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
