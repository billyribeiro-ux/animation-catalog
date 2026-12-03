/**
 * GPGPU Flock Curl Boids.
 *
 * Simulates 20,736 (144x144) boids in ping-pong floating-point textures via
 * GPUComputationRenderer. A divergence-free 3D curl-noise field steers the flock alongside
 * soft orbital cohesion toward a drifting lead target. Each boid renders as an oriented
 * 2-triangle folded dart aligned to its velocity vector in the vertex shader.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const TEX_SIZE = 144; // 144 x 144 = 20,736 boids
const CURL_FREQ = 0.24; // spatial frequency of the 3D curl-noise field
const CURL_STRENGTH = 7.5; // steering acceleration from curl turbulence
const COHESION_PULL = 1.65; // pull toward the drifting flock center
const SPEED_MIN = 3.2; // minimum cruising speed
const SPEED_MAX = 7.4; // maximum burst speed
const BOID_SCALE = 0.16; // physical size of each oriented triangle dart
// ---------------------------------------------------------------------------------------------

const COUNT = TEX_SIZE * TEX_SIZE;
const stage = document.querySelector('.stage');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070914');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 1.6, 22);
camera.lookAt(0, 0, 0);

// GPGPU setup
const gpuCompute = new GPUComputationRenderer(TEX_SIZE, TEX_SIZE, renderer);
if (!renderer.extensions.has('EXT_color_buffer_float')) {
  gpuCompute.setDataType(THREE.HalfFloatType);
}

const pos0 = gpuCompute.createTexture();
const vel0 = gpuCompute.createTexture();

let seed = 42;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const posArr = pos0.image.data;
const velArr = vel0.image.data;
for (let i = 0; i < COUNT; i++) {
  const i4 = i * 4;
  // Seed boids in braided toroidal ribbons so the flock reads immediately
  const theta = nextRand() * Math.PI * 2;
  const phi = nextRand() * Math.PI * 2;
  const major = 6.2 + (nextRand() - 0.5) * 3.4;
  const minor = 1.4 + nextRand() * 2.2;
  const x = (major + minor * Math.cos(phi)) * Math.cos(theta);
  const y = minor * Math.sin(phi) * 0.85;
  const z = (major + minor * Math.cos(phi)) * Math.sin(theta);

  posArr[i4] = x;
  posArr[i4 + 1] = y;
  posArr[i4 + 2] = z;
  posArr[i4 + 3] = nextRand() * 6.28318; // wing-beat phase

  // Initial tangential velocity around the torus
  velArr[i4] = -Math.sin(theta) * 4.8 + (nextRand() - 0.5) * 1.2;
  velArr[i4 + 1] = (nextRand() - 0.5) * 1.4;
  velArr[i4 + 2] = Math.cos(theta) * 4.8 + (nextRand() - 0.5) * 1.2;
  velArr[i4 + 3] = nextRand(); // color accent seed
}

const velocityShader = /* glsl */ `
  uniform float uTime;
  uniform float uDelta;
  uniform vec3 uTarget;
  uniform float uCurlFreq;
  uniform float uCurlStrength;
  uniform float uCohesion;
  uniform float uSpeedMin;
  uniform float uSpeedMax;

  // Compact 3D trigonometric pseudo-potential whose analytical curl is divergence-free
  // and very fast to evaluate in software WebGL.
  vec3 fieldPotential(vec3 p, float t) {
    vec3 q = p * uCurlFreq;
    float s1 = sin(q.y + t * 0.65) + cos(q.z * 1.3 - t * 0.48);
    float s2 = sin(q.z * 1.15 - t * 0.52) + cos(q.x * 1.25 + t * 0.61);
    float s3 = sin(q.x * 1.1 + t * 0.44) + cos(q.y * 1.35 - t * 0.57);
    vec3 q2 = q * 2.15 + vec3(1.7, -2.3, 0.9);
    float h1 = 0.45 * (sin(q2.y - t * 0.9) + cos(q2.z + t * 0.8));
    float h2 = 0.45 * (sin(q2.z + t * 0.85) + cos(q2.x - t * 0.75));
    float h3 = 0.45 * (sin(q2.x - t * 0.78) + cos(q2.y + t * 0.92));
    return vec3(s1 + h1, s2 + h2, s3 + h3);
  }

  vec3 computeCurl(vec3 p, float t) {
    float e = 0.12;
    vec3 dx = vec3(e, 0.0, 0.0);
    vec3 dy = vec3(0.0, e, 0.0);
    vec3 dz = vec3(0.0, 0.0, e);

    vec3 pX1 = fieldPotential(p + dx, t);
    vec3 pX0 = fieldPotential(p - dx, t);
    vec3 pY1 = fieldPotential(p + dy, t);
    vec3 pY0 = fieldPotential(p - dy, t);
    vec3 pZ1 = fieldPotential(p + dz, t);
    vec3 pZ0 = fieldPotential(p - dz, t);

    float cx = (pY1.z - pY0.z) - (pZ1.y - pZ0.y);
    float cy = (pZ1.x - pZ0.x) - (pX1.z - pX0.z);
    float cz = (pX1.y - pX0.y) - (pY1.x - pY0.x);
    return vec3(cx, cy, cz) / (2.0 * e);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 posData = texture2D(texturePosition, uv);
    vec4 velData = texture2D(textureVelocity, uv);
    vec3 pos = posData.xyz;
    vec3 vel = velData.xyz;

    vec3 curl = computeCurl(pos, uTime);
    vec3 toCenter = uTarget - pos;
    float dist = length(toCenter);

    // Gentle swirl around Y + radial containment so the flock wheels in lush 3D ribbons
    vec3 swirl = normalize(vec3(-pos.z, 0.25 * sin(uTime + pos.x * 0.2), pos.x) + vec3(0.001));
    vec3 accel = curl * uCurlStrength + toCenter * (uCohesion * 0.18 + smoothstep(8.0, 15.0, dist) * 1.4) + swirl * 2.2;

    vel += accel * uDelta;
    float spd = length(vel);
    float clampedSpd = clamp(spd, uSpeedMin, uSpeedMax);
    vel = (vel / max(spd, 0.0001)) * clampedSpd;

    gl_FragColor = vec4(vel, velData.w);
  }
`;

const positionShader = /* glsl */ `
  uniform float uDelta;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 posData = texture2D(texturePosition, uv);
    vec4 velData = texture2D(textureVelocity, uv);

    vec3 pos = posData.xyz + velData.xyz * uDelta;
    float phase = mod(posData.w + uDelta * (7.5 + length(velData.xyz) * 0.8), 6.2831853);
    gl_FragColor = vec4(pos, phase);
  }
`;

const velVar = gpuCompute.addVariable('textureVelocity', velocityShader, vel0);
const posVar = gpuCompute.addVariable('texturePosition', positionShader, pos0);
gpuCompute.setVariableDependencies(velVar, [velVar, posVar]);
gpuCompute.setVariableDependencies(posVar, [velVar, posVar]);

velVar.material.uniforms.uTime = { value: 0 };
velVar.material.uniforms.uDelta = { value: 0.016 };
velVar.material.uniforms.uTarget = { value: new THREE.Vector3() };
velVar.material.uniforms.uCurlFreq = { value: CURL_FREQ };
velVar.material.uniforms.uCurlStrength = { value: CURL_STRENGTH };
velVar.material.uniforms.uCohesion = { value: COHESION_PULL };
velVar.material.uniforms.uSpeedMin = { value: SPEED_MIN };
velVar.material.uniforms.uSpeedMax = { value: SPEED_MAX };
posVar.material.uniforms.uDelta = { value: 0.016 };

const gpuErr = gpuCompute.init();
if (gpuErr !== null) {
  throw new Error(gpuErr);
}

// Build instanced folded-wing dart geometry (2 triangles per boid = 41,472 triangles total)
const instGeo = new THREE.InstancedBufferGeometry();
const baseVerts = new Float32Array([
  // Left wing triangle (nose, tail-spine, left-tip)
  0.0, 0.0, 1.35,
  0.0, 0.08, -0.7,
  -0.95, 0.0, -0.95,
  // Right wing triangle (nose, right-tip, tail-spine)
  0.0, 0.0, 1.35,
  0.95, 0.0, -0.95,
  0.0, 0.08, -0.7,
]);
const wingMask = new Float32Array([0.0, 0.0, 1.0, 0.0, 1.0, 0.0]);
const wingSide = new Float32Array([0.0, 0.0, -1.0, 0.0, 1.0, 0.0]);

instGeo.setAttribute('position', new THREE.BufferAttribute(baseVerts, 3));
instGeo.setAttribute('aWingMask', new THREE.BufferAttribute(wingMask, 1));
instGeo.setAttribute('aWingSide', new THREE.BufferAttribute(wingSide, 1));

const refs = new Float32Array(COUNT * 2);
for (let y = 0; y < TEX_SIZE; y++) {
  for (let x = 0; x < TEX_SIZE; x++) {
    const idx = (y * TEX_SIZE + x) * 2;
    refs[idx] = (x + 0.5) / TEX_SIZE;
    refs[idx + 1] = (y + 0.5) / TEX_SIZE;
  }
}
instGeo.setAttribute('aRef', new THREE.InstancedBufferAttribute(refs, 2));
instGeo.instanceCount = COUNT;

const boidMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    uPosTex: { value: null },
    uVelTex: { value: null },
    uScale: { value: BOID_SCALE },
  },
  vertexShader: /* glsl */ `
    attribute vec2 aRef;
    attribute float aWingMask;
    attribute float aWingSide;

    uniform sampler2D uPosTex;
    uniform sampler2D uVelTex;
    uniform float uScale;

    varying float vSpeedNorm;
    varying float vSeed;
    varying float vShade;
    varying float vDepth;

    void main() {
      vec4 posData = texture2D(uPosTex, aRef);
      vec4 velData = texture2D(uVelTex, aRef);

      vec3 worldPos = posData.xyz;
      float phase = posData.w;
      vec3 vel = velData.xyz;
      float spd = length(vel);
      vec3 fwd = vel / max(spd, 0.0001);

      // Construct stable orthonormal flight basis
      vec3 worldUp = abs(fwd.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
      vec3 right = normalize(cross(worldUp, fwd));
      vec3 up = cross(fwd, right);

      // Subtle wing flap on the outer wing tips
      vec3 local = position * uScale;
      local.y += sin(phase) * 0.42 * uScale * aWingMask;

      vec3 transformed = worldPos + right * local.x + up * local.y + fwd * local.z;
      vec4 mvPos = modelViewMatrix * vec4(transformed, 1.0);
      gl_Position = projectionMatrix * mvPos;

      vSpeedNorm = clamp((spd - 3.0) / 4.5, 0.0, 1.0);
      vSeed = velData.w;
      // Directional sheen from wing orientation relative to key light
      vec3 lightDir = normalize(vec3(0.5, 0.8, 0.4));
      vShade = 0.55 + 0.45 * abs(dot(up, lightDir)) + aWingSide * 0.1;
      vDepth = clamp((-mvPos.z - 8.0) / 32.0, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vSpeedNorm;
    varying float vSeed;
    varying float vShade;
    varying float vDepth;

    void main() {
      // Iridescent twilight murmuration palette: cyan -> coral -> luminous gold
      vec3 coolCol = vec3(0.24, 0.76, 0.92);
      vec3 warmCol = vec3(0.96, 0.38, 0.34);
      vec3 goldCol = vec3(1.0, 0.84, 0.44);

      vec3 base = mix(coolCol, warmCol, smoothstep(0.15, 0.85, vSeed));
      vec3 col = mix(base, goldCol, vSpeedNorm * 0.78);
      col *= vShade;

      // Atmospheric depth fade into midnight indigo background
      vec3 fogCol = vec3(0.027, 0.035, 0.078);
      col = mix(col, fogCol, vDepth * 0.55);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const flockMesh = new THREE.Mesh(instGeo, boidMat);
flockMesh.frustumCulled = false;
scene.add(flockMesh);

let simTime = 0;
function stepSimulation(dt) {
  simTime += dt;
  velVar.material.uniforms.uTime.value = simTime;
  velVar.material.uniforms.uDelta.value = dt;
  posVar.material.uniforms.uDelta.value = dt;
  velVar.material.uniforms.uTarget.value.set(
    Math.sin(simTime * 0.52) * 3.8,
    Math.cos(simTime * 0.41) * 1.9,
    Math.sin(simTime * 0.33) * 2.6,
  );
  gpuCompute.compute();
  boidMat.uniforms.uPosTex.value = gpuCompute.getCurrentRenderTarget(posVar).texture;
  boidMat.uniforms.uVelTex.value = gpuCompute.getCurrentRenderTarget(velVar).texture;
}

// Warm up 12 steps so boids stream in coherent curl ribbons on frame 0 without delaying load
for (let i = 0; i < 12; i++) {
  stepSimulation(0.036);
}

function renderScene() {
  const camAngle = simTime * 0.24;
  camera.position.set(Math.sin(camAngle) * 21.5, 2.2 + Math.sin(simTime * 0.35) * 1.4, Math.cos(camAngle) * 21.5);
  camera.lookAt(0, 0, 0);
  clockEl.textContent = `FLIGHT T +${simTime.toFixed(2).padStart(5, '0')}s`;
  renderer.render(scene, camera);
}

renderScene();

let prevNow = performance.now();
function frame(now) {
  const wallDt = Math.min(0.18, Math.max(0.008, (now - prevNow) / 1000));
  prevNow = now;
  // Cap sub-steps at 2 to keep software WebGL responsive while advancing on wall time
  const subSteps = wallDt > 0.06 ? 2 : 1;
  const dt = wallDt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    stepSimulation(dt);
  }
  renderScene();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
