/**
 * Skinned spine arm reach.
 *
 * A rope-like arm is a SkinnedMesh tubed along a rest curve, weighted to a chain of twelve
 * bones (four influences per vertex, two active, so bending stays smooth). Each frame a
 * FABRIK solve reaches the joint chain toward the pointer's position on the arm plane, the
 * displayed joints chase the solution with per-joint spring rates (the tip lags most, which
 * is the follow-through), and near the lime target ring the last two joints are pulled onto
 * the ring's circumference so the tip visibly coils around it. The readout reports the
 * leading vertebra's angle from the solved geometry itself.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ARM_LEN = 5.9;        // total arm length
const BONES = 12;
const WAKE_MS = 120;        // the arm starts reaching after this much pointer stillness-free time
const RING_R = 0.5;
const HOOK_PULL = 0.94;     // how far onto the ring circumference the tip is pulled
const TIP_LERP = 6.5;       // spring rate of the tip joint (per second)
const BASE_LERP = 14.0;     // spring rate of the first joint
const RING_LERP = 6.0;      // ring chase rate
const REACH_MAX = 0.95;     // fraction of ARM_LEN the tip will stretch to
// ---------------------------------------------------------------------------------------------

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const YUP = V(0, 1, 0);
const stage = document.querySelector('[data-stage]');
const angleEl = document.querySelector('[data-angle]');

const FLOOR_Y = -2.0;
const BASE = V(3.18, -0.9, 0);       // arm root, screen bottom right
const DOCK = V(1.35, -0.95, 0);      // resting place of the target ring
const SEG = ARM_LEN / BONES;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcbc7bd);
scene.fog = new THREE.Fog(0xcbc7bd, 11, 30);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 60);
camera.position.set(0, 1.7, 8.4);
camera.lookAt(0, 0.85, 0);

// --- Studio ------------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0xfafaf6, 0x8e8a82, 0.75));
const key = new THREE.DirectionalLight(0xfff6ea, 0.85);
key.position.set(2.5, 4.5, 3.5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -5.5;
key.shadow.camera.right = 5.5;
key.shadow.camera.top = 3.5;
key.shadow.camera.bottom = -3.5;
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 16;
key.shadow.bias = -0.0006;
scene.add(key);
const fill = new THREE.DirectionalLight(0xe2e6ef, 0.28);
fill.position.set(-4, 2.5, 1);
scene.add(fill);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(30, 48),
  new THREE.MeshStandardMaterial({ color: 0xbdb9af, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = FLOOR_Y;
floor.receiveShadow = true;
scene.add(floor);

// Arm mount pillar.
{
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.5, 1.1, 24),
    new THREE.MeshStandardMaterial({ color: 0x6e7268, roughness: 0.55, metalness: 0.3 })
  );
  pillar.position.set(BASE.x, FLOOR_Y + 0.55, BASE.z);
  pillar.castShadow = true;
  scene.add(pillar);
  const joint = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0x2b2e3e, roughness: 0.4 })
  );
  joint.position.copy(BASE);
  joint.castShadow = true;
  scene.add(joint);
}

// Pedestal the ring rests on while docked.
{
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.42, 0.55, 20),
    new THREE.MeshStandardMaterial({ color: 0x6f6a60, roughness: 0.6 })
  );
  ped.position.set(DOCK.x, FLOOR_Y + 0.275, DOCK.z);
  ped.castShadow = true;
  scene.add(ped);
}

// Target ring.
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(RING_R, 0.055, 14, 40),
  new THREE.MeshStandardMaterial({
    color: 0xa8d822,
    emissive: 0x5d7a10,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  })
);
ring.position.copy(DOCK);
ring.castShadow = true;
scene.add(ring);

// --- Rest pose: lead-in, then a clockwise coil around the docked ring ---------------------------
const restPts = [];
{
  let p = BASE.clone();
  restPts.push(p.clone());
  let inCoil = false;
  for (let i = 0; i < BONES; i++) {
    const r = Math.hypot(p.x - DOCK.x, p.y - DOCK.y);
    let ang;
    if (!inCoil && r > 0.85) {
      ang = Math.atan2(DOCK.y - p.y, DOCK.x - p.x) + 0.22;
    } else {
      inCoil = true;
      ang = Math.atan2(p.y - DOCK.y, p.x - DOCK.x) - SEG / Math.max(0.44, r);
    }
    let np = V(p.x + Math.cos(ang) * SEG, p.y + Math.sin(ang) * SEG, Math.sin(i * 0.8) * 0.03);
    if (inCoil) {
      // Hold the coil on a radius just outside the ring torus (0.5 + 0.055) so the rope
      // encircles it without touching: nothing passes through a solid.
      const d = V(np.x - DOCK.x, np.y - DOCK.y, 0);
      d.setLength(d.length() + (0.72 - d.length()) * 0.35);
      np = V(DOCK.x + d.x, DOCK.y + d.y, np.z);
    }
    restPts.push(np);
    p = np;
  }
}

// --- Bone chain (added to the scene before binding, so rest inverses are true) ------------------
const bones = [];
{
  let parent = null;
  for (let i = 0; i < BONES; i++) {
    const b = new THREE.Bone();
    if (i === 0) b.position.copy(restPts[0]);
    else b.position.set(0, SEG, 0);
    if (parent) parent.add(b);
    bones.push(b);
    parent = b;
  }
}
scene.add(bones[0]);

// Joint state the render loop solves. Declared here so the bones can be posed along the
// authored rest coil BEFORE the skeleton captures its inverse bind matrices — the chain is
// built with identity rotations, so skipping this step would bind against a straight
// column and fold every later pose.
const pts = restPts.map((p) => p.clone());
const solved = restPts.map((p) => p.clone());
const wq = [];
for (let i = 0; i < BONES; i++) wq.push(new THREE.Quaternion());
const qParentInv = new THREE.Quaternion();
const dirTmp = V(0, 0, 0);
poseBones();
bones[0].updateMatrixWorld(true);
const skeleton = new THREE.Skeleton(bones);

// --- Skinned tube geometry: four influences per vertex, two active ------------------------------
const RINGS = 56;
const RADIAL = 12;
const geo = new THREE.BufferGeometry();
{
  const pos = [];
  const idx = [];
  const skinIdx = [];
  const skinW = [];
  const n1 = V(0, 0, 0);
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS;
    const s = t * BONES;
    const i0 = Math.min(BONES - 0.001, s);
    const k = Math.floor(i0);
    const c = restPts[k].clone().lerp(restPts[k + 1], i0 - k);
    const e = Math.min(1, t + 0.02), b0 = Math.max(0, t - 0.02);
    const tan = restCenter2(e, b0);
    n1.crossVectors(tan, V(0, 0, 1)).normalize();
    const rad = 0.045 + 0.125 * Math.pow(1 - t, 0.8);
    const w = t * (BONES - 1);
    const a = Math.min(BONES - 1, Math.floor(w));
    const b = Math.min(BONES - 1, a + 1);
    const f = w - a;
    for (let s2 = 0; s2 <= RADIAL; s2++) {
      const th = (s2 / RADIAL) * Math.PI * 2;
      const cs = Math.cos(th) * rad, sn = Math.sin(th) * rad;
      // Cross-section: n1 is the in-plane normal, the z axis the out-of-plane one.
      pos.push(c.x + n1.x * cs, c.y + n1.y * cs, c.z + sn);
      skinIdx.push(a, b, 0, 0);
      skinW.push(1 - f, f, 0, 0);
    }
  }
  const row = RINGS + 1;
  for (let r = 0; r < RINGS; r++) {
    for (let s2 = 0; s2 < RADIAL; s2++) {
      const a = r * (RADIAL + 1) + s2;
      const b = (r + 1) * (RADIAL + 1) + s2;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinW, 4));
  geo.setIndex(idx);
  geo.computeVertexNormals();
}
function restCenter2(e, b0) {
  const cA = restAt(e), cB = restAt(b0);
  return cA.sub(cB).normalize();
}
function restAt(t) {
  const s = t * BONES;
  const i = Math.min(BONES - 0.001, s);
  const k = Math.floor(i);
  return restPts[k].clone().lerp(restPts[k + 1], i - k);
}

const armMat = new THREE.MeshStandardMaterial({ color: 0x34388a, roughness: 0.5, metalness: 0 });
const arm = new THREE.SkinnedMesh(geo, armMat);
scene.add(arm);
arm.bind(skeleton, new THREE.Matrix4());

// --- Pointer and solver -------------------------------------------------------------------------
const tmpA = V(0, 0, 0);
const ringPos = DOCK.clone();
const reachTarget = V(0, 0, 0);

let pointerWorld = DOCK.clone();
let pointerActive = false;
let firstSeen = -1;
let lastT = -1;

const ndc = new THREE.Vector2();
function updatePointerWorld(clientX, clientY) {
  const el = renderer.domElement.getBoundingClientRect();
  ndc.set(((clientX - el.left) / el.width) * 2 - 1, -((clientY - el.top) / el.height) * 2 + 1);
  const v = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(camera);
  const dir = v.sub(camera.position).normalize();
  const t = (0 - camera.position.z) / dir.z;
  pointerWorld.copy(camera.position).addScaledVector(dir, t);
}
window.addEventListener('pointermove', (e) => {
  updatePointerWorld(e.clientX, e.clientY);
  if (firstSeen < 0) firstSeen = performance.now();
  pointerActive = true;
});
document.documentElement.addEventListener('pointerleave', () => {
  pointerActive = false;
});

// Reach solve: place the joints along a quadratic bow curve from the base to the target.
// The bow's side follows the current tip (so the arc keeps the arm's approach side and moves
// continuously) and its size grows with the unused slack, easing to a straight reach as the
// pointer nears the arm's full span. Smooth by construction — no iterative solver folds.
function solveArc(target) {
  tmpA.copy(target).sub(BASE);
  const maxD = ARM_LEN * REACH_MAX;
  if (tmpA.length() > maxD) {
    tmpA.setLength(maxD);
    target = V(BASE.x + tmpA.x, BASE.y + tmpA.y, BASE.z + tmpA.z);
  }
  const axis = tmpA.lengthSq() > 1e-10 ? tmpA.clone().normalize() : V(0, 1, 0);
  const dist = target.distanceTo(BASE);
  const slack = Math.max(0, ARM_LEN * 0.97 - dist);
  // Bow side: from the current tip, projected perpendicular to the base-target axis.
  const bowDir = pts[BONES].clone().sub(BASE);
  bowDir.addScaledVector(axis, -bowDir.dot(axis));
  if (bowDir.lengthSq() < 0.05) bowDir.set(0, 1, 0).addScaledVector(axis, -axis.y);
  if (bowDir.lengthSq() < 1e-6) bowDir.set(1, 0, 0);
  bowDir.normalize();
  const mid = BASE.clone().add(target).multiplyScalar(0.5);

  // Grow the bow until the curve uses (almost) the whole arm: joints must never pile up at
  // the end, or the skinned tube stretches into a straight thin line.
  let bowLen = Math.min(1.5, slack * 0.5);
  let samp = null;
  let total = 0;
  for (let k = 0; k < 7; k++) {
    const ctrl = mid.clone().addScaledVector(bowDir, bowLen);
    samp = [];
    total = 0;
    let prev = BASE.clone();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const q = V(
        (1 - t) * (1 - t) * BASE.x + 2 * (1 - t) * t * ctrl.x + t * t * target.x,
        (1 - t) * (1 - t) * BASE.y + 2 * (1 - t) * t * ctrl.y + t * t * target.y,
        (1 - t) * (1 - t) * BASE.z + 2 * (1 - t) * t * ctrl.z + t * t * target.z
      );
      total += q.distanceTo(prev);
      samp.push({ p: q, s: total });
      prev = q;
    }
    if (total >= ARM_LEN * 0.97 || bowLen >= 2.2) break;
    bowLen = Math.min(2.2, bowLen * 1.35 + 0.05);
  }
  const span = Math.min(ARM_LEN, total);
  for (let i = 0; i <= BONES; i++) {
    const s = Math.min(span, i * SEG);
    let k = 1;
    while (k < samp.length && samp[k].s < s) k++;
    const a = samp[k - 1], b = samp[k];
    const f = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
    solved[i].copy(a.p).lerp(b.p, f);
  }

  // Wrap the last two joints onto the ring's rim so the tip visibly coils around it. The
  // wrap angle is relative to the arc's arrival heading, so the coil keeps the approach side.
  let e = solved[BONES].clone().sub(solved[BONES - 2]);
  if (e.lengthSq() < 1e-6) e.copy(target).sub(BASE);
  const distC = solved[BONES].distanceTo(target);
  const hh = Math.max(0, Math.min(1, (RING_R * 2.6 - distC) / (RING_R * 1.3)));
  if (hh > 0.01) {
    const a0 = Math.atan2(e.y, e.x);
    const tip = V(target.x + Math.cos(a0 + 2.27) * RING_R * 0.94, target.y + Math.sin(a0 + 2.27) * RING_R * 0.94, target.z);
    const kn = V(target.x + Math.cos(a0 + 1.05) * RING_R * 1.02, target.y + Math.sin(a0 + 1.05) * RING_R * 1.02, target.z);
    solved[BONES].lerp(tip, hh);
    solved[BONES - 1].lerp(kn, hh);
  }
}

function poseBones() {
  for (let i = 0; i < BONES; i++) {
    dirTmp.copy(pts[i + 1]).sub(pts[i]);
    if (dirTmp.lengthSq() < 1e-10) dirTmp.set(0, -1, 0);
    else dirTmp.normalize();
    wq[i].setFromUnitVectors(YUP, dirTmp);
  }
  bones[0].position.copy(pts[0]);
  bones[0].quaternion.copy(wq[0]);
  for (let i = 1; i < BONES; i++) {
    qParentInv.copy(wq[i - 1]).invert();
    bones[i].quaternion.copy(qParentInv).multiply(wq[i]);
  }
}

// --- Frame loop ---------------------------------------------------------------------------------
function render(now) {
  // Advance in real wall-clock time (guarded against long stalls) so the pose settles
  // before a capture even when the software renderer runs at a few frames per second.
  const dt = lastT < 0 ? 0.016 : Math.min(0.25, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;

  const awake = pointerActive && firstSeen >= 0 && now - firstSeen >= WAKE_MS;
  reachTarget.copy(awake ? pointerWorld : DOCK);

  // Ring chases its target (pointer while awake, dock otherwise).
  tmpA.copy(reachTarget).sub(ringPos).multiplyScalar(Math.min(1, RING_LERP * dt));
  ringPos.add(tmpA);
  ring.position.copy(ringPos);
  ring.quaternion.copy(camera.quaternion);

  // Awake: reach the pointer along the bow curve. Asleep: return to the authored coil
  // around the docked ring.
  if (awake) {
    solveArc(reachTarget);
  } else {
    for (let i = 0; i <= BONES; i++) solved[i].copy(restPts[i]);
  }

  // Follow-through: each joint chases the solution; the tip lags most.
  pts[0].copy(BASE);
  for (let i = 1; i <= BONES; i++) {
    const rate = BASE_LERP - (i / BONES) * (BASE_LERP - TIP_LERP);
    tmpA.copy(solved[i]).sub(pts[i]).multiplyScalar(Math.min(1, rate * dt));
    pts[i].add(tmpA);
  }

  poseBones();
  if (window.__armDebug) {
    window.__armDebug.pts = pts.map((p) => [+p.x.toFixed(2), +p.y.toFixed(2)]);
    window.__armDebug.scene = scene;
  }

  // Readout: angle of the leading vertebra (the tip-most bone) against the horizon.
  dirTmp.copy(pts[BONES]).sub(pts[BONES - 1]);
  const deg = (Math.atan2(dirTmp.y, Math.hypot(dirTmp.x, dirTmp.z)) * 180) / Math.PI;
  angleEl.textContent = (deg >= 0 ? '+' : '−') + Math.abs(deg).toFixed(1) + '°';

  renderer.render(scene, camera);
  requestAnimationFrame(render);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

poseBones();
renderer.render(scene, camera);
requestAnimationFrame(render);
