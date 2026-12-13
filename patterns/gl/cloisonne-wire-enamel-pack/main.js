/**
 * Cloisonné pack-and-fire, scrubbed by scroll.
 *
 * Gold wire cells stand on a copper form. Scroll progress first rains enamel grains into the
 * cells one cell at a time (cobalt, teal, crimson), then sweeps a kiln fire front across
 * the plaque: grains melt away, each enamel pool rises flush with the wire and gains clearcoat
 * gloss while an orange glow passes, and a polish streak wipes over the finished jewel. Every
 * visible state is a pure function of scroll progress, so each stop settles exactly.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the plaque lags behind the scroll
const PACK_START = 0.08; // scroll progress where the first cell starts packing
const PACK_SPREAD = 0.26; // scroll span over which the cells stagger their packing
const FALL_JITTER = 0.18; // seconds of scatter between grains of one cell
const FALL_DUR = 0.16; // seconds a grain takes to fall into its cell
const FIRE_START = 0.6; // scroll progress where the firing front enters
const FIRE_END = 0.9; // scroll progress where the firing front finishes
const POLISH_START = 0.9; // scroll progress where the polish streak enters
const POLISH_END = 0.99; // scroll progress where the polish streak leaves
const GRAINS = 2300; // approximate enamel grains packed into the cells
const WIRE_R = 0.05; // radius of the gold cloisonné wire
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth01 = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

// --- Cell motif: a floral spray on the copper form ---------------------------------------------
const COBALT = '#2b4fd8';
const TEAL = '#128f86';
const CRIMSON = '#b3243f';

const petalShape = (len, wid) => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(wid, len * 0.38, 0, len);
  s.quadraticCurveTo(-wid, len * 0.38, 0, 0);
  return s;
};
const circleShape = (r) => {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  return s;
};
const leafShape = (len, wid, bow) => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(wid, len * 0.3, wid * 0.7 + bow, len * 0.8, bow, len);
  s.bezierCurveTo(-wid * 0.7 + bow, len * 0.8, -wid, len * 0.3, 0, 0);
  return s;
};

const CELLS = [{ shape: circleShape(0.26), pos: [0.1, 0.22], rot: 0, color: CRIMSON }];
[90, 162, 234, 306, 18].forEach((deg, i) => {
  const a = (deg * Math.PI) / 180;
  CELLS.push({
    shape: petalShape(0.62, 0.19),
    pos: [0.1 + Math.cos(a) * 0.5, 0.22 + Math.sin(a) * 0.5],
    rot: deg - 90,
    color: [COBALT, TEAL, COBALT, CRIMSON, TEAL][i],
    // the two lower petals lie a hair above the leaves they cross, so no two pools share one depth
    lift: i === 2 || i === 3 ? 0.012 : 0,
  });
});
CELLS.push({ shape: leafShape(0.72, 0.2, 0.25), pos: [-0.85, -0.72], rot: -38, color: TEAL });
CELLS.push({ shape: leafShape(0.66, 0.18, -0.22), pos: [0.95, -0.58], rot: 26, color: TEAL });
CELLS.push({ shape: circleShape(0.13), pos: [-0.62, 0.78], rot: 0, color: COBALT });
CELLS.push({ shape: circleShape(0.13), pos: [0.75, 0.82], rot: 0, color: CRIMSON });
CELLS.push({ shape: petalShape(0.6, 0.2), pos: [0.1, -0.45], rot: 180, color: COBALT }); // the cobalt axis: top petal and bottom petal
// Pack in reading order, left to right.
const cellOrder = CELLS.map((c, i) => i).sort((a, b) => CELLS[a].pos[0] - CELLS[b].pos[0]);
const cellRank = new Array(CELLS.length);
cellOrder.forEach((cellIndex, rank) => {
  cellRank[cellIndex] = rank;
});

// --- Renderer, scene, camera -------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.querySelector('.stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#15111a');
scene.fog = new THREE.FogExp2('#15111a', 0.045);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.4, 0.3, 5.0);
camera.lookAt(0.7, -0.12, 0);

// Kiln-wall backdrop whose warmth rises while the fire front moves.
const wallCanvas = document.createElement('canvas');
wallCanvas.width = 512;
wallCanvas.height = 288;
const wctx = wallCanvas.getContext('2d');
wctx.fillStyle = '#191216';
wctx.fillRect(0, 0, 512, 288);
{
  const g = wctx.createRadialGradient(300, 130, 20, 300, 130, 320);
  g.addColorStop(0, 'rgba(64, 42, 26, 0.85)');
  g.addColorStop(0.55, 'rgba(44, 30, 20, 0.4)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  wctx.fillStyle = g;
  wctx.fillRect(0, 0, 512, 288);
  const v = wctx.createRadialGradient(256, 144, 120, 256, 144, 380);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(5, 3, 8, 0.8)');
  wctx.fillStyle = v;
  wctx.fillRect(0, 0, 512, 288);
}
const wallTexture = new THREE.CanvasTexture(wallCanvas);
wallTexture.colorSpace = THREE.SRGBColorSpace;
const wallMat = new THREE.MeshBasicMaterial({ map: wallTexture });
const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 26), wallMat);
wall.position.set(0.6, 0.2, -10);
scene.add(wall);

scene.add(new THREE.HemisphereLight(0x8a7f96, 0x1a141c, 0.5));
const key = new THREE.DirectionalLight(0xfff0dc, 1.1);
key.position.set(-9, 3, 1.5); // raked far left and low: keeps its glint off the flat pool faces
scene.add(key);
const kiln = new THREE.PointLight(0xff8a3f, 0, 0, 2); // intensity driven by the fire front

// --- The plaque group ---------------------------------------------------------------------------
const plaque = new THREE.Group();
plaque.position.set(1.1, -0.42, 0);
plaque.rotation.x = -0.24;
scene.add(plaque);
plaque.add(kiln);

const roundedRect = (w, h, r) => {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
};
const plaqueGeo = new THREE.ExtrudeGeometry(roundedRect(3.7, 2.5, 0.2), {
  depth: 0.16,
  bevelEnabled: true,
  bevelThickness: 0.03,
  bevelSize: 0.03,
  bevelSegments: 2,
});
const plaqueMesh = new THREE.Mesh(plaqueGeo, new THREE.MeshStandardMaterial({ color: 0x9c6a45, metalness: 0.9, roughness: 0.32, envMapIntensity: 1.1 }));
plaque.add(plaqueMesh);

// Cells: enamel surface + gold wire outline per cell.
const goldBase = new THREE.MeshStandardMaterial({ color: 0xd7a94b, metalness: 1, roughness: 0.28, envMapIntensity: 1.2, emissive: 0xff9a3c, emissiveIntensity: 0 });
// --- Fired sheen: one soft highlight a pool, drawn as its own layer over the enamel --------------------
const sheenCanvas = document.createElement('canvas');
sheenCanvas.width = 128;
sheenCanvas.height = 128;
{
  const g = sheenCanvas.getContext('2d');
  const grad = g.createRadialGradient(50, 44, 2, 50, 44, 82);
  grad.addColorStop(0, 'rgba(255, 252, 244, 0.95)');
  grad.addColorStop(0.42, 'rgba(255, 252, 244, 0.32)');
  grad.addColorStop(1, 'rgba(255, 252, 244, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}
const sheenTexture = new THREE.CanvasTexture(sheenCanvas);

const cellState = CELLS.map((cell) => {
  const group = new THREE.Group();
  group.position.set(cell.pos[0], cell.pos[1], 0);
  group.rotation.z = (cell.rot * Math.PI) / 180;
  plaque.add(group);

  const pale = new THREE.Color(cell.color).lerp(new THREE.Color('#f2efe8'), 0.55);
  const sat = new THREE.Color(cell.color).offsetHSL(0, 0.15, -0.09);
  const deep = new THREE.Color(cell.color).offsetHSL(0, 0.1, 0); // fired body color, at least as saturated as the grains
  const mat = new THREE.MeshPhysicalMaterial({
    color: pale.clone(),
    roughness: 0.85,
    metalness: 0,
    // The pool carries the room map as its own envMap: a material lit by scene.environment alone takes
    // scene.environmentIntensity and never reads its own envMapIntensity in this renderer build.
    envMap: scene.environment,
    envMapIntensity: 1,
    specularIntensity: 1,
    clearcoat: 0,
    clearcoatRoughness: 0.09, // fired gloss reads as tight highlights, not a broad wash
    emissive: 0xff7a2e,
    emissiveIntensity: 0,
  });
  const enamel = new THREE.Mesh(new THREE.ShapeGeometry(cell.shape, 24), mat);
  enamel.position.z = 0.165;
  group.add(enamel);

  // The sheen sits on the upper left of the pool, the way a glaze catches a window. ShapeGeometry uvs
  // are the shape's own coordinates, so each pool's map is shifted and scaled into its own bounds.
  const outline = cell.shape.getPoints(16);
  const x0 = Math.min(...outline.map((p) => p.x));
  const y0 = Math.min(...outline.map((p) => p.y));
  const spanX = Math.max(...outline.map((p) => p.x)) - x0;
  const spanY = Math.max(...outline.map((p) => p.y)) - y0;
  const sheenMap = sheenTexture.clone();
  sheenMap.offset.set(-x0 / spanX, -y0 / spanY);
  sheenMap.repeat.set(1 / spanX, 1 / spanY);
  const sheen = new THREE.Mesh(
    enamel.geometry,
    new THREE.MeshBasicMaterial({ map: sheenMap, transparent: true, opacity: 0, depthWrite: false })
  );
  sheen.position.z = 0.004;
  sheen.visible = false;
  enamel.add(sheen);

  const pts = cell.shape.getPoints(28).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y, 0.19));
  const wireMat = goldBase.clone();
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 72, WIRE_R, 10, true), wireMat);
  group.add(wire);

  return { ...cell, group, enamel, sheen, mat, pale, sat, deep, wireMat, fire: 0 };
});

// --- Grains: one instanced cloud per enamel color, raining into the cells ------------------------
const inPolygon = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const polyArea = (pts) => {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  return Math.abs(a / 2);
};

let gseed = 7;
const grnd = () => {
  gseed = (gseed * 16807) % 2147483647;
  return gseed / 2147483647;
};

const grainPts = [];
cellState.forEach((cell, ci) => {
  const local = cell.shape.getPoints(24);
  const area = polyArea(local);
  const cosR = Math.cos((cell.rot * Math.PI) / 180);
  const sinR = Math.sin((cell.rot * Math.PI) / 180);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of local) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const count = Math.max(24, Math.round((GRAINS * area) / 1.05));
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 60) {
    guard++;
    const lx = minX + grnd() * (maxX - minX);
    const ly = minY + grnd() * (maxY - minY);
    if (!inPolygon(local, lx, ly)) continue;
    grainPts.push({
      x: cell.pos[0] + lx * cosR - ly * sinR,
      y: cell.pos[1] + lx * sinR + ly * cosR,
      zBed: 0.17 + grnd() * 0.02,
      jitter: grnd() * FALL_JITTER,
      rx: grnd() * Math.PI,
      ry: grnd() * Math.PI,
      rz: grnd() * Math.PI,
      cell: ci,
      tint: 0.85 + grnd() * 0.3,
    });
    placed++;
  }
});

const grainMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.021, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0 }), grainPts.length);
const grainColor = new THREE.Color();
grainPts.forEach((g, i) => {
  grainMesh.setColorAt(i, grainColor.copy(cellState[g.cell].sat).multiplyScalar(g.tint));
});
grainMesh.instanceColor.needsUpdate = true;
plaque.add(grainMesh);

// --- Polish streak: an additive band that wipes across after firing -----------------------------
const polishCanvas = document.createElement('canvas');
polishCanvas.width = 64;
polishCanvas.height = 256;
const pctx = polishCanvas.getContext('2d');
{
  const g = pctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.5, 'rgba(255, 252, 240, 0.9)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pctx.fillStyle = g;
  pctx.fillRect(0, 0, 64, 256);
}
const polish = new THREE.Mesh(
  new THREE.PlaneGeometry(0.6, 3.6),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(polishCanvas), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })
);
polish.rotation.z = 0.45;
polish.position.z = 0.5;
polish.visible = false;
plaque.add(polish);

// --- Scroll wiring ------------------------------------------------------------------------------
const stageEl = document.querySelector('[data-stage]');
const readoutEl = document.querySelector('[data-stage]');
const fillEl = document.querySelector('[data-fill]');
const STAGE_NAMES = [
  [0.0, 'Skeleton set'],
  [PACK_START, 'Packing grains'],
  [0.56, 'Cells packed'],
  [FIRE_START, 'Firing'],
  [FIRE_END, 'Fired & polished'],
];
const stageName = (p) => {
  let name = STAGE_NAMES[0][1];
  for (const [at, label] of STAGE_NAMES) if (p >= at) name = label;
  return name;
};

const move = { progress: 0 };
// The rail reads its state from the first paint: before the first scroll it shows the skeleton stop.
const readout = (p) => {
  const q = clamp01(p);
  readoutEl.textContent = `${String(Math.round(q * 100)).padStart(3, '0')}% · ${stageName(q)}`;
  gsap.set(fillEl, { scaleX: q });
};
readout(0);
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate: (self) => readout(self.progress),
    onRefresh: (self) => readout(self.progress),
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// --- Per-frame state, a pure function of progress ------------------------------------------------
const dummy = new THREE.Object3D();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
const cellFire = new Array(cellState.length).fill(0);

function render() {
  requestAnimationFrame(render);
  const p = clamp01(move.progress);

  // Fire front sweeping across the plaque.
  const frontP = clamp01((p - FIRE_START) / (FIRE_END - FIRE_START));
  const xF = -2.1 + frontP * 4.2;
  const act = Math.sin(Math.PI * frontP) ** 2;
  cellState.forEach((cell, ci) => {
    const f = frontP <= 0 ? 0 : frontP >= 1 ? 1 : smooth01((xF - (cell.pos[0] - 0.5)) / 1.0);
    cellFire[ci] = f;
    cell.mat.color.copy(cell.pale).lerp(cell.deep, f);
    cell.mat.roughness = 0.85 + (0.42 - 0.85) * f; // satin body; the sheen layer carries the fired gloss
    // The fired pool keeps most of the room's light in its body colour and gives up its mirror response:
    // the mirror term is white, it was what washed the fired pools pastel, and on the left of the plaque
    // the flat pools mirror the room's brightest panel.
    cell.mat.envMapIntensity = 1 + (0.6 - 1) * f;
    cell.mat.specularIntensity = 1 - f;
    cell.mat.emissiveIntensity = act * smooth01((f - 0.15) / 0.7) * (1 - smooth01((f - 0.75) / 0.25)) * 1.6;
    cell.enamel.position.z = 0.165 + (0.045 + (cell.lift || 0)) * f + (cell.lift || 0) * 0.2;
    cell.sheen.material.opacity = 0.3 * f;
    cell.sheen.visible = f > 0.01;
    cell.wireMat.emissiveIntensity = act * 0.7 * smooth01(f / 0.4);
    cell.wireMat.roughness = 0.28 - 0.08 * f;
  });
  kiln.intensity = act * 150;
  kiln.position.set(Math.max(-1.9, Math.min(1.9, xF)), 0.6, 1.8);
  wallMat.color.setScalar(0.72 + 0.45 * act);

  // Grains: rain into their cell, then melt away as the fire passes.
  for (let i = 0; i < grainPts.length; i++) {
    const g = grainPts[i];
    const start = PACK_START + (cellRank[g.cell] / (cellState.length - 1)) * PACK_SPREAD + g.jitter;
    const local = clamp01((p - start) / FALL_DUR);
    if (local <= 0) {
      grainMesh.setMatrixAt(i, zero);
      continue;
    }
    const e = local * local;
    const melt = 1 - cellFire[g.cell];
    if (melt <= 0.001) {
      grainMesh.setMatrixAt(i, zero);
      continue;
    }
    dummy.position.set(g.x, g.y, 0.9 - (0.9 - g.zBed) * e);
    dummy.rotation.set(g.rx + e * 4, g.ry + e * 3, g.rz);
    dummy.scale.setScalar(Math.min(1, local / 0.3) * melt);
    dummy.updateMatrix();
    grainMesh.setMatrixAt(i, dummy.matrix);
  }
  grainMesh.instanceMatrix.needsUpdate = true;

  // Polish streak.
  const polishP = clamp01((p - POLISH_START) / (POLISH_END - POLISH_START));
  polish.visible = polishP > 0 && polishP < 1;
  if (polish.visible) {
    polish.position.x = -2.6 + polishP * 5.2;
    polish.material.opacity = Math.sin(Math.PI * polishP) * 0.55;
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

render();
