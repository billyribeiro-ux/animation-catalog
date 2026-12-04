/**
 * Thermal camera vision. A small courtyard scene — a walking figure, its dog, a cooling
 * engine block, a pulsing vent and a dropped coffee cup — exists only as a temperature
 * field. The field is pushed through an ironbow false-colour palette and dressed with
 * sensor noise, fixed-pattern noise, column banding, bloom and a slight barrel bend.
 * The pointer carries a warm hand blob; a readout samples the true field at the reticle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const AMBIENT = 21.5;    // cold base temperature of the scene, °C
const NOISE_AMP = 1.6;   // temporal sensor noise, °C
const WALK_RATE = 0.1;   // speed of the figure's walk cycle
const CAR_CYCLE = 13.0;  // seconds for the engine block to heat and cool
const FOLLOW = 4.2;      // how fast the hand heat chases the pointer
const PALETTE_FLOOR = 18.0;
const PALETTE_CEIL = 62.0;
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
uniform vec2 uPerson;
uniform vec2 uDog;
uniform float uCarHeat;
uniform float uVent;
uniform vec2 uHand;
uniform float uHandOn;

const float AMBIENT = ${'21.5'};
const float NOISE_AMP = ${'1.6'};
const float FLOOR_T = ${'18.0'};
const float CEIL_T = ${'62.0'};

float hash(vec2 q) {
  return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
}

float heat(vec2 p, vec2 c, vec2 squash, float rad, float deg) {
  vec2 d = (p - c) / squash;
  return deg * exp(-dot(d, d) / (rad * rad));
}

float temperature(vec2 p) {
  float t = AMBIENT;
  t += 3.2 * (1.0 - smoothstep(-0.55, 0.85, p.y));   // sun-warmed ground, cold sky
  t += heat(p, uPerson + vec2(0.0, 0.17), vec2(1.0), 0.075, 13.5);   // head
  t += heat(p, uPerson + vec2(0.0, -0.06), vec2(0.75, 1.2), 0.15, 12.0); // torso
  t += heat(p, uDog, vec2(1.0, 0.72), 0.07, 15.0);   // dog
  t += heat(p, vec2(0.34, -0.36), vec2(1.0), 0.16, uCarHeat);   // engine block
  t += heat(p, vec2(0.56, -0.30), vec2(2.6, 0.85), 0.30, 5.0);  // car body
  t += heat(p, vec2(-0.74, -0.02), vec2(0.55, 1.35), 0.13, uVent); // vent grate
  t += heat(p, vec2(0.12, 0.46), vec2(1.0), 0.045, 30.0);   // coffee cup on the ledge
  t += uHandOn * heat(p, uHand, vec2(1.0), 0.17, 12.5);     // the pointer's hand
  return t;
}

vec3 ironbow(float x) {
  vec3 c = mix(vec3(0.012, 0.016, 0.085), vec3(0.28, 0.05, 0.52), smoothstep(0.0, 0.24, x));
  c = mix(c, vec3(0.66, 0.08, 0.38), smoothstep(0.24, 0.44, x));
  c = mix(c, vec3(0.94, 0.42, 0.06), smoothstep(0.44, 0.64, x));
  c = mix(c, vec3(0.998, 0.83, 0.18), smoothstep(0.64, 0.84, x));
  c = mix(c, vec3(1.0, 0.985, 0.92), smoothstep(0.84, 1.0, x));
  return c;
}

void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  vec2 bent = centered * (1.0 + 0.05 * dot(centered, centered));
  vec2 p = bent * vec2(uRes.x / uRes.y, 1.0);
  float t = temperature(p);
  float x = clamp((t - FLOOR_T) / (CEIL_T - FLOOR_T), 0.0, 1.0);
  vec3 col = ironbow(x);
  col += vec3(1.0, 0.92, 0.72) * 0.2 * smoothstep(0.55, 1.0, x);  // bloom off hot bodies
  float nT = hash(gl_FragCoord.xy + vec2(fract(uTime * 13.7) * 91.0, 0.0)) - 0.5;
  float nF = hash(floor(gl_FragCoord.xy / 3.0) + 7.0) - 0.5;
  float nC = hash(vec2(floor(gl_FragCoord.x / 4.0), 3.0)) - 0.5;
  col += (nT * NOISE_AMP + nF + nC * 1.7) / (CEIL_T - FLOOR_T);   // temporal + FPN + banding
  col += (mod(gl_FragCoord.y, 2.0) - 0.5) * 0.012;                // line shimmer
  col *= 1.0 - 0.08 * dot(centered, centered);
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('.stage');
const tempEl = document.querySelector('[data-temp]');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uPerson: { value: new THREE.Vector2(0, -0.14) },
  uDog: { value: new THREE.Vector2(-0.5, -0.2) },
  uCarHeat: { value: 34 },
  uVent: { value: 43 },
  uHand: { value: new THREE.Vector2(0, 0) },
  uHandOn: { value: 0 },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false })
  )
);

const walkX = (t) => -0.85 * Math.cos(t * WALK_RATE) + 0.08 * Math.sin(t * 0.023);
const walkY = (t) => -0.14 + 0.05 * Math.sin(t * 0.55);

let handX = 0;
let handY = 0;
let handTX = 0;
let handTY = 0;
let handSeen = -10;
window.addEventListener('pointermove', (event) => {
  handTX = ((event.clientX / window.innerWidth) * 2 - 1) * (window.innerWidth / window.innerHeight);
  handTY = -((event.clientY / window.innerHeight) * 2 - 1);
  handSeen = performance.now() / 1000;
});

// Mirror of the shader field, so the reticle can report a true temperature.
const bump = (x, y, cx, cy, sx, sy, rad, deg) => {
  const dx = (x - cx) / sx;
  const dy = (y - cy) / sy;
  return deg * Math.exp(-(dx * dx + dy * dy) / (rad * rad));
};
const tempAt = (x, y, person, dog, carHeat, vent) => {
  let t = AMBIENT;
  t += 3.2 * (1 - smoothstepJS(-0.55, 0.85, y));
  t += bump(x, y, person[0], person[1] + 0.17, 1, 1, 0.075, 13.5);
  t += bump(x, y, person[0], person[1] - 0.06, 0.75, 1.2, 0.15, 12);
  t += bump(x, y, dog[0], dog[1], 1, 0.72, 0.07, 15);
  t += bump(x, y, 0.34, -0.36, 1, 1, 0.16, carHeat);
  t += bump(x, y, 0.56, -0.3, 2.6, 0.85, 0.3, 5);
  t += bump(x, y, -0.74, -0.02, 0.55, 1.35, 0.13, vent);
  t += bump(x, y, 0.12, 0.46, 1, 1, 0.045, 30);
  return t;
};
const smoothstepJS = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const tickClock = () => {
  clockEl.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false });
};
tickClock();
setInterval(tickClock, 1000);

let last = performance.now();
let frame = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.1, (ms - last) / 1000);
  last = ms;
  uniforms.uTime.value = t;
  const person = [walkX(t), walkY(t)];
  const dog = [walkX(t - 4.2) - 0.12, walkY(t - 4.2) - 0.07];
  uniforms.uPerson.value.set(person[0], person[1]);
  uniforms.uDog.value.set(dog[0], dog[1]);
  uniforms.uCarHeat.value = 30 + 22 * (0.5 - 0.5 * Math.cos((t * Math.PI * 2) / CAR_CYCLE));
  uniforms.uVent.value = 43 + 6 * Math.sin(t * 0.85);
  const k = Math.min(1, dt * FOLLOW);
  handX += (handTX - handX) * k;
  handY += (handTY - handY) * k;
  uniforms.uHand.value.set(handX, handY);
  const idle = t - handSeen > 1.4;
  uniforms.uHandOn.value += ((idle ? 0 : 1) - uniforms.uHandOn.value) * Math.min(1, dt * 3.5);
  if (frame++ % 8 === 0) {
    const c = uniforms.uCarHeat.value;
    const v = uniforms.uVent.value;
    tempEl.textContent = tempAt(0, 0, person, dog, c, v).toFixed(1) + '°C';
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
