/**
 * Subdivided parametric plane morphing between three GPU target geometries (harmonic wave,
 * wrapped sphere, and hyperbolic saddle) driven by scroll progress with analytic interpolated
 * normals and anti-aliased parametric coordinate grid lines.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SEGMENTS = 68; // subdivisions per side of the morphing plane
const PLANE_SIZE = 5.4; // base width & height of the flat parametric grid
const WAVE_AMPLITUDE = 1.05; // peak height of the harmonic wave target
const SPHERE_RADIUS = 2.18; // radius of the wrapped parametric sphere target
const SADDLE_CURVE = 0.34; // curvature of the hyperbolic paraboloid saddle target
const SCRUB = 0.75; // seconds the morph target blend lags behind scroll
const GRID_DENSITY = 20.0; // number of coordinate lines across each axis
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stateEl = document.querySelector('[data-state]');
const barWave = document.querySelector('[data-bar-wave]');
const barSphere = document.querySelector('[data-bar-sphere]');
const barSaddle = document.querySelector('[data-bar-saddle]');
const valWave = document.querySelector('[data-val-wave]');
const valSphere = document.querySelector('[data-val-sphere]');
const valSaddle = document.querySelector('[data-val-saddle]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f1f2f5');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 3.1, 9.6);

// Build the base plane and precompute exact vertex positions & normals for each GPU morph target.
const planeGeo = new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, GRID_SEGMENTS, GRID_SEGMENTS);
const vCount = planeGeo.attributes.position.count;
const basePos = planeGeo.attributes.position;
const baseUv = planeGeo.attributes.uv;

const wavePos = new Float32Array(vCount * 3);
const spherePos = new Float32Array(vCount * 3);
const saddlePos = new Float32Array(vCount * 3);

const computeTargetNormals = (posArray) => {
  const tmp = new THREE.BufferGeometry();
  tmp.setIndex(planeGeo.index);
  tmp.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
  tmp.computeVertexNormals();
  const norm = new Float32Array(tmp.attributes.normal.array);
  tmp.dispose();
  return norm;
};

for (let i = 0; i < vCount; i++) {
  const x = basePos.getX(i);
  const y = basePos.getY(i);
  const u = baseUv.getX(i);
  const v = baseUv.getY(i);

  // Target 1: Harmonic wave sheet lying horizontally with sweeping diagonal crest interference
  const wx = x;
  const wz = -y;
  const wy =
    Math.sin(x * 1.15 + y * 0.45) * Math.cos(y * 0.95 - x * 0.35) * WAVE_AMPLITUDE +
    Math.sin(Math.hypot(x, y) * 1.25) * 0.28;
  wavePos[i * 3 + 0] = wx;
  wavePos[i * 3 + 1] = wy;
  wavePos[i * 3 + 2] = wz;

  // Target 2: Parametric sphere mapped directly from the plane's (u, v) grid coordinates
  const phi = u * Math.PI * 2;
  const theta = 0.06 + (1 - v) * (Math.PI - 0.12); // slight pole margin for crisp normals
  const sinT = Math.sin(theta);
  spherePos[i * 3 + 0] = Math.cos(phi) * sinT * SPHERE_RADIUS;
  spherePos[i * 3 + 1] = Math.cos(theta) * SPHERE_RADIUS;
  spherePos[i * 3 + 2] = Math.sin(phi) * sinT * SPHERE_RADIUS;

  // Target 3: Architectural hyperbolic paraboloid saddle shell (y = k * (x^2 - z^2))
  const sx = x * 0.92;
  const sz = -y * 0.92;
  const sy = (sx * sx - sz * sz) * SADDLE_CURVE;
  saddlePos[i * 3 + 0] = sx;
  saddlePos[i * 3 + 1] = sy;
  saddlePos[i * 3 + 2] = sz;
}

const waveNorm = computeTargetNormals(wavePos);
const sphereNorm = computeTargetNormals(spherePos);
const saddleNorm = computeTargetNormals(saddlePos);

// Store all morph targets as explicit GPU vertex attributes so blending runs 100% in vertex shader.
planeGeo.setAttribute('aPosWave', new THREE.BufferAttribute(wavePos, 3));
planeGeo.setAttribute('aNormWave', new THREE.BufferAttribute(waveNorm, 3));
planeGeo.setAttribute('aPosSphere', new THREE.BufferAttribute(spherePos, 3));
planeGeo.setAttribute('aNormSphere', new THREE.BufferAttribute(sphereNorm, 3));
planeGeo.setAttribute('aPosSaddle', new THREE.BufferAttribute(saddlePos, 3));
planeGeo.setAttribute('aNormSaddle', new THREE.BufferAttribute(saddleNorm, 3));

const morphUniforms = {
  uWeights: { value: new THREE.Vector3(1, 0, 0) },
  uGridDensity: { value: GRID_DENSITY },
};

const morphMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: morphUniforms,
  vertexShader: /* glsl */ `
    attribute vec3 aPosWave;
    attribute vec3 aNormWave;
    attribute vec3 aPosSphere;
    attribute vec3 aNormSphere;
    attribute vec3 aPosSaddle;
    attribute vec3 aNormSaddle;

    uniform vec3 uWeights;

    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vHeight;

    void main() {
      // GPU vertex morph blend across Wave, Sphere, and Saddle target geometries
      vec3 pos = aPosWave * uWeights.x + aPosSphere * uWeights.y + aPosSaddle * uWeights.z;
      vec3 norm = normalize(aNormWave * uWeights.x + aNormSphere * uWeights.y + aNormSaddle * uWeights.z + vec3(0.0, 0.0001, 0.0));

      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vUv = uv;
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * norm);
      vHeight = pos.y;

      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uWeights;
    uniform float uGridDensity;

    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vHeight;

    void main() {
      vec3 N = normalize(vWorldNormal);
      bool backFace = !gl_FrontFacing;
      if (backFace) N = -N;
      vec3 V = normalize(cameraPosition - vWorldPos);

      // Crisp screen-space anti-aliased parametric UV grid + major structural meridians
      vec2 coord = vUv * uGridDensity;
      vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
      float minorLine = 1.0 - min(min(grid.x, grid.y) / 1.15, 1.0);

      vec2 majorCoord = vUv * (uGridDensity * 0.25);
      vec2 majorGrid = abs(fract(majorCoord - 0.5) - 0.5) / fwidth(majorCoord);
      float majorLine = 1.0 - min(min(majorGrid.x, majorGrid.y) / 1.65, 1.0);

      // Ceramic studio palette that subtly shifts accents across Wave (cobalt), Sphere (indigo-pearl), Saddle (vermilion)
      vec3 frontSurface = mix(vec3(0.96, 0.97, 0.99), vec3(0.86, 0.90, 0.98), clamp(vHeight * 0.25 + 0.45, 0.0, 1.0));
      vec3 backSurface = vec3(0.84, 0.86, 0.92);
      vec3 surfaceCol = backFace ? backSurface : frontSurface;

      // Accent grid lines: electric cobalt on Wave/Sphere shifting toward architectural vermilion on Saddle
      vec3 accentCol = mix(vec3(0.12, 0.30, 0.98), vec3(0.89, 0.28, 0.14), uWeights.z);
      vec3 minorCol = mix(vec3(0.55, 0.62, 0.76), vec3(0.76, 0.46, 0.40), uWeights.z);

      surfaceCol = mix(surfaceCol, minorCol, minorLine * 0.52);
      surfaceCol = mix(surfaceCol, accentCol, majorLine * 0.92);

      // Clean architectural studio lighting
      vec3 keyDir = normalize(vec3(0.55, 0.82, 0.56));
      vec3 fillDir = normalize(vec3(-0.78, 0.38, 0.48));
      float diffKey = max(dot(N, keyDir), 0.0);
      float diffFill = max(dot(N, fillDir), 0.0);
      float hemi = N.y * 0.5 + 0.5;

      vec3 H = normalize(keyDir + V);
      float spec = pow(max(dot(N, H), 0.0), 54.0) * 0.42;
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

      vec3 ambient = mix(vec3(0.52, 0.55, 0.64), vec3(0.95, 0.96, 0.99), hemi) * 0.58;
      vec3 lit = surfaceCol * (ambient + vec3(0.98, 0.97, 0.95) * diffKey * 0.62 + vec3(0.76, 0.84, 1.0) * diffFill * 0.28);
      lit += vec3(1.0) * spec + accentCol * fresnel * 0.20;

      // Crisp outer perimeter border stroke along UV boundary
      vec2 edgeDist = min(vUv, 1.0 - vUv);
      float border = 1.0 - smoothstep(0.004, 0.015, min(edgeDist.x, edgeDist.y));
      lit = mix(lit, accentCol, border * 0.78);

      gl_FragColor = vec4(lit, 1.0);
    }
  `,
});

const morphMesh = new THREE.Mesh(planeGeo, morphMat);
morphMesh.frustumCulled = false;
scene.add(morphMesh);

// Grounded soft studio shadow below the morphing topology.
const shadowGeo = new THREE.PlaneGeometry(7.2, 7.2);
shadowGeo.rotateX(-Math.PI / 2);
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float soft = exp(-d * d * 2.6) * 0.16;
      gl_FragColor = vec4(0.10, 0.13, 0.22, soft);
    }
  `,
});
const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
shadowDisc.position.y = -2.55;
scene.add(shadowDisc);

const layoutMesh = () => {
  const wide = window.innerWidth >= 900;
  const offsetX = wide ? 1.55 : 0;
  morphMesh.position.set(offsetX, 0.05, 0);
  shadowDisc.position.x = offsetX;
  camera.lookAt(wide ? 0.35 : 0, -0.05, 0);
};
layoutMesh();

// Scroll-scrubbed progress maps smoothly: 0.0 = Wave -> 0.5 = Sphere -> 1.0 = Saddle.
const state = { progress: 0 };

const applyMorph = (p) => {
  const clamped = Math.max(0, Math.min(1, p));
  let wWave = 0;
  let wSphere = 0;
  let wSaddle = 0;

  if (clamped <= 0.5) {
    const t = clamped * 2;
    const s = t * t * (3 - 2 * t);
    wWave = 1 - s;
    wSphere = s;
  } else {
    const t = (clamped - 0.5) * 2;
    const s = t * t * (3 - 2 * t);
    wSphere = 1 - s;
    wSaddle = s;
  }

  morphUniforms.uWeights.value.set(wWave, wSphere, wSaddle);

  // Compose sculptural presentation angles tailored to each topology
  morphMesh.rotation.y = 0.42 + clamped * 1.48;
  morphMesh.rotation.x = 0.28 - wSphere * 0.18 + wSaddle * 0.12;
  morphMesh.rotation.z = -0.08 + wSaddle * 0.14;

  // Update DOM weight bars and active topology label
  barWave.style.transform = `scaleX(${wWave.toFixed(3)})`;
  barSphere.style.transform = `scaleX(${wSphere.toFixed(3)})`;
  barSaddle.style.transform = `scaleX(${wSaddle.toFixed(3)})`;
  valWave.textContent = `${Math.round(wWave * 100)}%`;
  valSphere.textContent = `${Math.round(wSphere * 100)}%`;
  valSaddle.textContent = `${Math.round(wSaddle * 100)}%`;

  stateEl.textContent = wWave >= wSphere && wWave >= wSaddle ? 'WAVE' : wSphere >= wSaddle ? 'SPHERE' : 'SADDLE';

  renderer.render(scene, camera);
};

// Apply initial scroll=0 state immediately before building the scrubbed ScrollTrigger timeline.
applyMorph(0);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  duration: 1,
  onUpdate: () => applyMorph(state.progress),
}, 0);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  layoutMesh();
  applyMorph(state.progress);
});
