/**
 * WebGL mosaic shader. Scroll scrubs a quantized glass-tile grid from coarse bevelled
 * tesserae with visible grout and per-tile refraction down into the crisp full-resolution
 * artwork. Re-renders on demand so scroll stops settle cleanly under software WebGL.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the mosaic resolution lags behind scroll
const MIN_COLS = 10; // coarsest horizontal tile count at scroll 0%
const MAX_COLS = 160; // finest horizontal tile count before blending to full image
const GROUT_WIDTH = 0.065; // dark grout seam thickness inside each tile cell
const BEVEL_STRENGTH = 0.24; // glass edge specular/shadow intensity on each tile
const REFRACT_OFFSET = 0.018; // subtle inner-tile lens shift inside each tessera
const IMAGE_URL = '/assets/abstract-01.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const gridEl = document.querySelector('[data-grid]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTexture: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageAspect: { value: 1.6 },
  uProgress: { value: 0 },
  uMinCols: { value: MIN_COLS },
  uMaxCols: { value: MAX_COLS },
  uGrout: { value: GROUT_WIDTH },
  uBevel: { value: BEVEL_STRENGTH },
  uRefract: { value: REFRACT_OFFSET },
  uReady: { value: 0 },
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

  uniform sampler2D uTexture;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  uniform float uProgress;
  uniform float uMinCols;
  uniform float uMaxCols;
  uniform float uGrout;
  uniform float uBevel;
  uniform float uRefract;
  uniform float uReady;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 s = vec2(1.0);
    if (viewAspect > imgAspect) {
      s.y = imgAspect / viewAspect;
    } else {
      s.x = viewAspect / imgAspect;
    }
    return (uv - 0.5) * s + 0.5;
  }

  float tileHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    if (uReady < 0.5) {
      gl_FragColor = vec4(0.07, 0.07, 0.08, 1.0);
      return;
    }
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    vec2 fullUv = coverUv(vUv, viewAspect, uImageAspect);
    vec3 sharpCol = texture2D(uTexture, fullUv).rgb;

    // Exponentially subdivide columns across scroll so mid-scroll shows clear medium tesserae.
    float cols = uMinCols * pow(uMaxCols / uMinCols, clamp(uProgress, 0.0, 1.0));
    float rows = max(1.0, cols / viewAspect);
    vec2 grid = vec2(cols, rows);

    vec2 cellId = floor(vUv * grid);
    vec2 cellLocal = fract(vUv * grid);
    vec2 cellCenter = (cellId + 0.5) / grid;

    // Subtle per-tile glass refraction offset toward tile edges.
    float h = tileHash(cellId);
    vec2 jitter = (vec2(h, fract(h * 17.3)) - 0.5) * 0.012 * (1.0 - uProgress);
    vec2 lens = (cellLocal - 0.5) * uRefract * (1.0 - uProgress * 0.85);
    vec2 tileUv = clamp(coverUv(cellCenter + jitter, viewAspect, uImageAspect) + lens, 0.002, 0.998);
    vec3 tileCol = texture2D(uTexture, tileUv).rgb;

    // Directional bevel highlights on top-left and shadow on bottom-right of each tile.
    float mosaicStrength = 1.0 - smoothstep(0.84, 1.0, uProgress);
    float topLeft = smoothstep(0.24, 0.0, min(cellLocal.x, 1.0 - cellLocal.y));
    float botRight = smoothstep(0.24, 0.0, min(1.0 - cellLocal.x, cellLocal.y));
    tileCol += vec3(topLeft * uBevel - botRight * uBevel * 0.85) * mosaicStrength;
    tileCol *= 0.94 + 0.12 * h * mosaicStrength;

    // Crisp dark grout lines between tiles.
    float edgeDist = min(min(cellLocal.x, 1.0 - cellLocal.x), min(cellLocal.y, 1.0 - cellLocal.y));
    float groutWidth = uGrout * (1.0 - uProgress * 0.55);
    float groutMask = smoothstep(groutWidth * 0.5, groutWidth, edgeDist);
    vec3 groutCol = vec3(0.06, 0.065, 0.075);
    vec3 mosaicCol = mix(groutCol, tileCol, mix(1.0, groutMask, mosaicStrength));

    vec3 finalCol = mix(mosaicCol, sharpCol, smoothstep(0.86, 1.0, uProgress));
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function draw() {
  renderer.render(scene, camera);
}

function updateReadout(progress) {
  const aspect = uniforms.uResolution.value.x / Math.max(1, uniforms.uResolution.value.y);
  const cols = Math.round(MIN_COLS * Math.pow(MAX_COLS / MIN_COLS, progress));
  const rows = Math.max(1, Math.round(cols / aspect));
  gridEl.textContent = progress > 0.94
    ? 'NATIVE RES'
    : `${String(cols).padStart(3, '0')} × ${String(rows).padStart(3, '0')}`;
  stateEl.textContent = progress < 0.35 ? 'COARSE' : progress < 0.82 ? 'FACETED' : 'RESOLVED';
  gsap.set(fillEl, { scaleX: progress });
}

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  updateReadout(uniforms.uProgress.value);
  draw();
}

new ResizeObserver(resize).observe(stage);
resize();

new THREE.TextureLoader().load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uTexture.value = tex;
  uniforms.uImageAspect.value = tex.image.width / tex.image.height;
  uniforms.uReady.value = 1;
  draw();
});

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    uniforms.uProgress.value = state.progress;
    updateReadout(state.progress);
    draw();
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
