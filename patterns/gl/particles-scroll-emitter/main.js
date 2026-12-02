/**
 * Scroll-velocity particle emitter.
 *
 * A fixed three.js canvas sits behind a tall page. Scroll speed is measured as the change in
 * window.scrollY per second, smoothed with an exponential decay, and it drives everything:
 * the emission rate of the spark pool, the initial lift of each spark, the flare of the seam
 * glow and the draft meter in the copy. The pool is a ring buffer integrated in wall-clock
 * sub-steps, so even at a few frames per second the burst is correct when it is captured.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const POOL = 9000; // sparks in the ring buffer
const BASE_RATE = 70; // sparks per second at rest
const RATE_GAIN = 300; // extra sparks per second per world-unit of scroll speed
const RATE_MAX = 4200; // emission ceiling
const LIFT_MIN = 2.0; // initial upward speed, slow end
const LIFT_MAX = 4.6; // initial upward speed, fast end
const GRAVITY = -1.7; // world units per second squared
const DRAG = 0.985; // per-60Hz-frame horizontal damping
const LIFE_MIN = 1.1; // spark lifetime, short end
const LIFE_MAX = 2.3; // spark lifetime, long end
const FLARE_DECAY = 3.2; // 1/s smoothing on the velocity signal
const PREWARM = 1.6; // seconds simulated before the first frame
const SEAM_Y = -2.45; // emitter height in world units
const SEAM_HALF = 3.2; // emitter half width
const POINT_SCALE = 0.02; // point size factor against the drawing-buffer height
// ---------------------------------------------------------------------------------------------

const canvasEl = document.querySelector('[data-canvas]');
const draftValue = document.querySelector('[data-draft]');
const draftFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0.6, 9.2);
camera.lookAt(0, 0.1, 0);

// Spark pool state.
const px = new Float32Array(POOL);
const py = new Float32Array(POOL);
const pz = new Float32Array(POOL);
const vx = new Float32Array(POOL);
const vy = new Float32Array(POOL);
const vz = new Float32Array(POOL);
const age = new Float32Array(POOL);
const life = new Float32Array(POOL);
const size = new Float32Array(POOL);
for (let i = 0; i < POOL; i++) py[i] = -999;

const positions = new Float32Array(POOL * 3);
const colors = new Float32Array(POOL * 3);
const alphas = new Float32Array(POOL);
const sizeAttr = new Float32Array(POOL);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizeAttr, 1).setUsage(THREE.DynamicDrawUsage));

const sparkMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uScale: { value: 1 } },
  vertexShader: `
    attribute vec3 aColor;
    attribute float aAlpha;
    attribute float aSize;
    uniform float uScale;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vColor = aColor;
      vAlpha = aAlpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (uScale / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.06, d) * vAlpha;
      gl_FragColor = vec4(vColor, a);
    }
  `,
});
const sparks = new THREE.Points(geometry, sparkMaterial);
sparks.frustumCulled = false;
scene.add(sparks);

// The seam: an additive glow plate at the emitter that flares with scroll velocity.
const glow = new THREE.Mesh(
  new THREE.PlaneGeometry(9.5, 3.2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uFlare: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uFlare;
      void main() {
        vec2 d = (vUv - 0.5) * vec2(2.2, 4.2);
        float g = exp(-dot(d, d) * 3.0);
        vec3 core = mix(vec3(1.0, 0.45, 0.14), vec3(1.0, 0.8, 0.5), uFlare * 0.5);
        gl_FragColor = vec4(core * g * (0.45 + uFlare * 0.85), g);
      }
    `,
  })
);
glow.position.set(0, SEAM_Y + 0.5, -0.5);
scene.add(glow);

let cursor = 0;
let acc = 0;
let velWorld = 0;
let prevY = window.scrollY;

function spawn(boost) {
  const i = cursor;
  cursor = (cursor + 1) % POOL;
  px[i] = (Math.random() * 2 - 1) * SEAM_HALF;
  py[i] = SEAM_Y + Math.random() * 0.2;
  pz[i] = (Math.random() * 2 - 1) * 0.35;
  vx[i] = (Math.random() * 2 - 1) * 0.8;
  vy[i] = (LIFT_MIN + Math.random() * (LIFT_MAX - LIFT_MIN)) * boost;
  vz[i] = (Math.random() * 2 - 1) * 0.3;
  age[i] = 0;
  life[i] = LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN);
  size[i] = 1.4 + Math.random() * 2.4;
}

function step(sdt, rate) {
  acc += rate * sdt;
  let n = Math.min(600, Math.floor(acc));
  acc -= n;
  const boost = 1 + Math.min(1.3, velWorld * 0.04);
  const dragF = Math.pow(DRAG, sdt * 60);
  while (n > 0) {
    n--;
    spawn(boost);
  }
  for (let i = 0; i < POOL; i++) {
    if (life[i] <= 0) continue;
    age[i] += sdt;
    if (age[i] >= life[i]) {
      life[i] = 0;
      py[i] = -999;
      continue;
    }
    vy[i] += GRAVITY * sdt;
    vx[i] *= dragF;
    vz[i] *= dragF;
    px[i] += vx[i] * sdt + Math.sin((age[i] * 4.0 + i) * 1.7) * 0.22 * sdt;
    py[i] += vy[i] * sdt;
    pz[i] += vz[i] * sdt;
  }
}

function sync() {
  for (let i = 0; i < POOL; i++) {
    const j = i * 3;
    if (life[i] <= 0) {
      alphas[i] = 0;
      sizeAttr[i] = 0;
      continue;
    }
    const f = age[i] / life[i];
    positions[j] = px[i];
    positions[j + 1] = py[i];
    positions[j + 2] = pz[i];
    const cool = f * f;
    colors[j] = 1.0;
    colors[j + 1] = 0.85 - 0.67 * cool;
    colors[j + 2] = 0.55 - 0.5 * cool * f;
    alphas[i] = Math.sin(f * Math.PI) * 0.85;
    sizeAttr[i] = size[i];
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.aColor.needsUpdate = true;
  geometry.attributes.aAlpha.needsUpdate = true;
  geometry.attributes.aSize.needsUpdate = true;
}

function layout() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  sparkMaterial.uniforms.uScale.value = renderer.domElement.height * POINT_SCALE;
}
window.addEventListener('resize', layout);
layout();

// Warm the furnace so the first captured frame already shows resting sparks.
for (let s = 0; s < Math.round(PREWARM / 0.033); s++) step(0.033, BASE_RATE);
sync();

let last = performance.now();
renderer.setAnimationLoop((ms) => {
  const dt = Math.min(0.35, Math.max(0.0005, (ms - last) / 1000));
  last = ms;
  const y = window.scrollY;
  const vPx = (y - prevY) / dt;
  prevY = y;
  const worldPerPx = 7.45 / window.innerHeight;
  velWorld += (Math.abs(vPx) * worldPerPx - velWorld) * Math.min(1, dt * FLARE_DECAY);
  const rate = BASE_RATE + Math.min(RATE_MAX, velWorld * RATE_GAIN);
  const sub = Math.max(1, Math.min(10, Math.ceil(dt / 0.033)));
  const sdt = dt / sub;
  for (let s = 0; s < sub; s++) step(sdt, rate);
  sync();
  const flare = Math.min(1, velWorld / 12);
  glow.material.uniforms.uFlare.value = flare;
  glow.scale.setScalar(1 + flare * 0.45);
  draftValue.textContent = `${(velWorld * 0.18).toFixed(2)} m/s`;
  draftFill.style.transform = `scaleX(${Math.min(1, velWorld / 28).toFixed(3)})`;
  renderer.render(scene, camera);
});
