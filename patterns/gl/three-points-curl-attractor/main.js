/**
 * Curl-noise streams. Nine thousand tracers advect through a divergence-free velocity field
 * — the curl of three offset samples of one drifting simplex-noise potential, evaluated on
 * the CPU each frame — and render as additive points whose size and colour follow speed.
 * An AfterimagePass keeps a short ghost of every frame, so the moving points read as
 * continuous glowing streams.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const TRACERS = 9000; // particles in the flow
const NOISE_SCALE = 0.42; // spatial frequency of the potential
const DRIFT = 0.05; // how fast the potential slides sideways
const ADVECT = 0.62; // velocity gain applied to positions
const FIELD_EPS = 0.5; // finite-difference step of the curl
const LIFE_MIN = 3.5; // shortest tracer lifespan, seconds
const LIFE_MAX = 9; // longest tracer lifespan, seconds
const TRAIL_DAMP = 0.9; // afterimage persistence (0–1)
const ELLIPSE = [6.5, 3.0, 4.2]; // spawn volume radii, x/y/z
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const speedReadout = document.querySelector('[data-speed]');
const countReadout = document.querySelector('[data-count]');

// --- Seeded 3D simplex noise (Gustavson style) ------------------------------------------------
function makeSimplex(seedValue) {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = seedValue >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 255; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  const perm = new Uint8Array(512);
  const permMod12 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255];
    permMod12[i] = perm[i] % 12;
  }
  const grad = new Float32Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]);
  const F3 = 1 / 3;
  const G3 = 1 / 6;
  return (xin, yin, zin) => {
    const sk = (xin + yin + zin) * F3;
    const i = Math.floor(xin + sk);
    const j = Math.floor(yin + sk);
    const k = Math.floor(zin + sk);
    const tt = (i + j + k) * G3;
    const x0 = xin - (i - tt);
    const y0 = yin - (j - tt);
    const z0 = zin - (k - tt);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n0 = 0, n1 = 0, n2 = 0, n3 = 0;
    let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (t0 > 0) {
      const g = permMod12[ii + perm[jj + perm[kk]]] * 3;
      t0 *= t0;
      n0 = t0 * t0 * (grad[g] * x0 + grad[g + 1] * y0 + grad[g + 2] * z0);
    }
    let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (t1 > 0) {
      const g = permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3;
      t1 *= t1;
      n1 = t1 * t1 * (grad[g] * x1 + grad[g + 1] * y1 + grad[g + 2] * z1);
    }
    let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (t2 > 0) {
      const g = permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3;
      t2 *= t2;
      n2 = t2 * t2 * (grad[g] * x2 + grad[g + 1] * y2 + grad[g + 2] * z2);
    }
    let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (t3 > 0) {
      const g = permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3;
      t3 *= t3;
      n3 = t3 * t3 * (grad[g] * x3 + grad[g + 1] * y3 + grad[g + 2] * z3);
    }
    return 32 * (n0 + n1 + n2 + n3);
  };
}
const noise = makeSimplex(9127);

// Curl of a vector potential built from three offset samples of one noise field.
const OFF1 = 19.19;
const OFF2 = 47.71;
const field = (x, y, z, o) => noise(x * NOISE_SCALE + o, y * NOISE_SCALE - o * 1.7, z * NOISE_SCALE + o * 0.3);
const vel = { x: 0, y: 0, z: 0 };
function curlAt(x, y, z, t) {
  const e = FIELD_EPS;
  const tx = t * DRIFT;
  const f1 = field(x, y, z + tx, 0);
  const f1y = field(x, y + e, z + tx, 0);
  const f1z = field(x, y, z + e + tx, 0);
  const f2 = field(x, y, z + tx, OFF1);
  const f2x = field(x + e, y, z + tx, OFF1);
  const f2z = field(x, y, z + e + tx, OFF1);
  const f3 = field(x, y, z + tx, OFF2);
  const f3x = field(x + e, y, z + tx, OFF2);
  const f3y = field(x, y + e, z + tx, OFF2);
  vel.x = (f3y - f3) - (f2z - f2);
  vel.y = (f1z - f1) - (f3x - f3);
  vel.z = (f2x - f2) - (f1y - f1);
}

const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050d10');
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);

// Tracer state.
const positions = new Float32Array(TRACERS * 3);
const speeds = new Float32Array(TRACERS);
const life = new Float32Array(TRACERS);
let seed = 771703;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const spawn = (i) => {
  const u = random();
  const v = random();
  const w = random();
  const th = u * Math.PI * 2;
  const ph = Math.acos(2 * v - 1);
  const rr = Math.cbrt(w);
  positions[i * 3] = Math.sin(ph) * Math.cos(th) * rr * ELLIPSE[0];
  positions[i * 3 + 1] = Math.cos(ph) * rr * ELLIPSE[1];
  positions[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * rr * ELLIPSE[2];
  life[i] = LIFE_MIN + random() * (LIFE_MAX - LIFE_MIN);
};
for (let i = 0; i < TRACERS; i++) spawn(i);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1).setUsage(THREE.DynamicDrawUsage));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uPixel: { value: 1 } },
  vertexShader: `
    uniform float uPixel;
    attribute float aSpeed;
    varying float vS;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vS = clamp(aSpeed, 0.0, 1.0);
      gl_PointSize = clamp((1.7 + 6.5 * vS) * uPixel * (5.5 / max(0.1, -mv.z)), 1.0, 9.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vS;
    void main() {
      vec2 q = gl_PointCoord - vec2(0.5);
      float r2 = dot(q, q);
      if (r2 > 0.25) discard;
      vec3 slow = vec3(0.07, 0.36, 0.44);
      vec3 mid = vec3(0.35, 0.9, 1.0);
      vec3 hot = vec3(0.92, 0.99, 1.0);
      vec3 col = mix(slow, mid, smoothstep(0.0, 0.6, vS));
      col = mix(col, hot, smoothstep(0.6, 1.0, vS));
      float a = exp(-r2 * 13.0) * (0.4 + 0.8 * vS);
      gl_FragColor = vec4(col * a * 1.5, a);
    }
  `,
});
const points = new THREE.Points(geometry, material);
points.frustumCulled = false;
scene.add(points);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const afterimage = new AfterimagePass(TRAIL_DAMP);
composer.addPass(afterimage);
composer.addPass(new OutputPass());

countReadout.textContent = `${TRACERS.toLocaleString('en-US')} tracers · afterimage trails`;

let pixelScale = 1;
function layout() {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  pixelScale = Math.max(0.6, Math.min(1.6, h / 720));
  material.uniforms.uPixel.value = pixelScale;
}
window.addEventListener('resize', layout);
layout();

let last = performance.now();
let meanSpeed = 0;
let readoutAt = 0;

function step(dt) {
  const posAttr = geometry.getAttribute('position');
  const speedAttr = geometry.getAttribute('aSpeed');
  let sum = 0;
  for (let i = 0; i < TRACERS; i++) {
    const ix = i * 3;
    const x = positions[ix];
    const y = positions[ix + 1];
    const z = positions[ix + 2];
    curlAt(x, y, z, last / 1000);
    const vx = vel.x * ADVECT;
    const vy = vel.y * ADVECT;
    const vz = vel.z * ADVECT;
    positions[ix] = x + vx * dt;
    positions[ix + 1] = y + vy * dt;
    positions[ix + 2] = z + vz * dt;
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
    speeds[i] = Math.min(1, speed * 0.55);
    sum += speed;
    life[i] -= dt;
    const ex = positions[ix] / ELLIPSE[0];
    const ey = positions[ix + 1] / ELLIPSE[1];
    const ez = positions[ix + 2] / ELLIPSE[2];
    if (life[i] <= 0 || ex * ex + ey * ey + ez * ez > 1.25) spawn(i);
  }
  posAttr.needsUpdate = true;
  speedAttr.needsUpdate = true;
  meanSpeed = sum / TRACERS;
}

renderer.setAnimationLoop((ms) => {
  const dt = Math.min(0.05, Math.max(0.001, (ms - last) / 1000));
  last = ms;
  step(dt);
  const t = ms / 1000;
  if (ms - readoutAt > 240) {
    speedReadout.textContent = meanSpeed.toFixed(2);
    readoutAt = ms;
  }
  const orbit = t * 0.055;
  camera.position.set(Math.sin(orbit) * 7.6, 2.2 + Math.sin(t * 0.08) * 0.5, Math.cos(orbit) * 7.6);
  camera.lookAt(0, 0.1, 0);
  composer.render();
});

renderer.render(scene, camera);
