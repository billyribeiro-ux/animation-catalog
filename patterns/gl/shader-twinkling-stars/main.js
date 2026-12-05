/**
 * Twinkling starfield. The stars are one THREE.Points cloud on a dome: every sprite
 * carries its own size, colour temperature and phase, and the vertex shader computes a
 * two-frequency twinkle (a slow breath plus a fast scintillation) from the clock, so the
 * whole sky is a pure function of time. The dome rotates at a constant drift and the
 * scene is additive over a painted night gradient, with mountain silhouettes occluding
 * the stars near the horizon.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 4200; // stars distributed across the sky dome
const DOME_RADIUS = 78;
const DRIFT = 0.04; // radians per second the whole dome slowly turns
const TWINKLE_LO = 1.1; // slowest twinkle frequency, radians per second
const TWINKLE_HI = 3.8; // fastest twinkle frequency, radians per second
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(Math.max(1, hero.clientWidth), Math.max(1, hero.clientHeight), false);
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  55,
  Math.max(1, hero.clientWidth) / Math.max(1, hero.clientHeight),
  0.1,
  300
);
camera.position.set(0, 1.4, 0);
camera.rotation.x = 0.07;

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const positions = new Float32Array(STAR_COUNT * 3);
const sizes = new Float32Array(STAR_COUNT);
const phases = new Float32Array(STAR_COUNT);
const temps = new Float32Array(STAR_COUNT);
const alphas = new Float32Array(STAR_COUNT);
const direction = new THREE.Vector3();

for (let i = 0; i < STAR_COUNT; i++) {
  do {
    direction.set(random() * 2 - 1, random(), random() * 2 - 1);
  } while (direction.lengthSq() > 1 || direction.lengthSq() < 0.04 || direction.y < 0.04);
  direction.normalize();
  positions[i * 3] = direction.x * DOME_RADIUS;
  positions[i * 3 + 1] = direction.y * DOME_RADIUS;
  positions[i * 3 + 2] = direction.z * DOME_RADIUS;
  const bright = random() < 0.035;
  sizes[i] = (3.0 + Math.pow(random(), 3) * 6.0) * (bright ? 2.2 : 1);
  phases[i] = random() * Math.PI * 2;
  temps[i] = random();
  alphas[i] = bright ? 1 : 0.55 + random() * 0.45;
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
geometry.setAttribute('aTemp', new THREE.BufferAttribute(temps, 1));
geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

const uniforms = {
  uTime: { value: 0 },
  uDpr: { value: renderer.getPixelRatio() },
  uTwinkleLo: { value: TWINKLE_LO },
  uTwinkleHi: { value: TWINKLE_HI },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    uniform float uTime;
    uniform float uDpr;
    uniform float uTwinkleLo;
    uniform float uTwinkleHi;
    attribute float aSize;
    attribute float aPhase;
    attribute float aTemp;
    attribute float aAlpha;
    varying float vGlow;
    varying float vTemp;
    varying float vAlpha;
    void main() {
      vTemp = aTemp;
      vAlpha = aAlpha;
      float freq = mix(uTwinkleLo, uTwinkleHi, fract(aPhase * 7.13));
      float slow = sin(uTime * freq + aPhase);
      float fast = sin(uTime * freq * 3.7 + aPhase * 5.0);
      float sparkle = slow * (0.78 + 0.22 * fast);
      vGlow = clamp(0.46 + 0.72 * sparkle, 0.03, 1.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uDpr * (0.7 + 0.6 * max(sparkle, 0.0));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vGlow;
    varying float vTemp;
    varying float vAlpha;
    void main() {
      vec2 d = gl_PointCoord - vec2(0.5);
      float r = length(d) * 2.0;
      float core = exp(-(r * r) * 4.5);
      float halo = exp(-(r * r) * 1.8) * 0.35;
      float a = (core + halo) * vGlow * vAlpha;
      if (a < 0.02) discard;
      vec3 cool = vec3(0.62, 0.74, 1.0);
      vec3 warm = vec3(1.0, 0.85, 0.66);
      vec3 col = mix(cool, warm, vTemp);
      col = mix(col, vec3(0.93, 0.96, 1.0), 0.4);
      gl_FragColor = vec4(col * (a * 1.5), a * 1.5);
    }
  `,
});

const stars = new THREE.Points(geometry, material);
stars.frustumCulled = false;
scene.add(stars);

window.addEventListener('resize', () => {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  uniforms.uDpr.value = renderer.getPixelRatio();
});

// Draw one frame immediately so the first captured frame never shows an empty dome.
renderer.render(scene, camera);

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;
  uniforms.uTime.value = seconds;
  stars.rotation.y = seconds * DRIFT;
  renderer.render(scene, camera);
});
