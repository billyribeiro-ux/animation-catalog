/**
 * WebGL Scroll Velocity Distortion.
 * Each editorial figure slot anchors a subdivided Three.js plane in screen space. Scroll
 * delta injects a velocity impulse that bends the planes along the scroll axis in the vertex
 * shader and separates RGB channels in the fragment shader, decaying smoothly back to flat.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SUBDIVISIONS = 44; // plane grid segments per axis
const BEND_Y = 120.0; // vertical parabolic arch in CSS pixels at peak velocity
const WAVE_Z = 95.0; // 3D perspective depth swell in CSS pixels at peak velocity
const RGB_SHIFT = 0.048; // vertical UV chromatic split at peak velocity
const IMPULSE_SCALE = 0.0038; // scroll pixel delta converted into normalized velocity
const MAX_VELOCITY = 1.15; // clamp ceiling for extreme scroll jumps
const DECAY_RATE = 1.55; // exponential relaxation rate (per second) back to flat
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const velReadout = document.querySelector('[data-vel]');
const barFill = document.querySelector('[data-bar]');
const slots = [...document.querySelectorAll('[data-plane]')];

const FOV = 45;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 10, 4000);

function syncCamera() {
  const height = window.innerHeight;
  camera.aspect = window.innerWidth / Math.max(1, height);
  camera.position.z = height / (2 * Math.tan((FOV * Math.PI) / 360));
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, height);
}
syncCamera();

const vertexShader = /* glsl */ `
  uniform float uVelocity;
  uniform float uBendY;
  uniform float uWaveZ;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float arch = sin(uv.x * 3.14159265);
    float mid = sin(uv.y * 3.14159265);
    worldPos.y += arch * uVelocity * uBendY;
    worldPos.z += arch * mid * abs(uVelocity) * uWaveZ;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform vec2 uPlaneRes;
  uniform vec2 uImageRes;
  uniform float uVelocity;
  uniform float uRgbShift;
  uniform float uReady;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 planeRes, vec2 texRes) {
    float pAspect = planeRes.x / max(planeRes.y, 1.0);
    float tAspect = texRes.x / max(texRes.y, 1.0);
    vec2 scale = pAspect > tAspect
      ? vec2(1.0, tAspect / pAspect)
      : vec2(pAspect / tAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    if (uReady < 0.5) {
      gl_FragColor = vec4(0.86, 0.84, 0.80, 1.0);
      return;
    }

    vec2 base = coverUv(vUv, uPlaneRes, uImageRes);
    float shift = uVelocity * uRgbShift * (0.35 + 0.65 * sin(vUv.x * 3.14159265));
    vec2 uvR = clamp(base + vec2(0.0, shift), 0.002, 0.998);
    vec2 uvG = clamp(base, 0.002, 0.998);
    vec2 uvB = clamp(base - vec2(0.0, shift), 0.002, 0.998);

    vec3 col = vec3(
      texture2D(uMap, uvR).r,
      texture2D(uMap, uvG).g,
      texture2D(uMap, uvB).b
    );

    // Subtle specular sheen across the curved crest when moving fast.
    float crest = sin(vUv.x * 3.14159265) * sin(vUv.y * 3.14159265);
    col += vec3(0.06, 0.055, 0.05) * abs(uVelocity) * crest;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const loader = new THREE.TextureLoader();
const geometry = new THREE.PlaneGeometry(1, 1, SUBDIVISIONS, SUBDIVISIONS);

const items = slots.map((el) => {
  const uniforms = {
    uMap: { value: null },
    uPlaneRes: { value: new THREE.Vector2(800, 500) },
    uImageRes: { value: new THREE.Vector2(1600, 1000) },
    uVelocity: { value: 0 },
    uBendY: { value: BEND_Y },
    uWaveZ: { value: WAVE_Z },
    uRgbShift: { value: RGB_SHIFT },
    uReady: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  loader.load(el.dataset.plane, (texture) => {
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    uniforms.uMap.value = texture;
    uniforms.uImageRes.value.set(texture.image.naturalWidth || 1600, texture.image.naturalHeight || 1000);
    uniforms.uReady.value = 1;
    layoutPlanes();
    renderer.render(scene, camera);
  });

  return { el, mesh, uniforms };
});

function layoutPlanes() {
  const halfW = window.innerWidth / 2;
  const halfH = window.innerHeight / 2;
  for (const item of items) {
    const rect = item.el.getBoundingClientRect();
    item.mesh.scale.set(Math.max(1, rect.width), Math.max(1, rect.height), 1);
    item.mesh.position.set(rect.left + rect.width / 2 - halfW, -(rect.top + rect.height / 2 - halfH), 0);
    item.uniforms.uPlaneRes.value.set(rect.width, rect.height);
  }
}

let lastScrollY = window.scrollY;
let velocity = 0;

function onScroll() {
  const currentY = window.scrollY;
  const delta = currentY - lastScrollY;
  lastScrollY = currentY;
  if (delta !== 0) {
    const impulse = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, delta * IMPULSE_SCALE));
    velocity = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, velocity * 0.45 + impulse));
  }
  layoutPlanes();
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => {
  syncCamera();
  layoutPlanes();
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Catch programmatic scroll jumps even before a scroll event fires.
  const currentY = window.scrollY;
  if (currentY !== lastScrollY) {
    const delta = currentY - lastScrollY;
    lastScrollY = currentY;
    const impulse = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, delta * IMPULSE_SCALE));
    velocity = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, velocity * 0.45 + impulse));
  }

  velocity *= Math.exp(-DECAY_RATE * dt);
  if (Math.abs(velocity) < 0.0005) velocity = 0;

  layoutPlanes();
  for (const item of items) {
    item.uniforms.uVelocity.value = velocity;
  }

  const sign = velocity >= 0 ? '+' : '-';
  velReadout.textContent = `${sign}${Math.abs(velocity).toFixed(2)}`;
  const norm = Math.max(-1, Math.min(1, velocity / MAX_VELOCITY));
  barFill.style.transform = `scaleX(${norm.toFixed(3)})`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

layoutPlanes();
renderer.render(scene, camera);
requestAnimationFrame(frame);
