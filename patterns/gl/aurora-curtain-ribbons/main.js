/**
 * Aurora curtain ribbons: layered translucent vertical ribbon meshes bent along sinusoidal
 * paths in 3D space and shaded with additive procedural noise and vertical magnetic striations.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COUNT = 7; // number of depth-staggered aurora curtains
const WAVE_SPEED = 0.72; // speed of horizontal curtain billowing
const RAY_SCALE = 18.0; // density of vertical magnetic striations
const CURTAIN_HEIGHT = 7.4; // vertical span of each aurora ribbon
const STAR_COUNT = 650; // background star points
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const fluxEl = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, -1.6, 13.5);
camera.lookAt(0, 1.9, -4);

// Full-sky arctic gradient backdrop dome
const skyMat = new THREE.ShaderMaterial({
  depthWrite: false,
  side: THREE.BackSide,
  uniforms: {
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 horizon = vec3(0.03, 0.11, 0.16);
      vec3 midSky = vec3(0.015, 0.038, 0.095);
      vec3 zenith = vec3(0.008, 0.012, 0.032);
      vec3 col = mix(horizon, midSky, smoothstep(0.35, 0.62, h));
      col = mix(col, zenith, smoothstep(0.62, 0.92, h));
      // Subtle atmospheric green glow near horizon
      float glow = exp(-pow((h - 0.48) * 6.0, 2.0)) * (0.09 + 0.025 * sin(uTime * 0.8));
      col += vec3(0.04, 0.24, 0.22) * glow;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(65, 24, 16), skyMat));

// Starfield points
let seed = 419;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const starPos = new Float32Array(STAR_COUNT * 3);
const starPhase = new Float32Array(STAR_COUNT);
for (let i = 0; i < STAR_COUNT; i++) {
  const theta = (nextRand() - 0.5) * Math.PI * 1.4;
  const phi = 0.08 + nextRand() * 1.15;
  const r = 46;
  starPos[i * 3] = Math.sin(theta) * Math.cos(phi) * r;
  starPos[i * 3 + 1] = Math.sin(phi) * r - 4.0;
  starPos[i * 3 + 2] = -Math.cos(theta) * Math.cos(phi) * r;
  starPhase[i] = nextRand() * 6.283;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));

const starMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute float aPhase;
    uniform float uTime;
    varying float vTwinkle;
    void main() {
      vTwinkle = 0.45 + 0.55 * sin(uTime * 2.1 + aPhase);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = (1.6 + 1.4 * vTwinkle) * (34.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vTwinkle;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.06, d) * vTwinkle * 0.85;
      gl_FragColor = vec4(vec3(0.84, 0.94, 1.0), a);
    }
  `,
});
scene.add(new THREE.Points(starGeo, starMat));

// Layered additive aurora curtain shader
const ribbonVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uSpeed;
  varying vec2 vUv;
  varying float vFold;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float xNorm = uv.x * 6.2831853;
    float t = uTime * uSpeed;

    // Multi-frequency horizontal curtain fold that billows across x and rises with y
    float wave1 = sin(xNorm * 1.45 + t + uSeed * 2.7) * 1.85;
    float wave2 = cos(xNorm * 2.85 - t * 1.35 + uSeed * 5.1) * 0.92;
    float wave3 = sin(xNorm * 4.6 + t * 0.85 + uv.y * 1.4 + uSeed) * 0.42;

    pos.z += wave1 + wave2 + wave3;
    pos.x += sin(uv.y * 2.4 + t * 0.9 + uSeed) * 0.55;
    // Slight arc upward across the sky
    pos.y += sin(uv.x * 3.1415926) * 1.45 - abs(uv.x - 0.5) * 1.2;

    // Derivative approximation for brightness where curtain folds along view direction
    float slope = cos(xNorm * 1.45 + t + uSeed * 2.7) * 1.45
                - sin(xNorm * 2.85 - t * 1.35 + uSeed * 5.1) * 1.25;
    vFold = clamp(1.0 / (0.65 + abs(slope) * 0.45), 0.35, 1.55);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const ribbonFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uRayScale;
  uniform float uOpacity;
  uniform vec3 uColorLow;
  uniform vec3 uColorMid;
  uniform vec3 uColorHigh;

  varying vec2 vUv;
  varying float vFold;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float t = uTime * 0.45;
    // Vertical magnetic rays: stretched along y, rapidly varying along x
    float ray1 = fbm(vec2(vUv.x * uRayScale + t * 0.6 + uSeed, vUv.y * 1.8 - t * 0.4));
    float ray2 = fbm(vec2(vUv.x * uRayScale * 2.3 - t * 0.9 + uSeed * 3.1, vUv.y * 2.6 - t * 0.25));
    float rays = smoothstep(0.24, 0.88, ray1 * 0.65 + ray2 * 0.52);

    // Sharp luminous lower edge fading softly upwards into the zenith
    float lowerEdge = smoothstep(0.0, 0.14, vUv.y);
    float upperFade = pow(1.0 - smoothstep(0.16, 1.0, vUv.y), 1.65);
    float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

    // Extra glowing filament band right along the bottom edge of the curtain
    float bottomRim = exp(-pow((vUv.y - 0.12) * 11.0, 2.0)) * (0.55 + 0.65 * ray2);

    float intensity = (lowerEdge * upperFade * (0.35 + 1.25 * rays) + bottomRim * 0.85) * sideFade * vFold;

    vec3 col = mix(uColorLow, uColorMid, smoothstep(0.08, 0.45, vUv.y));
    col = mix(col, uColorHigh, smoothstep(0.42, 0.88, vUv.y));
    col += uColorLow * bottomRim * 0.5;

    float alpha = clamp(intensity * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(col * alpha * 1.35, alpha);
  }
`;

const ribbonGeo = new THREE.PlaneGeometry(24, CURTAIN_HEIGHT, 96, 18);
const ribbons = [];

const palettes = [
  [new THREE.Color('#2cff9e'), new THREE.Color('#19d7d4'), new THREE.Color('#6f4bff')],
  [new THREE.Color('#39ff9c'), new THREE.Color('#22b7f2'), new THREE.Color('#a448ff')],
  [new THREE.Color('#18f2b2'), new THREE.Color('#47c3ff'), new THREE.Color('#d24eff')],
];

for (let i = 0; i < RIBBON_COUNT; i++) {
  const pal = palettes[i % palettes.length];
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: i * 1.73 + 0.5 },
      uSpeed: { value: WAVE_SPEED * (0.82 + (i % 3) * 0.16) },
      uRayScale: { value: RAY_SCALE * (0.8 + (i % 4) * 0.14) },
      uOpacity: { value: 0.46 - i * 0.032 },
      uColorLow: { value: pal[0] },
      uColorMid: { value: pal[1] },
      uColorHigh: { value: pal[2] },
    },
    vertexShader: ribbonVertexShader,
    fragmentShader: ribbonFragmentShader,
  });

  const mesh = new THREE.Mesh(ribbonGeo, mat);
  const spread = (i / (RIBBON_COUNT - 1)) - 0.5;
  mesh.position.set(spread * 2.2, 2.5 + (i % 3) * 0.55, -3.5 - i * 2.25);
  mesh.rotation.y = spread * 0.28;
  mesh.rotation.x = -0.14;
  scene.add(mesh);
  ribbons.push(mat);
}

// Distant arctic mountain ridge silhouette along the lower horizon
const ridgeShape = new THREE.Shape();
ridgeShape.moveTo(-26, -8);
const ridgePoints = [
  [-26, -2.5], [-20, -1.6], [-15, -2.2], [-10.5, -1.1], [-6.5, -2.1],
  [-2.0, -1.4], [2.5, -2.3], [7.5, -1.0], [12.5, -2.0], [17.5, -1.3], [26, -2.4],
];
for (const [rx, ry] of ridgePoints) ridgeShape.lineTo(rx, ry);
ridgeShape.lineTo(26, -8);
ridgeShape.closePath();

const ridgeMesh = new THREE.Mesh(
  new THREE.ShapeGeometry(ridgeShape),
  new THREE.MeshBasicMaterial({ color: 0x040914 })
);
ridgeMesh.position.set(0, -2.0, -11);
scene.add(ridgeMesh);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 + 2.4;
  skyMat.uniforms.uTime.value = t;
  starMat.uniforms.uTime.value = t;
  for (let i = 0; i < ribbons.length; i++) {
    ribbons[i].uniforms.uTime.value = t;
  }
  camera.position.x = Math.sin(t * 0.28) * 0.85;
  camera.lookAt(0, 2.1, -5);
  fluxEl.textContent = `SOLAR WIND ${Math.round(538 + Math.sin(t * 1.4) * 14)} KM/S`;
  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
