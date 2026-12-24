/**
 * Hump yard shunt. A cut of rust freight wagons waits under sodium lamps; one by one each
 * wagon crests the hump, runs down the far side, is gripped by the retarder (shoes clamp,
 * sparks fly), then rolls out its siding and clasps onto the standing cut. The whole shunt
 * is a pure function of scroll progress; the lamps flicker gently on top.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620; // scroll track height, in viewport heights
const WAGON_COUNT = 9;
const DEPART0 = 0.14; // progress at which the first wagon departs the queue
const DEPART_GAP = 0.062; // progress between departures
const RUN_DUR = 0.34; // progress duration of one wagon's whole journey
const CREST_U = 0.8; // position of the crest along the main curve
const RETARDER_U = 0.875; // position of the retarder along the main curve
const JUNCTION_U = 0.93; // where the sidings fan off the main curve
const QUEUE_SPACE = 3.6; // metres of track per queued wagon
const SODIUM_WATTS = 120; // sodium lamp intensity
const SPARK_N = 60;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const track = document.querySelector('[data-track]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

track.style.height = TRACK_VH + 'vh';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1016');
scene.fog = new THREE.FogExp2('#0d1016', 0.026);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);

let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function radialTexture(inner) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const glowTex = radialTexture('rgba(255,255,255,1)');

// --- Track geometry ---------------------------------------------------------------------------
const mainCurve = new THREE.CatmullRomCurve3(
  [
    [-46, 0.15, 7],
    [-38, 0.18, 6],
    [-30, 0.25, 5],
    [-22, 0.4, 3.9],
    [-14, 0.7, 2.8],
    [-7, 1.3, 1.8],
    [-2.5, 2.0, 1.0],
    [0.5, 2.35, 0.6],
    [3.5, 1.2, 0.2],
    [5.6, 0.45, -0.05],
  ].map((p) => new THREE.Vector3(...p))
);
const junction = mainCurve.getPointAt(JUNCTION_U);
const sidingZ = [-2.6, 0, 2.6];
const sidings = sidingZ.map(
  (z) =>
    new THREE.CatmullRomCurve3([
      junction.clone(),
      new THREE.Vector3(8.2, 0.34, z * 0.45),
      new THREE.Vector3(11.0, 0.24, z * 0.85),
      new THREE.Vector3(13.6, 0.2, z * 1.06),
    ])
);
const allCurves = [mainCurve, ...sidings];

function railTube(curve, offset) {
  const pts = [];
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    side.crossVectors(up, tan).normalize();
    pts.push(p.clone().addScaledVector(side, offset));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.03, 6, false);
}
const railMat = new THREE.MeshStandardMaterial({ color: '#79808a', metalness: 0.9, roughness: 0.35, envMapIntensity: 0.55 });
const railGeos = [];
allCurves.forEach((c) => railGeos.push(railTube(c, 0.72), railTube(c, -0.72)));
railGeos.forEach((geo) => scene.add(new THREE.Mesh(geo, railMat)));

// Sleepers
const sleeperGeo = new THREE.BoxGeometry(1.9, 0.07, 0.3);
const sleeperMat = new THREE.MeshStandardMaterial({ color: '#241d16', roughness: 0.95 });
const sleeperTotal = allCurves.reduce((n, c) => n + Math.floor(c.getLength() / 0.7), 0);
const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperTotal);
const dummy = new THREE.Object3D();
let si = 0;
allCurves.forEach((c) => {
  const n = Math.floor(c.getLength() / 0.7);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    dummy.position.copy(c.getPointAt(u));
    const tan = c.getTangentAt(u);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(si++, dummy.matrix);
  }
});
scene.add(sleepers);

// Trestle columns under the elevated stretch
const colMat = new THREE.MeshStandardMaterial({ color: '#26221e', roughness: 0.9 });
const colPts = [];
for (let u = 0.56; u <= 0.925; u += 0.012) {
  const p = mainCurve.getPointAt(u);
  if (p.y > 0.45) colPts.push(p.clone());
}
sidings.forEach((c) => {
  for (let u = 0.12; u <= 0.9; u += 0.09) {
    const p = c.getPointAt(u);
    if (p.y > 0.3) colPts.push(p.clone());
  }
});
const columns = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 1, 0.34), colMat, colPts.length);
colPts.forEach((p, i) => {
  dummy.position.set(p.x, (p.y - 0.12) / 2, p.z);
  dummy.scale.set(1, p.y - 0.12, 1);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  columns.setMatrixAt(i, dummy.matrix);
});
dummy.scale.set(1, 1, 1);
scene.add(columns);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 160),
  new THREE.MeshStandardMaterial({ color: '#262019', roughness: 1, envMapIntensity: 0.1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

// --- Wagons -----------------------------------------------------------------------------------
const RUST = ['#7a4a2e', '#8a5a35', '#6e3f28', '#93602f', '#5d3a24', '#84503a', '#96562a', '#6a442c', '#7d4f31'];
function makeWagon(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 3.2), new THREE.MeshStandardMaterial({ color, roughness: 0.82, envMapIntensity: 0.25 }));
  body.position.y = 0.85;
  g.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 3.3), new THREE.MeshStandardMaterial({ color: '#33261c', roughness: 0.9, envMapIntensity: 0.2 }));
  roof.position.y = 1.43;
  g.add(roof);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 2.7), new THREE.MeshStandardMaterial({ color: '#1c1712', roughness: 0.95 }));
  frame.position.y = 0.22;
  g.add(frame);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.95), new THREE.MeshStandardMaterial({ color: '#3d2c20', roughness: 0.85 }));
  door.position.set(0.82, 0.88, 0);
  g.add(door);
  scene.add(g);
  return g;
}

const mainLength = mainCurve.getLength();
const wagons = [];
for (let j = 0; j < WAGON_COUNT; j++) {
  wagons.push({ mesh: makeWagon(RUST[j]), j, depart: DEPART0 + j * DEPART_GAP, uq: 0.02 + j * (QUEUE_SPACE / mainLength) });
}
const standing = sidings.map((c) => {
  const m = makeWagon('#6a4230');
  const p = c.getPointAt(0.925);
  m.position.copy(p);
  m.lookAt(p.clone().add(c.getTangentAt(0.925)));
  return m;
});

// --- Retarder, sparks, flashes ----------------------------------------------------------------
const rPos = mainCurve.getPointAt(RETARDER_U);
const rTan = mainCurve.getTangentAt(RETARDER_U);
const retarder = new THREE.Group();
retarder.position.copy(rPos);
retarder.rotation.y = Math.atan2(rTan.x, rTan.z);
scene.add(retarder);
const shoeMat = new THREE.MeshStandardMaterial({ color: '#3a3430', roughness: 0.6, emissive: '#ff7a30', emissiveIntensity: 0 });
const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 1.1), shoeMat);
shoeL.position.set(-0.85, 0.3, 0);
retarder.add(shoeL);
const shoeR = shoeL.clone();
shoeR.position.x = 0.85;
retarder.add(shoeR);

const sparkDirs = [];
for (let k = 0; k < SPARK_N; k++) {
  const a = rnd() * Math.PI * 2;
  sparkDirs.push(new THREE.Vector3(Math.cos(a) * 0.8, 0.5 + rnd() * 0.7, Math.sin(a) * 0.8).normalize().multiplyScalar(1.2 + rnd() * 1.8));
}
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARK_N * 3);
const sparkCol = new Float32Array(SPARK_N * 3);
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
sparkGeo.setDrawRange(0, 0);
const sparks = new THREE.Points(
  sparkGeo,
  new THREE.PointsMaterial({ size: 0.09, map: glowTex, transparent: true, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
sparks.frustumCulled = false;
scene.add(sparks);

const flashes = sidings.map((c) => {
  const p = c.getPointAt(0.955);
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  s.scale.set(1.5, 1.5, 1);
  s.position.copy(p).add(new THREE.Vector3(0, 0.9, 0));
  scene.add(s);
  return s;
});

// --- Lamps ------------------------------------------------------------------------------------
function lamp(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8), new THREE.MeshStandardMaterial({ color: '#1d1f24', roughness: 0.7 }));
  pole.position.y = 2.6;
  g.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.3), new THREE.MeshStandardMaterial({ color: '#2a2d33', emissive: '#ffb15e', emissiveIntensity: 1.6 }));
  head.position.y = 5.15;
  g.add(head);
  const light = new THREE.PointLight('#ff9d45', SODIUM_WATTS, 30, 2);
  light.position.y = 5.0;
  g.add(light);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff9d45', transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(2.6, 2.6, 1);
  glow.position.y = 5.05;
  g.add(glow);
  scene.add(g);
  return light;
}
const lampLights = [lamp(-10, 4.5), lamp(0, 3.2), lamp(9, 3.6)];

// --- Lights ambient ---------------------------------------------------------------------------
const hemi = new THREE.HemisphereLight('#33415a', '#1a1410', 0.7);
scene.add(hemi);
const moon = new THREE.DirectionalLight('#8fa6cc', 0.4);
moon.position.set(-20, 24, -10);
scene.add(moon);

// --- Scroll -----------------------------------------------------------------------------------
let progress = 0;
function readScroll() {
  const total = track.offsetHeight - window.innerHeight;
  progress = total > 0 ? THREE.MathUtils.clamp(-track.getBoundingClientRect().top / total, 0, 1) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const easeOut = (x) => 1 - (1 - x) * (1 - x);
const CAPTION_CENTERS = [0.05, 0.5, 0.95];
const tanV = new THREE.Vector3();
const lookV = new THREE.Vector3();

function pathU(x, uq) {
  if (x <= 0.5) return THREE.MathUtils.lerp(uq, CREST_U, x / 0.5);
  if (x <= 0.62) return THREE.MathUtils.lerp(CREST_U, 0.86, (x - 0.5) / 0.12);
  return THREE.MathUtils.lerp(0.86, JUNCTION_U, (x - 0.62) / 0.12);
}

function update(p, t) {
  // Wagons along their journeys
  let maxGrip = 0;
  let gripX = 0;
  const cutDone = [0, 0, 0];
  wagons.forEach(({ mesh, depart, uq, j }) => {
    const x = THREE.MathUtils.clamp((p - depart) / RUN_DUR, 0, 1);
    const k = j % 3;
    if (x < 0.74) {
      const u = pathU(x, uq);
      mainCurve.getPointAt(u, mesh.position);
      mainCurve.getTangentAt(u, tanV);
    } else {
      const v = easeOut((x - 0.74) / 0.26) * 0.985;
      sidings[k].getPointAt(v, mesh.position);
      sidings[k].getTangentAt(v, tanV);
    }
    lookV.copy(mesh.position).add(tanV);
    mesh.lookAt(lookV);
    const grip = x > 0.58 && x < 0.72 ? Math.sin(((x - 0.58) / 0.14) * Math.PI) : 0;
    if (grip > maxGrip) {
      maxGrip = grip;
      gripX = x;
    }
    if (x > 0.9) cutDone[k] = Math.max(cutDone[k], Math.sin(Math.min(1, (x - 0.9) / 0.1) * Math.PI));
  });

  // Retarder shoes clamp and spark
  shoeMat.emissiveIntensity = maxGrip * 1.3;
  shoeL.position.x = -0.85 + 0.18 * maxGrip;
  shoeR.position.x = 0.85 - 0.18 * maxGrip;
  if (maxGrip > 0.02) {
    const tau0 = (gripX - 0.58) * RUN_DUR;
    for (let k = 0; k < SPARK_N; k++) {
      const a = ((tau0 * 3 + k * 0.037) % 0.5 + 0.5) % 0.5;
      const d = sparkDirs[k];
      sparkPos[k * 3] = rPos.x + d.x * a * 2.4;
      sparkPos[k * 3 + 1] = rPos.y + 0.4 + d.y * a * 2.4 - 2.8 * a * a;
      sparkPos[k * 3 + 2] = rPos.z + d.z * a * 2.4;
      const al = Math.max(0, 1 - a / 0.5) * maxGrip;
      sparkCol[k * 3] = 1.0 * al;
      sparkCol[k * 3 + 1] = 0.62 * al;
      sparkCol[k * 3 + 2] = 0.2 * al;
    }
    sparkGeo.setDrawRange(0, SPARK_N);
  } else {
    sparkGeo.setDrawRange(0, 0);
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkGeo.attributes.color.needsUpdate = true;

  // Coupling flashes
  flashes.forEach((s, k) => {
    s.material.opacity = cutDone[k] * 0.9;
  });

  // Lamps flicker
  lampLights.forEach((light, i) => {
    light.intensity = SODIUM_WATTS * (0.93 + 0.07 * Math.sin(t * 13 + i * 2.1));
  });

  // Camera
  camera.position.set(-9 + p * 2.4, 7.4 - p * 0.5, 14.8);
  camera.lookAt(-1.5 + p * 2, 0.9, 0.4);

  // Captions and rail
  captions.forEach((el, i) => {
    const a = 1 - THREE.MathUtils.smoothstep(Math.abs(p - CAPTION_CENTERS[i]), 0.1, 0.19);
    el.style.opacity = a.toFixed(3);
    el.style.transform = `translateY(${((1 - a) * 16).toFixed(1)}px)`;
  });
  const done = wagons.reduce((n, w) => n + ((p - w.depart) / RUN_DUR >= 1 ? 1 : 0), 0);
  readout.textContent = String(done).padStart(2, '0') + ' / 09';
  fillBar.style.transform = `scaleX(${p.toFixed(4)})`;
}

update(progress, 0);

function frame(nowMs) {
  update(progress, nowMs / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
