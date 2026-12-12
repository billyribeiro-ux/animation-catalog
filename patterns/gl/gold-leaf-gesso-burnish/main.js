/**
 * Gold leaf on gesso. Squares of leaf flick onto a red bole ground one by one, creasing and
 * overlapping as they land; then an agate burnisher sweeps the patchwork in rows, and every
 * square it passes turns from matte leaf to mirror gold. Scroll drives the laying, the
 * burnish and the camera; a candle-warm key light flickers gently on top.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620; // scroll track height, in viewport heights
const COLS = 11;
const ROWS = 8;
const LEAF_SIZE = 0.62;
const LEAF_SX = 0.58; // column spacing (overlaps the leaf)
const LEAF_SY = 0.6; // row spacing
const LAND0 = 0.06; // progress the first leaf lands
const LAND_SPAN = 0.5; // progress span of the whole laying phase
const FALL_DUR = 0.06; // progress duration of one leaf's fall
const BURN0 = 0.6; // progress the burnisher starts
const BURN1 = 0.94; // progress the burnisher finishes
const SWEEPS = 7; // burnisher passes over the patch
const KEY_WATTS = 320;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const track = document.querySelector('[data-track]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

track.style.height = TRACK_VH + 'vh';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17100d');
scene.fog = new THREE.Fog('#17100d', 14, 30);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);

let seed = 31;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function noiseTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8a8a8a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = 110 + Math.floor(rnd() * 80);
    g.fillStyle = `rgba(${v},${v},${v},0.3)`;
    g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 3);
  return t;
}

// --- Panel and bole ---------------------------------------------------------------------------
const panel = new THREE.Group();
panel.rotation.y = 0.15;
panel.rotation.x = -0.03;
scene.add(panel);
const bole = new THREE.Mesh(
  new THREE.PlaneGeometry(9.4, 6.6),
  new THREE.MeshPhysicalMaterial({ color: '#7c1e17', roughness: 0.85, clearcoat: 0.12, clearcoatRoughness: 0.6, bumpMap: noiseTexture(), bumpScale: 0.4 })
);
panel.add(bole);

// --- Leaf squares -----------------------------------------------------------------------------
const bentGeos = [0, 1, 2].map((k) => {
  const g = new THREE.PlaneGeometry(LEAF_SIZE, LEAF_SIZE, 3, 3);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const fold = Math.max(0, 1 - Math.abs(x - y * 0.8) * 3.2);
    pos.setZ(i, 0.028 * fold + 0.012 * Math.sin((x + y) * (4 + k * 2)));
  }
  g.computeVertexNormals();
  return g;
});
const matteGold = new THREE.Color('#c9973f');
const richGold = new THREE.Color('#ffe08d');
const tmpColor = new THREE.Color();
const squares = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const border = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
    if (border && rnd() < 0.35) continue;
    const mat = new THREE.MeshStandardMaterial({ color: matteGold.clone(), metalness: 1, roughness: 0.52, envMapIntensity: 0.5 });
    const m = new THREE.Mesh(bentGeos[(r * COLS + c) % 3], mat);
    m.userData = {
      x: -2.9 + c * LEAF_SX + (rnd() - 0.5) * 0.05,
      y: -2.1 + r * LEAF_SY + (rnd() - 0.5) * 0.05,
      rot: (rnd() - 0.5) * 0.5,
      land: LAND0 + ((c + r * 0.45) / (COLS - 1 + (ROWS - 1) * 0.45)) * LAND_SPAN + rnd() * 0.03,
      zRest: 0.008 + (squares.length % 7) * 0.0022,
      burnS: 1.2,
      burn: 0,
    };
    m.visible = false;
    panel.add(m);
    squares.push(m);
  }
}

// Burnisher path: serpentine sweeps across the patch; each square remembers where it sits.
function burnPath(pb) {
  const row = Math.min(SWEEPS - 1, Math.floor(pb * SWEEPS));
  const rp = pb * SWEEPS - row;
  const x = ((row % 2 === 0) ? rp : 1 - rp) * 6.2 - 3.1;
  const y = -2.25 + (row + 0.5) * (4.5 / SWEEPS);
  return [x, y];
}
const STEPS = 160;
const pathSamples = [];
for (let i = 0; i <= STEPS; i++) pathSamples.push(burnPath(i / STEPS));
squares.forEach((m) => {
  for (let i = 0; i <= STEPS; i++) {
    const [px, py] = pathSamples[i];
    if (Math.hypot(px - m.userData.x, py - m.userData.y) < 0.62) {
      m.userData.burnS = i / STEPS;
      break;
    }
  }
});

// Continuous gilt sheet under the leaves: wherever the burnisher has passed, the red gaps
// close into one polished gold surface that follows the same serpentine sweep.
const sheetUniform = { value: 0 };
const ROW_H = 4.5 / SWEEPS;
const sheetMat = new THREE.MeshStandardMaterial({
  color: richGold.clone(),
  metalness: 1,
  roughness: 0.06,
  envMapIntensity: 2.6,
});
sheetMat.onBeforeCompile = (shader) => {
  shader.uniforms.uBurn = sheetUniform;
  shader.vertexShader = `varying vec2 vLeafPos;\n` + shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\n  vLeafPos = position.xy;'
  );
  shader.fragmentShader = `uniform float uBurn;\nvarying vec2 vLeafPos;\n` + shader.fragmentShader.replace(
    '#include <dithering_fragment>',
    `
    float leafRow = clamp(floor((vLeafPos.y + 2.25) / ${ROW_H.toFixed(4)}), 0.0, ${(SWEEPS - 1).toFixed(1)});
    float leafPx = (vLeafPos.x + 3.1) / 6.2;
    float leafDir = mod(leafRow, 2.0) < 0.5 ? leafPx : 1.0 - leafPx;
    float leafPb = (leafRow + clamp(leafDir, 0.0, 1.0)) / ${SWEEPS.toFixed(1)};
    if (uBurn < leafPb) discard;
    #include <dithering_fragment>`
  );
};
const giltSheet = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 4.5), sheetMat);
giltSheet.position.z = 0.003;
panel.add(giltSheet);

// --- Burnisher --------------------------------------------------------------------------------
const stone = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 24, 18),
  new THREE.MeshPhysicalMaterial({ color: '#453a42', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.1, metalness: 0.1 })
);
stone.scale.set(1, 1.5, 0.8);
stone.position.set(0, 0.42, 0.26);
const handle = new THREE.Mesh(
  new THREE.CylinderGeometry(0.07, 0.09, 1.1, 12),
  new THREE.MeshStandardMaterial({ color: '#6a4a2e', roughness: 0.7 })
);
handle.rotation.x = -0.9;
handle.position.set(0, 0.75, 0.65);
const burnisher = new THREE.Group();
burnisher.add(stone, handle);
burnisher.visible = false;
panel.add(burnisher);

// --- Lights -----------------------------------------------------------------------------------
const key = new THREE.SpotLight('#ffd9a8', KEY_WATTS, 0, 0.75, 0.9, 2);
key.position.set(-2.6, 4.6, 5.6);
key.target.position.set(0, 0, 0);
scene.add(key, key.target);
const fill2 = new THREE.DirectionalLight('#6a7890', 0.4);
fill2.position.set(4, 2, 4);
scene.add(fill2);
scene.add(new THREE.AmbientLight('#3a1d14', 0.8));

// --- Scroll -----------------------------------------------------------------------------------
let progress = 0;
function readScroll() {
  const total = track.offsetHeight - window.innerHeight;
  progress = total > 0 ? THREE.MathUtils.clamp(-track.getBoundingClientRect().top / total, 0, 1) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const CAPTION_CENTERS = [0.05, 0.5, 0.95];

function update(p, t) {
  const pb = THREE.MathUtils.clamp((p - BURN0) / (BURN1 - BURN0), 0, 1);
  sheetUniform.value = pb;

  // Candle flicker
  key.intensity = KEY_WATTS * (0.93 + 0.05 * Math.sin(t * 11) + 0.04 * Math.sin(t * 23 + 1.7));

  // Leaves: fall, flutter, rest
  let landed = 0;
  squares.forEach((m) => {
    const u = m.userData;
    const w = (p - u.land) / FALL_DUR;
    if (w <= 0) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const fall = Math.min(1, w);
    if (fall >= 1) landed++;
    const ez = fall * fall;
    m.position.set(u.x, u.y, THREE.MathUtils.lerp(2.6, u.zRest, ez));
    m.rotation.z = u.rot + (1 - fall) * Math.sin(fall * 14) * 0.5;
    m.rotation.x = fall < 1 ? (1 - fall) * 0.4 * Math.sin(fall * 9) : 0;

    // Burnish: matte leaf to mirror gold once the stone has passed
    const b = THREE.MathUtils.smoothstep(pb, u.burnS, u.burnS + 0.08);
    if (b !== u.burn) {
      u.burn = b;
      m.material.roughness = THREE.MathUtils.lerp(0.52, 0.07, b);
      m.material.envMapIntensity = THREE.MathUtils.lerp(0.5, 2.4, b);
      m.material.color.copy(tmpColor.copy(matteGold).lerp(richGold, b));
    }
  });

  // Burnisher sweeps the patch
  if (pb > 0 && pb < 1) {
    const [bx, by] = pathSamples[Math.min(STEPS, Math.round(pb * STEPS))];
    burnisher.position.set(bx, by, 0);
    burnisher.rotation.y = Math.sin(t * 6) * 0.08;
    burnisher.visible = true;
  } else {
    burnisher.visible = pb <= 0 && false;
    if (pb >= 1) burnisher.visible = false;
  }

  // Camera
  camera.position.set(Math.sin(p * Math.PI) * 0.3, 0.3, 7.6 - p * 0.4);
  camera.lookAt(0, 0, 0);

  // Captions and rail
  captions.forEach((el, i) => {
    const a = 1 - THREE.MathUtils.smoothstep(Math.abs(p - CAPTION_CENTERS[i]), 0.1, 0.19);
    el.style.opacity = a.toFixed(3);
    el.style.transform = `translateY(${((1 - a) * 16).toFixed(1)}px)`;
  });
  readout.textContent = pb > 0
    ? `burnish ${String(Math.round(pb * 100)).padStart(3, '0')}%`
    : `leaves ${String(landed).padStart(2, '0')}/${String(squares.length).padStart(2, '0')}`;
  fillBar.style.transform = `scaleX(${p.toFixed(4)})`;
}

update(progress, 0);

function frame(nowMs) {
  update(progress, nowMs / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
