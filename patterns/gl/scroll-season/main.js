/**
 * Seasons. One park crosses the year under the scroll: every tree recolours from its own
 * per-instance ramps (spring blossom, summer leaf, autumn fire, bare limbs with snow clumps),
 * the ground, sky, fog and light follow the season ramps, and a drifting particle layer swaps
 * petals, pollen, leaves and snow. Each season holds pure through most of its section, then
 * blends into the next. The particle drift never settles, so the gate captures immediately.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 0.3; // share of every segment held pure at each end before the blend
const PARTICLE_COUNT = 1300; // drifting petals / pollen / leaves / snow
const SEASONS = [
  {
    name: 'Spring', sky: '#e3ecf4', ground: '#94b972', foliage: '#8fc86a', blossom: '#f2b7cf',
    particle: '#f6bfd4', pSize: 0.34, pOpacity: 0.9, fall: 1.1, sway: 0.5, scale: 1.0,
    sun: '#fff2df', sunI: 1.15, hemi: '#cfe0f0', hemiI: 0.62, fogNear: 55, fogFar: 215,
  },
  {
    name: 'Summer', sky: '#d8eaf3', ground: '#6fa757', foliage: '#4f9446', blossom: '#f6cfe0',
    particle: '#ffe193', pSize: 0.22, pOpacity: 0.4, fall: 0.35, sway: 0.9, scale: 1.1,
    sun: '#fff7e0', sunI: 1.35, hemi: '#d9edf8', hemiI: 0.7, fogNear: 60, fogFar: 230,
  },
  {
    name: 'Autumn', sky: '#f3e3cb', ground: '#c79a52', foliage: '#cf7d2a', blossom: '#e8a0b8',
    particle: '#df8830', pSize: 0.42, pOpacity: 0.95, fall: 1.7, sway: 1.3, scale: 0.95,
    sun: '#ffd9a2', sunI: 1.2, hemi: '#eed9b6', hemiI: 0.55, fogNear: 50, fogFar: 200,
  },
  {
    name: 'Winter', sky: '#e9eef3', ground: '#eef2f6', foliage: '#dfe6ee', blossom: '#e4e9f0',
    particle: '#ffffff', pSize: 0.3, pOpacity: 1.0, fall: 1.0, sway: 0.8, scale: 0.15,
    sun: '#eaf1ff', sunI: 1.0, hemi: '#dfe9f4', hemiI: 0.66, fogNear: 45, fogFar: 190,
  },
];
// ---------------------------------------------------------------------------------------------

const smooth = (x) => x * x * (3 - 2 * x);
function sectionProgress(t, count, hold) {
  const x = Math.min(Math.max(t, 0), 1) * (count - 1);
  const i = Math.min(count - 2, Math.floor(x));
  const local = x - i;
  const f = local <= hold ? 0 : local >= 1 - hold ? 1 : smooth((local - hold) / (1 - 2 * hold));
  return { i, f };
}

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const skyColor = new THREE.Color(SEASONS[0].sky);
scene.background = skyColor;
const fog = new THREE.Fog(SEASONS[0].sky, SEASONS[0].fogNear, SEASONS[0].fogFar);
scene.fog = fog;
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(0, 6.8, 34);

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Gentle parkland hills, flattened along the view corridor.
const hill = (x, z) => {
  const base =
    Math.sin(x * 0.02) * Math.cos(z * 0.024) * 2.6 +
    Math.sin(x * 0.05 + z * 0.036) * 1.1 +
    Math.cos(x * 0.011 - z * 0.014) * 1.8;
  const flat = THREE.MathUtils.smoothstep(Math.hypot(x, z - 10), 14, 50);
  return base * (0.2 + 0.8 * flat);
};
const groundGeo = new THREE.PlaneGeometry(620, 620, 88, 88);
groundGeo.rotateX(-Math.PI / 2);
const groundPos = groundGeo.attributes.position;
for (let i = 0; i < groundPos.count; i++) groundPos.setY(i, hill(groundPos.getX(i), groundPos.getZ(i)));
groundGeo.computeVertexNormals();
const groundMat = new THREE.MeshStandardMaterial({ color: SEASONS[0].ground, roughness: 1, flatShading: true });
scene.add(new THREE.Mesh(groundGeo, groundMat));

// Trees: instanced trunks stay still; instanced foliage blobs rescale and recolour per season.
const TREE_COUNT = 26;
const trees = [];
for (let i = 0; i < TREE_COUNT; i++) {
  if (i === 0) {
    trees.push({ x: 7.5, z: -20, s: 2.0 });
    continue;
  }
  const side = rnd() > 0.5 ? 1 : -1;
  trees.push({ x: side * (9 + rnd() * 46), z: -12 - rnd() * 58, s: 0.9 + rnd() * 1.1 });
}
const trunks = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.24, 0.4, 2.8, 6),
  new THREE.MeshStandardMaterial({ color: '#6b5340', roughness: 1, flatShading: true }),
  TREE_COUNT
);
const dummy = new THREE.Object3D();
trees.forEach((tree, i) => {
  dummy.position.set(tree.x, hill(tree.x, tree.z) + 1.4 * tree.s, tree.z);
  dummy.scale.setScalar(tree.s);
  dummy.rotation.set(0, rnd() * Math.PI, 0);
  dummy.updateMatrix();
  trunks.setMatrixAt(i, dummy.matrix);
});
trunks.frustumCulled = false;
scene.add(trunks);

const BLOBS = TREE_COUNT * 2;
const foliage = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1.35, 0),
  new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }),
  BLOBS
);
const blobData = [];
const tmpColor = new THREE.Color();
const mixInto = (hex, tint) => tmpColor.set(hex).multiplyScalar(tint).clone();
for (let i = 0; i < TREE_COUNT; i++) {
  const tree = trees[i];
  for (let b = 0; b < 2; b++) {
    const index = i * 2 + b;
    const tint = 0.85 + rnd() * 0.3;
    const blossom = rnd() < 0.4;
    const autumnMix = rnd();
    const autumn = mixInto('#cf7d2a', tint).lerp(mixInto('#b8442a', tint), autumnMix);
    const cols = [
      blossom ? mixInto(SEASONS[0].blossom, tint) : mixInto(SEASONS[0].foliage, tint),
      mixInto(SEASONS[1].foliage, tint),
      autumn,
      mixInto(SEASONS[3].foliage, tint),
    ];
    blobData.push({
      x: tree.x + (b === 0 ? -0.9 : 0.9) * tree.s * 0.6,
      y: hill(tree.x, tree.z) + 2.8 * tree.s + (b === 0 ? 0.7 : -0.4) * tree.s * 0.5,
      z: tree.z + (rnd() - 0.5) * 0.8 * tree.s,
      s: tree.s * (0.9 + rnd() * 0.3),
      rot: rnd() * Math.PI,
      cols,
    });
    foliage.setColorAt(index, cols[0]);
  }
}
foliage.frustumCulled = false;
scene.add(foliage);

// A bench for scale and charm.
const benchMaterial = new THREE.MeshStandardMaterial({ color: '#6e5138', roughness: 0.85 });
const bench = new THREE.Group();
bench.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.9), benchMaterial));
const benchBack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.12), benchMaterial);
benchBack.position.set(0, 0.48, -0.4);
bench.add(benchBack);
[[-1, 0], [1, 0]].forEach(([x]) => {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.8), benchMaterial);
  leg.position.set(x, -0.3, 0);
  bench.add(leg);
});
bench.position.set(-5, hill(-5, -16) + 0.55, -16);
bench.rotation.y = 0.5;
scene.add(bench);

// The drifting layer: one Points system whose colour, size, fall speed and sway follow the season.
function softDisc() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
const particleGeo = new THREE.BufferGeometry();
const particlePos = new Float32Array(PARTICLE_COUNT * 3);
const particleBaseX = new Float32Array(PARTICLE_COUNT);
const particleSeed = new Float32Array(PARTICLE_COUNT);
for (let i = 0; i < PARTICLE_COUNT; i++) {
  particleBaseX[i] = (rnd() - 0.5) * 100;
  particlePos[i * 3] = particleBaseX[i];
  particlePos[i * 3 + 1] = rnd() * 26;
  particlePos[i * 3 + 2] = 26 - rnd() * 110;
  particleSeed[i] = rnd();
}
particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
const particleMat = new THREE.PointsMaterial({
  color: SEASONS[0].particle,
  size: SEASONS[0].pSize,
  map: softDisc(),
  transparent: true,
  opacity: SEASONS[0].pOpacity,
  depthWrite: false,
});
const particles = new THREE.Points(particleGeo, particleMat);
particles.frustumCulled = false;
scene.add(particles);

const keyLight = new THREE.DirectionalLight(SEASONS[0].sun, SEASONS[0].sunI);
keyLight.position.set(30, 48, 34);
scene.add(keyLight);
const hemi = new THREE.HemisphereLight(SEASONS[0].hemi, '#7a6a52', SEASONS[0].hemiI);
scene.add(hemi);

const SKYS = SEASONS.map((s) => new THREE.Color(s.sky));
const GROUNDS = SEASONS.map((s) => new THREE.Color(s.ground));
const PARTICLE_COLS = SEASONS.map((s) => new THREE.Color(s.particle));
const SUN_COLS = SEASONS.map((s) => new THREE.Color(s.sun));
const HEMI_COLS = SEASONS.map((s) => new THREE.Color(s.hemi));

// One timeline spans the track: progress 0-1 plus the caption fades.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold exactly where each season holds pure, and swap inside the blend window.
captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) gsap.set(caption, { autoAlpha: 1 });
  else timeline.fromTo(caption, { autoAlpha: 0, yPercent: 18 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' }, stop - 0.095);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -16, duration: 0.05, ease: 'power2.in' }, stop + 0.095);
});

const blendColor = (list, blend, target) => target.lerpColors(list[blend.i], list[Math.min(blend.i + 1, SEASONS.length - 1)], blend.f);

let seasonName = SEASONS[0].name;
let last = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.08, (now - last) / 1000 || 0.016);
  last = now;
  const time = now / 1000;
  const blend = sectionProgress(state.progress, SEASONS.length, HOLD);
  const a = SEASONS[blend.i];
  const bi = Math.min(blend.i + 1, SEASONS.length - 1);
  const b = SEASONS[bi];
  const f = blend.f;
  const mix = (key) => a[key] + (b[key] - a[key]) * f;

  blendColor(SKYS, blend, skyColor);
  fog.color.copy(skyColor);
  fog.near = mix('fogNear');
  fog.far = mix('fogFar');
  groundMat.color.lerpColors(GROUNDS[blend.i], GROUNDS[bi], f);
  keyLight.color.lerpColors(SUN_COLS[blend.i], SUN_COLS[bi], f);
  keyLight.intensity = mix('sunI');
  hemi.color.lerpColors(HEMI_COLS[blend.i], HEMI_COLS[bi], f);
  hemi.intensity = mix('hemiI');
  particleMat.color.lerpColors(PARTICLE_COLS[blend.i], PARTICLE_COLS[bi], f);
  particleMat.size = mix('pSize');
  particleMat.opacity = mix('pOpacity');

  // Foliage: rescale toward bare winter limbs and recolour per instance.
  const canopyScale = mix('scale');
  blobData.forEach((blob, i) => {
    dummy.position.set(blob.x, blob.y, blob.z);
    dummy.scale.setScalar(blob.s * canopyScale);
    dummy.rotation.set(0, blob.rot, 0);
    dummy.updateMatrix();
    foliage.setMatrixAt(i, dummy.matrix);
    tmpColor.lerpColors(blob.cols[blend.i], blob.cols[bi], f);
    foliage.setColorAt(i, tmpColor);
  });
  foliage.instanceMatrix.needsUpdate = true;
  if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;

  // The drifting layer falls, sways and wraps.
  const fall = mix('fall');
  const sway = mix('sway');
  const pos = particleGeo.attributes.position;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const s = particleSeed[i];
    let y = pos.getY(i) - fall * (0.7 + s * 0.7) * dt;
    let x = pos.getX(i) + Math.sin(time * (0.5 + s) + s * 9) * sway * dt;
    if (y < 0.3) {
      y += 26;
      x = particleBaseX[i];
    }
    pos.setX(i, x);
    pos.setY(i, y);
  }
  pos.needsUpdate = true;

  const name = f < 0.5 ? a.name : b.name;
  if (name !== seasonName) {
    seasonName = name;
    readout.textContent = name;
  }

  camera.position.z = 34 - state.progress * 4;
  camera.lookAt(0, 2.8, -12);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
