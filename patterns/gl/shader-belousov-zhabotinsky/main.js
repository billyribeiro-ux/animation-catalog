/**
 * Belousov-Zhabotinsky spiral chemical waves in a ping-pong FBO.
 * RGB channels store the three cyclic reagent concentrations (A, B, C).
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_W = 256; // horizontal grid resolution
const SIM_H = 144; // vertical grid resolution
const ALPHA = 1.2; // A-B reaction coupling
const BETA = 1.0; // B-C reaction coupling
const GAMMA = 1.0; // C-A reaction coupling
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

// Seed with deterministic pseudo-random reagent concentrations so spirals nucleate everywhere.
const initData = new Uint8Array(SIM_W * SIM_H * 4);
let seed = 4201;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < SIM_W * SIM_H * 4; i += 4) {
  initData[i] = Math.floor(nextRand() * 255);
  initData[i + 1] = Math.floor(nextRand() * 255);
  initData[i + 2] = Math.floor(nextRand() * 255);
  initData[i + 3] = 255;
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
    uRates: { value: new THREE.Vector3(ALPHA, BETA, GAMMA) },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform vec3 uRates;

    void main() {
      vec3 avg = vec3(0.0);
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          avg += texture2D(uState, vUv + vec2(float(i), float(j)) * uTexel).rgb;
        }
      }
      avg /= 9.0;

      float a = avg.r;
      float b = avg.g;
      float c = avg.b;

      float na = clamp(a + a * (uRates.x * b - uRates.z * c), 0.0, 1.0);
      float nb = clamp(b + b * (uRates.y * c - uRates.x * a), 0.0, 1.0);
      float nc = clamp(c + c * (uRates.z * a - uRates.y * b), 0.0, 1.0);

      gl_FragColor = vec4(na, nb, nc, 1.0);
    }
  `,
});

const displayMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: rtA.texture },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;

    void main() {
      vec3 s = texture2D(uState, vUv).rgb;
      // Map the three cyclic reagent phases into a rich editorial palette.
      vec3 base = vec3(0.05, 0.04, 0.07);
      vec3 teal = vec3(0.08, 0.48, 0.56);
      vec3 coral = vec3(0.98, 0.42, 0.28);
      vec3 cream = vec3(0.98, 0.88, 0.74);

      vec3 col = base;
      col = mix(col, teal, smoothstep(0.15, 0.85, s.g));
      col = mix(col, coral, smoothstep(0.25, 0.88, s.r));
      col += cream * pow(s.r * s.b, 1.6) * 0.85;
      col += vec3(0.12, 0.22, 0.35) * s.b * 0.35;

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

// Warm up 60 steps so crisp spiral waves are already formed on frame 0.
for (let i = 0; i < 60; i++) stepSim();
displayMat.uniforms.uState.value = rtA.texture;
renderer.render(displayScene, orthoCam);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let accum = 0;
const stepInterval = 1000 / 28;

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
  renderer.render(displayScene, orthoCam);
}
requestAnimationFrame(animate);
