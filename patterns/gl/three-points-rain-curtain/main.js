/**
 * Slanted rain through volumetric streetlight cones. 2,600 CPU-simulated streaks fall with
 * a wind slant inside a wrapping volume and render as additive line segments sharing one
 * geometry with a mirrored, depth-test-free twin that reads as their reflection on the wet
 * asphalt. The streetlights are point lights with additive, view-faded cone shells, light
 * pools under each head, and a warm fog that swallows a row of dark tenements behind.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_COUNT = 2600; // rain streaks
const WIND_X = 2.6; // horizontal slant, units per second
const FALL_SPEED = 15; // vertical fall, units per second
const STREAK_LEN = 0.05; // seconds of velocity drawn per streak tail
const BOX = { minX: -13, maxX: 13, minY: 0.05, maxY: 11, minZ: -26, maxZ: 4 }; // rain volume
const LAMP_POSITIONS = [
  [-2.8, -1.5, 1],
  [2.8, -8.5, -1],
  [-2.8, -15.5, 1],
]; // x, z, arm direction sign
const LAMP_INTENSITY = 46; // candela-ish point light intensity
const FLICKER_JITTER = 0.22; // depth of the middle lamp's flicker
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dropsReadout = document.querySelector('[data-drops]');

let seed = 911401;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => {
  const u = Math.max(random(), 1e-6);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04070a');
scene.fog = new THREE.FogExp2(0x04070a, 0.05);
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.4, 8.8);

scene.add(new THREE.AmbientLight(0x1c2c3a, 0.5));

// Soft radial glow texture shared by lamp halos and ground pools.
function makeGlowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.5)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
const glowTexture = makeGlowTexture();

// --- Wet asphalt ------------------------------------------------------------------------------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 70),
  new THREE.MeshStandardMaterial({ color: 0x0b1014, roughness: 0.38, metalness: 0.55 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// --- Streetlights: pole, arm, head, point light, halo, cone shell, ground pool ------------------
const coneVertex = `
  uniform float uHalfH;
  varying float vH;
  varying vec3 vNorm;
  varying vec3 vView;
  void main() {
    vH = (position.y + uHalfH) / (2.0 * uHalfH);
    vNorm = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;
const coneFragment = `
  uniform vec3 uColor;
  uniform float uFlicker;
  varying float vH;
  varying vec3 vNorm;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNorm);
    vec3 v = normalize(vView);
    float core = pow(abs(dot(n, v)), 1.4);
    float grad = mix(0.15, 1.0, vH);
    float a = core * grad * 0.3 * uFlicker;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const lampHeads = [];
for (const [lx, lz, dir] of LAMP_POSITIONS) {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 8), new THREE.MeshStandardMaterial({ color: 0x11161b, roughness: 0.7, metalness: 0.4 }));
  pole.position.set(lx, 2.6, lz);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.09), pole.material);
  arm.position.set(lx + dir * 0.65, 5.05, lz);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.26), new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.5, metalness: 0.5 }));
  head.position.set(lx + dir * 1.3, 5.0, lz);
  group.add(pole, arm, head);

  const light = new THREE.PointLight(0xffb45e, LAMP_INTENSITY, 28, 2);
  light.position.set(lx + dir * 1.3, 4.85, lz);
  group.add(light);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0xffc674, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
  halo.scale.setScalar(1.5);
  halo.position.copy(light.position);
  group.add(halo);

  const coneMaterial = new THREE.ShaderMaterial({
    vertexShader: coneVertex,
    fragmentShader: coneFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uHalfH: { value: 2.45 },
      uColor: { value: new THREE.Color(0xffb060) },
      uFlicker: { value: 1 },
    },
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.9, 24, 1, true), coneMaterial);
  cone.position.set(lx + dir * 1.3, 2.45, lz);
  group.add(cone);

  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 5.4),
    new THREE.MeshBasicMaterial({ map: glowTexture, color: 0xffa04a, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(lx + dir * 1.3, 0.02, lz);
  group.add(pool);

  lampHeads.push({ light, coneMaterial, dir });
  scene.add(group);
}

// --- Tenements behind, swallowed by fog ---------------------------------------------------------
const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0x070b0f, roughness: 0.9, metalness: 0.1 });
for (let i = 0; i < 7; i++) {
  const w = 4 + random() * 4;
  const h = 7 + random() * 9;
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 5), buildingMaterial);
  box.position.set(-21 + i * 7 + gauss() * 1.5, h / 2, -34 - random() * 6);
  scene.add(box);
}

// --- The rain: one geometry of streak segments, plus a mirrored reflection twin -----------------
const drops = new Float32Array(DROP_COUNT * 3);
const velJitter = new Float32Array(DROP_COUNT * 2); // vx, vy multipliers per drop
const linePositions = new Float32Array(DROP_COUNT * 2 * 3);
for (let i = 0; i < DROP_COUNT; i++) {
  drops[i * 3] = BOX.minX + random() * (BOX.maxX - BOX.minX);
  drops[i * 3 + 1] = BOX.minY + random() * (BOX.maxY - BOX.minY);
  drops[i * 3 + 2] = BOX.minZ + random() * (BOX.maxZ - BOX.minZ);
  velJitter[i * 2] = 0.85 + random() * 0.35;
  velJitter[i * 2 + 1] = 0.85 + random() * 0.3;
}
const rainGeometry = new THREE.BufferGeometry();
rainGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));

const rainMaterial = new THREE.LineBasicMaterial({
  color: 0x9fc0d2,
  transparent: true,
  opacity: 0.38,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
rain.frustumCulled = false;
scene.add(rain);

const mirrorMaterial = rainMaterial.clone();
mirrorMaterial.opacity = 0.1;
mirrorMaterial.depthTest = false;
const mirror = new THREE.LineSegments(rainGeometry, mirrorMaterial);
mirror.frustumCulled = false;
mirror.scale.y = -1;
mirror.renderOrder = 2;
scene.add(mirror);

dropsReadout.textContent = DROP_COUNT.toLocaleString('en-US');

function updateRain(dt) {
  const vx = WIND_X;
  const vy = -FALL_SPEED;
  const tailX = vx * STREAK_LEN;
  const tailY = vy * STREAK_LEN;
  for (let i = 0; i < DROP_COUNT; i++) {
    const ix = i * 3;
    let x = drops[ix] + vx * velJitter[i * 2] * dt;
    let y = drops[ix + 1] + vy * velJitter[i * 2 + 1] * dt;
    let z = drops[ix + 2] + 0.4 * dt;
    if (y < BOX.minY) y += BOX.maxY - BOX.minY;
    if (x > BOX.maxX) x += BOX.minX - BOX.maxX;
    if (x < BOX.minX) x += BOX.maxX - BOX.minX;
    if (z > BOX.maxZ) z += BOX.minZ - BOX.maxZ;
    drops[ix] = x;
    drops[ix + 1] = y;
    drops[ix + 2] = z;
    const o = i * 6;
    linePositions[o] = x;
    linePositions[o + 1] = y;
    linePositions[o + 2] = z;
    linePositions[o + 3] = x - tailX * velJitter[i * 2];
    linePositions[o + 4] = y - tailY * velJitter[i * 2 + 1];
    linePositions[o + 5] = z;
  }
  rainGeometry.getAttribute('position').needsUpdate = true;
}

function layout() {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', layout);
layout();

let lastMs = performance.now();
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (ms - lastMs) / 1000));
  lastMs = ms;
  updateRain(dt);
  // the middle lamp flickers; keep its light and cone in step
  const flicker = 1 - FLICKER_JITTER * (0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 7.3));
  lampHeads[1].light.intensity = LAMP_INTENSITY * flicker;
  lampHeads[1].coneMaterial.uniforms.uFlicker.value = flicker;
  camera.position.set(Math.sin(t * 0.06) * 0.8, 2.35 + Math.sin(t * 0.05) * 0.15, 8.8);
  camera.lookAt(0, 2.1, -8);
  renderer.render(scene, camera);
});

renderer.render(scene, camera);
