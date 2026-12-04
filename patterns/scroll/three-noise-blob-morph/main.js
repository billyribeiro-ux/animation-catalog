/**
 * Simplex displacement morph. A single icosphere is pushed and pulled by two octaves of 3D
 * simplex noise in the vertex shader, with the normal rebuilt from two tangential samples so
 * the lighting survives the deformation; scroll scrubs amplitude, frequency and a three-stop
 * palette, and a slow ambient spin keeps the surface alive between stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the morph lags behind the scroll
const SPHERE_R = 1.5; // base radius of the icosphere
const SPHERE_DETAIL = 6; // icosphere subdivision
const AMT_MIN = 0.07; // amplitude at progress 0
const AMT_PEAK = 0.38; // amplitude added at mid-scroll
const FREQ_MIN = 1.35; // noise frequency at progress 0
const FREQ_GAIN = 1.5; // extra frequency at full scroll
const OFFSET_X = 0.95; // blob sits right of the copy column
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const ampEl = document.querySelector('[data-amp]');
const freqEl = document.querySelector('[data-freq]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xefe9df, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xefe9df);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 5.4);

const uniforms = {
  uAmp: { value: AMT_MIN },
  uFreq: { value: FREQ_MIN },
  uFlow: { value: 0 },
  uDeep: { value: new THREE.Color('#2a211c') },
  uMid: { value: new THREE.Color('#d97e4a') },
  uRim: { value: new THREE.Color('#ffb46a') },
};

// Simplex noise helpers named away from the chunks three.js prepends.
const NOISE_GLSL = /* glsl */ `
  vec3 m289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 m289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 perm(vec4 x) { return m289(((x * 34.0) + 1.0) * x); }
  vec4 tInv(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise3(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = m289(i);
    vec4 p = perm(perm(perm(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = tInv(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    uniform float uAmp;
    uniform float uFreq;
    uniform float uFlow;
    varying vec3 vNormal;
    varying vec3 vWorld;
    ${NOISE_GLSL}

    float field(vec3 p) {
      float n = snoise3(p * uFreq + vec3(0.0, uFlow * 0.35, uFlow * 0.12));
      float r = snoise3(p * uFreq * 2.3 + vec3(uFlow * 0.2, 0.0, 5.2));
      return n * uAmp + r * uAmp * 0.35;
    }

    void main() {
      vec3 n = normalize(normal);
      vec3 tang = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + vec3(0.001));
      vec3 bitan = normalize(cross(n, tang));
      float eps = 0.06;
      vec3 baseA = position + tang * eps;
      vec3 baseB = position + bitan * eps;
      vec3 p0 = position + n * field(position);
      vec3 p1 = baseA + normalize(baseA) * field(baseA);
      vec3 p2 = baseB + normalize(baseB) * field(baseB);
      vec3 nrm = normalize(cross(p1 - p0, p2 - p0));
      if (dot(nrm, n) < 0.0) nrm = -nrm;
      vNormal = normalMatrix * nrm;
      vec4 wp = modelMatrix * vec4(p0, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uRim;
    varying vec3 vNormal;
    varying vec3 vWorld;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 v = normalize(cameraPosition - vWorld);
      vec3 key = normalize(vec3(0.55, 0.85, 0.5));
      float diff = max(dot(n, key), 0.0) * 0.75 + 0.25;
      float fres = pow(1.0 - max(dot(n, v), 0.0), 2.4);
      float spec = pow(max(dot(reflect(-key, n), v), 0.0), 26.0);
      vec3 col = mix(uDeep, uMid, diff) + uRim * fres * 0.9 + uMid * spec * 0.35;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(SPHERE_R, SPHERE_DETAIL), material);
blob.position.x = OFFSET_X;
scene.add(blob);

// Palette scrub: ember → lilac → teal, deep base held dark against the cream page.
const PALETTES = [
  { deep: '#2a211c', mid: '#d97e4a', rim: '#ffb46a' },
  { deep: '#241d2e', mid: '#b069c9', rim: '#f28ad8' },
  { deep: '#1e2f33', mid: '#3f9d8f', rim: '#7ce0c4' },
].map((entry) => ({
  deep: new THREE.Color(entry.deep),
  mid: new THREE.Color(entry.mid),
  rim: new THREE.Color(entry.rim),
}));

function applyState(p) {
  uniforms.uAmp.value = AMT_MIN + AMT_PEAK * Math.sin(p * Math.PI);
  uniforms.uFreq.value = FREQ_MIN + FREQ_GAIN * p;
  const seg = Math.min(1.9999, p * 2);
  const k = Math.floor(seg);
  const f = seg - k;
  uniforms.uDeep.value.copy(PALETTES[k].deep).lerp(PALETTES[k + 1].deep, f);
  uniforms.uMid.value.copy(PALETTES[k].mid).lerp(PALETTES[k + 1].mid, f);
  uniforms.uRim.value.copy(PALETTES[k].rim).lerp(PALETTES[k + 1].rim, f);
  ampEl.textContent = uniforms.uAmp.value.toFixed(2);
  freqEl.textContent = uniforms.uFreq.value.toFixed(2);
}

const state = { p: 0 };

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      applyState(self.progress);
      gsap.set(fill, { scaleX: self.progress });
      state.p = self.progress;
    },
  },
}).to(state, { p: 1, duration: 1 }, 0);

renderer.setAnimationLoop((time) => {
  uniforms.uFlow.value = time / 1000;
  blob.rotation.y = time * 0.00012 + state.p * 1.2;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
