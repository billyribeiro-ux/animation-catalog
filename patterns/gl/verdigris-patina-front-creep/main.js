/**
 * Verdigris patina front creep. A copper roof panel field is one shader surface: the distance
 * to the nearest standing seam drives a weathering front that rain streaks drag ahead, so the
 * green creeps in from every seam until the whole sheet has turned. Scroll progress scrubs the
 * front; the same front length feeds the coverage readout, so the copy always agrees with the
 * drawing.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;        // seconds the patina lags behind the scroll
const PANEL_W = 26;       // roof width across the seams, metres
const PANEL_L = 17;       // roof length down the slope, metres
const SEAM_S = 2.3;       // standing seam spacing, metres
const FRONT_MAX = 1.75;   // how far the front travels from a seam at full weathering
const FRONT_FULL = 1.55;  // front length at which the sheet reads fully turned
const STREAK = 0.52;      // how far rain streaks drag the front ahead
const TILT_DEG = 62;      // slope of the roof plane
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/* --- renderer, scene, camera ---------------------------------------------------------------- */
const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(3.2, 7.2, 15.2);
camera.lookAt(-5.2, 2.4, -0.8);

/* overcast dome: pale sky over slate */
const dome = new THREE.Mesh(
  new THREE.SphereGeometry(110, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0.52, 0.6, 0.66) },
      uHorizon: { value: new THREE.Color(0.82, 0.86, 0.89) },
      uBelow: { value: new THREE.Color(0.29, 0.34, 0.39) },
    },
    vertexShader: `varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uBelow;
varying vec3 vP;
void main() {
  float h = normalize(vP).y;
  vec3 sky = mix(uHorizon, uZenith, smoothstep(0.03, 0.5, h));
  gl_FragColor = vec4(mix(uBelow, sky, smoothstep(-0.04, 0.03, h)), 1.0);
}`,
  })
);
scene.add(dome);

scene.add(new THREE.HemisphereLight('#cfd8e0', '#39424c', 0.95));
const sun = new THREE.DirectionalLight('#fff1dc', 1.25);
sun.position.set(-16, 22, 12);
scene.add(sun);

/* --- roof group: tilted plane, standing seams, fascia and ridge ------------------------------- */
const roof = new THREE.Group();
roof.rotation.x = -THREE.MathUtils.degToRad(TILT_DEG);
roof.position.set(0, 3.4, 0.5);
scene.add(roof);

const roofMat = new THREE.ShaderMaterial({
  uniforms: {
    uP: { value: 0 },
    uLightDir: { value: sun.position.clone().sub(new THREE.Vector3(0, 3.4, 0.5)).normalize() },
  },
  vertexShader: `varying vec2 vUv;
varying vec3 vNW;
varying vec3 vWP;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  vNW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
  fragmentShader: `uniform float uP;
uniform vec3 uLightDir;
varying vec2 vUv;
varying vec3 vNW;
varying vec3 vWP;
float vhash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453123); }
float vnoise(vec2 q) {
  vec2 i = floor(q);
  vec2 f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  float a = vhash(i);
  float b = vhash(i + vec2(1.0, 0.0));
  float c = vhash(i + vec2(0.0, 1.0));
  float d = vhash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float vfbm(vec2 q) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) { v += amp * vnoise(q); q = q * 2.03 + vec2(17.3, 9.1); amp *= 0.5; }
  return v;
}
void main() {
  float uu = vUv.x * 26.0;
  float vv = vUv.y * 17.0;
  float d = abs(fract(uu / 2.3 + 0.5) - 0.5) * 2.3;
  float front = 1.75 * pow(uP, 1.6);
  float streak = (vfbm(vec2(uu * 1.45, vv * 0.3)) - 0.38) * 0.52 * smoothstep(0.0, 0.06, front);
  float m = d - streak;
  float mask = 1.0 - smoothstep(front - 0.11, front + 0.11, m);
  float band = (1.0 - smoothstep(0.0, 0.18, abs(m - front))) * smoothstep(0.02, 0.12, front);
  float brush = vfbm(vec2(uu * 5.5, vv * 0.9));
  vec3 copper = mix(vec3(0.627, 0.373, 0.176), vec3(0.804, 0.514, 0.263), brush);
  copper *= 0.9 + 0.1 * vnoise(vec2(uu * 24.0, vv * 2.0));
  float mot = vfbm(vec2(uu * 0.9 + 31.0, vv * 0.9));
  vec3 patina = mix(vec3(0.137, 0.353, 0.302), vec3(0.42, 0.635, 0.5), mot);
  patina = mix(patina, vec3(0.56, 0.76, 0.62), smoothstep(0.62, 0.95, mot) * 0.4);
  patina *= 0.86 + 0.14 * vnoise(vec2(uu * 3.0, vv * 12.0));
  vec3 albedo = mix(copper, patina, mask);
  albedo = mix(albedo, vec3(0.478, 0.753, 0.671), band * 0.45 * (1.0 - uP * 0.35));
  albedo *= 0.8 + 0.2 * smoothstep(0.0, 0.3, d);
  vec3 N = normalize(vNW);
  float diff = clamp(dot(N, uLightDir), 0.0, 1.0);
  vec3 hemi = mix(vec3(0.23, 0.26, 0.29), vec3(0.62, 0.66, 0.7), N.y * 0.5 + 0.5);
  vec3 col = albedo * (hemi * 1.05 + vec3(1.0, 0.93, 0.82) * diff * 1.2);
  vec3 V = normalize(cameraPosition - vWP);
  float spec = pow(clamp(dot(reflect(-uLightDir, N), V), 0.0, 1.0), 30.0);
  col += vec3(0.65, 0.85, 0.8) * spec * (0.08 + 0.16 * mask);
  gl_FragColor = vec4(col, 1.0);
}`,
});
roof.add(new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_L), roofMat));

/* standing seam ribs, patinating a touch ahead of the field */
const ribs = [];
const RIB_COPPER = new THREE.Color('#a8672f');
const RIB_JADE = new THREE.Color('#57836a');
for (let k = 1; k <= 10; k++) {
  const rib = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, PANEL_L + 0.5, 0.16),
    new THREE.MeshStandardMaterial({ color: '#a8672f', roughness: 0.5, metalness: 0.15 })
  );
  rib.position.set(k * SEAM_S - PANEL_W / 2, 0, 0.1);
  roof.add(rib);
  ribs.push(rib);
}

const fascia = new THREE.Mesh(
  new THREE.BoxGeometry(PANEL_W + 0.8, 0.55, 0.6),
  new THREE.MeshStandardMaterial({ color: '#333c46', roughness: 0.85 })
);
fascia.position.set(0, -(PANEL_L / 2 + 0.28), 0.12);
roof.add(fascia);

const ridge = new THREE.Mesh(
  new THREE.BoxGeometry(PANEL_W + 0.8, 0.4, 0.7),
  new THREE.MeshStandardMaterial({ color: '#2a323c', roughness: 0.8 })
);
ridge.position.set(0, PANEL_L / 2 + 0.2, 0.12);
roof.add(ridge);

/* slate context below and a chimney */
const lower = new THREE.Mesh(
  new THREE.BoxGeometry(46, 0.6, 12),
  new THREE.MeshStandardMaterial({ color: '#232b33', roughness: 0.9 })
);
lower.position.set(0, -1.4, 12.5);
scene.add(lower);

const chimney = new THREE.Mesh(
  new THREE.BoxGeometry(1.3, 2.8, 1.3),
  new THREE.MeshStandardMaterial({ color: '#5a4a42', roughness: 0.9 })
);
chimney.position.set(5.2, 5.4, -1.7);
scene.add(chimney);
const cap = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 0.18, 1.5),
  new THREE.MeshStandardMaterial({ color: '#3d464f', roughness: 0.6, metalness: 0.3 })
);
cap.position.set(5.2, 6.9, -1.7);
scene.add(cap);

/* --- readouts ---------------------------------------------------------------------------------- */
const stageEl = document.querySelector('[data-chip-stage]');
const valEl = document.querySelector('[data-chip-val]');

function applyScene(p) {
  roofMat.uniforms.uP.value = p;
  const e = p * p * (3 - 2 * p);
  ribs.forEach((rib, i) => {
    const t = Math.min(1, e * (1.08 + 0.05 * (i % 3)));
    rib.material.color.copy(RIB_COPPER).lerp(RIB_JADE, t);
  });
  const front = FRONT_MAX * Math.pow(p, 1.6);
  const cov = Math.round(clamp01(front / FRONT_FULL) * 100);
  stageEl.textContent = p < 0.03 ? '00 · RAW COPPER' : p < 0.93 ? '01 · FRONT CREEPING' : '02 · FULLY WEATHERED';
  valEl.textContent = `COVERAGE ${String(cov).padStart(3, '0')}%`;
}

/* --- scrubbed timeline -------------------------------------------------------------------------- */
const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none' }, 0);

let appliedP = -1;
renderer.setAnimationLoop(() => {
  if (Math.abs(state.p - appliedP) > 0.0005) {
    appliedP = state.p;
    applyScene(appliedP);
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

applyScene(0);
