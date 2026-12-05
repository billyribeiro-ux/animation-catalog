/**
 * Neural net pulses.
 *
 * A four-layer perceptron drawn in 3D: every synapse between adjacent layers is an edge in one
 * additive line cloud, neurons are glow sprites. A click fires three input neurons; each fires
 * pulses down its outgoing edges, and every arrival flashes the target neuron and schedules a
 * few pulses onward, so the cascade ripples forward through the layers. The whole thing is a
 * small CPU simulation stepped with wall-clock dt and rendered as point/line buffers.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LAYERS = [6, 10, 8, 3]; // neurons per layer
const LAYER_X = [-5.2, -1.8, 1.8, 5.2]; // world x of each layer
const ROW_GAP = 0.62; // vertical spacing inside a layer
const PULSE_TIME = 0.34; // seconds to cross one synapse
const PULSE_TIME_JITTER = 0.15;
const FAN_OUT = 3; // pulses scheduled at each arrival (2..FAN_OUT)
const MAX_PULSES = 160;
const FLASH_DECAY = 2.6; // per second
const EDGE_DECAY = 3.2; // per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const pulsesOut = document.querySelector('[data-pulses]');
const runsOut = document.querySelector('[data-runs]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0e1a');
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 60);

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.3, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const glowMap = makeGlowTexture();

const TINTS = [
  new THREE.Color('#63d8e8'),
  new THREE.Color('#7fa3f0'),
  new THREE.Color('#9b8df2'),
  new THREE.Color('#f0a5d8'),
];
const WHITE = new THREE.Color('#eefcff');

// Neuron positions.
const nodePos = [];
const nodeLayer = [];
LAYERS.forEach((count, layer) => {
  for (let i = 0; i < count; i++) {
    nodePos.push(
      new THREE.Vector3(LAYER_X[layer], (i - (count - 1) / 2) * ROW_GAP, Math.sin(i * 1.7 + layer * 2.3) * 0.5)
    );
    nodeLayer.push(layer);
  }
});
const NODE_COUNT = nodePos.length;

// Edges: every synapse between adjacent layers.
const EDGES = [];
const edgeMap = new Map();
const outgoing = new Map();
for (let layer = 0; layer < LAYERS.length - 1; layer++) {
  const startA = LAYERS.slice(0, layer).reduce((a, b) => a + b, 0);
  const startB = LAYERS.slice(0, layer + 1).reduce((a, b) => a + b, 0);
  for (let a = 0; a < LAYERS[layer]; a++) {
    for (let b = 0; b < LAYERS[layer + 1]; b++) {
      const ga = startA + a;
      const gb = startB + b;
      edgeMap.set(`${ga}-${gb}`, EDGES.length);
      if (!outgoing.has(ga)) outgoing.set(ga, []);
      outgoing.get(ga).push(EDGES.length);
      EDGES.push({ a: ga, b: gb, layer });
    }
  }
}
const EDGE_COUNT = EDGES.length;

// Edge lines.
const edgePositions = new Float32Array(EDGE_COUNT * 2 * 3);
const edgeColors = new Float32Array(EDGE_COUNT * 2 * 3);
EDGES.forEach((edge, i) => {
  edgePositions.set([nodePos[edge.a].x, nodePos[edge.a].y, nodePos[edge.a].z, nodePos[edge.b].x, nodePos[edge.b].y, nodePos[edge.b].z], i * 6);
});
const edgeGeometry = new THREE.BufferGeometry();
edgeGeometry.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
edgeGeometry.setAttribute('color', new THREE.BufferAttribute(edgeColors, 3));
const edgeLines = new THREE.LineSegments(
  edgeGeometry,
  new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
);
scene.add(edgeLines);

// Neuron points.
const nodeColors = new Float32Array(NODE_COUNT * 3);
const nodeGeometry = new THREE.BufferGeometry();
nodeGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nodePos.flatMap((p) => [p.x, p.y, p.z])), 3));
nodeGeometry.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3));
scene.add(
  new THREE.Points(
    nodeGeometry,
    new THREE.PointsMaterial({
      size: 0.5,
      map: glowMap,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  )
);

// Pulse points (a small pool, parked off-screen when unused).
const pulsePositions = new Float32Array(MAX_PULSES * 3).fill(-999);
const pulseGeometry = new THREE.BufferGeometry();
pulseGeometry.setAttribute('position', new THREE.BufferAttribute(pulsePositions, 3));
scene.add(
  new THREE.Points(
    pulseGeometry,
    new THREE.PointsMaterial({
      size: 0.34,
      map: glowMap,
      color: 0xd8f6ff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  )
);

// --- Simulation -------------------------------------------------------------------------------
const nodeFlash = new Float32Array(NODE_COUNT);
const nodePhase = new Float32Array(NODE_COUNT).map(() => Math.random() * Math.PI * 2);
const edgeGlow = new Float32Array(EDGE_COUNT);
const pulses = [];
let pending = [];
let simT = 0;
let runs = 0;

function pickDistinct(count, k) {
  const chosen = [];
  while (chosen.length < k && chosen.length < count) {
    const r = Math.floor(Math.random() * count);
    if (!chosen.includes(r)) chosen.push(r);
  }
  return chosen;
}

function fire() {
  runs += 1;
  for (const local of pickDistinct(LAYERS[0], 3)) {
    const global = local; // layer 0 starts at index 0
    nodeFlash[global] = 1.5;
    for (const eIdx of outgoing.get(global) || []) {
      pending.push({ at: simT + Math.random() * 0.15, edge: eIdx });
    }
  }
}

function spawnPulse(edgeIndex) {
  if (pulses.length >= MAX_PULSES) return;
  pulses.push({ edge: edgeIndex, t: 0, dur: PULSE_TIME + Math.random() * PULSE_TIME_JITTER });
  edgeGlow[edgeIndex] = 1;
}

function arrive(pulse) {
  const edge = EDGES[pulse.edge];
  nodeFlash[edge.b] = Math.min(1.7, nodeFlash[edge.b] + 1.1);
  const layer = nodeLayer[edge.b];
  if (layer < LAYERS.length - 1) {
    for (const local of pickDistinct(LAYERS[layer + 1], 2 + Math.floor(Math.random() * (FAN_OUT - 1)))) {
      const global = LAYERS.slice(0, layer + 1).reduce((a, b) => a + b, 0) + local;
      const eIdx = edgeMap.get(`${edge.b}-${global}`);
      if (eIdx !== undefined) pending.push({ at: simT + 0.04 + Math.random() * 0.12, edge: eIdx });
    }
  }
}

const tmpColor = new THREE.Color();

function updateSimulation(dt) {
  for (let i = pending.length - 1; i >= 0; i--) {
    if (pending[i].at <= simT) {
      spawnPulse(pending[i].edge);
      pending.splice(i, 1);
    }
  }
  for (let i = pulses.length - 1; i >= 0; i--) {
    const p = pulses[i];
    p.t += dt / p.dur;
    if (p.t >= 1) {
      arrive(p);
      pulses.splice(i, 1);
    }
  }
  for (let i = 0; i < NODE_COUNT; i++) nodeFlash[i] *= Math.exp(-FLASH_DECAY * dt);
  for (let i = 0; i < EDGE_COUNT; i++) edgeGlow[i] *= Math.exp(-EDGE_DECAY * dt);

  // Neuron colours: a slow breathing base plus arrival flashes.
  for (let i = 0; i < NODE_COUNT; i++) {
    const intensity = 0.3 + 0.12 * Math.sin(simT * 0.9 + nodePhase[i]) + nodeFlash[i];
    tmpColor.copy(TINTS[nodeLayer[i]]).multiplyScalar(intensity);
    tmpColor.lerp(WHITE, Math.min(1, nodeFlash[i]));
    nodeColors[i * 3] = tmpColor.r;
    nodeColors[i * 3 + 1] = tmpColor.g;
    nodeColors[i * 3 + 2] = tmpColor.b;
  }
  nodeGeometry.attributes.color.needsUpdate = true;

  // Edge colours brighten while a pulse travels them.
  EDGES.forEach((edge, i) => {
    const g = edgeGlow[i];
    tmpColor.copy(TINTS[edge.layer]).multiplyScalar(0.07);
    tmpColor.lerp(TINTS[edge.layer].clone().multiplyScalar(0.5), Math.min(1, g));
    edgeColors[i * 6] = tmpColor.r;
    edgeColors[i * 6 + 1] = tmpColor.g;
    edgeColors[i * 6 + 2] = tmpColor.b;
    edgeColors[i * 6 + 3] = tmpColor.r;
    edgeColors[i * 6 + 4] = tmpColor.g;
    edgeColors[i * 6 + 5] = tmpColor.b;
  });
  edgeGeometry.attributes.color.needsUpdate = true;

  // Pulse positions along their synapses.
  for (let i = 0; i < MAX_PULSES; i++) {
    if (i < pulses.length) {
      const p = pulses[i];
      const edge = EDGES[p.edge];
      const e = p.t * p.t * (3 - 2 * p.t);
      pulsePositions[i * 3] = nodePos[edge.a].x + (nodePos[edge.b].x - nodePos[edge.a].x) * e;
      pulsePositions[i * 3 + 1] = nodePos[edge.a].y + (nodePos[edge.b].y - nodePos[edge.a].y) * e;
      pulsePositions[i * 3 + 2] = nodePos[edge.a].z + (nodePos[edge.b].z - nodePos[edge.a].z) * e;
    } else {
      pulsePositions[i * 3 + 1] = -999;
    }
  }
  pulseGeometry.attributes.position.needsUpdate = true;

  pulsesOut.textContent = String(pulses.length);
  runsOut.textContent = String(runs).padStart(3, '0');
}

fire();

function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(1 / 30, now - last);
  last = now;
  simT += dt;
  updateSimulation(dt);
  camera.position.set(Math.sin(simT * 0.12) * 0.5, 0.2 + Math.sin(simT * 0.09) * 0.15, 8.8);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

updateSimulation(1 / 60);
renderer.render(scene, camera);

let last = performance.now() / 1000;
requestAnimationFrame(frame);

document.querySelector('.fire').addEventListener('click', fire);
renderer.domElement.addEventListener('pointerdown', fire);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
