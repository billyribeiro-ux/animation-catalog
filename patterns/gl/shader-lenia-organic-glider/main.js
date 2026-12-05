/**
 * Continuous cellular automaton (Lenia) in a ping-pong framebuffer.
 * A radial ring kernel convolves the density field and feeds a smooth Gaussian growth function.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_W = 192; // horizontal simulation texture width
const SIM_H = 108; // vertical simulation texture height
const GROWTH_MU = 0.15; // target neighborhood potential for peak growth
const GROWTH_SIGMA = 0.017; // width of the Gaussian growth curve
const DT = 0.12; // integration step per simulation pass
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);

function makeTarget() {
  return new THREE.WebGLRenderTarget(SIM_W, SIM_H, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

let rtA = makeTarget();
let rtB = makeTarget();

// Seed multiple asymmetric Orbium-like ring organisms so they glide in different directions.
const initData = new Uint8Array(SIM_W * SIM_H * 4);
const organisms = [
  { cx: 0.40, cy: 0.42, r: 10, angle: 0.4 },
  { cx: 0.30, cy: 0.33, r: 9.5, angle: 2.2 },
  { cx: 0.60, cy: 0.32, r: 9, angle: 4.1 },
  { cx: 0.52, cy: 0.60, r: 10, angle: 5.3 },
  { cx: 0.28, cy: 0.60, r: 9, angle: 1.1 },
  { cx: 0.66, cy: 0.50, r: 10, angle: 3.6 },
  { cx: 0.10, cy: 0.20, r: 9, angle: 0.2 },
  { cx: 0.85, cy: 0.75, r: 9, angle: 3.0 },
];

for (let y = 0; y < SIM_H; y++) {
  for (let x = 0; x < SIM_W; x++) {
    let v = 0;
    for (const org of organisms) {
      const dx = x - org.cx * SIM_W;
      const dy = y - org.cy * SIM_H;
      const dist = Math.hypot(dx, dy) / org.r;
      if (dist < 1.6) {
        const ca = Math.cos(org.angle);
        const sa = Math.sin(org.angle);
        const rx = (dx * ca + dy * sa) / org.r;
        const ring = Math.exp(-(((dist - 0.62) / 0.28) ** 2));
        const core = 0.55 * Math.exp(-(((dist - 0.18) / 0.24) ** 2));
        const asym = 0.72 + 0.38 * Math.tanh(rx * 1.6);
        v = Math.max(v, Math.min(1, (ring * 0.85 + core * 0.45) * asym));
      }
    }
    const i = (y * SIM_W + x) * 4;
    const byte = Math.round(v * 255);
    initData[i] = byte;
    initData[i + 1] = byte;
    initData[i + 2] = 0;
    initData[i + 3] = 255;
  }
}

const seedTex = new THREE.DataTexture(initData, SIM_W, SIM_H, THREE.RGBAFormat);
seedTex.needsUpdate = true;

const vertShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const simMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: seedTex },
    uTexel: { value: new THREE.Vector2(1 / SIM_W, 1 / SIM_H) },
    uMu: { value: GROWTH_MU },
    uSigma: { value: GROWTH_SIGMA },
    uDt: { value: DT },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform float uMu;
    uniform float uSigma;
    uniform float uDt;

    void main() {
      vec4 cur = texture2D(uState, vUv);
      float val = cur.r;

      float sum = 0.0;
      float wSum = 0.0;
      const int R = 7;
      for (int j = -R; j <= R; j++) {
        for (int i = -R; i <= R; i++) {
          float r = length(vec2(float(i), float(j))) / float(R);
          if (r > 1.0) continue;
          float w = exp(-pow((r - 0.5) / 0.18, 2.0));
          sum += texture2D(uState, vUv + vec2(float(i), float(j)) * uTexel).r * w;
          wSum += w;
        }
      }

      float potential = sum / max(wSum, 0.0001);
      float growth = 2.0 * exp(-pow((potential - uMu) / uSigma, 2.0) * 0.5) - 1.0;
      float nextVal = clamp(val + uDt * growth, 0.0, 1.0);
      float trail = max(nextVal, cur.g * 0.975);

      gl_FragColor = vec4(nextVal, trail, potential, 1.0);
    }
  `,
});

const displayMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: rtA.texture },
    uTime: { value: 0 },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform float uTime;

    void main() {
      // Zoom onto the central region of the field so the organisms carry the frame.
      vec2 suv = (vUv - 0.5) * 0.45 + 0.5;
      vec4 st = texture2D(uState, suv);
      float d = st.r;
      float trail = st.g;
      float pot = st.b;

      vec3 abyss = vec3(0.016, 0.032, 0.082);
      vec3 deepIndigo = vec3(0.08, 0.15, 0.42);
      vec3 cyan = vec3(0.18, 0.78, 0.95);
      vec3 coreGlow = vec3(0.84, 0.98, 1.0);
      vec3 violetHalo = vec3(0.45, 0.24, 0.85);

      vec3 col = abyss;
      col += violetHalo * pow(trail, 1.8) * 0.7;
      col = mix(col, deepIndigo, smoothstep(0.01, 0.16, d));
      col = mix(col, cyan, smoothstep(0.10, 0.50, d));
      col = mix(col, coreGlow, smoothstep(0.45, 0.90, d));
      col += vec3(0.12, 0.45, 0.72) * smoothstep(0.05, 0.35, pot) * 0.4;

      // Subtle shimmer along organism membrane.
      float rim = smoothstep(0.12, 0.38, d) * (1.0 - smoothstep(0.38, 0.72, d));
      col += vec3(0.42, 0.92, 1.0) * rim * (0.25 + 0.1 * sin(uTime * 2.0 + vUv.x * 8.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const simScene = new THREE.Scene();
simScene.add(new THREE.Mesh(quadGeo, simMat));

const displayScene = new THREE.Scene();
displayScene.add(new THREE.Mesh(quadGeo, displayMat));

const copyMat = new THREE.MeshBasicMaterial({ map: seedTex });
const copyScene = new THREE.Scene();
copyScene.add(new THREE.Mesh(quadGeo, copyMat));
renderer.setRenderTarget(rtA);
renderer.render(copyScene, orthoCam);
renderer.setRenderTarget(null);

function stepSim() {
  simMat.uniforms.uState.value = rtA.texture;
  renderer.setRenderTarget(rtB);
  renderer.render(simScene, orthoCam);
  renderer.setRenderTarget(null);
  const tmp = rtA;
  rtA = rtB;
  rtB = tmp;
}

// Warm up so organisms settle into smooth gliding rings before first frame.
for (let i = 0; i < 16; i++) stepSim();
displayMat.uniforms.uState.value = rtA.texture;
renderer.render(displayScene, orthoCam);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let accum = 0;
const stepInterval = 1000 / 24;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(200, now - lastTime);
  lastTime = now;
  accum += dt;

  while (accum >= stepInterval) {
    stepSim();
    accum -= stepInterval;
  }
  displayMat.uniforms.uState.value = rtA.texture;
  displayMat.uniforms.uTime.value = now * 0.001;
  renderer.render(displayScene, orthoCam);
}
requestAnimationFrame(animate);
