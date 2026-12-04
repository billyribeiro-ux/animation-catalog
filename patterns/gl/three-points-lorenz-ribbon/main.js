/**
 * Lorenz strange attractor. A single canonical trajectory is integrated once, swept into a
 * TubeGeometry "ribbon" and shaded additively with a light pulse running along its length.
 * On top, thousands of tracers integrate dx = σ(y−x), dy = x(ρ−z)−y, dz = xy−βz on the CPU
 * every frame from scattered starts, rendered as additive sprites that glow with speed and
 * respawn when they leave the attractor.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIGMA = 10; // Lorenz σ
const RHO = 28; // Lorenz ρ
const BETA = 8 / 3; // Lorenz β
const TRACERS = 5000; // streaming particles
const TRACER_DT = 0.006; // integration step per substep
const MAX_SUBSTEPS = 6; // substeps per frame at most (walls the cost on slow frames)
const LIFE_MIN = 4; // shortest tracer lifespan, seconds
const LIFE_MAX = 10; // longest tracer lifespan, seconds
const SCENE_SCALE = 0.115; // Lorenz units to scene units
const SCENE_CENTER_Z = 26; // attractor centre height, Lorenz units
const RIBBON_RADIUS = 0.032; // tube radius of the ribbon
const RIBBON_SEGMENTS = 1300; // tubular segments of the ribbon
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const respawnReadout = document.querySelector('[data-respawn]');
const tracersReadout = document.querySelector('[data-tracers]');

let seed = 31337;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const lerp = (a, b, t) => a + (b - a) * t;
const toScene = (x, y, z) => new THREE.Vector3(x * SCENE_SCALE, (z - SCENE_CENTER_Z) * SCENE_SCALE, y * SCENE_SCALE);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0614');
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);

// --- The ribbon: one canonical trajectory swept into a tube ------------------------------------
const ribbonPoints = [];
{
  let x = 0.6, y = 0.8, z = 18;
  for (let i = 0; i < 200; i++) {
    const dx = SIGMA * (y - x);
    const dy = x * (RHO - z) - y;
    const dz = x * y - BETA * z;
    x += dx * 0.01; y += dy * 0.01; z += dz * 0.01;
  }
  for (let i = 0; i < 3200; i++) {
    const dx = SIGMA * (y - x);
    const dy = x * (RHO - z) - y;
    const dz = x * y - BETA * z;
    x += dx * 0.01; y += dy * 0.01; z += dz * 0.01;
    if (i % 2 === 0) ribbonPoints.push(toScene(x, y, z));
  }
}
const curve = new THREE.CatmullRomCurve3(ribbonPoints, false, 'catmullrom', 0.5);
const ribbonMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec3 violet = vec3(0.42, 0.32, 1.0);
      vec3 magenta = vec3(1.0, 0.35, 0.85);
      vec3 col = mix(violet, magenta, vUv.x);
      float pulse = 0.5 + 0.5 * sin(vUv.x * 110.0 - uTime * 2.4);
      float a = 0.09 + 0.34 * pulse * pulse * pulse;
      gl_FragColor = vec4(col * a * 1.7, a);
    }
  `,
});
const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, RIBBON_SEGMENTS, RIBBON_RADIUS, 5, false), ribbonMaterial);
scene.add(ribbon);

// --- The stream: tracers integrating the same equations ---------------------------------------
const positions = new Float32Array(TRACERS * 3);
const state = new Float32Array(TRACERS * 3); // raw Lorenz coordinates
const glow = new Float32Array(TRACERS);
const tints = new Float32Array(TRACERS * 3);
const sizes = new Float32Array(TRACERS);
const life = new Float32Array(TRACERS);
let respawns = 0;
const VIOLET = [0.58, 0.38, 1.0];
const MAGENTA = [1.0, 0.4, 0.85];
const CYAN = [0.72, 0.95, 1.0];
const respawn = (i) => {
  state[i * 3] = (random() - 0.5) * 14;
  state[i * 3 + 1] = (random() - 0.5) * 14;
  state[i * 3 + 2] = 10 + random() * 14;
  life[i] = LIFE_MIN + random() * (LIFE_MAX - LIFE_MIN);
};
for (let i = 0; i < TRACERS; i++) {
  respawn(i);
  life[i] = random() * LIFE_MAX; // desynchronise the first deaths
  const pick = random();
  const a = pick < 0.12 ? CYAN : pick < 0.56 ? VIOLET : MAGENTA;
  const b = pick < 0.12 ? MAGENTA : pick < 0.56 ? CYAN : VIOLET;
  const m = random();
  tints[i * 3] = lerp(a[0], b[0], m);
  tints[i * 3 + 1] = lerp(a[1], b[1], m);
  tints[i * 3 + 2] = lerp(a[2], b[2], m);
  sizes[i] = 6 + random() * 7;
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute('aTint', new THREE.BufferAttribute(tints, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

const tracerMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uPixel: { value: 1 } },
  vertexShader: `
    uniform float uPixel;
    attribute float aGlow;
    attribute vec3 aTint;
    attribute float aSize;
    varying vec3 vTint;
    varying float vGlow;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vGlow = aGlow;
      vTint = aTint;
      gl_PointSize = clamp(aSize * (0.55 + 0.45 * aGlow) * uPixel * (5.0 / max(0.1, -mv.z)), 1.0, 10.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vTint;
    varying float vGlow;
    void main() {
      vec2 q = gl_PointCoord - vec2(0.5);
      float r2 = dot(q, q);
      if (r2 > 0.25) discard;
      float a = exp(-r2 * 10.0) * (0.35 + 0.65 * vGlow);
      gl_FragColor = vec4(vTint * a * 1.4, a);
    }
  `,
});
const tracers = new THREE.Points(geometry, tracerMaterial);
tracers.frustumCulled = false;
scene.add(tracers);

tracersReadout.textContent = `${TRACERS.toLocaleString('en-US')} streaming tracers`;

function integrate(dt) {
  const posAttr = geometry.getAttribute('position');
  const glowAttr = geometry.getAttribute('aGlow');
  const substeps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.round(dt / TRACER_DT)));
  const h = TRACER_DT;
  for (let i = 0; i < TRACERS; i++) {
    const ix = i * 3;
    let x = state[ix];
    let y = state[ix + 1];
    let z = state[ix + 2];
    let dx = 0, dy = 0, dz = 0;
    for (let s = 0; s < substeps; s++) {
      dx = SIGMA * (y - x);
      dy = x * (RHO - z) - y;
      dz = x * y - BETA * z;
      x += dx * h;
      y += dy * h;
      z += dz * h;
    }
    state[ix] = x;
    state[ix + 1] = y;
    state[ix + 2] = z;
    positions[ix] = x * SCENE_SCALE;
    positions[ix + 1] = (z - SCENE_CENTER_Z) * SCENE_SCALE;
    positions[ix + 2] = y * SCENE_SCALE;
    const speed = Math.sqrt(dx * dx + dy * dy + dz * dz) / h;
    glow[i] = Math.min(1, speed * 0.02);
    life[i] -= dt;
    if (life[i] <= 0 || Math.abs(x) > 60 || Math.abs(z) > 60) {
      respawn(i);
      respawns++;
    }
  }
  posAttr.needsUpdate = true;
  glowAttr.needsUpdate = true;
  respawnReadout.textContent = respawns.toLocaleString('en-US');
}

let pixelScale = 1;
function layout() {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  pixelScale = Math.max(0.6, Math.min(1.6, h / 720));
  tracerMaterial.uniforms.uPixel.value = pixelScale;
}
window.addEventListener('resize', layout);
layout();

renderer.render(scene, camera);

let lastMs = performance.now();
renderer.setAnimationLoop((ms) => {
  const dt = Math.min(0.05, Math.max(0.001, (ms - lastMs) / 1000));
  lastMs = ms;
  integrate(dt);
  const t = ms / 1000;
  ribbonMaterial.uniforms.uTime.value = t;
  const orbit = t * 0.045;
  camera.position.set(Math.sin(orbit) * 7.2, 1.9 + Math.sin(t * 0.07) * 0.7, Math.cos(orbit) * 7.2);
  camera.lookAt(0, 0.3, 0);
  renderer.render(scene, camera);
});
