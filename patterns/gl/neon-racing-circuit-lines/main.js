/**
 * Neon racing circuit with racing light pulses.
 *
 * A closed Catmull-Rom spline defines the circuit. Sampling it gives two offset edge
 * curves, each extruded as a bright core tube inside a soft additive halo tube; dotted
 * centre lights and a start gate are placed on the same spline. Nine comets — a sprite
 * plus a gradient streak oriented along the tangent — race the loop, and the leader
 * carries a point light that sweeps the asphalt.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LAP_SECONDS = 6.5; // one full lap
const PULSES = 9; // comets on track
const EDGE_OFFSET = 0.85; // half track width, metres
const EDGE_SAMPLES = 220; // samples per offset edge curve
const HALO_OPACITY = 0.16; // strength of the tube halos
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const lapOut = document.querySelector('[data-lap]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07080c');
scene.fog = new THREE.FogExp2('#07080c', 0.02);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 90);

// Asphalt with a faint survey grid.
function gridTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c0d12';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(130,150,190,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(canvas);
}
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ map: gridTexture(), roughness: 0.9, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

// The circuit spline.
const control = [
  [-10.5, -3.5], [-7.5, -6.5], [-2, -7], [3.5, -6], [8, -3.8], [10.5, -0.5],
  [9, 3.2], [5, 5.6], [0.5, 4.6], [-2.5, 6.2], [-7, 6], [-10, 3],
];
const circuit = new THREE.CatmullRomCurve3(
  control.map(([x, z]) => new THREE.Vector3(x, 0.02, z)),
  true,
  'catmullrom',
  0.5
);

// Neon edges: a bright core tube inside a soft additive halo.
function neonTube(points, radius, color, halo) {
  const curve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(
    new THREE.TubeGeometry(curve, EDGE_SAMPLES, radius, 6, true),
    new THREE.MeshBasicMaterial({ color })
  ));
  if (halo) {
    group.add(new THREE.Mesh(
      new THREE.TubeGeometry(curve, EDGE_SAMPLES, radius * 3.2, 6, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: HALO_OPACITY,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ));
  }
  return group;
}

const buildEdge = (sign) => {
  const points = [];
  for (let i = 0; i < EDGE_SAMPLES; i++) {
    const u = i / EDGE_SAMPLES;
    const p = circuit.getPointAt(u);
    const t = circuit.getTangentAt(u);
    points.push(new THREE.Vector3(p.x - t.z * EDGE_OFFSET * sign, 0.05, p.z + t.x * EDGE_OFFSET * sign));
  }
  return points;
};

const cyan = '#6ff2ff';
scene.add(neonTube(buildEdge(1), 0.032, cyan, true));
scene.add(neonTube(buildEdge(-1), 0.032, cyan, true));

// Dotted centre line.
function dotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  gradient.addColorStop(0, 'rgba(255,150,235,1)');
  gradient.addColorStop(1, 'rgba(255,95,208,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
{
  const dots = [];
  for (let i = 0; i < 88; i++) {
    const p = circuit.getPointAt(i / 88);
    dots.push(p.x, 0.06, p.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dots), 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
    color: '#ff9aee',
    map: dotTexture(),
    size: 0.16,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })));
}

// Start gate: posts, beam and a checker strip, all placed from the spline at u = 0.
const p0 = circuit.getPointAt(0);
const t0 = circuit.getTangentAt(0);
const normal0 = new THREE.Vector3(-t0.z, 0, t0.x);
const alongAngle = Math.atan2(-t0.z, t0.x);
const acrossAngle = Math.atan2(-normal0.z, normal0.x);
{
  const postMat = new THREE.MeshBasicMaterial({ color: '#dff6ff' });
  for (const side of [1, -1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), postMat);
    post.position.set(p0.x + normal0.x * 1.05 * side, 0.85, p0.z + normal0.z * 1.05 * side);
    scene.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 0.09), postMat);
  beam.position.set(p0.x, 1.72, p0.z);
  beam.rotation.y = acrossAngle;
  scene.add(beam);

  const checker = document.createElement('canvas');
  checker.width = 128;
  checker.height = 32;
  const ctx = checker.getContext('2d');
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 4; y++) {
      ctx.fillStyle = (x + y) % 2 ? '#e8ecf2' : '#101216';
      ctx.fillRect(x * 8, y * 8, 8, 8);
    }
  }
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.5),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(checker) })
  );
  strip.rotation.x = -Math.PI / 2;
  strip.rotation.z = -alongAngle;
  strip.position.set(p0.x, 0.025, p0.z);
  scene.add(strip);
}

// Comets: a hot sprite and a flat gradient streak aligned to the tangent.
function glowTexture(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function streakTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 128, 0);
  gradient.addColorStop(0, 'rgba(255,196,107,0)');
  gradient.addColorStop(0.75, 'rgba(255,214,150,0.55)');
  gradient.addColorStop(1, 'rgba(255,240,210,1)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 16);
  return new THREE.CanvasTexture(canvas);
}

const streakGeo = new THREE.PlaneGeometry(1.5, 0.16);
streakGeo.rotateX(-Math.PI / 2);
const comets = [];
for (let i = 0; i < PULSES; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,244,220,1)', 'rgba(255,170,70,0)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  sprite.scale.setScalar(0.85);
  const streak = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({
    map: streakTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  scene.add(sprite, streak);
  comets.push({ sprite, streak });
}

const leadLight = new THREE.PointLight('#ffc46b', 26, 13, 2);
scene.add(leadLight);

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', layout);

const tangent = new THREE.Vector3();

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;
  const laps = seconds / LAP_SECONDS;

  for (let i = 0; i < PULSES; i++) {
    const u = (laps + i / PULSES) % 1;
    const p = circuit.getPointAt(u);
    circuit.getTangentAt(u, tangent);
    const comet = comets[i];
    comet.sprite.position.set(p.x, 0.3, p.z);
    comet.streak.position.set(p.x - tangent.x * 0.62, 0.14, p.z - tangent.z * 0.62);
    comet.streak.rotation.y = Math.atan2(-tangent.z, tangent.x);
    if (i === 0) leadLight.position.set(p.x, 0.9, p.z);
  }

  camera.position.set(1.4 + Math.sin(seconds * 0.06) * 1.3, 14, 16.5);
  camera.lookAt(0, 0, -0.6);

  const lap = Math.floor(laps) + 1;
  lapOut.textContent = String(lap);
  renderer.render(scene, camera);
});

// One synchronous frame so the first capture shows the lit circuit.
renderer.render(scene, camera);
