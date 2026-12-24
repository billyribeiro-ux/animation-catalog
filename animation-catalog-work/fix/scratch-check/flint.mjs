/**
 * Conchoidal strike — click knaps a flint core.
 *
 * One click runs a seven-blow reduction. Each blow lands on a wall-clock schedule: the
 * hammerstone swings in, a razor flake detaches and flies, a conchoidal scar (a bulb of
 * percussion with ripple arcs) is stamped into the painted chert face, dust puffs off, and
 * the extruded silhouette steps one stage closer to the finished biface. Flakes, dust and
 * the hammer are pure functions of the clock, so any captured frame sits at a consistent
 * moment of the flight.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const BLOWS = 7; // strikes in one reduction run
const BLOW_GAP = 0.145; // seconds between blows
const FIRST_BLOW = 0.08; // seconds after the click when the first blow lands
const FLAKE_LIFE = 0.34; // seconds a flake stays in flight
const DUST_LIFE = 0.45; // seconds a dust puff hangs
const DUST_PER_BLOW = 90; // dust particles per strike
const CORE_SCALE = 1.03; // world scale of the flint core
// ---------------------------------------------------------------------------------------------

const BLOW_NAMES = ['edge set', 'platform trimmed', 'face thinned', 'ridge lowered', 'edge stepped in', 'tip drawn out', 'biface finished'];

// Silhouette stages: raw nodule -> trimmed -> blank -> preform -> biface (tip at the top).
const STAGES = [
  [[1.12, 0.05], [0.98, -0.62], [0.45, -1.02], [-0.15, -1.08], [-0.78, -0.72], [-1.1, -0.18], [-1.02, 0.45], [-0.55, 0.92], [0.12, 1.05], [0.72, 0.7]],
  [[0.98, -0.05], [0.82, -0.58], [0.35, -0.95], [-0.2, -1.0], [-0.7, -0.68], [-0.95, -0.15], [-0.85, 0.4], [-0.42, 0.78], [0.12, 0.88], [0.68, 0.52]],
  [[0.62, -0.82], [0.74, -0.25], [0.7, 0.3], [0.42, 0.72], [0.0, 0.95], [-0.45, 0.72], [-0.72, 0.3], [-0.7, -0.28], [-0.5, -0.75], [0.05, -0.92]],
  [[0.4, -0.85], [0.55, -0.32], [0.6, 0.2], [0.48, 0.68], [0.18, 1.05], [0.0, 1.2], [-0.18, 1.03], [-0.48, 0.66], [-0.6, 0.18], [-0.5, -0.36], [-0.28, -0.8]],
  [[0.34, -0.9], [0.5, -0.42], [0.58, 0.1], [0.5, 0.62], [0.22, 1.05], [0.0, 1.42], [-0.22, 1.03], [-0.5, 0.6], [-0.58, 0.08], [-0.5, -0.44], [-0.34, -0.9]],
];

const CONTOUR_N = 64;
const sampleContour = (points) => {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  return curve.getSpacedPoints(CONTOUR_N).slice(0, CONTOUR_N).map((v) => [v.x, v.y]);
};
const CONTOURS = STAGES.map(sampleContour);

// Strike angles (degrees from +x): down the upper edges, alternating sides, ending at the tip.
const STRIKE_DEG = [128, 52, 150, 36, 162, 28, 74];

// Simulate the reduction once so each blow knows its strike point on the silhouette as it
// then stands, and the contour the blow leaves behind.
const strikes = [];
const contoursAfter = [];
{
  let contour = CONTOURS[0].map((p) => [...p]);
  for (let i = 0; i < BLOWS; i++) {
    const aim = (STRIKE_DEG[i] * Math.PI) / 180;
    let best = contour[0];
    let bestD = Infinity;
    for (const p of contour) {
      const da = Math.atan2(p[1], p[0]) - aim;
      const d = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    strikes.push([...best]);
    const stageIdx = Math.min(STAGES.length - 1, Math.floor(i / 2) + 1);
    const k = i % 2 === 0 ? 0.55 : 1;
    const target = CONTOURS[stageIdx];
    contour = contour.map((p, j) => [p[0] + (target[j][0] - p[0]) * k, p[1] + (target[j][1] - p[1]) * k]);
    contoursAfter.push(contour.map((p) => [...p]));
  }
}

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const stageLabel = document.querySelector('[data-stage-label]');
const hint = document.querySelector('[data-hint]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#241811');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.35, 0.3, 4.5);
camera.lookAt(0.35, 0.06, 0);

// Hide backdrop: a mottled dark leather plane with a stitched edge, covering the frame.
const hideCanvas = document.createElement('canvas');
hideCanvas.width = 512;
hideCanvas.height = 320;
const hctx = hideCanvas.getContext('2d');
hctx.fillStyle = '#342217';
hctx.fillRect(0, 0, 512, 320);
let hseed = 29;
const hrnd = () => {
  hseed = (hseed * 16807) % 2147483647;
  return hseed / 2147483647;
};
for (let i = 0; i < 46; i++) {
  const x = hrnd() * 512;
  const y = hrnd() * 320;
  const r = 30 + hrnd() * 80;
  const g = hctx.createRadialGradient(x, y, 0, x, y, r);
  const dark = hrnd() > 0.45;
  g.addColorStop(0, dark ? 'rgba(10, 6, 3, 0.20)' : 'rgba(126, 88, 52, 0.10)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  hctx.fillStyle = g;
  hctx.beginPath();
  hctx.arc(x, y, r, 0, Math.PI * 2);
  hctx.fill();
}
hctx.strokeStyle = 'rgba(196, 154, 104, 0.14)';
hctx.setLineDash([10, 8]);
hctx.lineWidth = 2;
hctx.strokeRect(14, 14, 484, 292);
const hideTexture = new THREE.CanvasTexture(hideCanvas);
hideTexture.colorSpace = THREE.SRGBColorSpace;
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(42, 26), new THREE.MeshBasicMaterial({ map: hideTexture }));
backdrop.position.set(0.35, 0.1, -8);
scene.add(backdrop);

// Soft contact shadow grounding the core on the hide.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const sctx = shadowCanvas.getContext('2d');
const sg = sctx.createRadialGradient(64, 64, 6, 64, 64, 62);
sg.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
sctx.fillStyle = sg;
sctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(3.6, 3.1),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.position.set(0.65, 0.02, -0.46);
scene.add(shadow);

scene.add(new THREE.HemisphereLight(0x9b8970, 0x2c1d12, 0.55));
const key = new THREE.DirectionalLight(0xffdfb6, 2.4);
key.position.set(-5, 6, 7);
scene.add(key);
const warm = new THREE.DirectionalLight(0xff9a5c, 0.7);
warm.position.set(5, -2, 4);
scene.add(warm);

// --- Chert face texture: banded gray stone, scars stamped in as blows land -------------------
const faceCanvas = document.createElement('canvas');
faceCanvas.width = faceCanvas.height = 512;
const fctx = faceCanvas.getContext('2d');
const baseCanvas = document.createElement('canvas');
baseCanvas.width = baseCanvas.height = 512;
const bctx = baseCanvas.getContext('2d');
bctx.fillStyle = '#a6abb1';
bctx.fillRect(0, 0, 512, 512);
let fseed = 11;
const frnd = () => {
  fseed = (fseed * 16807) % 2147483647;
  return fseed / 2147483647;
};
for (let i = 0; i < 26; i++) {
  const y0 = frnd() * 512;
  const tone = frnd() > 0.5 ? '58, 62, 70' : '206, 210, 216';
  bctx.strokeStyle = `rgba(${tone}, 0.08)`;
  bctx.lineWidth = 6 + frnd() * 26;
  bctx.beginPath();
  bctx.moveTo(-20, y0);
  bctx.bezierCurveTo(170, y0 + (frnd() - 0.5) * 120, 340, y0 + (frnd() - 0.5) * 120, 532, y0 + (frnd() - 0.5) * 90);
  bctx.stroke();
}
for (let i = 0; i < 520; i++) {
  bctx.fillStyle = frnd() > 0.5 ? 'rgba(56, 60, 68, 0.10)' : 'rgba(222, 226, 230, 0.09)';
  bctx.fillRect(frnd() * 512, frnd() * 512, 1.6, 1.6);
}
fctx.drawImage(baseCanvas, 0, 0);
const UV_S = 0.3;
const faceTexture = new THREE.CanvasTexture(faceCanvas);
faceTexture.colorSpace = THREE.SRGBColorSpace;
faceTexture.wrapS = faceTexture.wrapT = THREE.RepeatWrapping;
faceTexture.repeat.set(UV_S, UV_S);
faceTexture.offset.set(0.5, 0.5);

function stampScar(sx, sy) {
  const cx = (sx * UV_S + 0.5) * 512;
  const cy = (1 - (sy * UV_S + 0.5)) * 512;
  fctx.save();
  fctx.translate(cx, cy);
  fctx.rotate(Math.atan2(-sy, -sx));
  const bulb = fctx.createRadialGradient(8, 0, 2, 8, 0, 44);
  bulb.addColorStop(0, 'rgba(228, 231, 235, 0.9)');
  bulb.addColorStop(0.5, 'rgba(148, 153, 160, 0.45)');
  bulb.addColorStop(1, 'rgba(88, 92, 100, 0)');
  fctx.fillStyle = bulb;
  fctx.beginPath();
  fctx.ellipse(8, 0, 50, 22, 0, 0, Math.PI * 2);
  fctx.fill();
  fctx.strokeStyle = 'rgba(58, 62, 72, 0.62)';
  for (let r = 1; r <= 3; r++) {
    fctx.lineWidth = 2.6 - r * 0.55;
    fctx.beginPath();
    fctx.ellipse(8, 0, 13 + r * 13, 6.5 + r * 6.5, 0, -1.25, 1.25);
    fctx.stroke();
  }
  fctx.restore();
  faceTexture.needsUpdate = true;
}

// --- Core: extruded silhouette rebuilt at every blow -----------------------------------------
const coreGroup = new THREE.Group();
coreGroup.position.set(0.68, -0.05, 0); // right of the copy column, with a clear margin
coreGroup.rotation.set(0.1, -0.16, 0);
scene.add(coreGroup);
const chertMat = new THREE.MeshStandardMaterial({ map: faceTexture, color: 0xffffff, roughness: 0.38, metalness: 0.03 });
const core = new THREE.Mesh(new THREE.BufferGeometry(), chertMat);
coreGroup.add(core);

function buildCore(contour) {
  const shape = new THREE.Shape(contour.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 2 });
  geo.translate(0, 0, -0.15);
  core.geometry.dispose();
  core.geometry = geo;
}
buildCore(CONTOURS[0]);

// --- Flakes: a small pool of curved razor chips ----------------------------------------------
const flakeShape = new THREE.Shape();
flakeShape.moveTo(-0.27, 0);
flakeShape.quadraticCurveTo(0, 0.085, 0.27, 0);
flakeShape.quadraticCurveTo(0, -0.085, -0.27, 0);
const flakeGeo = new THREE.ShapeGeometry(flakeShape, 10);
{
  const pos = flakeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, 0.05 * (1 - (x / 0.27) ** 2));
  }
  flakeGeo.computeVertexNormals();
}
const flakeMatBase = new THREE.MeshStandardMaterial({ color: 0xa8adb4, roughness: 0.35, metalness: 0.05, transparent: true, side: THREE.DoubleSide });
const flakes = [];
for (let i = 0; i < 9; i++) {
  const mesh = new THREE.Mesh(flakeGeo, flakeMatBase.clone());
  mesh.visible = false;
  coreGroup.add(mesh);
  flakes.push({ mesh, mat: mesh.material, alive: false, born: 0, p0: new THREE.Vector3(), v0: new THREE.Vector3(), axis: new THREE.Vector3(1, 0, 0), w: 6 });
}
function spawnFlake(sx, sy, now) {
  const f = flakes.find((c) => !c.alive) || flakes[0];
  const dir = new THREE.Vector3(sx, sy, 0).normalize();
  if (dir.x < 0) dir.x = -dir.x; // flakes always fly right of the core, clear of the copy column
  dir.normalize();
  f.alive = true;
  f.born = now;
  f.p0.set(sx + dir.x * 0.08, sy + dir.y * 0.08, 0.24);
  f.v0.set(dir.x * (1.5 + Math.random() * 0.4), dir.y * (1.5 + Math.random() * 0.4) + 1.0 + Math.random() * 0.4, 0.7 + Math.random() * 0.5);
  f.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  f.w = 5 + Math.random() * 5;
  f.mesh.visible = true;
  f.mat.opacity = 1;
}
const GRAV_Y = -7.5;
const GRAV_Z = -1.2;
function updateFlakes(now) {
  for (const f of flakes) {
    if (!f.alive) continue;
    const t = (now - f.born) / 1000;
    if (t >= FLAKE_LIFE) {
      f.alive = false;
      f.mesh.visible = false;
      continue;
    }
    f.mesh.position.set(f.p0.x + f.v0.x * t, f.p0.y + f.v0.y * t + 0.5 * GRAV_Y * t * t, f.p0.z + f.v0.z * t + 0.5 * GRAV_Z * t * t);
    f.mesh.quaternion.setFromAxisAngle(f.axis, f.w * t);
    const k = t / FLAKE_LIFE;
    f.mat.opacity = 1 - k * k;
  }
}

// --- Dust: soft point sprites in a custom shader ----------------------------------------------
const DUST_N = DUST_PER_BLOW * 5;
const dustPos = new Float32Array(DUST_N * 3);
const dustSize = new Float32Array(DUST_N);
const dustAlpha = new Float32Array(DUST_N);
const dustP0 = new Float32Array(DUST_N * 3);
const dustV0 = new Float32Array(DUST_N * 3);
const dustBorn = new Float32Array(DUST_N);
const dustAlive = new Uint8Array(DUST_N);
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlpha, 1));
const dustMat = new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color('#d3c3a4') }, uProj: { value: 1000 } },
  transparent: true,
  depthWrite: false,
  vertexShader: `
    attribute float aSize;
    attribute float aAlpha;
    uniform float uProj;
    varying float vA;
    void main() {
      vA = aAlpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uProj / -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 uColor;
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = smoothstep(1.0, 0.2, d) * vA;
      if (a < 0.012) discard;
      gl_FragColor = vec4(uColor, a);
    }`,
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
coreGroup.add(dust);
let dustCursor = 0;
function spawnDust(sx, sy, now) {
  let baseA = Math.atan2(sy, sx);
  if (Math.cos(baseA) < 0) baseA = Math.PI - baseA; // dust always drifts right of the core, clear of the copy column
  for (let k = 0; k < DUST_PER_BLOW; k++) {
    const i = dustCursor++ % DUST_N;
    const a = baseA + (Math.random() - 0.5) * 1.2;
    const sp = 0.5 + Math.random() * 0.9;
    dustP0[i * 3] = sx + (Math.random() - 0.5) * 0.1;
    dustP0[i * 3 + 1] = sy + (Math.random() - 0.5) * 0.1;
    dustP0[i * 3 + 2] = 0.22;
    dustV0[i * 3] = Math.cos(a) * sp;
    dustV0[i * 3 + 1] = Math.sin(a) * sp * 0.7 + 0.25;
    dustV0[i * 3 + 2] = 0.3 + Math.random() * 0.7;
    dustBorn[i] = now;
    dustAlive[i] = 1;
  }
}
function updateDust(now) {
  for (let i = 0; i < DUST_N; i++) {
    if (!dustAlive[i]) {
      dustAlpha[i] = 0;
      continue;
    }
    const t = (now - dustBorn[i]) / 1000;
    if (t > DUST_LIFE) {
      dustAlive[i] = 0;
      dustAlpha[i] = 0;
      continue;
    }
    dustPos[i * 3] = dustP0[i * 3] + dustV0[i * 3] * t * 0.6;
    dustPos[i * 3 + 1] = dustP0[i * 3 + 1] + dustV0[i * 3 + 1] * t * 0.6;
    dustPos[i * 3 + 2] = dustP0[i * 3 + 2] + dustV0[i * 3 + 2] * t * 0.6;
    const k = t / DUST_LIFE;
    dustAlpha[i] = (1 - k) * 0.5;
    dustSize[i] = 0.05 + 0.16 * k;
  }
  dustGeo.attributes.position.needsUpdate = true;
  dustGeo.attributes.aSize.needsUpdate = true;
  dustGeo.attributes.aAlpha.needsUpdate = true;
}

// --- Hammerstone: rests upper right, swings in for each blow ----------------------------------
const hammer = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6f665c, roughness: 0.9, metalness: 0.02, flatShading: true }));
hammer.scale.set(1, 0.68, 0.82);
hammer.rotation.z = -0.5;
hammer.position.set(1.72, 1.05, 0.6);
scene.add(hammer);
const REST = new THREE.Vector3(1.72, 1.05, 0.6);

// --- Sequence state ---------------------------------------------------------------------------
let runStart = -1;
let blowTimes = [];
let hovers = [];
let landed = [];
let lastLand = -1e9;
let blowsDone = 0;
let finished = false;
const RUN_SPAN = (FIRST_BLOW + BLOWS * BLOW_GAP) * 1000;

function startRun() {
  const now = performance.now();
  buildCore(CONTOURS[0]);
  fctx.drawImage(baseCanvas, 0, 0);
  faceTexture.needsUpdate = true;
  for (const f of flakes) {
    f.alive = false;
    f.mesh.visible = false;
  }
  dustAlive.fill(0);
  coreGroup.updateMatrixWorld();
  landed = new Array(BLOWS).fill(false);
  blowTimes = Array.from({ length: BLOWS }, (_, i) => (FIRST_BLOW + i * BLOW_GAP) * 1000);
  hovers = strikes.map(([sx, sy]) => coreGroup.localToWorld(new THREE.Vector3(sx * 0.92, sy * 0.92 + 0.26, 0.62)));
  runStart = now;
  blowsDone = 0;
  finished = false;
  lastLand = -1e9;
  readout.textContent = `Blow 0 / ${BLOWS} — raw nodule`;
  stageLabel.textContent = 'Reduction';
  hint.classList.add('is-hidden');
}

stage.addEventListener('click', () => {
  if (runStart < 0 || performance.now() - runStart > RUN_SPAN + 250) startRun();
});

function updateHammer(now) {
  let x = REST.x;
  let y = REST.y;
  let z = REST.z;
  if (runStart >= 0) {
    const elapsed = now - runStart;
    for (let i = 0; i < BLOWS; i++) {
      const tb = blowTimes[i];
      const h = hovers[i];
      if (elapsed < tb - 90) break;
      if (elapsed < tb) {
        const k = (elapsed - (tb - 90)) / 90;
        x = REST.x + (h.x - REST.x) * k;
        y = REST.y + (h.y - REST.y) * k;
        z = REST.z + (h.z - REST.z) * k;
        break;
      }
      if (elapsed < tb + 110) {
        const k = (elapsed - tb) / 110;
        x = h.x + (REST.x - h.x) * k;
        y = h.y + (REST.y - h.y) * k;
        z = h.z + (REST.z - h.z) * k;
        break;
      }
    }
  }
  hammer.position.set(x, y, z);
}

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  if (runStart >= 0) {
    const elapsed = now - runStart;
    for (let i = 0; i < BLOWS; i++) {
      if (!landed[i] && elapsed >= blowTimes[i]) {
        landed[i] = true;
        buildCore(contoursAfter[i]);
        stampScar(strikes[i][0] * 0.82, strikes[i][1] * 0.82);
        spawnFlake(strikes[i][0], strikes[i][1], now);
        spawnDust(strikes[i][0], strikes[i][1], now);
        lastLand = now;
        blowsDone = i + 1;
        readout.textContent = `Blow ${blowsDone} / ${BLOWS} — ${BLOW_NAMES[i]}`;
      }
    }
    if (!finished && blowsDone === BLOWS && now - lastLand > DUST_LIFE * 1000) {
      finished = true;
      stageLabel.textContent = 'Reduction complete';
      readout.textContent = `Biface finished — ${BLOWS} flakes shed`;
    }
  }
  updateHammer(now);
  const pop = 1 + 0.05 * Math.exp(-Math.max(0, now - lastLand) / 90);
  coreGroup.scale.setScalar(CORE_SCALE * pop);
  updateFlakes(now);
  updateDust(now);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  dustMat.uniforms.uProj.value = (renderer.domElement.height / renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
});
dustMat.uniforms.uProj.value = window.innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));

renderer.render(scene, camera);
frame();
