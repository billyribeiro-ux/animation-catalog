/**
 * Spectrogram terrain. A dense plane is displaced in its vertex shader by a procedural
 * spectrum: seven named tones (each with a harmonic and a drift) windowed along the time axis,
 * plus a hiss of value noise. Scroll advances uScroll — the timeline — and flies the camera
 * along it, so new frequency ridges rise as fresh time slices arrive. Colour is the heatmap,
 * and a JS mirror of the tone table drives the peak-frequency readout.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the flight lags behind the scroll
const TRAVEL = 24; // world units the timeline advances over the full scroll
const HEIGHT = 2.6; // world height of the terrain at full magnitude
const TONES = [
  // freq (0..1), sigma, time centre, amplitude
  [0.18, 0.016, -6.0, 0.8],
  [0.31, 0.022, 0.0, 0.95],
  [0.47, 0.014, 5.5, 0.7],
  [0.63, 0.026, 10.5, 1.0],
  [0.8, 0.018, 15.5, 0.75],
  [0.55, 0.02, 20.5, 0.9],
  [0.24, 0.015, 25.5, 0.8],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const peakEl = document.querySelector('[data-peak]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070b12');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);

const uniforms = {
  uScroll: { value: 0 },
  uHeight: { value: HEIGHT },
  uBg: { value: new THREE.Vector3(0.0275, 0.0431, 0.0706) },
  uTones: { value: TONES.map(([x, y, z, w]) => new THREE.Vector4(x, y, z, w)) },
};

const vertexShader = /* glsl */ `
  uniform vec4 uTones[7];
  uniform float uScroll;
  uniform float uHeight;
  varying vec3 vN;
  varying float vM;
  varying vec3 vW;

  float vhash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(vhash(i), vhash(i + vec2(1.0, 0.0)), u.x), mix(vhash(i + vec2(0.0, 1.0)), vhash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    return vnoise(p) * 0.6 + vnoise(p * 2.13) * 0.28 + vnoise(p * 4.7) * 0.12;
  }
  float shape(float m) {
    return pow(clamp(m, 0.0, 1.5), 1.4) * uHeight;
  }
  float spectrumMag(float t, float v) {
    float m = 0.0;
    for (int k = 0; k < 7; k++) {
      vec4 tn = uTones[k];
      float fc = tn.x + 0.022 * sin(t * 0.37 + tn.z * 1.9);
      float tw = (t - tn.z) / 4.6;
      float win = exp(-tw * tw);
      float fw = (v - fc) / tn.y;
      m += tn.w * win * exp(-fw * fw);
      float hw = (v - fc * 2.13) / (tn.y * 1.8);
      m += tn.w * 0.34 * win * exp(-hw * hw);
    }
    m += fbm(vec2(t * 0.33, v * 5.5)) * 0.2;
    m += vnoise(vec2(t * 2.4, v * 30.0)) * 0.04;
    return m;
  }

  void main() {
    vec3 p = position;
    float t = p.x + uScroll;
    float v = (p.z + 13.0) / 26.0;
    float m = spectrumMag(t, v);
    float h = shape(m);
    float hx = shape(spectrumMag(t + 0.35, v));
    float hv = shape(spectrumMag(t, v + 0.012));
    vN = normalize(vec3(-(hx - h) / 0.35, 1.0, -(hv - h) / 0.312));
    vM = m;
    p.y += h;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec3 vN;
  varying float vM;
  varying vec3 vW;
  uniform vec3 uBg;

  vec3 ramp(float x) {
    vec3 c0 = vec3(0.024, 0.05, 0.11);
    vec3 c1 = vec3(0.05, 0.25, 0.31);
    vec3 c2 = vec3(0.95, 0.62, 0.18);
    vec3 c3 = vec3(1.0, 0.92, 0.7);
    vec3 col = mix(c0, c1, smoothstep(0.0, 0.45, x));
    col = mix(col, c2, smoothstep(0.42, 0.8, x));
    col = mix(col, c3, smoothstep(0.78, 1.0, x));
    return col;
  }

  void main() {
    vec3 n = normalize(vN);
    vec3 l = normalize(vec3(0.35, 0.75, 0.5));
    float dif = max(dot(n, l), 0.0);
    vec3 col = ramp(clamp(vM * 0.85, 0.0, 1.0));
    col *= 0.4 + 0.75 * dif;
    col += vec3(1.0, 0.85, 0.55) * smoothstep(0.85, 1.25, vM) * 0.5;
    vec3 v = normalize(cameraPosition - vW);
    vec3 hv = normalize(l + v);
    col += vec3(1.0, 0.9, 0.7) * pow(max(dot(n, hv), 0.0), 30.0) * 0.25;
    float gz = abs(fract((vW.z + 13.0) / 3.25) - 0.5);
    float gx = abs(fract(vW.x / 4.0) - 0.5);
    col += vec3(0.5, 0.7, 0.8) * (1.0 - smoothstep(0.0, 0.06, gz)) * 0.05;
    col += vec3(0.5, 0.7, 0.8) * (1.0 - smoothstep(0.0, 0.06, gx)) * 0.04;
    float dist = length(cameraPosition - vW);
    float fog = 1.0 - exp(-dist * 0.03);
    col = mix(col, uBg, fog);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const geo = new THREE.PlaneGeometry(70, 26, 280, 130);
geo.rotateX(-Math.PI / 2);
const terrain = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }));
terrain.frustumCulled = false;
scene.add(terrain);

const move = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      move.progress = self.progress;
    },
  },
}).to(move, { progress: 1, ease: 'none' }, 0);

function peakKhz(t) {
  let best = 0;
  let bf = TONES[0][0];
  for (const [f, sig, tc, amp] of TONES) {
    const tw = (t - tc) / 4.6;
    const w = amp * Math.exp(-(tw * tw));
    if (w > best) {
      best = w;
      bf = f;
    }
  }
  return 0.4 * Math.pow(26, bf);
}

renderer.setAnimationLoop(() => {
  const p = move.progress;
  uniforms.uScroll.value = p * TRAVEL;
  const camX = -20 + p * TRAVEL * 0.9;
  camera.position.set(camX, 8.5, 20);
  camera.lookAt(camX + 5, 0.5, -2);
  const tVal = -15 + 45.6 * p;
  readout.innerHTML = `T+ ${(Math.max(0, tVal) * 2.8).toFixed(1).padStart(5, '0')} s`;
  peakEl.textContent = `peak ${peakKhz(tVal).toFixed(1)} kHz`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
