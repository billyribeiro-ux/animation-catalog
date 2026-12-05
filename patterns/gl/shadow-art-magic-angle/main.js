/**
 * Anamorphic shadow art. Every plate and rod in the hanging tangle sits on a ray from one
 * calibrated "magic" light position to a point sampled inside a letterform stroke, spread
 * deep so that off-angle the overlapping shadows tear into chaos — and only at the magic
 * angle do they snap into a crisp word on the rear wall. The shadows are projected
 * analytically (each piece's light ray intersected with the wall) and painted into the
 * wall's own texture, so the word is guaranteed crisp under software rendering; the key
 * light itself orbits with the scroll.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'LUX';
const WORD_W = 15.8;       // width the word spans on the rear wall, in metres
const WORD_CX = 0.9;       // centred in the clear wall, clear of the copy panel
const WORD_Y = 1.25;       // height of the word's lower edge on the wall
const WALL_Z = -6;
const WALL_W = 56;         // wall plane size, also the canvas mapping
const WALL_H = 28;
const MAGIC = new THREE.Vector3(0, 5.2, 30); // the one light position that writes the word
const DEPTH_NEAR = 29.5;   // nearest depth a shadow caster hangs at, from the light
const DEPTH_FAR = 32;      // farthest depth — the spread across it shears the word off-angle
const ORBIT_FROM = -0.75;  // radians off the magic angle at the top of the page
const CASTERS = 640;       // thin rods hung along the letter strokes; only their shadows spell
const ROD_SPACING = 0.25;  // metres between neighbouring rod centres on a stroke
const ROD_LENGTH = 0.5;    // rod length along the stroke, in metres
const SCATTER = 2.1;       // units the off-angle shadows scatter by at the top of the scroll
const JUNK = 150;          // the visible junk pile, kept low and to the sides
const SCRUB = 1.2;         // seconds the orbit lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const degreesEl = document.querySelector('[data-degrees]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0908');
scene.fog = new THREE.Fog('#0a0908', 20, 52);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 7.0, 9.6);
camera.lookAt(0.9, 4.4, WALL_Z);
camera.layers.enable(1); // the wall paints itself; the spot must not wash it out

scene.add(new THREE.HemisphereLight(0x39404d, 0x1a1410, 0.28));
const fillLight = new THREE.DirectionalLight(0x8fa4c4, 0.3);
fillLight.position.set(-7, 9, 5);
scene.add(fillLight);

const spot = new THREE.SpotLight(0xffe3ba, 260, 0, 0.34, 0.3, 2);
spot.target.position.set(2.2, 2.4, -3.5);
scene.add(spot);
scene.add(spot.target);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(72, 26),
  new THREE.MeshStandardMaterial({ color: 0x1f1c20, roughness: 0.96 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, 2);
scene.add(floor);

// --- The wall paints itself: pool of light plus every piece's projected shadow ----------------
const TW = 2048;
const TH = 1024;
const wallCanvas = document.createElement('canvas');
wallCanvas.width = TW;
wallCanvas.height = TH;
const wtx = wallCanvas.getContext('2d');
const wallTex = new THREE.CanvasTexture(wallCanvas);
wallTex.colorSpace = THREE.SRGBColorSpace;
wallTex.anisotropy = 4;
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(WALL_W, WALL_H),
  new THREE.MeshBasicMaterial({ map: wallTex })
);
wall.position.set(0, 7, WALL_Z);
wall.layers.set(1); // lit by nothing in the scene; the canvas carries the pool and shadows
scene.add(wall);

const PX = TW / WALL_W;
const PY = TH / WALL_H;
const WALL_TOP = 7 + WALL_H / 2;  // the wall plane spans y -7..21
const WALL_BOT = 7 - WALL_H / 2;
const CX = (x) => (x + WALL_W / 2) * PX;
const CY = (y) => (WALL_TOP - y) * PY;

// A fairly hard dark stamp, drawn once, stamped once per shadow.
const rodStamp = document.createElement('canvas');
rodStamp.width = 64;
rodStamp.height = 20;
{
  const g = rodStamp.getContext('2d');
  g.filter = 'blur(1.5px)';
  g.fillStyle = 'rgba(13, 10, 8, 0.98)';
  g.beginPath();
  g.roundRect(1, 1, 62, 18, 9);
  g.fill();
  g.filter = 'none';
}
const stamp = document.createElement('canvas');
stamp.width = 48;
stamp.height = 48;
{
  const g = stamp.getContext('2d');
  const grad = g.createRadialGradient(24, 24, 2, 24, 24, 24);
  grad.addColorStop(0, 'rgba(14, 11, 8, 0.97)');
  grad.addColorStop(0.55, 'rgba(14, 11, 8, 0.92)');
  grad.addColorStop(1, 'rgba(14, 11, 8, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
}

// Letter strokes, sampled after the display fonts are ready so the shadows spell the real
// display face.
await document.fonts.ready;
const cw = 1024;
const ch = 400;
const wordCanvas = document.createElement('canvas');
wordCanvas.width = cw;
wordCanvas.height = ch;
const gctx = wordCanvas.getContext('2d', { willReadFrequently: true });
gctx.fillStyle = '#fff';
gctx.textAlign = 'center';
gctx.textBaseline = 'middle';
gctx.font = '900 250px "Mona Sans", "Inter", sans-serif';
gctx.fillText(WORD, cw / 2, ch / 2 + 6);
const pixels = gctx.getImageData(0, 0, cw, ch).data;
const inside = [];
let minX = cw;
let maxX = 0;
let minY = ch;
let maxY = 0;
for (let y = 0; y < ch; y += 3) {
  for (let x = 0; x < cw; x += 3) {
    if (pixels[(y * cw + x) * 4 + 3] > 120) {
      inside.push([x, y]);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}
const WORD_H = WORD_W * ((maxY - minY) / (maxX - minX));

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = inside.length - 1; i > 0; i--) {
  const j = Math.floor(rnd() * (i + 1));
  const t = inside[i];
  inside[i] = inside[j];
  inside[j] = t;
}

// Hang the casters: each on a ray from the magic light position through a stroke point,
// spread deep so off-angle shadows tear apart while the magic angle still writes exactly.
const rods = [];
const junkMat = new THREE.MeshStandardMaterial({ color: 0x121016, roughness: 0.95, metalness: 0.05 });
const dummy = new THREE.Object3D();
const ray = new THREE.Vector3();
const casterGeoms = [];
// Fit each rod to the LOCAL stroke direction: principal axis of the mask cells within a
// small neighbourhood of the anchor. Returns null for empty neighbourhoods.
const gridStep = 3;
const gridCols = Math.ceil(cw / gridStep);
const gridRows = Math.ceil(ch / gridStep);
const mask = new Uint8Array(gridCols * gridRows);
for (const [x, y] of inside) mask[Math.floor(y / gridStep) * gridCols + Math.floor(x / gridStep)] = 1;
const cell = (3 * WORD_W) / (maxX - minX); // world units per mask cell
function strokeAngle(ci, cj) {
  const R = 4;
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let dj = -R; dj <= R; dj++) {
    for (let di = -R; di <= R; di++) {
      const i = ci + di;
      const j = cj + dj;
      if (i < 0 || j < 0 || i >= gridCols || j >= gridRows) continue;
      if (!mask[j * gridCols + i]) continue;
      n++;
      sx += di;
      sy += dj;
      sxx += di * di;
      syy += dj * dj;
      sxy += di * dj;
    }
  }
  if (n < 8) return null;
  const mx = sx / n;
  const my = sy / n;
  const cxx = sxx / n - mx * mx;
  const cyy = syy / n - my * my;
  const cxy = sxy / n - mx * my;
  return 0.5 * Math.atan2(2 * cxy, cxx - cyy);
}

// Pack rods over the strokes: walk the sampled stroke cells, keep an anchor only if no
// already-placed rod centre is within ROD_SPACING, so the strokes fill edge to edge.
const anchors = [];
for (const [px, py] of inside) {
  if (anchors.length >= CASTERS) break;
  const wx = WORD_CX + ((px - minX) / (maxX - minX) - 0.5) * WORD_W;
  const wy = WORD_Y + (1 - (py - minY) / (maxY - minY)) * WORD_H;
  let free = true;
  for (const a of anchors) {
    const dx = a.wx - wx;
    const dy = a.wy - wy;
    if (dx * dx + dy * dy < ROD_SPACING * ROD_SPACING) {
      free = false;
      break;
    }
  }
  if (!free) continue;
  const ang = strokeAngle(Math.floor(px / gridStep), Math.floor(py / gridStep));
  if (ang === null) continue;
  anchors.push({ wx, wy, ang });
}

for (const a of anchors) {
  ray.set(a.wx, a.wy, WALL_Z + 0.02).sub(MAGIC).normalize();
  const s = DEPTH_NEAR + rnd() * (DEPTH_FAR - DEPTH_NEAR);
  const cx = MAGIC.x + ray.x * s;
  const cy = MAGIC.y + ray.y * s;
  const cz = MAGIC.z + ray.z * s;
  // Push each rod well sideways off its design ray, so the hanging cloud itself reads as
  // junk from every viewpoint and never previews the word.
  const ox = (rnd() - 0.5) * 4.4 * (0.35 + rnd() * 0.65);
  const oy = (rnd() - 0.5) * 2.4 * (0.35 + rnd() * 0.65);
  dummy.position.set(cx + ox, cy + oy, cz);
  const len = ROD_LENGTH * (0.85 + rnd() * 0.35);
  const thick = 0.14 + rnd() * 0.08;
  dummy.scale.set(len, thick, thick);
  dummy.rotation.set(0, 0, a.ang + (rnd() - 0.5) * 0.3);
  dummy.updateMatrix();
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.applyMatrix4(dummy.matrix);
  casterGeoms.push(g);
  rods.push({ cx, cy, cz, len, thick, ang: a.ang, j1: rnd(), j2: rnd() });
}
const casterMesh = new THREE.Mesh(mergeGeometries(casterGeoms), junkMat);
casterMesh.frustumCulled = false;
scene.add(casterMesh);

// The junk you actually see: a low heap of plates and rods at the sides and along the floor,
// off the word's rays, so it reads as sculpture without ever spelling anything.
const junk = [];
const junkGeoms = [];
for (let i = 0; i < JUNK; i++) {
  if (i < 90) {
    dummy.position.set(
      (rnd() < 0.5 ? -1 : 1) * (4.6 + rnd() * 4.2),
      0.08 + rnd() * rnd() * 1.5,
      -3.5 + rnd() * 3
    );
  } else {
    dummy.position.set((rnd() - 0.5) * 7, 0.08 + rnd() * rnd() * 1.2, -3 + rnd() * 2.5);
  }
  if (rnd() < 0.4) {
    dummy.scale.set(0.4 + rnd() * 0.5, 0.05 + rnd() * 0.08, 0.3 + rnd() * 0.45);
  } else {
    const b = 0.14 + rnd() * 0.32;
    dummy.scale.set(b, b * (0.6 + rnd() * 1.7), b);
  }
  dummy.rotation.set((rnd() - 0.5) * 0.9, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9);
  dummy.updateMatrix();
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.applyMatrix4(dummy.matrix);
  junkGeoms.push(g);
  junk.push({ x: dummy.position.x, y: dummy.position.y, z: dummy.position.z, foot: Math.max(dummy.scale.x, dummy.scale.z), j1: rnd(), j2: rnd() });
}
const junkMesh = new THREE.Mesh(mergeGeometries(junkGeoms), junkMat);
junkMesh.frustumCulled = false;
scene.add(junkMesh);

// --- Painting the wall ------------------------------------------------------------------------
function paintWall(Lx, Ly, Lz, off) {
  // Pool of light: where the aim ray meets the wall.
  const t = (WALL_Z - Lz) / (-3.5 - Lz);
  const pcx = Lx + (2.2 - Lx) * t;
  const pcy = Ly + (2.4 - Ly) * t;
  wtx.fillStyle = '#141110';
  wtx.fillRect(0, 0, TW, TH);
  const pr = 13.5 * PX;
  const grad = wtx.createRadialGradient(CX(pcx), CY(pcy), pr * 0.1, CX(pcx), CY(pcy), pr);
  grad.addColorStop(0, '#f5edda');
  grad.addColorStop(0.55, '#e9dfc6');
  grad.addColorStop(0.85, '#b3a894');
  grad.addColorStop(1, 'rgba(20, 17, 16, 0)');
  wtx.fillStyle = grad;
  wtx.fillRect(0, 0, TW, TH);

  // Every rod projects its shadow along its design ray; off the magic angle the whole
  // projection shears away from the pool, scatters and turns, so the word tears into a
  // tangle of overlapping sticks.
  const jit = off * off * SCATTER;
  const alpha = 0.95 - off * 0.15;
  for (const p of rods) {
    const k = (WALL_Z - Lz) / (p.cz - Lz);
    const sx = Lx + (p.cx - Lx) * k + (p.j1 - 0.5) * 2 * jit;
    const sy = Ly + (p.cy - Ly) * k + (p.j2 - 0.5) * 1.4 * jit;
    if (sy < WALL_BOT || sy > WALL_TOP || sx < -WALL_W / 2 || sx > WALL_W / 2) continue;
    const len = Math.min(p.len * k * PX * (1 + off * 0.5), 130);
    const wid = Math.max(3, p.thick * k * PY * 1.1);
    if (len < 4) continue;
    wtx.save();
    wtx.translate(CX(sx), CY(sy));
    wtx.rotate(p.ang + (p.j1 - 0.5) * 2.4 * off + (p.j2 - 0.5) * 1.6 * off);
    wtx.globalAlpha = alpha;
    wtx.drawImage(rodStamp, -len / 2, -wid / 2, len, wid);
    wtx.restore();
  }
  wtx.globalAlpha = alpha * 0.9;
  wtx.globalAlpha = alpha * 0.9;
  for (const p of junk) {
    const k = (WALL_Z - Lz) / (p.z - Lz);
    let sx = Lx + (p.x - Lx) * k + (p.j1 - 0.5) * 2 * jit;
    let sy = Ly + (p.y - Ly) * k + (p.j2 - 0.5) * 1.4 * jit;
    if (sy < WALL_BOT || sy > WALL_TOP || sx < -WALL_W / 2 || sx > WALL_W / 2) continue;
    const size = Math.min(p.foot * Math.abs(k) * PX * 1.2, 60);
    if (size < 2) continue;
    wtx.drawImage(stamp, CX(sx) - size / 2, CY(sy) - size / 2, size, size);
  }
  wtx.globalAlpha = 1;
  wallTex.needsUpdate = true;
}

// Scroll swings the light from a scrambled angle onto the magic angle.
const rig = { theta: ORBIT_FROM };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const deg = (ORBIT_FROM * (1 - self.progress) * 180) / Math.PI;
      degreesEl.textContent = Math.abs(deg).toFixed(1) + '°';
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
timeline.to(rig, { theta: 0, ease: 'none', duration: 1 }, 0);

let paintedAt = -1;
function render() {
  const t = rig.theta;
  const lx = MAGIC.x + Math.sin(t) * 7;
  const ly = MAGIC.y + Math.abs(t) * 2.5;
  const lz = MAGIC.z + (Math.cos(t) - 1) * 2;
  spot.position.set(lx, ly, lz);
  if (Math.abs(t - paintedAt) > 0.0008) {
    paintedAt = t;
    paintWall(lx, ly, lz, Math.min(1, Math.abs(t) / Math.abs(ORBIT_FROM)));
  }
  renderer.render(scene, camera);
}
render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
