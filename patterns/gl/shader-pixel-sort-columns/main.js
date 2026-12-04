/**
 * Pixel sort columns. A vivid violet-to-gold gradient scene is continuously sorted per
 * column: each of 140 columns has its own phase, and when its burst rises a sort line
 * compresses the column's luminance field — pixels above the line stretch hard toward
 * it, pixels below stretch up more gently — so the gradient streaks into vertical
 * glitch curtains, with an RGB split on the sorted area and occasional tear bands.
 * Bursting columns pulse on and off, so sorting sweeps across the screen over time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 140;        // independent columns across the width
const BURST_RATE = 0.5;  // how fast each column pulses its sort on and off
const LINE_DRIFT = 0.23; // drift of each column's sort line
const STRETCH_UP = 5.0;  // compression exponent above the sort line
const STRETCH_DN = 3.2;  // compression exponent below it
const CHROMA = 0.012;    // rgb split on sorted streaks
// ---------------------------------------------------------------------------------------------

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = `
varying vec2 vUv;
uniform float uTime;
uniform vec2 uRes;

const float COLS = ${'140.0'};
const float BURST_RATE = ${'0.5'};
const float LINE_DRIFT = ${'0.23'};
const float STRETCH_UP = ${'5.0'};
const float STRETCH_DN = ${'3.2'};
const float CHROMA = ${'0.012'};

float hash(vec2 q) {
  return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
}
float vnoise(vec2 q) {
  vec2 i = floor(q);
  vec2 f = fract(q);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 q) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(q);
    q = q * 2.03 + 11.7;
    amp *= 0.5;
  }
  return v;
}

// the vivid scene the sorter eats
vec3 src(vec2 uv) {
  float m = fbm(vec2(uv.x * 3.0, uv.y * 2.0 - uTime * 0.03) + 4.2);
  float g = clamp(1.0 - uv.y + (m - 0.5) * 0.4, 0.0, 1.0);
  vec3 c = mix(vec3(0.1, 0.05, 0.24), vec3(0.55, 0.1, 0.45), smoothstep(0.0, 0.35, g));
  c = mix(c, vec3(0.9, 0.35, 0.2), smoothstep(0.35, 0.65, g));
  c = mix(c, vec3(1.0, 0.8, 0.3), smoothstep(0.65, 1.0, g));
  return c;
}

void main() {
  vec2 uv = vUv;
  float colSeed = hash(vec2(floor(uv.x * COLS), 3.0));
  float phase = colSeed * 40.0;
  float burst = smoothstep(0.35, 0.8, 0.5 + 0.5 * sin(uTime * BURST_RATE + phase));
  burst *= step(0.25, colSeed);   // a quarter of the columns stay clean
  float lineP = 0.3 + 0.35 * (0.5 + 0.5 * sin(uTime * LINE_DRIFT + phase * 0.7));
  float d = uv.y - lineP;
  float dUp = max(d, 0.0);
  float dDn = max(-d, 0.0);
  float yS = lineP + pow(dUp, mix(1.0, STRETCH_UP, burst)) - pow(dDn, mix(1.0, STRETCH_DN, burst));
  float tearRow = hash(vec2(floor(uv.y * 60.0), floor(uTime * 1.5)));
  float xS = uv.x
    + (hash(vec2(colSeed, floor(uTime * 2.0))) - 0.5) * 0.006 * burst
    + step(0.965, tearRow) * (hash(vec2(tearRow, 5.0)) - 0.5) * 0.05;
  yS = clamp(yS, 0.0, 1.0);
  xS = clamp(xS, 0.0, 1.0);
  vec3 col = src(vec2(xS, yS));
  float ca = CHROMA * burst * smoothstep(0.1, 0.5, abs(d));
  col.r = src(vec2(xS, clamp(yS + ca, 0.0, 1.0))).r;
  col.b = src(vec2(xS, clamp(yS - ca, 0.0, 1.0))).b;
  col *= 0.94 + 0.06 * sin(uv.y * uRes.y * 3.14159);
  col += (hash(gl_FragCoord.xy + fract(uTime * 5.0) * 71.0) - 0.5) * 0.02;
  vec2 fromC = vUv - 0.5;
  col *= 1.0 - 0.2 * dot(fromC, fromC);
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('.stage');
const sortEl = document.querySelector('[data-sort]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false })
  )
);

// Mirror of the shader's per-column burst, so the readout shows real coverage.
const burstAt = (t, seed) => {
  const s = 0.5 + 0.5 * Math.sin(t * BURST_RATE + seed * 40);
  const tt = Math.min(1, Math.max(0, (s - 0.35) / 0.45));
  return seed >= 0.25 ? tt * tt * (3 - 2 * tt) : 0;
};

let last = performance.now();
let frame = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  last = ms;
  uniforms.uTime.value = t;
  if (frame++ % 6 === 0) {
    let sum = 0;
    for (let i = 0; i < 24; i++) sum += burstAt(t, i / 24);
    sortEl.textContent = String(Math.round((sum / 24) * 100)).padStart(3, '0') + '%';
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
