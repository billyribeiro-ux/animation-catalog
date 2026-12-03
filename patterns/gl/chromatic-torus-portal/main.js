/**
 * Chromatic Torus Portal.
 *
 * Five concentric 3D torus rings render with a custom GLSL chromatic-dispersion Fresnel rim
 * shader while an additive spiral of particles accelerates inward toward the portal throat.
 * A subtle inner vortex halo and pointer tilt complete the spatial depth.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_COUNT = 5; // concentric torus rings receding along Z
const PARTICLE_COUNT = 3400; // inward-drifting particles spiraling into the portal
const DISPERSION_STRENGTH = 1.35; // intensity of RGB Fresnel chromatic rim separation
const INWARD_SPEED = 0.52; // radial speed of particles moving toward the throat
const RING_SPIN_SPEED = 0.72; // base angular velocity of concentric ring rotation
const PORTAL_TILT = 0.28; // three-quarter perspective yaw of the portal assembly
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const fluxEl = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#04050b', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.15, 11.4);

const portalGroup = new THREE.Group();
scene.add(portalGroup);

// --- Chromatic Dispersion Torus Shader --------------------------------------------------------
const torusVertex = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const torusFragment = /* glsl */ `
  uniform float uTime;
  uniform float uRingIndex;
  uniform float uDispersion;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 norm = normalize(vWorldNormal);
    float ndotv = clamp(abs(dot(norm, viewDir)), 0.0, 1.0);

    // Chromatic Fresnel: separate exponents and phase offsets per RGB channel.
    float wave = sin(vUv.x * 18.8495 - uTime * 2.4 + uRingIndex * 1.4) * 0.5 + 0.5;
    float fineBand = sin(vUv.y * 12.566 + vUv.x * 6.283 + uTime * 1.9 - uRingIndex * 0.9) * 0.5 + 0.5;

    float fresR = pow(1.0 - clamp(ndotv - 0.06 * wave, 0.0, 1.0), 2.2);
    float fresG = pow(1.0 - ndotv, 2.75);
    float fresB = pow(1.0 - clamp(ndotv + 0.05 * (1.0 - wave), 0.0, 1.0), 3.3);

    vec3 coreColor = vec3(0.03, 0.04, 0.09);
    vec3 rimR = vec3(1.0, 0.24, 0.48) * fresR * (0.72 + 0.45 * wave);
    vec3 rimG = vec3(0.22, 0.96, 1.0) * fresG * (0.68 + 0.52 * fineBand);
    vec3 rimB = vec3(0.55, 0.32, 1.0) * fresB * (0.85 + 0.35 * (1.0 - wave));

    // Specular caustic highlight running along the ring circumference.
    vec3 keyLight = normalize(vec3(0.55, 0.65, 0.85));
    vec3 halfVec = normalize(keyLight + viewDir);
    float spec = pow(max(dot(norm, halfVec), 0.0), 42.0);
    vec3 specCol = mix(vec3(0.45, 0.95, 1.0), vec3(1.0, 0.55, 0.92), wave) * spec * 1.4;

    float depthFade = 1.0 - uRingIndex * 0.1;
    vec3 color = coreColor + (rimR + rimG + rimB) * uDispersion * depthFade + specCol;

    // Inner throat glow pulse.
    float pulse = 0.82 + 0.18 * sin(uTime * 2.8 - uRingIndex * 1.15);
    color *= pulse;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const rings = [];
for (let i = 0; i < RING_COUNT; i++) {
  const frac = i / Math.max(1, RING_COUNT - 1);
  const radius = 3.25 - frac * 2.1;
  const tube = 0.21 - frac * 0.095;
  const geom = new THREE.TorusGeometry(radius, tube, 40, 110);
  const mat = new THREE.ShaderMaterial({
    vertexShader: torusVertex,
    fragmentShader: torusFragment,
    uniforms: {
      uTime: { value: 0 },
      uRingIndex: { value: i },
      uDispersion: { value: DISPERSION_STRENGTH },
    },
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.z = -i * 1.18 + 1.2;
  mesh.rotation.z = i * 0.55;
  portalGroup.add(mesh);
  rings.push({ mesh, mat, baseZ: mesh.position.z, index: i, dir: i % 2 === 0 ? 1 : -1 });
}

// --- Portal Throat Aura Plane -----------------------------------------------------------------
const auraMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
  },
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
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p);
      float angle = atan(p.y, p.x);

      float swirl = sin(angle * 5.0 - r * 10.0 + uTime * 3.2) * 0.5 + 0.5;
      float ringGlow = exp(-pow((r - 0.34) * 5.2, 2.0)) * 0.72;
      float outerHalo = exp(-r * r * 3.1) * 0.42;
      float throatVoid = smoothstep(0.08, 0.26, r);

      vec3 colA = vec3(0.18, 0.88, 1.0);
      vec3 colB = vec3(0.78, 0.28, 1.0);
      vec3 colC = vec3(1.0, 0.38, 0.62);
      vec3 tint = mix(colA, colB, swirl);
      tint = mix(tint, colC, smoothstep(0.25, 0.72, r) * 0.55);

      float intensity = (ringGlow * (0.75 + 0.35 * swirl) + outerHalo) * throatVoid;
      float edgeMask = 1.0 - smoothstep(0.75, 1.0, r);
      gl_FragColor = vec4(tint * intensity * edgeMask, intensity * edgeMask);
    }
  `,
});
const auraMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 8.8), auraMat);
auraMesh.position.z = -3.6;
portalGroup.add(auraMesh);

// --- Inward Particle Drift --------------------------------------------------------------------
const particleGeom = new THREE.BufferGeometry();
const basePositions = new Float32Array(PARTICLE_COUNT * 3);
const seeds = new Float32Array(PARTICLE_COUNT * 4); // [angle, radiusPhase, zBias, colorMix]

let rngState = 42091;
const nextRand = () => {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
};

for (let i = 0; i < PARTICLE_COUNT; i++) {
  const angle = nextRand() * Math.PI * 2;
  const phase = nextRand();
  const zBias = (nextRand() - 0.5) * 2.2;
  const colorMix = nextRand();

  basePositions[i * 3] = Math.cos(angle) * 3.0;
  basePositions[i * 3 + 1] = Math.sin(angle) * 3.0;
  basePositions[i * 3 + 2] = zBias;

  seeds[i * 4] = angle;
  seeds[i * 4 + 1] = phase;
  seeds[i * 4 + 2] = zBias;
  seeds[i * 4 + 3] = colorMix;
}

particleGeom.setAttribute('position', new THREE.BufferAttribute(basePositions, 3));
particleGeom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

const particleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uSpeed: { value: INWARD_SPEED },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uPixelRatio;

    varying float vAlpha;
    varying float vColorMix;
    varying float vProgress;

    void main() {
      // Progress moves 0 (outer rim) -> 1 (deep inside the portal throat).
      float progress = fract(aSeed.y + uTime * uSpeed * (0.45 + 0.55 * fract(aSeed.w * 7.13)));
      float radial = mix(6.2, 0.38, pow(progress, 0.78));
      float twist = aSeed.x + progress * 3.6 + uTime * 0.42;

      vec3 displaced = vec3(
        cos(twist) * radial,
        sin(twist) * radial,
        mix(2.6, -5.2, progress) + aSeed.z * (1.0 - progress * 0.7)
      );

      vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
      gl_Position = projectionMatrix * mvPos;

      float sizeBase = mix(22.0, 44.0, sin(progress * 3.14159));
      gl_PointSize = (sizeBase * uPixelRatio) / max(-mvPos.z, 1.0);

      float fadeIn = smoothstep(0.0, 0.12, progress);
      float fadeOut = 1.0 - smoothstep(0.86, 1.0, progress);
      vAlpha = fadeIn * fadeOut;
      vColorMix = aSeed.w;
      vProgress = progress;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    varying float vColorMix;
    varying float vProgress;

    void main() {
      vec2 pt = gl_PointCoord - 0.5;
      float d = length(pt);
      if (d > 0.5) discard;

      float soft = pow(1.0 - d * 2.0, 1.65);
      vec3 cyan = vec3(0.32, 0.96, 1.0);
      vec3 violet = vec3(0.78, 0.38, 1.0);
      vec3 coral = vec3(1.0, 0.42, 0.66);
      vec3 tint = vColorMix < 0.5
        ? mix(cyan, violet, vColorMix * 2.0)
        : mix(violet, coral, (vColorMix - 0.5) * 2.0);
      tint = mix(tint, vec3(0.98, 0.99, 1.0), vProgress * 0.5);

      gl_FragColor = vec4(tint * soft * 1.75, soft * vAlpha);
    }
  `,
});

const particles = new THREE.Points(particleGeom, particleMat);
portalGroup.add(particles);

// --- Responsive Placement & Subtle Pointer Tilt -----------------------------------------------
const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

function updateLayout() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  portalGroup.position.x = aspect > 1.25 ? 1.85 : 0;
  portalGroup.position.y = aspect > 1.25 ? 0.05 : -0.35;
}
updateLayout();

const startWall = performance.now() / 1000;

function renderFrame(elapsed) {
  pointer.smoothX += (pointer.x - pointer.smoothX) * 0.06;
  pointer.smoothY += (pointer.y - pointer.smoothY) * 0.06;

  portalGroup.rotation.y = -PORTAL_TILT + Math.sin(elapsed * 0.65) * 0.18 + pointer.smoothX * 0.22;
  portalGroup.rotation.x = Math.cos(elapsed * 0.52) * 0.11 + pointer.smoothY * 0.16;

  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const speed = RING_SPIN_SPEED * (0.7 + i * 0.22) * ring.dir;
    ring.mesh.rotation.z = elapsed * speed + i * 0.6;
    ring.mesh.rotation.x = Math.sin(elapsed * (0.85 + i * 0.14) + i) * 0.22;
    ring.mesh.rotation.y = Math.cos(elapsed * (0.72 + i * 0.11) + i * 1.3) * 0.24;
    ring.mesh.position.z = ring.baseZ + Math.sin(elapsed * 1.6 - i * 0.85) * 0.16;
    ring.mat.uniforms.uTime.value = elapsed;
  }

  auraMat.uniforms.uTime.value = elapsed;
  particleMat.uniforms.uTime.value = elapsed;

  const deg = ((elapsed * 48) % 360).toFixed(1).padStart(5, '0');
  phaseEl.textContent = `PHASE ${deg}°`;
  const flux = (1.65 + 0.35 * Math.sin(elapsed * 1.9)).toFixed(2);
  fluxEl.textContent = `${flux} c/s`;

  renderer.render(scene, camera);
}

// Render one frame synchronously so software WebGL never captures a blank initial frame.
renderFrame(0.4);

function tick() {
  const elapsed = performance.now() / 1000 - startWall + 0.4;
  renderFrame(elapsed);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('resize', updateLayout);
