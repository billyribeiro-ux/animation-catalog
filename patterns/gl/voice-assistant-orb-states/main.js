/**
 * Voice assistant orb states.
 *
 * One full-screen shader paints an orb of layered, flow-mapped gradients (domain-warped fbm
 * driving a cobalt-cyan-violet palette) over a near-black ground, plus a bar waveform
 * beneath it. A clock-driven state machine blends three modes: at rest the orb breathes and
 * the flow drifts slowly; while listening, bright cyan rings pulse outward from the centre
 * and the waveform turns jittery; while thinking, the domain twists into a violet vortex and
 * the waveform becomes a smooth travelling wave. The chip's label and dot are derived from
 * the same clock as the shader's state weights, so they always agree with the drawing.
 */
import * as THREE from 'three';

// --- Tunables --------------------------------------------------------------------------------
const LOOP = 8.05; // seconds for the full idle, listen and think cycle
const BREATH_AMP = 0.08; // how far the orb swells while breathing at rest
const BREATH_PERIOD = 2.3; // seconds per breath
const RING_PERIOD = 1.15; // seconds between listening rings leaving the centre
const SWIRL = 2.6; // strength of the thinking vortex twist
const WAVE_BARS = 46; // bars in the waveform beneath the orb
const ORB_CY = 0.635; // orb centre as a fraction of the frame height
const ORB_R = 0.275; // orb radius as a fraction of the frame height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-gl]');
const chip = document.querySelector('[data-chip]');
const label = document.querySelector('[data-label]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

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
  uniform float uDpr;
  uniform float uTime;
  uniform vec3 uState;
  uniform vec2 uC;
  uniform float uR;

  const float BREATH_AMP = 0.08;
  const float BREATH_PERIOD = 2.3;
  const float RING_PERIOD = 1.15;
  const float SWIRL = 2.6;
  const float WAVE_BARS = 46.0;
  const float TAU = 6.28318530718;

  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm2(vec2 p) {
    float a = 0.5;
    float s = 0.0;
    for (int i = 0; i < 3; i++) {
      s += a * vnoise(p);
      p = p * 2.03 + vec2(11.3, 7.7);
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y) / uDpr;
    p.y = uRes.y - p.y;
    float t = uTime;
    float wI = uState.x;
    float wL = uState.y;
    float wT = uState.z;

    vec2 q = (p - uC) / uR;
    float breath = sin(t * TAU / BREATH_PERIOD);
    float R = uR * (1.0 + BREATH_AMP * breath * wI + 0.02 * sin(t * 5.1) * wL);
    float rr = length(p - uC) / R;
    float a = atan((p - uC).y + 0.0001, (p - uC).x + 0.0001);

    // Flow-mapped gradient domain: the vortex state twists it into a spiral.
    float ang = a + (SWIRL * (1.0 - rr) + t * 0.5 + 0.06 * t * wI) * wT;
    vec2 dom = vec2(cos(ang), sin(ang)) * rr * 1.6;
    float n1 = fbm2(dom * 1.15 + vec2(t * 0.10, -t * 0.07) + wT * 0.3);
    float n2 = fbm2(dom * 2.0 - vec2(t * 0.06, t * 0.09) + n1 * 1.35);

    // Listening rings expanding from the centre.
    float rings = 0.0;
    for (int k = 0; k < 3; k++) {
      float ph = fract(t / RING_PERIOD + float(k) / 3.0);
      rings += exp(-pow((rr - ph * 1.05) / 0.055, 2.0)) * pow(1.0 - ph, 1.3);
    }
    rings *= wL;

    vec3 col = mix(vec3(0.10, 0.22, 0.85), vec3(0.20, 0.85, 0.95), smoothstep(0.30, 0.62, n2));
    col = mix(col, vec3(0.56, 0.36, 0.98), smoothstep(0.55, 0.85, n1) * (0.35 + 0.5 * wT));
    col += vec3(0.25, 0.95, 1.0) * rings * 1.5;
    col *= 1.0 - 0.30 * smoothstep(-0.2, 1.1, q.x * 0.4 - q.y * 0.75);
    vec2 sp = q - vec2(-0.42, -0.48);
    col += vec3(0.7, 0.95, 1.0) * exp(-dot(sp, sp) * 7.0) * 0.45;
    col += vec3(0.10, 0.30, 0.55) * exp(-rr * rr * 2.2) * 0.6;

    float body = smoothstep(1.0, 0.985, rr);
    float edge = exp(-pow((rr - 1.0) * 9.0, 2.0));
    col += vec3(0.45, 0.75, 1.0) * edge * 0.5;

    // Near-black ground with a cobalt wash and an outer halo.
    vec2 bgq = (p - uC) / (uR * 2.6);
    vec3 bg = mix(vec3(0.030, 0.045, 0.105), vec3(0.012, 0.016, 0.038), smoothstep(0.0, 1.4, length(bgq)));
    bg += vec3(0.07, 0.16, 0.42) * exp(-pow((rr - 1.0) * 3.6, 2.0)) * 0.5;
    vec3 outCol = mix(bg, col, body);
    outCol += vec3(0.10, 0.22, 0.50) * edge * (1.0 - body) * 0.6;

    // The waveform beneath the orb.
    float wy = uC.y + uR + uRes.y * 0.045;
    float span = uR * 2.3;
    float bx = (p.x - (uC.x - span)) / (2.0 * span);
    if (bx > 0.0 && bx < 1.0) {
      float bi = floor(bx * WAVE_BARS);
      float bf = fract(bx * WAVE_BARS);
      float u = bi / WAVE_BARS;
      float amp = 0.45 * wI + 1.0 * wL + 0.62 * wT;
      float shape = 0.5 + 0.5 * sin(u * 18.8 + t * 0.9);
      float jitter = vnoise(vec2(u * 9.0, t * 2.6));
      float wave = mix(shape, jitter, wL);
      wave = mix(wave, 0.5 + 0.5 * sin(u * 12.6 - t * 2.4), wT);
      float hgt = (0.12 + 0.88 * wave) * amp * uR * 0.125;
      float inBar = step(abs(bf - 0.5), 0.32);
      float inH = step(abs(p.y - wy), hgt);
      vec3 bcol = mix(vec3(0.16, 0.75, 0.95), vec3(0.55, 0.45, 1.0), wT);
      outCol += bcol * inBar * inH * 0.9;
      outCol += bcol * inBar * exp(-pow((abs(p.y - wy) - hgt) / 6.0, 2.0)) * 0.35;
    }

    gl_FragColor = vec4(outCol, 1.0);
  }
`;

const uniforms = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uDpr: { value: 1 },
  uTime: { value: 0 },
  uState: { value: new THREE.Vector3(1, 0, 0) },
  uC: { value: new THREE.Vector2(0, 0) },
  uR: { value: 100 },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false })
);
quad.frustumCulled = false;
scene.add(quad);

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  uniforms.uDpr.value = renderer.getPixelRatio();
  const small = h < 520;
  const rFrac = small ? 0.26 : ORB_R;
  uniforms.uC.value.set(w * 0.5, h * ORB_CY);
  uniforms.uR.value = Math.max(20, h * rFrac);
}

const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// State weights over the loop; the think-to-idle crossfade ends before the wrap so it is
// seamless (8.05 is a whole number of breaths and of ring periods).
const weights = (t) => {
  const wI = Math.max(1 - ss(1.55, 1.95, t), ss(7.8, 8.05, t));
  const wL = ss(1.9, 2.35, t) * (1 - ss(3.55, 3.9, t));
  const wT = ss(3.65, 4.05, t) * (1 - ss(7.45, 7.75, t));
  return [wI, wL, wT];
};

const STATES = [
  { name: 'Idle', cls: '' },
  { name: 'Listening', cls: 'listen' },
  { name: 'Thinking', cls: 'think' },
];
let current = -1;

let t0 = -1;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (t0 < 0) t0 = now;
  const t = ((now - t0) / 1000) % LOOP;
  const [wI, wL, wT] = weights(t);
  uniforms.uState.value.set(wI, wL, wT);
  uniforms.uTime.value = (now - t0) / 1000;

  const idx = wT > 0.5 ? 2 : wL > 0.5 ? 1 : 0;
  if (idx !== current) {
    current = idx;
    label.textContent = STATES[idx].name;
    chip.className = `chip ${STATES[idx].cls}`.trim();
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
renderer.render(scene, camera);
requestAnimationFrame(frame);
