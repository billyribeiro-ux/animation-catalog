/**
 * Icicles grow, melt and drip under a snow-heavy eave.
 *
 * The whole freeze–thaw cycle is a pure function of the clock: each icicle's length is a
 * growth curve followed by a staggered melt, drips spawn when a melting tip crosses fixed
 * fractions, fall under gravity and land as expanding splash rings. The light, sky and
 * readout warm up with the same timeline, and the loop restarts under a paper veil.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.4; // seconds of the whole cycle
const FREEZE_START = 0.15; // when the first icicle begins to build
const SPURT = 0.5; // base seconds one icicle takes to reach full length
const WARM_T = 2.9; // when the warm spell begins
const MELT_SPAN = 2.4; // base seconds each icicle takes to melt
const GRAVITY = 6.5; // world units per second squared for drips
const SPLASH = 0.5; // seconds a splash ring lives
const BEAM_Y = 3.5; // underside of the eave
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const rnd = (i) => frac(Math.sin(i * 127.1) * 43758.5453);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('[data-stage]');
const veil = document.querySelector('[data-veil]');
const tempEl = document.querySelector('[data-temp]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const nightBG = new THREE.Color('#17233c');
const warmBG = new THREE.Color('#452f36');
scene.background = nightBG.clone();
scene.fog = new THREE.Fog(nightBG.clone(), 10, 26);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.6, 2.3, 8.4);

scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x5a6b7d, 0.8));
const key = new THREE.DirectionalLight(0xdfeaff, 1.3);
key.position.set(-5, 7, 6);
scene.add(key);
const warm = new THREE.PointLight(0xffb078, 0, 18, 2);
warm.position.set(0, 3.2, 3.2);
scene.add(warm);

// Icicle schedule ------------------------------------------------------------
const COUNT = 22;
const icicles = [];
for (let i = 0; i < COUNT; i++) {
  const maxLen = 0.5 + rnd(i + 3) * 1.0;
  icicles.push({
    x: -4.4 + (8.8 * i) / (COUNT - 1) + (rnd(i) - 0.5) * 0.25,
    z: 0.18 + rnd(i + 41) * 0.2,
    r: 0.05 + rnd(i + 11) * 0.085,
    maxLen,
    growT: FREEZE_START + 0.12 + i * 0.085 + rnd(i + 17) * 0.1,
    growDur: SPURT * (0.6 + maxLen * 0.6),
    meltStart: WARM_T + (i % 5) * 0.2 + rnd(i + 23) * 0.1,
    meltDur: MELT_SPAN * (0.75 + rnd(i + 31) * 0.45),
    phase: rnd(i + 51) * Math.PI * 2,
  });
}
// Length of one icicle at time t.
function icicleLen(ici, t) {
  const g = clamp((t - ici.growT) / ici.growDur, 0, 1);
  if (g <= 0) return 0;
  const m = smooth(ici.meltStart, ici.meltStart + ici.meltDur, t);
  return ici.maxLen * easeOutCubic(g) * (1 - m);
}

// Drip schedule: two drips per icicle as the melt crosses 35% and 70%.
const drips = [];
icicles.forEach((ici, i) => {
  [0.35, 0.7].forEach((fr, k) => {
    const spawn = ici.meltStart + ici.meltDur * fr;
    const y0 = BEAM_Y - icicleLen(ici, spawn);
    const land = spawn + Math.sqrt((2 * Math.max(0.1, y0)) / GRAVITY);
    drips.push({
      x: ici.x + (rnd(i * 7 + k) - 0.5) * 0.04,
      z: ici.z,
      y0,
      spawn,
      land,
      r: ici.r * (0.5 + rnd(i + k) * 0.3),
    });
  });
});

// Scene -----------------------------------------------------------------------
const beam = new THREE.Mesh(
  new THREE.BoxGeometry(10.6, 0.5, 0.9),
  new THREE.MeshStandardMaterial({ color: '#4a3629', roughness: 0.85 })
);
beam.position.set(0, BEAM_Y + 0.25, 0.1);
scene.add(beam);

const snowSlab = new THREE.Mesh(
  new THREE.BoxGeometry(10.6, 0.26, 1.12),
  new THREE.MeshStandardMaterial({ color: '#f2f7fb', roughness: 0.9 })
);
snowSlab.position.set(0, BEAM_Y + 0.62, 0.1);
scene.add(snowSlab);

const roofTilt = 0.38;
const roof = new THREE.Mesh(
  new THREE.BoxGeometry(11.2, 0.18, 4.6),
  new THREE.MeshStandardMaterial({ color: '#3a2c22', roughness: 0.9 })
);
roof.position.set(0, BEAM_Y + 1.05, -1.7);
roof.rotation.x = roofTilt;
scene.add(roof);
const roofSnow = new THREE.Mesh(
  new THREE.BoxGeometry(11, 0.1, 4.4),
  new THREE.MeshStandardMaterial({ color: '#f4f8fc', roughness: 0.95 })
);
roofSnow.position.set(0, BEAM_Y + 1.17, -1.72);
roofSnow.rotation.x = roofTilt;
scene.add(roofSnow);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 20).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#e8f0f6', roughness: 0.95 })
);
scene.add(ground);

[[1.8, -0.4, -6.5], [-3.2, -1.6, -8.2], [4.6, -1.1, -9.4], [-1.6, -2.2, -10.6]].forEach(([x, z, y], i) => {
  const spruce = new THREE.Mesh(
    new THREE.ConeGeometry(0.9 + rnd(i) * 0.3, 2.6 + rnd(i + 5) * 1.8, 9),
    new THREE.MeshStandardMaterial({ color: '#1d2b33', roughness: 1 })
  );
  spruce.position.set(x, 1.3 + z * 0, z);
  spruce.position.y = (2.6 + rnd(i + 5) * 1.8) / 2 - 0.1;
  spruce.rotation.y = rnd(i + 2) * 3;
  scene.add(spruce);
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.6, 8),
    new THREE.MeshStandardMaterial({ color: '#eef4fa', roughness: 1 })
  );
  cap.position.set(x, spruce.position.y + (2.6 + rnd(i + 5) * 1.8) / 2 - 0.25, z);
  scene.add(cap);
});

const mound = new THREE.Mesh(
  new THREE.SphereGeometry(2.6, 20, 14),
  new THREE.MeshStandardMaterial({ color: '#edf3f9', roughness: 1 })
);
mound.scale.set(2.2, 0.32, 1.1);
mound.position.set(0.4, -0.06, -3.4);
scene.add(mound);

// Twinkling snow glitter.
const sparkGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    pos[i * 3] = (rnd(i) - 0.5) * 22;
    pos[i * 3 + 1] = 0.03 + rnd(i + 3) * 0.05;
    pos[i * 3 + 2] = (rnd(i + 7) - 0.5) * 14 - 2;
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}
const sparks = new THREE.Points(
  sparkGeo,
  new THREE.PointsMaterial({ color: '#ffffff', size: 0.055, transparent: true, opacity: 0.6, depthWrite: false })
);
scene.add(sparks);

// Icicles: two noise-perturbed cone variants, instanced.
function icicleGeometry(seed) {
  const geo = new THREE.ConeGeometry(1, 1, 10, 4);
  geo.rotateX(Math.PI); // tip points down
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const wob = 1 + 0.24 * Math.sin(a * 2 + y * 5 + seed) + 0.12 * Math.sin(a * 5 - y * 9 - seed);
      p.setX(i, x * wob + y * 0.07);
      p.setZ(i, z * wob);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
const iceMat = new THREE.MeshStandardMaterial({
  color: '#cfe6f4',
  roughness: 0.16,
  metalness: 0.05,
  transparent: true,
  opacity: 0.9,
});
const iceA = new THREE.InstancedMesh(icicleGeometry(1.3), iceMat, COUNT);
const iceB = new THREE.InstancedMesh(icicleGeometry(4.1), iceMat, COUNT);
iceA.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
iceB.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(iceA, iceB);

const dripMesh = new THREE.InstancedMesh(
  new THREE.SphereGeometry(1, 8, 8),
  new THREE.MeshStandardMaterial({ color: '#dbeefa', roughness: 0.2, transparent: true, opacity: 0.92 }),
  drips.length
);
dripMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(dripMesh);

const splashGeo = new THREE.TorusGeometry(1, 0.05, 6, 26).rotateX(Math.PI / 2);
const splashMesh = new THREE.InstancedMesh(
  splashGeo,
  new THREE.MeshStandardMaterial({ color: '#b8cbdc', roughness: 0.4, transparent: true, opacity: 0.55 }),
  drips.length
);
splashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(splashMesh);

const dummy = new THREE.Object3D();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);

function update(t) {
  const warmF = smooth(WARM_T, WARM_T + 0.9, t);

  icicles.forEach((ici, i) => {
    const len = icicleLen(ici, t);
    if (len <= 0.002) {
      iceA.setMatrixAt(i, zero);
      iceB.setMatrixAt(i, zero);
      return;
    }
    const mesh = i % 2 === 0 ? iceA : iceB;
    const shrink = 1 - 0.35 * smooth(ici.meltStart, ici.meltStart + ici.meltDur, t);
    dummy.position.set(ici.x, BEAM_Y - len / 2 - 0.02, ici.z);
    dummy.rotation.set(0, ici.phase, Math.sin(t * 1.4 + ici.phase) * 0.018);
    dummy.scale.set(ici.r * shrink, len, ici.r * shrink);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  iceA.instanceMatrix.needsUpdate = true;
  iceB.instanceMatrix.needsUpdate = true;

  drips.forEach((d, i) => {
    let shown = false;
    if (t >= d.spawn && t <= d.land) {
      const dt = t - d.spawn;
      dummy.position.set(d.x, d.y0 - 0.5 * GRAVITY * dt * dt, d.z);
      dummy.scale.set(d.r, d.r * 1.35, d.r);
      shown = true;
    } else {
      const q = (t - d.land) / SPLASH;
      if (q >= 0 && q <= 1) {
        const grow = easeOutCubic(q);
        const fade = 1 - smooth(0.6, 1, q);
        dummy.position.set(d.x, 0.03, d.z);
        dummy.scale.set((0.16 + grow * 0.5) * fade + 0.001, 1, (0.16 + grow * 0.5) * fade + 0.001);
        shown = true;
      }
    }
    if (shown) {
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dripMesh.setMatrixAt(i, dummy.matrix);
      splashMesh.setMatrixAt(i, dummy.matrix);
    } else {
      dripMesh.setMatrixAt(i, zero);
      splashMesh.setMatrixAt(i, zero);
    }
  });
  dripMesh.instanceMatrix.needsUpdate = true;
  splashMesh.instanceMatrix.needsUpdate = true;

  // Warm spell: light and sky climb together, fog follows the sky exactly.
  scene.background.copy(nightBG).lerp(warmBG, warmF);
  scene.fog.color.copy(scene.background);
  warm.intensity = 5 * warmF;
  key.color.set('#dfeaff').lerp(new THREE.Color('#ffd9b4'), warmF);
  sparks.material.opacity = 0.35 + 0.3 * Math.sin(t * 2.2);

  const temp = -6 + 14.6 * smooth(WARM_T - 0.4, WARM_T + 2.4, t);
  tempEl.textContent = `${temp >= 0 ? '+' : ''}${temp.toFixed(1)}°C`;
  phaseEl.textContent = temp < -1 ? 'FREEZING' : temp < 4 ? 'THAWING' : 'SHEDDING';
  veil.style.opacity = String(Math.max(smooth(6.9, LOOP, t), 1 - smooth(0, 0.4, t)));
}

update(0);
renderer.render(scene, camera);

function frame(now) {
  const t = (now - start) / 1000;
  camera.position.set(0.6 + Math.sin(t * 0.14) * 0.3, 2.3 + Math.sin(t * 0.1) * 0.08, 8.4);
  camera.lookAt(0, 2.5, 0);
  update(t % LOOP);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const start = performance.now();
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
