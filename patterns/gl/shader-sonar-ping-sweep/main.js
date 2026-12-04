/**
 * Sonar ping sweep. A polar plan-position indicator drawn entirely in a fragment shader:
 * a rotating beam leaves an exponential phosphor trail, range rings and bearing spokes sit
 * underneath, sea clutter flickers near the own-ship mark, and each contact lights up and
 * fires an expanding echo ring at the moment the beam crosses its bearing. Contacts drift
 * on JS side and are read back into the BRG / RNG instrument panel.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_PERIOD = 3.4; // seconds for one full rotation of the beam
const SCOPE_R = 0.86;     // radius of the scope disc, in world units
const SCALE_NM = 8.0;     // range in nautical miles at the scope edge
const CONTACTS = 9;       // number of contacts adrift on the scope
const SEED = 11;          // contact layout seed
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
uniform vec2 uRes;
uniform vec4 uContacts[${'9'}];

const float TAU = 6.2831853;
const float PERIOD = ${'3.4'};
const float SCOPE_R = ${'0.86'};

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
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(q);
    q = q * 2.03 + 11.7;
    amp *= 0.5;
  }
  return v;
}
vec3 contactColor(float kind) {
  return kind < 0.5 ? vec3(0.32, 1.0, 0.6) : vec3(1.0, 0.62, 0.22);
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  float r = length(p);
  float a = atan(p.y, p.x + 1e-5);
  float sweepA = uTime / PERIOD * TAU;
  float da = mod(sweepA - a, TAU);
  float inside = 1.0 - smoothstep(SCOPE_R - 0.004, SCOPE_R + 0.012, r);

  vec3 sea = mix(vec3(0.012, 0.06, 0.046), vec3(0.006, 0.026, 0.022), smoothstep(0.0, SCOPE_R, r));
  sea += vec3(0.0, 0.014, 0.01) * fbm(p * 5.0 + uTime * 0.05);
  vec3 col = sea;

  float sweepI = exp(-da * 1.5) * 0.16 + exp(-da * 150.0) * 0.85;
  float rings = 0.0;
  for (int j = 1; j <= 4; j++) {
    float rr = SCOPE_R * 0.25 * float(j);
    float drr = (r - rr) * 55.0;
    rings += exp(-drr * drr) * 0.085;
  }
  float spokeD = abs(mod(a + 0.2617994, 0.5235988) - 0.2617994);
  float spokes = (1.0 - smoothstep(0.0, 0.004 + r * 0.007, spokeD)) * 0.03;
  float clutter = step(0.982, hash(floor(p * 210.0) + floor(uTime * 8.0))) * exp(-r * 1.8) * 0.3;
  vec3 green = vec3(0.3, 0.95, 0.55);
  col += green * (sweepI + rings + spokes + clutter) * inside;

  for (int i = 0; i < ${'9'}; i++) {
    vec4 ct = uContacts[i];
    vec2 dv = p - ct.xy;
    float dc = length(dv);
    float ca = atan(dv.y, dv.x + 1e-5);
    float since = mod(sweepA - ca, TAU) / TAU * PERIOD;
    float glow = exp(-since * 2.2);
    col += contactColor(ct.w) * glow * exp(-(dc * dc) / (ct.z * ct.z)) * 1.5 * inside;
    float ringR = since * 0.15;
    float ringD = abs(dc - ringR) * 36.0;
    col += contactColor(ct.w) * exp(-ringD) * exp(-since * 1.35) * 0.5 * inside;
  }

  col += vec3(0.55, 1.0, 0.75) * exp(-r * r * 2400.0) * 1.1 * inside;
  col = mix(vec3(0.01, 0.016, 0.014), col, inside);
  float rimD = (r - SCOPE_R) * 80.0;
  col += vec3(0.1, 0.5, 0.3) * exp(-rimD * rimD) * 0.45;
  float tickA = abs(mod(a + 0.05236, 0.10472) - 0.05236);
  float ticks = (1.0 - smoothstep(0.004, 0.012, abs(r - SCOPE_R - 0.028)))
    * (1.0 - smoothstep(0.0, 0.006, tickA * SCOPE_R));
  col += green * ticks * 0.5;
  col *= 0.965 + 0.035 * sin(gl_FragCoord.y * 2.3);
  col += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 57.0) - 0.5) * 0.02;
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('.stage');
const brgEl = document.querySelector('[data-brg]');
const rngEl = document.querySelector('[data-rng]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// Nine contacts with a seeded layout, a heading and a slow wander.
let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const fleet = [];
const contactUniforms = [];
for (let i = 0; i < CONTACTS; i++) {
  const ang = rnd() * Math.PI * 2;
  const rad = 0.12 + rnd() * 0.44;
  fleet.push({
    x: Math.cos(ang) * rad,
    y: Math.sin(ang) * rad,
    heading: rnd() * Math.PI * 2,
    speed: 0.01 + rnd() * 0.02,
    size: 0.012 + rnd() * 0.02,
    kind: i % 5 === 4 ? 1 : 0,
  });
  contactUniforms.push(new THREE.Vector4(0, 0, 0.02, 0));
}

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uContacts: { value: contactUniforms },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false })
  )
);

// Compass labels ring the scope at its exact on-screen radius.
const POINTS = [90, 45, 0, -45, -90, -135, 180, 135];
const placeCompass = () => {
  const radius = (window.innerHeight / 2) * SCOPE_R + 22;
  document.querySelectorAll('.compass i').forEach((el, i) => {
    const rad = (POINTS[i] * Math.PI) / 180;
    el.style.left = `calc(50% + ${(Math.cos(rad) * radius).toFixed(1)}px)`;
    el.style.top = `calc(50% - ${(Math.sin(rad) * radius).toFixed(1)}px)`;
  });
};
placeCompass();

let last = performance.now();
let frame = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.1, (ms - last) / 1000);
  last = ms;
  uniforms.uTime.value = t;
  for (let i = 0; i < CONTACTS; i++) {
    const c = fleet[i];
    c.heading += Math.sin(t * 0.13 + c.size * 90) * 0.1 * dt;
    if (Math.hypot(c.x, c.y) > 0.52) {
      const home = Math.atan2(-c.y, -c.x) - c.heading;
      c.heading += Math.sign(Math.sin(home) || 1) * dt * 0.5;
    }
    c.x += Math.cos(c.heading) * c.speed * dt;
    c.y += Math.sin(c.heading) * c.speed * dt;
    contactUniforms[i].set(c.x, c.y, c.size, c.kind);
  }
  if (frame++ % 6 === 0) {
    brgEl.textContent = String(Math.floor(((t / SWEEP_PERIOD) % 1) * 360)).padStart(3, '0') + '°';
    let nearest = Infinity;
    for (const c of fleet) nearest = Math.min(nearest, Math.hypot(c.x, c.y));
    rngEl.textContent = ((nearest / SCOPE_R) * SCALE_NM).toFixed(1) + ' nm';
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  placeCompass();
});

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
