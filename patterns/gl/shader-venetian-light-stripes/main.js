/**
 * Venetian light stripes. Hard afternoon sun projects through swaying blinds onto a
 * plaster wall: the slat angle breathes slowly, each stripe sways with its own phase,
 * the whole pattern slides as the sun moves, and the gap between slats widens and
 * narrows. The wall itself is fbm plaster with fibre grain and a framed print; light
 * bands go warm, shadow bands go cool, and dust motes drift inside the lit patch.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_PERIOD = 0.3;  // world units between slats
const SLAT_BASE = -0.3;   // base slant of the light, radians
const SLAT_SWAY = 0.05;   // how far the slat angle breathes, radians
const DRIFT = 0.045;      // how fast the whole shadow slides, world units per second
const PENUMBRA = 0.013;   // softness of the sun edge, world units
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

const float SLAT_PERIOD = ${'0.3'};
const float SLAT_BASE = ${'-0.3'};
const float SLAT_SWAY = ${'0.05'};
const float DRIFT = ${'0.045'};
const float PENUMBRA = ${'0.013'};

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

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);

  // plaster wall
  float blotch = fbm(p * vec2(2.2, 4.5) + 7.3);
  vec3 wall = mix(vec3(0.898, 0.847, 0.769), vec3(0.843, 0.776, 0.671), blotch);
  wall *= 0.96 + 0.07 * fbm(p * 9.0 + 2.0);
  wall *= 0.985 + 0.02 * vnoise(p * vec2(90.0, 14.0));

  // a framed print hanging on the wall
  vec2 fp = p - vec2(0.52, 0.3);
  float inFrame = step(abs(fp.x), 0.27) * step(abs(fp.y), 0.34);
  float inner = step(abs(fp.x), 0.235) * step(abs(fp.y), 0.305);
  vec3 art = mix(vec3(0.655, 0.627, 0.541), vec3(0.537, 0.506, 0.431), fbm(fp * 3.0 + 2.0));
  wall = mix(wall, vec3(0.478, 0.352, 0.243), inFrame * (1.0 - inner));
  wall = mix(wall, art, inner);

  // sunlight through swaying blinds
  float slant = SLAT_BASE + SLAT_SWAY * sin(uTime * 0.31);
  vec2 q = rotM(slant) * p;
  float u = q.x + uTime * DRIFT + 0.02 * sin(uTime * 0.5 + q.y * 2.6);
  float fpos = mod(u, SLAT_PERIOD) - SLAT_PERIOD * 0.5;
  float gap = 0.105 + 0.03 * sin(uTime * 0.24 + q.y * 0.8);
  float lightMask = 1.0 - smoothstep(gap - PENUMBRA, gap, abs(fpos));
  float sunPatch = (1.0 - smoothstep(0.85, 1.5, abs(dot(q, vec2(1.0, 0.18)) - 0.15)))
    * (1.0 - smoothstep(0.55, 1.1, abs(q.y + 0.15)));
  float sunI = 0.9 + 0.1 * sin(uTime * 0.21);
  vec3 shadowCol = wall * vec3(0.52, 0.55, 0.62);
  vec3 lightCol = wall * vec3(1.14, 1.06, 0.9) * sunI;
  vec3 col = mix(shadowCol, lightCol, lightMask * (0.35 + 0.65 * sunPatch));

  // dust motes drifting inside the lit patch
  float sp = hash(floor(p * 160.0) + floor(uTime * 3.0));
  col += vec3(1.0, 0.95, 0.85) * step(0.9975, sp) * sunPatch * 0.5;

  vec2 fromC = vUv - 0.5;
  col *= 1.0 - 0.14 * dot(fromC, fromC);
  gl_FragColor = vec4(col, 1.0);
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
