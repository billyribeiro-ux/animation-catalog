/**
 * Noise-threshold dissolve. Each fragment of the shell samples a 3D noise field tilted by height
 * and survives only while that value sits above the scroll-driven threshold, so the form is eaten
 * upward with a ragged, glowing front. A second sculpture waits inside the shell, which makes the
 * last stop a clean reveal instead of an empty frame.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the threshold lags behind the scroll
const CUT = [-0.12, 1.18]; // threshold range the scroll sweeps through
const EDGE = 0.07; // width of the burning band, in field units
const NOISE_SCALE = 1.9; // noise frequency across the shell
const RISE = 0.55; // share of the field that comes from height; the rest is noise
const RADIUS = 2.4; // shell radius
const SHELL_COLOR = '#e6dcc8';
const EDGE_COLOR = '#ff6a1e';
const HOT_COLOR = '#fff1d6';
const SPIN = 0.00028; // the inner sculpture's turn, radians per millisecond
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lines = [...document.querySelectorAll('.line')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(new THREE.Color('#0f0b10'), 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3.8, 15);
camera.lookAt(0.8, 2.6, 0);
camera.updateMatrixWorld();

const VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vObject;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = -view.xyz;
    vObject = position;
    gl_Position = projectionMatrix * view;
  }
`;
const FRAGMENT = /* glsl */ `
  uniform float uCut;
  uniform float uDissolve;
  uniform vec3 uColor;
  uniform vec3 uEdge;
  uniform vec3 uHot;
  uniform vec3 uLight;
  uniform float uRadius;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vObject;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n; // the far wall of the shell is seen from inside
    vec3 v = normalize(vView);
    // The field: two octaves of noise, lifted from the base so the dissolve climbs.
    vec3 p = vObject * ${NOISE_SCALE.toFixed(3)};
    float grain = (0.55 * noise(p) + 0.25 * noise(p * 2.7)) / 0.8;
    float climb = 1.0 - clamp((vObject.y + uRadius) / (2.0 * uRadius), 0.0, 1.0);
    float field = mix(grain, climb, ${RISE.toFixed(3)});
    float front = field - uCut; // how far this point still sits behind the dissolving edge
    if (uDissolve > 0.5 && front < 0.0) discard;
    float ndl = max(dot(n, normalize(uLight)), 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 color = uColor * (0.2 + 0.8 * ndl) + uColor * rim * 0.22;
    // The band: ember behind the front, white-hot at it, and a warm spill further back.
    float heat = 1.0 - clamp(front / ${EDGE.toFixed(3)}, 0.0, 1.0);
    color = mix(color, uEdge, smoothstep(0.0, 0.3, heat) * uDissolve);
    color = mix(color, uHot, smoothstep(0.72, 1.0, heat) * uDissolve);
    color += uEdge * exp(-max(front, 0.0) * 14.0) * 0.3 * uDissolve;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

// Both sculptures share one look; only the shell listens to the threshold.
const shared = {
  uColor: { value: new THREE.Color(SHELL_COLOR) },
  uEdge: { value: new THREE.Color(EDGE_COLOR) },
  uHot: { value: new THREE.Color(HOT_COLOR) },
  uLight: { value: new THREE.Vector3(0, 1, 0) },
  uRadius: { value: RADIUS },
};
const sculpt = (dissolves) =>
  new THREE.ShaderMaterial({
    uniforms: { ...shared, uCut: { value: CUT[0] }, uDissolve: { value: dissolves ? 1 : 0 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: dissolves ? THREE.DoubleSide : THREE.FrontSide,
  });
const shellMaterial = sculpt(true);

const sculpture = new THREE.Group();
sculpture.position.set(2.3, 2.7, 0);
scene.add(sculpture);
const shell = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 128, 96), shellMaterial);
const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.4, 220, 32), sculpt(false));
knot.rotation.x = 0.5;
sculpture.add(shell, knot);

// One scrubbed timeline drives the threshold and the copy, so scroll progress is one number for all.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = Math.max(0, Math.min(1, self.progress * 1.3)).toFixed(2);
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Copy holds at each stop and crossfades while the shell erodes.
lines.forEach((line, index) => {
  const stop = index / (lines.length - 1);
  const first = index === 0;
  const last = index === lines.length - 1;
  const shown = first ? 0 : stop - 0.06;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(line, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(line, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(line, { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, hidden);
});

const lightWorld = new THREE.Vector3(-0.5, 0.8, 0.6).normalize();
const cut = shellMaterial.uniforms.uCut;

renderer.setAnimationLoop((time) => {
  cut.value = THREE.MathUtils.lerp(CUT[0], CUT[1], state.progress);
  knot.rotation.y = time * SPIN;
  shell.rotation.y = time * 0.00004;
  shared.uLight.value.copy(lightWorld).transformDirection(camera.matrixWorldInverse);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
