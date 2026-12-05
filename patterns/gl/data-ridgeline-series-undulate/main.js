/**
 * Ridgeline series (Joy Division plot).
 *
 * Twenty-six stacked time-series traces drawn as white lines over black fills. Each row is a
 * sum of gaussian bumps whose amplitude is modulated by a travelling wave, so the stack
 * undulates on its own. Scroll progress shears the rows horizontally, row by row — the back
 * rows drift one way, the front rows the other — and adds energy to the wave. Every row is
 * one line plus one black triangle strip that occludes the rows behind it, drawn in painter
 * order with depth testing off.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 26; // number of traces
const COLS = 170; // samples per trace
const X_LEFT = -7.5;
const X_RIGHT = 7.5;
const TOP_Y = 3.1; // y of the back (top) row
const ROW_GAP = 0.245; // vertical distance between rows
const AMP = 1.15; // vertical scale of the bumps
const SHEAR = 0.42; // world units of scroll shift at the outermost row
const WAVE_SPEED = 0.65; // travelling wave speed
const SCROLL_ENERGY = 2.5; // extra wave phase added at full scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const shearOut = document.querySelector('[data-shear]');
const clockOut = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#050505', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-8.2, 8.2, 4.6, -4.6, -10, 10);
camera.position.z = 5;

// Seeded random so the bumps are stable across reloads and resizes.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(197906);

// Per-row bump sets: the "signal content" of each trace.
const rows = [];
for (let i = 0; i < ROWS; i++) {
  const bumps = [];
  for (let b = 0; b < 4; b++) {
    bumps.push({ c: random() * COLS, w: 5 + random() * 11, a: 0.5 + random() * 0.6 });
  }
  rows.push({ bumps });
}

// One line + one occluding fill per row, in painter order (back rows first).
const lineGeometries = [];
const fillGeometries = [];
for (let i = 0; i < ROWS; i++) {
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COLS * 3), 3));
  const line = new THREE.Line(
    lineGeometry,
    new THREE.LineBasicMaterial({ color: 0xf4f2ec, depthTest: false, depthWrite: false })
  );
  line.renderOrder = i * 2 + 1;
  line.frustumCulled = false;
  scene.add(line);
  lineGeometries.push(lineGeometry);

  const fillGeometry = new THREE.BufferGeometry();
  fillGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COLS * 2 * 3), 3));
  const indices = [];
  for (let c = 0; c < COLS - 1; c++) {
    const t0 = c * 2;
    indices.push(t0, t0 + 1, t0 + 2, t0 + 1, t0 + 3, t0 + 2);
  }
  fillGeometry.setIndex(indices);
  const fill = new THREE.Mesh(
    fillGeometry,
    new THREE.MeshBasicMaterial({ color: 0x050505, depthTest: false, depthWrite: false })
  );
  fill.renderOrder = i * 2;
  fill.frustumCulled = false;
  scene.add(fill);
  fillGeometries.push(fillGeometry);
}

// Scroll progress, scrubbed directly onto a plain object.
const progress = { p: 0 };
gsap
  .timeline({
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate(self) {
        progress.p = self.progress;
      },
    },
  })
  .to(progress, { p: 1, ease: 'none', duration: 1 }, 0);

let time = 0;

function updateScene() {
  const halfRows = (ROWS - 1) / 2;
  for (let i = 0; i < ROWS; i++) {
    const row = rows[i];
    const y0 = TOP_Y - i * ROW_GAP;
    const shift = progress.p * (i - halfRows) * SHEAR;
    const phaseBoost = progress.p * SCROLL_ENERGY;
    const lineAttr = lineGeometries[i].attributes.position;
    const fillAttr = fillGeometries[i].attributes.position;
    const fillBottom = y0 - ROW_GAP * 1.06;
    for (let c = 0; c < COLS; c++) {
      let h = 0;
      for (const bump of row.bumps) {
        const d = (c - bump.c) / bump.w;
        h += bump.a * Math.exp(-(d * d));
      }
      const w = Math.sin(c * 0.055 - time * WAVE_SPEED + i * 0.38 + phaseBoost) * 0.5 + 0.5;
      h *= 0.18 + 0.95 * w * w;
      h += Math.sin(c * 0.9 + i * 2.1) * 0.01;
      const x = X_LEFT + ((X_RIGHT - X_LEFT) * c) / (COLS - 1) + shift;
      const y = y0 + h * AMP;
      lineAttr.setXYZ(c, x, y, 0);
      fillAttr.setXYZ(c * 2, x, y, 0);
      fillAttr.setXYZ(c * 2 + 1, x, fillBottom, 0);
    }
    lineAttr.needsUpdate = true;
    fillAttr.needsUpdate = true;
  }

  const shiftPx = Math.round(progress.p * halfRows * SHEAR * 80);
  shearOut.textContent = `+${String(shiftPx).padStart(3, '0')} px`;
  clockOut.textContent = `${time.toFixed(1).padStart(4, '0')} s`;
}

function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(1 / 30, now - last);
  last = now;
  time += dt;
  updateScene();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

updateScene();
renderer.render(scene, camera);

let last = performance.now() / 1000;
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});
