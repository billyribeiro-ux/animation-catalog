/**
 * Raymarched stress ball squish loop. A platen descends on a fixed period,
 * squashing an SDF ellipsoid flat against the floor (lateral bulge comes free
 * from the volume-preserving radius), then releases and the ball springs back
 * with a damped oscillation. The whole choreography is a pure function of the
 * clock, so it loops and seeks without state. The same squish formula runs in
 * JS to drive the compression readout.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.62;       // internal render scale; CSS upscales the canvas
const PERIOD = 3.6;     // seconds per press cycle
const SQUISH = 0.42;    // resting height fraction at full compression
const DESCEND_END = 0.3;   // cycle fraction when the platen reaches the ball
const CREEP_END = 0.44;    // cycle fraction when the hold ends
const SPRING_DECAY = 3.1;  // how fast the rebound oscillation dies out
const SPRING_FREQ = 10.5;  // rebound oscillation angular speed
// Shader consts: BALL_R = 0.95, BALL_X = -0.45 (keeps the rig clear of the copy column).
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;

const int MAX_STEPS = 72;
const float STEP_SCALE = 0.8;
const float MAX_DIST = 24.0;
const float SURF = 0.0016;

const float PERIOD = 3.6;
const float BALL_R = 0.95;
const float BALL_X = -0.45;
const float SQUISH = 0.42;
const float DESCEND_END = 0.30;
const float CREEP_END = 0.44;
const float SPRING_DECAY = 3.1;
const float SPRING_FREQ = 10.5;
const float PLATE_W = 1.02;
const float PLATE_H = 0.16;

const vec3 KEY = vec3(-0.453, 0.856, 0.504);
const vec3 KEYC = vec3(1.0, 0.96, 0.9);
const vec3 FILL = vec3(0.906, 0.259, 0.458);

float squish(float q) {
  float sy;
  if (q < DESCEND_END) {
    float k = q / DESCEND_END;
    k = k * k * (3.0 - 2.0 * k);
    sy = mix(1.0, SQUISH, k);
  } else if (q < CREEP_END) {
    sy = SQUISH - 0.025 * (q - DESCEND_END) / (CREEP_END - DESCEND_END);
  } else {
    float tp = (q - CREEP_END) / (1.0 - CREEP_END);
    float spring = 1.0 - exp(-tp * SPRING_DECAY) * cos(tp * SPRING_FREQ);
    sy = mix(SQUISH, 1.0, spring);
  }
  return clamp(sy, SQUISH - 0.03, 1.26);
}

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / k1;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdCappedCylinder(vec3 p, float h, float r) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float sminPoly(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float plateBottomAt() {
  return 2.0 * BALL_R * squish(fract(uTime / PERIOD)) + 0.02;
}

float sceneMap(vec3 p, out float id) {
  float sy = squish(fract(uTime / PERIOD));
  float a = BALL_R * inversesqrt(clamp(sy, 0.32, 1.3));
  float plateBottom = 2.0 * BALL_R * sy + 0.02;

  vec3 bp = p - vec3(BALL_X, BALL_R * sy, 0.0);
  float ball = sdEllipsoid(bp, vec3(a, BALL_R * sy, a));
  ball = max(ball, -p.y);
  ball = max(ball, p.y - plateBottom);
  id = 1.0;

  float plate = sdRoundBox(p - vec3(BALL_X, plateBottom + PLATE_H, 0.0), vec3(PLATE_W, PLATE_H, PLATE_W), 0.09);
  float stem = sdCappedCylinder(p - vec3(BALL_X, 4.0, 0.0), 4.0, 0.11);
  float tool = min(plate, stem);
  if (tool < ball) id = 2.0;
  float d = min(ball, tool);

  float cove = sminPoly(p.y, p.z + 5.4, 1.6);
  if (cove < d) id = 0.0;
  return min(d, cove);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.012, -0.012);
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

  vec3 target = vec3(-0.45, 0.72, 0.0);
  vec3 ro = vec3(-2.5 + sin(uTime * 0.22) * 0.05, 1.85 + sin(uTime * 0.31) * 0.03, 4.9);
  vec3 fwd = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(fwd * 1.6 + right * uv.x + up * uv.y);

  float t = 0.0;
  float id = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = sceneMap(ro + rd * t, id);
    if (d < SURF || t > MAX_DIST) break;
    t += d * STEP_SCALE;
  }

  vec3 col;
  if (t > MAX_DIST) {
    col = vec3(0.93, 0.9, 0.84);
  } else {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);
    float sy = squish(fract(uTime / PERIOD));

    if (id < 0.5) {
      float grad = smoothstep(4.4, -0.6, pos.y);
      vec3 alb = mix(vec3(0.87, 0.84, 0.78), vec3(0.945, 0.92, 0.86), grad);
      float dif = max(dot(n, KEY), 0.0);
      float fil = max(dot(n, FILL), 0.0);
      col = alb * (KEYC * dif * 0.85 + vec3(0.5, 0.55, 0.62) * (0.42 + 0.3 * n.y)) + alb * fil * 0.2;
      // soft blob shadows of ball and platen on the cove
      float dxb = pos.x - BALL_X;
      float d2 = dxb * dxb + pos.z * pos.z;
      float aa = BALL_R * inversesqrt(clamp(sy, 0.32, 1.3));
      float sh = exp(-d2 * 1.1 / (aa * aa)) * 0.5 + exp(-d2 * 1.9) * 0.15;
      col *= 1.0 - min(0.72, sh);
    } else if (id < 1.5) {
      vec3 alb = vec3(0.93, 0.3, 0.25);
      float dif = max(dot(n, KEY), 0.0);
      float fil = max(dot(n, FILL), 0.0);
      float ao = calcAO(pos, n);
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 16.0) * 0.4;
      float rim = pow(1.0 - abs(dot(n, rd)), 3.0);
      col = alb * (KEYC * dif * 1.05 + vec3(0.5, 0.55, 0.62) * (0.3 + 0.35 * n.y)) * ao;
      col += vec3(0.5, 0.55, 0.62) * fil * 0.28;
      col += KEYC * spe;
      col += alb * rim * 0.4;
    } else {
      float dif = max(dot(n, KEY), 0.0);
      vec3 alb = vec3(0.72, 0.74, 0.78);
      alb *= 0.92 + 0.08 * sin(pos.x * 60.0) * sin(pos.z * 60.0);
      float ao = calcAO(pos, n);
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 40.0) * 1.2;
      col = alb * (KEYC * dif * 0.9 + vec3(0.5, 0.55, 0.62) * (0.35 + 0.35 * n.y)) * ao + KEYC * spe;
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// The same squish curve, in JS (constants shared with the shader block above),
// drives the compression readout.
function squishAt(q) {
  let sy;
  if (q < DESCEND_END) {
    const k = q / DESCEND_END;
    sy = 1 + (SQUISH - 1) * (k * k * (3 - 2 * k));
  } else if (q < CREEP_END) {
    sy = SQUISH - 0.025 * ((q - DESCEND_END) / (CREEP_END - DESCEND_END));
  } else {
    const tp = (q - CREEP_END) / (1 - CREEP_END);
    const spring = 1 - Math.exp(-tp * SPRING_DECAY) * Math.cos(tp * SPRING_FREQ);
    sy = SQUISH + (1 - SQUISH) * spring;
  }
  return Math.min(1.26, Math.max(SQUISH - 0.03, sy));
}

const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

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
  const sy = squishAt(t % PERIOD / PERIOD);
  const compression = Math.max(0, Math.round((1 - sy) * 100));
  readout.textContent = String(compression).padStart(2, '0') + '%';
  fill.style.transform = 'scaleX(' + Math.max(0, 1 - sy).toFixed(3) + ')';
  renderer.render(scene, camera);
});

// Render one frame synchronously so an early capture is never blank.
renderer.render(scene, camera);
