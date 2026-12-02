/**
 * Cross-dissolve luma matte: a Three.js orthographic shader plane transitions between two
 * photographs via a soft organic luma-matte driven by a procedural fBm noise gradient
 * blended with a subtle diagonal directional ramp.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the luma-matte wipe lags behind scroll
const NOISE_SCALE = 3.4; // spatial frequency of the organic noise matte
const NOISE_WEIGHT = 0.68; // blend between directional gradient (0) and organic noise (1)
const FEATHER = 0.16; // softness width of the dissolving matte edge
const EDGE_GLOW = 0.28; // warm luminous highlight right along the active matte rim
const START_PROGRESS = 0.06; // subtle initial progress at scroll 0
const END_PROGRESS = 0.96; // final settled progress at scroll 100%
// ---------------------------------------------------------------------------------------------

const host = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uProgress;
  uniform float uViewAspect;
  uniform float uImgAspect;
  uniform float uNoiseScale;
  uniform float uNoiseWeight;
  uniform float uFeather;
  uniform float uEdgeGlow;

  vec2 coverUv(vec2 uv, float viewA, float imgA) {
    vec2 scaled = uv - 0.5;
    if (viewA > imgA) {
      scaled.y *= imgA / viewA;
    } else {
      scaled.x *= viewA / imgA;
    }
    return scaled + 0.5;
  }

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float valNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash2(i);
    float b = hash2(i + vec2(1.0, 0.0));
    float c = hash2(i + vec2(0.0, 1.0));
    float d = hash2(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbmNoise(vec2 p) {
    float sum = 0.0;
    float amp = 0.54;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      sum += amp * valNoise(p);
      p = rot * p * 2.02 + vec2(1.7, 3.1);
      amp *= 0.48;
    }
    return sum;
  }

  void main() {
    vec2 uv = coverUv(vUv, uViewAspect, uImgAspect);

    // Aspect-corrected coordinates for isotropic organic noise blobs.
    vec2 noisePos = vec2((vUv.x - 0.5) * uViewAspect, vUv.y - 0.5) * uNoiseScale + vec2(2.4, 1.8);
    float warp = fbmNoise(noisePos + vec2(0.8, -0.6));
    float organic = fbmNoise(noisePos + warp * 0.85);

    // Gentle diagonal directional sweep blended with procedural organic noise.
    float diag = (vUv.x * 0.65 + (1.0 - vUv.y) * 0.35);
    float lumaField = mix(diag, organic, uNoiseWeight);

    // Map progress across [0 - feather, 1 + feather] so both endpoints resolve cleanly.
    float threshold = mix(-uFeather, 1.0 + uFeather, uProgress);
    float wipe = 1.0 - smoothstep(threshold - uFeather, threshold + uFeather, lumaField);

    // Subtle organic UV drift near the active dissolve boundary.
    float edgeBand = 4.0 * wipe * (1.0 - wipe);
    vec2 drift = vec2(warp - 0.5, organic - 0.5) * 0.025 * edgeBand;

    vec3 colA = texture2D(uTexA, clamp(uv + drift, 0.002, 0.998)).rgb;
    vec3 colB = texture2D(uTexB, clamp(uv - drift, 0.002, 0.998)).rgb;

    vec3 mixed = mix(colA, colB, wipe);
    // Warm sunlit luma rim tracing the organic dissolve edge.
    vec3 rimTint = vec3(0.96, 0.78, 0.52);
    mixed += rimTint * edgeBand * uEdgeGlow;

    gl_FragColor = vec4(mixed, 1.0);
  }
`;

const uniforms = {
  uTexA: { value: null },
  uTexB: { value: null },
  uProgress: { value: START_PROGRESS },
  uViewAspect: { value: window.innerWidth / window.innerHeight },
  uImgAspect: { value: 1.6 },
  uNoiseScale: { value: NOISE_SCALE },
  uNoiseWeight: { value: NOISE_WEIGHT },
  uFeather: { value: FEATHER },
  uEdgeGlow: { value: EDGE_GLOW },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const state = { progress: 0 };

function renderFrame() {
  const mapped = START_PROGRESS + (END_PROGRESS - START_PROGRESS) * state.progress;
  uniforms.uProgress.value = mapped;

  const pct = Math.round(mapped * 100);
  pctEl.textContent = `${String(pct).padStart(2, '0')}%`;
  fillEl.style.width = `${pct}%`;
  phaseEl.textContent =
    mapped < 0.25
      ? 'PLATE A — OCHRE DUNE'
      : mapped < 0.75
        ? 'LUMA MATTE — DISSOLVING'
        : 'PLATE B — SPECTRAL NIGHT';

  renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
const setupTexture = (url, slot) => {
  const tex = loader.load(url, () => {
    renderFrame();
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms[slot].value = tex;
};

setupTexture('/assets/abstract-05.jpg', 'uTexA');
setupTexture('/assets/abstract-01.jpg', 'uTexB');

// Render initial state synchronously before scroll timeline setup.
renderFrame();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: renderFrame,
}, 0);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uViewAspect.value = window.innerWidth / window.innerHeight;
  renderFrame();
  ScrollTrigger.refresh();
});
