/**
 * Kaleidoscopic IFS — a Menger sponge. Each round folds space with a modulo repetition and
 * subtracts a cross from the running solid, so holes open inside holes at every scale; the
 * distance field is exact enough to sphere-trace in 64 steps. The whole solid tumbles on a
 * tilted axis while the camera circles it, and an orbit trap colours deep folds jade and
 * outer shells brass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.55; // fraction of the viewport rendered; CSS scales the canvas up
const TIME_OFFSET = 8.0; // seconds the orbit has already run when the page opens
const ORBIT_SPEED = 0.13; // radians per second the camera circles the fractal
const TUMBLE_SPEED = 0.16; // radians per second the solid rotates about its tilted axis
// GLSL-side tunables live in the fragment shader below: LEVELS, REPEAT, FUDGE, BOUND, FAR.
// ---------------------------------------------------------------------------------------------

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uRes;
uniform float uSpin;
uniform float uTumble;

const float LEVELS = 4.0;
const float REPEAT = 3.0;
const float FUDGE = 0.9;
const float BOUND = 1.75;
const float FAR = 10.0;

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float de(vec3 p, out float trap) {
  p.xz = rot(uTime * uTumble) * p.xz;
  p.xy = rot(0.38) * p.xy;
  float d = sdBox(p, vec3(1.0));
  float s = 1.0;
  trap = 1e9;
  for (int m = 0; m < 4; m++) {
    vec3 a = mod(p * s, REPEAT) - 1.0;
    s *= REPEAT;
    trap = min(trap, dot(a, a));
    vec3 r = abs(1.0 - REPEAT * abs(a));
    float da = max(r.x, r.y);
    float db = max(r.y, r.z);
    float dc = max(r.z, r.x);
    float c = (min(da, min(db, dc)) - 1.0) / s;
    d = max(d, c);
  }
  return d * FUDGE;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0013, -0.0013);
  float t;
  return normalize(
    e.xyy * de(p + e.xyy, t) + e.yyx * de(p + e.yyx, t) +
    e.yxy * de(p + e.yxy, t) + e.xxx * de(p + e.xxx, t));
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0;
  float sca = 1.0;
  for (int j = 0; j < 5; j++) {
    float h = 0.012 + 0.1 * float(j);
    float tr;
    float d = de(p + n * h, tr);
    occ += (h - d) * sca;
    sca *= 0.82;
  }
  return clamp(1.0 - 1.8 * occ, 0.0, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  uv.x -= 0.28;
  uv.y += 0.12;
  float t = uTime;
  float ang = 0.7 + t * uSpin;
  float rad = 2.35 + 0.2 * sin(t * 0.09);
  vec3 ro = vec3(sin(ang) * rad, 0.8 + 0.25 * sin(t * 0.11), cos(ang) * rad);
  vec3 ta = vec3(0.0, 0.12, 0.0);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.05 * ww);

  vec3 bg = vec3(0.075, 0.14, 0.16) * (1.0 + 0.4 * uv.y);
  vec3 col = bg;

  float pixW = 1.6 / uRes.y;
  float march = 0.2;
  bool hit = false;
  float trap = 0.0;
  for (int i = 0; i < 64; i++) {
    vec3 p = ro + rd * march;
    float l = length(p);
    if (l > BOUND) { march += max(l - BOUND, 0.002); }
    else {
      float tr;
      float d = de(p, tr);
      if (d < march * pixW + 0.0005) { hit = true; trap = tr; break; }
      march += d;
    }
    if (march > FAR) break;
  }

  if (hit) {
    vec3 p = ro + rd * march;
    vec3 n = calcNormal(p);
    float ao = calcAO(p, n);
    vec3 base = mix(vec3(0.10, 0.40, 0.32), vec3(0.95, 0.78, 0.42), smoothstep(0.0, 2.4, trap));
    vec3 key = normalize(vec3(0.5, 0.8, 0.4));
    float dif = clamp(dot(n, key), 0.0, 1.0);
    float sky = clamp(0.5 + 0.5 * n.y, 0.0, 1.0);
    float bou = clamp(0.35 - 0.45 * n.y, 0.0, 1.0);
    vec3 lin = vec3(1.0, 0.9, 0.72) * 2.2 * dif;
    lin += vec3(0.30, 0.50, 0.55) * 1.2 * sky;
    lin += vec3(0.85, 0.65, 0.30) * 0.25 * bou;
    vec3 m = base * lin * ao;
    m += vec3(1.0, 0.92, 0.75) * pow(max(dot(n, normalize(key - rd)), 0.0), 26.0) * 0.3 * dif;
    float fog = 1.0 - exp(-0.045 * march * march);
    col = mix(m, bg, clamp(fog, 0.0, 1.0));
  }

  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
  col *= 1.0 - 0.26 * dot(uv * 0.55, uv * 0.55);
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uSpin: { value: ORBIT_SPEED },
  uTumble: { value: TUMBLE_SPEED },
};
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, depthTest: false, depthWrite: false })
);
quad.frustumCulled = false;
scene.add(quad);

function layout() {
  const w = Math.max(2, Math.round(window.innerWidth * RENDER_SCALE));
  const h = Math.max(2, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
}
layout();
window.addEventListener('resize', layout);

renderer.setAnimationLoop(() => {
  const seconds = performance.now() / 1000 + TIME_OFFSET;
  uniforms.uTime.value = seconds;
  if (readout) {
    const deg = Math.round(((seconds * TUMBLE_SPEED * 180) / Math.PI) % 360);
    readout.textContent = `${String(deg).padStart(3, '0')}°`;
  }
  renderer.render(scene, camera);
});
