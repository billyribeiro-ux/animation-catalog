/**
 * Pixel sorting shader driven by scroll.
 *
 * Divides the image into crisp vertical columns and staggered per-column spans. Spans whose
 * luminance crosses the scroll-controlled threshold are sorted in a single fragment pass by
 * exact order-statistic ranking across 16 vertical samples, creating sharp vertical ribbons
 * while leaving darker regions untouched.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-08.jpg';
const COLUMNS = 320; // crisp vertical pixel-sort column count
const SCRUB = 0.75; // seconds the sort parameter lags behind scroll
const MIN_SPAN = 0.1; // span height fraction at scroll start
const MAX_SPAN = 0.58; // span height fraction at full scroll
const THRESH_START = 0.78; // luminance gate at scroll start (only highlights sort)
const THRESH_END = 0.14; // luminance gate at full scroll (most spans sort)
const SORT_DIRECTION = 1; // 1 sorts dark-to-bright upward, -1 bright-to-dark
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const threshEl = document.querySelector('[data-thresh]');
const spanEl = document.querySelector('[data-span]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// Cap DPR at 1.0 so the 16-tap span sort stays snappy under software WebGL.
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const placeholder = new THREE.DataTexture(new Uint8Array([12, 12, 14, 255]), 1, 1);
placeholder.needsUpdate = true;

const uniforms = {
  uTex: { value: placeholder },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgSize: { value: new THREE.Vector2(1600, 1000) },
  uColumns: { value: COLUMNS },
  uSpan: { value: MIN_SPAN },
  uThreshold: { value: THRESH_START },
  uDirection: { value: SORT_DIRECTION },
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

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec2 uImgSize;
  uniform float uColumns;
  uniform float uSpan;
  uniform float uThreshold;
  uniform float uDirection;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenAspect = res.x / max(1.0, res.y);
    float imgAspect = imgRes.x / max(1.0, imgRes.y);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float calcLuma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  void main() {
    vec2 uv = coverUv(vUv, uResolution, uImgSize);
    vec3 orig = texture2D(uTex, uv).rgb;

    // Quantize X into crisp vertical columns with per-column staggered span phases.
    float colIdx = floor(uv.x * uColumns);
    float colX = (colIdx + 0.5) / uColumns;
    float h1 = hash11(colIdx * 0.713 + 11.4);
    float h2 = hash11(colIdx * 1.931 + 47.2);

    float spanLen = max(0.04, uSpan * (0.55 + 0.9 * h2));
    float shift = h1 * 0.83;
    float spanId = floor((uv.y + shift) / spanLen);
    float spanBot = clamp(spanId * spanLen - shift, 0.0, 1.0);
    float spanTop = clamp((spanId + 1.0) * spanLen - shift, 0.0, 1.0);
    float spanH = max(0.001, spanTop - spanBot);

    // Quick 3-probe luminance threshold gate keeps untouched pixels razor sharp.
    float lA = calcLuma(texture2D(uTex, vec2(colX, spanBot + spanH * 0.2)).rgb);
    float lB = calcLuma(texture2D(uTex, vec2(colX, spanBot + spanH * 0.5)).rgb);
    float lC = calcLuma(texture2D(uTex, vec2(colX, spanBot + spanH * 0.8)).rgb);
    float peak = max(lA, max(lB, lC));

    if (peak < uThreshold) {
      gl_FragColor = vec4(orig, 1.0);
      return;
    }

    // Every pixel in the same (colX, spanId) samples the exact same 16 column stops.
    vec3 samples[16];
    float lumas[16];
    for (int i = 0; i < 16; i++) {
      float sy = mix(spanBot, spanTop, (float(i) + 0.5) / 16.0);
      vec3 s = texture2D(uTex, vec2(colX, sy)).rgb;
      samples[i] = s;
      lumas[i] = calcLuma(s);
    }

    float localT = clamp((uv.y - spanBot) / spanH, 0.0, 1.0);
    float targetRank = (uDirection > 0.0 ? localT : (1.0 - localT)) * 15.0;
    float r0 = floor(targetRank);
    float r1 = min(15.0, r0 + 1.0);
    float frac = targetRank - r0;

    vec3 col0 = orig;
    vec3 col1 = orig;
    for (int i = 0; i < 16; i++) {
      float rank = 0.0;
      for (int j = 0; j < 16; j++) {
        if (lumas[j] < lumas[i] || (lumas[j] == lumas[i] && j < i)) {
          rank += 1.0;
        }
      }
      if (abs(rank - r0) < 0.5) col0 = samples[i];
      if (abs(rank - r1) < 0.5) col1 = samples[i];
    }

    vec3 sorted = mix(col0, col1, frac);
    gl_FragColor = vec4(sorted, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  depthTest: false,
  depthWrite: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const state = { progress: 0 };
let lastRendered = -1;
let needsRender = true;

function renderScene() {
  const p = state.progress;
  const threshold = THRESH_START + (THRESH_END - THRESH_START) * p;
  const span = MIN_SPAN + (MAX_SPAN - MIN_SPAN) * p;

  uniforms.uThreshold.value = threshold;
  uniforms.uSpan.value = span;

  threshEl.textContent = `THRESHOLD ${threshold.toFixed(2)}`;
  spanEl.textContent = `${String(Math.round(span * 100)).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: p });

  renderer.render(scene, camera);
  lastRendered = p;
  needsRender = false;
}

new THREE.TextureLoader().load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  uniforms.uImgSize.value.set(tex.image.naturalWidth || 1600, tex.image.naturalHeight || 1000);
  needsRender = true;
  renderScene();
});

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  needsRender = true;
  renderScene();
});

function frame() {
  if (needsRender || Math.abs(state.progress - lastRendered) > 0.0001) {
    renderScene();
  }
  requestAnimationFrame(frame);
}

renderScene();
requestAnimationFrame(frame);
