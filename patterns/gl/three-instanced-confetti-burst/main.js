/**
 * Instanced fluttering paper confetti tumbling through a sunlit studio volume.
 *
 * A single subtly creased paper geometry is instanced 1,600 times in one draw call. Each
 * piece follows a deterministic burst-and-flutter trajectory parameterized by wall-clock
 * time so plumes erupt continuously without allocation inside the render loop.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CONFETTI_COUNT = 1600; // number of instanced paper strips
const CYCLE_SECONDS = 5.4; // seconds per burst-and-tumble lifecycle
const GRAVITY = 2.6; // downward acceleration in world units/s^2
const FLUTTER_FREQ = 5.2; // rocking and spinning speed in radians/s
const BURST_SPREAD = 4.6; // outward radial speed of each burst
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const piecesEl = document.querySelector('[data-pieces]');
const airborneEl = document.querySelector('[data-airborne]');
piecesEl.textContent = CONFETTI_COUNT.toLocaleString('en-US');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, stage.clientWidth / stage.clientHeight, 0.1, 100);
camera.position.set(0, 0.3, 12.2);

// Soft sunlit studio backdrop dome so the sunlit volume has warmth and depth without seams.
const backdrop = new THREE.Mesh(
  new THREE.SphereGeometry(55, 28, 18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        float y = clamp(vPos.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 low = vec3(0.91, 0.87, 0.80);
        vec3 high = vec3(0.97, 0.95, 0.91);
        vec3 col = mix(low, high, smoothstep(0.18, 0.85, y));
        vec3 sunDir = normalize(vec3(0.55, 0.62, -0.45));
        float glow = pow(max(dot(normalize(vPos), sunDir), 0.0), 4.0);
        col += vec3(0.11, 0.08, 0.03) * glow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(backdrop);

// Warm sunlit studio rig: key sunbeam from upper-right, soft sky fill, warm bounce.
scene.add(new THREE.HemisphereLight(0xfffaf0, 0xd8cbb8, 1.25));
const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
sunLight.position.set(8, 11, 7);
scene.add(sunLight);
const rimLight = new THREE.DirectionalLight(0xd9e8ff, 0.9);
rimLight.position.set(-9, 3, -6);
scene.add(rimLight);

// Slightly creased paper rectangle geometry (4 triangles per piece, DoubleSide).
const paperGeo = new THREE.PlaneGeometry(0.32, 0.17, 2, 1);
const posAttr = paperGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  posAttr.setZ(i, Math.abs(x) * 0.18 - 0.015);
}
paperGeo.computeVertexNormals();

const paperMat = new THREE.MeshStandardMaterial({
  roughness: 0.42,
  metalness: 0.08,
  side: THREE.DoubleSide,
});

const confetti = new THREE.InstancedMesh(paperGeo, paperMat, CONFETTI_COUNT);
confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(confetti);

// Editorial vibrant paper palette.
const palette = [
  new THREE.Color('#e34729'), // vermilion
  new THREE.Color('#f4b41a'), // marigold
  new THREE.Color('#2155cd'), // cobalt
  new THREE.Color('#198b62'), // emerald
  new THREE.Color('#ea738d'), // coral blush
  new THREE.Color('#ff7b3b'), // tangerine
  new THREE.Color('#5a3fc0'), // ultramarine violet
  new THREE.Color('#fbf7ee'), // crisp cream paper
];

let seed = 9187;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Precomputed per-instance burst and flutter attributes (flat TypedArrays, zero GC).
const phase = new Float32Array(CONFETTI_COUNT);
const originX = new Float32Array(CONFETTI_COUNT);
const originY = new Float32Array(CONFETTI_COUNT);
const originZ = new Float32Array(CONFETTI_COUNT);
const velX = new Float32Array(CONFETTI_COUNT);
const velY = new Float32Array(CONFETTI_COUNT);
const velZ = new Float32Array(CONFETTI_COUNT);
const spinX = new Float32Array(CONFETTI_COUNT);
const spinY = new Float32Array(CONFETTI_COUNT);
const spinZ = new Float32Array(CONFETTI_COUNT);
const driftPhase = new Float32Array(CONFETTI_COUNT);
const scaleX = new Float32Array(CONFETTI_COUNT);
const scaleY = new Float32Array(CONFETTI_COUNT);

for (let i = 0; i < CONFETTI_COUNT; i++) {
  // Cluster into three rhythmic burst waves plus a continuous ambient cascade.
  const wave = i % 3;
  phase[i] = (wave / 3) * CYCLE_SECONDS + random() * (CYCLE_SECONDS * 0.62);

  // Burst emitters favor center-right so the left typography reads cleanly.
  const emitterX = wave === 0 ? 1.8 : wave === 1 ? 3.2 : -0.4;
  originX[i] = emitterX + (random() - 0.5) * 1.1;
  originY[i] = -2.2 + random() * 0.9;
  originZ[i] = (random() - 0.5) * 2.2;

  const azimuth = random() * Math.PI * 2;
  const cone = 0.25 + Math.pow(random(), 0.7) * 0.95;
  const speed = BURST_SPREAD * (0.45 + random() * 0.95);
  velX[i] = Math.cos(azimuth) * cone * speed;
  velY[i] = (3.8 + random() * 5.2);
  velZ[i] = Math.sin(azimuth) * cone * speed * 0.75;

  spinX[i] = (random() - 0.5) * FLUTTER_FREQ * 2.2;
  spinY[i] = (random() - 0.5) * FLUTTER_FREQ * 1.9;
  spinZ[i] = (random() - 0.5) * FLUTTER_FREQ * 1.6;
  driftPhase[i] = random() * Math.PI * 2;

  const aspect = 0.65 + random() * 0.95;
  scaleX[i] = aspect;
  scaleY[i] = 0.6 + random() * 0.85;

  confetti.setColorAt(i, palette[Math.floor(random() * palette.length)]);
}
confetti.instanceColor.needsUpdate = true;

// Subtle sunlit dust motes suspended in the volume.
const dustCount = 140;
const dustPositions = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPositions[i * 3] = (random() - 0.5) * 16;
  dustPositions[i * 3 + 1] = (random() - 0.5) * 9;
  dustPositions[i * 3 + 2] = (random() - 0.5) * 8;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dustMat = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.09,
  transparent: true,
  opacity: 0.45,
});
const dust = new THREE.Points(dustGeo, dustMat);
scene.add(dust);

const dummy = new THREE.Object3D();
const startMs = performance.now();

function renderFrame(elapsed) {
  const t = elapsed + 2.1; // warm-start mid-burst
  let airborne = 0;

  for (let i = 0; i < CONFETTI_COUNT; i++) {
    const age = (t + phase[i]) % CYCLE_SECONDS;
    const life = age / CYCLE_SECONDS;

    // Air drag exponentially slows the initial burst impulse into a gentle buoyant flutter.
    const dragTime = (1 - Math.exp(-age * 1.15)) / 1.15;
    const flutterSway = Math.sin(age * 3.1 + driftPhase[i]) * (0.35 + life * 0.65);
    const flutterDepth = Math.cos(age * 2.5 + driftPhase[i] * 1.3) * (0.28 + life * 0.5);

    const x = originX[i] + velX[i] * dragTime + flutterSway;
    const y = originY[i] + velY[i] * dragTime - 0.5 * GRAVITY * age * Math.min(age, 2.6) * 0.72;
    const z = originZ[i] + velZ[i] * dragTime + flutterDepth;

    // Pop in rapidly at burst start and gently scale out before recycling.
    const enter = Math.min(1, life * 16);
    const exit = Math.min(1, (1 - life) * 6.5);
    const s = enter * exit;
    if (s > 0.15) airborne++;

    dummy.position.set(x, y, z);
    dummy.rotation.set(
      age * spinX[i] + Math.sin(age * FLUTTER_FREQ + driftPhase[i]) * 0.65,
      age * spinY[i] + Math.cos(age * (FLUTTER_FREQ * 0.7) + driftPhase[i]) * 0.5,
      age * spinZ[i]
    );
    dummy.scale.set(scaleX[i] * s, scaleY[i] * s, s);
    dummy.updateMatrix();
    confetti.setMatrixAt(i, dummy.matrix);
  }
  confetti.instanceMatrix.needsUpdate = true;

  dust.rotation.y = t * 0.04;
  camera.position.x = Math.sin(t * 0.32) * 0.85;
  camera.position.y = 0.25 + Math.cos(t * 0.25) * 0.35;
  camera.lookAt(1.3, 0.35, 0);

  airborneEl.textContent = `${Math.round((airborne / CONFETTI_COUNT) * 100)}%`;
  renderer.render(scene, camera);
}

renderFrame(0);
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) / 1000);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
