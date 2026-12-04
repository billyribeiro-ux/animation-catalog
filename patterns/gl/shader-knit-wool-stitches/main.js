/**
 * Knit wool stitches. The fabric is a grid of knitted V stitches drawn in a fragment
 * shader: each cell holds two capsule "legs" of yarn with a rounded cross-section, a
 * sinusoidal twist along the strand, per-stitch value jitter, fbm wool fuzz and a dark
 * crevice backing. Rows drift slowly upward like cloth feeding off a loom, with a faint
 * sideways sway so the cloth breathes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STITCH_W = 0.155;  // width of one stitch, world units
const STITCH_H = 0.195;  // height of one stitch row, world units
const SCROLL = 0.05;     // how fast the rows scroll upward
const ACCENT_EVERY = 6;  // one accent row in every n rows
const ACCENT_ROW = 4;    // which row of the cycle takes the accent colour
const FUZZ = 0.4;        // amount of wool fuzz noise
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

const float STITCH_W = ${'0.155'};
const float STITCH_H = ${'0.195'};
const float SCROLL = ${'0.05'};
const float ACCENT_EVERY = ${'6.0'};
const float ACCENT_ROW = ${'4.0'};
const float FUZZ = ${'0.4'};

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

float seg(vec2 q, vec2 a, vec2 b, out float along) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  along = h;
  return length(pa - ba * h);
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  p.x += 0.006 * sin(uTime * 0.7 + p.y * 2.4);   // the cloth breathes
  float rowF = (p.y + uTime * SCROLL) / STITCH_H;
  float row = floor(rowF);
  float colF = p.x / STITCH_W + mod(row, 2.0) * 0.5;
  float col = floor(colF);
  vec2 cell = vec2(fract(colF), fract(rowF));

  float hL;
  float hR;
  float dL = seg(cell, vec2(0.5, 0.1), vec2(0.22, 0.92), hL);
  float dR = seg(cell, vec2(0.5, 0.1), vec2(0.78, 0.92), hR);
  float d = min(dL, dR);
  float side = dL < dR ? 0.0 : 1.0;
  float s = dL < dR ? hL : hR;

  float hw = 0.24;
  float dn = min(d / hw, 1.0);
  float crossP = sqrt(max(0.0, 1.0 - dn * dn));
  float twist = 0.5 + 0.5 * sin(s * 24.0 + side * 2.1 + row * 1.7);
  float jitter = hash(vec2(row, col));
  float shade = (0.5 + 0.54 * crossP) * (0.7 + 0.36 * twist) * (0.9 + 0.18 * jitter);
  float mask = 1.0 - smoothstep(hw * 0.7, hw, d);

  float acc = 1.0 - step(0.5, abs(mod(row, ACCENT_EVERY) - ACCENT_ROW));
  vec3 oat = vec3(0.925, 0.85, 0.706);
  vec3 rose = vec3(0.8, 0.51, 0.455);
  vec3 yarn = mix(oat, rose, acc);
  float fz = fbm(cell * 9.0 + vec2(row * 3.1, col * 1.7)) - 0.5;
  vec3 backing = vec3(0.388, 0.306, 0.216) * (0.85 + 0.3 * jitter);
  vec3 colOut = mix(backing, yarn * shade, mask);
  colOut += vec3(0.05) * fz * FUZZ * (0.35 + 0.65 * mask);
  colOut *= 0.96 + 0.08 * (0.5 - p.y * 0.5);
  vec2 fromC = vUv - 0.5;
  colOut *= 1.0 - 0.16 * dot(fromC, fromC);
  gl_FragColor = vec4(colOut, 1.0);
}
`;

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
