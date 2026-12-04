/**
 * Slinky cascading down infinite stairs, raymarched. The staircase is a domain
 * repeated tread-and-riser SDF; the slinky is a stack of toroidal coils whose
 * centres follow a gravity arc from the tail (upper tread) to the head (lower
 * tread). A peristaltic gait advances tail and head one tread per period on
 * offset schedules, a monotonic x-warp stretches the coil spacing toward the
 * head, and the camera drifts to follow the descent. Head/tail are computed on
 * the CPU and uploaded as uniforms.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.62;         // internal render scale; CSS upscales the canvas
const PERIOD = 2.8;       // seconds per step of the gait
const STEP_W = 1.15;      // tread depth
const STEP_H = 0.56;      // riser height
const SPAN_STEPS = 2.5;   // slinky length in treads
// Shader consts: RING_R = 0.62, TUBE = 0.08, PITCH = 0.145, MAX_STEPS = 64.
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uHead;
uniform float uTail;
uniform float uSag;
uniform vec3 uCam;
uniform vec3 uTarget;

const int MAX_STEPS = 64;
const float STEP_SCALE = 0.75;
const float MAX_DIST = 40.0;
const float SURF = 0.002;
const float PI = 3.14159265;
const float TAU = 6.2831853;

const float STEP_W = 1.15;
const float STEP_H = 0.56;
const float STAIR_W = 2.7;
const float RING_R = 0.62;
const float TUBE = 0.08;
const float PITCH = 0.145;
const float LIFT = 0.73;

const vec3 KEY = vec3(0.42, 0.76, 0.5);
const vec3 KEYC = vec3(1.0, 0.96, 0.9);

float floorY(float x) {
  return -STEP_H * floor(x / STEP_W);
}

float dStairs(vec3 p) {
  float k = floor(p.x / STEP_W);
  vec3 q = vec3(p.x - (k + 0.5) * STEP_W, p.y + k * STEP_H, p.z);
  float tread = q.y;
  float riser = q.x + STEP_W * 0.5;
  float d = min(tread, riser);
  d = max(d, q.z - STAIR_W);
  d = max(d, -q.z - STAIR_W);
  d = max(d, p.y + 4.0);
  return d;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float slinky(vec3 p) {
  float head = uHead;
  float tail = uTail;
  float span = max(head - tail, 0.4);
  float s = clamp((p.x - tail) / span, 0.0, 1.0);

  float yT = floorY(tail) + LIFT;
  float yH = floorY(head) + LIFT;
  float ay = mix(yT, yH, s) - uSag * sin(PI * s);

  // monotonic warp: coil spacing stretches toward the head
  float w = tail + (p.x - tail) * (1.0 + 0.45 * s);
  float coil = mod(w - tail, PITCH) - PITCH * 0.5;
  vec2 c2 = p.yz - vec2(ay, 0.0);
  float ring = length(vec2(length(c2) - RING_R, coil)) - TUBE;

  vec3 mid = vec3(tail + span * 0.5, mix(yT, yH, 0.5) - uSag, 0.0);
  float cap = min(
    sdCapsule(p, vec3(tail, yT, 0.0), mid, RING_R + TUBE),
    sdCapsule(p, mid, vec3(head, yH, 0.0), RING_R + TUBE));
  return max(ring, cap);
}

float sceneMap(vec3 p, out float id) {
  float stairs = dStairs(p);
  id = 0.0;
  float sl = slinky(p);
  if (sl < stairs) id = 1.0;
  return min(stairs, sl);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.02, -0.02);
  float junk;
  return normalize(
    e.xyy * sceneMap(p + e.xyy, junk) +
    e.yyx * sceneMap(p + e.yyx, junk) +
    e.yxy * sceneMap(p + e.yxy, junk) +
    e.xxx * sceneMap(p + e.xxx, junk));
}

float calcAO(vec3 p, vec3 n) {
  float junk;
  float occ = (0.5 - sceneMap(p + n * 0.2, junk) / 0.2) * 0.6;
  occ += (0.5 - sceneMap(p + n * 0.55, junk) / 0.55) * 0.4;
  return clamp(1.0 - occ, 0.1, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

  vec3 ro = uCam;
  vec3 fwd = normalize(uTarget - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(fwd * 1.45 + right * uv.x + up * uv.y);

  vec3 bg = vec3(0.855, 0.885, 0.915);
  float t = 0.0;
  float id = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = sceneMap(ro + rd * t, id);
    if (d < SURF || t > MAX_DIST) break;
    t += d * STEP_SCALE;
  }

  vec3 col;
  if (t > MAX_DIST) {
    col = bg;
  } else {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);
    float ao = calcAO(pos, n);
    float dif = max(dot(n, KEY), 0.0);

    if (id < 0.5) {
      // pale concrete stairs, treads a touch lighter than risers
      float treadGlow = smoothstep(0.5, 0.95, n.y);
      vec3 alb = mix(vec3(0.52, 0.51, 0.5), vec3(0.6, 0.6, 0.59), treadGlow);
      alb *= 0.92 + 0.08 * sin(pos.x * 18.0) * sin(pos.y * 24.0);
      col = alb * (KEYC * dif * 0.72 + vec3(0.62, 0.68, 0.78) * (0.5 + 0.32 * n.y)) * ao;
    } else {
      // anodized slinky: hue bands along the coils
      float head = uHead;
      float tail = uTail;
      float span = max(head - tail, 0.4);
      float s = clamp((pos.x - tail) / span, 0.0, 1.0);
      float w = tail + (pos.x - tail) * (1.0 + 0.45 * s);
      float coil = mod(w - tail, PITCH) / PITCH;
      float v = coil * 0.6 + pos.x * 0.32;
      vec3 alb = 0.5 + 0.5 * cos(TAU * v + vec3(0.0, 2.09, 4.18));
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 60.0) * 1.5;
      float sheen = pow(max(dot(n, hv), 0.0), 8.0) * 0.18;
      float fres = pow(1.0 - abs(dot(n, -rd)), 3.0);
      col = alb * (KEYC * dif * 0.38 + vec3(0.62, 0.68, 0.8) * (0.42 + 0.3 * n.y)) * ao;
      col += KEYC * (spe + sheen);
      col += alb * fres * 0.7;
    }

    float fog = 1.0 - exp(-max(t - 6.0, 0.0) * 0.05);
    col = mix(col, bg, fog);
  }

  col *= 1.0 - 0.12 * smoothstep(0.4, 1.2, length(uv * vec2(0.8, 1.0)));
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// The gait: head and tail each advance one tread per period, on offset schedules,
// so the body compresses while gathering and the head flips over the edge late.
const ease = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
function gaitAt(t) {
  const c = Math.floor(t / PERIOD);
  const q = (t % PERIOD) / PERIOD;
  const head = (c + ease(0.35, 0.95, q)) * STEP_W;
  const tail = (c + ease(0.0, 0.7, q) - SPAN_STEPS) * STEP_W;
  return { head, tail };
}

const stepEl = document.querySelector('[data-step]');
const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(2, 2) },
  uTime: { value: 0 },
  uHead: { value: 0 },
  uTail: { value: -SPAN_STEPS * STEP_W },
  uSag: { value: 0.2 },
  uCam: { value: new THREE.Vector3(-3.4, 1.7, 5.2) },
  uTarget: { value: new THREE.Vector3(0.2, -0.55, 0) },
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
  const gait = gaitAt(t);
  uniforms.uHead.value = gait.head;
  uniforms.uTail.value = gait.tail;
  uniforms.uSag.value = 0.2 * Math.min(1, (gait.head - gait.tail) / (SPAN_STEPS * STEP_W));

  // the camera drifts to follow the descent
  const fx = gait.head * 0.6;
  const drop = (gait.head / STEP_W) * STEP_H * 0.55;
  uniforms.uCam.value.set(fx - 3.4, 1.7 - drop, 5.2);
  uniforms.uTarget.value.set(fx + 0.2, -0.55 - drop, 0);

  const stepNum = Math.floor(gait.head / STEP_W) + 1;
  stepEl.textContent = String(stepNum).padStart(2, '0');

  renderer.render(scene, camera);
});

// Render one frame synchronously so an early capture is never blank.
renderer.render(scene, camera);
