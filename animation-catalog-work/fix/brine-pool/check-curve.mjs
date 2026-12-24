// Scratch validation for the brine-pool spill curve reshape. Not part of the catalog.
import * as THREE from '/Users/billyribeiro/clones/animation-catalog/vendor/three/build/three.module.js';

function floorHeight(x, z) {
  const r = Math.hypot(x, z);
  const dunes = Math.sin(x * 0.16) * Math.cos(z * 0.13) * 0.42 + Math.sin(x * 0.31 + z * 0.22) * 0.2;
  const crater = -3.2 * Math.exp(-((r * r) / 92.2));
  const rim = 0.55 * Math.exp(-(((r - 11.8) / 1.7) ** 2));
  return dunes + crater + rim;
}

const camPos = new THREE.Vector3(1.8, 0.8, 1.4);
const camTgt = new THREE.Vector3(9.9, -0.75, -3.6);
const fov = 46, aspect = 16 / 9;

const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 500);
cam.position.copy(camPos);
cam.lookAt(camTgt);
cam.updateProjectionMatrix();
cam.updateMatrixWorld(true);
cam.matrixWorldInverse.copy(cam.matrixWorld).invert();

function project(p) {
  const v = new THREE.Vector3(p.x, p.y, p.z).project(cam);
  return { x: (v.x * 0.5 + 0.5) * 1280, y: (-v.y * 0.5 + 0.5) * 720, z: v.z };
}

// sight-line clearance: sample camera->point, is the line above the floor?
function clearance(p) {
  let minClear = Infinity, at = null;
  for (let i = 1; i <= 60; i++) {
    const t = i / 60;
    const x = camPos.x + (p.x - camPos.x) * t;
    const y = camPos.y + (p.y - camPos.y) * t;
    const z = camPos.z + (p.z - camPos.z) * t;
    const c = y - floorHeight(x, z);
    if (c < minClear) { minClear = c; at = t; }
  }
  return { minClear, at };
}

const halfW = 1.2;
const widthDir = new THREE.Vector3(0.5, 0, 0.866).normalize();
function widthAt(t) { return halfW * (1 + 0.55 * Math.min(1, Math.max(0, (t - 0.4) / 0.6)) ** 2 * 3 * Math.max(0, (t - 0.4) / 0.6) - 0.55 * 0); }
// replicate smoothstep(0.4,1.0,t)
function sm(a, b, x) { const tt = Math.min(1, Math.max(0, (x - a) / (b - a))); return tt * tt * (3 - 2 * tt); }
function wAt(t) { return halfW * (1 + 0.55 * sm(0.4, 1.0, t)); }

function analyze(label, pts) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  console.log(`\n=== ${label} ===`);
  console.log(' t | curve xyz (rounded) | y-floor | edgeL clear/vis | edgeR clear/vis | screen center px');
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const p = curve.getPoint(t);
    const fh = floorHeight(p.x, p.z);
    const margin = p.y - fh;
    const w = wAt(t);
    const eL = p.clone().addScaledVector(widthDir, -w);
    const eR = p.clone().addScaledVector(widthDir, w);
    const mL = eL.y - floorHeight(eL.x, eL.z);
    const mR = eR.y - floorHeight(eR.x, eR.z);
    const cL = clearance(eL).minClear, cR = clearance(eR).minClear;
    const s = project(p);
    console.log(
      `${t.toFixed(3)} | (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}) | ${margin.toFixed(3)} | L ${mL.toFixed(2)}/${cL.toFixed(2)} | R ${mR.toFixed(2)}/${cR.toFixed(2)} | (${s.x.toFixed(0)}, ${s.y.toFixed(0)})`
    );
  }
}

const current = [
  [11.17, 0.32, -6.45],
  [9.87, 0.58, -5.7],
  [9.09, 0.66, -5.25],
  [8.4, 0.05, -4.85],
  [7.62, -0.9, -4.4],
  [6.06, -1.62, -3.5],
];
analyze('CURRENT', current);

const proposed = [
  [11.17, 0.32, -6.45],
  [9.87, 0.58, -5.7],
  [9.09, 0.66, -5.25],
  [8.4, 0.05, -4.85],
  [7.62, -0.55, -4.4],
  [6.62, -1.02, -3.82],
  [6.1, -1.33, -3.53],
];
analyze('PROPOSED-B', proposed);

// where the visible pool shoreline sits on this azimuth (floor crosses pool level y=-1.35)
for (let r = 6.8; r <= 7.6; r += 0.05) {
  const x = r * Math.cos(-Math.PI / 6), z = r * Math.sin(-Math.PI / 6);
  const fh = floorHeight(x, z);
  if (Math.abs(fh + 1.35) < 0.06) console.log(`shore candidate r=${r.toFixed(2)} floor=${fh.toFixed(3)}`);
}
