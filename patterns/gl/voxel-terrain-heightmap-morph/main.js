/**
 * Voxel Terrain Heightmap Morph.
 *
 * An isometric Three.js instanced voxel landscape of 40×40 (1,600) columns that morphs
 * cleanly between three landforms (Caldera, Canyon, Archipelago) with stepped water level,
 * altitude tinting (terracotta crests, sage slopes, glacial blue water), and live elevation
 * readouts.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 40;
const MORPH_DURATION = 0.72;
const STAGE_HOLD = 0.56;
const MAX_HEIGHT = 10.5;
// ---------------------------------------------------------------------------------------------

const LANDFORMS = [
  {
    name: 'Caldera',
    index: '01 / 03',
    next: '→ Canyon',
    desc: 'A collapsed volcanic rim cradling a glacial crater lake across terracotta ridges and sage slopes.',
    waterLevel: 0.25,
    peakMeters: 2480,
    waterMeters: 460,
  },
  {
    name: 'Canyon',
    index: '02 / 03',
    next: '→ Archipelago',
    desc: 'Terraced terracotta mesas split by a meandering glacial gorge carved deep through the plateau.',
    waterLevel: 0.19,
    peakMeters: 1940,
    waterMeters: 210,
  },
  {
    name: 'Archipelago',
    index: '03 / 03',
    next: '→ Caldera',
    desc: 'Elevated glacial seas surround clustered volcanic islets with turquoise shoals and sage crests.',
    waterLevel: 0.41,
    peakMeters: 1120,
    waterMeters: 680,
  },
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.querySelector('.stage');
const indexEl = document.querySelector('[data-index]');
const nameEl = document.querySelector('[data-name]');
const descEl = document.querySelector('[data-desc]');
const peakEl = document.querySelector('[data-peak]');
const waterEl = document.querySelector('[data-water]');
const landEl = document.querySelector('[data-land]');
const nextEl = document.querySelector('[data-next]');
const triggerBtn = document.querySelector('[data-morph-trigger]');
const pills = [...document.querySelectorAll('[data-form]')];

// Deterministic value noise for organic heightfields
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  return (
    0.55 * noise2(x, y) +
    0.28 * noise2(x * 2.07 + 3.1, y * 2.07 - 1.4) +
    0.17 * noise2(x * 4.13 - 5.2, y * 4.13 + 2.7)
  );
}

// Precompute normalized [0..1] heightmaps for all 3 landforms (1,600 columns each)
const COUNT = GRID_SIZE * GRID_SIZE;
const heightMaps = [new Float32Array(COUNT), new Float32Array(COUNT), new Float32Array(COUNT)];

for (let gz = 0; gz < GRID_SIZE; gz++) {
  for (let gx = 0; gx < GRID_SIZE; gx++) {
    const idx = gz * GRID_SIZE + gx;
    const nx = (gx / (GRID_SIZE - 1)) * 2 - 1;
    const nz = (gz / (GRID_SIZE - 1)) * 2 - 1;
    const r = Math.hypot(nx, nz);
    const n = fbm(nx * 2.4 + 4.0, nz * 2.4 + 4.0);

    // 0: Caldera — steep volcanic ring ridge + sunken central crater lake
    const rim = Math.exp(-(((r - 0.56) / 0.24) ** 2)) * 0.86;
    const outerSlope = Math.max(0, 1 - r * 0.92) * 0.34;
    const craterPit = Math.exp(-((r / 0.36) ** 2)) * 0.42;
    const calderaH = Math.max(0.06, Math.min(1.0, rim + outerSlope - craterPit + (n - 0.45) * 0.24));
    heightMaps[0][idx] = calderaH;

    // 1: Canyon — terraced high plateau carved by a diagonal meandering gorge
    const riverCenter = 0.26 * Math.sin(nx * 2.9 + 0.4) - 0.22 * nx;
    const distToRiver = Math.abs(nz - riverCenter);
    const gorgeWall = 1 - Math.exp(-((distToRiver / 0.24) ** 2.6));
    const rawMesa = 0.1 + gorgeWall * 0.72 + (n - 0.5) * 0.22;
    // Terraced sandstone ledges
    const canyonH = Math.max(0.06, Math.min(1.0, Math.round(rawMesa * 7) / 7 * 0.65 + rawMesa * 0.35));
    heightMaps[1][idx] = canyonH;

    // 2: Archipelago — scattered volcanic islands rising above high glacial sea
    const peaks = [
      [-0.46, -0.34, 0.34, 0.92],
      [0.42, -0.38, 0.30, 0.80],
      [0.08, 0.08, 0.32, 0.88],
      [-0.42, 0.44, 0.28, 0.74],
      [0.52, 0.40, 0.26, 0.72],
      [-0.08, -0.58, 0.22, 0.60],
    ];
    let arch = 0.08;
    for (const [px, pz, rad, amp] of peaks) {
      const d = Math.hypot(nx - px, nz - pz);
      arch = Math.max(arch, Math.exp(-((d / rad) ** 2)) * amp);
    }
    const archH = Math.max(0.08, Math.min(1.0, arch + (n - 0.48) * 0.28));
    heightMaps[2][idx] = archH;
  }
}

// Scene & isometric orthographic camera
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f1ede5');

const frustum = 39.5;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 220);

function updateCameraProjection() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  camera.left = (-frustum * aspect) / 2;
  camera.right = (frustum * aspect) / 2;
  camera.top = frustum / 2;
  camera.bottom = -frustum / 2;
  camera.position.set(44, 38, 44);
  // Offset look-at left so the voxel model sits with clear margin right of the control panel
  const shift = w > 720 ? -11.2 : 0;
  camera.lookAt(shift, 1.8, -shift * 0.35);
  camera.updateProjectionMatrix();
}
updateCameraProjection();

// Crisp studio lighting
scene.add(new THREE.HemisphereLight(0xfffbf4, 0xc9c2b6, 1.15));
const sun = new THREE.DirectionalLight(0xfff5e6, 1.55);
sun.position.set(28, 46, 18);
scene.add(sun);
const rimLight = new THREE.DirectionalLight(0xb8dcf0, 0.65);
rimLight.position.set(-32, 22, -24);
scene.add(rimLight);

// Architectural plinth under the 40x40 grid
const SPACING = 0.72;
const BOARD_SPAN = GRID_SIZE * SPACING;
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(BOARD_SPAN + 1.2, 1.1, BOARD_SPAN + 1.2),
  new THREE.MeshStandardMaterial({ color: 0x262c30, roughness: 0.85, metalness: 0.08 })
);
plinth.position.set(0, -0.58, 0);
scene.add(plinth);

// 1,600 instanced voxel columns
const colGeo = new THREE.BoxGeometry(SPACING * 0.92, 1, SPACING * 0.92);
const colMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.04 });
const voxels = new THREE.InstancedMesh(colGeo, colMat, COUNT);
scene.add(voxels);

// Altitude palette colors
const colDeepWater = new THREE.Color('#2d7fa1');
const colShallowWater = new THREE.Color('#5fb7d4');
const colShore = new THREE.Color('#d8c8a9');
const colSageLow = new THREE.Color('#6f9678');
const colSageHigh = new THREE.Color('#4c7258');
const colTerracotta = new THREE.Color('#c96240');
const colCrest = new THREE.Color('#e38b61');
const tempColor = new THREE.Color();
const dummy = new THREE.Object3D();

const currentHeights = new Float32Array(heightMaps[0]);
const morphState = {
  fromIdx: 0,
  toIdx: 0,
  blend: 1,
  waterLevel: LANDFORMS[0].waterLevel,
  peakMeters: LANDFORMS[0].peakMeters,
  waterMeters: LANDFORMS[0].waterMeters,
};

function applyTerrain() {
  const fromMap = heightMaps[morphState.fromIdx];
  const toMap = heightMaps[morphState.toIdx];
  const b = morphState.blend;
  const waterLvl = morphState.waterLevel;
  const half = ((GRID_SIZE - 1) * SPACING) / 2;
  let landCount = 0;

  for (let gz = 0; gz < GRID_SIZE; gz++) {
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const idx = gz * GRID_SIZE + gx;
      const h = fromMap[idx] + (toMap[idx] - fromMap[idx]) * b;
      currentHeights[idx] = h;

      const isWater = h <= waterLvl;
      if (!isWater) landCount++;

      // Stepped quantization for crisp voxel relief & flat stepped water surface
      const quantized = isWater
        ? Math.round(waterLvl * 14) / 14
        : Math.round(h * 18) / 18;
      const worldH = Math.max(0.35, quantized * MAX_HEIGHT);

      dummy.position.set(gx * SPACING - half, worldH * 0.5, gz * SPACING - half);
      dummy.scale.set(1, worldH, 1);
      dummy.updateMatrix();
      voxels.setMatrixAt(idx, dummy.matrix);

      // Altitude tinting: glacial blue water -> warm shore -> sage slopes -> terracotta crests
      if (isWater) {
        const depthNorm = Math.min(1, (waterLvl - h) / Math.max(waterLvl, 0.01));
        tempColor.copy(colShallowWater).lerp(colDeepWater, Math.pow(depthNorm, 0.7));
      } else {
        const above = (h - waterLvl) / Math.max(1 - waterLvl, 0.01);
        if (above < 0.1) {
          tempColor.copy(colShore).lerp(colSageLow, above / 0.1);
        } else if (above < 0.48) {
          tempColor.copy(colSageLow).lerp(colSageHigh, (above - 0.1) / 0.38);
        } else if (above < 0.82) {
          tempColor.copy(colSageHigh).lerp(colTerracotta, (above - 0.48) / 0.34);
        } else {
          tempColor.copy(colTerracotta).lerp(colCrest, (above - 0.82) / 0.18);
        }
      }
      voxels.setColorAt(idx, tempColor);
    }
  }

  voxels.instanceMatrix.needsUpdate = true;
  if (voxels.instanceColor) voxels.instanceColor.needsUpdate = true;

  peakEl.textContent = `${Math.round(morphState.peakMeters).toLocaleString('en-US')} m`;
  waterEl.textContent = `${Math.round(morphState.waterMeters).toLocaleString('en-US')} m`;
  landEl.textContent = `${Math.round((landCount / COUNT) * 100)}%`;
  renderer.render(scene, camera);
}

function setCopy(idx) {
  const form = LANDFORMS[idx];
  indexEl.textContent = form.index;
  nameEl.textContent = form.name;
  descEl.textContent = form.desc;
  nextEl.textContent = form.next;
  pills.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
}

let activeIdx = 0;
let activeTl = null;

function morphTo(targetIdx) {
  if (activeTl) {
    activeTl.kill();
    activeTl = null;
  }
  // Snapshot current blended heights into a scratch map if interrupted mid-morph
  const startIdx = activeIdx;
  activeIdx = targetIdx;
  setCopy(targetIdx);

  if (reducedMotion) {
    morphState.fromIdx = targetIdx;
    morphState.toIdx = targetIdx;
    morphState.blend = 1;
    morphState.waterLevel = LANDFORMS[targetIdx].waterLevel;
    morphState.peakMeters = LANDFORMS[targetIdx].peakMeters;
    morphState.waterMeters = LANDFORMS[targetIdx].waterMeters;
    applyTerrain();
    return;
  }

  morphState.fromIdx = startIdx;
  morphState.toIdx = targetIdx;
  morphState.blend = 0;

  activeTl = gsap.to(morphState, {
    blend: 1,
    waterLevel: LANDFORMS[targetIdx].waterLevel,
    peakMeters: LANDFORMS[targetIdx].peakMeters,
    waterMeters: LANDFORMS[targetIdx].waterMeters,
    duration: MORPH_DURATION,
    ease: 'power3.inOut',
    onUpdate: applyTerrain,
  });
}

// Clicking the primary trigger runs a clean two-stage relief survey from Caldera -> Canyon -> Archipelago
function runSurveyCycle() {
  if (activeTl) {
    activeTl.kill();
    activeTl = null;
  }

  if (activeIdx !== 0) {
    morphTo((activeIdx + 1) % LANDFORMS.length);
    return;
  }

  if (reducedMotion) {
    morphTo(1);
    return;
  }

  const tl = gsap.timeline();
  activeTl = tl;

  // Stage 1: Caldera -> Canyon
  tl.call(() => {
    activeIdx = 1;
    setCopy(1);
    morphState.fromIdx = 0;
    morphState.toIdx = 1;
    morphState.blend = 0;
  })
    .to(morphState, {
      blend: 1,
      waterLevel: LANDFORMS[1].waterLevel,
      peakMeters: LANDFORMS[1].peakMeters,
      waterMeters: LANDFORMS[1].waterMeters,
      duration: MORPH_DURATION,
      ease: 'power3.inOut',
      onUpdate: applyTerrain,
    })
    // Hold settled Canyon briefly before morphing to Archipelago
    .call(() => {
      activeIdx = 2;
      setCopy(2);
      morphState.fromIdx = 1;
      morphState.toIdx = 2;
      morphState.blend = 0;
    }, null, `+=${STAGE_HOLD}`)
    .to(morphState, {
      blend: 1,
      waterLevel: LANDFORMS[2].waterLevel,
      peakMeters: LANDFORMS[2].peakMeters,
      waterMeters: LANDFORMS[2].waterMeters,
      duration: MORPH_DURATION,
      ease: 'power3.inOut',
      onUpdate: applyTerrain,
    });
}

triggerBtn.addEventListener('click', runSurveyCycle);
pills.forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.form);
    if (!Number.isNaN(idx)) morphTo(idx);
  });
});

setCopy(0);
applyTerrain();

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  updateCameraProjection();
  renderer.render(scene, camera);
});
