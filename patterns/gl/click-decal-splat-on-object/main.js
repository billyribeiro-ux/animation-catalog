/**
 * Click decal splat on object.
 *
 * A matte white lathe-turned sculpture stands in a soft gallery light. Every click raycasts
 * the pointer onto the surface and projects a paint decal there with DecalGeometry, so the
 * splat wraps the curve of the form. Each splat grows a drip that runs down the surface
 * (sampled by raycasts, hugging the silhouette) with a bead at its tip. The first click is
 * followed by a short scripted volley of three throws so a visitor sees the surface fill;
 * the counter always reads the splats actually stamped.
 */
import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const SPLAT_SIZE = 0.5;      // world width of one splat
const SPLAT_DEPTH = 0.62;    // projector depth; how far the decal wraps around the curve
const POP_MS = 160;          // splat arrival animation
const VOLLEY_AT = [1450, 1600, 1750]; // ms after the first click
const DRIP_STEP = 0.06;      // metres between sampled drip points
const DRIP_MAX = 14;         // samples per drip
const DRIP_MS = 650;         // drip run time
const PALETTE = [0x1f4fd8, 0xd8401f, 0xd9a41e]; // cobalt, vermilion, mustard
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const countEl = document.querySelector('[data-count]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf3f0ea);
scene.fog = new THREE.Fog(0xf3f0ea, 11, 30);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 60);
camera.position.set(1.7, 2.0, 4.9);
camera.lookAt(0.12, 1.68, 0);

// --- Gallery -----------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c6, 0.95));
const key = new THREE.DirectionalLight(0xfff6e8, 0.9);
key.position.set(3.5, 6, 4);
scene.add(key);
const fill = new THREE.DirectionalLight(0xe8ecf4, 0.3);
fill.position.set(-4, 3, -2);
scene.add(fill);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(24, 48),
  new THREE.MeshStandardMaterial({ color: 0xe9e5de, roughness: 0.96 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// --- The sculptural object ---------------------------------------------------------------------
const profile = [
  [0.001, 0], [0.42, 0.02], [0.58, 0.08], [0.72, 0.22], [0.92, 0.48], [1.0, 0.78],
  [0.97, 1.02], [0.88, 1.22], [0.8, 1.38], [0.82, 1.52], [0.88, 1.62], [0.82, 1.74],
  [0.66, 1.86], [0.48, 1.98], [0.34, 2.1], [0.24, 2.2], [0.14, 2.28], [0.001, 2.34],
].map(([x, y]) => new THREE.Vector2(x, y));
const vessel = new THREE.Mesh(
  new THREE.LatheGeometry(profile, 96),
  new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.62, metalness: 0 })
);
vessel.position.y = 0.26;
scene.add(vessel);

const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(1.2, 1.28, 0.26, 48),
  new THREE.MeshStandardMaterial({ color: 0xded9d0, roughness: 0.8 })
);
plinth.position.y = 0.13;
scene.add(plinth);

// Soft contact shadow.
{
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(40,34,26,0.34)');
  grad.addColorStop(1, 'rgba(40,34,26,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  scene.add(shadow);
}

// --- Splats ------------------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const decals = [];
const drips = [];
let splatSeq = 0;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function splatTexture(colorHex, seed) {
  const rnd = mulberry(seed);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const col = '#' + colorHex.toString(16).padStart(6, '0');
  g.translate(128, 128);
  // Main blob: a lobed polygon.
  const lobes = 13;
  g.beginPath();
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const r = 62 + rnd() * 26;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fillStyle = col;
  g.fill();
  // Satellites flung off the lobes.
  const sats = 7 + Math.floor(rnd() * 4);
  for (let i = 0; i < sats; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 78 + rnd() * 36;
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, 3 + rnd() * 9, 0, Math.PI * 2);
    g.fill();
  }
  // Dark rim, then a wet gloss highlight.
  g.globalAlpha = 0.22;
  g.strokeStyle = 'rgba(0,0,0,1)';
  g.lineWidth = 7;
  g.stroke();
  g.globalAlpha = 0.28;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(-26, -30, 30, 20, -0.5, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const decalMatCache = new Map();
function decalMaterial(colorHex, seed) {
  const mat = new THREE.MeshStandardMaterial({
    map: splatTexture(colorHex, seed),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    roughness: 0.35,
    metalness: 0,
  });
  decalMatCache.set(seed, mat);
  return mat;
}

function addSplat(point, normal, colorIdx, born, dripDelay) {
  vessel.updateWorldMatrix(true, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
  const euler = new THREE.Euler().setFromQuaternion(q);
  const size = new THREE.Vector3(SPLAT_SIZE, SPLAT_SIZE, SPLAT_DEPTH);
  const geo = new DecalGeometry(vessel, point.clone().addScaledVector(normal, -0.012), euler, size);
  const mesh = new THREE.Mesh(geo, decalMaterial(PALETTE[colorIdx % PALETTE.length], 100 + splatSeq * 17));
  mesh.renderOrder = 1;
  mesh.scale.setScalar(0.55);
  scene.add(mesh);
  decals.push({ mesh, born });

  // Two drips per splat, running down the surface from the lower edge of the splat.
  for (let d = 0; d < 2; d++) buildDrip(point, normal, colorIdx, born + dripDelay + d * 140);
  splatSeq++;
  countEl.textContent = String(splatSeq).padStart(2, '0');
}

function buildDrip(start, normal, colorIdx, bornAt) {
  const down = new THREE.Vector3(0, -1, 0);
  const pts = [];
  const nrms = [];
  // Walk the surface: step along the tangent-plane direction of gravity, then snap back to
  // the vessel with a raycast from just outside along the local normal. Casting straight
  // down from the splat would start inside the solid and hit nothing.
  let p = start.clone().addScaledVector(normal, 0.04);
  let n = normal.clone().normalize();
  for (let i = 0; i < DRIP_MAX; i++) {
    const dir = down.clone().addScaledVector(n, -down.dot(n));
    if (dir.lengthSq() < 1e-6) break;
    dir.normalize();
    p.addScaledVector(dir, DRIP_STEP);
    raycaster.set(p.clone().addScaledVector(n, 0.05), n.clone().negate());
    const hit = raycaster.intersectObject(vessel, false)[0];
    if (!hit) break;
    if (pts.length && hit.point.distanceTo(pts[pts.length - 1]) > 0.3) break;
    pts.push(hit.point.clone());
    const fn = hit.face.normal.clone().transformDirection(vessel.matrixWorld).normalize();
    if (fn.dot(n) < 0) fn.negate();
    nrms.push(fn);
    n = fn;
  }
  if (pts.length < 3) return;
  // Thin ribbon hugging the surface along the sampled path.
  const pos = [];
  const idx = [];
  const side = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const nrm = nrms[i];
    side.crossVectors(down, nrm).normalize();
    pos.push(
      pts[i].x - side.x * 0.03 + nrm.x * 0.012, pts[i].y - side.y * 0.03 + nrm.y * 0.012, pts[i].z - side.z * 0.03 + nrm.z * 0.012,
      pts[i].x + side.x * 0.03 + nrm.x * 0.012, pts[i].y + side.y * 0.03 + nrm.y * 0.012, pts[i].z + side.z * 0.03 + nrm.z * 0.012
    );
    if (i < pts.length - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: PALETTE[colorIdx % PALETTE.length],
    roughness: 0.4,
    metalness: 0,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  const full = idx.length;
  geo.setDrawRange(0, 0);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mat);
  scene.add(mesh, bead);
  drips.push({ mesh, bead, pts, bornAt, ms: DRIP_MS, full });
}

function surfacePoint(dir) {
  const origin = V3(0, 1.4, 0).addScaledVector(dir, 4);
  raycaster.set(origin, dir.clone().negate());
  const hit = raycaster.intersectObject(vessel, false)[0];
  return hit ? hit.point : null;
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// --- Clicks ------------------------------------------------------------------------------------
let clickAt = -1;
let volleyFired = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  const r = renderer.domElement.getBoundingClientRect();
  pointerNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, camera);
  const hit = raycaster.intersectObject(vessel, false)[0];
  if (!hit) return;
  const now = performance.now();
  addSplat(hit.point, hit.face.normal.clone().transformDirection(vessel.matrixWorld), 0, now, 550);
  if (clickAt < 0) {
    clickAt = now;
    volleyFired = 0;
  }
});

// Volley throw directions (from the form's centre outward; the raycast lands the splat).
const VOLLEY_DIRS = [
  V3(-0.42, 0.62, 0.66).normalize(),
  V3(0.75, 0.05, 0.66).normalize(),
  V3(-0.5, -0.3, 0.8).normalize(),
];

// --- Frame loop --------------------------------------------------------------------------------
function render() {
  const now = performance.now();
  if (clickAt >= 0) {
    while (volleyFired < VOLLEY_AT.length && now - clickAt >= VOLLEY_AT[volleyFired]) {
      const p = surfacePoint(VOLLEY_DIRS[volleyFired]);
      if (p) {
        const n = p.clone().sub(V3(0, 1.4, 0)).normalize();
        addSplat(p, n, 1 + volleyFired, now, 60);
      }
      volleyFired++;
    }
  }
  // Splat pop-in.
  for (const d of decals) {
    const f = Math.min(1, (now - d.born) / POP_MS);
    const ease = 1 + 0.18 * Math.sin(f * Math.PI);
    d.mesh.scale.setScalar((0.55 + 0.45 * (1 - (1 - f) * (1 - f))) * ease);
  }
  // Drips running down.
  for (const d of drips) {
    const f = Math.max(0, Math.min(1, (now - d.bornAt) / d.ms));
    const eased = 1 - (1 - f) * (1 - f);
    const segs = Math.max(1, Math.floor(eased * (d.pts.length - 1)));
    d.mesh.geometry.setDrawRange(0, segs * 6);
    const tip = d.pts[Math.min(d.pts.length - 1, segs)];
    d.bead.position.copy(tip).addScaledVector(V3(0, -1, 0), 0.01);
    d.bead.visible = f > 0.02;
    d.mesh.visible = f > 0.01;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);
requestAnimationFrame(render);
