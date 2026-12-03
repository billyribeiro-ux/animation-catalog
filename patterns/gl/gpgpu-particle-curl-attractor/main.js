/**
 * GPGPU Particle Curl Attractor.
 *
 * 16,384 (128x128) GPU-simulated particles drift through 3D curl noise toward a pulsing,
 * gently orbiting attractor point. Particles heat from deep violet to incandescent amber-white
 * as they spiral toward the core and respawn on an outer shell once absorbed.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const TEX_SIZE = 128; // 128 x 128 = 16,384 particles
const CURL_FREQ = 0.38; // spatial frequency of the curl turbulence
const CURL_FORCE = 5.4; // turbulent ribbon acceleration
const ATTRACT_BASE = 9.2; // baseline inward pull toward the pulsing attractor
const PULSE_RATE = 1.9; // radians per second of the attractor pulse cycle
const POINT_SIZE = 74.0; // perspective-attenuated particle sprite size
const RESPAWN_RADIUS = 7.6; // outer shell radius where absorbed particles re-enter
// ---------------------------------------------------------------------------------------------

const COUNT = TEX_SIZE * TEX_SIZE;
const stage = document.querySelector('.stage');
const pulseEl = document.querySelector('[data-pulse]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050409');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.1, 16.5);
camera.lookAt(0, 0, 0);

const gpuCompute = new GPUComputationRenderer(TEX_SIZE, TEX_SIZE, renderer);
if (!renderer.extensions.has('EXT_color_buffer_float')) {
  gpuCompute.setDataType(THREE.HalfFloatType);
}

const pos0 = gpuCompute.createTexture();
const vel0 = gpuCompute.createTexture();

let seed = 109;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const pData = pos0.image.data;
const vData = vel0.image.data;
for (let i = 0; i < COUNT; i++) {
  const i4 = i * 4;
  const u = nextRand() * Math.PI * 2;
  const v = Math.acos(2 * nextRand() - 1);
  const r = 2.0 + Math.pow(nextRand(), 0.7) * (RESPAWN_RADIUS - 1.6);
  pData[i4] = r * Math.sin(v) * Math.cos(u);
  pData[i4 + 1] = r * Math.cos(v) * 0.78;
  pData[i4 + 2] = r * Math.sin(v) * Math.sin(u);
  pData[i4 + 3] = nextRand(); // life in [0, 1]

  vData[i4] = (nextRand() - 0.5) * 1.5;
  vData[i4 + 1] = (nextRand() - 0.5) * 1.5;
  vData[i4 + 2] = (nextRand() - 0.5) * 1.5;
  vData[i4 + 3] = nextRand(); // respawn seed
}

const velShader = /* glsl */ `
  uniform float uTime;
  uniform float uDelta;
  uniform vec3 uAttractor;
  uniform float uPulse;
  uniform float uCurlFreq;
  uniform float uCurlForce;
  uniform float uAttractBase;

  vec3 pot(vec3 p, float t) {
    vec3 q = p * uCurlFreq;
    float a = sin(q.y * 1.2 + t * 0.7) + cos(q.z * 1.3 - t * 0.6);
    float b = sin(q.z * 1.15 - t * 0.65) + cos(q.x * 1.25 + t * 0.55);
    float c = sin(q.x * 1.3 + t * 0.5) + cos(q.y * 1.1 - t * 0.75);
    vec3 q2 = q * 2.1 + vec3(2.4, -1.3, 0.8);
    a += 0.42 * (sin(q2.y - t * 1.1) + cos(q2.z + t * 0.9));
    b += 0.42 * (sin(q2.z + t * 0.95) + cos(q2.x - t * 0.85));
    c += 0.42 * (sin(q2.x - t * 0.9) + cos(q2.y + t * 1.05));
    return vec3(a, b, c);
  }

  vec3 curlField(vec3 p, float t) {
    float e = 0.1;
    vec3 dx = vec3(e, 0.0, 0.0);
    vec3 dy = vec3(0.0, e, 0.0);
    vec3 dz = vec3(0.0, 0.0, e);
    vec3 pX1 = pot(p + dx, t); vec3 pX0 = pot(p - dx, t);
    vec3 pY1 = pot(p + dy, t); vec3 pY0 = pot(p - dy, t);
    vec3 pZ1 = pot(p + dz, t); vec3 pZ0 = pot(p - dz, t);
    return vec3(
      (pY1.z - pY0.z) - (pZ1.y - pZ0.y),
      (pZ1.x - pZ0.x) - (pX1.z - pX0.z),
      (pX1.y - pX0.y) - (pY1.x - pY0.x)
    ) / (2.0 * e);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 posData = texture2D(texturePosition, uv);
    vec4 velData = texture2D(textureVelocity, uv);
    vec3 pos = posData.xyz;
    vec3 vel = velData.xyz;

    vec3 toWell = uAttractor - pos;
    float dist = length(toWell);
    vec3 dir = toWell / max(dist, 0.001);

    // Pulsing radial attraction + tangential vortex swirl + curl turbulence
    float pull = (uAttractBase * uPulse) / (0.65 + dist * 0.32);
    vec3 tangent = normalize(cross(dir, vec3(0.18, 0.96, 0.22)) + vec3(0.001));
    vec3 curl = curlField(pos, uTime);

    vec3 accel = dir * pull + tangent * (2.6 + 1.8 * uPulse) + curl * uCurlForce;
    vel = vel * exp(-1.15 * uDelta) + accel * uDelta;

    float spd = length(vel);
    if (spd > 9.5) vel = (vel / spd) * 9.5;

    // Reset velocity gently if particle just respawned near outer shell
    if (posData.w > 0.98) {
      vel = tangent * 1.8 + curl * 0.6;
    }

    gl_FragColor = vec4(vel, velData.w);
  }
`;

const posShader = /* glsl */ `
  uniform float uDelta;
  uniform float uTime;
  uniform vec3 uAttractor;
  uniform float uRespawnR;

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 posData = texture2D(texturePosition, uv);
    vec4 velData = texture2D(textureVelocity, uv);

    vec3 pos = posData.xyz + velData.xyz * uDelta;
    float life = posData.w - uDelta * 0.16;
    float dist = length(pos - uAttractor);

    if (dist < 0.42 || life <= 0.0 || dist > uRespawnR * 1.55) {
      float s1 = hash13(vec3(uv * 91.7, uTime + velData.w * 13.0));
      float s2 = hash13(vec3(uv * 53.1 + 7.2, uTime * 1.3 + velData.w * 29.0));
      float s3 = hash13(vec3(uv * 37.9 + 2.4, uTime * 0.7 + velData.w * 41.0));
      float theta = s1 * 6.2831853;
      float cosPhi = 2.0 * s2 - 1.0;
      float sinPhi = sqrt(max(0.0, 1.0 - cosPhi * cosPhi));
      float rad = uRespawnR * (0.72 + 0.35 * s3);
      pos = uAttractor + vec3(sinPhi * cos(theta), cosPhi * 0.72, sinPhi * sin(theta)) * rad;
      life = 1.0;
    }

    gl_FragColor = vec4(pos, life);
  }
`;

const velVar = gpuCompute.addVariable('textureVelocity', velShader, vel0);
const posVar = gpuCompute.addVariable('texturePosition', posShader, pos0);
gpuCompute.setVariableDependencies(velVar, [velVar, posVar]);
gpuCompute.setVariableDependencies(posVar, [velVar, posVar]);

velVar.material.uniforms.uTime = { value: 0 };
velVar.material.uniforms.uDelta = { value: 0.016 };
velVar.material.uniforms.uAttractor = { value: new THREE.Vector3() };
velVar.material.uniforms.uPulse = { value: 1 };
velVar.material.uniforms.uCurlFreq = { value: CURL_FREQ };
velVar.material.uniforms.uCurlForce = { value: CURL_FORCE };
velVar.material.uniforms.uAttractBase = { value: ATTRACT_BASE };

posVar.material.uniforms.uDelta = { value: 0.016 };
posVar.material.uniforms.uTime = { value: 0 };
posVar.material.uniforms.uAttractor = { value: new THREE.Vector3() };
posVar.material.uniforms.uRespawnR = { value: RESPAWN_RADIUS };

const gpuErr = gpuCompute.init();
if (gpuErr !== null) throw new Error(gpuErr);

// Points geometry: MUST include a `position` attribute so three.js sizes the draw call!
const ptGeo = new THREE.BufferGeometry();
const dummyPos = new Float32Array(COUNT * 3);
const refUvs = new Float32Array(COUNT * 2);
for (let y = 0; y < TEX_SIZE; y++) {
  for (let x = 0; x < TEX_SIZE; x++) {
    const idx = y * TEX_SIZE + x;
    refUvs[idx * 2] = (x + 0.5) / TEX_SIZE;
    refUvs[idx * 2 + 1] = (y + 0.5) / TEX_SIZE;
  }
}
ptGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
ptGeo.setAttribute('aRef', new THREE.BufferAttribute(refUvs, 2));

const ptMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uPosTex: { value: null },
    uVelTex: { value: null },
    uAttractor: { value: new THREE.Vector3() },
    uPulse: { value: 1 },
    uPointSize: { value: POINT_SIZE * Math.min(window.devicePixelRatio, 1.25) },
  },
  vertexShader: /* glsl */ `
    attribute vec2 aRef;
    uniform sampler2D uPosTex;
    uniform sampler2D uVelTex;
    uniform vec3 uAttractor;
    uniform float uPulse;
    uniform float uPointSize;

    varying float vHeat;
    varying float vLife;

    void main() {
      vec4 posData = texture2D(uPosTex, aRef);
      vec4 velData = texture2D(uVelTex, aRef);
      vec3 worldPos = posData.xyz;
      float dist = length(worldPos - uAttractor);
      float spd = length(velData.xyz);

      vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
      gl_Position = projectionMatrix * mvPos;

      float prox = exp(-dist * 0.28);
      vHeat = clamp(prox * 0.85 + (spd / 9.5) * 0.45, 0.0, 1.0);
      vLife = smoothstep(0.0, 0.14, posData.w) * smoothstep(1.0, 0.84, posData.w);

      float sizeBoost = 0.78 + prox * (0.85 + 0.4 * uPulse);
      gl_PointSize = clamp((uPointSize * sizeBoost) / max(-mvPos.z, 1.5), 2.4, 14.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vHeat;
    varying float vLife;

    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float r2 = dot(c, c);
      if (r2 > 0.25) discard;

      float soft = exp(-r2 * 8.5);
      vec3 outerCol = vec3(0.56, 0.36, 1.0);
      vec3 midCol = vec3(1.0, 0.44, 0.32);
      vec3 coreCol = vec3(1.0, 0.92, 0.66);

      vec3 col = mix(outerCol, midCol, smoothstep(0.05, 0.55, vHeat));
      col = mix(col, coreCol, smoothstep(0.5, 0.94, vHeat));

      float alpha = soft * (0.58 + 0.42 * vHeat) * max(0.45, vLife);
      gl_FragColor = vec4(col * 1.25, alpha);
    }
  `,
});

const points = new THREE.Points(ptGeo, ptMat);
points.frustumCulled = false;
scene.add(points);

// Glowing pulsing attractor core + harmonic pulse shell
const coreGroup = new THREE.Group();
scene.add(coreGroup);

const coreMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.46, 28, 28),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPulse: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float ndv = max(0.0, dot(normalize(vN), normalize(vV)));
        float glow = pow(ndv, 1.6);
        vec3 col = mix(vec3(1.0, 0.48, 0.18), vec3(1.0, 0.95, 0.82), glow);
        gl_FragColor = vec4(col * (0.9 + 0.5 * uPulse), glow * 0.95);
      }
    `,
  }),
);
coreGroup.add(coreMesh);

const haloMesh = new THREE.Mesh(
  new THREE.SphereGeometry(1.45, 24, 24),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: { uPulse: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float rim = pow(clamp(dot(normalize(-vN), normalize(vV)), 0.0, 1.0), 2.8);
        vec3 col = mix(vec3(0.55, 0.25, 1.0), vec3(1.0, 0.72, 0.34), rim);
        gl_FragColor = vec4(col, rim * (0.28 + 0.26 * uPulse));
      }
    `,
  }),
);
coreGroup.add(haloMesh);

const attractorPos = new THREE.Vector3();
let simTime = 0;

function stepSimulation(dt) {
  simTime += dt;
  // Lissajous figure-8 drift + rhythmic breathing pulse
  const pulse = 1.0 + 0.65 * Math.sin(simTime * PULSE_RATE);
  attractorPos.set(
    Math.sin(simTime * 0.62) * 3.1,
    Math.sin(simTime * 1.24) * 1.25,
    Math.cos(simTime * 0.62) * 1.8,
  );

  velVar.material.uniforms.uTime.value = simTime;
  velVar.material.uniforms.uDelta.value = dt;
  velVar.material.uniforms.uAttractor.value.copy(attractorPos);
  velVar.material.uniforms.uPulse.value = pulse;

  posVar.material.uniforms.uTime.value = simTime;
  posVar.material.uniforms.uDelta.value = dt;
  posVar.material.uniforms.uAttractor.value.copy(attractorPos);

  gpuCompute.compute();

  ptMat.uniforms.uPosTex.value = gpuCompute.getCurrentRenderTarget(posVar).texture;
  ptMat.uniforms.uVelTex.value = gpuCompute.getCurrentRenderTarget(velVar).texture;
  ptMat.uniforms.uAttractor.value.copy(attractorPos);
  ptMat.uniforms.uPulse.value = pulse;

  coreGroup.position.copy(attractorPos);
  coreGroup.scale.setScalar(0.85 + 0.38 * pulse);
  coreMesh.material.uniforms.uPulse.value = pulse;
  haloMesh.material.uniforms.uPulse.value = pulse;

  return pulse;
}

// Warm up 32 steps so curl filaments are visibly converging into the core on frame 0
let lastPulse = 1;
for (let i = 0; i < 32; i++) {
  lastPulse = stepSimulation(0.032);
}

function renderScene(pulse) {
  camera.position.x = Math.sin(simTime * 0.22) * 3.2;
  camera.position.y = 1.1 + Math.cos(simTime * 0.19) * 1.0;
  camera.lookAt(attractorPos.x * 0.25, attractorPos.y * 0.25, 0);
  pulseEl.textContent = `WELL FLUX ${pulse.toFixed(2)}×`;
  renderer.render(scene, camera);
}

renderScene(lastPulse);

let prevNow = performance.now();
function frame(now) {
  const wallDt = Math.min(0.24, Math.max(0.004, (now - prevNow) / 1000));
  prevNow = now;
  const subSteps = Math.max(1, Math.min(6, Math.ceil(wallDt / 0.035)));
  const dt = wallDt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    lastPulse = stepSimulation(dt);
  }
  renderScene(lastPulse);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
