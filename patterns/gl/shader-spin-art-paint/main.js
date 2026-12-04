/**
 * Spin art paint. A paper disc idles at a slow spin; paint flung onto it becomes spiral
 * arcs fixed in canvas space, each rendered as a capsule along a logarithmic spiral with
 * a rounded cross profile, noise texture and a pooled droplet at the rim. Pressing and
 * dragging adds torque to the wheel — direction included — and flings new strokes from
 * the pointer's angle; left alone the wheel keeps idling and dripping strokes, so the
 * page never sits still.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPIN = 0.5;   // idle rotation speed, radians per second
const DRAG_GAIN = 7.0;   // spin picked up per screen-width of drag
const DECAY = 0.55;      // 1/s pull back toward the idle spin
const FLING_RATE = 1.6;  // stroke flings per second at speed, scales with |omega|
const MAX_OMEGA = 9.0;   // speed cap, radians per second
const DISC_R = 0.84;     // disc radius, world units
const SEED = 5;          // stroke layout seed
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
uniform float uTheta;
uniform vec2 uRes;
uniform vec4 uBlobs[${'16'}];
uniform vec4 uBlobB[${'16'}];

const float DISC_R = ${'0.84'};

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
  for (int i = 0; i < 3; i++) {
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
  float r = length(p);

  // paper backdrop with a soft drop shadow under the disc
  vec3 col = vec3(0.937, 0.902, 0.839);
  float shadow = 1.0 - smoothstep(DISC_R + 0.02, DISC_R + 0.16, r);
  col *= 1.0 - 0.2 * shadow;

  // the disc
  float disc = 1.0 - smoothstep(DISC_R - 0.004, DISC_R + 0.006, r);
  vec3 paper = vec3(0.98, 0.964, 0.925);
  paper *= 0.97 + 0.05 * fbm(p * 2.0 + 5.0);
  paper *= 1.0 - 0.12 * smoothstep(DISC_R - 0.16, DISC_R, r);
  col = mix(col, paper, disc);

  // paint arcs, fixed in canvas space
  vec2 pc = rotM(-uTheta) * p;
  float rc = length(pc);
  float ac = atan(pc.y, pc.x + 1e-5);
  for (int i = 0; i < ${'16'}; i++) {
    vec4 A = uBlobs[i];
    if (A.y < 0.001) continue;
    vec4 B = uBlobB[i];
    float dr = rc - A.x;
    float arcA = B.x + dr * A.z;
    float delta = atan(sin(ac - arcA), cos(ac - arcA));
    float arcLen = abs(delta) * max(rc, 0.1);
    float w = A.w;
    float body = (1.0 - smoothstep(w * 0.45, w, arcLen))
      * smoothstep(-0.012, 0.015, dr)
      * (1.0 - smoothstep(A.y - 0.06, A.y, rc));
    float dn = clamp(arcLen / w, 0.0, 1.0);
    float prof = sqrt(max(0.0, 1.0 - dn * dn));
    float tex = 0.82 + 0.36 * vnoise(vec2(ac * 24.0 + B.x, dr * 80.0));
    vec3 paint = B.yzw * (0.82 + 0.38 * prof) * tex;
    col = mix(col, paint, body * disc);
    float tipD = (rc - A.y) * 30.0;
    float tipW = arcLen / (w * 2.2);
    float tip = exp(-tipD * tipD) * exp(-tipW * tipW) * smoothstep(-0.01, 0.02, dr);
    col = mix(col, paint * 1.08, tip * disc);
  }

  // the pin at the centre
  col = mix(col, vec3(0.25, 0.26, 0.28), (1.0 - smoothstep(0.01, 0.016, rc)) * disc);

  vec2 fromC = vUv - 0.5;
  col *= 1.0 - 0.08 * dot(fromC, fromC);
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('.stage');
const rpmEl = document.querySelector('[data-rpm]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const MAX_BLOBS = 16;
const PALETTE = [
  [0.878, 0.263, 0.22],  // red
  [0.96, 0.702, 0.184],  // yellow
  [0.184, 0.435, 0.816], // blue
  [0.184, 0.659, 0.4],   // green
  [0.478, 0.247, 0.753], // purple
  [0.91, 0.4, 0.62],     // pink
];
const blobA = [];
const blobB = [];
for (let i = 0; i < MAX_BLOBS; i++) {
  blobA.push(new THREE.Vector4(0, 0, 0, 0));
  blobB.push(new THREE.Vector4(0, 0, 0, 0));
}

const uniforms = {
  uTime: { value: 0 },
  uTheta: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uBlobs: { value: blobA },
  uBlobB: { value: blobB },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false })
  )
);

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
let theta = 0;
let omega = BASE_SPIN;
let budget = 0;
let blobIndex = 0;
let colorIndex = 0;

const spawnBlob = (angleHint) => {
  const i = blobIndex++ % MAX_BLOBS;
  const dir = angleHint === undefined ? rnd() * Math.PI * 2 : angleHint;
  const r0 = 0.05 + rnd() * 0.14;
  const r1 = 0.6 + rnd() * 0.3;
  const curl = (2.2 + rnd() * 3.2) * (omega >= 0 ? 1 : -1);
  const width = 0.016 + rnd() * 0.026;
  blobA[i].set(r0, r1, curl, width);
  const c = PALETTE[colorIndex++ % PALETTE.length];
  blobB[i].set(dir, c[0], c[1], c[2]);
};
for (let i = 0; i < 7; i++) spawnBlob(); // the disc arrives already painted

// Pointer swirl: drag adds torque, movement flings strokes from the pointer's angle.
let dragging = false;
let lastX = 0;
let lastY = 0;
const toWorld = (cx, cy) => {
  const aspect = window.innerWidth / window.innerHeight;
  return [((cx / window.innerWidth) * 2 - 1) * aspect, -((cy / window.innerHeight) * 2 - 1)];
};
const stir = (event, pressed) => {
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  const gain = pressed ? DRAG_GAIN : 1.2;
  omega += (dx / window.innerWidth) * gain;
  omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, omega));
  budget += Math.min(48, Math.hypot(dx, dy)) / (pressed ? 240 : 900);
  const [wx, wy] = toWorld(event.clientX, event.clientY);
  const cc = Math.cos(theta);
  const ss = Math.sin(theta);
  spawnBlob(Math.atan2(-wx * ss + wy * cc, wx * cc + wy * ss));
};
window.addEventListener('pointerdown', (event) => {
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  stir(event, true);
});
window.addEventListener('pointermove', (event) => stir(event, dragging));
window.addEventListener('pointerup', () => {
  dragging = false;
});

let last = performance.now();
let frame = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.1, (ms - last) / 1000);
  last = ms;
  const target = (omega >= 0 ? 1 : -1) * BASE_SPIN;
  omega += (target - omega) * Math.min(1, dt * DECAY);
  if (Math.abs(omega) < 0.05) omega = 0.05;
  budget += dt * (0.35 + Math.abs(omega) * FLING_RATE * 0.5);
  while (budget >= 1) {
    budget -= 1;
    spawnBlob();
  }
  let rem = dt; // integrate in substeps so slow frames travel just as far
  while (rem > 0) {
    const h = Math.min(rem, 1 / 30);
    theta += omega * h;
    rem -= h;
  }
  uniforms.uTime.value = t;
  uniforms.uTheta.value = theta;
  if (frame++ % 6 === 0) {
    rpmEl.textContent = String(Math.round((Math.abs(omega) * 60) / (2 * Math.PI))).padStart(3, '0') + ' RPM';
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
