/**
 * Orbital ring astrolabe: concentric machined brass and titanium 3D gimbal rings rotating
 * on independent nested axes around a glowing incandescent solar core sphere.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const RING_SPEEDS = [0.68, -0.96, 1.32, -1.72]; // independent angular speeds (rad/s) outer to inner
const CORE_RADIUS = 0.58; // radius of the glowing central sphere
const RING_RADII = [2.35, 1.92, 1.50, 1.12]; // radii of the four concentric gimbal rings
const ASTROLABE_OFFSET_X = 1.12; // horizontal offset balancing left editorial column
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const alphaEl = document.querySelector('[data-alpha]');
const betaEl = document.querySelector('[data-beta]');
const gammaEl = document.querySelector('[data-gamma]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.55, 8.2);
camera.lookAt(0, 0, 0);

// Metallic materials for concentric gimbal rings
const brassMat = new THREE.MeshStandardMaterial({
  color: 0xd9b06c,
  metalness: 0.94,
  roughness: 0.22,
});
const bronzeMat = new THREE.MeshStandardMaterial({
  color: 0x9b7242,
  metalness: 0.9,
  roughness: 0.28,
});
const titaniumMat = new THREE.MeshStandardMaterial({
  color: 0xb7c2d4,
  metalness: 0.96,
  roughness: 0.18,
});
const darkSteelMat = new THREE.MeshStandardMaterial({
  color: 0x3b4252,
  metalness: 0.88,
  roughness: 0.32,
});

// Build a machined gimbal ring with engraved degree studs and connecting pivot pins
function createGimbalRing(radius, tube, material, tickCount, pinAxis) {
  const group = new THREE.Group();

  // Primary structural ring
  const mainTorus = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 20, 96), material);
  group.add(mainTorus);

  // Inner chamfered accent lip
  const innerLip = new THREE.Mesh(
    new THREE.TorusGeometry(radius - tube * 1.15, tube * 0.34, 12, 84),
    darkSteelMat
  );
  group.add(innerLip);

  // Degree tick marks around the perimeter using InstancedMesh
  const tickGeo = new THREE.BoxGeometry(tube * 0.45, tube * 1.45, tube * 0.45);
  const ticks = new THREE.InstancedMesh(tickGeo, material, tickCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const major = i % 6 === 0;
    const rTick = radius + tube * (major ? 1.15 : 0.85);
    dummy.position.set(Math.cos(angle) * rTick, Math.sin(angle) * rTick, 0);
    dummy.rotation.set(0, 0, angle - Math.PI / 2);
    dummy.scale.set(major ? 1.25 : 0.75, major ? 1.6 : 0.85, major ? 1.3 : 0.8);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
  }
  ticks.instanceMatrix.needsUpdate = true;
  group.add(ticks);

  // Opposing cylindrical gimbal axle pins
  const pinGeo = new THREE.CylinderGeometry(tube * 0.48, tube * 0.48, tube * 4.4, 12);
  const pinA = new THREE.Mesh(pinGeo, titaniumMat);
  const pinB = new THREE.Mesh(pinGeo, titaniumMat);
  if (pinAxis === 'x') {
    pinA.rotation.z = Math.PI / 2;
    pinB.rotation.z = Math.PI / 2;
    pinA.position.set(radius, 0, 0);
    pinB.position.set(-radius, 0, 0);
  } else {
    pinA.position.set(0, radius, 0);
    pinB.position.set(0, -radius, 0);
  }
  group.add(pinA, pinB);

  return group;
}

const astrolabe = new THREE.Group();
scene.add(astrolabe);

// Build nested gimbal hierarchy so inner rings inherit outer tilts while spinning independently
const ringConfigs = [
  { r: RING_RADII[0], tube: 0.064, mat: brassMat, ticks: 72, pin: 'y' },
  { r: RING_RADII[1], tube: 0.056, mat: titaniumMat, ticks: 60, pin: 'x' },
  { r: RING_RADII[2], tube: 0.048, mat: bronzeMat, ticks: 48, pin: 'y' },
  { r: RING_RADII[3], tube: 0.040, mat: brassMat, ticks: 36, pin: 'x' },
];

const ringGroups = [];
let parentNode = astrolabe;
for (let i = 0; i < ringConfigs.length; i++) {
  const cfg = ringConfigs[i];
  const pivot = new THREE.Group();
  const ring = createGimbalRing(cfg.r, cfg.tube, cfg.mat, cfg.ticks, cfg.pin);
  pivot.add(ring);
  parentNode.add(pivot);
  ringGroups.push(pivot);
  parentNode = pivot;
}

// Glowing central solar core sphere with animated incandescent shader
const coreMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocal;
    void main() {
      vLocal = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocal;

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 2.2);

      // Animated cellular solar plasma texture on the core surface
      float p = sin(vLocal.x * 7.0 + uTime * 1.8) * cos(vLocal.y * 7.0 - uTime * 1.4)
              + sin(vLocal.z * 9.0 + uTime * 2.2) * 0.5;
      float plasma = p * 0.35 + 0.65;

      vec3 hotWhite = vec3(1.45, 1.28, 0.96);
      vec3 solarGold = vec3(1.18, 0.68, 0.22);
      vec3 deepAmber = vec3(0.72, 0.24, 0.06);

      vec3 col = mix(deepAmber, solarGold, clamp(plasma, 0.0, 1.0));
      col = mix(col, hotWhite, pow(ndotv, 1.6) * 0.85);
      col += vec3(1.25, 0.82, 0.35) * fresnel * 0.7;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(CORE_RADIUS, 40, 40), coreMat);
astrolabe.add(coreMesh);

// Additive radial corona halo behind the glowing core
const haloMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float pulse = 0.92 + 0.08 * sin(uTime * 2.6);
      float glow = exp(-d * 3.1) * 0.95 + exp(-d * 7.5) * 0.55;
      vec3 col = mix(vec3(1.0, 0.48, 0.14), vec3(1.0, 0.9, 0.65), exp(-d * 4.5));
      gl_FragColor = vec4(col * glow * pulse, clamp(glow, 0.0, 1.0));
    }
  `,
});
const haloPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), haloMat);
astrolabe.add(haloPlane);

// Internal core warm point light + crisp architectural rim directional lights
const coreLight = new THREE.PointLight(0xffa64d, 38, 16, 1.6);
astrolabe.add(coreLight);

const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.8);
keyLight.position.set(6, 8, 9);
scene.add(keyLight);

const coolRim = new THREE.DirectionalLight(0x7ca2ff, 1.15);
coolRim.position.set(-8, -4, 4);
scene.add(coolRim);

function updateLayout() {
  const wide = window.innerWidth >= 860;
  astrolabe.position.set(wide ? ASTROLABE_OFFSET_X : 0, wide ? 0.02 : -0.35, 0);
  astrolabe.scale.setScalar(wide ? 1.0 : 0.78);
}
updateLayout();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateLayout();
});

const startMs = performance.now();
const formatDeg = (rad) => `${((((rad * 180) / Math.PI) % 360 + 360) % 360).toFixed(1).padStart(5, '0')}°`;

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 + 1.3;

  // Independent nested gimbal rotations across all four rings
  const a0 = t * RING_SPEEDS[0] + 0.45;
  const a1 = t * RING_SPEEDS[1] + 0.92;
  const a2 = t * RING_SPEEDS[2] + 0.35;
  const a3 = t * RING_SPEEDS[3] + 1.15;

  ringGroups[0].rotation.set(0.32, a0, 0.14);
  ringGroups[1].rotation.set(a1, 0, 0);
  ringGroups[2].rotation.set(0, a2, 0);
  ringGroups[3].rotation.set(a3, 0, Math.PI * 0.25);

  coreMat.uniforms.uTime.value = t;
  haloMat.uniforms.uTime.value = t;
  haloPlane.lookAt(camera.position);
  coreMesh.rotation.y = t * 0.55;

  alphaEl.textContent = formatDeg(a0);
  betaEl.textContent = formatDeg(a1);
  gammaEl.textContent = formatDeg(a2);

  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
