/**
 * Liquid distortion blend. Two full-bleed series views live on one WebGL quad. A noise
 * texture drives a rippling threshold that sweeps the first artwork into the second: on
 * both sides of the seam the noise displaces the sampling coordinates, so the images
 * visibly liquefy while they swap. Clicking the series button tweens the shader's
 * progress uniform and crossfades the copy in sync; clicking again reverses it.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_DURATION = 2.3; // seconds for the blend to cross fully
const DISPERSION = 0.34; // how violently the noise displaces the two images
const SEAM_WIDTH = 0.045; // softness of the liquid threshold, in progress units
const DRIFT = 0.06; // speed the noise field crawls while blending
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const button = document.querySelector('[data-swap]');
const meta = document.querySelector('[data-meta]');
const views = [...document.querySelectorAll('[data-view]')];
const labels = ['Series 01 — Light studies', 'Series 02 — Chromatic bodies'];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const uniforms = {
  uTexA: { value: null },
  uTexB: { value: null },
  uNoise: { value: null },
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uTexAspect: { value: 1.6 }, // all abstract assets are 1600x1000
  uDispersion: { value: DISPERSION },
  uSeamWidth: { value: SEAM_WIDTH },
  uDrift: { value: DRIFT },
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
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform sampler2D uNoise;
  uniform float uProgress;
  uniform float uTime;
  uniform float uAspect;
  uniform float uTexAspect;
  uniform float uDispersion;
  uniform float uSeamWidth;
  uniform float uDrift;

  vec2 coverUv(vec2 uv) {
    vec2 s = uTexAspect > uAspect
      ? vec2(uAspect / uTexAspect, 1.0)
      : vec2(1.0, uTexAspect / uAspect);
    return (uv - 0.5) / s + 0.5;
  }

  void main() {
    float t = uTime * uDrift;
    float n1 = texture2D(uNoise, vUv * 1.7 + vec2(t, t * 0.6)).r;
    float n2 = texture2D(uNoise, vUv * 3.3 + vec2(-t * 0.8, t * 1.3)).g;
    float n = n1 * 0.65 + n2 * 0.35 - 0.5;

    // the melt is at full strength halfway through the swap, calm at either end
    float sway = sin(uProgress * 3.14159265);
    vec2 suv = coverUv(vUv);
    vec2 melt = vec2(n, n2 - 0.5) * uDispersion * sway * 0.6;
    vec3 ca = texture2D(uTexA, suv + melt).rgb;
    vec3 cb = texture2D(uTexB, suv - melt).rgb;

    // the noise-thresholded front sweeps from 0 to 1; pixels cross it at different times
    float p = uProgress * (1.0 + 2.0 * uDispersion) + n * 2.0 * uDispersion - uDispersion;
    float m = smoothstep(0.0, uSeamWidth, p);
    vec3 c = mix(ca, cb, m);
    c += vec3(1.0, 0.48, 0.2) * smoothstep(0.09, 0.0, abs(p)) * sway * 0.4;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false })
);
scene.add(quad);

const manager = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(manager);
loader.load('/assets/abstract-01.jpg', (t) => (uniforms.uTexA.value = t));
loader.load('/assets/abstract-04.jpg', (t) => (uniforms.uTexB.value = t));
loader.load('/assets/noise.png', (t) => (uniforms.uNoise.value = t));
manager.onLoad = () => renderer.render(scene, camera); // one synchronous frame once art is in

// Progress lives on a plain object so one tween drives both the shader and the copy.
const swapState = { progress: 0 };
let flipped = false;
let running = null;

function apply() {
  uniforms.uProgress.value = swapState.progress;
}

function swap() {
  if (running) running.kill();
  flipped = !flipped;
  const to = flipped ? 1 : 0;
  const outView = views[flipped ? 0 : 1];
  const inView = views[flipped ? 1 : 0];
  button.textContent = flipped ? 'Previous series' : 'Next series';
  running = gsap.timeline();
  running.to(swapState, { progress: to, duration: SWAP_DURATION, ease: 'power2.inOut', onUpdate: apply }, 0);
  running.to(outView, { autoAlpha: 0, y: -26, duration: 0.5, ease: 'power2.in' }, 0.08);
  running.fromTo(inView, { autoAlpha: 0, y: 32 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out' }, SWAP_DURATION * 0.42);
  running.add(() => (meta.textContent = labels[flipped ? 1 : 0]), SWAP_DURATION * 0.42);
}
button.addEventListener('click', swap);

const clock = new THREE.Clock();
function frame() {
  uniforms.uTime.value += Math.min(clock.getDelta(), 0.05);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
