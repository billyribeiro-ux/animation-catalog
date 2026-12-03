/**
 * Scroll-velocity displacement. Five artwork plates live on a fixed WebGL layer behind a
 * natively scrolling editorial track. Each frame the instantaneous scroll velocity is
 * measured, normalised and smoothed into a uniform; a shader smears and stretches the
 * plates along the direction of travel, broken up by a noise field. The distortion is a
 * speed, not a state: attack is quick while scrolling, release is slow once it stops.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const NORM = 2400; // px/s of scroll that counts as full distortion
const ATTACK = 14; // how fast distortion builds while scrolling (per second)
const RELEASE = 3.2; // how fast it settles once scrolling stops (per second)
const SHIFT = 0.3; // peak uv displacement at full velocity
const STRETCH = 0.45; // vertical stretch of the plates at full velocity
const SLOTS = 5; // plates, and text blocks, stacked down the page
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-vel]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
camera.position.z = 5;
const group = new THREE.Group();
scene.add(group);

// Shared uniforms: every plate reads the same velocity, time and viewport aspect.
const shared = {
  uVel: { value: 0 },
  uTime: { value: 0 },
  uAspect: { value: 1 },
  uShift: { value: SHIFT },
  uStretch: { value: STRETCH },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform sampler2D uNoise;
  uniform float uVel;
  uniform float uTime;
  uniform float uAspect;
  uniform float uTexAspect;
  uniform float uShift;
  uniform float uStretch;

  vec2 coverUv(vec2 uv) {
    vec2 s = uTexAspect > uAspect
      ? vec2(uAspect / uTexAspect, 1.0)
      : vec2(1.0, uTexAspect / uAspect);
    return (uv - 0.5) / s + 0.5;
  }

  void main() {
    // stretch vertically around the plate's centre while moving, like a shutter smear
    vec2 uv = vUv;
    uv.y = (uv.y - 0.5) / (1.0 + abs(uVel) * uStretch) + 0.5;

    float t = uTime * 0.02;
    float n1 = texture2D(uNoise, vUv * 1.2 + vec2(0.0, t)).r;
    float n2 = texture2D(uNoise, vUv * 2.4 + vec2(t, 0.0)).g;

    vec2 suv = coverUv(uv);
    // trail behind the direction of travel, broken up by noise
    vec2 off = vec2((n2 - 0.5) * 0.7, (n1 - 0.5) * -2.3) * uVel * uShift;
    vec3 c = texture2D(uTex, suv + off).rgb;
    c += vec3(0.16, 0.1, 0.06) * abs(uVel);
    gl_FragColor = vec4(c, 1.0);
  }
`;

const quad = new THREE.PlaneGeometry(1, 1);
const noiseTex = new THREE.TextureLoader().load('/assets/noise.png');
const loader = new THREE.TextureLoader();
const plates = [];
const sources = [
  '/assets/abstract-02.jpg',
  '/assets/abstract-03.jpg',
  '/assets/abstract-04.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-06.jpg',
];
sources.forEach((src, index) => {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: null },
      uNoise: { value: noiseTex },
      uVel: shared.uVel,
      uTime: shared.uTime,
      uAspect: shared.uAspect,
      uTexAspect: { value: 1.6 },
      uShift: shared.uShift,
      uStretch: shared.uStretch,
    },
    vertexShader,
    fragmentShader,
    transparent: false,
  });
  const plate = new THREE.Mesh(quad, material);
  group.add(plate);
  plates.push(plate);
  loader.load(src, (t) => (material.uniforms.uTex.value = t));
});

function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  shared.uAspect.value = w / h;
  camera.left = -w / 2;
  camera.right = w / 2;
  camera.top = h / 2;
  camera.bottom = -h / 2;
  camera.updateProjectionMatrix();

  const slot = h * 1.04; // matches .block min-height in the CSS
  const pw = Math.min(w * 0.52, 720);
  const ph = pw / 1.6;
  const xoff = w * 0.17;
  plates.forEach((plate, index) => {
    plate.scale.set(pw, ph, 1);
    // plates sit on the side opposite their text block, so the smear never hides the copy
    plate.position.set(index % 2 === 0 ? xoff : -xoff, h / 2 - (index + 0.5) * slot, 0);
  });
}
window.addEventListener('resize', layout);
layout();

// Velocity smoothing: quick attack while the page moves, slow release once it rests.
let lastY = window.scrollY;
let last = performance.now();

function frame(now) {
  const dt = Math.min(Math.max((now - last) / 1000, 1 / 240), 0.1);
  last = now;
  const y = window.scrollY;
  const instant = (y - lastY) / dt;
  lastY = y;
  const target = Math.max(-1, Math.min(1, instant / NORM));
  const rate = Math.abs(target) > Math.abs(shared.uVel.value) ? ATTACK : RELEASE;
  shared.uVel.value += (target - shared.uVel.value) * Math.min(1, dt * rate);

  shared.uTime.value += dt;
  readout.textContent = Math.abs(shared.uVel.value).toFixed(2);
  group.position.y = window.scrollY;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
