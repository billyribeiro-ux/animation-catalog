/**
 * Arches. An infinite sandstone arcade from domain repetition: space folds to a three-metre
 * bay, columns sit on the bay corners, and two families of half-torus ribs spring over the
 * nave and along each colonnade. The camera walks the axis on its own under a low sun with
 * a soft-shadow march, and warm haze swallows the distance.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.5; // fraction of the viewport rendered; CSS scales the canvas up
const TIME_OFFSET = 30.0; // seconds the walk has already run when the page opens
const TRAVEL_SPEED = 0.55; // metres per second the camera advances along the axis
// GLSL-side tunables live in the fragment shader below: BAY, HALF_W, SPRING, RADIUS, TUBE
// and HAZE.
// ---------------------------------------------------------------------------------------------

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uRes;
uniform float uTravel;

const float BAY = 3.0;
const float HALF_W = 1.5;
const float SPRING = 3.04;
const float RADIUS = 1.5;
const float TUBE = 0.20;
const float FAR = 30.0;
const vec3 HAZE = vec3(0.95, 0.85, 0.70);

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float map(vec3 p) {
  float d = p.y;
  vec2 q = p.xz - BAY * floor(p.xz / BAY + 0.5);
  vec2 aq = abs(q);
  vec3 cp = vec3(aq.x - HALF_W, p.y - 1.55, aq.y - HALF_W);
  float col = sdBox(cp, vec3(0.30, 1.55, 0.30));
  col = min(col, sdBox(vec3(cp.x, p.y - 3.16, cp.z), vec3(0.46, 0.13, 0.46)));
  vec2 u1 = vec2(length(vec2(q.x, max(p.y - SPRING, 0.0))) - RADIUS, aq.y - HALF_W);
  float rib1 = length(u1) - TUBE;
  vec2 u2 = vec2(length(vec2(q.y, max(p.y - SPRING, 0.0))) - RADIUS, aq.x - HALF_W);
  float rib2 = length(u2) - TUBE;
  return min(d, min(col, min(rib1, rib2)));
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.004, -0.004);
  return normalize(
    e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) +
    e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

float shadow(vec3 ro, vec3 rd) {
  float res = 1.0;
  float t = 0.08;
  for (int i = 0; i < 20; i++) {
    float h = map(ro + rd * t);
    res = min(res, 10.0 * h / t);
    t += clamp(h, 0.1, 0.9);
    if (res < 0.02 || t > 12.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0;
  float sca = 1.0;
  for (int j = 0; j < 4; j++) {
    float h = 0.03 + 0.14 * float(j);
    float d = map(p + n * h);
    occ += (h - d) * sca;
    sca *= 0.8;
  }
  return clamp(1.0 - 1.5 * occ, 0.0, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float t = uTime;
  vec3 ro = vec3(0.24 * sin(t * 0.27), 1.52 + 0.05 * sin(t * 0.45), t * uTravel + 4.0);
  vec3 ta = vec3(0.5 * sin(t * 0.27) - 0.15, 2.0 + 0.1 * sin(t * 0.2), ro.z + 5.5);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.15 * ww);

  vec3 sun = normalize(vec3(-0.42, 0.72, 0.30));

  float skyH = clamp(rd.y, 0.0, 1.0);
  vec3 sky = mix(HAZE, vec3(0.44, 0.62, 0.78), pow(skyH, 0.65));
  sky += vec3(1.0, 0.85, 0.6) * pow(max(dot(rd, sun), 0.0), 90.0) * 0.9;
  sky += vec3(1.0, 0.9, 0.7) * pow(max(dot(rd, sun), 0.0), 8.0) * 0.12;

  float pixW = 1.6 / uRes.y;
  float march = 0.05;
  bool hit = false;
  for (int i = 0; i < 56; i++) {
    vec3 p = ro + rd * march;
    float d = map(p);
    if (d < march * pixW + 0.0008) { hit = true; break; }
    march += d;
    if (march > FAR) break;
  }

  vec3 col = sky;
  if (hit) {
    vec3 p = ro + rd * march;
    vec3 n = calcNormal(p);
    float ao = calcAO(p, n);
    float sh = shadow(p + n * 0.02, sun);
    float dif = clamp(dot(n, sun), 0.0, 1.0) * sh;
    float skyL = clamp(0.55 + 0.45 * n.y, 0.0, 1.0);
    float bou = clamp(0.35 - 0.45 * n.y, 0.0, 1.0);
    vec3 base = vec3(0.76, 0.63, 0.47);
    if (p.y < 0.01) {
      vec2 g = abs(fract(p.xz * 0.5) - 0.5);
      float joint = smoothstep(0.47, 0.5, max(g.x, g.y));
      base = mix(vec3(0.72, 0.60, 0.45), vec3(0.52, 0.42, 0.32), joint * 0.7);
    }
    vec3 lin = vec3(1.0, 0.82, 0.6) * 1.5 * dif;
    lin += vec3(0.55, 0.65, 0.8) * 0.55 * skyL;
    lin += vec3(0.85, 0.6, 0.4) * 0.3 * bou;
    vec3 m = base * lin * ao;
    float fog = 1.0 - exp(-march * 0.075);
    col = mix(m, sky, clamp(fog, 0.0, 1.0));
  }

  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
  col *= 1.0 - 0.22 * dot(uv * 0.5, uv * 0.5);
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
  uTravel: { value: TRAVEL_SPEED },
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
    readout.textContent = `${((seconds * TRAVEL_SPEED) % 998).toFixed(1).padStart(5, '0')} m`;
  }
  renderer.render(scene, camera);
});
