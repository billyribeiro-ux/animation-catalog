/**
 * Instanced floor assembly. Every slab and column is one instance inside two InstancedMeshes;
 * scroll progress decides how far each part has travelled from its scattered start toward its
 * slot in the tower, so the same scrub stacks the frame forward and unbuilds it backward.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the build lags behind the scroll
const FLOORS = 26; // storeys
const FLOOR_H = 1.15; // world height per storey
const SLAB_SIZE = [9, 0.42, 9];
const COLUMN_SIZE = [0.34, 0.73, 0.34];
const COLUMN_INSET = 3.6; // columns in from the slab edge
const BUILD_SPAN = 0.72; // progress window over which all floors arrive
const FLIGHT_TIME = 0.2; // progress each part takes to fly into its slot
const SPIRE_H = 6; // mast height above the roof
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const structureEl = document.querySelector('[data-structure]');
const floorEl = document.querySelector('[data-floor]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x232a3d);
scene.fog = new THREE.Fog(0x232a3d, 42, 135);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);

scene.add(new THREE.HemisphereLight(0x8fa3d9, 0x2a2430, 0.85));
const key = new THREE.DirectionalLight(0xffa168, 1.5);
key.position.set(-24, 34, 18);
scene.add(key);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(110, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x1e2434, roughness: 1 })
);
scene.add(ground);

const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(13, 0.6, 13),
  new THREE.MeshStandardMaterial({ color: 0x2b3348, roughness: 0.8 })
);
plinth.position.y = 0.3;
scene.add(plinth);

// Blueprint guides: four corner masts and the footprint, always visible.
const TOP_Y = 0.55 + (FLOORS - 1) * FLOOR_H + 0.21 + COLUMN_SIZE[1] + 0.365;
{
  const g = [];
  const c = COLUMN_INSET + 0.9;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    g.push(sx * c, 0.2, sz * c, sx * c, TOP_Y, sz * c);
  }
  const e = 4.5;
  g.push(-e, 0.06, -e, e, 0.06, -e, e, 0.06, -e, e, 0.06, e, e, 0.06, e, -e, 0.06, e, -e, 0.06, e, -e, 0.06, -e);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g, 3));
  scene.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8fa3c8, transparent: true, opacity: 0.18 })));
}

const slabMat = new THREE.MeshStandardMaterial({
  color: 0x333d55,
  roughness: 0.58,
  metalness: 0.22,
  emissive: 0xff9a5e,
  emissiveIntensity: 0.07,
});
const colMat = new THREE.MeshStandardMaterial({ color: 0x414c68, roughness: 0.5, metalness: 0.3 });
const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(...SLAB_SIZE), slabMat, FLOORS);
const columns = new THREE.InstancedMesh(new THREE.BoxGeometry(...COLUMN_SIZE), colMat, FLOORS * 4);
slabs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
columns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
slabs.frustumCulled = false;
columns.frustumCulled = false;
scene.add(slabs, columns);

let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const parts = [];
function makePart(mesh, index, final, start) {
  const a = random() * Math.PI * 2;
  const r = 14 + random() * 24;
  parts.push({
    mesh,
    index,
    start,
    fx: final[0],
    fy: final[1],
    fz: final[2],
    sx: Math.cos(a) * r,
    sy: 18 + random() * 36,
    sz: Math.sin(a) * r - 4,
    spin: (random() - 0.5) * 2.6,
  });
}

for (let i = 0; i < FLOORS; i++) {
  const slabY = 0.55 + i * FLOOR_H;
  // Starting well before 0 leaves the first floors standing when the page opens.
  const start = (i / (FLOORS - 1)) * BUILD_SPAN - 0.24;
  makePart(slabs, i, [0, slabY, 0], start);
  for (let k = 0; k < 4; k++) {
    const x = (k & 1 ? 1 : -1) * COLUMN_INSET;
    const z = (k & 2 ? 1 : -1) * COLUMN_INSET;
    makePart(columns, i * 4 + k, [x, slabY + 0.575, z], start + 0.05);
  }
}

const spire = new THREE.Mesh(
  new THREE.CylinderGeometry(0.1, 0.16, SPIRE_H, 10),
  new THREE.MeshStandardMaterial({ color: 0x8b93a8, roughness: 0.4, metalness: 0.6 })
);
scene.add(spire);
const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb37a, transparent: true, opacity: 0 });
const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), beaconMat);
scene.add(beacon);

const dummy = new THREE.Object3D();

function updateBuild(p) {
  for (const part of parts) {
    let local = (p - part.start) / FLIGHT_TIME;
    local = local < 0 ? 0 : local > 1 ? 1 : local;
    const e = local * local * (3 - 2 * local);
    const inv = 1 - e;
    dummy.position.set(part.fx + part.sx * inv, part.fy + part.sy * inv, part.fz + part.sz * inv);
    dummy.rotation.set(0, part.spin * inv, 0);
    const s = 0.001 + e * 0.999;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    part.mesh.setMatrixAt(part.index, dummy.matrix);
  }
  slabs.instanceMatrix.needsUpdate = true;
  columns.instanceMatrix.needsUpdate = true;

  let sp = (p - 0.85) / 0.13;
  sp = sp < 0 ? 0 : sp > 1 ? 1 : sp;
  const se = sp * sp * (3 - 2 * sp);
  spire.scale.y = Math.max(0.001, se);
  spire.position.y = TOP_Y + (SPIRE_H * se) / 2;
  beacon.position.y = TOP_Y + SPIRE_H * se;
  beaconMat.opacity = se;

  const done = Math.min(1, (p + 0.09) / 0.94);
  structureEl.textContent = `${String(Math.round(done * 100)).padStart(3, '0')}%`;
  floorEl.textContent = `${String(Math.round(done * FLOORS)).padStart(2, '0')}/${FLOORS}`;
  phaseEl.textContent = p < 0.1 ? 'GROUNDWORK' : p < 0.85 ? 'STRUCTURE' : 'TOPPING OUT';
}

const state = { p: 0 };

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.p = self.progress;
    },
  },
}).to(state, { p: 1, duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = state.p;
  const ang = 1.02 - p * 0.52;
  const rad = 36 - p * 10;
  camera.position.set(Math.sin(ang) * rad, 4.2 + p * 26.5, Math.cos(ang) * rad);
  camera.lookAt(0, 2.5 + p * 24, 0);
  updateBuild(p);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
