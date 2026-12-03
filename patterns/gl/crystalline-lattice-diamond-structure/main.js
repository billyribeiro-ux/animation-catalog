/**
 * Diamond cubic lattice. The crystallographic 8-point basis of the diamond structure is
 * repeated over a grid of unit cells, atoms become one InstancedMesh of glowing spheres and
 * bonds one InstancedMesh of cylinders stretched between nearest neighbours. A luminous
 * sweep climbs the structure while it turns.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELLS = 3; // unit cells per axis
const LATTICE_A = 1.15; // cubic cell edge, world units
const BOND_CUTOFF = 0.62; // max distance for a bond, in units of the cell edge
const KEEP_RADIUS = 1.72; // keep atoms within this radius of the lattice centre, in cells
const SPIN = 0.24; // turntable speed of the lattice, rad/s
const SWEEP_SPEED = 0.5; // sweep climbs per second
const SWEEP_WIDTH = 0.34; // vertical falloff of the sweep glow
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutAtoms = document.querySelector('[data-atoms]');
const readoutBonds = document.querySelector('[data-bonds]');
const readoutSweep = document.querySelector('[data-sweep]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060b0a');
scene.fog = new THREE.FogExp2('#060b0a', 0.07);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

// Diamond cubic basis: 4 fcc positions plus the 4 interior tetrahedral sites.
const BASIS = [
  [0, 0, 0],
  [0, 0.5, 0.5],
  [0.5, 0, 0.5],
  [0.5, 0.5, 0],
  [0.25, 0.25, 0.25],
  [0.25, 0.75, 0.75],
  [0.75, 0.25, 0.75],
  [0.75, 0.75, 0.25],
];

const MID = CELLS / 2 - 0.125; // centre coordinate of the generated grid
const atoms = [];
const seen = new Set();
for (let i = 0; i < CELLS; i++) {
  for (let j = 0; j < CELLS; j++) {
    for (let k = 0; k < CELLS; k++) {
      for (const [bx, by, bz] of BASIS) {
        const x = i + bx - MID;
        const y = j + by - MID;
        const z = k + bz - MID;
        const key = `${i + bx}|${j + by}|${k + bz}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (Math.hypot(x, y, z) <= KEEP_RADIUS) {
          atoms.push(new THREE.Vector3(x, y, z).multiplyScalar(LATTICE_A));
        }
      }
    }
  }
}

const cut = BOND_CUTOFF * LATTICE_A;
const bonds = [];
for (let a = 0; a < atoms.length; a++) {
  for (let b = a + 1; b < atoms.length; b++) {
    if (atoms[a].distanceTo(atoms[b]) < cut) bonds.push([a, b]);
  }
}

const lattice = new THREE.Group();
scene.add(lattice);

// Atoms: unlit glowing spheres, tinted per instance by the sweep.
const atomMesh = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.085, 16, 12),
  new THREE.MeshBasicMaterial({ toneMapped: false }),
  atoms.length
);
const dummy = new THREE.Object3D();
atoms.forEach((p, i) => {
  dummy.position.copy(p);
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  atomMesh.setMatrixAt(i, dummy.matrix);
});
lattice.add(atomMesh);

// Bonds: thin cylinders, one instance per pair, stretched and aimed.
const bondMesh = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.02, 0.02, 1, 6, 1, true),
  new THREE.MeshBasicMaterial({ toneMapped: false }),
  bonds.length
);
const dir = new THREE.Vector3();
const mid = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const quat = new THREE.Quaternion();
const bondMid = [];
bonds.forEach(([a, b], i) => {
  dir.subVectors(atoms[b], atoms[a]);
  const len = dir.length();
  mid.addVectors(atoms[a], atoms[b]).multiplyScalar(0.5);
  bondMid.push(mid.y);
  dummy.position.copy(mid);
  dummy.quaternion.setFromUnitVectors(up, dir.normalize());
  dummy.scale.set(1, len, 1);
  dummy.updateMatrix();
  bondMesh.setMatrixAt(i, dummy.matrix);
});
lattice.add(bondMesh);

// Soft additive halos behind every atom.
const haloCanvas = document.createElement('canvas');
haloCanvas.width = haloCanvas.height = 64;
const hctx = haloCanvas.getContext('2d');
const haloGrad = hctx.createRadialGradient(32, 32, 0, 32, 32, 32);
haloGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
haloGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.32)');
haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
hctx.fillStyle = haloGrad;
hctx.fillRect(0, 0, 64, 64);
const haloTex = new THREE.CanvasTexture(haloCanvas);

const haloGeo = new THREE.BufferGeometry();
const haloPos = new Float32Array(atoms.length * 3);
atoms.forEach((p, i) => {
  haloPos[i * 3] = p.x;
  haloPos[i * 3 + 1] = p.y;
  haloPos[i * 3 + 2] = p.z;
});
haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
lattice.add(
  new THREE.Points(
    haloGeo,
    new THREE.PointsMaterial({
      map: haloTex,
      color: 0x5fc4e8,
      size: 0.3,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
);

readoutAtoms.textContent = String(atoms.length);
readoutBonds.textContent = String(bonds.length);

// Sweep colours, recomputed per frame.
const atomCool = new THREE.Color('#79c2df');
const atomBase = new THREE.Color('#a7d9ea');
const atomHot = new THREE.Color('#f2fdff');
const bondCool = new THREE.Color('#31454e');
const bondHot = new THREE.Color('#bff4ff');
const tmpColor = new THREE.Color();

const span = KEEP_RADIUS * LATTICE_A;
const pad = SWEEP_WIDTH * 1.8;

function applySweep(t) {
  const cycle = ((t * SWEEP_SPEED) % 1) * (2 * (span + pad));
  const sweepY = -(span + pad) + cycle;
  let lit = 0;
  for (let i = 0; i < atoms.length; i++) {
    const g = Math.exp(-(((atoms[i].y - sweepY) / SWEEP_WIDTH) ** 2));
    tmpColor.copy(atomBase).lerp(atomHot, g);
    atomMesh.setColorAt(i, tmpColor);
    if (g > 0.4) lit++;
  }
  atomMesh.instanceColor.needsUpdate = true;
  for (let i = 0; i < bonds.length; i++) {
    const g = Math.exp(-(((bondMid[i] - sweepY) / (SWEEP_WIDTH * 1.4)) ** 2));
    tmpColor.copy(bondCool).lerp(bondHot, g);
    bondMesh.setColorAt(i, tmpColor);
  }
  bondMesh.instanceColor.needsUpdate = true;
  return Math.round((lit / atoms.length) * 100);
}

function frame(now) {
  const t = now / 1000;
  lattice.rotation.y = t * SPIN;
  camera.position.set(4.4 + Math.sin(t * 0.06) * 1.1, 2.3, 5.5 + Math.cos(t * 0.06) * 1.1);
  camera.lookAt(0, 0, 0);
  const lit = applySweep(t);
  renderer.render(scene, camera);
  readoutSweep.textContent = String(lit).padStart(2, '0');
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

lattice.rotation.y = 0.7;
applySweep(0);
renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
