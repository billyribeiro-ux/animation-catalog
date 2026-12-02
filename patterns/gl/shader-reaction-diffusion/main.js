/**
 * Gray–Scott reaction–diffusion on ping-ponged half-float render targets.
 *
 * Two chemicals u and v live in a 768×432 state texture. Each step spreads them with a
 * 3×3 Laplacian and reacts them against each other; feed and kill rates vary across the
 * sheet so different pattern regimes grow in different regions. A drip re-seeds the field
 * every so often (and wherever the pointer moves) so the system never settles. The display
 * pass maps v to ink on paper and embosses it with the gradient of the field.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_W = 768;          // state texture width
const SIM_H = 432;          // state texture height
const DU = 0.2097;          // diffusion rate of u
const DV = 0.105;           // diffusion rate of v
const FEED = [0.035, 0.0545]; // feed rate, left → right of the sheet
const KILL = [0.058, 0.062];  // kill rate, bottom → top of the sheet
const STEPS_PER_SECOND = 30;  // simulation steps per real second
const MAX_STEPS = 4;          // steps run per frame at most
const WARM_STEPS = 18;        // steps pre-run at load so the first frame already has pattern
const DRIP_EVERY = 0.5;       // seconds between ambient drips
const DRIP_RADIUS = 0.0015;   // drip gaussian radius, in squared-uv units
const SEEDS = 42;             // starter patches baked into the initial state
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const camera = new THREE.Camera();
const scene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
quad.frustumCulled = false;
scene.add(quad);

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const simMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPrev;
    uniform vec2 uTexel;
    uniform vec2 uFeed;
    uniform vec2 uKill;
    void main() {
      vec4 c = texture2D(uPrev, vUv);
      float u = c.x;
      float v = c.y;
      vec2 n1 = texture2D(uPrev, vUv + vec2(-uTexel.x, -uTexel.y)).xy;
      vec2 n2 = texture2D(uPrev, vUv + vec2(0.0, -uTexel.y)).xy;
      vec2 n3 = texture2D(uPrev, vUv + vec2(uTexel.x, -uTexel.y)).xy;
      vec2 n4 = texture2D(uPrev, vUv + vec2(-uTexel.x, 0.0)).xy;
      vec2 n6 = texture2D(uPrev, vUv + vec2(uTexel.x, 0.0)).xy;
      vec2 n7 = texture2D(uPrev, vUv + vec2(-uTexel.x, uTexel.y)).xy;
      vec2 n8 = texture2D(uPrev, vUv + vec2(0.0, uTexel.y)).xy;
      vec2 n9 = texture2D(uPrev, vUv + vec2(uTexel.x, uTexel.y)).xy;
      vec2 lap = (n2 + n4 + n6 + n8) * 0.2 + (n1 + n3 + n7 + n9) * 0.05 - c.xy;
      float feed = mix(uFeed.x, uFeed.y, vUv.x);
      float kill = mix(uKill.x, uKill.y, vUv.y);
      float reaction = u * v * v;
      float nu = clamp(u + (DU_PLACEHOLDER * lap.x - reaction + feed * (1.0 - u)), 0.0, 1.0);
      float nv = clamp(v + (DV_PLACEHOLDER * lap.y + reaction - (feed + kill) * v), 0.0, 1.0);
      gl_FragColor = vec4(nu, nv, 0.0, 1.0);
    }
  `,
  uniforms: {
    uPrev: { value: null },
    uTexel: { value: new THREE.Vector2(1 / SIM_W, 1 / SIM_H) },
    uFeed: { value: new THREE.Vector2(FEED[0], FEED[1]) },
    uKill: { value: new THREE.Vector2(KILL[0], KILL[1]) },
  },
});
// Bake the diffusion constants into the shader source.
simMat.fragmentShader = simMat.fragmentShader
  .replace('DU_PLACEHOLDER', DU.toFixed(5))
  .replace('DV_PLACEHOLDER', DV.toFixed(5));

const dripMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPrev;
    uniform vec2 uPoint;
    uniform float uRadius;
    uniform float uAspect;
    void main() {
      vec4 c = texture2D(uPrev, vUv);
      vec2 d = vUv - uPoint;
      d.x *= uAspect;
      float g = exp(-dot(d, d) / uRadius);
      float u = clamp(c.x - g * 0.25, 0.0, 1.0);
      float v = min(c.y + g * 0.7, 1.0);
      gl_FragColor = vec4(u, v, 0.0, 1.0);
    }
  `,
  uniforms: {
    uPrev: { value: null },
    uPoint: { value: new THREE.Vector2(0.5, 0.5) },
    uRadius: { value: DRIP_RADIUS },
    uAspect: { value: window.innerWidth / window.innerHeight },
  },
});

const displayMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uField;
    uniform vec2 uTexel;
    uniform vec2 uRes;
    void main() {
      float v = texture2D(uField, vUv).y;
      float gx = texture2D(uField, vUv + vec2(uTexel.x, 0.0)).y - texture2D(uField, vUv - vec2(uTexel.x, 0.0)).y;
      float gy = texture2D(uField, vUv + vec2(0.0, uTexel.y)).y - texture2D(uField, vUv - vec2(0.0, uTexel.y)).y;
      float m = smoothstep(0.06, 0.52, v);
      vec3 paper = vec3(0.937, 0.913, 0.862);
      vec3 ink = vec3(0.128, 0.121, 0.148);
      vec3 col = mix(paper, ink, m);
      float emboss = (gx - gy) * 0.5;
      col *= 1.0 + emboss * 1.4 * m;
      col = mix(col, vec3(0.72, 0.25, 0.15), smoothstep(0.42, 0.95, v) * 0.32);
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      col += (grain - 0.5) * 0.015;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
  uniforms: {
    uField: { value: null },
    uTexel: { value: new THREE.Vector2(1 / SIM_W, 1 / SIM_H) },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
});

// Initial state: u = 1 everywhere, v seeded in a few small patches.
const data = new Float32Array(SIM_W * SIM_H * 4);
for (let i = 0; i < SIM_W * SIM_H; i++) data[i * 4] = 1.0;
let seed = 9;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let k = 0; k < SEEDS; k++) {
  const cx = Math.floor(60 + random() * (SIM_W - 120));
  const cy = Math.floor(40 + random() * (SIM_H - 80));
  const w = 2 + Math.floor(random() * 2);
  const hh = 2 + Math.floor(random() * 2);
  for (let y = cy; y < cy + hh; y++) {
    for (let x = cx; x < cx + w; x++) {
      const i = (y * SIM_W + x) * 4;
      data[i] = 0.25;
      data[i + 1] = 0.9;
    }
  }
}
const initTex = new THREE.DataTexture(data, SIM_W, SIM_H, THREE.RGBAFormat, THREE.FloatType);
initTex.needsUpdate = true;

const copyMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uImage;
    void main() {
      gl_FragColor = texture2D(uImage, vUv);
    }
  `,
  uniforms: { uImage: { value: initTex } },
});

const rtOpts = {
  wrapS: THREE.ClampToEdgeWrapping,
  wrapT: THREE.ClampToEdgeWrapping,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
  type: THREE.HalfFloatType,
  depthBuffer: false,
};
let read = new THREE.WebGLRenderTarget(SIM_W, SIM_H, rtOpts);
let write = new THREE.WebGLRenderTarget(SIM_W, SIM_H, rtOpts);

function pass(material, target) {
  quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

function swap() {
  const t = read;
  read = write;
  write = t;
}

function step() {
  simMat.uniforms.uPrev.value = read.texture;
  pass(simMat, write);
  swap();
}

function drip(x, y) {
  dripMat.uniforms.uPrev.value = read.texture;
  dripMat.uniforms.uPoint.value.set(x, y);
  pass(dripMat, write);
  swap();
}

// Copy the initial state into both targets, then warm the simulation up.
pass(copyMat, read);
pass(copyMat, write);
for (let i = 0; i < WARM_STEPS; i++) {
  if (i % 3 === 0) drip(0.2 + random() * 0.6, 0.25 + random() * 0.5);
  step();
}

let last = 0;
let owed = 0;
let nextDrip = 700;
renderer.setAnimationLoop((ms) => {
  const dt = Math.min((ms - last) / 1000, 0.12);
  last = ms;
  if (ms > nextDrip) {
    drip(0.2 + Math.random() * 0.6, 0.25 + Math.random() * 0.5);
    nextDrip = ms + DRIP_EVERY * 1000;
  }
  owed = Math.min(owed + dt * STEPS_PER_SECOND, MAX_STEPS);
  const steps = Math.floor(owed);
  owed -= steps;
  for (let i = 0; i < steps; i++) step();
  displayMat.uniforms.uField.value = read.texture;
  pass(displayMat, null);
});

let lastPointer = 0;
window.addEventListener('pointermove', (e) => {
  const now = performance.now();
  if (now - lastPointer < 60) return;
  lastPointer = now;
  drip(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  dripMat.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  displayMat.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});
