/**
 * Procedural lightning. Each strike is one entry in a ring of four uniform slots (position,
 * birth time, seed). The fragment shader walks a jagged channel downward from the strike
 * point through hashed offsets, adds a shorter branch from a mid-path point, and lights the
 * bolt with a flickering envelope — a sharp flash, a decay, and one restrike. Clicking the
 * sky fires a strike plus a short chain; an ambient scheduler keeps the storm alive.
 * Everything renders into a fixed 16:9 buffer that CSS scales up.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_W = 720;
const BUFFER_H = 405;
const BOLT_DROP = 0.52; // how far the main channel descends, in scene units
const BOLT_WANDER = 0.22; // how far the channel staggers sideways
const CHAIN_DELAYS = [560, 1080]; // ms after a click when chained strikes fire
const AMBIENT_MIN = 1900; // ms between ambient strikes (plus jitter)
const AMBIENT_JITTER = 1700;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-strikes]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(BUFFER_W, BUFFER_H, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const strikes = [
  new THREE.Vector4(-10, -10, -1000, 1),
  new THREE.Vector4(-10, -10, -1000, 2),
  new THREE.Vector4(-10, -10, -1000, 3),
  new THREE.Vector4(-10, -10, -1000, 4),
];

const uniforms = {
  uRes: { value: new THREE.Vector2(BUFFER_W, BUFFER_H) },
  uTime: { value: 0 },
  uStrikes: { value: strikes },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uRes;
  uniform float uTime;
  uniform vec4 uStrikes[4];

  const int SEG = 16;
  const float DROP = ${JSON.stringify(BOLT_DROP)};
  const float WANDER = ${JSON.stringify(BOLT_WANDER)};

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash11(float n) {
    return hash12(vec2(n, n * 1.73));
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return v;
  }

  float segDist(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    return length(pa - ba * h);
  }

  float boltDist(vec2 p, vec2 top, float seed, float drop, float wander) {
    float best = 1e9;
    vec2 prev = top;
    for (int i = 1; i <= SEG; i++) {
      float fi = float(i);
      float t = fi / float(SEG);
      float x = top.x + (hash12(vec2(fi * 5.13, seed * 71.3)) - 0.5) * wander * sin(3.14159 * t);
      vec2 cur = vec2(x, top.y - drop * t);
      best = min(best, segDist(p, prev, cur));
      prev = cur;
    }
    return best;
  }

  void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

    // storm sky with drifting cloud banks
    vec3 col = mix(vec3(0.045, 0.075, 0.135), vec3(0.010, 0.018, 0.045), clamp(p.y * 1.4 + 0.42, 0.0, 1.0));
    vec2 q = p * vec2(2.0, 4.5) + vec2(uTime * 0.012, 0.0);
    float cl = fbm(q + fbm(q * 1.8) * 0.4);
    float clouds = smoothstep(0.45, 0.8, cl) * smoothstep(-0.1, 0.15, p.y);
    col = mix(col, vec3(0.055, 0.085, 0.155) * (0.7 + 0.6 * cl), clouds * 0.9);

    // thin rain streaks above the ridge
    float streak = step(0.93, hash12(floor(vec2(p.x * 130.0, (p.y + uTime * 1.6) * 9.0))));
    col += vec3(0.35, 0.45, 0.65) * streak * 0.03 * smoothstep(-0.22, 0.02, p.y);

    // bolts and their light
    vec3 bolt = vec3(0.0);
    float flash = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 s = uStrikes[i];
      float age = uTime - s.z;
      if (age < 0.0 || age > 2.5) continue;
      if (abs(p.x - s.x) > 0.6 || p.y > s.y + 0.14 || p.y < s.y - 0.85) continue;
      float flick = 0.5 + 0.5 * hash11(floor(age * 28.0) + s.w * 17.0);
      float env = exp(-age * 5.0) * flick;
      float rest = (age - 0.24) * 12.0;
      env += 0.5 * exp(-rest * rest) * (0.6 + 0.4 * hash11(floor(age * 20.0) + 3.0));
      if (env < 0.012) continue;
      float tb = 0.3 + hash11(s.w * 3.1) * 0.35;
      vec2 btop = vec2(
        s.x + (hash12(vec2(floor(tb * float(SEG)) * 5.13, s.w * 71.3)) - 0.5) * WANDER * sin(3.14159 * tb),
        s.y - DROP * tb
      );
      float dMain = boltDist(p, s.xy, s.w, DROP, WANDER);
      float dBranch = boltDist(p, btop, s.w + 4.7, DROP * 0.45, WANDER * 0.55);
      float d = min(dMain, dBranch * 1.35);
      bolt += vec3(0.80, 0.87, 1.0) * exp(-d * 130.0) * 2.3 * env;
      bolt += vec3(0.42, 0.48, 0.95) * exp(-d * 12.0) * 0.5 * env;
      float fade = 1.0 - smoothstep(0.42, 0.6, d);
      flash += env * exp(-d * 3.0) * fade * 0.5;
    }
    col += vec3(0.30, 0.36, 0.58) * flash * clouds * 1.6;
    col += vec3(0.16, 0.20, 0.34) * flash * 0.35;

    // ridge the bolts strike toward
    float ridge = -0.24 + fbm(vec2(p.x * 2.4 + 9.0, 4.2)) * 0.06;
    col = mix(col, vec3(0.008, 0.012, 0.02), 1.0 - smoothstep(ridge - 0.003, ridge + 0.003, p.y));

    col += bolt;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let slot = 0;
let strikeCount = 0;

function fire(px, py) {
  strikes[slot].set(px, py, performance.now() / 1000, Math.random() * 90 + 5);
  slot = (slot + 1) % strikes.length;
  strikeCount += 1;
  readout.textContent = String(strikeCount).padStart(3, '0');
}

function toScene(event) {
  const aspect = BUFFER_W / BUFFER_H;
  return [
    (event.clientX / window.innerWidth - 0.5) * aspect,
    0.5 - event.clientY / window.innerHeight,
  ];
}

window.addEventListener('click', (event) => {
  const [px, py] = toScene(event);
  fire(px, py + 0.08);
  CHAIN_DELAYS.forEach((delay, index) => {
    window.setTimeout(() => {
      fire(px + (Math.random() - 0.5) * (0.3 + index * 0.2), py + 0.05 + index * 0.05);
    }, delay);
  });
});

function scheduleAmbient(delay) {
  window.setTimeout(() => {
    fire((Math.random() - 0.5) * 1.1, 0.14 + Math.random() * 0.16);
    scheduleAmbient(AMBIENT_MIN + Math.random() * AMBIENT_JITTER);
  }, delay);
}
scheduleAmbient(500);

function frame(timeMs) {
  uniforms.uTime.value = timeMs / 1000;
  renderer.render(scene, camera);
}

renderer.render(scene, camera); // one synchronous frame before the loop starts
renderer.setAnimationLoop(frame);
