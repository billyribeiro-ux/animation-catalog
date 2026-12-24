/**
 * Sprite-stack slices rotate.
 *
 * 240 flat slice textures - cross-sections of a paper-cut lighthouse - are stacked as
 * horizontal planes. A pointer-driven camera orbits the stack, so the layers read as one
 * solid object seen from above-left, straight on, or below-right, while a fan of stacked
 * shadow slices sweeps across the slate sea beneath the tower.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 240;         // flat slices in the stack, packed flush so no view shows through
const TOWER_H = 3.62;       // world height of the stack
const SPIN_RATE = 0.11;     // rad/s the stack turns while at rest
const FOLLOW_TAU = 0.3;     // seconds the camera takes to settle on the pointer
const AZ_RANGE = 30;        // degrees of camera orbit either side of front
const EL_HIGH = 24;         // degrees above the tower mid at the idle pose
const EL_LOW = -10;         // degrees below it at the low pointer pose
const DIST_HI = 9.1;        // camera distance at the high pose, pulled back so the
const DIST_LO = 7.6;        // whole stack stays 24px inside the frame at every angle
const TARGET_X = -1.6;      // look-at x, keeps the tower right of the copy column
const SHADOW_REACH = 0.5;   // shadow offset per world unit of slice height
const SHADOW_SQUASH = 0.38; // squash of each shadow slice across the light
const SHADOW_DIR = new THREE.Vector2(0.85, 0.45).normalize();
const SEA = '#5e7285';
const PAPER = '#f3e9d6';
// ----------------------------------------------------------------------------------------------

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const tone = (hex, amt) => '#' + new THREE.Color(hex).offsetHSL(0, 0, amt).getHexString();

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAPER);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 90);

// --- the 240 slices ---------------------------------------------------------------------------
const TEX = 192;
const R_MAX = 0.9;
const DISC_PX = 88;

function sliceSpec(i) {
  const z = ((i + 0.5) / SLICES) * TOWER_H;
  let r;
  let fill;
  let kind = 'tower';
  if (z < 0.52) { kind = 'plinth'; r = 0.88 - 0.07 * z; fill = '#e7dcc3'; }
  else if (z < 1.15) { r = lerp(0.8, 0.72, (z - 0.52) / 0.63); fill = '#f1e6cf'; }
  else if (z < 1.55) { r = lerp(0.72, 0.665, (z - 1.15) / 0.4); fill = '#c3492e'; }
  else if (z < 1.95) { r = lerp(0.665, 0.61, (z - 1.55) / 0.4); fill = '#f1e6cf'; }
  else if (z < 2.35) { r = lerp(0.61, 0.555, (z - 1.95) / 0.4); fill = '#c3492e'; }
  else if (z < 2.62) { r = lerp(0.555, 0.52, (z - 2.35) / 0.27); fill = '#f1e6cf'; }
  else if (z < 2.86) { kind = 'gallery'; r = 0.62; fill = '#49555f'; }
  else if (z < 3.26) { kind = 'lantern'; r = 0.34; fill = '#f2cf82'; }
  else { kind = 'cap'; r = 0.42 * Math.cos(((z - 3.26) / 0.36) * (Math.PI / 2)); fill = '#b53d2a'; }
  return { z, r, fill, kind };
}

function drawSlice(spec) {
  const canvas = document.createElement('canvas');
  canvas.width = TEX;
  canvas.height = TEX;
  const g = canvas.getContext('2d');
  g.translate(TEX / 2, TEX / 2);
  const r = (spec.r / R_MAX) * DISC_PX;
  // paper-cut: nearly flat fill, a quiet rim, a hard cut edge
  const grad = g.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.2, 0, 0, r * 1.02);
  grad.addColorStop(0, tone(spec.fill, 0.035));
  grad.addColorStop(0.8, spec.fill);
  grad.addColorStop(1, tone(spec.fill, -0.06));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = tone(spec.fill, -0.12);
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(0, 0, r - 0.9, 0, Math.PI * 2);
  g.stroke();
  if (spec.kind === 'plinth' && spec.z < 0.5) {
    // arched door on the front face: a notch at the rim the stack carries up its lower slices
    g.fillStyle = '#453829';
    g.beginPath();
    g.arc(0, 0, r * 0.98, Math.PI / 2 - 0.24, Math.PI / 2 + 0.24);
    g.arc(0, 0, r * 0.45, Math.PI / 2 + 0.24, Math.PI / 2 - 0.24, true);
    g.closePath();
    g.fill();
  }
  if (spec.kind === 'lantern') {
    g.strokeStyle = '#414954';
    g.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4;
      g.beginPath();
      g.moveTo(-Math.cos(a) * r, -Math.sin(a) * r);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      g.stroke();
    }
  }
  return canvas;
}

const discGeo = new THREE.PlaneGeometry(1, 1);
const stack = new THREE.Group();
scene.add(stack);
const sliceMeshes = [];
const sliceZ = [];
const sliceR = [];
const shadowTint = new THREE.Color('#242c35');
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

for (let i = 0; i < SLICES; i++) {
  const spec = sliceSpec(i);
  const texCanvas = drawSlice(spec);
  const map = new THREE.CanvasTexture(texCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // no mipmaps: grazing views smear the mip chain into stray hairlines that poke
  // past the silhouette — point sampling keeps every disc edge inside its own disc
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  // the shadow keeps its own mipmapped copy so the fan stays smooth-edged
  const shadowMap = new THREE.CanvasTexture(texCanvas);
  shadowMap.colorSpace = THREE.SRGBColorSpace;
  // plane world size such that the drawn disc (88 px of 192) spans exactly 2r
  const size = (2 * spec.r * (TEX / 2)) / DISC_PX;
  const slice = new THREE.Mesh(
    discGeo,
    new THREE.MeshBasicMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide })
  );
  slice.rotation.x = -Math.PI / 2; // slices lie flat: the stack is read from above or below
  slice.scale.setScalar(size);
  slice.position.y = spec.z;
  stack.add(slice);
  sliceMeshes.push(slice);
  sliceZ.push(spec.z);
  sliceR.push(spec.r);

  // the stacked shadow: the same silhouette laid flat, squashed across the light,
  // stepped up so the translucent slices pile into one fan
  const shadow = new THREE.Mesh(
    discGeo,
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      color: shadowTint,
      transparent: true,
      opacity: 0.42 - 0.3 * (i / (SLICES - 1)),
      depthWrite: false,
    })
  );
  shadow.scale.set(size * 1.02, size * SHADOW_SQUASH, 1);
  shadow.rotation.set(-Math.PI / 2, 0, Math.atan2(-SHADOW_DIR.y, SHADOW_DIR.x));
  shadow.position.set(
    SHADOW_DIR.x * spec.z * SHADOW_REACH,
    0.045 + (i / (SLICES - 1)) * 0.148,
    SHADOW_DIR.y * spec.z * SHADOW_REACH
  );
  shadow.renderOrder = i;
  scene.add(shadow);
}

// solid core: the same silhouette lathed a hair inside the discs, so grazing camera
// angles never see sea or sky between two slices of the tower
const corePts = [new THREE.Vector2(sliceSpec(0).r * 0.995, 0)];
const coreCols = [new THREE.Color(sliceSpec(0).fill)];
for (let i = 0; i < SLICES; i++) {
  const spec = sliceSpec(i);
  corePts.push(new THREE.Vector2(spec.r * 0.995, spec.z));
  coreCols.push(new THREE.Color(spec.fill));
}
corePts.push(new THREE.Vector2(0.001, TOWER_H));
coreCols.push(new THREE.Color(sliceSpec(SLICES - 1).fill));
const coreGeo = new THREE.LatheGeometry(corePts, 48);
const corePointCount = corePts.length;
const coreColors = new Float32Array(coreGeo.attributes.position.count * 3);
for (let v = 0; v < coreGeo.attributes.position.count; v++) {
  const c = coreCols[v % corePointCount];
  coreColors[v * 3] = c.r;
  coreColors[v * 3 + 1] = c.g;
  coreColors[v * 3 + 2] = c.b;
}
coreGeo.setAttribute('color', new THREE.BufferAttribute(coreColors, 3));
stack.add(new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ vertexColors: true })));

// near eye level a flat disc projects to a sliver that reads as a stray hairline —
// it crosses the tower or its mip-smeared tips poke past the silhouette — so any
// slice whose projected disc runs thinner than ~8 px is skipped and the solid core
// alone carries the surface there
function updateSliceVisibility() {
  const pxPerWorld = (window.innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(pose.fov) * 0.5);
  const cx = camera.position.x;
  const cy = camera.position.y;
  const cz = camera.position.z;
  for (let i = 0; i < SLICES; i++) {
    const dy = sliceZ[i] - cy;
    const d = Math.sqrt(cx * cx + dy * dy + cz * cz);
    sliceMeshes[i].visible = ((2 * sliceR[i] * Math.abs(dy)) / d) * (pxPerWorld / d) >= 8;
  }
}

// --- paper-cut sea, islet and rocks -----------------------------------------------------------
const sea = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: SEA }));
sea.rotation.x = -Math.PI / 2;
scene.add(sea);

const slab = (r, color, y) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 28), new THREE.MeshBasicMaterial({ color }));
  m.position.y = y;
  scene.add(m);
  return m;
};
slab(1.35, '#8b8172', 0.009);
slab(1.05, '#7d7669', 0.017);
slab(0.75, '#6f6a5f', 0.025);
// sea rocks kept behind the islet so none is cut by the frame edge
for (const [r, x, z] of [[0.45, 2.2, -4.2], [0.3, -2.4, -4.0]]) {
  const rock = slab(r, '#57646e', 0.012);
  rock.position.x = x;
  rock.position.z = z;
}
const waveGeo = new THREE.PlaneGeometry(1, 1);
for (let i = 0; i < 12; i++) {
  const wave = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: i < 8 ? '#7b8fa0' : '#526579' }));
  const a = rnd() * Math.PI * 2;
  const d = 2.2 + rnd() * 6.3;
  wave.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI);
  wave.scale.set(1.2 + rnd() * 2.8, 0.08 + rnd() * 0.14, 1);
  wave.position.set(Math.cos(a) * d, 0.005, Math.sin(a) * d);
  scene.add(wave);
}

// --- pointer-driven camera --------------------------------------------------------------------
const IDLE = { az: -34, el: EL_HIGH, fov: 32, dist: DIST_HI, ty: 1.6 };
const pose = { ...IDLE };

let pointer = null;
window.addEventListener(
  'pointermove',
  (e) => {
    pointer = { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight };
  },
  { passive: true }
);

function targetPose() {
  if (!pointer) return IDLE;
  // the pointer steers the orbit: across the centre the camera swings the full range,
  // pointer low drops the camera to sea level, pointer high lifts it over the lantern
  const ox = (pointer.x - 0.5) * 2;
  const oyB = 1 - pointer.y;
  const swing = Math.max(-1, Math.min(1, Math.tanh(ox * 3) / Math.tanh(0.6)));
  const f = clamp01((oyB - 0.3) / 0.4);
  return {
    az: -AZ_RANGE * swing,
    el: lerp(EL_LOW, EL_HIGH, f),
    fov: lerp(36, 32, f),
    dist: lerp(DIST_LO, DIST_HI, f),
    ty: lerp(1.55, 1.6, f),
  };
}

function applyCamera() {
  const el = THREE.MathUtils.degToRad(pose.el);
  const az = THREE.MathUtils.degToRad(pose.az);
  camera.position.set(
    Math.sin(az) * Math.cos(el) * pose.dist,
    Math.max(0.32, pose.ty + Math.sin(el) * pose.dist),
    Math.cos(az) * Math.cos(el) * pose.dist
  );
  camera.fov = pose.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(TARGET_X, pose.ty, 0);
}

applyCamera();
updateSliceVisibility();
renderer.render(scene, camera);

let towerAz = -0.55;
let prev = 0;
let lastRead = '';

renderer.setAnimationLoop((nowMs) => {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - prev) / 1000));
  prev = nowMs;
  if (!pointer) towerAz += SPIN_RATE * dt;
  stack.rotation.y = towerAz;

  const tgt = targetPose();
  const k = 1 - Math.exp(-dt / FOLLOW_TAU);
  for (const key of ['az', 'el', 'fov', 'dist', 'ty']) pose[key] += (tgt[key] - pose[key]) * k;
  applyCamera();
  updateSliceVisibility();

  const elW = pose.el >= 8 ? `${Math.round(pose.el)}\u00b0 ABOVE` : pose.el <= -8 ? `${Math.round(-pose.el)}\u00b0 BELOW` : 'LEVEL';
  const azW = pose.az <= -8 ? `${Math.round(-pose.az)}\u00b0 LEFT` : pose.az >= 8 ? `${Math.round(pose.az)}\u00b0 RIGHT` : 'FRONT';
  const text = `CAMERA ${elW} \u00b7 ${azW}`;
  if (text !== lastRead) {
    readout.textContent = text;
    lastRead = text;
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
