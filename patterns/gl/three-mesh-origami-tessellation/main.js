/**
 * Miura-ori fold.
 *
 * The sheet is a grid of parallelogram cells whose rows alternate an x-shear; folding
 * rotates every row-to-row segment by ±θ (alternating), which corrugates the sheet in z
 * while every cell keeps its exact side lengths — a rigid fold driven by the single angle
 * θ. The mesh is triangulated along one consistent diagonal and the crease network is
 * redrawn each frame as line segments over the paper.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 44;
const ROWS = 30;
const CELL_W = 0.42;
const CELL_H = 0.34;
const SHEAR = CELL_W * 0.5; // alternating row offset that makes the herringbone
const THETA_MAX = 1.0; // fully folded angle, radians (~57°)
const PERIOD = 9; // seconds per fold-and-open cycle
const LINE_OPACITY_MIN = 0.22;
const LINE_OPACITY_MAX = 0.55;
const SWAY = 0.05; // amplitude of the slow yaw sway
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const foldReadout = document.querySelector('[data-fold]');
const stateEl = document.querySelector('[data-state]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0f1124');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// Camera elevation stays above THETA_MAX so both corrugation families stay visible —
// the herringbone never folds itself out of view.
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 17, 9.4);
camera.lookAt(0, -1.2, 0);

// The corrugation alternates facet normals toward +z and -z, so one dominant warm light
// from the front lights one family and leaves the other in shade; a faint cool fill from
// the back keeps the shaded facets from going black. Fills stay minimal so the stripes
// survive tone mapping.
const warm = new THREE.DirectionalLight(0xffe0b8, 1.9);
warm.position.set(1.5, 4, 12);
scene.add(warm);
const cool = new THREE.DirectionalLight(0x8f9bff, 0.5);
cool.position.set(-3, 3, -12);
scene.add(cool);
scene.add(new THREE.AmbientLight(0x39406b, 0.06));

const NX = COLS + 1;
const NY = ROWS + 1;
const midX = (COLS * CELL_W) / 2;

// Flat-pattern x per node (rows alternate the shear); y of a row only depends on j.
const flatX = new Float32Array(NX * NY);
for (let j = 0; j < NY; j++) {
  for (let i = 0; i < NX; i++) {
    flatX[j * NX + i] = i * CELL_W + (j % 2) * SHEAR - midX;
  }
}

const nodeCount = NX * NY;
const nodePos = new Float32Array(nodeCount * 3);

const sheetGeo = new THREE.BufferGeometry();
sheetGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
const indices = [];
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    const a = j * NX + i;
    const b = a + 1;
    const c = a + NX;
    const d = c + 1;
    // Winding points the flat-shaded normals up at the camera-visible side: three's
    // FLAT_SHADED path derives normals from screen derivatives without the DoubleSide
    // flip, so down-facing winding would light the whole sheet as if it faced away.
    indices.push(a, d, b, a, c, d);
  }
}
sheetGeo.setIndex(indices);
const sheet = new THREE.Mesh(
  sheetGeo,
  new THREE.MeshStandardMaterial({
    color: 0xb0aa9a,
    roughness: 0.62,
    metalness: 0.03,
    side: THREE.DoubleSide,
    flatShading: true,
    envMapIntensity: 0.05,
  })
);

// Crease network: horizontal creases, the alternating obliques, and the triangulation
// diagonals — rebuilt each frame from the same node positions.
const horizCount = COLS * (ROWS + 1);
const obliqueCount = NX * ROWS;
const diagCount = COLS * ROWS;
const segmentCount = horizCount + obliqueCount + diagCount;
const linePos = new Float32Array(segmentCount * 2 * 3);
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
const lineMat = new THREE.LineBasicMaterial({
  color: 0x3a3f6e,
  transparent: true,
  opacity: LINE_OPACITY_MIN,
});
const creases = new THREE.LineSegments(lineGeo, lineMat);

const group = new THREE.Group();
group.add(sheet, creases);
group.rotation.x = -0.08;
scene.add(group);

function writeNode(index, i, j, cosT, sinT) {
  const depth = ROWS * CELL_H * cosT;
  nodePos[index * 3] = flatX[index];
  nodePos[index * 3 + 1] = (j % 2) * CELL_H * sinT - (CELL_H * sinT) / 2;
  nodePos[index * 3 + 2] = j * CELL_H * cosT - depth / 2;
}

function fold(theta) {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  let n = 0;
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++, n++) writeNode(n, i, j, cosT, sinT);
  }
  sheetGeo.attributes.position.needsUpdate = true;

  let s = 0;
  const put = (nodeIndex) => {
    linePos[s++] = nodePos[nodeIndex * 3];
    linePos[s++] = nodePos[nodeIndex * 3 + 1];
    linePos[s++] = nodePos[nodeIndex * 3 + 2];
  };
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < COLS; i++) {
      put(j * NX + i);
      put(j * NX + i + 1);
    }
  }
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < NX; i++) {
      put(j * NX + i);
      put((j + 1) * NX + i);
    }
  }
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      put(j * NX + i);
      put((j + 1) * NX + i + 1);
    }
  }
  lineGeo.attributes.position.needsUpdate = true;
  lineMat.opacity = LINE_OPACITY_MIN + (LINE_OPACITY_MAX - LINE_OPACITY_MIN) * (theta / THETA_MAX);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm the shaders with one synchronous frame before the first capture.
fold(THETA_MAX * 0.4);
renderer.render(scene, camera);

let lastLabel = '';
renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  const phase = (2 * Math.PI * time) / PERIOD;
  const theta = THETA_MAX * (0.5 - 0.5 * Math.cos(phase));
  fold(theta);
  group.rotation.y = Math.sin(time * 0.2) * SWAY;
  const deg = Math.round(theta * (180 / Math.PI));
  const label = `${String(deg).padStart(3, '0')}°|${Math.sin(phase) >= 0 ? 'folding' : 'opening'}`;
  if (label !== lastLabel) {
    lastLabel = label;
    const [degText, state] = label.split('|');
    foldReadout.textContent = degText;
    stateEl.textContent = state;
  }
  renderer.render(scene, camera);
});
