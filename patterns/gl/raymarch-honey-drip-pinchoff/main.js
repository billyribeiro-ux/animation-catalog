/**
 * Honey pinch-off, raymarched. Three drip sites on a slab underside run the same
 * viscous cycle on staggered phases: a bulge drains into a filament that
 * stretches and thins, the neck collapses (pinch-off) while the stub recoils
 * elastically, the drop falls with acceleration, and its impact raises a
 * decaying ripple ring across the pool below. Everything is a pure function of
 * the clock, so the loop is seamless and seekable.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.5;        // internal render scale; CSS upscales the canvas
const PERIOD = 4.6;     // seconds per drip cycle
const PINCH_T = 0.42;   // cycle fraction when the neck collapses
const FALL_T = 0.5;     // cycle fraction when the drop starts falling
const HIT_T = 0.78;     // cycle fraction when the drop lands
// Shader consts: MAX_STEPS = 72, STEP_SCALE = 0.7.
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;

const int MAX_STEPS = 72;
const float STEP_SCALE = 0.7;
const float MAX_DIST = 30.0;
const float SURF = 0.004;
const float TAU = 6.2831853;

const float PERIOD = 4.6;
const float PINCH_T = 0.42;
const float FALL_T = 0.50;
const float HIT_T = 0.78;
const float SLAB_BOTTOM = 2.6;
const float POOL_TOP = 0.14;

const vec3 KEY = vec3(-0.55, 0.42, -0.722);
const vec3 KEYC = vec3(1.0, 0.72, 0.42);
const vec3 FILLD = vec3(0.361, 0.841, 0.767);

vec2 dripXZ(int i) {
  if (i == 0) return vec2(-1.15, 0.05);
  if (i == 1) return vec2(0.15, -0.1);
  return vec2(1.25, 0.08);
}

float dripPhase(int i) {
  return 0.02 + float(i) * 0.33 + 0.06 * fract(sin(float(i) * 12.9898) * 43.7758);
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  float rr = r1 - r2;
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / l2;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  vec3 xv = pa * l2 - ba * y;
  float x2 = dot(xv, xv);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

float sminPoly(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// One drip site: bulge, filament, pinch, fall, crown.
float drip(vec3 p, vec2 xz, float phase) {
  float tau = fract(uTime / PERIOD - phase);
  float yS = SLAB_BOTTOM - 0.02;
  float res = 1e9;

  float fill = (1.0 - smoothstep(0.08, 0.4, tau)) + smoothstep(0.86, 1.0, tau);
  fill = clamp(fill, 0.0, 1.0);
  float bulgeR = mix(0.13, 0.35, fill);
  float bulge = length(p - vec3(xz.x, SLAB_BOTTOM + 0.04, xz.y)) - bulgeR;

  if (tau < PINCH_T) {
    float k = tau / PINCH_T;
    float ke = k * k * (3.0 - 2.0 * k);
    float tipY = mix(yS - 0.15, yS - 1.3, ke);
    float neckR = mix(0.22, 0.05, k);
    float dropR = mix(0.09, 0.30, k);
    res = sdRoundCone(p, vec3(xz.x, yS, xz.y), vec3(xz.x, tipY, xz.y), neckR, dropR);
  } else if (tau < FALL_T) {
    float k = (tau - PINCH_T) / (FALL_T - PINCH_T);
    float ke = 1.0 - pow(1.0 - k, 3.0);
    float tipY = mix(yS - 1.3, yS - 0.3, ke);
    float neckR = 0.05 * (1.0 - k);
    float stub = sdRoundCone(p, vec3(xz.x, yS, xz.y), vec3(xz.x, tipY, xz.y), neckR, 0.012);
    float drop = length(p - vec3(xz.x, yS - 1.3, xz.y)) - 0.30;
    res = min(stub, drop);
  } else if (tau < HIT_T) {
    float k = (tau - FALL_T) / (HIT_T - FALL_T);
    float y = mix(yS - 1.3, POOL_TOP + 0.24, k * k);
    float sp = smoothstep(0.1, 0.5, k);
    float drop = length(p - vec3(xz.x, y, xz.y)) - 0.30;
    drop = sminPoly(drop, length(p - vec3(xz.x, y + 0.26 * sp, xz.y)) - 0.19, 0.1);
    res = drop;
  } else if (tau < HIT_T + 0.05) {
    float k = (tau - HIT_T) / 0.05;
    res = length(p - vec3(xz.x, POOL_TOP + 0.08, xz.y)) - 0.2 * (1.0 - k);
  }
  return min(res, bulge);
}

float rippleHeight(vec2 xz) {
  float h = 0.0;
  for (int i = 0; i < 3; i++) {
    float since = fract(uTime / PERIOD - dripPhase(i)) - HIT_T;
    if (since > 0.0 && since < 0.22) {
      float rr = since / 0.22 * 1.6;
      float amp = (1.0 - since / 0.22) * 0.05;
      vec2 dv = xz - dripXZ(i);
      float d = length(dv);
      float e = d - rr;
      if (abs(e) < 0.4) h += amp * exp(-e * e * 55.0);
    }
  }
  return h;
}

float sceneMap(vec3 p, out float id) {
  float slab = sdRoundBox(p - vec3(0.0, 3.02, 0.0), vec3(2.6, 0.42, 1.5), 0.1);
  id = 0.0;

  float honey = 1e9;
  for (int i = 0; i < 3; i++) {
    honey = min(honey, drip(p, dripXZ(i), dripPhase(i)));
  }
  if (honey < slab) id = 1.0;

  float top = POOL_TOP + rippleHeight(p.xz);
  float pool = max(p.y - top, 0.03 - p.y);
  pool = max(pool, max(abs(p.x) - 3.2, abs(p.z) - 2.1));
  if (pool < min(slab, honey)) id = 3.0;

  float floorD = p.y;
  if (floorD < min(min(slab, honey), pool)) id = 2.0;

  return min(min(min(slab, honey), pool), floorD);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.018, -0.018);
  float junk;
  return normalize(
    e.xyy * sceneMap(p + e.xyy, junk) +
    e.yyx * sceneMap(p + e.yyx, junk) +
    e.yxy * sceneMap(p + e.yxy, junk) +
    e.xxx * sceneMap(p + e.xxx, junk));
}

float calcAO(vec3 p, vec3 n) {
  float junk;
  float occ = (0.5 - sceneMap(p + n * 0.18, junk) / 0.18) * 0.6;
  occ += (0.5 - sceneMap(p + n * 0.5, junk) / 0.5) * 0.4;
  return clamp(1.0 - occ, 0.1, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

  vec3 target = vec3(0.15, 1.55, 0.0);
  vec3 ro = vec3(0.3 + sin(uTime * 0.13) * 0.18, 1.6 + sin(uTime * 0.09) * 0.05, 6.1);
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

  vec3 bgBase = vec3(0.045, 0.033, 0.024);
  vec3 col;
  if (t > MAX_DIST) {
    col = bgBase + vec3(0.9, 0.45, 0.16) * pow(max(dot(rd, KEY), 0.0), 5.0) * 0.35;
  } else {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);
    float ao = calcAO(pos, n);
    float dif = max(dot(n, KEY), 0.0);
    float fil = max(dot(n, FILLD), 0.0);

    if (id < 0.5) {
      vec3 alb = vec3(0.16, 0.14, 0.13);
      float smear = 0.0;
      if (n.y > 0.65) smear = 0.45 + 0.3 * sin(pos.x * 2.2) * sin(pos.z * 2.6);
      alb = mix(alb, vec3(0.58, 0.28, 0.05), clamp(smear, 0.0, 1.0));
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 30.0) * (0.25 + smear);
      col = alb * (KEYC * dif * 0.8 + vec3(0.3, 0.32, 0.38) * (0.4 + 0.4 * n.y) + vec3(1.0, 0.5, 0.2) * fil * 0.18) * ao;
      col += KEYC * spe;
    } else if (id < 1.5) {
      vec3 alb = vec3(0.78, 0.36, 0.05);
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 90.0) * 2.0;
      float spe2 = pow(max(dot(n, hv), 0.0), 8.0) * 0.18;
      float fres = pow(1.0 - abs(dot(n, rd)), 2.5);
      col = alb * (KEYC * dif * 0.95 + vec3(0.28, 0.3, 0.36) * (0.35 + 0.4 * n.y)) * ao;
      col += vec3(1.0, 0.62, 0.18) * fres * 0.42;
      col += vec3(1.0, 0.75, 0.35) * (spe + spe2);
    } else if (id < 2.5) {
      vec3 alb = vec3(0.1, 0.09, 0.085);
      col = alb * (KEYC * dif * 0.5 + vec3(0.3, 0.32, 0.38) * 0.45) * ao;
      col += vec3(1.0, 0.5, 0.15) * exp(-dot(pos.xz, pos.xz) * 0.18) * 0.12;
    } else {
      vec3 alb = vec3(0.62, 0.28, 0.045);
      vec3 hv = normalize(KEY - rd);
      float spe = pow(max(dot(n, hv), 0.0), 70.0) * 1.6;
      float fres = pow(1.0 - abs(dot(n, rd)), 2.0);
      col = alb * (KEYC * dif * 0.85 + vec3(0.28, 0.3, 0.36) * (0.4 + 0.4 * n.y));
      col += vec3(1.0, 0.6, 0.16) * fres * 0.35;
      col += vec3(1.0, 0.75, 0.35) * spe;
    }
  }

  col *= 1.0 - 0.35 * smoothstep(0.4, 1.2, length(uv * vec2(0.8, 1.0)));
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const stage = document.querySelector('.stage');
const dropsEl = document.querySelector('[data-drops]');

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
  // Three staggered drips each land once per cycle.
  const served = Math.floor(t / PERIOD * 3) + 1;
  dropsEl.textContent = String(served).padStart(3, '0');
  renderer.render(scene, camera);
});

// Render one frame synchronously so an early capture is never blank.
renderer.render(scene, camera);
