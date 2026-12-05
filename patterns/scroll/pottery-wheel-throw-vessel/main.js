/**
 * Potter's wheel: scroll progress turns the wheel and throws the vessel.
 * The clay profile is a pure function of progress — cone, open cylinder, pulled
 * walls, then the wire cut — so the page settles the instant scrolling stops.
 * Wheel spokes rotate with the same progress, which is what makes the spin read.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const TURNS = 4.5; // wheel revolutions across the full scroll
const STAGES = [
  [0.2, 'Centering'],
  [0.5, 'Opening'],
  [0.78, 'Pulling'],
  [0.88, 'Shaping'],
  [1.01, 'Wire cut'],
];
const WHEEL_R = 1.6;
const WHEEL_Y = -1.45;
const CLAY_X = 1.15; // wheel sits right of the copy column
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const stageEl = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17130f');
scene.fog = new THREE.FogExp2('#17130f', 0.055);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
const CAM_STOPS = [
  [5.4, 1.7, 7.6],
  [4.7, 1.1, 6.7],
  [5.7, 0.6, 7.9],
];
const AIM_STOPS = [
  [CLAY_X, -0.35, 0],
  [CLAY_X, 0.1, 0],
  [CLAY_X, 0.75, 0],
];

scene.add(new THREE.AmbientLight('#4a3d38', 0.9));
const key = new THREE.DirectionalLight('#ffe8cf', 1.5);
key.position.set(-6, 7, 6);
scene.add(key);
const rim = new THREE.PointLight('#ff7a3c', 26, 30, 2);
rim.position.set(6, 2.4, -4.5);
scene.add(rim);

// studio table + splash pan
const table = new THREE.Mesh(
  new THREE.BoxGeometry(26, 0.5, 14),
  new THREE.MeshStandardMaterial({ color: '#52341f', roughness: 0.82 }),
);
table.position.set(CLAY_X, -1.83, 0);
scene.add(table);

const wheelGroup = new THREE.Group();
wheelGroup.position.set(CLAY_X, WHEEL_Y, 0);
scene.add(wheelGroup);

const steel = new THREE.MeshStandardMaterial({ color: '#5d6167', metalness: 0.85, roughness: 0.35 });
const darkSteel = new THREE.MeshStandardMaterial({ color: '#33373c', metalness: 0.8, roughness: 0.5 });
const disc = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.14, 56), steel);
wheelGroup.add(disc);
const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 24), darkSteel);
wheelGroup.add(hub);
const rimRing = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.05, 0.035, 10, 64), darkSteel);
rimRing.rotation.x = Math.PI / 2;
rimRing.position.y = 0.07;
wheelGroup.add(rimRing);
for (let i = 0; i < 6; i++) {
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.024, 0.13), darkSteel);
  spoke.position.set(Math.cos((i * Math.PI) / 3) * 0.75, 0.082, Math.sin((i * Math.PI) / 3) * 0.75);
  spoke.rotation.y = -((i * Math.PI) / 3) + Math.PI / 2;
  wheelGroup.add(spoke);
}

// wet slip ring left on the wheel after the cut
const slip = new THREE.Mesh(
  new THREE.RingGeometry(0.62, 0.94, 48),
  new THREE.MeshStandardMaterial({ color: '#7d4f33', roughness: 0.35, transparent: true, opacity: 0 }),
);
slip.rotation.x = -Math.PI / 2;
slip.position.y = 0.081;
wheelGroup.add(slip);

// wet clay
const clayMat = new THREE.MeshPhysicalMaterial({
  color: '#b5805a',
  roughness: 0.52,
  clearcoat: 0.4,
  clearcoatRoughness: 0.42,
});
let clay = null;
let outerSpline = null;
let builtP = -1;

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// outer silhouette keys at normalised heights, morphing cone -> column -> vase
function outerKeys(p) {
  const openT = smooth(0.22, 0.52, p);
  const shapeT = smooth(0.52, 0.86, p);
  const base = lerp(1.08, 0.92, openT);
  const belly = base * lerp(1.0, 1.07, shapeT);
  const ys = [0, 0.1, 0.3, 0.52, 0.74, 0.9, 1];
  const cone = [1.08, 0.98, 0.72, 0.5, 0.32, 0.22, 0.16];
  const column = [0.92, 0.92, 0.91, 0.9, 0.885, 0.87, 0.84];
  const vase = [0.92, 0.9, 1.0, 0.94, 0.66, 0.46, 0.6];
  return ys.map((y, i) => {
    const col = lerp(cone[i], column[i], openT);
    return [lerp(col, vase[i], shapeT) * (i === 0 ? 1 : 1) * (i > 0 ? 1 : 1) * (i === 0 ? base / 0.92 : 1), y];
  });
}

function vaseProfile(p) {
  const h = lerp(0.7, 2.05, smooth(0.2, 0.82, p));
  const wall = lerp(0.24, 0.1, smooth(0.42, 0.8, p));
  const openT = smooth(0.22, 0.52, p);
  const pts = [new THREE.Vector3(0.012, 0, 0)];
  const splinePts = outerKeys(p).map(([r, yn]) => new THREE.Vector3(r, yn * h, 0));
  outerSpline = new THREE.CatmullRomCurve3(splinePts, false, 'centripetal');
  const outer = outerSpline.getPoints(24);
  const baseR = outer[0].x;
  pts.push(new THREE.Vector3(baseR * 0.94, 0, 0));
  outer.forEach((v) => pts.push(new THREE.Vector3(Math.max(0.02, v.x), v.y, 0)));
  const lip = outer[outer.length - 1];
  pts.push(new THREE.Vector3(Math.max(0.02, lip.x - wall * 0.7), lip.y + 0.015, 0));
  // inner wall down to the floor; the hollow deepens as the clay is opened
  const floorY = Math.max(wall * 1.25, h * (1 - openT) * 0.92);
  for (let i = 9; i >= 1; i--) {
    const yn = floorY / h + (i / 9) * (1 - floorY / h - 0.01);
    const sample = outerSpline.getPoint(Math.min(1, yn));
    pts.push(new THREE.Vector3(Math.max(0.02, sample.x - wall), sample.y, 0));
  }
  pts.push(new THREE.Vector3(0.012, floorY, 0));
  return pts;
}

function rebuildClay(p) {
  if (clay) {
    clay.geometry.dispose();
    wheelGroup.remove(clay);
  }
  const geo = new THREE.LatheGeometry(vaseProfile(p), 52);
  clay = new THREE.Mesh(geo, clayMat);
  clay.position.y = 0.08;
  wheelGroup.add(clay);
  builtP = p;
}

// outer radius at a world-space height, for the hands to track the wall
function radiusAt(yLocal) {
  if (!outerSpline) return 1;
  const h = lerp(0.7, 2.05, smooth(0.2, 0.82, builtP));
  const yn = Math.max(0, Math.min(1, yLocal / h));
  return outerSpline.getPoint(yn).x;
}

// hands: palm + fingers, one steadying the wall outside, one drawing a rib up inside
const skin = new THREE.MeshStandardMaterial({ color: '#c99a7d', roughness: 0.62, transparent: true, opacity: 0 });
function makeHand() {
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), skin);
  palm.scale.set(1.15, 0.5, 0.85);
  g.add(palm);
  for (let i = 0; i < 3; i++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 6, 12), skin);
    finger.position.set(-0.12 + i * 0.12, -0.22, 0.1);
    finger.rotation.x = 0.5;
    g.add(finger);
  }
  return g;
}
const handOut = makeHand();
const handRib = makeHand();
const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.5), new THREE.MeshStandardMaterial({ color: '#a8825a', roughness: 0.6, transparent: true, opacity: 0 }));
handRib.add(rib);
scene.add(handOut, handRib);

// cutting wire
const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 4.4, 6), new THREE.MeshStandardMaterial({ color: '#d8d4c8', roughness: 0.4, transparent: true, opacity: 0 }));
wire.rotation.x = Math.PI / 2;
wire.position.set(0, WHEEL_Y + 0.1, 0);
scene.add(wire);

let progress = -1;
let lastReadout = -1;

function update(p) {
  const spin = p * TURNS * Math.PI * 2;
  wheelGroup.rotation.y = spin;

  if (Math.abs(p - builtP) > 0.0015) rebuildClay(p);

  const h = lerp(0.7, 2.05, smooth(0.2, 0.82, p));
  const lift = 0.62 * smooth(0.9, 1, p);
  if (clay) clay.position.y = 0.08 + lift;

  slip.material.opacity = smooth(0.9, 0.985, p) * 0.9;

  // hands steady the wall while it rises, then withdraw before the cut
  const on = smooth(0.14, 0.24, p) * (1 - smooth(0.78, 0.88, p));
  skin.opacity = on;
  const reachOut = 1.6 - 1.05 * smooth(0.14, 0.3, p);
  const yOut = lerp(0.25, h * 0.62, smooth(0.24, 0.75, p));
  const rOut = radiusAt(yOut);
  handOut.position.set(CLAY_X + rOut + 0.22 + reachOut, WHEEL_Y + 0.12 + yOut + lift, 0.5);
  handOut.rotation.z = -0.5;
  const reachIn = 1.7 - 1.15 * smooth(0.3, 0.48, p);
  const yIn = lerp(0.12, h * 0.44, smooth(0.3, 0.75, p));
  const rIn = radiusAt(yIn);
  handRib.position.set(CLAY_X - rIn - 0.26 - reachIn, WHEEL_Y + 0.12 + yIn + lift, -0.35);
  handRib.rotation.z = 0.55;
  rib.material.opacity = on * 0.95;

  // wire sweeps under the base as the vessel lifts free
  const cut = smooth(0.87, 0.96, p);
  wire.material.opacity = cut * (1 - smooth(0.965, 0.995, p));
  wire.position.x = CLAY_X + lerp(2.4, -2.4, cut);
  wire.position.y = WHEEL_Y + 0.1 + lift * 0.55;

  // camera leans in as the pot grows, then settles back for the finished piece
  const camT = smooth(0.05, 0.55, p);
  const camB = smooth(0.55, 1, p);
  const a = 0, b = 1;
  const mix2 = (i) => lerp(lerp(CAM_STOPS[0][i], CAM_STOPS[1][i], camT), CAM_STOPS[2][i], camB);
  const aimMix = (i) => lerp(lerp(AIM_STOPS[0][i], AIM_STOPS[1][i], camT), AIM_STOPS[2][i], camB);
  camera.position.set(mix2(0), mix2(1), mix2(2));
  camera.lookAt(aimMix(0), aimMix(1), aimMix(2));

  const pct = Math.round(p * 100);
  if (pct !== lastReadout) {
    lastReadout = pct;
    readout.textContent = String(pct).padStart(3, '0');
    fillEl.style.transform = `scaleX(${p})`;
    stageEl.textContent = STAGES.find(([limit]) => p < limit)[1];
  }
}

function frame() {
  if (progress >= 0) update(progress);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', () => {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  progress = range > 0 ? window.scrollY / range : 0;
}, { passive: true });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.dispatchEvent(new Event('scroll'));
update(Math.max(0, progress));
frame();
