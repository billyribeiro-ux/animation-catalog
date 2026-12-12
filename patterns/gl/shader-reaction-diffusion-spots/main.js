/**
 * Live Turing spot reaction-diffusion pulsing and dividing across the viewport.
 *
 * Runs the Gray-Scott PDE in the mitosis parameter regime (F = 0.0367, K = 0.0649) inside
 * ping-pong HalfFloat render targets. Seeds are large enough to survive, and a slow schedule
 * of fresh impulses keeps cells growing, pinching and dividing indefinitely.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_SIZE = 320; // ping-pong FBO resolution
const FEED_BASE = 0.0367; // Gray-Scott mitosis feed rate F
const KILL_RATE = 0.0649; // Gray-Scott mitosis kill rate K
const SEED_RADIUS = 0.05; // uv radius of seeded spots; below ~0.05 they shrink and vanish
const STEPS_PER_FRAME = 16; // PDE sub-steps per animation frame
const WARMUP_STEPS = 300; // synchronous steps on load so dividing spots are visible at frame 0
const RESEED_EVERY = 20; // steps between fresh impulses that keep the colony dividing
const GRAIN = 0.035; // strength of the archival paper grain in the display pass
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const iterEl = document.querySelector('[data-iter]');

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

const seedMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    void main() {
      float v = 0.0;
      for (int i = 0; i < 56; i++) {
        float fi = float(i);
        vec2 c = vec2(hash21(vec2(fi, 3.1)), hash21(vec2(fi, 7.9)));
        vec2 d = abs(vUv - c);
        d = min(d, 1.0 - d);
        v = max(v, smoothstep(${SEED_RADIUS.toFixed(3)}, ${(SEED_RADIUS * 0.4).toFixed(3)}, length(d)));
      }
      gl_FragColor = vec4(1.0 - v * 0.5, v, 0.0, 1.0);
    }
  `,
});

const simUniforms = {
  uState: { value: rtA.texture },
  uTexel: { value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE) },
  uFeed: { value: FEED_BASE },
  uKill: { value: KILL_RATE },
  uDrop: { value: new THREE.Vector3(-10, -10, 0) }, // xy = uv, z = strength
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
    uniform vec3 uDrop;

    void main() {
      vec2 ab = texture2D(uState, vUv).rg;
      float u = ab.x;
      float v = ab.y;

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
      float du = 1.0 * lap.x - uvv + uFeed * (1.0 - u);
      float dv = 0.5 * lap.y + uvv - (uFeed + uKill) * v;

      u = clamp(u + du, 0.0, 1.0);
      v = clamp(v + dv, 0.0, 1.0);

      // Fresh impulse keeps the colony growing and dividing
      if (uDrop.z > 0.0) {
        float d = length(vUv - uDrop.xy);
        v = max(v, exp(-d * d / 0.0024) * uDrop.z);
      }

      gl_FragColor = vec4(u, v, 0.0, 1.0);
    }
  `,
});

const displayUniforms = {
  uState: { value: rtA.texture },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
};

const displayMat = new THREE.ShaderMaterial({
  vertexShader: baseVert,
  uniforms: {
    uState: displayUniforms.uState,
    uResolution: displayUniforms.uResolution,
    uGrain: { value: GRAIN },
  },
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uResolution;
    uniform float uGrain;

    void main() {
      float aspect = uResolution.x / uResolution.y;
      vec2 uv = vec2(vUv.x * aspect * 0.8, vUv.y * 0.8);
      float v = texture2D(uState, uv).g;

      vec3 paper = vec3(0.953, 0.937, 0.902);
      vec3 sage = vec3(0.63, 0.73, 0.67);
      vec3 forest = vec3(0.05, 0.13, 0.10);
      vec3 ochre = vec3(0.72, 0.28, 0.14);

      float halo = smoothstep(0.03, 0.14, v);
      float core = smoothstep(0.16, 0.34, v);
      float nucleus = smoothstep(0.30, 0.46, v);

      vec3 col = mix(paper, sage, halo * 0.75);
      col = mix(col, forest, core);
      col = mix(col, ochre, nucleus);

      // archival paper grain
      float gn = fract(sin(dot(vUv * uResolution, vec2(12.9898, 78.233))) * 43758.5453);
      col += (gn - 0.5) * uGrain;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const simScene = new THREE.Scene();
const simQuad = new THREE.Mesh(quadGeo, seedMat);
simScene.add(simQuad);

const displayScene = new THREE.Scene();
displayScene.add(new THREE.Mesh(quadGeo, displayMat));

renderer.setRenderTarget(rtA);
renderer.render(simScene, camera);
simQuad.material = simMat;

// Scheduled impulse positions so the division choreography is deterministic
const reseedSpots = [
  { x: 0.30, y: 0.62 }, { x: 0.68, y: 0.40 }, { x: 0.52, y: 0.74 }, { x: 0.40, y: 0.30 },
  { x: 0.74, y: 0.66 }, { x: 0.24, y: 0.42 }, { x: 0.60, y: 0.56 }, { x: 0.46, y: 0.68 },
  { x: 0.86, y: 0.30 }, { x: 0.12, y: 0.78 }, { x: 0.36, y: 0.14 }, { x: 0.80, y: 0.86 },
];
let reseedIndex = 0;

let totalSteps = 0;
function stepSim(drop) {
  simUniforms.uState.value = rtA.texture;
  if (drop) {
    simUniforms.uDrop.value.set(drop.x, drop.y, drop.strength);
  } else {
    simUniforms.uDrop.value.set(-10, -10, 0);
  }
  renderer.setRenderTarget(rtB);
  renderer.render(simScene, camera);
  const tmp = rtA;
  rtA = rtB;
  rtB = tmp;
  totalSteps++;
}

for (let i = 0; i < WARMUP_STEPS; i++) {
  let drop = null;
  if (i % RESEED_EVERY === 0) {
    const p = reseedSpots[reseedIndex % reseedSpots.length];
    drop = { x: p.x, y: p.y, strength: 0.9 };
    reseedIndex++;
  }
  stepSim(drop);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  displayUniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

function renderFrame() {
  for (let i = 0; i < STEPS_PER_FRAME; i++) {
    let drop = null;
    if (totalSteps % RESEED_EVERY === 0) {
      const p = reseedSpots[reseedIndex % reseedSpots.length];
      drop = {
        x: p.x + Math.sin(reseedIndex * 2.3) * 0.05,
        y: p.y + Math.cos(reseedIndex * 1.7) * 0.05,
        strength: 0.9,
      };
      reseedIndex++;
    }
    stepSim(drop);
  }

  displayUniforms.uState.value = rtA.texture;
  renderer.setRenderTarget(null);
  renderer.render(displayScene, camera);
  if (iterEl) iterEl.textContent = String(totalSteps).padStart(4, '0');
}

renderFrame();
renderer.setAnimationLoop(renderFrame);
