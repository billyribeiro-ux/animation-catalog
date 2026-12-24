/**
 * Rolling-ball sculpture on a clock-driven loop.
 *
 * One steel marble rides a scripted circuit: a helical lift ribbon up to the top, a brass
 * wire that swoops down into a loop-the-loop, an arc across the front that strikes three
 * hanging chimes, and a return curve that hands the marble back to the lift. The marble's
 * position is a pure function of the page clock (piecewise-linear over arc-length landmarks),
 * so the same three moments land on the same three beats at any frame rate. The camera walks
 * a quarter turn per lap on a radius that keeps the whole sculpture in frame; the circuit's
 * three beats are laid out on azimuths that face the camera at the three capture moments.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.0;          // seconds per full lap of the sculpture
const CLIMB_END = 0.85;    // marble reaches the top of the lift
const LIFT_HOLD_END = 1.6; // marble waits at the top before the drop
const LOOP_IN_T = 3.0;     // enters the loop-the-loop
const LOOP_TOP_A = 3.5;    // slow crest, upside down at the top of the loop
const LOOP_TOP_B = 3.72;
const LOOP_OUT_T = 4.4;    // leaves the loop
const CHIME_TIMES = [6.05, 6.5, 6.95]; // strikes chime 1..3
const HOME_T = 8.8;        // back at the foot of the lift, rests until the next lap
const CAM_RADIUS = 7.0;
const CAM_HEIGHT = 2.6;
const CAM_FOV = 37;
const CAM_SHIFT = 0.6;     // look-at offset that keeps the sculpture right of the copy
const AZ0 = -80;           // camera azimuth at t = 0, degrees
const QUARTER_TURN = Math.PI / 2; // azimuth gained per lap
const MARBLE_R = 0.105;
const WIRE_R = 0.03;
// ---------------------------------------------------------------------------------------------

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const DEG = Math.PI / 180;
// Position at compass azimuth az (deg, 0 = +z), radius r, height y.
const azVec = (az, r, y) => V(r * Math.sin(az * DEG), y, r * Math.cos(az * DEG));

const stage = document.querySelector('[data-stage]');
const lapEl = document.querySelector('[data-lap]');
const sectorEl = document.querySelector('[data-sector]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171108);
scene.fog = new THREE.FogExp2(0x171108, 0.045);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(CAM_FOV, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 80);

// --- Materials --------------------------------------------------------------------------------
const brass = new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 1, roughness: 0.34, envMapIntensity: 1.0 });
const steel = new THREE.MeshStandardMaterial({ color: 0xe8ecef, metalness: 1, roughness: 0.1, envMapIntensity: 1.2 });
const walnut = new THREE.MeshStandardMaterial({ color: 0x52371e, roughness: 0.72, metalness: 0 });

// --- Base and floor ---------------------------------------------------------------------------
const base = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.62, 0.32, 64), walnut);
base.position.y = 0.16;
scene.add(base);
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x171108, roughness: 0.96 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.005;
scene.add(floor);

// --- Spiral lift (top of the tower sits at azimuth -58deg, the first capture's beat) ----------
const LIFT_AXIS = azVec(-70, 0.72, 0);
const SWEEP = 760 * DEG;
const TH_END = -58 * DEG;
const spiralPts = [];
{
  const N = 130;
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const th = TH_END + (1 - f) * SWEEP; // clockwise from above, ending at TH_END
    const r = 2.3 - f * 1.25;
    const y = 0.54 + f * (3.12 - 0.54);
    spiralPts.push(V(LIFT_AXIS.x + r * Math.cos(th), y, LIFT_AXIS.z + r * Math.sin(th)));
  }
}
const spiralCurve = new THREE.CatmullRomCurve3(spiralPts, false, 'centripetal');
const spiralStart = spiralPts[0].clone();
const spiralEnd = spiralPts[spiralPts.length - 1].clone();

// Ribbon ramp: flat strip across the spiral plus a low outer lip that keeps the marble on.
{
  const S = 150;
  const pos = [];
  const idx = [];
  const tangent = V(0, 0, 0);
  const side = V(0, 0, 0);
  for (let i = 0; i <= S; i++) {
    const p = spiralCurve.getPointAt(i / S);
    spiralCurve.getTangentAt(i / S, tangent);
    side.crossVectors(UP, tangent).normalize();
    pos.push(p.x - side.x * 0.12, p.y, p.z - side.z * 0.12);
    pos.push(p.x + side.x * 0.12, p.y, p.z + side.z * 0.12);
    pos.push(p.x + side.x * 0.13, p.y + 0.085, p.z + side.z * 0.13);
  }
  const row = (i) => i * 3;
  for (let i = 0; i < S; i++) {
    const a = row(i), b = row(i + 1);
    idx.push(a, a + 1, b, a + 1, b + 1, b);             // deck
    idx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1); // outer lip
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, brass));
}
// Central screw rod and three spokes.
{
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.24 - 0.32, 12), brass);
  rod.position.set(LIFT_AXIS.x, (3.24 + 0.32) / 2, LIFT_AXIS.z);
  scene.add(rod);
  [0.3, 0.62, 0.88].forEach((f) => {
    const p = spiralCurve.getPointAt(f);
    const a = V(LIFT_AXIS.x, p.y, LIFT_AXIS.z);
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, a.distanceTo(p), 8), brass);
    spoke.position.copy(a).add(p).multiplyScalar(0.5);
    spoke.lookAt(p);
    spoke.rotateX(Math.PI / 2);
    scene.add(spoke);
  });
}

// --- Wire track --------------------------------------------------------------------------------
// The loop stands at azimuth +6deg so the second capture (camera near -43deg) sees its face
// as a fat ellipse; the chime arc runs along the front at azimuths -26..+14deg so the third
// capture (camera near -17deg) looks straight into the swing plane.
const LOOP_C = azVec(6, 1.75, 1.42);
const LOOP_R = 0.72;
const eR = azVec(6, 1, 0); // outward at the loop's azimuth
const loopBottom = LOOP_C.clone().addScaledVector(UP, -LOOP_R);
const loopTop = LOOP_C.clone().addScaledVector(UP, LOOP_R);
const footApproach = loopBottom.clone().addScaledVector(eR, -0.85);

const trackPts = [
  spiralEnd.clone(),                 // 0
  V(-1.25, 2.45, 0.42),              // 1  swoop
  V(-0.8, 1.8, 0.28),                // 2
  V(-0.35, 1.15, 0.52),              // 3
  footApproach.clone(),              // 4  approach to the loop foot
];
for (let a = -76; a <= 266; a += 38) {
  const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG);
  trackPts.push(LOOP_C.clone().addScaledVector(eR, LOOP_R * ca).addScaledVector(UP, LOOP_R * sa)); // 5..14
}
trackPts.push(
  loopBottom.clone().addScaledVector(eR, -0.02), // 15 exit at the foot, moving inward
  V(0.02, 0.86, 1.3),                            // 16 rise toward the chime arc
  azVec(-26, 1.5, 1.03),                         // 17 chime 1
  azVec(-6, 1.5, 1.05),                          // 18 chime 2
  azVec(14, 1.5, 1.06),                          // 19 chime 3
  azVec(24, 1.7, 0.85),                          // 20
  azVec(18, 2.15, 0.62),                         // 21
  spiralStart.clone(),                           // 22 hands the marble back to the lift
);
const trackCurve = new THREE.CatmullRomCurve3(trackPts, false, 'centripetal');
scene.add(new THREE.Mesh(new THREE.TubeGeometry(trackCurve, 520, WIRE_R, 8), brass));

// Small cup where the return track hands the marble to the lift.
{
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.05, 0.1, 16, 1, true), brass);
  cup.position.copy(spiralStart).addScaledVector(UP, 0.03);
  scene.add(cup);
}

// Parallel-transported up vectors along the track: inside the loop the up vector turns with
// the wire, so the marble rides on the inside of the loop and is upside down at its crest.
const FR = 1024;
const trackUps = [];
{
  let up = UP.clone();
  const tan = V(0, 0, 0);
  for (let i = 0; i < FR; i++) {
    const u = i / FR;
    trackCurve.getTangentAt(u, tan);
    up = up.clone().addScaledVector(tan, -up.dot(tan)).normalize();
    trackUps.push(up);
  }
}
const upAt = (u) => {
  const f = Math.min(FR - 1.001, Math.max(0, u * FR));
  const i = Math.floor(f);
  return trackUps[i].clone().lerp(trackUps[Math.min(FR - 1, i + 1)], f - i).normalize();
};

// Landmark arc-length positions on the track. The curve passes through every control point,
// so cumulative chord length locates each control point on the curve's 0..1 parameter; a
// short local nearest-point search then snaps a landmark onto the wire itself.
const ctrlU = (() => {
  const acc = [0];
  let sum = 0;
  for (let i = 1; i < trackPts.length; i++) {
    sum += trackPts[i].distanceTo(trackPts[i - 1]);
    acc.push(sum);
  }
  return acc.map((a) => a / sum);
})();
function nearestIn(target, from, to) {
  let best = from, bd = 1e9;
  for (let i = 0; i <= 400; i++) {
    const u = Math.min(1, Math.max(0, from + (to - from) * (i / 400)));
    const d = trackCurve.getPointAt(u).distanceTo(target);
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}
const uLoopIn = (ctrlU[4] + ctrlU[5]) / 2;
const uLoopOut = (ctrlU[14] + ctrlU[15]) / 2;
const uLoopTop = nearestIn(loopTop, ctrlU[9] - 0.05, ctrlU[10] + 0.05);
const chimeU = [17, 18, 19].map((k) => nearestIn(trackPts[k], ctrlU[k] - 0.04, ctrlU[k] + 0.04));

// --- Loop struts, chime frame, supports --------------------------------------------------------
[30, -30].forEach((a) => {
  const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG);
  const top = LOOP_C.clone().addScaledVector(eR, LOOP_R * ca).addScaledVector(UP, LOOP_R * sa);
  const foot = V(top.x, 0.32, top.z);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, foot.distanceTo(top) - 0.09, 8), brass);
  strut.position.copy(foot).add(top).multiplyScalar(0.5).addScaledVector(eR, -0.04);
  strut.lookAt(top);
  strut.rotateX(Math.PI / 2);
  scene.add(strut);
});
[[trackPts[2].x, trackPts[2].y, trackPts[2].z], [trackPts[21].x, trackPts[21].y, trackPts[21].z]].forEach(([x, y, z]) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, y - 0.32 - 0.05, 8), walnut);
  post.position.set(x, (y - 0.05 + 0.32) / 2, z);
  scene.add(post);
});

// Chimes: brass tubes hanging from a crossbar carried by two walnut posts.
const chimes = [];
{
  const barY = 1.7;
  [azVec(-30, 1.55, barY), azVec(18, 1.55, barY)].forEach((p) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, barY - 0.32, 10), walnut);
    post.position.set(p.x, (barY + 0.32) / 2, p.z);
    scene.add(post);
  });
  const barA = azVec(-30, 1.55, barY), barB = azVec(18, 1.55, barY);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, barA.distanceTo(barB), 10), brass);
  bar.position.copy(barA).add(barB).multiplyScalar(0.5);
  bar.lookAt(barB);
  bar.rotateX(Math.PI / 2);
  scene.add(bar);
  chimeU.forEach((u) => {
    const p = trackCurve.getPointAt(u);
    const tan = trackCurve.getTangentAt(u);
    const axis = new THREE.Vector3().crossVectors(UP, tan).normalize();
    const pivot = new THREE.Group();
    pivot.position.set(p.x, barY - 0.04, p.z);
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6), brass);
    hook.position.y = -0.035;
    pivot.add(hook);
    const tubeMat = brass.clone();
    tubeMat.emissive = new THREE.Color(0x5a2c00);
    tubeMat.emissiveIntensity = 0;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.62, 14, 1, true), tubeMat);
    tube.position.y = -0.38;
    pivot.add(tube);
    scene.add(pivot);
    chimes.push({ pivot, axis, mat: tubeMat, hitAt: -1 });
  });
}

// --- Marble ------------------------------------------------------------------------------------
const marble = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R, 24, 16), steel);
scene.add(marble);

// --- Scripted lap: piecewise-linear arc-length over time ---------------------------------------
const knots = [
  [0.0, 0],
  [CLIMB_END, 1.0],
  [LIFT_HOLD_END, 1.0],
  [LOOP_IN_T, 1 + uLoopIn],
  [LOOP_TOP_A, 1 + uLoopTop],
  [LOOP_TOP_B, 1 + uLoopTop],
  [LOOP_OUT_T, 1 + uLoopOut],
  [CHIME_TIMES[0], 1 + chimeU[0]],
  [CHIME_TIMES[1], 1 + chimeU[1]],
  [CHIME_TIMES[2], 1 + chimeU[2]],
  [HOME_T, 2.0],
  [LOOP, 2.0],
];
function lapPosition(t) {
  const tc = ((t % LOOP) + LOOP) % LOOP;
  for (let i = 0; i < knots.length - 1; i++) {
    const [t0, u0] = knots[i];
    const [t1, u1] = knots[i + 1];
    if (tc <= t1) return u0 + ((tc - t0) / Math.max(1e-6, t1 - t0)) * (u1 - u0);
  }
  return 0;
}

const spiralLen = spiralCurve.getLength();
const trackLen = trackCurve.getLength();
const totalLen = spiralLen + trackLen;

const marblePos = V(0, 0, 0);
const marbleTan = V(0, 0, 0);
const marbleUp = V(0, 0, 0);
const marbleSide = V(0, 0, 0);
const rollQuat = new THREE.Quaternion();
const alignQuat = new THREE.Quaternion();
const upBasis = V(0, 1, 0);

function placeMarble(g) {
  if (g < 1) {
    spiralCurve.getPointAt(Math.min(1, g), marblePos);
    spiralCurve.getTangentAt(Math.min(1, g), marbleTan);
    marbleUp.copy(UP);
  } else {
    const u = Math.min(1, g - 1);
    trackCurve.getPointAt(u, marblePos);
    trackCurve.getTangentAt(u, marbleTan);
    marbleUp.copy(upAt(u));
  }
  marbleSide.crossVectors(marbleTan, marbleUp).normalize();
  marblePos.addScaledVector(marbleUp, WIRE_R + MARBLE_R);
  marble.position.copy(marblePos);
  const roll = (g * totalLen) / MARBLE_R;
  rollQuat.setFromAxisAngle(marbleSide, roll);
  alignQuat.setFromUnitVectors(upBasis, marbleUp);
  marble.quaternion.copy(rollQuat).multiply(alignQuat);
}

// --- Lights ------------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0x8f95a8, 0x241708, 0.5));
const key = new THREE.DirectionalLight(0xfff0dd, 1.25);
key.position.set(4.5, 7.5, 3);
scene.add(key);
const rim = new THREE.PointLight(0xffa04a, 35, 30, 2);
rim.position.set(-5, 3.2, -4);
scene.add(rim);
const pool = new THREE.SpotLight(0xffe0b8, 130, 20, 0.55, 0.6, 1.6);
pool.position.set(0.8, 8.5, 1.2);
pool.target.position.set(0, 0.6, 0);
scene.add(pool, pool.target);

// --- Readout and camera ------------------------------------------------------------------------
const SECTORS = [
  [1.005, 'Spiral lift'],
  [1 + uLoopIn, 'The drop'],
  [1 + uLoopOut, 'Loop-the-loop'],
  [1 + chimeU[2], 'The chimes'],
  [2.01, 'The return'],
];
function sectorFor(g) {
  for (const [limit, name] of SECTORS) if (g < limit) return name;
  return 'The return';
}

const camPos = V(0, 0, 0);
const camDir = V(0, 0, 0);
const camRight = V(0, 0, 0);
const lookTarget = V(0, 0, 0);
function updateCamera(elapsed) {
  const az = (AZ0 + (elapsed / LOOP) * 90) * DEG;
  camPos.set(Math.sin(az) * CAM_RADIUS, CAM_HEIGHT, Math.cos(az) * CAM_RADIUS);
  camDir.set(0, 1.35, 0).sub(camPos);
  camRight.crossVectors(camDir, UP).normalize();
  lookTarget.set(0, 1.35, 0).addScaledVector(camRight, -CAM_SHIFT);
  camera.position.copy(camPos);
  camera.lookAt(lookTarget);
}

// --- Frame loop --------------------------------------------------------------------------------
let t0 = -1;
document.fonts.ready.then(() => { if (t0 < 0) t0 = performance.now(); });

let prevG = 0;
function render(nowMs) {
  const elapsed = t0 < 0 ? 0 : Math.max(0, (nowMs - t0) / 1000);
  const g = lapPosition(elapsed);

  // Chime strikes: detect the marble crossing each chime's arc position.
  const gg = g >= prevG ? g : g + 2;
  chimes.forEach((c, i) => {
    const x = 1 + chimeU[i];
    if (prevG < x && gg >= x) c.hitAt = elapsed;
    const dt = elapsed - c.hitAt;
    const ang = c.hitAt >= 0 && dt >= 0 ? 0.6 * Math.exp(-1.8 * dt) * Math.sin(7 * dt) : 0;
    c.pivot.quaternion.setFromAxisAngle(c.axis, ang);
    c.mat.emissiveIntensity = c.hitAt >= 0 ? 1.2 * Math.exp(-6 * Math.max(0, dt)) : 0;
  });
  prevG = g;

  placeMarble(g % 2);
  updateCamera(elapsed);

  lapEl.textContent = String(1 + Math.floor(elapsed / LOOP));
  sectorEl.textContent = sectorFor(g % 2);

  renderer.render(scene, camera);
  requestAnimationFrame(render);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

placeMarble(0);
updateCamera(0);
renderer.render(scene, camera);
requestAnimationFrame(render);
