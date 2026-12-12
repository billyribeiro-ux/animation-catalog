/**
 * A floor loom weaving live, scrubbed by scroll. One progress value drives a pick cycle:
 * the harnesses split the warp into a shed, the shuttle races across laying the weft
 * behind it, the reed swings forward and beats the pick home, and twelve picks accumulate
 * into a plaid cloth between the fell and the cloth beam.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the weave lags behind the scroll
const PICKS = 12; // weft picks thrown across the scroll
const WARP_N = 72; // warp ends across the loom
const FELL_Z = 1.05; // where the cloth is beaten home
const SHUTTLE_START = 0.3; // pick phase: the shuttle leaves the box
const SHUTTLE_END = 0.74; // pick phase: the shuttle lands
const BEAT_START = 0.74; // pick phase: the reed swings forward
const BEAT_END = 0.92; // pick phase: the reed is back at rest
const STOPS = [0.02, 0.46, 0.98]; // captured scroll fractions (also in pattern.json)
const CAMERA_STOPS = [
  [3.5, 1.6, 5.8],
  [1.4, 1.05, 2.3],
  [-4.0, 2.0, 5.0],
];
const TARGET_STOPS = [
  [0, 0.2, 0.3],
  [0, 0.02, 0.35],
  [0, 0.05, 0.5],
];
// ---------------------------------------------------------------------------------------------

const IVORY = '#e2d3b4';
const RUST = '#a8482a';
const NAVY = '#33507a';
const OLIVE = '#77753c';
const warpSeq = [[IVORY, 6], [RUST, 2], [NAVY, 8], [RUST, 2], [IVORY, 10], [OLIVE, 2], [NAVY, 8], [RUST, 2]];
const weftSeq = [[IVORY, 2], [RUST, 1], [NAVY, 3], [RUST, 1]];
const weftCycle = weftSeq.reduce((a, s) => a + s[1], 0);

const warpColors = [];
{
  let i = 0;
  while (warpColors.length < WARP_N) {
    const [col, n] = warpSeq[i % warpSeq.length];
    for (let k = 0; k < n && warpColors.length < WARP_N; k++) warpColors.push(col);
    i++;
  }
}
const weftColor = (i) => {
  const m = ((i % weftCycle) + weftCycle) % weftCycle;
  let n = 0;
  for (const [col, w] of weftSeq) {
    n += w;
    if (m < n) return col;
  }
  return IVORY;
};

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9e1d2');
scene.fog = new THREE.Fog('#e9e1d2', 16, 30);
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

const wood = new THREE.MeshStandardMaterial({ color: '#5a3d26', roughness: 0.65 });
const woodDark = new THREE.MeshStandardMaterial({ color: '#46301d', roughness: 0.7 });
const steel = new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 0.7, roughness: 0.4 });
const brass = new THREE.MeshStandardMaterial({ color: '#b98a44', metalness: 1, roughness: 0.35 });
const threadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 });

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();

// Plaid texture for the cloth apron below the fell.
function plaidTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = IVORY;
  g.fillRect(0, 0, 256, 256);
  const warpTotal = warpSeq.reduce((a, s) => a + s[1], 0);
  let x = 0;
  for (const [col, n] of warpSeq) {
    const w = (n / warpTotal) * 256;
    g.fillStyle = col;
    g.globalAlpha = 0.9;
    g.fillRect(x, 0, Math.ceil(w), 256);
    x += w;
  }
  g.globalAlpha = 1;
  let y = 0;
  while (y < 256) {
    for (const [col, n] of weftSeq) {
      const h = (n / weftCycle) * 256;
      g.fillStyle = col;
      g.globalAlpha = 0.72;
      g.fillRect(0, y, 256, Math.ceil(h));
      y += h;
    }
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(40, 28, 16, 0.15)';
  for (let i = 0; i < 256; i += 4) g.fillRect(i, 0, 1, 256);
  for (let j = 0; j < 256; j += 4) g.fillRect(0, j, 256, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

// Static loom frame.
const loom = new THREE.Group();
[[-2.62, -1.9], [2.62, -1.9], [-2.62, 1.9], [2.62, 1.9]].forEach(([x, z]) => {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), wood);
  post.position.set(x, 0.35, z);
  loom.add(post);
});
[[-1.9], [1.9]].forEach(([z]) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.1, 0.1), wood);
  rail.position.set(0, 1.45, z);
  loom.add(rail);
  const skid = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.14, 0.22), woodDark);
  skid.position.set(0, -0.78, z);
  loom.add(skid);
});
const warpBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.2, 16), woodDark);
warpBeam.rotation.z = Math.PI / 2;
warpBeam.position.set(0, -0.05, -1.78);
const clothBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.2, 16), woodDark);
clothBeam.rotation.z = Math.PI / 2;
clothBeam.position.set(0, -0.42, 1.98);
loom.add(warpBeam, clothBeam);
scene.add(loom);

// Cloth apron from the fell down to the cloth beam.
const apron = new THREE.Mesh(
  new THREE.PlaneGeometry(4.8, 1.03),
  new THREE.MeshStandardMaterial({ map: plaidTexture(), roughness: 0.8, side: THREE.DoubleSide })
);
apron.position.set(0, -0.21, 1.515);
apron.rotation.x = -1.147;
scene.add(apron);

// Soft contact shadow.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 128;
shadowCanvas.height = 128;
{
  const g = shadowCanvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(70, 56, 38, 0.42)');
  grad.addColorStop(1, 'rgba(70, 56, 38, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}
const shadowTex = new THREE.CanvasTexture(shadowCanvas);
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(3.3, 24),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -0.87;
scene.add(shadow);

// Warp ends: one instanced mesh, colour-banded for the plaid.
const warpX = [];
for (let j = 0; j < WARP_N; j++) warpX.push(-2.35 + (4.7 / (WARP_N - 1)) * j);
const warp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 0.026, 2.6), threadMat, WARP_N);
warp.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
for (let j = 0; j < WARP_N; j++) {
  dummy.position.set(warpX[j], 0, -0.25);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  warp.setMatrixAt(j, dummy.matrix);
  warp.setColorAt(j, tmpColor.set(warpColors[j]));
}
warp.instanceColor.needsUpdate = true;
scene.add(warp);

// Weft picks: a queue of 12 visible rows behind the fell.
const WEFT_SLOTS = 12;
const weft = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 0.035), threadMat, WEFT_SLOTS);
weft.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(weft);

// Harness frames with heddle wires.
function makeHarness() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.06, 0.06), wood);
  top.position.y = 0.52;
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.06, 0.06), wood);
  bottom.position.y = -0.52;
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.05), woodDark);
  postL.position.x = -2.55;
  const postR = postL.clone();
  postR.position.x = 2.55;
  g.add(top, bottom, postL, postR);
  const wires = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.98, 0.012), steel, 26);
  for (let j = 0; j < 26; j++) {
    dummy.position.set(-2.32 + (4.64 / 25) * j, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wires.setMatrixAt(j, dummy.matrix);
  }
  g.add(wires);
  return g;
}
const harnessA = makeHarness();
harnessA.position.z = -0.5;
const harnessB = makeHarness();
harnessB.position.z = -0.9;
scene.add(harnessA, harnessB);

// Reed: a comb that swings forward to beat the pick home.
const reed = new THREE.Group();
const reedFrame = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.66, 0.06), woodDark);
reedFrame.position.y = 0.12;
reed.add(reedFrame);
const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.6, 0.012), steel, 30);
for (let j = 0; j < 30; j++) {
  dummy.position.set(-2.4 + (4.8 / 29) * j, 0.12, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  slats.setMatrixAt(j, dummy.matrix);
}
reed.add(slats);
reed.position.z = 1.62;
scene.add(reed);

// Shuttle: a wooden boat with brass tips, parked on side boards between throws.
const shuttle = new THREE.Group();
const boat = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), wood);
boat.scale.set(0.42, 0.1, 0.085);
const tipA = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 10), brass);
tipA.rotation.z = -Math.PI / 2;
tipA.position.x = 0.44;
const tipB = tipA.clone();
tipB.rotation.z = Math.PI / 2;
tipB.position.x = -0.44;
shuttle.add(boat, tipA, tipB);
scene.add(shuttle);
[[-2.75], [2.75]].forEach(([x]) => {
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.3), woodDark);
  board.position.set(x, -0.18, 1.4);
  scene.add(board);
});

scene.add(new THREE.HemisphereLight('#fff6e6', '#cbb89c', 0.95));
const keyLight = new THREE.DirectionalLight('#fff2da', 1.2);
keyLight.position.set(3.5, 6, 4.5);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight('#dfe6f0', 0.3);
fillLight.position.set(-4, 2.5, -3);
scene.add(fillLight);

// Scroll: one timeline scrubs a single progress value.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions: three staged windows tuned to the captured stops.
const WINDOWS = [
  [0, 0.24],
  [0.28, 0.64],
  [0.72, 1],
];
captions.forEach((caption, index) => {
  const [from, to] = WINDOWS[index];
  const last = index === captions.length - 1;
  timeline.fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' }, from);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -8, duration: 0.05, ease: 'power2.in' }, to - 0.05);
});

// The camera glides through the three stops as the scroll moves. Clamped to [0, 1]:
// at small card sizes the settled scroll fraction can sit a hair past the last stop
// (scroll positions are integers), which put u a float step above 1 and made getPointAt
// read past its arc-length table — an undefined control point crashed the render loop.
const camU = (pr) => {
  const raw = pr <= 0.46 ? pr * (0.5 / 0.46) : 0.5 + (pr - 0.46) * (0.5 / 0.52);
  return Math.min(1, Math.max(0, raw));
};
const smooth = (u) => u * u * (3 - 2 * u);

renderer.setAnimationLoop(() => {
  const pr = state.progress;
  const t = pr * (PICKS - 0.2);
  const pick = Math.min(PICKS - 1, Math.floor(t));
  const phase = t - pick;
  const shedUp = pick % 2 === 0 ? 1 : -1;

  let shedAmt;
  if (phase < 0.3) shedAmt = phase / 0.3;
  else if (phase < SHUTTLE_END) shedAmt = 1;
  else if (phase < 0.86) shedAmt = 1 - (phase - SHUTTLE_END) / 0.12;
  else shedAmt = 0;
  shedAmt = smooth(shedAmt);

  // Warp: alternate ends part into the shed.
  for (let j = 0; j < WARP_N; j++) {
    const sgn = shedUp * (j % 2 === 0 ? 1 : -1);
    dummy.position.set(warpX[j], sgn * 0.08 * shedAmt, -0.25);
    dummy.rotation.set(sgn * 0.058 * shedAmt, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    warp.setMatrixAt(j, dummy.matrix);
  }
  warp.instanceMatrix.needsUpdate = true;
  harnessA.position.y = shedUp * 0.14 * shedAmt;
  harnessB.position.y = -shedUp * 0.14 * shedAmt;

  // Shuttle: parked in its box, racing across, or parked at the far side.
  const dir = pick % 2 === 0 ? 1 : -1;
  const startX = dir > 0 ? -2.55 : 2.55;
  const endX = -startX;
  let shuttleX = 0;
  let flying = false;
  if (phase >= SHUTTLE_START && phase <= SHUTTLE_END) {
    const u = (phase - SHUTTLE_START) / (SHUTTLE_END - SHUTTLE_START);
    shuttleX = startX + (endX - startX) * u;
    flying = true;
    shuttle.position.set(shuttleX, 0.05, 0.55);
  } else {
    const parkX = phase < SHUTTLE_START ? startX - dir * 0.15 : endX + dir * 0.15;
    shuttle.position.set(parkX, -0.06, 1.4);
  }

  // Reed: rest position, swinging through the beat.
  let reedZ = 1.62;
  if (phase >= BEAT_START && phase <= BEAT_END) {
    const u = (phase - BEAT_START) / (BEAT_END - BEAT_START);
    reedZ = 1.62 - Math.sin(u * Math.PI) * 0.5;
  }
  reed.position.z = reedZ;

  // Weft queue: the pick in progress trails the shuttle; older picks ride back.
  for (let s = 0; s < WEFT_SLOTS; s++) {
    const pickIndex = pick - s;
    if (pickIndex < 0) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      weft.setMatrixAt(s, dummy.matrix);
      continue;
    }
    let len = 4.72;
    let cx = 0;
    if (s === 0) {
      if (flying) {
        len = Math.max(0.05, Math.abs(shuttleX - startX));
        cx = (shuttleX + startX) / 2;
      } else if (phase < SHUTTLE_START) {
        len = 0;
      }
    }
    dummy.position.set(cx, -0.005 - s * 0.024, FELL_Z + 0.035 + s * 0.085);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(len, 1, 1);
    dummy.updateMatrix();
    weft.setMatrixAt(s, dummy.matrix);
    weft.setColorAt(s, tmpColor.set(weftColor(pickIndex)));
  }
  weft.instanceMatrix.needsUpdate = true;
  if (weft.instanceColor) weft.instanceColor.needsUpdate = true;

  const u = camU(pr);
  cameraPath.getPointAt(u, camPos);
  targetPath.getPointAt(u, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
  renderer.render(scene, camera);

  const phaseLabel = phase < 0.3 ? 'OPENING SHED' : phase <= SHUTTLE_END ? 'SHUTTLE RACING' : phase < BEAT_END ? 'BEATING' : 'SETTLING';
  const text = `PICK ${String(pick + 1).padStart(2, '0')}/${PICKS} · ${phaseLabel}`;
  if (readout.textContent !== text) readout.textContent = text;
  fill.style.transform = `scaleX(${pr})`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
