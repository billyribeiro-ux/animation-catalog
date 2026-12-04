/**
 * Live Gray-Scott reaction-diffusion growing coral-like labyrinth stripes.
 *
 * Uses ping-pong HalfFloat render targets to integrate the Gray-Scott PDE on the GPU,
 * warmed up synchronously on load and shaded with finite-difference surface normals.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_SIZE = 256; // ping-pong FBO resolution
const FEED_RATE = 0.0545; // Gray-Scott feed rate F (coral labyrinth regime)
const KILL_RATE = 0.062; // Gray-Scott kill rate K
const DIFF_U = 1.0; // diffusion rate of reagent U
const DIFF_V = 0.5; // diffusion rate of reagent V
const STEPS_PER_FRAME = 10; // PDE integration sub-steps per animation frame
const WARMUP_STEPS = 220; // synchronous steps on load so coral is visible immediately
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stepEl = document.querySelector('[data-step]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);

const rtOpts = {
  type: THREE.HalfFloatType,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  depthBuffer: false,
  stencilBuffer: false,
};
let rtA = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOpts);
let rtB = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOpts);

const baseVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Seed shader: scattered rings and clusters so labyrinth coral grows across the whole viewport
const seedMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    void main() {
      float v = 0.0;
      for (int i = 0; i < 14; i++) {
        float fi = float(i);
        vec2 c = vec2(hash21(vec2(fi, 1.7)), hash21(vec2(fi, 9.3)));
        vec2 d = abs(vUv - c);
        d = min(d, 1.0 - d);
        float dist = length(d);
        v = max(v, smoothstep(0.045, 0.02, dist));
      }
      gl_FragColor = vec4(1.0 - v * 0.5, v, 0.0, 1.0);
    }
  `,
});

const simUniforms = {
  uState: { value: rtA.texture },
  uTexel: { value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE) },
  uFeed: { value: FEED_RATE },
  uKill: { value: KILL_RATE },
  uDiffU: { value: DIFF_U },
  uDiffV: { value: DIFF_V },
  uPointer: { value: new THREE.Vector2(-10, -10) },
};

const simMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: simUniforms,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform float uFeed;
    uniform float uKill;
    uniform float uDiffU;
    uniform float uDiffV;
    uniform vec2 uPointer;

    void main() {
      vec2 ab = texture2D(uState, vUv).rg;
      float u = ab.x;
      float v = ab.y;

      // 9-point isotropic Laplacian
      vec2 lap = -ab;
      lap += texture2D(uState, vUv + vec2( uTexel.x,  0.0)).rg * 0.2;
      lap += texture2D(uState, vUv + vec2(-uTexel.x,  0.0)).rg * 0.2;
      lap += texture2D(uState, vUv + vec2( 0.0,  uTexel.y)).rg * 0.2;
      lap += texture2D(uState, vUv + vec2( 0.0, -uTexel.y)).rg * 0.2;
      lap += texture2D(uState, vUv + vec2( uTexel.x,  uTexel.y)).rg * 0.05;
      lap += texture2D(uState, vUv + vec2(-uTexel.x,  uTexel.y)).rg * 0.05;
      lap += texture2D(uState, vUv + vec2( uTexel.x, -uTexel.y)).rg * 0.05;
      lap += texture2D(uState, vUv + vec2(-uTexel.x, -uTexel.y)).rg * 0.05;

      float uvv = u * v * v;
      float du = uDiffU * lap.x - uvv + uFeed * (1.0 - u);
      float dv = uDiffV * lap.y + uvv - (uFeed + uKill) * v;

      u = clamp(u + du * 1.0, 0.0, 1.0);
      v = clamp(v + dv * 1.0, 0.0, 1.0);

      // Pointer brush seeds reagent V
      float pd = length(vUv - uPointer);
      if (pd < 0.03) {
        v = max(v, smoothstep(0.03, 0.01, pd) * 0.85);
      }

      gl_FragColor = vec4(u, v, 0.0, 1.0);
    }
  `,
});

const displayUniforms = {
  uState: { value: rtA.texture },
  uTexel: { value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE) },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
};

const displayMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: displayUniforms,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform vec2 uResolution;

    void main() {
      // Aspect-corrected tiling
      float aspect = uResolution.x / uResolution.y;
      vec2 uv = vec2(vUv.x * aspect * 0.65, vUv.y * 0.65);

      float v = texture2D(uState, uv).g;
      float vx = texture2D(uState, uv + vec2(uTexel.x, 0.0)).g - texture2D(uState, uv - vec2(uTexel.x, 0.0)).g;
      float vy = texture2D(uState, uv + vec2(0.0, uTexel.y)).g - texture2D(uState, uv - vec2(0.0, uTexel.y)).g;

      vec3 normal = normalize(vec3(-vx * 14.0, -vy * 14.0, 1.0));
      vec3 lightDir = normalize(vec3(0.55, 0.72, 0.85));
      float diff = max(dot(normal, lightDir), 0.0);
      float spec = pow(max(dot(reflect(-lightDir, normal), vec3(0.0, 0.0, 1.0)), 0.0), 18.0);

      vec3 abyss = vec3(0.04, 0.085, 0.12);
      vec3 teal = vec3(0.09, 0.28, 0.34);
      vec3 coral = vec3(0.92, 0.48, 0.36);
      vec3 bone = vec3(0.97, 0.91, 0.84);

      float ridge = smoothstep(0.10, 0.34, v);
      float crest = smoothstep(0.24, 0.42, v);

      vec3 base = mix(abyss, teal, smoothstep(0.02, 0.16, v));
      base = mix(base, coral, ridge);
      base = mix(base, bone, crest * 0.72);

      vec3 col = base * (0.58 + 0.56 * diff) + vec3(1.0, 0.92, 0.86) * spec * 0.28 * ridge;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const simScene = new THREE.Scene();
const simQuad = new THREE.Mesh(quadGeo, seedMat);
simScene.add(simQuad);

const displayScene = new THREE.Scene();
displayScene.add(new THREE.Mesh(quadGeo, displayMat));

// Initialize seed state
renderer.setRenderTarget(rtA);
renderer.render(simScene, camera);
simQuad.material = simMat;

let totalSteps = 0;
function stepSim(count) {
  for (let i = 0; i < count; i++) {
    simUniforms.uState.value = rtA.texture;
    renderer.setRenderTarget(rtB);
    renderer.render(simScene, camera);
    const tmp = rtA;
    rtA = rtB;
    rtB = tmp;
    totalSteps++;
  }
}

stepSim(WARMUP_STEPS);

window.addEventListener('pointermove', (e) => {
  const aspect = window.innerWidth / window.innerHeight;
  simUniforms.uPointer.value.set(
    ((e.clientX / window.innerWidth) * aspect * 0.65) % 1,
    ((1 - e.clientY / window.innerHeight) * 0.65) % 1
  );
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  displayUniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

function renderFrame() {
  stepSim(STEPS_PER_FRAME);
  displayUniforms.uState.value = rtA.texture;
  renderer.setRenderTarget(null);
  renderer.render(displayScene, camera);
  if (stepEl) stepEl.textContent = String(totalSteps).padStart(4, '0');
}

renderFrame();
renderer.setAnimationLoop(renderFrame);
