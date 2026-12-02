/**
 * Volumetric light cone. A single fragment shader raymarches the view ray through a soft
 * cone: at every step it measures how deep the sample sits inside the cone, and accumulates
 * haze noise plus bright dust specks, attenuated by distance from the apex. A bounding
 * sphere test skips the march for rays that miss the beam, and the pool of light on the
 * floor is the same cone intersected with the ground plane. The apex leans toward the
 * pointer (and sways on its own), rendered into a fixed 16:9 buffer that CSS scales up.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_W = 512;
const BUFFER_H = 288;
const STEPS = 32; // march steps through the beam
const CONE_ANGLE = 0.22; // tan of the cone's half-angle
const CONE_LENGTH = 7.0;
const FOLLOW = 3.0; // how quickly the beam leans toward the pointer
const SWAY = 0.8; // amplitude of the idle sway, world units
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const aimReadout = document.querySelector('[data-aim]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(BUFFER_W, BUFFER_H, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const APEX = new THREE.Vector3(-1.15, 1.35, -0.8);
const aim = new THREE.Vector3(0.3, 0.2, -5.2);
const target = new THREE.Vector3(0.3, 0.2, -5.2);
let lastPointerAt = -10;

const uniforms = {
  uRes: { value: new THREE.Vector2(BUFFER_W, BUFFER_H) },
  uTime: { value: 0 },
  uAim: { value: aim.clone() },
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
  uniform vec3 uAim;

  const float TAN_THETA = ${CONE_ANGLE.toFixed(3)};
  const float CONE_LEN = ${CONE_LENGTH.toFixed(2)};
  const int MARCH_STEPS = ${Math.round(STEPS)};

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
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

  void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    vec3 ro = vec3(0.0, 0.35, 1.6);
    vec3 rd = normalize(vec3(p.x, p.y - 0.06, -1.35));

    vec3 apex = vec3(-1.15, 1.35, -0.8);
    vec3 dir = normalize(uAim - apex);

    // dark room
    vec3 col = mix(vec3(0.030, 0.035, 0.045), vec3(0.010, 0.012, 0.018), clamp(rd.y * 1.6 + 0.5, 0.0, 1.0));

    // march the beam only where the ray enters its bounding sphere
    vec3 sphereC = apex + dir * (CONE_LEN * 0.42);
    float sphereR = CONE_LEN * 0.52;
    vec3 toC = sphereC - ro;
    float b = dot(toC, rd);
    float cterm = dot(toC, toC) - sphereR * sphereR;
    float disc = b * b - cterm;
    float marchStart = 0.3;
    float marchEnd = 9.0;
    bool march = false;
    if (disc > 0.0) {
      float h = sqrt(disc);
      marchStart = max(b - h, 0.25);
      marchEnd = min(b + h, 9.0);
      march = marchEnd > marchStart;
    }

    if (march) {
      float dt = (marchEnd - marchStart) / float(MARCH_STEPS);
      float acc = 0.0;
      for (int i = 0; i < MARCH_STEPS; i++) {
        float t = marchStart + (float(i) + 0.5) * dt;
        vec3 q = ro + rd * t;
        vec3 v = q - apex;
        float proj = dot(v, dir);
        if (proj > 0.0 && proj < CONE_LEN) {
          float radial = length(v - dir * proj);
          float shell = smoothstep(-0.02, 0.14, proj * TAN_THETA - radial);
          float along = smoothstep(0.0, 0.5, proj) * (1.0 - smoothstep(CONE_LEN - 2.5, CONE_LEN, proj));
          float haze = 0.72 + 0.28 * vnoise(q.xy * 1.8 + vec2(q.z * 0.5, -uTime * 0.1));
          float dust = pow(vnoise(q.xy * 7.0 + vec2(q.z * 1.2 + uTime * 0.22, uTime * 0.09)), 9.0) * 9.0;
          float atten = 1.0 / (1.0 + proj * proj * 0.07);
          acc += shell * along * atten * (haze * 0.45 + dust) * dt;
        }
      }
      col += vec3(1.0, 0.74, 0.42) * acc * 0.7;
    }

    // floor plane and the pool of light the cone casts on it
    if (rd.y < -0.001) {
      float ft = (-1.35 - ro.y) / rd.y;
      if (ft > 0.0 && ft < 24.0) {
        vec3 f = ro + rd * ft;
        vec3 v = f - apex;
        float proj = dot(v, dir);
        float radial = length(v - dir * proj);
        float pool = (1.0 - smoothstep(proj * TAN_THETA - 0.2, proj * TAN_THETA + 0.18, radial))
          * smoothstep(0.0, 0.6, proj)
          * (1.0 - smoothstep(CONE_LEN - 2.5, CONE_LEN, proj));
        float haze = 0.6 + 0.4 * vnoise(f.xz * 1.7 - vec2(uTime * 0.05, uTime * 0.02));
        float atten = 1.0 / (1.0 + proj * proj * 0.07);
        vec3 floorCol = vec3(0.014, 0.016, 0.022) + vec3(1.0, 0.72, 0.38) * pool * atten * haze * 2.2;
        col = mix(col, floorCol, (1.0 - smoothstep(4.0, 24.0, ft)) * 0.85);
      }
    }

    // dither hides the banding a low-step march leaves behind
    col += (hash12(gl_FragCoord.xy) - 0.5) * 0.006;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

window.addEventListener('pointermove', (event) => {
  const Tx = (event.clientX / window.innerWidth - 0.5) * 6.4;
  const Ty = -0.5 + (1 - event.clientY / window.innerHeight) * 1.7;
  target.set(Tx, Ty, -5.2);
  lastPointerAt = performance.now() / 1000;
});

const formatAngle = (value) => `${value < 0 ? '−' : '+'}${String(Math.min(99, Math.round(Math.abs(value)))).padStart(2, '0')}°`;

let previous = 0;
let shown = '';

function frame(timeMs) {
  const t = timeMs / 1000;
  const dt = previous ? Math.min(0.05, t - previous) : 0.016;
  previous = t;

  if (t - lastPointerAt > 4) {
    target.set(Math.sin(t * 0.17) * SWAY, 0.15 + Math.cos(t * 0.13) * 0.25, -5.2);
  }

  aim.lerp(target, 1 - Math.exp(-dt * FOLLOW));
  uniforms.uTime.value = t;
  uniforms.uAim.value.copy(aim);

  const dx = aim.x - APEX.x;
  const dy = aim.y - APEX.y;
  const dz = APEX.z - aim.z;
  const az = (Math.atan2(dx, dz) * 180) / Math.PI;
  const el = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  const text = `az ${formatAngle(az)} · el ${formatAngle(el)}`;
  if (text !== shown) {
    shown = text;
    aimReadout.textContent = text;
  }

  renderer.render(scene, camera);
}

renderer.render(scene, camera); // one synchronous frame before the loop starts
renderer.setAnimationLoop(frame);
