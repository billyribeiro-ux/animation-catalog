/**
 * Stop-motion stepped clay. A real-time three.js puppet whose pose is sampled from a
 * stepped clock: the rig only takes a new pose twelve times a second, and every held
 * frame is shifted a hair off the last (registration jitter, the way an animator's
 * off-register frames drift against the peg bar), so the live render reads as shot
 * stop-motion. Matte bump-mapped clay with fingerprint dents, on a warm grey sweep.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_FPS = 12; // pose changes per second: the "on twos" rate
const CYCLE = 7.6; // seconds for one full walk cycle (a slow, held walk)
const GAIT_AT = 1.1; // first capture lands here, mid-stride (gait phase 0.33)
const STEP_S = 1.9; // seconds between captures (matches stepMs)
const HEAD_AT = GAIT_AT + 2 * STEP_S; // third capture: the head-turn beat
const SWING = 0.75; // thigh swing amplitude, radians
const KNEE = 0.95; // extra knee bend during the swing-through
const ARM_SWING = 1.2; // arm swing relative to the same-side thigh
const TURN_YAW = 0.58; // head turn toward camera during the head-turn beat
const JIT = 0.012; // registration jitter, world units per held frame
const TERRA = 0xa65238; // terracotta clay
const SAGE = 0x94a17f; // sage clay
const DARK = 0x453b31; // fired-clay dark, for the eyes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb6afa3);
scene.fog = new THREE.FogExp2(0xb6afa3, 0.06); // same tone as the background: no horizon seam

const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 90);
const CAM_POS = new THREE.Vector3(-0.3, 1.5, 5.75);
const CAM_TGT = new THREE.Vector3(0.45, 1.22, 0);
camera.position.copy(CAM_POS);
camera.lookAt(CAM_TGT);

scene.add(new THREE.HemisphereLight(0xded7c8, 0x958d7e, 0.85));
const key = new THREE.DirectionalLight(0xfff3e4, 1.9);
key.position.set(5.5, 5.5, 3.0); // raked from the side so the fingerprint dents catch
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -3.5;
key.shadow.camera.right = 3.5;
key.shadow.camera.top = 4;
key.shadow.camera.bottom = -1;
key.shadow.radius = 5;
scene.add(key);
const fill = new THREE.DirectionalLight(0xd8d2c6, 0.45);
fill.position.set(-5, 3, -3);
scene.add(fill);

// The sweep: floor plus a curved cyclorama wall, one material, buried in matching fog.
const sweepMat = new THREE.MeshStandardMaterial({ color: 0xb3aca0, roughness: 1 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), sweepMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const wallMat = sweepMat.clone();
wallMat.side = THREE.BackSide;
const wall = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 34, 48, 1, true), wallMat);
wall.position.y = 16;
scene.add(wall);

// Animator's registration mark: wax cross and ring on the sweep under the puppet.
const markMat = new THREE.MeshStandardMaterial({ color: 0x5a5145, roughness: 1 });
const mk1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.05), markMat);
mk1.position.set(1.0, 0.008, 0);
const mk2 = mk1.clone();
mk2.rotation.y = Math.PI / 2;
const mkRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.014, 8, 44), markMat);
mkRing.rotation.x = -Math.PI / 2;
mkRing.position.set(1.0, 0.01, 0);
scene.add(mk1, mk2, mkRing);

// Fingerprint dents: whorl pads stamped into a bump map, plus fine tooling speckle.
function clayBumpTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 512, 512);
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let pad = 0; pad < 26; pad++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r0 = 10 + rnd() * 24;
    const rings = 3 + Math.floor(rnd() * 4);
    const light = rnd() > 0.5;
    g.save();
    g.translate(x, y);
    g.rotate(rnd() * Math.PI * 2);
    g.beginPath();
    g.arc(0, 0, r0 + rings * 4, 0, Math.PI * 2);
    g.clip();
    g.strokeStyle = light ? 'rgba(255,255,255,0.15)' : 'rgba(40,40,40,0.17)';
    g.lineWidth = 1.7;
    for (let k = 0; k < rings; k++) {
      g.beginPath();
      g.ellipse(0, 0, r0 * (0.35 + 0.22 * k), r0 * (0.52 + 0.3 * k), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
  const img = g.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 26;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}
const bump = clayBumpTexture();
const clay = (hex) =>
  new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88, metalness: 0, bumpMap: bump, bumpScale: 1.3 });
const terraMat = clay(TERRA);
const sageMat = clay(SAGE);
const darkMat = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.7 });

// The puppet: a hand-built clay figure, terracotta body, sage limbs, about 2.3 units tall.
const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
};
const root = new THREE.Group();
root.position.set(1.0, -0.05, 0);
scene.add(root);

mesh(new THREE.SphereGeometry(0.27, 24, 18), terraMat, root, 0, 0.98).scale.set(1.18, 0.92, 1.02);
const torso = new THREE.Group();
torso.position.y = 1.1;
root.add(torso);
const chest = mesh(new THREE.CapsuleGeometry(0.24, 0.36, 6, 18), terraMat, torso, 0, 0.36);
chest.scale.set(1.28, 1, 0.98);
mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 14), terraMat, torso, 0, 0.74);

// Head: skull, nose, ears and closed-eye dents, so a turn reads in silhouette.
const head = new THREE.Group();
head.position.set(0, 0.82, 0);
torso.add(head);
mesh(new THREE.SphereGeometry(0.215, 26, 20), terraMat, head, 0, 0.16).scale.set(0.94, 1.05, 0.96);
mesh(new THREE.SphereGeometry(0.05, 14, 12), terraMat, head, 0, 0.12, 0.2);
mesh(new THREE.SphereGeometry(0.05, 12, 10), terraMat, head, -0.205, 0.17, 0.02).scale.set(0.5, 1, 0.7);
mesh(new THREE.SphereGeometry(0.05, 12, 10), terraMat, head, 0.205, 0.17, 0.02).scale.set(0.5, 1, 0.7);
mesh(new THREE.SphereGeometry(0.027, 10, 8), darkMat, head, -0.078, 0.2, 0.165);
mesh(new THREE.SphereGeometry(0.027, 10, 8), darkMat, head, 0.078, 0.2, 0.165);

// Arms: sage clay, shoulder pad in terracotta, hung from pivot groups.
function buildArm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(0.42 * side, 0.56, 0);
  torso.add(shoulder);
  mesh(new THREE.SphereGeometry(0.13, 16, 12), terraMat, shoulder);
  mesh(new THREE.CapsuleGeometry(0.078, 0.28, 4, 12), sageMat, shoulder, 0, -0.18);
  const elbow = new THREE.Group();
  elbow.position.y = -0.36;
  shoulder.add(elbow);
  mesh(new THREE.CapsuleGeometry(0.066, 0.24, 4, 12), sageMat, elbow, 0, -0.16);
  mesh(new THREE.SphereGeometry(0.095, 14, 12), sageMat, elbow, 0, -0.34).scale.set(0.85, 1.2, 0.85);
  return { shoulder, elbow };
}
// Legs: sage clay, from hip pivot groups on the root.
function buildLeg(side) {
  const hip = new THREE.Group();
  hip.position.set(0.17 * side, 0.92, 0);
  root.add(hip);
  mesh(new THREE.CapsuleGeometry(0.11, 0.32, 4, 14), sageMat, hip, 0, -0.2);
  const knee = new THREE.Group();
  knee.position.y = -0.42;
  hip.add(knee);
  mesh(new THREE.CapsuleGeometry(0.086, 0.3, 4, 12), sageMat, knee, 0, -0.19);
  mesh(new THREE.SphereGeometry(0.11, 14, 12), sageMat, knee, 0, -0.38, 0.08).scale.set(0.95, 0.55, 1.85);
  return { hip, knee };
}
const armL = buildArm(-1);
const armR = buildArm(1);
const legL = buildLeg(-1);
const legR = buildLeg(1);

// Pose library: one function of gait phase, sampled only on the stepped clock.
const TWO_PI = Math.PI * 2;
const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
function turnAmount(t) {
  return smooth((t - (HEAD_AT - 0.7)) / 0.4) * (1 - smooth((t - (HEAD_AT + 0.42)) / 0.43));
}
function pose(p, t) {
  const thL = SWING * Math.cos(p * TWO_PI);
  const thR = SWING * Math.cos((p + 0.5) * TWO_PI);
  const knL = 0.16 + KNEE * Math.max(0, -Math.sin(p * TWO_PI));
  const knR = 0.16 + KNEE * Math.max(0, -Math.sin((p + 0.5) * TWO_PI));
  legL.hip.rotation.x = thL;
  legR.hip.rotation.x = thR;
  legL.knee.rotation.x = knL;
  legR.knee.rotation.x = knR;
  armL.shoulder.rotation.x = -thL * ARM_SWING;
  armR.shoulder.rotation.x = -thR * ARM_SWING;
  armL.elbow.rotation.x = 0.34 + 0.1 * Math.sin(p * TWO_PI);
  armR.elbow.rotation.x = 0.34 + 0.1 * Math.sin((p + 0.5) * TWO_PI);
  torso.rotation.x = 0.13 + 0.025 * Math.sin(2 * p * TWO_PI);
  root.rotation.z = 0.06 * Math.sin(p * TWO_PI);
  root.position.y = -0.05 + 0.04 * Math.abs(Math.sin(p * TWO_PI));
  const turn = turnAmount(t);
  head.rotation.y = -turn * TURN_YAW;
  head.rotation.x = -0.06 * turn;
  head.rotation.z = -0.5 * root.rotation.z;
}

// Registration jitter: every held frame lands a hair off the last.
const jitter = (n, salt) => {
  const s = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return (s - Math.floor(s)) - 0.5;
};
const POSES = Math.floor(CYCLE * STEP_FPS);
const frameEl = document.querySelector('[data-frame]');

let t0 = -1;
function frame(now) {
  requestAnimationFrame(frame);
  if (t0 < 0) t0 = now;
  const elapsed = Math.max(0, (now - t0) / 1000);
  const stepped = Math.floor(elapsed * STEP_FPS) / STEP_FPS;
  const fi = Math.floor(elapsed * STEP_FPS);
  pose(((0.33 + (stepped - GAIT_AT) / CYCLE) % 1 + 1) % 1, stepped);
  camera.position.set(
    CAM_POS.x + jitter(fi, 1) * JIT * 2,
    CAM_POS.y + jitter(fi, 2) * JIT * 1.4,
    CAM_POS.z
  );
  camera.lookAt(CAM_TGT);
  renderer.render(scene, camera);
  frameEl.textContent = String(fi % POSES).padStart(3, '0');
}

window.addEventListener('resize', () => {
  const w = Math.max(8, window.innerWidth);
  const h = Math.max(8, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// Clock zero latches on the first painted frame after the fonts are ready, so the gate's
// capture times (firstMs, then +stepMs, then +2*stepMs) land on the planned poses.
document.fonts.ready.then(() => {
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
});
