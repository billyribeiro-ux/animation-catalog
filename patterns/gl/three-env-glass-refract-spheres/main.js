/**
 * Cluster of refractive glass spheres magnifying a high-contrast striped background wall.
 *
 * Uses Three.js `MeshPhysicalMaterial` transmission with physical index of refraction (IOR),
 * volume thickness, and subtle dispersion. The opaque architectural stripe wall behind the
 * cluster is captured by Three's transmission render target so every glass orb optically
 * magnifies and inverts the stripes while reflecting crisp procedural studio softboxes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GLASS_IOR = 1.52; // refractive index of optical crown glass
const GLASS_THICKNESS = 2.6; // optical volume thickness driving stripe magnification & inversion
const GLASS_DISPERSION = 0.42; // chromatic prism split near grazing sphere edges
const GLASS_ROUGHNESS = 0.03; // surface polish of the glass spheres
const CLUSTER_SPEED = 0.56; // radians per second of orbital drift across the stripe wall
const WARMUP_TIME = 0.65; // starting time offset so frame 0 shows crisp balanced lensing
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const driftEl = document.querySelector('[data-drift]');

const initW = Math.max(1, stage.clientWidth || window.innerWidth);
const initH = Math.max(1, stage.clientHeight || window.innerHeight);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(initW, initH);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.04;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf3efe6);

const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 80);
camera.position.set(0, 0, 8.6);
camera.lookAt(0, 0, 0);

// Clean bright gallery studio softbox environment for glossy glass specular catchlights
function buildGalleryEnvironment() {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0xd8d5ce);

  const addPanel = (w, h, pos, lookAt, rgb) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
        side: THREE.DoubleSide,
      })
    );
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    studio.add(mesh);
  };

  addPanel(14, 5, [0, 9.5, 2], [0, 0, 0], [3.8, 3.8, 3.9]);
  addPanel(6, 12, [-10, 2, 6], [0, 0, 0], [3.2, 3.1, 3.0]);
  addPanel(6, 12, [10, 3, 4], [0, 0, 0], [3.0, 3.2, 3.5]);
  addPanel(12, 3, [0, -8, 5], [0, 0, 0], [1.4, 1.4, 1.45]);
  // Dark framing strips inside the studio box give dark Fresnel edge definition to the glass
  addPanel(18, 2.5, [0, 0, -11], [0, 0, 0], [0.12, 0.13, 0.16]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(studio, 0.015);
  pmrem.dispose();
  return envRT.texture;
}

scene.environment = buildGalleryEnvironment();

// High-contrast procedural striped architectural background wall (opaque for transmission pass)
function buildStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Warm ivory paper base
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, 1024, 1024);

  // Crisp rhythmic vertical architectural stripes with vermilion & cobalt accent bars
  const stripes = 16;
  const step = 1024 / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = i * step;
    if (i % 2 === 0) {
      ctx.fillStyle = '#14161c';
      ctx.fillRect(x, 0, step * 0.48, 1024);
    } else if (i === 5 || i === 13) {
      ctx.fillStyle = '#d93f1e';
      ctx.fillRect(x + step * 0.14, 0, step * 0.24, 1024);
    } else if (i === 9) {
      ctx.fillStyle = '#1e4ed8';
      ctx.fillRect(x + step * 0.14, 0, step * 0.28, 1024);
    }
  }

  // Horizontal precision calibration lines so spherical magnification warps both axes
  ctx.fillStyle = 'rgba(20, 22, 28, 0.26)';
  for (let y = 0; y < 1024; y += 128) {
    ctx.fillRect(0, y, 1024, 5);
  }
  ctx.fillStyle = '#d93f1e';
  ctx.fillRect(0, 510, 1024, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 1.35);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const stripeWall = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 14),
  new THREE.MeshBasicMaterial({ map: buildStripeTexture() })
);
stripeWall.position.set(0, 0, -3.4);
scene.add(stripeWall);

// Refractive crown glass materials (clear hero + subtle gallery tints on a few satellites)
const makeGlassMaterial = (attenuationHex = 0xffffff, thicknessScale = 1.0) =>
  new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.0,
    roughness: GLASS_ROUGHNESS,
    transmission: 1.0,
    ior: GLASS_IOR,
    thickness: GLASS_THICKNESS * thicknessScale,
    dispersion: GLASS_DISPERSION,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    attenuationColor: new THREE.Color(attenuationHex),
    attenuationDistance: 4.8,
    envMapIntensity: 1.25,
  });

const clearGlass = makeGlassMaterial(0xffffff, 1.0);
const iceGlass = makeGlassMaterial(0xdbeeff, 0.85);
const warmGlass = makeGlassMaterial(0xfff0dd, 0.85);

// Asymmetric floating cluster of 9 glass spheres framing center-right
const cluster = new THREE.Group();
cluster.position.set(0.95, 0.05, 0);
scene.add(cluster);

const sphereSpecs = [
  { r: 1.32, base: [0.0, 0.05, 0.35], amp: [0.36, 0.22, 0.18], freq: 1.0, phase: 0.0, mat: clearGlass },
  { r: 0.84, base: [1.78, 0.72, -0.35], amp: [0.32, 0.34, 0.22], freq: 1.15, phase: 1.2, mat: clearGlass },
  { r: 0.76, base: [-1.52, 0.88, -0.15], amp: [0.28, 0.3, 0.24], freq: 0.92, phase: 2.4, mat: iceGlass },
  { r: 0.68, base: [1.48, -1.08, 0.45], amp: [0.34, 0.26, 0.22], freq: 1.08, phase: 3.6, mat: warmGlass },
  { r: 0.58, base: [-1.18, -1.16, 0.55], amp: [0.28, 0.24, 0.2], freq: 1.25, phase: 4.5, mat: clearGlass },
  { r: 0.48, base: [2.56, -0.18, 0.1], amp: [0.25, 0.35, 0.18], freq: 1.35, phase: 0.8, mat: iceGlass },
  { r: 0.44, base: [-0.25, 1.56, -0.45], amp: [0.38, 0.2, 0.22], freq: 1.18, phase: 2.9, mat: warmGlass },
  { r: 0.38, base: [0.46, -1.55, -0.32], amp: [0.3, 0.22, 0.2], freq: 1.42, phase: 5.1, mat: clearGlass },
  { r: 0.34, base: [-2.12, -0.12, 0.25], amp: [0.22, 0.32, 0.2], freq: 1.28, phase: 1.9, mat: clearGlass },
];

const unitSphereGeo = new THREE.SphereGeometry(1, 44, 32);
const spheres = sphereSpecs.map((spec) => {
  const mesh = new THREE.Mesh(unitSphereGeo, spec.mat);
  mesh.scale.setScalar(spec.r);
  cluster.add(mesh);
  return { mesh, spec };
});

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();

function renderAt(elapsed) {
  const t = elapsed + WARMUP_TIME;
  pointer.x += (pointer.tx - pointer.x) * 0.08;
  pointer.y += (pointer.ty - pointer.y) * 0.08;

  // Glide cluster across the architectural stripes so every orb bends new stripes each frame
  const orbit = t * CLUSTER_SPEED;
  cluster.position.x = 0.88 + Math.sin(orbit * 0.85) * 0.62;
  cluster.position.y = 0.04 + Math.cos(orbit * 0.65) * 0.26;
  cluster.rotation.y = Math.sin(orbit * 0.55) * 0.28 + pointer.x * 0.22;
  cluster.rotation.x = Math.cos(orbit * 0.45) * 0.14 + pointer.y * 0.14;

  for (let i = 0; i < spheres.length; i++) {
    const { mesh, spec } = spheres[i];
    const p = orbit * spec.freq + spec.phase;
    mesh.position.set(
      spec.base[0] + Math.cos(p) * spec.amp[0],
      spec.base[1] + Math.sin(p * 1.15) * spec.amp[1],
      spec.base[2] + Math.sin(p * 0.85) * spec.amp[2]
    );
  }

  // Subtle wall slide amplifies optical lensing motion across frames
  stripeWall.material.map.offset.x = (t * 0.065) % 1;

  camera.position.x = pointer.x * 0.55;
  camera.position.y = -pointer.y * 0.35;
  camera.lookAt(0, 0, 0);

  const deg = ((Math.round((orbit * 180) / Math.PI) % 360) + 360) % 360;
  driftEl.textContent = `${String(deg).padStart(3, '0')}\u00b0`;

  renderer.render(scene, camera);
}

function resize() {
  const w = Math.max(1, stage.clientWidth || window.innerWidth);
  const h = Math.max(1, stage.clientHeight || window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);

// Synchronous first render
renderAt(0);

function frame(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
