/**
 * Oil-film iridescence on dark water. The pointer writes into a ring-buffer wake; the
 * shader sums a decaying gaussian per touch to get a film-thickness field, warps it with a
 * slow swirl so the bands curl, and maps thickness to a thin-film interference palette.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TRAIL_N = 24;   // wake slots the pointer writes into
const SPREAD = 210.0; // tightness of one touch of film (1/height²)
const DECAY = 1.15;   // how fast a touch thins back to water (1/s)
const BANDS = 1.7;    // interference bands per unit of film thickness
// ---------------------------------------------------------------------------------------------

const VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

const FRAG = `
  uniform float uTime;
  uniform vec2 uRes;
  uniform vec3 uTrail[24];
  uniform float uSpread;
  uniform float uDecay;
  uniform float uBands;

  float h21(vec2 q) {
    return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 q) {
    vec2 i = floor(q);
    vec2 f = fract(q);
    f = f * f * (3.0 - 2.0 * f);
    float a = h21(i);
    float b = h21(i + vec2(1.0, 0.0));
    float c = h21(i + vec2(0.0, 1.0));
    float d = h21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float film(vec2 p) {
    float f = 0.0;
    for (int i = 0; i < 24; i++) {
      vec3 s = uTrail[i];
      float amp = exp(-(uTime - s.z) * uDecay);
      // each blot drifts a little as it spreads, so the bands curl where you touched
      vec2 c = s.xy + 0.022 * vec2(sin(uTime * 2.3 + s.x * 43.0), cos(uTime * 1.9 + s.y * 39.0));
      vec2 dd = p - c;
      f += amp * exp(-dot(dd, dd) * uSpread);
    }
    return f;
  }

  vec3 irid(float x) {
    return 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + x));
  }

  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    // dark water: two crossed ripple trains and a broad swell, glints on the crests
    float w1 = sin(p.x * 64.0 + sin(p.y * 46.0 + uTime * 0.6) * 1.5 + uTime * 0.85);
    float w2 = sin(p.y * 52.0 - uTime * 0.7 + sin(p.x * 34.0 + uTime * 0.45) * 1.9);
    float swell = vnoise(p * 3.0 - uTime * 0.05);
    vec3 water = vec3(0.014, 0.034, 0.046) + swell * vec3(0.012, 0.030, 0.036);
    float crest = clamp(0.5 + 0.5 * (w1 + w2) * 0.7, 0.0, 1.0);
    water += vec3(0.42, 0.62, 0.66) * pow(crest, 40.0) * 0.12;

    // film: the pointer's wake plus a faint ambient slick drifting everywhere
    float wake = film(p);
    float ambient = smoothstep(0.55, 1.0, vnoise(p * 5.5 + vec2(uTime * 0.07, -uTime * 0.05))) * 0.16;
    float thick = wake * 2.6 + ambient;
    float mask = clamp(smoothstep(0.015, 0.16, wake) + ambient * 0.8, 0.0, 1.0);
    vec3 sheen = irid(0.12 + thick * uBands);
    vec3 col = mix(water, sheen * (0.45 + clamp(wake * 2.2, 0.0, 1.0) * 0.75), mask);
    // sparkles riding the film
    float sp = pow(clamp((vnoise(p * 60.0 + uTime * 0.6) - 0.72) / 0.28, 0.0, 1.0), 3.0);
    col += sp * mask * vec3(0.5, 0.65, 0.7) * 0.35;
    col *= 1.0 - 0.38 * dot(p * 0.72, p * 0.72);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const stage = document.querySelector('[data-stage]');
const outNm = document.querySelector('[data-nm]');
const outWake = document.querySelector('[data-wake]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uTrail: { value: Array.from({ length: TRAIL_N }, () => new THREE.Vector3(0, 0, -1e4)) },
  uSpread: { value: SPREAD },
  uDecay: { value: DECAY },
  uBands: { value: BANDS },
};
scene.add(new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG }),
));

// The wake lives in aspect-corrected space (x scaled by width/height, y up).
const trail = uniforms.uTrail.value;
let head = 0;
let lastX = 0;
let lastY = 0;
let lastPush = -1;
let nm = 412;
const toField = (e) => [
  (e.clientX / window.innerWidth - 0.5) * (window.innerWidth / window.innerHeight),
  0.5 - e.clientY / window.innerHeight,
];
const push = (x, y, t) => {
  trail[head].set(x, y, t);
  head = (head + 1) % TRAIL_N;
};

window.addEventListener('pointermove', (e) => {
  const [x, y] = toField(e);
  const t = performance.now() / 1000;
  const d2 = (x - lastX) * (x - lastX) + (y - lastY) * (y - lastY);
  if (d2 > 0.0004 || t - lastPush > 0.08) {
    push(x, y, t);
    lastX = x;
    lastY = y;
    lastPush = t;
    nm = 380 + Math.min(320, Math.sqrt(d2) * 2600);
    outWake.textContent = 'live';
  }
});

// A pre-existing slick so the frame is never bare before the first move.
for (let i = 0; i < 8; i++) push(-0.42 + i * 0.09, 0.3 - i * 0.055, 0.25 + i * 0.05);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  uniforms.uTime.value = now / 1000;
  nm += (380 - nm) * Math.min(1, dt * 1.6);
  outNm.textContent = String(Math.round(nm));
  if (now / 1000 - lastPush > 1.2) outWake.textContent = 'idle';
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera);
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});
