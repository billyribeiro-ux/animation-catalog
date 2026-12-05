/**
 * Knot untangle morph loop.
 *
 * Two closed curves — a harmonic tangle and a tilted circle — are sampled once at the same
 * parameter grid, so tube vertex i has exactly two homes. Each frame the CPU rebuilds the
 * tube: every ring eases between its homes through its own staggered window and bows outward
 * along a precomputed bulge direction mid-flight, then a parallel-transport frame (with seam
 * twist correction) sweeps the cross-sections so the surface stays smooth throughout.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 200; // ring count along the tube
const RADIAL = 12; // vertices around the tube
const TUBE_RADIUS = 0.16;
const HOLD_TANGLE = 1.4; // seconds the tangle holds before untangling
const HOLD_CIRCLE = 1.8; // seconds the circle holds before tangling again
const MORPH_TIME = 2.4; // seconds one untangle or retangle takes
const LAG = 0.22; // how far the morph staggers along the curve
const BULGE = 0.3; // mid-flight bow amplitude
const TILT = 0.35; // radians the final circle tilts out of plane
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

function tanglePoint(t, out) {
  out.set(
    2.1 * Math.sin(t) + 0.75 * Math.sin(3 * t + 1.2),
    1.25 * Math.sin(2 * t + 0.6) + 0.55 * Math.sin(4 * t + 2.1),
    1.6 * Math.cos(t) - 0.7 * Math.cos(3 * t),
  );
  return out;
}

function circlePoint(t, out) {
  const r = 1.55;
  out.set(r * Math.cos(t), r * Math.sin(t) * Math.sin(TILT), r * Math.sin(t) * Math.cos(TILT));
  return out;
}

const homesA = [];
const homesB = [];
const bulgeDir = [];
const bulgeAmt = [];
for (let i = 0; i < SEGMENTS; i++) {
  const t = (i / SEGMENTS) * TAU;
  homesA.push(tanglePoint(t, new THREE.Vector3()));
  homesB.push(circlePoint(t, new THREE.Vector3()));
  bulgeDir.push(
    new THREE.Vector3(Math.sin(i * 0.31 + 1.3), Math.cos(i * 0.24 + 0.4), Math.sin(i * 0.41 + 2.2)).normalize(),
  );
  bulgeAmt.push(BULGE * (0.7 + 0.3 * Math.sin(i * 0.17)));
}

const stage = document.querySelector('[data-stage]');
const stateEl = document.querySelector('[data-state]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efeae1');
scene.fog = new THREE.FogExp2('#efeae1', 0.03);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0.4, 0.3, 6.6);

scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a88d, 0.7));
scene.add(new THREE.DirectionalLight(0xfff0dc, 1.5).translateX(5).translateY(7).translateZ(4));

const tubeGeometry = new THREE.BufferGeometry();
tubeGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(new Float32Array(SEGMENTS * RADIAL * 3), 3).setUsage(THREE.DynamicDrawUsage),
);
const indices = [];
for (let i = 0; i < SEGMENTS; i++) {
  const i2 = (i + 1) % SEGMENTS;
  for (let j = 0; j < RADIAL; j++) {
    const j2 = (j + 1) % RADIAL;
    const a = i * RADIAL + j;
    const b = i * RADIAL + j2;
    const c = i2 * RADIAL + j;
    const d = i2 * RADIAL + j2;
    indices.push(a, c, b, b, c, d);
  }
}
tubeGeometry.setIndex(indices);
tubeGeometry.computeVertexNormals();

const tube = new THREE.Mesh(
  tubeGeometry,
  new THREE.MeshStandardMaterial({ color: 0x5a3d22, metalness: 1, roughness: 0.28, envMapIntensity: 1.1 }),
);
// The knot lives in a rig shifted right and sized down so the tangle never sweeps across the copy column.
const rig = new THREE.Group();
rig.add(tube);

const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      gl_FragColor = vec4(vec3(0.16, 0.13, 0.1), smoothstep(1.0, 0.1, d) * 0.28);
    }
  `,
});
const shadow = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), shadowMat);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -2.6;
rig.add(shadow);
rig.position.x = 1.55;
rig.scale.setScalar(0.8);
scene.add(rig);

// --- Morph and frames -------------------------------------------------------------------------
const centers = new Array(SEGMENTS)
  .fill(0)
  .map(() => new THREE.Vector3());
const tangents = new Array(SEGMENTS).fill(0).map(() => new THREE.Vector3());
const normals = new Array(SEGMENTS).fill(0).map(() => new THREE.Vector3());
const binormals = new Array(SEGMENTS).fill(0).map(() => new THREE.Vector3());
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function buildTube(progress) {
  // ring positions with staggered eased paths
  for (let i = 0; i < SEGMENTS; i++) {
    const local = Math.min(1, Math.max(0, (progress - i / SEGMENTS * LAG) / (1 - LAG)));
    const e = easeInOut(local);
    const c = centers[i];
    c.copy(homesA[i]).lerp(homesB[i], e);
    const bow = Math.sin(Math.PI * e) * bulgeAmt[i];
    c.addScaledVector(bulgeDir[i], bow);
  }
  // tangents
  for (let i = 0; i < SEGMENTS; i++) {
    const prev = centers[(i - 1 + SEGMENTS) % SEGMENTS];
    const next = centers[(i + 1) % SEGMENTS];
    tangents[i].subVectors(next, prev).normalize();
  }
  // parallel transport with a seeded start normal
  const n0 = normals[0].set(0, 1, 0).addScaledVector(tangents[0], -tangents[0].y).normalize();
  for (let i = 1; i < SEGMENTS; i++) {
    normals[i].copy(normals[i - 1]).addScaledVector(tangents[i], -normals[i - 1].dot(tangents[i])).normalize();
  }
  // distribute the seam twist so the closed loop stays continuous
  const closed = tmp.copy(n0).addScaledVector(tangents[0], -normals[SEGMENTS - 1].dot(tangents[0])).normalize();
  const sin = tmp2.crossVectors(normals[SEGMENTS - 1], closed).dot(tangents[SEGMENTS - 1]);
  const cos = normals[SEGMENTS - 1].dot(closed);
  const seam = Math.atan2(sin, cos);
  for (let i = 1; i < SEGMENTS; i++) {
    normals[i].applyAxisAngle(tangents[i], (seam * i) / SEGMENTS).normalize();
  }
  for (let i = 0; i < SEGMENTS; i++) {
    binormals[i].crossVectors(tangents[i], normals[i]);
  }
  // skin
  const posAttr = tubeGeometry.attributes.position;
  for (let i = 0; i < SEGMENTS; i++) {
    const n = normals[i];
    const b = binormals[i];
    const c = centers[i];
    for (let j = 0; j < RADIAL; j++) {
      const th = (j / RADIAL) * TAU;
      const k = (i * RADIAL + j) * 3;
      posAttr.array[k] = c.x + (n.x * Math.cos(th) + b.x * Math.sin(th)) * TUBE_RADIUS;
      posAttr.array[k + 1] = c.y + (n.y * Math.cos(th) + b.y * Math.sin(th)) * TUBE_RADIUS;
      posAttr.array[k + 2] = c.z + (n.z * Math.cos(th) + b.z * Math.sin(th)) * TUBE_RADIUS;
    }
  }
  posAttr.needsUpdate = true;
  tubeGeometry.computeVertexNormals();
}

// --- State machine ----------------------------------------------------------------------------
const CYCLE = HOLD_TANGLE + MORPH_TIME + HOLD_CIRCLE + MORPH_TIME;

function morphProgress(t) {
  let tau = t % CYCLE;
  if (tau < HOLD_TANGLE) return { value: 0, label: '3₁ · trefoil tangle' };
  tau -= HOLD_TANGLE;
  if (tau < MORPH_TIME) return { value: tau / MORPH_TIME, label: 'untangling' };
  tau -= MORPH_TIME;
  if (tau < HOLD_CIRCLE) return { value: 1, label: '0₁ · unknot · stable' };
  tau -= HOLD_CIRCLE;
  return { value: 1 - tau / MORPH_TIME, label: 'tangling again' };
}

let lastLabel = '';
let lastPct = -1;

const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();
  const { value, label } = morphProgress(t);
  buildTube(value);

  tube.rotation.set(Math.sin(t * 0.16) * 0.18, t * 0.18, 0);

  const pct = Math.round(value * 100);
  if (label !== lastLabel) {
    stateEl.textContent = label;
    lastLabel = label;
  }
  if (pct !== lastPct) {
    pctEl.textContent = String(pct).padStart(3, '0');
    lastPct = pct;
  }
  fillEl.style.transform = `scaleX(${value})`;

  camera.position.set(0.4 + Math.sin(t * 0.1) * 0.3, 0.3, 6.6);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

buildTube(0); // first frame synchronously
frame();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
