/**
 * Camera flythrough of a solved maze.
 *
 * The maze is generated once with a seeded recursive backtracker, the BFS solution becomes
 * a Catmull-Rom route, and one scrubbed timeline drives the camera along it. Everything —
 * corridor readout, route dots, the minimap dot — is a pure function of scroll progress,
 * so the page settles the instant the scroll stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the flight lags behind the scroll
const GRID = 12; // maze cells per side
const CELL = 3; // world size of one cell
const WALL_H = 1.5; // wall height
const WALL_T = 0.24; // wall thickness
const CAM_Y = 1.06; // camera height above the floor
const AHEAD = 4.2; // how far ahead of the camera the look-at point sits
const BOB = 0.055; // amplitude of the subtle flight bob
const SEED = 7; // maze seed; change for a different maze
const DOTS = 16; // route markers along the solved path
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const segEl = document.querySelector('[data-seg]');
const distEl = document.querySelector('[data-dist]');
const fillEl = document.querySelector('[data-fill]');
const mapCanvas = document.querySelector('[data-map]');

let seed = SEED;
const random = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0e12');
scene.fog = new THREE.FogExp2('#0b0e12', 0.052);

const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 120);

scene.add(new THREE.HemisphereLight('#39565c', '#0a0d10', 0.75));
scene.add(new THREE.DirectionalLight('#bfe8de', 0.4).translateX(8).translateY(20).translateZ(4));
const travelLight = new THREE.PointLight('#3fe8c0', 26, 16, 1.8);
scene.add(travelLight);

// --- The maze ---------------------------------------------------------------------------------
const cx = (x) => (x - (GRID - 1) / 2) * CELL;
const cz = (y) => (y - (GRID - 1) / 2) * CELL;
const key = (x, y) => x + ',' + y;
const links = new Set();
{
  const visited = new Set([key(0, 0)]);
  const stack = [[0, 0]];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const nbs = shuffle(dirs.slice()).find(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < GRID && ny < GRID && !visited.has(key(nx, ny));
    });
    if (nbs) {
      const nx = x + nbs[0];
      const ny = y + nbs[1];
      links.add(x + ',' + y + '|' + nx + ',' + ny);
      visited.add(key(nx, ny));
      stack.push([nx, ny]);
    } else {
      stack.pop();
    }
  }
}
const open = (x, y, x2, y2) => links.has(x + ',' + y + '|' + x2 + ',' + y2) || links.has(x2 + ',' + y2 + '|' + x + ',' + y);

// BFS solution from corner to corner.
const parents = new Map([[key(0, 0), null]]);
{
  const queue = [[0, 0]];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === GRID - 1 && y === GRID - 1) break;
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
      if (!open(x, y, nx, ny) || parents.has(key(nx, ny))) continue;
      parents.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
}
const cells = [];
{
  let cur = [GRID - 1, GRID - 1];
  while (cur) {
    cells.push(cur);
    cur = parents.get(key(cur[0], cur[1]));
  }
  cells.reverse();
}
// Keep only the corners: waypoints where the route actually turns.
const route = [cells[0]];
for (let i = 1; i < cells.length - 1; i++) {
  const a = cells[i - 1];
  const b = cells[i];
  const c = cells[i + 1];
  if (b[0] - a[0] !== c[0] - b[0] || b[1] - a[1] !== c[1] - b[1]) route.push(b);
}
route.push(cells[cells.length - 1]);
const firstDir = [cells[1][0] - cells[0][0], cells[1][1] - cells[0][1]];
const lastDir = [
  cells[cells.length - 1][0] - cells[cells.length - 2][0],
  cells[cells.length - 1][1] - cells[cells.length - 2][1],
];

// Boundary gaps where the route enters and leaves.
const gaps = new Set();
const entrySide = firstDir[0] === 1 ? 'w' : firstDir[0] === -1 ? 'e' : firstDir[1] === 1 ? 'n' : 's';
const exitSide = lastDir[0] === 1 ? 'e' : lastDir[0] === -1 ? 'w' : lastDir[1] === 1 ? 's' : 'n';
gaps.add('0,0:' + entrySide);
gaps.add((GRID - 1) + ',' + (GRID - 1) + ':' + exitSide);

const wallsInfo = [];
const addWall = (x, z, sx, sz) => wallsInfo.push({ x, z, sx, sz });
for (let y = 0; y < GRID; y++) {
  for (let x = 0; x < GRID; x++) {
    if (x < GRID - 1 && !open(x, y, x + 1, y)) addWall(cx(x) + CELL / 2, cz(y), WALL_T, CELL + WALL_T);
    if (y < GRID - 1 && !open(x, y, x, y + 1)) addWall(cx(x), cz(y) + CELL / 2, CELL + WALL_T, WALL_T);
  }
}
const hasGap = (x, y, side) => gaps.has(x + ',' + y + ':' + side);
for (let x = 0; x < GRID; x++) {
  if (!hasGap(x, 0, 'n')) addWall(cx(x), cz(0) - CELL / 2, CELL + WALL_T, WALL_T);
  if (!hasGap(x, GRID - 1, 's')) addWall(cx(x), cz(GRID - 1) + CELL / 2, CELL + WALL_T, WALL_T);
}
for (let y = 0; y < GRID; y++) {
  if (!hasGap(0, y, 'w')) addWall(cx(0) - CELL / 2, cz(y), WALL_T, CELL + WALL_T);
  if (!hasGap(GRID - 1, y, 'e')) addWall(cx(GRID - 1) + CELL / 2, cz(y), WALL_T, CELL + WALL_T);
}

const wallGeo = new THREE.BoxGeometry(1, 1, 1);
const walls = new THREE.InstancedMesh(
  wallGeo,
  new THREE.MeshStandardMaterial({ color: '#1e232b', roughness: 0.88, metalness: 0.04 }),
  wallsInfo.length
);
const tops = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 0.04, 1),
  new THREE.MeshStandardMaterial({ color: '#0c1116', emissive: '#2ee6bd', emissiveIntensity: 1.1, roughness: 0.6 }),
  wallsInfo.length
);
const dummy = new THREE.Object3D();
wallsInfo.forEach((w, i) => {
  dummy.position.set(w.x, WALL_H / 2, w.z);
  dummy.scale.set(w.sx, WALL_H, w.sz);
  dummy.updateMatrix();
  walls.setMatrixAt(i, dummy.matrix);
  dummy.position.y = WALL_H + 0.02;
  dummy.scale.set(w.sx, 1, w.sz);
  dummy.updateMatrix();
  tops.setMatrixAt(i, dummy.matrix);
});
scene.add(walls, tops);

// Floor with a faint procedural grid.
const gridCanvas = document.createElement('canvas');
gridCanvas.width = 128;
gridCanvas.height = 128;
{
  const g = gridCanvas.getContext('2d');
  g.fillStyle = '#10151b';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,0.055)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 126, 126);
}
const gridTex = new THREE.CanvasTexture(gridCanvas);
gridTex.wrapS = THREE.RepeatWrapping;
gridTex.wrapT = THREE.RepeatWrapping;
gridTex.repeat.set(72, 72);
gridTex.colorSpace = THREE.SRGBColorSpace;
const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(220, 220),
  new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.95, metalness: 0 })
);
floorMesh.rotation.x = -Math.PI / 2;
scene.add(floorMesh);

// The flight route: a spline through the route waypoints, extended outside both gaps.
const waypoints = [];
const startC = [cx(cells[0][0]), cz(cells[0][1])];
const endC = [cx(cells[cells.length - 1][0]), cz(cells[cells.length - 1][1])];
waypoints.push(new THREE.Vector3(startC[0] - firstDir[0] * CELL * 1.4, 0, startC[1] - firstDir[1] * CELL * 1.4));
route.slice(0, -1).forEach(([x, y]) => waypoints.push(new THREE.Vector3(cx(x), 0, cz(y))));
// Stop one cell short of the exit so the closing frame keeps the corridor walls
// and the glowing gap ahead instead of drifting out onto open floor.
waypoints.push(new THREE.Vector3(endC[0] - lastDir[0] * CELL * 0.9, 0, endC[1] - lastDir[1] * CELL * 0.9));
const curve = new THREE.CatmullRomCurve3(waypoints, false, 'centripetal');
const curveLen = curve.getLength();

// Route markers that brighten in a wave as the flight passes them.
const dotPos = [];
const dots = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.05, 10, 10),
  new THREE.MeshBasicMaterial({ color: '#3fe8c0', transparent: true, opacity: 0.9 }),
  DOTS
);
for (let i = 0; i < DOTS; i++) {
  dotPos.push(curve.getPointAt(i / (DOTS - 1)).setY(0.04));
  dummy.position.copy(dotPos[i]);
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  dots.setMatrixAt(i, dummy.matrix);
}
scene.add(dots);

// --- Minimap ----------------------------------------------------------------------------------
const MAP = 132;
const mapCtx = mapCanvas.getContext('2d');
mapCtx.scale(2, 2);
const mapBase = document.createElement('canvas');
mapBase.width = 264;
mapBase.height = 264;
{
  const g = mapBase.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#0c1015';
  g.fillRect(0, 0, MAP, MAP);
  const HALF = (GRID * CELL) / 2;
  const scale = (MAP * 0.44) / HALF;
  const mx = (wx) => MAP / 2 + wx * scale;
  const mz = (wz) => MAP / 2 + wz * scale;
  g.fillStyle = '#33404b';
  wallsInfo.forEach((w) => {
    g.fillRect(mx(w.x) - Math.max(0.5, (w.sx * scale) / 2), mz(w.z) - Math.max(0.5, (w.sz * scale) / 2), Math.max(1, w.sx * scale), Math.max(1, w.sz * scale));
  });
  g.strokeStyle = 'rgba(46, 230, 189, 0.85)';
  g.lineWidth = 1.2;
  g.beginPath();
  waypoints.forEach((wp, i) => {
    if (i === 0) g.moveTo(mx(wp.x), mz(wp.z));
    else g.lineTo(mx(wp.x), mz(wp.z));
  });
  g.stroke();
}

// --- Scroll -----------------------------------------------------------------------------------
const move = { progress: 0 };
let lastSeg = '';
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const pos = new THREE.Vector3();
const tan = new THREE.Vector3();
const look = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = move.progress;
  curve.getPointAt(Math.min(1, Math.max(0, p)), pos);
  curve.getTangentAt(Math.min(1, Math.max(0.001, p)), tan);
  pos.y = CAM_Y + Math.sin(p * Math.PI * 7) * BOB;
  camera.position.copy(pos);
  look.copy(pos).addScaledVector(tan, AHEAD);
  look.y = pos.y + tan.y * AHEAD * 0.6;
  camera.lookAt(look);

  travelLight.position.set(pos.x + tan.x * 2.5, 1.5, pos.z + tan.z * 2.5);

  for (let i = 0; i < DOTS; i++) {
    const g = Math.exp(-Math.pow((p * DOTS - i) * 1.1, 2));
    dummy.position.copy(dotPos[i]);
    dummy.scale.setScalar(0.5 + g * 1.6);
    dummy.updateMatrix();
    dots.setMatrixAt(i, dummy.matrix);
  }
  dots.instanceMatrix.needsUpdate = true;

  const W = waypoints.length - 1;
  const seg = 'SEG ' + String(Math.min(W, Math.floor(p * W) + 1)).padStart(2, '0') + '/' + String(W).padStart(2, '0');
  if (seg !== lastSeg) {
    segEl.textContent = seg;
    lastSeg = seg;
  }
  distEl.textContent = String(Math.round(curveLen * p)).padStart(3, '0') + ' m';

  mapCtx.clearRect(0, 0, MAP, MAP);
  mapCtx.drawImage(mapBase, 0, 0, MAP, MAP);
  const HALF = (GRID * CELL) / 2;
  const scale = (MAP * 0.44) / HALF;
  const dx = MAP / 2 + pos.x * scale;
  const dz = MAP / 2 + pos.z * scale;
  mapCtx.fillStyle = '#aef7e2';
  mapCtx.beginPath();
  mapCtx.arc(dx, dz, 3, 0, Math.PI * 2);
  mapCtx.fill();
  mapCtx.strokeStyle = 'rgba(174, 247, 226, 0.7)';
  mapCtx.lineWidth = 1.5;
  mapCtx.beginPath();
  mapCtx.moveTo(dx, dz);
  mapCtx.lineTo(dx + tan.x * 8, dz + tan.z * 8);
  mapCtx.stroke();

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
