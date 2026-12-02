/**
 * Mandelbox. The classic escape-time fractal turned into a distance field: box fold, sphere
 * fold and a scale step, eleven iterations, and the running derivative becomes the distance.
 * Sphere tracing walks the camera ray into the surface; an orbit trap tints crevices iron
 * and outer faces bronze under a warm gallery key light.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.6; // fraction of the viewport rendered; CSS scales the canvas up
const TIME_OFFSET = 13.0; // seconds the orbit has already run when the page opens
const ORBIT_SPEED = 0.15; // radians per second the camera circles the form
// GLSL-side tunables live in the fragment shader below: SCALE, FUDGE, BOUND and FAR.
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

const float SCALE = 3.0;
const float FUDGE = 0.8;
const float BOUND = 2.05;
const float BAILOUT = 64.0;
const float FAR = 12.0;

float de(vec3 p, out float trap) {
  vec3 z = p;
  float dr = 1.0;
  trap = 1e9;
  for (int i = 0; i < 11; i++) {
    if (dot(z, z) > BAILOUT) break;
    z = clamp(z, vec3(-1.0), vec3(1.0)) * 2.0 - z;
    float r2 = dot(z, z);
    trap = min(trap, r2);
    if (r2 < 0.25) { z *= 4.0; dr *= 4.0; }
    else if (r2 < 1.0) { z /= r2; dr /= r2; }
    z = z * SCALE + p;
    dr = dr * abs(SCALE) + 1.0;
  }
  return length(z) / abs(dr);
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0016, -0.0016);
  float t;
  return normalize(
    e.xyy * de(p + e.xyy, t) + e.yyx * de(p + e.yyx, t) +
    e.yxy * de(p + e.yxy, t) + e.xxx * de(p + e.xxx, t));
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0;
  float sca = 1.0;
  for (int j = 0; j < 5; j++) {
    float h = 0.015 + 0.12 * float(j);
    float tr;
    float d = de(p + n * h, tr) * FUDGE;
    occ += (h - d) * sca;
    sca *= 0.82;
  }
  return clamp(1.0 - 1.7 * occ, 0.0, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  uv.x -= 0.32;
  float t = uTime;
  float ang = 0.7 + t * uSpin;
  float rad = 2.9 + 0.25 * sin(t * 0.1);
  vec3 ro = vec3(sin(ang) * rad, 0.75 + 0.35 * sin(t * 0.07), cos(ang) * rad);
  vec3 ta = vec3(0.0, 0.05, 0.0);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.15 * ww);

  vec3 bg = vec3(0.80, 0.75, 0.65) * (1.0 - 0.04 * dot(uv, uv));
  vec3 col = bg;

  float pixW = 1.2 / uRes.y;
  float march = 0.3;
  bool hit = false;
  float trap = 0.0;
  for (int i = 0; i < 72; i++) {
    vec3 p = ro + rd * march;
    float l = length(p);
    if (l > BOUND) { march += max(l - BOUND, 0.002); }
    else {
      float tr;
      float d = de(p, tr) * FUDGE;
      if (d < march * pixW + 0.0003) { hit = true; trap = tr; break; }
      march += d;
    }
    if (march > FAR) break;
  }

  if (hit) {
    vec3 p = ro + rd * march;
    vec3 n = calcNormal(p);
    float ao = calcAO(p, n);
    vec3 base = mix(vec3(0.10, 0.085, 0.075), vec3(0.50, 0.35, 0.21), smoothstep(0.0, 1.4, trap));
    vec3 key = normalize(vec3(0.6, 0.78, 0.35));
    float dif = clamp(dot(n, key), 0.0, 1.0);
    float sky = clamp(0.5 + 0.5 * n.y, 0.0, 1.0);
    float bou = clamp(0.4 - 0.5 * n.y, 0.0, 1.0);
    vec3 lin = vec3(1.0, 0.85, 0.66) * 2.0 * dif;
    lin += vec3(0.58, 0.63, 0.72) * 0.95 * sky;
    lin += vec3(0.90, 0.85, 0.76) * 0.35 * bou;
    vec3 m = base * lin * ao;
    m += vec3(1.0, 0.88, 0.72) * pow(max(dot(n, normalize(key - rd)), 0.0), 30.0) * 0.22 * dif;
    float fog = 1.0 - exp(-0.028 * march * march);
    col = mix(m, bg, clamp(fog, 0.0, 1.0));
  }

  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
  col *= 1.0 - 0.24 * dot(uv * 0.55, uv * 0.55);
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
    const deg = Math.round(((seconds * ORBIT_SPEED * 180) / Math.PI) % 360);
    readout.textContent = `${String(deg).padStart(3, '0')}°`;
  }
  renderer.render(scene, camera);
});
