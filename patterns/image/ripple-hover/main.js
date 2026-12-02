/**
 * Concentric ripple hover over an image.
 *
 * Pointer movement spawns ripple sources into a fixed-size ring buffer (a uniform array of
 * vec3: uv position plus birth time). The fragment shader sums an expanding, decaying
 * sinusoidal wavefront from every live source and displaces the sampled UVs along the radial
 * direction, with a slight per-channel lag for a glassy refraction. While the pointer rests
 * on the plate a quiet emitter keeps dropping ripples so the surface never goes dead.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_RIPPLES = 14; // live ripple sources in the uniform ring buffer
const LIFE = 2.6; // seconds a ripple travels before it is dropped
const SPEED = 0.5; // uv units per second the wavefront expands
const BAND_WIDTH = 0.065; // gaussian width of the wavefront ring
const FREQUENCY = 52.0; // spatial frequency of the sine inside the band
const DECAY = 1.05; // exponential fade per second after birth
const AMPLITUDE = 0.055; // peak uv displacement at the crest
const GLOW = 0.16; // brightness lift along live crests
const SPAWN_DISTANCE = 0.045; // minimum pointer travel (aspect corrected) between spawns
const IDLE_EVERY = 0.55; // seconds between ambient ripples while the pointer rests
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-target]');
const stage = document.querySelector('[data-stage]');
const statusEl = document.querySelector('[data-status]');
const coordsEl = document.querySelector('[data-coords]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const clockStart = performance.now();
const now = () => (performance.now() - clockStart) / 1000;

const rippleData = new Float32Array(MAX_RIPPLES * 3).fill(-1000);
let ringCursor = 0;
let lastSpawnAt = -10;
let lastSpawnX = 0;
let lastSpawnY = 0;

const uniforms = {
  uTex: { value: null },
  uTime: { value: 0 },
  uAspect: { value: 1 },
  uImageAspect: { value: 1.6 },
  uRipples: { value: rippleData },
  uLife: { value: LIFE },
  uSpeed: { value: SPEED },
  uBandWidth: { value: BAND_WIDTH },
  uFrequency: { value: FREQUENCY },
  uDecay: { value: DECAY },
  uAmplitude: { value: AMPLITUDE },
  uGlow: { value: GLOW },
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

  uniform sampler2D uTex;
  uniform float uTime;
  uniform float uAspect;
  uniform float uImageAspect;
  uniform vec3 uRipples[${MAX_RIPPLES}];
  uniform float uLife;
  uniform float uSpeed;
  uniform float uBandWidth;
  uniform float uFrequency;
  uniform float uDecay;
  uniform float uAmplitude;
  uniform float uGlow;

  vec2 coverUv(vec2 uv) {
    vec2 st = uv - 0.5;
    if (uAspect > uImageAspect) st.y *= uImageAspect / uAspect;
    else st.x *= uAspect / uImageAspect;
    return st + 0.5;
  }

  void main() {
    vec2 offset = vec2(0.0);
    float glow = 0.0;

    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec3 ripple = uRipples[i];
      float age = uTime - ripple.z;
      if (age < 0.0 || age > uLife) continue;

      vec2 d = vUv - ripple.xy;
      d.x *= uAspect;
      float dist = length(d);
      float front = age * uSpeed;
      float band = dist - front;
      float envelope = exp(-(band * band) / (uBandWidth * uBandWidth));
      float fade = exp(-age * uDecay) * (1.0 - smoothstep(uLife * 0.55, uLife, age));
      float wave = sin(band * uFrequency);
      vec2 dir = d / max(dist, 1e-4);
      offset += dir * envelope * fade * wave * uAmplitude;
      glow += envelope * fade;
    }

    // Displacement lives in aspect-corrected space; route it back through uv.
    vec2 disp = vec2(offset.x / uAspect, offset.y);

    vec3 col;
    col.r = texture2D(uTex, coverUv(vUv + disp * 1.15)).r;
    col.g = texture2D(uTex, coverUv(vUv + disp)).g;
    col.b = texture2D(uTex, coverUv(vUv + disp * 0.85)).b;
    col += glow * uGlow * vec3(1.0, 0.97, 0.9);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const loader = new THREE.TextureLoader();
uniforms.uTex.value = loader.load('/assets/abstract-05.jpg', (tex) => {
  uniforms.uImageAspect.value = tex.image.width / tex.image.height;
});

function spawn(x, y, t) {
  const i = ringCursor * 3;
  rippleData[i] = x;
  rippleData[i + 1] = y;
  rippleData[i + 2] = t;
  ringCursor = (ringCursor + 1) % MAX_RIPPLES;
  lastSpawnAt = t;
  lastSpawnX = x;
  lastSpawnY = y;
}

let pointerUv = { x: 0.5, y: 0.5 };
let hovered = false;

function toUv(event) {
  const rect = plate.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: 1 - (event.clientY - rect.top) / rect.height,
  };
}

plate.addEventListener('pointerenter', (event) => {
  hovered = true;
  pointerUv = toUv(event);
  statusEl.textContent = 'Refraction active';
  spawn(pointerUv.x, pointerUv.y, now());
});

plate.addEventListener('pointermove', (event) => {
  pointerUv = toUv(event);
  const dx = (pointerUv.x - lastSpawnX) * uniforms.uAspect.value;
  const dy = pointerUv.y - lastSpawnY;
  if (Math.hypot(dx, dy) > SPAWN_DISTANCE) {
    spawn(pointerUv.x, pointerUv.y, now());
  }
});

plate.addEventListener('pointerleave', () => {
  hovered = false;
  statusEl.textContent = 'Move across the plate';
});

let lastReadout = 0;

renderer.setAnimationLoop(() => {
  const t = now();
  uniforms.uTime.value = t;

  // While the pointer rests on the plate, keep dropping quiet ripples under it.
  if (hovered && t - lastSpawnAt > IDLE_EVERY) {
    spawn(pointerUv.x + (Math.random() - 0.5) * 0.02, pointerUv.y + (Math.random() - 0.5) * 0.02, t);
  }

  if (t - lastReadout > 0.12) {
    lastReadout = t;
    coordsEl.textContent = `Pointer ${pointerUv.x.toFixed(2)} · ${pointerUv.y.toFixed(2)}`;
  }

  renderer.render(scene, camera);
});

new ResizeObserver(() => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uAspect.value = w / h;
}).observe(stage);
