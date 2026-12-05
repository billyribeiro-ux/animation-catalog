/**
 * 3D force-directed graph with live dragging.
 *
 * A small CPU solver relaxes the node cloud: pairwise repulsion, Hooke springs along the
 * edges, a weak centre pull, a pin spring holding the main hub near the origin, and a soft
 * noise field so an idle graph still breathes. Nodes render as one custom point cloud (per
 * point size and colour, additive), edges as a dynamic line segment buffer. Pressing near a
 * node grabs it: while the pointer moves, the node is pulled onto the ray's plane and the
 * solver keeps running, so the whole web follows the drag live and re-settles on release.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 64;
const HUB_COUNT = 5;
const REPULSION = 6.0; // repulsion constant, force = k / d²
const SPRING = 4.0; // Hooke stiffness along edges
const REST_LENGTH = 1.7;
const CENTER_PULL = 0.3; // acceleration toward the origin
const PIN_PULL = 2.0; // spring holding the main hub at the centre
const DAMPING = 0.9; // velocity retained per 60 Hz frame
const MAX_SPEED = 6;
const NOISE = 0.25; // idle drift acceleration
const GRAB_RADIUS = 80; // pixels in which a press finds a node
const ORBIT_SWING = 0.22; // camera yaw oscillation, radians
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const energyOut = document.querySelector('[data-energy]');
const stateOut = document.querySelector('[data-state]');
const edgesOut = document.querySelector('[data-edges]');
const grabbedOut = document.querySelector('[data-grabbed]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101216');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Nodes and categories.
const HUB_COLOR = new THREE.Color('#eef2f5');
const CATEGORY_COLORS = [new THREE.Color('#7fd4c1'), new THREE.Color('#e9a86c'), new THREE.Color('#9aa7ff')];
const positions = [];
const velocities = [];
const nodeColors = [];
const nodeSizes = [];
for (let i = 0; i < NODE_COUNT; i++) {
  const a = random() * Math.PI * 2;
  const r = 1.5 + random() * 2.5;
  positions.push(new THREE.Vector3(Math.cos(a) * r, (random() - 0.5) * 2.4, Math.sin(a) * r));
  velocities.push(new THREE.Vector3());
  const isHub = i < HUB_COUNT;
  nodeColors.push(isHub ? HUB_COLOR.clone() : CATEGORY_COLORS[i % 3].clone());
  nodeSizes.push(isHub ? 1.1 : 0.6 + random() * 0.22);
}

// Edges: every non-hub attaches to its nearest hub, plus extra cross links.
const edges = [];
const degree = new Array(NODE_COUNT).fill(0);
const link = (a, b) => {
  if (a === b) return;
  if (edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
  edges.push({ a, b });
  degree[a] += 1;
  degree[b] += 1;
};
for (let i = HUB_COUNT; i < NODE_COUNT; i++) {
  let best = 0;
  let bestD = Infinity;
  for (let h = 0; h < HUB_COUNT; h++) {
    const d = positions[i].distanceTo(positions[h]);
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  link(i, best);
}
for (let k = 0; k < 26; k++) link(Math.floor(random() * NODE_COUNT), Math.floor(random() * NODE_COUNT));
edgesOut.textContent = String(edges.length);

// Hub size follows degree.
for (let h = 0; h < HUB_COUNT; h++) nodeSizes[h] = 1.0 + Math.min(0.6, degree[h] * 0.07);

// Point cloud with per-point size and colour.
const pointGeometry = new THREE.BufferGeometry();
pointGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NODE_COUNT * 3), 3));
const pointColors = new Float32Array(NODE_COUNT * 3);
nodeColors.forEach((c, i) => pointColors.set([c.r, c.g, c.b], i * 3));
pointGeometry.setAttribute('aColor', new THREE.BufferAttribute(pointColors, 3));
pointGeometry.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(nodeSizes), 1));
const pointMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    attribute float aSize;
    attribute vec3 aColor;
    uniform float uTime;
    varying vec3 vColor;
    void main() {
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float twinkle = 0.9 + 0.12 * sin(uTime * 1.3 + position.x * 7.0 + position.y * 3.0);
      gl_PointSize = aSize * twinkle * (300.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float alpha = smoothstep(0.5, 0.04, d);
      vec3 col = vColor * (0.85 + 1.6 * (1.0 - d * 2.0));
      gl_FragColor = vec4(col * alpha, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const points = new THREE.Points(pointGeometry, pointMaterial);
points.frustumCulled = false;
scene.add(points);

// Edge lines.
const edgePositions = new Float32Array(edges.length * 2 * 3);
const edgeColors = new Float32Array(edges.length * 2 * 3);
const edgeGeometry = new THREE.BufferGeometry();
edgeGeometry.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
edgeGeometry.setAttribute('color', new THREE.BufferAttribute(edgeColors, 3));
const edgeLines = new THREE.LineSegments(
  edgeGeometry,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
);
edgeLines.frustumCulled = false;
scene.add(edgeLines);

// Grab ring marker.
function makeRingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = 'rgba(238, 242, 245, 0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(32, 32, 24, 0, Math.PI * 2);
  ctx.stroke();
  return new THREE.CanvasTexture(canvas);
}
const grabRing = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: makeRingTexture(), transparent: true, depthWrite: false })
);
grabRing.scale.setScalar(0.9);
grabRing.visible = false;
scene.add(grabRing);

// --- Solver -----------------------------------------------------------------------------------
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const edgeColor = new THREE.Color();
let grabbed = -1;
let orbitAmp = ORBIT_SWING;
let orbitHoldUntil = 0;
let simT = 0;

function step(dt) {
  const n = NODE_COUNT;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      tmp.copy(positions[j]).sub(positions[i]);
      const d = Math.max(0.45, tmp.length());
      const f = REPULSION / (d * d);
      tmp.normalize().multiplyScalar(f * dt);
      velocities[i].sub(tmp);
      velocities[j].add(tmp);
    }
  }
  for (const edge of edges) {
    tmp.copy(positions[edge.b]).sub(positions[edge.a]);
    const d = tmp.length() || 1e-4;
    const f = (SPRING * (d - REST_LENGTH) * dt) / d;
    tmp.multiplyScalar(f);
    velocities[edge.a].add(tmp);
    velocities[edge.b].sub(tmp);
  }
  for (let i = 0; i < n; i++) {
    const p = positions[i];
    velocities[i].addScaledVector(p, -CENTER_PULL * dt);
    if (i === 0) velocities[i].addScaledVector(p, -PIN_PULL * dt);
    velocities[i].x += Math.sin(simT * 0.7 + i * 2.1) * NOISE * dt;
    velocities[i].y += Math.sin(simT * 0.9 + i * 1.3) * NOISE * dt;
    velocities[i].z += Math.sin(simT * 0.8 + i * 3.3) * NOISE * dt;
    velocities[i].multiplyScalar(Math.pow(DAMPING, dt * 60));
    if (velocities[i].length() > MAX_SPEED) velocities[i].setLength(MAX_SPEED);
    if (i !== grabbed) p.addScaledVector(velocities[i], dt);
  }
}

function solverStep(dt) {
  const steps = dt > 1 / 50 ? 2 : 1;
  for (let s = 0; s < steps; s++) step(dt / steps);
}

// --- Pointer / drag ---------------------------------------------------------------------------
const pointerNdc = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const dragPlane = new THREE.Plane();
const dragPoint = new THREE.Vector3();
const camDir = new THREE.Vector3();

function pickNode(clientX, clientY) {
  let best = -1;
  let bestD = GRAB_RADIUS * GRAB_RADIUS;
  for (let i = 0; i < NODE_COUNT; i++) {
    tmp.copy(positions[i]).project(camera);
    if (tmp.z > 1) continue;
    const px = (tmp.x * 0.5 + 0.5) * window.innerWidth;
    const py = (-tmp.y * 0.5 + 0.5) * window.innerHeight;
    const d = (px - clientX) * (px - clientX) + (py - clientY) * (py - clientY);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

stage.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  grabbed = pickNode(event.clientX, event.clientY);
  if (grabbed >= 0) {
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.clone().negate(), positions[grabbed]);
    dragPoint.copy(positions[grabbed]);
    grabRing.visible = true;
    grabbedOut.textContent = `node ${String(grabbed).padStart(2, '0')}`;
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture is best-effort */
    }
  }
});

window.addEventListener('pointermove', (event) => {
  pointerNdc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
});

function release() {
  grabbed = -1;
  grabRing.visible = false;
  grabbedOut.textContent = '—';
  orbitHoldUntil = performance.now() / 1000 + 1.5;
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

// --- Frame loop -------------------------------------------------------------------------------
let meanSpeed = 0;

function updateBuffers(dt) {
  if (grabbed >= 0) {
    raycaster.setFromCamera(pointerNdc, camera);
    if (raycaster.ray.intersectPlane(dragPlane, tmp2)) {
      dragPoint.lerp(tmp2, 1 - Math.exp(-10 * dt));
    }
    const p = positions[grabbed];
    p.lerp(dragPoint, 1 - Math.exp(-9 * dt));
    velocities[grabbed].set(0, 0, 0);
    grabRing.position.copy(p);
  }

  const attr = pointGeometry.attributes.position;
  let speedSum = 0;
  for (let i = 0; i < NODE_COUNT; i++) {
    attr.setXYZ(i, positions[i].x, positions[i].y, positions[i].z);
    speedSum += velocities[i].length();
  }
  attr.needsUpdate = true;
  meanSpeed = speedSum / NODE_COUNT;

  const highlight = grabbed >= 0 ? HUB_COLOR.clone().multiplyScalar(0.9) : null;
  edges.forEach((edge, i) => {
    edgePositions.set([positions[edge.a].x, positions[edge.a].y, positions[edge.a].z, positions[edge.b].x, positions[edge.b].y, positions[edge.b].z], i * 6);
    for (const [node, offset] of [
      [edge.a, 0],
      [edge.b, 3],
    ]) {
      edgeColor.copy(nodeColors[node]).multiplyScalar(0.42);
      if (highlight && (node === grabbed || edge.a === grabbed || edge.b === grabbed)) {
        edgeColor.lerp(highlight, 0.85);
      }
      edgeColors[i * 6 + offset] = edgeColor.r;
      edgeColors[i * 6 + offset + 1] = edgeColor.g;
      edgeColors[i * 6 + offset + 2] = edgeColor.b;
    }
  });
  edgeGeometry.attributes.position.needsUpdate = true;
  edgeGeometry.attributes.color.needsUpdate = true;

  energyOut.textContent = meanSpeed.toFixed(3);
  stateOut.textContent =
    grabbed >= 0 ? 'dragging' : meanSpeed > 0.03 ? 'settling' : 'idle drift';
}

function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(1 / 30, now - last);
  last = now;
  simT += dt;
  solverStep(dt);
  updateBuffers(dt);

  const targetAmp = grabbed >= 0 || now < orbitHoldUntil ? 0 : ORBIT_SWING;
  orbitAmp += (targetAmp - orbitAmp) * Math.min(1, dt * 2.5);
  const yaw = Math.sin(simT * 0.08) * orbitAmp;
  camera.position.set(Math.sin(yaw) * 11, 3.2, Math.cos(yaw) * 11);
  camera.lookAt(0, 0, 0);

  pointMaterial.uniforms.uTime.value = simT;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// Let the graph pre-settle a little so the page opens mid-jostle rather than a sphere of points.
for (let i = 0; i < 90; i++) solverStep(1 / 60);
updateBuffers(1 / 60);
renderer.render(scene, camera);

let last = performance.now() / 1000;
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
