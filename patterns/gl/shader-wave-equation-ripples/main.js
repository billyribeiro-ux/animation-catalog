/**
 * Ping-pong FBO 2D wave equation propagating interfering circular ripples.
 *
 * Maintains three HalfFloat heightfield buffers (prev, curr, next) to integrate the
 * discrete 2D wave PDE, seeded by rhythmic raindrop impulses and pointer movement.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_SIZE = 256; // heightfield FBO resolution
const WAVE_SPEED = 0.42; // propagation speed coefficient (stable <= 0.5)
const DAMPING = 0.992; // energy retention per step
const STEPS_PER_FRAME = 2; // wave PDE steps per animation frame
const WARMUP_STEPS = 72; // synchronous steps on load so interference rings fill frame 0
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const dropsEl = document.querySelector('[data-drops]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);
const scene = new THREE.Scene();
const quad = new THREE.Mesh(quadGeo);
scene.add(quad);

const rtOpts = {
  type: THREE.HalfFloatType,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  wrapS: THREE.ClampToEdgeWrapping,
  wrapT: THREE.ClampToEdgeWrapping,
  depthBuffer: false,
  stencilBuffer: false,
};
let rtPrev = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOpts);
let rtCurr = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOpts);
let rtNext = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOpts);

const baseVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const waveUniforms = {
  uPrev: { value: rtPrev.texture },
  uCurr: { value: rtCurr.texture },
  uTexel: { value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE) },
  uSpeed: { value: WAVE_SPEED },
  uDamping: { value: DAMPING },
  uDrop: { value: new THREE.Vector3(-10, -10, 0) }, // xy = uv, z = strength
};

const waveMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: waveUniforms,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPrev;
    uniform sampler2D uCurr;
    uniform vec2 uTexel;
    uniform float uSpeed;
    uniform float uDamping;
    uniform vec3 uDrop;

    void main() {
      float prev = texture2D(uPrev, vUv).r;
      float curr = texture2D(uCurr, vUv).r;

      float L = texture2D(uCurr, vUv - vec2(uTexel.x, 0.0)).r;
      float R = texture2D(uCurr, vUv + vec2(uTexel.x, 0.0)).r;
      float B = texture2D(uCurr, vUv - vec2(0.0, uTexel.y)).r;
      float T = texture2D(uCurr, vUv + vec2(0.0, uTexel.y)).r;

      float lap = L + R + B + T - 4.0 * curr;
      float next = (2.0 * curr - prev + uSpeed * uSpeed * lap) * uDamping;

      // Soft absorbing boundary
      vec2 edge = min(vUv, 1.0 - vUv);
      float dampEdge = smoothstep(0.0, 0.04, min(edge.x, edge.y));
      next *= dampEdge;

      // Inject circular impulse
      if (uDrop.z > 0.0) {
        float d = length(vUv - uDrop.xy);
        next += exp(-d * d / 0.00055) * uDrop.z;
      }

      gl_FragColor = vec4(clamp(next, -2.0, 2.0), 0.0, 0.0, 1.0);
    }
  `,
});

const displayUniforms = {
  uHeight: { value: rtCurr.texture },
  uTexel: { value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE) },
};

const displayMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: displayUniforms,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uHeight;
    uniform vec2 uTexel;

    void main() {
      float h = texture2D(uHeight, vUv).r;
      float hx = texture2D(uHeight, vUv + vec2(uTexel.x, 0.0)).r - texture2D(uHeight, vUv - vec2(uTexel.x, 0.0)).r;
      float hy = texture2D(uHeight, vUv + vec2(0.0, uTexel.y)).r - texture2D(uHeight, vUv - vec2(0.0, uTexel.y)).r;

      vec3 normal = normalize(vec3(-hx * 6.5, -hy * 6.5, 1.0));
      vec3 viewDir = vec3(0.0, 0.0, 1.0);
      vec3 l1 = normalize(vec3(0.45, 0.65, 0.85));
      vec3 l2 = normalize(vec3(-0.6, -0.35, 0.75));

      float spec1 = pow(max(dot(reflect(-l1, normal), viewDir), 0.0), 36.0);
      float spec2 = pow(max(dot(reflect(-l2, normal), viewDir), 0.0), 22.0);
      float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.5);

      vec3 deep = vec3(0.028, 0.048, 0.088);
      vec3 mid = vec3(0.07, 0.16, 0.28);
      vec3 crest = vec3(0.55, 0.82, 1.0);
      vec3 gold = vec3(1.0, 0.86, 0.68);

      vec3 col = mix(deep, mid, smoothstep(-0.25, 0.35, h) * 0.8 + fresnel * 0.5);
      col += crest * spec1 * 1.15;
      col += gold * spec2 * 0.42;
      col += crest * smoothstep(0.06, 0.45, abs(h)) * 0.18;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

let dropCount = 0;
let stepIndex = 0;
let pointerDrop = null;

function stepWave(drop) {
  waveUniforms.uPrev.value = rtPrev.texture;
  waveUniforms.uCurr.value = rtCurr.texture;
  if (drop) {
    waveUniforms.uDrop.value.set(drop.x, drop.y, drop.strength);
  } else {
    waveUniforms.uDrop.value.set(-10, -10, 0);
  }
  quad.material = waveMat;
  renderer.setRenderTarget(rtNext);
  renderer.render(scene, camera);

  const tmp = rtPrev;
  rtPrev = rtCurr;
  rtCurr = rtNext;
  rtNext = tmp;
  stepIndex++;
}

// Deterministic rhythmic drops across the basin
const dropSchedule = [
  { x: 0.34, y: 0.58 },
  { x: 0.66, y: 0.46 },
  { x: 0.52, y: 0.66 },
  { x: 0.42, y: 0.34 },
  { x: 0.72, y: 0.64 },
];

for (let i = 0; i < WARMUP_STEPS; i++) {
  let drop = null;
  if (i % 14 === 0) {
    const p = dropSchedule[dropCount % dropSchedule.length];
    drop = { x: p.x, y: p.y, strength: 0.85 };
    dropCount++;
  }
  stepWave(drop);
}

window.addEventListener('pointermove', (e) => {
  pointerDrop = {
    x: e.clientX / window.innerWidth,
    y: 1 - e.clientY / window.innerHeight,
    strength: 0.55,
  };
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function renderFrame() {
  for (let i = 0; i < STEPS_PER_FRAME; i++) {
    let drop = null;
    if (pointerDrop) {
      drop = pointerDrop;
      pointerDrop = null;
    } else if (stepIndex % 18 === 0) {
      const p = dropSchedule[dropCount % dropSchedule.length];
      drop = {
        x: p.x + Math.sin(dropCount * 1.7) * 0.06,
        y: p.y + Math.cos(dropCount * 1.3) * 0.06,
        strength: 0.85,
      };
      dropCount++;
    }
    stepWave(drop);
  }

  displayUniforms.uHeight.value = rtCurr.texture;
  quad.material = displayMat;
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  if (dropsEl) dropsEl.textContent = String(dropCount).padStart(3, '0');
}

renderFrame();
renderer.setAnimationLoop(renderFrame);
