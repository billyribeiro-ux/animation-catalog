/**
 * Tie-dye spiral bleed. A log-spiral of five dye bands is drawn in a fragment shader;
 * an fbm field wobbles the band boundaries so the dye fronts bleed into one another,
 * whitening into cotton near every edge. The whole canvas rotates slowly with the
 * fabric, dye densities mottle per band, and a fine weave plus slow fbm folds finish
 * the cloth.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ARMS = 5.0;   // spiral arms; must equal the dye count for a seamless wrap
const TWIST = 5.2;  // how tightly the spiral winds
const SPIN = 0.06;  // canvas rotation, radians per second
const BLEED = 0.6;  // how far dye fronts wobble into each other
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

const float ARMS = ${'5.0'};
const float TWIST = ${'5.2'};
const float SPIN = ${'0.06'};
const float BLEED = ${'0.6'};
const float TAU = 6.2831853;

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
mat2 rotM(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}
vec3 dye(float i) {
  if (i < 0.5) return vec3(0.839, 0.235, 0.549); // fuchsia
  if (i < 1.5) return vec3(0.949, 0.639, 0.235); // marigold
  if (i < 2.5) return vec3(0.122, 0.627, 0.549); // teal
  if (i < 3.5) return vec3(0.251, 0.325, 0.761); // ultramarine
  return vec3(0.894, 0.325, 0.18);               // vermilion
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  vec2 rp = rotM(uTime * SPIN) * p;
  float r = length(rp);
  float ang = atan(rp.y, rp.x + 1e-5);
  float spiral = (ang / TAU) * ARMS + log(r + 0.06) * TWIST / TAU + 6.0;
  float wob = (fbm(rp * 2.3 + vec2(uTime * 0.05, -uTime * 0.03)) - 0.5) * BLEED;
  float x = spiral + wob;
  float k = floor(x);
  float f = fract(x);
  vec3 dyc = dye(mod(k, 5.0));
  float bd = min(f, 1.0 - f);
  float halo = 1.0 - smoothstep(0.02, 0.26, bd);      // dye bleeds pale at the fronts
  vec3 col = mix(dyc, vec3(0.93, 0.9, 0.84), halo * 0.72);
  col *= 0.88 + 0.24 * fbm(rp * 5.0 + vec2(k * 3.1, 0.0)); // dye density mottles per band
  col *= 0.92 + 0.16 * fbm(rp * 1.1 + 2.0);           // slow folds in the cloth
  col *= 1.0 + 0.015 * (sin(rp.x * 160.0) + sin(rp.y * 160.0)); // fine weave
  vec2 fromC = vUv - 0.5;
  col *= 1.0 - 0.12 * dot(fromC, fromC);
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('.stage');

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

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
