/**
 * Whirlpool vortex. Twenty-two thousand drifters each ride one lap of the inflow: their radius
 * eases from the rim to the throat while angular speed rises as the radius shrinks, and the
 * disk dips into a funnel as it tightens. Everything is solved in the vertex shader from the
 * wall clock — one uniform per frame, no CPU simulation, and every captured instant shows the
 * full spiral mid-flow.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DRIFTERS = 22000; // particles riding the inflow
const RIDE = 7.0; // seconds one drifter takes to travel rim to throat
const R_OUT = 6.6; // radius of the rim
const R_IN = 0.65; // radius of the throat
const CORE_SPIN = 6.2; // angular speed scale at the throat
const DEPTH = 3.2; // how far the funnel dips below the rim
const TWIST = 5.5; // extra radians of spiral wound in during the fall
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050d13');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 6.8, 13.5);

const uTime = { value: 0 };
const uPixel = { value: 1 };

// `position` carries per-particle constants: base angle, radius jitter and thickness jitter.
const positions = new Float32Array(DRIFTERS * 3);
const data = new Float32Array(DRIFTERS * 4);
let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < DRIFTERS; i++) {
  positions[i * 3] = random() * Math.PI * 2;
  positions[i * 3 + 1] = random() * 2 - 1;
  positions[i * 3 + 2] = random() * 2 - 1;
  data[i * 4] = random();
  data[i * 4 + 1] = 0.05 + random() * 0.05;
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aData', new THREE.BufferAttribute(data, 4));

const material = new THREE.ShaderMaterial({
  uniforms: { uTime, uPixel },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPixel;
    attribute vec4 aData; // ride phase, size, unused, unused
    varying vec3 vColor;
    varying float vFade;
    const float RIDE = ${RIDE.toFixed(2)};
    const float ROUT = ${R_OUT.toFixed(2)};
    const float RIN = ${R_IN.toFixed(2)};
    const float CORE = ${CORE_SPIN.toFixed(2)};
    const float DEPTH = ${DEPTH.toFixed(2)};
    const float TWIST = ${TWIST.toFixed(2)};
    void main() {
      float u = fract(uTime / RIDE + aData.x);
      float e = u * u * (3.0 - 2.0 * u);
      float r = mix(ROUT, RIN, e) * (1.0 + position.y * 0.1);
      float w = CORE / (0.3 + r);
      float ang = position.x + uTime * w + e * TWIST;
      float share = r / ROUT;
      float thick = 0.06 + 0.5 * share * share;
      float fall = max(0.0, 1.0 - (r - RIN) / (ROUT - RIN));
      float y = -DEPTH * pow(fall, 1.8) + position.z * thick;
      vec3 p = vec3(cos(ang) * r, y, sin(ang) * r);
      float core = 1.0 - smoothstep(RIN, ROUT * 0.85, r);
      vColor = mix(vec3(0.06, 0.32, 0.42), vec3(0.75, 1.15, 1.2), core * core);
      vFade = 0.26 + 0.74 * core * core;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(aData.y * uPixel / -mv.z, 1.1, 12.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vFade;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float a = exp(-dot(uv, uv) * 12.0) * vFade;
      gl_FragColor = vec4(vColor, a);
    }
  `,
});
const vortex = new THREE.Points(geometry, material);
vortex.rotation.z = 0.1;
vortex.frustumCulled = false;
scene.add(vortex);

// The throat glows; the rim stays dark so the eye falls into the middle.
function glowTexture(rgb) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb}, 0.9)`);
  grad.addColorStop(0.35, `rgba(${rgb}, 0.3)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const throat = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('140, 230, 240'), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false }));
throat.position.set(0, -DEPTH - 0.1, 0);
throat.scale.setScalar(5.5);
scene.add(throat);
const eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('220, 250, 255'), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false }));
eye.position.set(0, -DEPTH - 0.15, 0);
eye.scale.setScalar(1.8);
scene.add(eye);

let last = performance.now();
function frame(now) {
  uTime.value = now / 1000;
  const t = uTime.value;
  throat.material.opacity = 0.45 + 0.12 * Math.sin(t * 1.3);
  camera.position.x = Math.sin(t * 0.06) * 0.7;
  camera.position.y = 6.8 + Math.sin(t * 0.09) * 0.25;
  camera.lookAt(0, -1.1, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uPixel.value = renderer.domElement.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
