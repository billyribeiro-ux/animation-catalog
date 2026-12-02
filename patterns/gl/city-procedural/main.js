/**
 * Procedural night city. Blocks are filled building by building on a street grid; each box
 * gets window UVs (whole bays, one texture row-set per floors, a random offset per building)
 * and every box merges into a single geometry driven by one emissive window texture. Camera
 * corridors are carved through the grid as boulevards so the scrubbed flight never clips a
 * tower. A scroll-scrubbed timeline flies the camera from a high skyline shot down into a
 * street intersection and up again over downtown, with captions keyed to each stop.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2;        // seconds the camera lags behind the scroll
const GRID_ROWS = 11;     // blocks per side of the street grid
const BLOCK_PITCH = 15;   // world units between street centrelines
const STREET_WIDTH = 6.5; // full width of a street corridor
const FLOOR_HEIGHT = 3.2; // world height of one storey
const WINDOW_BAY = 0.95;  // world width of one window bay
const LIT_CHANCE = 0.5;   // share of windows that glow
const CAMERA_STOPS = [
  [70, 55, 78],
  [22.5, 2.6, 22.5],
  [-22.5, 8, -52.5],
];
const TARGET_STOPS = [
  [0, 12, 0],
  [-6, 8, -2],
  [2, 20, 6],
];
const FOV_KEYS = [40, 56, 46]; // one per camera stop
// -----------------------------------------------------------------------------------------------

let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070b14');
scene.fog = new THREE.FogExp2('#070b14', 0.0085);

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 420);

// One window texture: 8 bays across, 3 floors tall, lit cells painted warm. Margins around
// each cell stay dark facade so roof faces sampled at (0,0) show plain wall.
const CELL = 32;
const COLS = 8;
const ROWS = 3;
const win = document.createElement('canvas');
win.width = COLS * CELL;
win.height = ROWS * CELL;
const wc = win.getContext('2d');
wc.fillStyle = '#151b28';
wc.fillRect(0, 0, win.width, win.height);
const LIT = ['#ffd39d', '#ffe6c2', '#ffc078', '#c8dcff', '#ffb46a'];
for (let cy = 0; cy < ROWS; cy++) {
  for (let cx = 0; cx < COLS; cx++) {
    const lit = random() < LIT_CHANCE;
    wc.fillStyle = lit ? LIT[Math.floor(random() * LIT.length)] : '#0d1119';
    if (lit && random() < 0.3) wc.fillStyle = '#6b5638';
    wc.fillRect(cx * CELL + 11, cy * CELL + 9, CELL - 22, CELL - 17);
  }
}
const tex = new THREE.CanvasTexture(win);
tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
tex.colorSpace = THREE.SRGBColorSpace;

// Ground: one tiled cell of asphalt street with a sidewalk block in the middle.
const gnd = document.createElement('canvas');
gnd.width = gnd.height = 256;
const gc = gnd.getContext('2d');
gc.fillStyle = '#060911';
gc.fillRect(0, 0, 256, 256);
gc.fillStyle = '#111623';
const street = (STREET_WIDTH / BLOCK_PITCH) * 128;
const b = street;
gc.fillRect(b, b, 256 - b * 2, 256 - b * 2);
const gndTex = new THREE.CanvasTexture(gnd);
gndTex.wrapS = gndTex.wrapT = THREE.RepeatWrapping;
gndTex.colorSpace = THREE.SRGBColorSpace;
const groundTiles = 46; // 690 world units / BLOCK_PITCH
gndTex.repeat.set(groundTiles, groundTiles);
gndTex.offset.set(0.5, 0.5); // blocks of the texture land on the blocks of the grid
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(groundTiles * BLOCK_PITCH, groundTiles * BLOCK_PITCH).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ map: gndTex, roughness: 0.95, metalness: 0 })
);
ground.position.y = -0.02;
scene.add(ground);

// Buildings. Two camera corridors are carved out as boulevards so the flight path between
// stops stays clear.
const half = (GRID_ROWS * BLOCK_PITCH) / 2;
const INNER = BLOCK_PITCH - STREET_WIDTH - 1.2;
const TINTS = ['#b9c2d8', '#a8b2c8', '#c4cbd9', '#9aa4bc', '#b0b9cf'];
const segment = (p, a, b2) => {
  const abx = b2[0] - a[0];
  const abz = b2[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + abz * t));
};
const CORRIDORS = [
  [CAMERA_STOPS[0], CAMERA_STOPS[1]],
  [CAMERA_STOPS[1], CAMERA_STOPS[2]],
];

const geometries = [];
const beacons = [];
for (let gx = 0; gx < GRID_ROWS; gx++) {
  for (let gz = 0; gz < GRID_ROWS; gz++) {
    if (random() < 0.16) continue; // the odd empty block
    const cx = -half + (gx + 0.5) * BLOCK_PITCH;
    const cz = -half + (gz + 0.5) * BLOCK_PITCH;
    if (CORRIDORS.some(([a, b2]) => segment([cx, cz], [a[0], a[2]], [b2[0], b2[2]]) < 5.2)) continue;
    const core = 1 - Math.min(1, Math.hypot(cx, cz) / (half * 1.3));
    let h = 5 + random() * 7 + core * core * 34;
    if (core > 0.7 && random() < 0.22) h *= 1.35;
    h = Math.min(h, 52);
    const w = 4.6 + random() * (INNER - 4.6);
    const d = 4.6 + random() * (INNER - 4.6);
    const x = cx + (random() - 0.5) * (INNER - w + 0.6);
    const z = cz + (random() - 0.5) * (INNER - d + 0.6);

    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    const uRep = Math.max(1, Math.round(Math.max(w, d) / (COLS * WINDOW_BAY)));
    const vRep = Math.max(1, Math.round(h / (ROWS * FLOOR_HEIGHT)));
    const offU = Math.floor(random() * COLS);
    const offV = Math.floor(random() * ROWS);
    for (let i = 0; i < 24; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (i >= 8 && i < 16) uv.setXY(i, 0.5 / win.width, 0.5 / win.height); // roof + underside
      else uv.setXY(i, u * uRep + offU, v * vRep + offV);
    }
    geo.translate(x, h / 2, z);
    const tint = new THREE.Color(TINTS[Math.floor(random() * TINTS.length)]);
    const shade = 0.7 + random() * 0.4;
    const colors = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      colors[i * 3] = tint.r * shade;
      colors[i * 3 + 1] = tint.g * shade;
      colors[i * 3 + 2] = tint.b * shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometries.push(geo);
    if (h > 30 && beacons.length < 36) beacons.push([x, h + 0.4, z]);
  }
}
const city = new THREE.Mesh(
  mergeGeometries(geometries),
  new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 1.2,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.15,
  })
);
scene.add(city);

// Aircraft warning lights on the tallest towers.
const beaconMesh = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.42, 8, 8),
  new THREE.MeshStandardMaterial({ color: 0x1a0508, emissive: 0xff3742, emissiveIntensity: 2 }),
  Math.max(1, beacons.length)
);
const dummy = new THREE.Object3D();
beacons.forEach((p, i) => {
  dummy.position.set(p[0], p[1], p[2]);
  dummy.updateMatrix();
  beaconMesh.setMatrixAt(i, dummy.matrix);
});
scene.add(beaconMesh);

// Stars, unfogged, on a high dome.
function softDisc(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
const starCount = 650;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = random() * Math.PI * 2;
  const phi = Math.acos(1 - random() * 0.85);
  const r = 260 + random() * 60;
  starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
  starPos[i * 3 + 1] = Math.abs(Math.cos(phi)) * r * 0.7 + 24;
  starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  size: 2.4,
  map: softDisc(),
  color: '#cfe0ff',
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
  fog: false,
  sizeAttenuation: true,
}));
scene.add(stars);

scene.add(new THREE.HemisphereLight(0x2c3d60, 0x0a0d14, 0.6));
const moon = new THREE.DirectionalLight(0x9db8e8, 0.55);
moon.position.set(34, 70, 22);
scene.add(moon);

// Camera path, look-at path and fov, all sampled with the same dwell easing.
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const fovCurve = new THREE.CatmullRomCurve3(FOV_KEYS.map((f) => new THREE.Vector3(f, 0, 0)), false, 'centripetal');

const move = { progress: 0 };
const position = new THREE.Vector3();
const target = new THREE.Vector3();

// One timeline spans the whole scroll: the camera move and every caption live on it, so
// scroll progress maps to the same moment for all of them.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while the camera rests on a stop and crossfade while it travels.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

// Dwell easing: linger on each stop instead of sweeping through it.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segmentIndex = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segmentIndex;
  return (segmentIndex + local * local * (3 - 2 * local)) / (captions.length - 1);
};

renderer.setAnimationLoop((time) => {
  const progress = dwell(move.progress);
  cameraPath.getPointAt(progress, position);
  targetPath.getPointAt(progress, target);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.fov = fovCurve.getPointAt(progress).x;
  camera.updateProjectionMatrix();
  beaconMesh.material.emissiveIntensity = 1.4 + 1.3 * (0.5 + 0.5 * Math.sin(time * 0.004));
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
