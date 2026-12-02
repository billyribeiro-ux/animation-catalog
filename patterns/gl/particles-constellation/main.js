/**
 * A constellation that draws itself: bright nodes drift slowly and link to every neighbour
 * inside a radius with lines that fade over distance, while the pointer joins as an extra,
 * warmer node the nearby stars reach toward. Background stars twinkle on the GPU; the nodes
 * and their lines are rebuilt every frame on the CPU.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 1600; // background stars, GPU-driven
const NODE_COUNT = 120; // bright constellation nodes, CPU-driven
const LINK_RADIUS = 2.7; // how close two nodes must be to link
const POINTER_RADIUS = 3.6; // how close a node must be to the pointer to link
const DRIFT_SPEED = 0.22; // max node drift, units per second
const MAX_LINKS = 620; // line segment budget per frame
const STAR_TINT = '#bfd9ff';
const WARM_TINT = '#ffd9a8';
const POINTER_PLANE_Z = 0; // depth the pointer is projected onto
// ---------------------------------------------------------------------------------------------

let seed = 55;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');
const linksEl = document.querySelector('[data-links]');
const nearEl = document.querySelector('[data-near]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070d');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 13);

// Faint nebulas behind the stars for depth.
const nebulaCanvas = document.createElement('canvas');
nebulaCanvas.width = 256;
nebulaCanvas.height = 256;
const nebulaCtx = nebulaCanvas.getContext('2d');
const nebulaGrad = nebulaCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
nebulaGrad.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
nebulaGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
nebulaCtx.fillStyle = nebulaGrad;
nebulaCtx.fillRect(0, 0, 256, 256);
const nebulaTexture = new THREE.CanvasTexture(nebulaCanvas);
[
  { color: '#26305a', opacity: 0.5, x: 5, y: -3, z: -24, s: 42 },
  { color: '#3a2a5e', opacity: 0.4, x: -7, y: 3, z: -28, s: 34 },
].forEach((n) => {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: nebulaTexture,
      color: n.color,
      transparent: true,
      opacity: n.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sprite.position.set(n.x, n.y, n.z);
  sprite.scale.set(n.s, n.s, 1);
  scene.add(sprite);
});

// One shared star shader: per-point colour, GPU drift and twinkle. Nodes set aDrift to zero
// and move on the CPU instead, so their positions can feed the line builder.
const starVertex = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  attribute vec3 aDrift;
  attribute vec3 aFreq;
  attribute vec3 aPhase;
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  varying float vBright;
  varying float vFog;
  void main() {
    vColor = aColor;
    vec3 p = position + sin(uTime * aFreq + aPhase) * aDrift;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float twinkle = 0.62 + 0.38 * sin(uTime * aFreq.z * 2.1 + aPhase.z * 5.0);
    vBright = twinkle;
    float viewDist = max(1.0, -mvPosition.z);
    vFog = exp(-max(0.0, viewDist - 8.0) * 0.05);
    gl_PointSize = aSize * (0.7 + twinkle * 0.6) * uScale / viewDist;
    gl_Position = projectionMatrix * mvPosition;
  }
`;
const starFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vBright;
  varying float vFog;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float a = exp(-d * d * 3.6) * vBright * vFog;
    gl_FragColor = vec4(vColor, a);
  }
`;
const makeStarMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader: starVertex,
    fragmentShader: starFragment,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
const starMaterials = [];

// Background stars.
const bgMaterial = makeStarMaterial();
starMaterials.push(bgMaterial);
{
  const positions = new Float32Array(STAR_COUNT * 3);
  const drift = new Float32Array(STAR_COUNT * 3);
  const freq = new Float32Array(STAR_COUNT * 3);
  const phase = new Float32Array(STAR_COUNT * 3);
  const color = new Float32Array(STAR_COUNT * 3);
  const size = new Float32Array(STAR_COUNT);
  const tint = new THREE.Color(STAR_TINT);
  for (let i = 0; i < STAR_COUNT; i++) {
    const v = i * 3;
    positions[v] = (random() - 0.5) * 32;
    positions[v + 1] = (random() - 0.5) * 16;
    positions[v + 2] = -8 + random() * 12;
    drift[v] = 0.12 + random() * 0.18;
    drift[v + 1] = 0.1 + random() * 0.14;
    drift[v + 2] = 0;
    freq[v] = 0.1 + random() * 0.3;
    freq[v + 1] = 0.1 + random() * 0.3;
    freq[v + 2] = 0.5 + random() * 2.0;
    phase[v] = random() * Math.PI * 2;
    phase[v + 1] = random() * Math.PI * 2;
    phase[v + 2] = random() * Math.PI * 2;
    tint.toArray(color, v);
    size[i] = 0.05 + random() * 0.09;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aDrift', new THREE.BufferAttribute(drift, 3));
  geometry.setAttribute('aFreq', new THREE.BufferAttribute(freq, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const stars = new THREE.Points(geometry, bgMaterial);
  stars.frustumCulled = false;
  scene.add(stars);
}

// Constellation nodes: positions live in one array shared with the geometry and the lines.
const nodePos = new Float32Array(NODE_COUNT * 3);
const nodeVel = new Float32Array(NODE_COUNT * 3);
const nodeFreq = new Float32Array(NODE_COUNT);
const nodePhase = new Float32Array(NODE_COUNT);
const nodeR = new Float32Array(NODE_COUNT);
const nodeG = new Float32Array(NODE_COUNT);
const nodeB = new Float32Array(NODE_COUNT);
const nodeBright = new Float32Array(NODE_COUNT);
const BOUND_X = 13;
const BOUND_Y = 6.5;
const BOUND_Z_LO = -6;
const BOUND_Z_HI = 3;
const iceTint = new THREE.Color(STAR_TINT);
const warmTint = new THREE.Color(WARM_TINT);
const nodeMaterial = makeStarMaterial();
starMaterials.push(nodeMaterial);
{
  const drift = new Float32Array(NODE_COUNT * 3);
  const freq = new Float32Array(NODE_COUNT * 3);
  const phase = new Float32Array(NODE_COUNT * 3);
  const color = new Float32Array(NODE_COUNT * 3);
  const size = new Float32Array(NODE_COUNT);
  for (let i = 0; i < NODE_COUNT; i++) {
    const v = i * 3;
    nodePos[v] = (random() - 0.5) * 2 * BOUND_X;
    nodePos[v + 1] = (random() - 0.5) * 2 * BOUND_Y;
    nodePos[v + 2] = BOUND_Z_LO + random() * (BOUND_Z_HI - BOUND_Z_LO);
    const angle = random() * Math.PI * 2;
    const speed = 0.08 + random() * (DRIFT_SPEED - 0.08);
    nodeVel[v] = Math.cos(angle) * speed;
    nodeVel[v + 1] = Math.sin(angle) * speed;
    nodeVel[v + 2] = (random() - 0.5) * speed * 0.6;
    nodeFreq[i] = 0.8 + random() * 1.2;
    nodePhase[i] = random() * Math.PI * 2;
    freq[v] = 0;
    freq[v + 1] = 0;
    freq[v + 2] = nodeFreq[i];
    phase[v] = 0;
    phase[v + 1] = 0;
    phase[v + 2] = nodePhase[i];
    const warm = random() < 0.12;
    const c = warm ? warmTint : iceTint;
    nodeR[i] = c.r;
    nodeG[i] = c.g;
    nodeB[i] = c.b;
    color[v] = c.r;
    color[v + 1] = c.g;
    color[v + 2] = c.b;
    size[i] = 0.16 + random() * 0.1;
  }
  const nodeGeometry = new THREE.BufferGeometry();
  nodeGeometry.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
  nodeGeometry.setAttribute('aDrift', new THREE.BufferAttribute(drift, 3));
  nodeGeometry.setAttribute('aFreq', new THREE.BufferAttribute(freq, 3));
  nodeGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 3));
  nodeGeometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  nodeGeometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const nodes = new THREE.Points(nodeGeometry, nodeMaterial);
  nodes.frustumCulled = false;
  scene.add(nodes);
}

// Lines between neighbours, rebuilt every frame.
const linePositions = new Float32Array(MAX_LINKS * 6);
const lineColors = new Float32Array(MAX_LINKS * 6);
const lineGeometry = new THREE.BufferGeometry();
const linePositionAttr = new THREE.BufferAttribute(linePositions, 3);
const lineColorAttr = new THREE.BufferAttribute(lineColors, 3);
lineGeometry.setAttribute('position', linePositionAttr);
lineGeometry.setAttribute('color', lineColorAttr);
lineGeometry.setDrawRange(0, 0);
const lines = new THREE.LineSegments(
  lineGeometry,
  new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
lines.frustumCulled = false;
scene.add(lines);

// The pointer node: one bright warm star the field reaches toward.
const pointerMaterial = makeStarMaterial();
starMaterials.push(pointerMaterial);
const pointerPos = new Float32Array([0, 9999, 0]);
const pointerGeometry = new THREE.BufferGeometry();
{
  const warm = new THREE.Color(WARM_TINT);
  pointerGeometry.setAttribute('position', new THREE.BufferAttribute(pointerPos, 3));
  pointerGeometry.setAttribute('aDrift', new THREE.BufferAttribute(new Float32Array(3), 3));
  pointerGeometry.setAttribute('aFreq', new THREE.BufferAttribute(new Float32Array(3), 3));
  pointerGeometry.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(3), 3));
  pointerGeometry.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array([warm.r, warm.g, warm.b]), 3));
  pointerGeometry.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array([0.22]), 1));
  const pointerStar = new THREE.Points(pointerGeometry, pointerMaterial);
  pointerStar.frustumCulled = false;
  scene.add(pointerStar);
}

// Pointer tracking: NDC in, projected onto the plane the nodes live around.
let pointerX = 0;
let pointerY = 0;
let pointerActive = false;
window.addEventListener('pointermove', (event) => {
  pointerX = (event.clientX / window.innerWidth) * 2 - 1;
  pointerY = -(event.clientY / window.innerHeight) * 2 + 1;
  pointerActive = true;
});
const ray = new THREE.Vector3();
let pointerWX = 0;
let pointerWY = 0;
let targetWX = 0;
let targetWY = 0;
const projectPointer = () => {
  ray.set(pointerX, pointerY, 0.5).unproject(camera);
  ray.sub(camera.position).normalize();
  const dist = (POINTER_PLANE_Z - camera.position.z) / ray.z;
  targetWX = camera.position.x + ray.x * dist;
  targetWY = camera.position.y + ray.y * dist;
};

const updateNodes = (dt) => {
  for (let i = 0; i < NODE_COUNT; i++) {
    const v = i * 3;
    nodePos[v] += nodeVel[v] * dt;
    nodePos[v + 1] += nodeVel[v + 1] * dt;
    nodePos[v + 2] += nodeVel[v + 2] * dt;
    if (nodePos[v] > BOUND_X) { nodePos[v] = BOUND_X; nodeVel[v] *= -1; }
    else if (nodePos[v] < -BOUND_X) { nodePos[v] = -BOUND_X; nodeVel[v] *= -1; }
    if (nodePos[v + 1] > BOUND_Y) { nodePos[v + 1] = BOUND_Y; nodeVel[v + 1] *= -1; }
    else if (nodePos[v + 1] < -BOUND_Y) { nodePos[v + 1] = -BOUND_Y; nodeVel[v + 1] *= -1; }
    if (nodePos[v + 2] > BOUND_Z_HI) { nodePos[v + 2] = BOUND_Z_HI; nodeVel[v + 2] *= -1; }
    else if (nodePos[v + 2] < BOUND_Z_LO) { nodePos[v + 2] = BOUND_Z_LO; nodeVel[v + 2] *= -1; }
  }
};

const updateLines = () => {
  let count = 0;
  const cap = MAX_LINKS - 110;
  const r2 = LINK_RADIUS * LINK_RADIUS;
  for (let i = 0; i < NODE_COUNT && count < cap; i++) {
    for (let j = i + 1; j < NODE_COUNT && count < cap; j++) {
      const dx = nodePos[j * 3] - nodePos[i * 3];
      const dy = nodePos[j * 3 + 1] - nodePos[i * 3 + 1];
      const dz = nodePos[j * 3 + 2] - nodePos[i * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2);
      const c = (1 - d / LINK_RADIUS) * 0.4 * ((nodeBright[i] + nodeBright[j]) * 0.5);
      const b = count * 6;
      linePositions[b] = nodePos[i * 3];
      linePositions[b + 1] = nodePos[i * 3 + 1];
      linePositions[b + 2] = nodePos[i * 3 + 2];
      linePositions[b + 3] = nodePos[j * 3];
      linePositions[b + 4] = nodePos[j * 3 + 1];
      linePositions[b + 5] = nodePos[j * 3 + 2];
      lineColors[b] = nodeR[i] * c;
      lineColors[b + 1] = nodeG[i] * c;
      lineColors[b + 2] = nodeB[i] * c;
      lineColors[b + 3] = nodeR[j] * c;
      lineColors[b + 4] = nodeG[j] * c;
      lineColors[b + 5] = nodeB[j] * c;
      count++;
    }
  }
  let near = 0;
  if (pointerActive) {
    const pr2 = POINTER_RADIUS * POINTER_RADIUS;
    for (let i = 0; i < NODE_COUNT && count < MAX_LINKS; i++) {
      const dx = pointerWX - nodePos[i * 3];
      const dy = pointerWY - nodePos[i * 3 + 1];
      const dz = POINTER_PLANE_Z - nodePos[i * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > pr2) continue;
      const d = Math.sqrt(d2);
      const c = (1 - d / POINTER_RADIUS) * 0.9;
      const b = count * 6;
      linePositions[b] = pointerWX;
      linePositions[b + 1] = pointerWY;
      linePositions[b + 2] = POINTER_PLANE_Z;
      linePositions[b + 3] = nodePos[i * 3];
      linePositions[b + 4] = nodePos[i * 3 + 1];
      linePositions[b + 5] = nodePos[i * 3 + 2];
      lineColors[b] = 1.0 * c;
      lineColors[b + 1] = 0.85 * c;
      lineColors[b + 2] = 0.62 * c;
      lineColors[b + 3] = (nodeR[i] * 0.45 + 1.0 * 0.55) * c;
      lineColors[b + 4] = (nodeG[i] * 0.45 + 0.85 * 0.55) * c;
      lineColors[b + 5] = (nodeB[i] * 0.45 + 0.62 * 0.55) * c;
      count++;
      near++;
    }
  }
  lineGeometry.setDrawRange(0, count * 2);
  linePositionAttr.needsUpdate = true;
  lineColorAttr.needsUpdate = true;
  linksEl.textContent = String(count);
  nearEl.textContent = String(near);
};

const setScale = () => {
  const value = window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5) * 0.9;
  starMaterials.forEach((material) => {
    material.uniforms.uScale.value = value;
  });
};
setScale();

let lastMs = 0;
renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (timeMs - lastMs) / 1000));
  lastMs = timeMs;
  starMaterials.forEach((material) => {
    material.uniforms.uTime.value = t;
  });
  for (let i = 0; i < NODE_COUNT; i++) {
    nodeBright[i] = 0.75 + 0.25 * Math.sin(t * nodeFreq[i] * 2.1 + nodePhase[i] * 5.0);
  }
  updateNodes(dt);
  if (pointerActive) {
    projectPointer();
    const k = Math.min(1, dt * 9);
    pointerWX += (targetWX - pointerWX) * k;
    pointerWY += (targetWY - pointerWY) * k;
    pointerPos[0] = pointerWX;
    pointerPos[1] = pointerWY;
    pointerPos[2] = POINTER_PLANE_Z;
    pointerGeometry.attributes.position.needsUpdate = true;
  }
  updateLines();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScale();
});
