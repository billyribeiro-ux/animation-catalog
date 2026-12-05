/**
 * Taffy stretch-fold-twist loop, raymarched. The candy mass is an SDF built from
 * a spine of seven spheres joined by rounded cones, generated inside the shader
 * from the clock: one loop walks it through four beats — pulled long and thin,
 * folded in half until the ends meet, flipped over itself around the long axis,
 * then gathered back with a soft wobble to the resting slab. Barber pole
 * striping is computed from the angle around the spine axis, so the twist reads
 * in the surface.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.32;         // internal render scale; CSS upscales the canvas (software-WebGL budget)
const PERIOD = 7.2;       // seconds per pull-fold-twist pass
const PULL_END = 0.3;     // cycle fraction when the pull finishes
const FOLD_END = 0.52;    // cycle fraction when the fold is closed
const TWIST_END = 0.74;   // cycle fraction when the flip-over finishes
const REST_LEN = 1.7;     // spine length of the resting slab
const PULL_LEN = 3.8;     // spine length at full pull
const REST_R = 0.52;      // slab radius at rest
const SAG = 0.16;         // gravity sag of the thin strand
// Shader consts: MAX_STEPS = 60, STEP_SCALE = 0.72. The spine is built in-shader.
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;

const int MAX_STEPS = 48;
const float STEP_SCALE = 0.85;
const float MAX_DIST = 24.0;
const float SURF = 0.004;
const float PI = 3.14159265;
const float TAU = 6.2831853;

const float PERIOD = 7.2;
const float PULL_END = 0.3;
const float FOLD_END = 0.52;
const float TWIST_END = 0.74;
const float REST_LEN = 1.7;
const float PULL_LEN = 3.8;
const float REST_R = 0.52;
const float SAG = 0.16;
const float BASE_Y = 0.98;

const vec3 KEY = vec3(-0.48, 0.82, 0.55);
const vec3 KEYC = vec3(1.0, 0.95, 0.9);
const vec3 FILLD = vec3(0.72, 0.4, 0.55);

vec4 spinePt(float s, float len, float theta, float twist, float sagW, float arcR) {
  float psi = -theta * 0.5 + theta * s;
  float x = arcR * sin(psi);
  float y = BASE_Y + arcR * (1.0 - cos(psi));
  y += SAG * sin(PI * s) * sagW * min(1.0, REST_LEN / len);
  float taper = 0.62 + 0.38 * sin(PI * s);
  float cosT = cos(twist);
  float sinT = sin(twist);
  float off = y - BASE_Y;
  return vec4(x, BASE_Y + off * cosT, off * sinT, REST_R * sqrt(REST_LEN / len) * taper);
}

vec4 gSpine[6];
float gShadowW = 1.2;

float easeInOut(float k) {
  return k * k * (3.0 - 2.0 * k);
}

void buildSpine() {
  float q = fract(uTime / PERIOD);
  float len;
  float theta;
  float twist;
  if (q < PULL_END) {
    len = mix(REST_LEN, PULL_LEN, easeInOut(q / PULL_END));
    theta = 0.0;
    twist = 0.0;
  } else if (q < FOLD_END) {
    len = PULL_LEN;
    theta = PI * easeInOut((q - PULL_END) / (FOLD_END - PULL_END));
    twist = 0.0;
  } else if (q < TWIST_END) {
    len = PULL_LEN;
    theta = PI;
    twist = PI * easeInOut((q - FOLD_END) / (TWIST_END - FOLD_END));
  } else {
    float k = (q - TWIST_END) / (1.0 - TWIST_END);
    float back = easeInOut(min(1.0, k * 1.4));
    float wobble = exp(-3.2 * k) * cos(k * 8.5) * 0.16;
    theta = PI * (1.0 - back) + PI * wobble;
    twist = PI * (1.0 - back);
    len = mix(PULL_LEN, REST_LEN, back);
  }

  float arcR = theta > 1e-4 ? len / theta : len;
  float sagW = 1.0 - smoothstep(0.2, 0.7, theta);
  float cosT = cos(twist);
  float sinT = sin(twist);
  gSpine[0] = spinePt(0.0, len, theta, twist, sagW, arcR);
  gSpine[1] = spinePt(0.2, len, theta, twist, sagW, arcR);
  gSpine[2] = spinePt(0.4, len, theta, twist, sagW, arcR);
  gSpine[3] = spinePt(0.6, len, theta, twist, sagW, arcR);
  gSpine[4] = spinePt(0.8, len, theta, twist, sagW, arcR);
  gSpine[5] = spinePt(1.0, len, theta, twist, sagW, arcR);
  gShadowW = 0.9 + 0.4 + 1.5 * (gSpine[5].x - gSpine[0].x) / PULL_LEN;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sminPoly(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float taffyDist(vec3 p, out vec3 nearest) {
  float d0 = sdCapsule(p, gSpine[0].xyz, gSpine[1].xyz, 0.5 * (gSpine[0].w + gSpine[1].w));
  float d1 = sdCapsule(p, gSpine[1].xyz, gSpine[2].xyz, 0.5 * (gSpine[1].w + gSpine[2].w));
  float d2 = sdCapsule(p, gSpine[2].xyz, gSpine[3].xyz, 0.5 * (gSpine[2].w + gSpine[3].w));
  float d3 = sdCapsule(p, gSpine[3].xyz, gSpine[4].xyz, 0.5 * (gSpine[3].w + gSpine[4].w));
  float d4 = sdCapsule(p, gSpine[4].xyz, gSpine[5].xyz, 0.5 * (gSpine[4].w + gSpine[5].w));
  float d = sminPoly(d0, d1, 0.24);
  d = sminPoly(d, d2, 0.24);
  d = sminPoly(d, d3, 0.24);
  d = sminPoly(d, d4, 0.24);
  nearest = gSpine[2].xyz;
  return d;
}

float sceneMap(vec3 p, out float id) {
  vec3 nearest;
  float taffy = taffyDist(p, nearest);
  id = 1.0;

  float cove = sminPoly(p.y, p.z + 5.0, 1.5);
  if (cove < taffy) id = 0.0;
  return min(taffy, cove);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.014, -0.014);
  float junk;
  return normalize(
    e.xyy * sceneMap(p + e.xyy, junk) +
    e.yyx * sceneMap(p + e.yyx, junk) +
    e.yxy * sceneMap(p + e.yxy, junk) +
    e.xxx * sceneMap(p + e.xxx, junk));
}

float calcAO(vec3 p, vec3 n) {
  float junk;
  float occ = (0.5 - sceneMap(p + n * 0.22, junk) / 0.22) * 0.6;
  occ += (0.5 - sceneMap(p + n * 0.6, junk) / 0.6) * 0.4;
  return clamp(1.0 - occ, 0.08, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
  buildSpine();

  vec3 target = vec3(0.0, 1.75, 0.0);
  vec3 ro = vec3(0.0 + sin(uTime * 0.16) * 0.14, 1.85 + sin(uTime * 0.23) * 0.05, 5.3);
  vec3 fwd = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(fwd * 1.55 + right * uv.x + up * uv.y);

  float t = 0.0;
  float id = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = sceneMap(ro + rd * t, id);
    if (d < SURF || t > MAX_DIST) break;
    t += d * STEP_SCALE;
  }

  vec3 col;
  if (t > MAX_DIST) {
    col = vec3(0.96, 0.9, 0.91);
  } else {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);
    float ao = calcAO(pos, n);
    float dif = max(dot(n, KEY), 0.0);
    float fil = max(dot(n, FILLD), 0.0);

    if (id < 0.5) {
      float top = smoothstep(0.4, 0.9, n.y);
      vec3 alb = mix(vec3(0.965, 0.885, 0.9), vec3(0.9, 0.93, 0.87), top);
      col = alb * (KEYC * dif * 0.85 + vec3(0.55, 0.5, 0.55) * (0.42 + 0.3 * n.y)) + alb * fil * 0.1;
      float dx = pos.x / max(gShadowW, 0.4);
      float sh = exp(-(dx * dx + pos.z * pos.z * 1.6) * 1.1) * 0.34;
      col *= 1.0 - min(0.6, sh);
    } else {
      vec3 nearest;
      taffyDist(pos, nearest);
      vec3 rel = pos - nearest;
      float ang = atan(rel.z, rel.y);
      float stripe = 0.5 + 0.5 * sin(ang * 2.0 + nearest.x * 6.0);
      vec3 alb = mix(vec3(0.98, 0.87, 0.78), vec3(0.96, 0.42, 0.55), stripe);
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 36.0) * 0.6;
      float spe2 = pow(max(dot(n, hv), 0.0), 6.0) * 0.12;
      float rim = pow(1.0 - abs(dot(n, rd)), 3.0);
      col = alb * (KEYC * dif * 1.0 + vec3(0.62, 0.5, 0.56) * (0.32 + 0.35 * n.y)) * ao;
      col += vec3(0.72, 0.4, 0.55) * fil * 0.3;
      col += KEYC * (spe + spe2);
      col += mix(vec3(1.0, 0.85, 0.8), vec3(1.0, 0.5, 0.6), stripe) * rim * 0.35;
    }
  }

  col *= 1.0 - 0.16 * smoothstep(0.35, 1.2, length(uv * vec2(0.85, 1.0)));
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const phaseEl = document.querySelector('[data-phase]');
const dots = [...document.querySelectorAll('[data-dot]')];
const countEl = document.querySelector('[data-count]');
const PHASES = ['PULL', 'FOLD', 'TWIST', 'GATHER'];

const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(2, 2) },
  uTime: { value: 0 },
};

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms })
);
scene.add(quad);

function resize() {
  const w = Math.max(2, Math.round(window.innerWidth * RES));
  const h = Math.max(2, Math.round(window.innerHeight * RES));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  const q = (t % PERIOD) / PERIOD;
  const phaseIndex = q < PULL_END ? 0 : q < FOLD_END ? 1 : q < TWIST_END ? 2 : 3;
  phaseEl.textContent = PHASES[phaseIndex];
  dots.forEach((dot, i) => dot.classList.toggle('on', i === phaseIndex));
  countEl.textContent = 'PASS ' + String(Math.floor(t / PERIOD) + 1).padStart(3, '0');
  renderer.render(scene, camera);
});

// Render one frame synchronously so an early capture is never blank.
uniforms.uTime.value = 0.05;
renderer.render(scene, camera);
