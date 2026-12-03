/**
 * Miniature Tilt-Shift City.
 *
 * An instanced pastel-and-terracotta architectural city grid with sunlit shadows, street trees,
 * rooftop mechanical units, and animated miniature cars rendered through a two-pass tilt-shift
 * blur post-processing pipeline (HorizontalTiltShiftShader + vertical tilt-shift with toy-model
 * vibrance grading) for a shallow macro-diorama look.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';

// --- Tunables ---------------------------------------------------------------------------------
const BLOCKS = 7; // city grid dimension (BLOCKS x BLOCKS)
const FOCUS_LINE = 0.48; // normalized screen Y where the tilt-shift plane is razor sharp
const BLUR_STRENGTH = 4.8; // Gaussian spread multiplier for upper & lower out-of-focus bands
const TOY_SATURATION = 1.32; // miniature model color vibrance boost
const PAN_SPEED = 0.55; // camera glide speed across the avenue
const CAR_COUNT = 64; // animated miniature vehicles moving along streets
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const panEl = document.querySelector('[data-pan]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#c8dff0');
scene.fog = new THREE.Fog('#c8dff0', 38, 86);

// Narrow telephoto FOV + high elevation mimics miniature macro photography
const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.5, 140);

// Warm afternoon diorama sunlight
scene.add(new THREE.HemisphereLight(0xeef6ff, 0x7a6a58, 1.05));
const sun = new THREE.DirectionalLight(0xfff4df, 2.2);
sun.position.set(22, 34, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -28;
sun.shadow.camera.right = 28;
sun.shadow.camera.top = 28;
sun.shadow.camera.bottom = -28;
sun.shadow.camera.near = 6;
sun.shadow.camera.far = 85;
sun.shadow.bias = -0.0006;
scene.add(sun);

// Procedural crisp architectural facade texture (windows & floors)
function makeFacadeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 256);

  // Subtle floor ledges
  ctx.fillStyle = 'rgba(0,0,0,0.09)';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 128, 3);
  }
  // Crisp miniature window panes
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const lit = (row * 7 + col * 13) % 5 === 0;
      ctx.fillStyle = lit ? '#fff0c2' : '#314459';
      ctx.fillRect(col * 32 + 7, row * 32 + 8, 18, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(col * 32 + 7, row * 32 + 8, 18, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Base city ground plane with paved avenues & sidewalks drawn to a crisp canvas texture
const BLOCK_PITCH = 6.2;
const CITY_SPAN = BLOCKS * BLOCK_PITCH;

function makeRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Asphalt avenue
  ctx.fillStyle = '#474e59';
  ctx.fillRect(0, 0, 256, 256);
  // Dashed lane dividers along avenue borders
  ctx.fillStyle = '#e5dcc5';
  for (let i = 0; i < 256; i += 32) {
    ctx.fillRect(i + 4, 15, 16, 3);
    ctx.fillRect(15, i + 4, 3, 16);
  }
  // Concrete sidewalk block island
  ctx.fillStyle = '#d9d4ca';
  ctx.fillRect(36, 36, 206, 206);
  ctx.strokeStyle = '#b9b3a7';
  ctx.lineWidth = 4;
  ctx.strokeRect(38, 38, 202, 202);
  // Small courtyard grass patch inside block
  ctx.fillStyle = '#88b46d';
  ctx.fillRect(54, 54, 170, 170);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(BLOCKS, BLOCKS);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(CITY_SPAN + 28, CITY_SPAN + 28),
  new THREE.MeshStandardMaterial({ map: makeRoadTexture(), roughness: 0.92, metalness: 0.0 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Seeded PRNG for deterministic architectural layout
let seed = 77;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Toy-diorama building palette (terracotta, mustard, mint, chalk, coral, steel blue)
const PALETTE = [
  0xf2ede4, 0xe86f51, 0xe9c46a, 0x4ea89b, 0x5d8aa8, 0xf4a261, 0xd8dce3, 0xd95d39,
];

const buildingRecords = [];
const roofRecords = [];
const treeRecords = [];
const halfSpan = CITY_SPAN * 0.5;

for (let gx = 0; gx < BLOCKS; gx++) {
  for (let gz = 0; gz < BLOCKS; gz++) {
    const bx = -halfSpan + (gx + 0.5) * BLOCK_PITCH + 0.25;
    const bz = -halfSpan + (gz + 0.5) * BLOCK_PITCH + 0.25;

    // 4 sub-lots per city block
    const offsets = [
      [-1.15, -1.15],
      [1.15, -1.15],
      [-1.15, 1.15],
      [1.15, 1.15],
    ];
    for (const [ox, oz] of offsets) {
      const px = bx + ox + (nextRand() - 0.5) * 0.22;
      const pz = bz + oz + (nextRand() - 0.5) * 0.22;
      const distCenter = Math.hypot(px, pz);

      // Leave occasional sunny pocket parks with clusters of miniature trees
      if (nextRand() < 0.14 && distCenter > 4.0) {
        for (let t = 0; t < 3; t++) {
          treeRecords.push({
            x: px + (nextRand() - 0.5) * 1.1,
            z: pz + (nextRand() - 0.5) * 1.1,
            s: 0.55 + nextRand() * 0.5,
          });
        }
        continue;
      }

      const w = 1.25 + nextRand() * 0.72;
      const d = 1.25 + nextRand() * 0.72;
      const downtownBoost = Math.exp(-distCenter * 0.085) * 3.8;
      const h = 1.3 + nextRand() * 2.8 + downtownBoost * nextRand();
      const colorHex = PALETTE[Math.floor(nextRand() * PALETTE.length)];

      buildingRecords.push({ x: px, z: pz, w, h, d, colorHex });

      // Rooftop mechanical penthouse or water tank
      if (nextRand() > 0.35) {
        roofRecords.push({
          x: px + (nextRand() - 0.5) * w * 0.3,
          y: h,
          z: pz + (nextRand() - 0.5) * d * 0.3,
          w: w * (0.28 + nextRand() * 0.22),
          h: 0.28 + nextRand() * 0.36,
          d: d * (0.28 + nextRand() * 0.22),
        });
      }
    }

    // Street trees along block corners
    treeRecords.push({ x: bx - 2.05, z: bz - 2.05, s: 0.65 + nextRand() * 0.3 });
    treeRecords.push({ x: bx + 2.05, z: bz + 2.05, s: 0.65 + nextRand() * 0.3 });
  }
}

// Instanced buildings
const facadeTex = makeFacadeTexture();
const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
bldgGeo.translate(0, 0.5, 0);
const bldgMat = new THREE.MeshStandardMaterial({
  map: facadeTex,
  roughness: 0.62,
  metalness: 0.05,
});
const bldgMesh = new THREE.InstancedMesh(bldgGeo, bldgMat, buildingRecords.length);
bldgMesh.castShadow = true;
bldgMesh.receiveShadow = true;

const dummy = new THREE.Object3D();
const tmpCol = new THREE.Color();
buildingRecords.forEach((rec, i) => {
  dummy.position.set(rec.x, 0, rec.z);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(rec.w, rec.h, rec.d);
  dummy.updateMatrix();
  bldgMesh.setMatrixAt(i, dummy.matrix);
  tmpCol.setHex(rec.colorHex);
  bldgMesh.setColorAt(i, tmpCol);
});
bldgMesh.instanceMatrix.needsUpdate = true;
bldgMesh.instanceColor.needsUpdate = true;
scene.add(bldgMesh);

// Instanced rooftop units
const roofMesh = new THREE.InstancedMesh(
  bldgGeo,
  new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.78 }),
  roofRecords.length,
);
roofMesh.castShadow = true;
roofRecords.forEach((rec, i) => {
  dummy.position.set(rec.x, rec.y, rec.z);
  dummy.scale.set(rec.w, rec.h, rec.d);
  dummy.updateMatrix();
  roofMesh.setMatrixAt(i, dummy.matrix);
});
roofMesh.instanceMatrix.needsUpdate = true;
scene.add(roofMesh);

// Instanced miniature trees (trunks + puffy foliage spheres)
const trunkGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.55, 6);
trunkGeo.translate(0, 0.275, 0);
const crownGeo = new THREE.IcosahedronGeometry(0.46, 1);
crownGeo.translate(0, 0.78, 0);

const trunkMesh = new THREE.InstancedMesh(
  trunkGeo,
  new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 }),
  treeRecords.length,
);
const crownMesh = new THREE.InstancedMesh(
  crownGeo,
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
  treeRecords.length,
);
crownMesh.castShadow = true;
const treeGreens = [0x4f9d5a, 0x63b366, 0x3f8854, 0x7cc26b];
treeRecords.forEach((rec, i) => {
  dummy.position.set(rec.x, 0, rec.z);
  dummy.rotation.set(0, nextRand() * Math.PI, 0);
  dummy.scale.setScalar(rec.s);
  dummy.updateMatrix();
  trunkMesh.setMatrixAt(i, dummy.matrix);
  crownMesh.setMatrixAt(i, dummy.matrix);
  tmpCol.setHex(treeGreens[i % treeGreens.length]);
  crownMesh.setColorAt(i, tmpCol);
});
trunkMesh.instanceMatrix.needsUpdate = true;
crownMesh.instanceMatrix.needsUpdate = true;
crownMesh.instanceColor.needsUpdate = true;
scene.add(trunkMesh, crownMesh);

// Animated miniature toy vehicles gliding along the street grid
const carGeo = new THREE.BoxGeometry(0.32, 0.22, 0.62);
carGeo.translate(0, 0.14, 0);
const carMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.15 });
const carMesh = new THREE.InstancedMesh(carGeo, carMat, CAR_COUNT);
carMesh.castShadow = true;
scene.add(carMesh);

const carColors = [0xff4d4f, 0xffc53d, 0x36cfc9, 0x4096ff, 0xf7f5f0, 0xff7a45];
const cars = [];
for (let i = 0; i < CAR_COUNT; i++) {
  const alongX = i % 2 === 0;
  const laneIdx = Math.floor(nextRand() * (BLOCKS + 1));
  const dir = nextRand() > 0.5 ? 1 : -1;
  const streetCoord = -halfSpan + laneIdx * BLOCK_PITCH - 0.12 + dir * 0.24;
  cars.push({
    alongX,
    streetCoord,
    dir,
    pos0: (nextRand() - 0.5) * CITY_SPAN,
    speed: (2.4 + nextRand() * 2.2) * dir,
  });
  tmpCol.setHex(carColors[i % carColors.length]);
  carMesh.setColorAt(i, tmpCol);
}
carMesh.instanceColor.needsUpdate = true;

// Two-pass Tilt-Shift Post Processing:
// Pass 1: HorizontalTiltShiftShader (from three/addons)
// Pass 2: Vertical Tilt-Shift + Toy-Diorama Vibrance + Filmic sRGB Output
const VerticalTiltShiftGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    v: { value: BLUR_STRENGTH / window.innerHeight },
    r: { value: FOCUS_LINE },
    uSat: { value: TOY_SATURATION },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float v;
    uniform float r;
    uniform float uSat;
    varying vec2 vUv;

    void main() {
      // Smooth sharp focal band around y = r, ramping strongly into blur toward top & bottom
      float dist = max(0.0, abs(r - vUv.y) - 0.08);
      float vv = v * dist * 1.45;

      vec4 sum = vec4(0.0);
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 4.0 * vv)) * 0.051;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 3.0 * vv)) * 0.0918;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 2.0 * vv)) * 0.12245;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y - 1.0 * vv)) * 0.1531;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y)) * 0.1633;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 1.0 * vv)) * 0.1531;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 2.0 * vv)) * 0.12245;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 3.0 * vv)) * 0.0918;
      sum += texture2D(tDiffuse, vec2(vUv.x, vUv.y + 4.0 * vv)) * 0.051;

      // Gentle filmic compression + toy-model vibrance boost + sRGB gamma
      vec3 col = sum.rgb;
      col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
      col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSat);
      col = clamp((col - 0.5) * 1.06 + 0.5, 0.0, 1.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const hShift = new ShaderPass(HorizontalTiltShiftShader);
hShift.uniforms['h'].value = BLUR_STRENGTH / window.innerWidth;
hShift.uniforms['r'].value = FOCUS_LINE;
composer.addPass(hShift);

const vShift = new ShaderPass(VerticalTiltShiftGradeShader);
vShift.uniforms['v'].value = BLUR_STRENGTH / window.innerHeight;
vShift.uniforms['r'].value = FOCUS_LINE;
composer.addPass(vShift);

const startTime = performance.now();

function update(elapsed) {
  // Wrap miniature traffic smoothly along avenues and cross-streets
  for (let i = 0; i < CAR_COUNT; i++) {
    const c = cars[i];
    const span = CITY_SPAN;
    let p = ((c.pos0 + elapsed * c.speed + halfSpan) % span + span) % span - halfSpan;
    if (c.alongX) {
      dummy.position.set(p, 0, c.streetCoord);
      dummy.rotation.set(0, c.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
    } else {
      dummy.position.set(c.streetCoord, 0, p);
      dummy.rotation.set(0, c.dir > 0 ? 0 : Math.PI, 0);
    }
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    carMesh.setMatrixAt(i, dummy.matrix);
  }
  carMesh.instanceMatrix.needsUpdate = true;

  // High-angle diorama pan gliding diagonally across the sunlit city
  const pan = Math.sin(elapsed * PAN_SPEED) * 6.5;
  const driftZ = Math.cos(elapsed * PAN_SPEED * 0.7) * 2.5;
  camera.position.set(17 + pan, 19.5, 22 + driftZ);
  camera.lookAt(-1.2 + pan * 0.75, 1.2, -1.5 + driftZ * 0.6);

  panEl.textContent = `PAN ${pan >= 0 ? '+' : ''}${pan.toFixed(1).padStart(4, '0')} M · ${CAR_COUNT} VEHICLES`;
  composer.render();
}

update(0);

function frame(now) {
  update((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  hShift.uniforms['h'].value = BLUR_STRENGTH / w;
  vShift.uniforms['v'].value = BLUR_STRENGTH / h;
});
