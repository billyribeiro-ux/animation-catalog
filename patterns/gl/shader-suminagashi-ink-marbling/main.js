/**
 * Suminagashi ink marbling. Two ink drops sit on virtual water; each paints concentric
 * alternating rings that expand slowly outward. A domain-warp field of two drifting fbm
 * layers — the "wind" — combs the ring edges into wavy, branching suminagashi lines,
 * with thick and thin bands alternating, ink pooling darkened at edges, and paper fibre
 * grain on top. Everything is a pure function of time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_SPEED = 0.02; // world units per second the rings expand
const RING_FREQ = 9.0;   // bands per world unit
const WARP_AMP = 0.17;   // how far the wind pushes the ring edges
const DRIFT = 0.05;      // drift speed of the wind field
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

const float RING_SPEED = ${'0.02'};
const float RING_FREQ = ${'9.0'};
const float WARP_AMP = ${'0.17'};
const float DRIFT = ${'0.05'};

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

vec2 windWarp(vec2 p) {
  float t = uTime;
  float a = fbm(p * 1.35 + vec2(t * DRIFT, -t * DRIFT * 0.7));
  float b = fbm(p * 2.8 + vec2(4.7 - t * DRIFT * 0.6, 1.3 + t * DRIFT * 0.9));
  return (vec2(a, b) - 0.5) * (WARP_AMP * 2.0) * vec2(1.2, 0.85);
}

// Band coordinate and colours for one drop centre.
float rings(vec2 p, vec2 c, float seed, out vec3 ink) {
  vec2 dvec = (p - c) * vec2(1.0, 1.14);
  float d = length(dvec);
  float w = dot(windWarp(p + c * 0.31), vec2(0.82, 0.57));
  float x = (d + w + seed + uTime * RING_SPEED) * RING_FREQ;
  float k = floor(x);
  float f = fract(x);
  float duty = mix(0.42, 0.62, mod(k, 2.0));      // thick and thin rings alternate
  float halfW = duty * 0.5;
  float band = 1.0 - smoothstep(halfW - 0.02, halfW + 0.12, abs(f - 0.5));
  float m = mod(k, 7.0);
  ink = vec3(0.121, 0.145, 0.196);                // sumi black
  if (m < 0.5) ink = vec3(0.184, 0.278, 0.451);   // indigo
  if (abs(m - 3.0) < 0.25) ink = vec3(0.478, 0.529, 0.596); // slate wash
  float fade = 1.0 - smoothstep(1.1, 1.45, d);
  return band * fade;
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  vec3 col = vec3(0.949, 0.925, 0.874);           // paper
  vec3 ink;
  float b1 = rings(p, vec2(-0.42, 0.16), 0.0, ink);
  col = mix(col, ink * (0.86 + 0.28 * fbm(p * 6.5 + 3.1)), b1);
  float b2 = rings(p, vec2(0.46, -0.2), 0.37, ink);
  col = mix(col, ink * (0.86 + 0.28 * fbm(p * 6.5 + 7.9)), b2);
  col = mix(col, vec3(0.121, 0.145, 0.196), 1.0 - smoothstep(0.012, 0.03, length(p - vec2(-0.42, 0.16))));
  col = mix(col, vec3(0.121, 0.145, 0.196), 1.0 - smoothstep(0.01, 0.026, length(p - vec2(0.46, -0.2))));
  col *= 0.965 + 0.05 * fbm(p * 3.7 + 11.0);      // paper mottle
  col *= 0.985 + 0.025 * vnoise(p * vec2(180.0, 26.0)); // fibre grain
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
