/**
 * WebGL posterize and color quantization shader.
 *
 * Scroll scrubs a continuous tonal compression from a near-photographic state down to
 * bold stepped print bands, adding ordered 4x4 Bayer dithering, topographic contour lines
 * at quantization boundaries, and a 5-ink risograph palette remapping.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the quantization lags behind the scroll
const MAX_LEVELS = 28; // starting tonal levels per channel
const MIN_LEVELS = 3.5; // deepest posterization level at the bottom of the scroll
const DITHER_MAX = 0.34; // peak ordered Bayer dither amplitude across band boundaries
const CONTOUR_STRENGTH = 0.42; // ink outline weight along quantized elevation steps
const IMAGE_URL = '/assets/depth-color.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stageLabel = document.querySelector('[data-stage-label]');
const levelsEl = document.querySelector('[data-levels]');
const ditherEl = document.querySelector('[data-dither]');
const paletteEl = document.querySelector('[data-palette]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uLevels: { value: MAX_LEVELS },
  uDither: { value: 0.04 },
  uPaletteMix: { value: 0.0 },
  uContour: { value: 0.0 },
  uZoom: { value: 1.0 },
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

  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform float uLevels;
  uniform float uDither;
  uniform float uPaletteMix;
  uniform float uContour;
  uniform float uZoom;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenAspect = res.x / max(res.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * (scale / uZoom) + 0.5;
  }

  float lumaValue(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  // 4x4 ordered Bayer matrix normalized to [-0.5, 0.5].
  float bayer4(vec2 pixel) {
    int x = int(mod(pixel.x, 4.0));
    int y = int(mod(pixel.y, 4.0));
    int idx = y * 4 + x;
    float m = 0.0;
    if (idx == 0) m = 0.0;
    else if (idx == 1) m = 8.0;
    else if (idx == 2) m = 2.0;
    else if (idx == 3) m = 10.0;
    else if (idx == 4) m = 12.0;
    else if (idx == 5) m = 4.0;
    else if (idx == 6) m = 14.0;
    else if (idx == 7) m = 6.0;
    else if (idx == 8) m = 3.0;
    else if (idx == 9) m = 11.0;
    else if (idx == 10) m = 1.0;
    else if (idx == 11) m = 9.0;
    else if (idx == 12) m = 15.0;
    else if (idx == 13) m = 7.0;
    else if (idx == 14) m = 13.0;
    else m = 5.0;
    return (m / 16.0) - 0.5;
  }

  vec3 risographPalette(float t) {
    vec3 c0 = vec3(0.078, 0.098, 0.173); // deep indigo
    vec3 c1 = vec3(0.184, 0.294, 0.431); // slate cobalt
    vec3 c2 = vec3(0.851, 0.365, 0.224); // vermilion ink
    vec3 c3 = vec3(0.941, 0.702, 0.416); // warm ochre
    vec3 c4 = vec3(0.957, 0.925, 0.878); // cream stock

    float x = clamp(t, 0.0, 1.0) * 4.0;
    if (x < 1.0) return mix(c0, c1, x);
    if (x < 2.0) return mix(c1, c2, x - 1.0);
    if (x < 3.0) return mix(c2, c3, x - 2.0);
    return mix(c3, c4, x - 3.0);
  }

  void main() {
    vec2 uv = coverUv(vUv, uResolution, uImageSize);
    vec3 src = texture2D(uMap, clamp(uv, 0.0, 1.0)).rgb;

    // Slight coarse pixel grid for the Bayer threshold so screenprint grain reads cleanly.
    float d = bayer4(floor(gl_FragCoord.xy * 0.5));
    float levels = max(2.0, uLevels);
    vec3 dithered = clamp(src + (d * uDither) / levels, 0.0, 1.0);
    vec3 quantized = floor(dithered * levels + 0.5) / levels;

    // Quantized luminance drives the 5-ink print ramp and topographic contours.
    float lum = lumaValue(src);
    float qLum = floor(clamp(lum + (d * uDither) / levels, 0.0, 1.0) * levels + 0.5) / levels;
    vec3 mapped = risographPalette(qLum);

    // Detect step transitions in neighboring pixels to ink the posterized contour edges.
    vec2 px = 1.6 / uResolution;
    float lumR = lumaValue(texture2D(uMap, clamp(uv + vec2(px.x, 0.0), 0.0, 1.0)).rgb);
    float lumU = lumaValue(texture2D(uMap, clamp(uv + vec2(0.0, px.y), 0.0, 1.0)).rgb);
    float qLumR = floor(lumR * levels + 0.5) / levels;
    float qLumU = floor(lumU * levels + 0.5) / levels;
    float edge = step(0.001, abs(qLum - qLumR) + abs(qLum - qLumU));

    vec3 color = mix(quantized, mapped, uPaletteMix);
    vec3 ink = vec3(0.06, 0.07, 0.11);
    color = mix(color, ink, edge * uContour);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  depthTest: false,
  depthWrite: false,
});
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const state = { progress: 0 };

function applyProgress(p) {
  // Exponential curve keeps level transitions visually even across the full scroll range.
  const levels = MAX_LEVELS * Math.pow(MIN_LEVELS / MAX_LEVELS, p);
  const dither = 0.04 + Math.sin(Math.min(1, p * 1.15) * Math.PI * 0.85) * DITHER_MAX;
  const paletteMix = THREE.MathUtils.smoothstep(p, 0.35, 0.96);
  const contour = THREE.MathUtils.smoothstep(p, 0.18, 0.78) * CONTOUR_STRENGTH;

  uniforms.uLevels.value = levels;
  uniforms.uDither.value = dither;
  uniforms.uPaletteMix.value = paletteMix;
  uniforms.uContour.value = contour;
  uniforms.uZoom.value = 1.0 + p * 0.08;

  levelsEl.textContent = levels >= 10 ? String(Math.round(levels)) : levels.toFixed(1);
  ditherEl.textContent = dither.toFixed(2);
  paletteEl.textContent = `${String(Math.round(paletteMix * 100)).padStart(2, '0')}%`;

  if (p < 0.3) stageLabel.textContent = 'Continuous Tone';
  else if (p < 0.72) stageLabel.textContent = 'Quantized Contours';
  else stageLabel.textContent = 'Five-Ink Screenprint';

  renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
loader.load(IMAGE_URL, (texture) => {
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  uniforms.uMap.value = texture;
  uniforms.uImageSize.value.set(texture.image.naturalWidth || 1600, texture.image.naturalHeight || 1000);
  applyProgress(state.progress);
});

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => applyProgress(state.progress),
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});

applyProgress(0);
