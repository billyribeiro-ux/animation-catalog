/**
 * Tufting studio, scrubbed by scroll. A tufting gun rides a vertical frame of monk's cloth,
 * filling a sketched rug design one serpentine row of yarn at a time; when the last patch is
 * packed the pile shears from loops to a plush, even nap and the gun settles at rest.
 *
 * The rug itself is a live canvas texture: cloth weave, pencil sketch, punched loops and the
 * shorn pile are four canvases composited into one CanvasTexture as the gun travels, so the
 * three captured stops read exactly sketched cloth, half-punched color, shorn plush rug.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the scene lags behind the scroll
const PUNCH_START = 0.1; // scroll progress where the gun starts punching
const PUNCH_END = 0.9; // scroll progress where the last patch is packed
const SHEAR_START = 0.9; // scroll progress where loops shear down to shorn pile
const PARK_SPAN = 0.06; // scroll progress the gun takes to settle at rest
const ROW_PX = 29; // canvas px between yarn rows
const CHUNK_PX = 52; // punch path broken into wobbled chunks of about this length
const TRAVEL_COST = 0.25; // path length a yarn-free travel move costs
const LOOP_SCALE = 1.0; // loop stroke width as a share of the row pitch
const SHORN_SCALE = 1.42; // shorn stroke width as a share of the row pitch
const RUG_W = 4.1; // cloth size in world units
const RUG_H = 2.9;
const RUG_X = 1.2; // cloth center in world units
const RUG_Y = 1.78;
const CAM_FROM = [-0.44, 1.86, 5.7];
const CAM_TO = [-0.16, 1.7, 5.7];
const LOOK_AT = [-0.3, 1.72, 0];
const FOV = 42;
// ---------------------------------------------------------------------------------------------

const PX_W = 1024;
const PX_H = 724;

const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);

// --- The rug design ---------------------------------------------------------------------------
// Chunky wool palette on monk's cloth. Regions are Path2D shapes in canvas px; the field is
// an evenodd composite so the motifs stay sketched holes until their own yarn is punched.
const YARN = {
  field: { color: '#4a3526', name: 'walnut' },
  border: { color: '#f2e5c8', name: 'cream' },
  petals: { color: '#d95d39', name: 'coral' },
  center: { color: '#e2a63c', name: 'mustard' },
  leaves: { color: '#8fa06e', name: 'sage' },
  dots: { color: '#b8452e', name: 'clay' },
};
const ORDER = ['field', 'border', 'petals', 'center', 'leaves', 'dots'];

const petalsPath = new Path2D();
for (let k = 0; k < 8; k++) {
  const a = -Math.PI / 2 + (k * Math.PI) / 4;
  const one = new Path2D();
  one.ellipse(512 + Math.cos(a) * 128, 372 + Math.sin(a) * 128, 88, 54, a, 0, Math.PI * 2);
  petalsPath.addPath(one);
}
const centerPath = new Path2D();
centerPath.arc(512, 372, 84, 0, Math.PI * 2);
const leavesPath = new Path2D();
[[410, 556, -0.55], [614, 556, 0.55]].forEach(([x, y, rot]) => {
  const one = new Path2D();
  one.ellipse(x, y, 76, 25, rot, 0, Math.PI * 2);
  leavesPath.addPath(one);
});
const dotsPath = new Path2D();
[[326, 276], [698, 276]].forEach(([x, y]) => {
  const one = new Path2D();
  one.arc(x, y, 19, 0, Math.PI * 2);
  dotsPath.addPath(one);
});
const fieldPath = new Path2D();
fieldPath.roundRect(130, 130, 764, 464, 42);
fieldPath.addPath(petalsPath);
fieldPath.addPath(centerPath);
fieldPath.addPath(leavesPath);
fieldPath.addPath(dotsPath);
const borderPath = new Path2D();
borderPath.roundRect(70, 70, 884, 584, 60);
borderPath.roundRect(130, 130, 764, 464, 42);

const REGIONS = {
  field: { path: fieldPath, rule: 'evenodd', x0: 130, y0: 130, x1: 894, y1: 594 },
  border: { path: borderPath, rule: 'evenodd', x0: 70, y0: 70, x1: 954, y1: 654 },
  petals: { path: petalsPath, rule: 'nonzero', x0: 296, y0: 156, x1: 728, y1: 588 },
  center: { path: centerPath, rule: 'nonzero', x0: 428, y0: 288, x1: 596, y1: 456 },
  leaves: { path: leavesPath, rule: 'nonzero', x0: 334, y0: 531, x1: 690, y1: 581 },
  dots: { path: dotsPath, rule: 'nonzero', x0: 307, y0: 257, x1: 717, y1: 295 },
};

// --- Serpentine punch path --------------------------------------------------------------------
const probe = document.createElement('canvas').getContext('2d');

function scanRegion(region) {
  const rows = [];
  for (let y = region.y0 + ROW_PX * 0.5; y <= region.y1 + 0.1; y += ROW_PX) {
    const spans = [];
    let start = -1;
    for (let x = region.x0 - 8; x <= region.x1 + 8; x += 3) {
      const inside = probe.isPointInPath(region.path, x, y, region.rule);
      if (inside && start < 0) start = x;
      if (!inside && start >= 0) {
        spans.push([start, x - 3]);
        start = -1;
      }
    }
    if (start >= 0) spans.push([start, region.x1 + 8]);
    const merged = [];
    for (const s of spans) {
      if (merged.length && s[0] - merged[merged.length - 1][1] < 26) merged[merged.length - 1][1] = s[1];
      else merged.push([...s]);
    }
    if (merged.length) rows.push({ y, spans: merged });
  }
  return rows;
}

const moves = [];
{
  let cx = null;
  let cy = null;
  for (const name of ORDER) {
    const region = REGIONS[name];
    const rows = scanRegion(region);
    rows.forEach((row, ri) => {
      const spans = ri % 2 === 0 ? row.spans : [...row.spans].reverse();
      for (const span of spans) {
        const dir = ri % 2 === 0 ? 1 : -1;
        const sx = dir === 1 ? span[0] : span[1];
        const ex = dir === 1 ? span[1] : span[0];
        const wobble = (x) =>
          Math.sin(x * 0.043 + row.y * 0.11) * 1.6 + Math.sin(x * 0.017 + row.y * 0.05) * 1.3;
        const yAt = (x) => row.y + wobble(x);
        if (cx !== null) moves.push({ punch: false, x0: cx, y0: cy, x1: sx, y1: yAt(sx), region: name });
        const len = Math.abs(ex - sx);
        const shrink = Math.min(12, len * 0.25);
        const amp = Math.min(2.6, Math.max(0.6, len * 0.05));
        const wob = (x) => row.y + Math.sign(wobble(x)) * Math.min(Math.abs(wobble(x)), amp);
        let x = sx + shrink * dir;
        const end = ex - shrink * dir;
        if (cx !== null) moves[moves.length - 1].y1 = wob(x);
        while ((end - x) * dir > 0) {
          const nx = Math.abs(end - x) <= CHUNK_PX ? end : x + dir * CHUNK_PX;
          moves.push({ punch: true, x0: x, y0: wob(x), x1: nx, y1: wob(nx), region: name });
          x = nx;
        }
        cx = end;
        cy = wob(end);
      }
    });
  }
}
let totalLen = 0;
for (const m of moves) {
  const geom = Math.hypot(m.x1 - m.x0, m.y1 - m.y0);
  m.len = geom * (m.punch ? 1 : TRAVEL_COST);
  m.at = totalLen;
  totalLen += m.len;
}

function poseAt(d) {
  d = Math.max(0, Math.min(totalLen - 0.01, d));
  let m = moves[moves.length - 1];
  for (const cand of moves) {
    if (d < cand.at + cand.len) {
      m = cand;
      break;
    }
  }
  const t = m.len > 0 ? (d - m.at) / m.len : 0;
  return { x: m.x0 + (m.x1 - m.x0) * t, y: m.y0 + (m.y1 - m.y0) * t, m };
}

// --- Rug canvases: cloth, sketch, loops, shorn ------------------------------------------------
const mk = () => {
  const c = document.createElement('canvas');
  c.width = PX_W;
  c.height = PX_H;
  return c;
};
const clothC = mk();
const sketchC = mk();
const loopsC = mk();
const shornC = mk();
const rugC = mk();
const cctx = clothC.getContext('2d');
const kctx = sketchC.getContext('2d');
const lctx = loopsC.getContext('2d');
const sctx = shornC.getContext('2d');
const rctx = rugC.getContext('2d');

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Monk's cloth weave.
cctx.fillStyle = '#d8caab';
cctx.fillRect(0, 0, PX_W, PX_H);
for (let y = 0; y < PX_H; y += 4) {
  cctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(60,40,20,0.05)';
  cctx.fillRect(0, y, PX_W, 2);
}
for (let x = 0; x < PX_W; x += 4) {
  cctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(60,40,20,0.045)';
  cctx.fillRect(x, 0, 2, PX_H);
}
for (let i = 0; i < 1500; i++) {
  cctx.fillStyle = rnd() > 0.5 ? 'rgba(80,55,30,0.10)' : 'rgba(255,250,235,0.09)';
  cctx.fillRect(rnd() * PX_W, rnd() * PX_H, 2.2, 2.2);
}

// Pencil sketch: region outlines, registration crosses, a start arrow.
kctx.strokeStyle = 'rgba(94,78,56,1)';
kctx.lineWidth = 3;
kctx.setLineDash([]);
for (const name of ORDER) {
  kctx.stroke(REGIONS[name].path);
}
kctx.lineWidth = 2;
const cross = (x, y, r) => {
  kctx.beginPath();
  kctx.moveTo(x - r, y);
  kctx.lineTo(x + r, y);
  kctx.moveTo(x, y - r);
  kctx.lineTo(x, y + r);
  kctx.stroke();
};
cross(70, 70, 9);
cross(954, 70, 9);
cross(70, 654, 9);
cross(954, 654, 9);
cross(512, 372, 7);
const first = moves.find((m) => m.punch);
if (first) {
  const a = Math.atan2(first.y1 - first.y0, first.x1 - first.x0);
  const px = first.x0 - Math.cos(a) * 46 + Math.sin(a) * 26;
  const py = first.y0 - Math.sin(a) * -46 + Math.cos(a) * 26;
  kctx.lineWidth = 3.4;
  kctx.beginPath();
  kctx.moveTo(px, py);
  kctx.lineTo(px + Math.cos(a) * 34, py + Math.sin(a) * 34);
  kctx.stroke();
  kctx.beginPath();
  kctx.moveTo(px + Math.cos(a) * 34, py + Math.sin(a) * 34);
  kctx.lineTo(px + Math.cos(a - 2.5) * 14, py + Math.sin(a - 2.5) * 14);
  kctx.moveTo(px + Math.cos(a) * 34, py + Math.sin(a) * 34);
  kctx.lineTo(px + Math.cos(a + 2.5) * 14, py + Math.sin(a + 2.5) * 14);
  kctx.stroke();
}

const line = (ctx, x0, y0, x1, y1) => {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
};

let paintedD = 0;
function paintLoops(targetD) {
  if (targetD <= paintedD) return;
  lctx.lineCap = 'round';
  lctx.lineJoin = 'round';
  for (const m of moves) {
    if (m.at >= targetD) break;
    if (!m.punch) continue;
    if (m.at + m.len <= paintedD) continue;
    const t0 = Math.max(0, (paintedD - m.at) / m.len);
    const t1 = Math.min(1, (targetD - m.at) / m.len);
    const x0 = m.x0 + (m.x1 - m.x0) * t0;
    const y0 = m.y0 + (m.y1 - m.y0) * t0;
    const x1 = m.x0 + (m.x1 - m.x0) * t1;
    const y1 = m.y0 + (m.y1 - m.y0) * t1;
    const color = YARN[m.region].color;
    lctx.strokeStyle = shade(color, -0.24);
    lctx.lineWidth = ROW_PX * LOOP_SCALE;
    line(lctx, x0, y0 + 2, x1, y1 + 2);
    lctx.strokeStyle = color;
    lctx.lineWidth = ROW_PX * LOOP_SCALE * 0.86;
    line(lctx, x0, y0, x1, y1);
    lctx.globalAlpha = 0.7;
    lctx.strokeStyle = shade(color, 0.22);
    lctx.lineWidth = ROW_PX * 0.32;
    line(lctx, x0, y0 - 3.5, x1, y1 - 3.5);
    lctx.globalAlpha = 1;
  }
  paintedD = targetD;
  composeDirty = true;
}

let shornDone = false;
function paintShorn() {
  sctx.lineCap = 'round';
  sctx.lineJoin = 'round';
  for (const m of moves) {
    if (!m.punch) continue;
    sctx.strokeStyle = YARN[m.region].color;
    sctx.lineWidth = ROW_PX * SHORN_SCALE;
    line(sctx, m.x0, m.y0, m.x1, m.y1);
  }
  for (const m of moves) {
    if (!m.punch) continue;
    const steps = Math.max(1, Math.round(m.len / 26));
    const color = YARN[m.region].color;
    for (let i = 0; i < steps; i++) {
      const t = (i + rnd()) / steps;
      const x = m.x0 + (m.x1 - m.x0) * t;
      const y = m.y0 + (m.y1 - m.y0) * t;
      const a = Math.atan2(m.y1 - m.y0, m.x1 - m.x0) + Math.PI / 2 + (rnd() - 0.5) * 0.9;
      const l = 4 + rnd() * 9;
      sctx.globalAlpha = 0.5;
      sctx.strokeStyle = rnd() > 0.5 ? shade(color, 0.3) : shade(color, -0.3);
      sctx.lineWidth = 2.2;
      line(sctx, x - Math.cos(a) * l * 0.5, y - Math.sin(a) * l * 0.5, x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5);
    }
  }
  sctx.globalAlpha = 1;
}

let composeDirty = true;
let lastShear = -1;
function compose(shearAmt) {
  rctx.globalAlpha = 1;
  rctx.drawImage(clothC, 0, 0);
  rctx.drawImage(sketchC, 0, 0);
  rctx.drawImage(loopsC, 0, 0);
  if (shearAmt > 0.001) {
    rctx.globalAlpha = Math.min(1, shearAmt);
    rctx.drawImage(shornC, 0, 0);
    rctx.globalAlpha = 1;
  }
  rugTex.needsUpdate = true;
}

// --- three.js scene ---------------------------------------------------------------------------
const stage = document.querySelector('[data-stage]');
const stitchEl = document.querySelector('[data-stitch]');
const yarnEl = document.querySelector('[data-yarn]');
const stateEl = document.querySelector('[data-state]');
const swatchEl = document.querySelector('[data-swatch]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#170f09');
scene.fog = new THREE.FogExp2('#170f09', 0.045);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAM_FROM);

const rugTex = new THREE.CanvasTexture(rugC);
rugTex.colorSpace = THREE.SRGBColorSpace;
rugTex.anisotropy = 4;

const clothMat = new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.93, metalness: 0, envMapIntensity: 0.35 });
const woodMat = new THREE.MeshStandardMaterial({ color: '#7b5a38', roughness: 0.62, metalness: 0, envMapIntensity: 0.4 });
const legMat = new THREE.MeshStandardMaterial({ color: '#63462a', roughness: 0.66, metalness: 0, envMapIntensity: 0.35 });
const clampMat = new THREE.MeshStandardMaterial({ color: '#4a4d55', roughness: 0.4, metalness: 0.75, envMapIntensity: 0.9 });
const floorMat = new THREE.MeshStandardMaterial({ color: '#241a11', roughness: 0.96, metalness: 0, envMapIntensity: 0.12 });
const gunBodyMat = new THREE.MeshStandardMaterial({ color: '#2e2823', roughness: 0.52, metalness: 0.15, envMapIntensity: 0.5 });
const gunAccentMat = new THREE.MeshStandardMaterial({ color: '#d95d39', roughness: 0.45, metalness: 0.1, envMapIntensity: 0.6 });
const gunGripMat = new THREE.MeshStandardMaterial({ color: '#1a1713', roughness: 0.8, metalness: 0, envMapIntensity: 0.3 });
const gunMetalMat = new THREE.MeshStandardMaterial({ color: '#b9c0c8', roughness: 0.3, metalness: 0.9, envMapIntensity: 1.2 });
const yarnMat = new THREE.MeshStandardMaterial({ color: YARN.field.color, roughness: 0.9, metalness: 0, envMapIntensity: 0.3 });
const coneMat = yarnMat.clone();

// Cloth, backing board, stretcher frame, clamps, legs.
const cloth = new THREE.Mesh(new THREE.PlaneGeometry(RUG_W, RUG_H), clothMat);
cloth.position.set(RUG_X, RUG_Y, 0);
scene.add(cloth);
const backing = new THREE.Mesh(new THREE.BoxGeometry(RUG_W + 0.06, RUG_H + 0.06, 0.06), new THREE.MeshStandardMaterial({ color: '#2e2118', roughness: 0.9 }));
backing.position.set(RUG_X, RUG_Y, -0.06);
scene.add(backing);
const barH = new THREE.BoxGeometry(RUG_W + 0.6, 0.16, 0.14);
const barV = new THREE.BoxGeometry(0.16, RUG_H + 0.32, 0.14);
[[RUG_X, RUG_Y + RUG_H / 2 + 0.08], [RUG_X, RUG_Y - RUG_H / 2 - 0.08]].forEach(([x, y]) => {
  const bar = new THREE.Mesh(barH, woodMat);
  bar.position.set(x, y, -0.02);
  scene.add(bar);
});
[RUG_X - RUG_W / 2 - 0.08, RUG_X + RUG_W / 2 + 0.08].forEach((x) => {
  const bar = new THREE.Mesh(barV, woodMat);
  bar.position.set(x, RUG_Y, -0.02);
  scene.add(bar);
});
for (let i = 0; i < 8; i++) {
  const x = RUG_X - 1.6 + (i * 3.2) / 7;
  [RUG_Y + RUG_H / 2 + 0.02, RUG_Y - RUG_H / 2 - 0.02].forEach((y) => {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.1), clampMat);
    tab.position.set(x, y, 0.06);
    scene.add(tab);
  });
}
[RUG_X - 1.72, RUG_X + 1.72].forEach((x) => {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), legMat);
  leg.position.set(x, 1.02, -0.52);
  leg.rotation.x = 0.5;
  scene.add(leg);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.3), legMat);
  foot.position.set(x, 0.03, -1.06);
  scene.add(foot);
});

// Floor with a soft painted shadow.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const shadowC = mk();
shadowC.width = 256;
shadowC.height = 128;
const shx = shadowC.getContext('2d');
const grad = shx.createRadialGradient(128, 64, 8, 128, 64, 120);
grad.addColorStop(0, 'rgba(0,0,0,0.5)');
grad.addColorStop(1, 'rgba(0,0,0,0)');
shx.fillStyle = grad;
shx.fillRect(0, 0, 256, 128);
const shadowTex = new THREE.CanvasTexture(shadowC);
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(7.4, 3.2),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2;
blob.position.set(RUG_X, 0.012, -0.35);
scene.add(blob);

// Yarn cone the working strand feeds from.
const cone = new THREE.Group();
const coneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20), new THREE.MeshStandardMaterial({ color: '#b08d5e', roughness: 0.85 }));
coneBase.position.y = 0.025;
const coneBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.175, 0.5, 20), coneMat);
coneBody.position.y = 0.3;
cone.add(coneBase, coneBody);
cone.position.set(3.15, 0, 0.3);
scene.add(cone);

// Tufting gun: needle tip at the group origin, pointing into the cloth (-z), forward +x.
const gun = new THREE.Group();
{
  const add = (geo, mat, x, y, z, rz = 0, rx = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.z = rz;
    mesh.rotation.x = rx;
    gun.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(0.34, 0.03, 0.07), gunGripMat, 0.17, 0, -0.025); // skid plate on the cloth
  add(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 10), gunMetalMat, 0.3, 0, 0.02, 0, Math.PI / 2); // needle
  add(new THREE.BoxGeometry(0.16, 0.16, 0.12), gunMetalMat, 0.27, 0.02, 0.1); // head block
  add(new THREE.BoxGeometry(0.52, 0.2, 0.15), gunBodyMat, -0.02, 0.03, 0.16); // body
  add(new THREE.BoxGeometry(0.5, 0.05, 0.16), gunAccentMat, -0.02, 0.15, 0.16); // accent cover
  add(new THREE.BoxGeometry(0.1, 0.3, 0.1), gunGripMat, -0.24, 0.26, 0.16, 0.5); // handle
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 10), gunMetalMat, -0.42, 0.34, 0.16, Math.PI / 2); // yarn guide
}
gun.scale.setScalar(1.25);
scene.add(gun);

// Working strand from the cone to the gun's yarn guide.
let strandCurve = null;
let strand = new THREE.Mesh(new THREE.BufferGeometry(), yarnMat);
scene.add(strand);
const tailLocal = new THREE.Vector3(-0.5, 0.34, 0.16);
const tailWorld = new THREE.Vector3();
const coneTop = new THREE.Vector3(3.15, 0.56, 0.3);
const sag = new THREE.Vector3();
let lastTail = new THREE.Vector3(1e9, 0, 0);
function updateStrand() {
  tailWorld.copy(tailLocal).applyEuler(gun.rotation).multiplyScalar(1.25).add(gun.position);
  if (tailWorld.distanceTo(lastTail) < 0.004) return;
  lastTail.copy(tailWorld);
  sag.copy(tailWorld).add(coneTop).multiplyScalar(0.5);
  sag.y = Math.min(sag.y - 0.3, 0.5);
  strandCurve = new THREE.CatmullRomCurve3([coneTop.clone(), sag.clone(), tailWorld.clone()], false, 'catmullrom', 0.6);
  strand.geometry.dispose();
  strand.geometry = new THREE.TubeGeometry(strandCurve, 22, 0.021, 6, false);
}

scene.add(new THREE.HemisphereLight('#5a4a3a', '#191008', 0.55));
const key = new THREE.DirectionalLight('#ffe2bd', 1.9);
key.position.set(3.5, 6, 5);
scene.add(key);
const fillLight = new THREE.DirectionalLight('#6d81a0', 0.5);
fillLight.position.set(-5, 3, 4);
scene.add(fillLight);

// --- Scroll scrub -----------------------------------------------------------------------------

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

const PARK = { x: 2.3, y: 0.44, z: 0.26, heading: -0.5 };
const toWorld = (mx, my) => [
  (mx / PX_W - 0.5) * RUG_W + RUG_X,
  RUG_Y + (0.5 - my / PX_H) * RUG_H,
];

let lastRegion = '';
let lastHud = '';
const clock = new THREE.Clock();
let press = 0.14;

function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  const p = state.p;
  const punchP = clamp01((p - PUNCH_START) / (PUNCH_END - PUNCH_START));
  const shearAmt = ease(clamp01((p - SHEAR_START) / (1 - SHEAR_START)));
  const parkT = ease(clamp01((p - SHEAR_START) / PARK_SPAN));

  const d = punchP * totalLen;
  const pose = poseAt(d);
  paintLoops(d);
  if (shearAmt > 0.002 && !shornDone) {
    paintShorn();
    shornDone = true;
    composeDirty = true;
  }
  if (Math.abs(shearAmt - lastShear) > 0.001) {
    lastShear = shearAmt;
    composeDirty = true;
  }
  if (composeDirty) {
    composeDirty = false;
    compose(shearAmt);
  }

  // Gun placement.
  const [wx, wy] = toWorld(pose.x, pose.y);
  const m = pose.m;
  const heading = Math.atan2(-(m.y1 - m.y0), m.x1 - m.x0);
  const punching = m.punch && p >= PUNCH_START && p <= PUNCH_END;
  const targetPress = punching ? 0.04 : 0.14;
  press += (targetPress - press) * Math.min(1, dt * 9);
  const gx = wx + (PARK.x - wx) * parkT;
  const gy = wy + (PARK.y - wy) * parkT;
  gun.position.set(gx, gy, press + (PARK.z - press) * parkT);
  gun.rotation.z = heading + (PARK.heading - heading) * parkT;
  gun.rotation.x = -0.12 * parkT;
  updateStrand();

  // Yarn cone follows the active yarn.
  const region = m.region || 'field';
  if (region !== lastRegion) {
    lastRegion = region;
    yarnMat.color.set(YARN[region].color);
    coneMat.color.set(YARN[region].color);
  }

  // Camera drift and HUD.
  const ep = ease(p);
  camera.position.set(
    CAM_FROM[0] + (CAM_TO[0] - CAM_FROM[0]) * ep,
    CAM_FROM[1] + (CAM_TO[1] - CAM_FROM[1]) * ep,
    CAM_FROM[2] + (CAM_TO[2] - CAM_FROM[2]) * ep
  );
  camera.lookAt(...LOOK_AT);

  const label = p < PUNCH_START ? 'SKETCH' : shearAmt >= 0.99 ? 'SHORN' : shearAmt > 0 ? 'SHEARING' : 'PACKING';
  const idx = ORDER.indexOf(region) + 1;
  const hud = `${label}|${Math.round(punchP * 100)}|${idx}`;
  if (hud !== lastHud) {
    lastHud = hud;
    stateEl.textContent = label;
    stitchEl.textContent = `${String(Math.round(punchP * 100)).padStart(3, '0')}%`;
    yarnEl.textContent = `${String(idx).padStart(2, '0')}/06`;
    swatchEl.style.background = YARN[region].color;
    fillEl.style.transform = `scaleX(${p})`;
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
