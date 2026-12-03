/**
 * Halftone CMYK Plate Align: separates a source artwork into angled cyan, magenta, yellow, and
 * key halftone dot screens in WebGL and smoothly registers all four plates into crisp full-color
 * press alignment on scroll.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg';
const SCRUB = 0.65; // scroll scrub smoothing in seconds
const MAX_OFFSET_UV = 0.048; // peak separation of CMY plates at scroll 0
const COARSE_PITCH = 8.4; // halftone cell pitch in pixels when separated
const FINE_PITCH = 4.6; // halftone cell pitch in pixels when locked
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const driftEl = document.querySelector('[data-drift]');
const pitchEl = document.querySelector('[data-pitch]');
const statusEl = document.querySelector('[data-status]');
const markC = document.querySelector('[data-mark-c]');
const markM = document.querySelector('[data-mark-m]');
const markY = document.querySelector('[data-mark-y]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uAlign: { value: 0 },
  uMaxOffset: { value: MAX_OFFSET_UV },
  uCoarsePitch: { value: COARSE_PITCH },
  uFinePitch: { value: FINE_PITCH },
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
  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform float uAlign;
  uniform float uMaxOffset;
  uniform float uCoarsePitch;
  uniform float uFinePitch;

  vec2 coverUv(vec2 uv) {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 scale = viewAspect > imgAspect
      ? vec2(1.0, imgAspect / viewAspect)
      : vec2(viewAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  vec4 rgbToCmyk(vec3 rgb) {
    float k = 1.0 - max(max(rgb.r, rgb.g), rgb.b);
    float denom = max(1.0 - k, 0.001);
    float c = (1.0 - rgb.r - k) / denom;
    float m = (1.0 - rgb.g - k) / denom;
    float y = (1.0 - rgb.b - k) / denom;
    return clamp(vec4(c, m, y, k * 0.72), 0.0, 1.0);
  }

  float dotScreen(vec2 px, float angleRad, float pitch, float ink) {
    vec2 q = rot2(angleRad) * px / pitch;
    vec2 cell = fract(q) - 0.5;
    float dist = length(cell);
    float radius = sqrt(clamp(ink, 0.0, 1.0)) * 0.66;
    float aa = 1.2 / pitch;
    return 1.0 - smoothstep(radius - aa, radius + aa, dist);
  }

  void main() {
    float aligned = smoothstep(0.0, 1.0, clamp(uAlign, 0.0, 1.0));
    float misreg = pow(1.0 - aligned, 1.25);
    float pitch = mix(uCoarsePitch, uFinePitch, aligned);

    vec2 offC = vec2(-1.05,  0.52) * uMaxOffset * misreg;
    vec2 offM = vec2( 0.92,  0.66) * uMaxOffset * misreg;
    vec2 offY = vec2( 0.14, -1.08) * uMaxOffset * misreg;
    vec2 offK = vec2(-0.18, -0.22) * uMaxOffset * misreg;

    vec2 uvC = coverUv(clamp(vUv + offC, 0.001, 0.999));
    vec2 uvM = coverUv(clamp(vUv + offM, 0.001, 0.999));
    vec2 uvY = coverUv(clamp(vUv + offY, 0.001, 0.999));
    vec2 uvK = coverUv(clamp(vUv + offK, 0.001, 0.999));

    float cInk = rgbToCmyk(texture2D(uMap, uvC).rgb).x;
    float mInk = rgbToCmyk(texture2D(uMap, uvM).rgb).y;
    float yInk = rgbToCmyk(texture2D(uMap, uvY).rgb).z;
    float kInk = rgbToCmyk(texture2D(uMap, uvK).rgb).w;

    vec2 pxC = (vUv + offC) * uResolution;
    vec2 pxM = (vUv + offM) * uResolution;
    vec2 pxY = (vUv + offY) * uResolution;
    vec2 pxK = (vUv + offK) * uResolution;

    // Traditional offset print screen angles: C 15°, M 75°, Y 0°, K 45°.
    float covC = dotScreen(pxC, 0.2618, pitch, cInk);
    float covM = dotScreen(pxM, 1.3090, pitch, mInk);
    float covY = dotScreen(pxY, 0.0000, pitch, yInk);
    float covK = dotScreen(pxK, 0.7854, pitch, kInk);

    // Subtractive litho ink layering onto warm rag paper.
    vec3 paper = vec3(0.965, 0.945, 0.902);
    vec3 printCol = paper;
    printCol *= mix(vec3(1.0), vec3(0.06, 0.76, 0.92), covC * 0.94);
    printCol *= mix(vec3(1.0), vec3(0.92, 0.12, 0.52), covM * 0.94);
    printCol *= mix(vec3(1.0), vec3(0.98, 0.87, 0.08), covY * 0.94);
    printCol *= mix(vec3(1.0), vec3(0.11, 0.10, 0.10), covK * 0.86);

    // As plates lock tightly, blend subtle continuous ink density so final print reads lush & sharp.
    vec3 directCol = texture2D(uMap, coverUv(vUv)).rgb;
    vec3 lockedCol = mix(printCol, directCol * paper * 1.03, 0.42 * smoothstep(0.65, 1.0, aligned));

    gl_FragColor = vec4(lockedCol, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const state = { align: 0 };

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
}

function syncUI(a) {
  const misreg = Math.pow(1 - a, 1.25);
  const mm = misreg * 12.4;
  const lpi = Math.round(72 + a * 78);
  driftEl.textContent = `${mm.toFixed(1)} mm`;
  pitchEl.textContent = `${lpi} LPI`;
  statusEl.textContent = a < 0.2 ? 'SEPARATED' : a < 0.9 ? 'REGISTERING' : 'LOCKED';

  const shift = misreg * 9;
  markC.style.transform = `translate(${(-shift).toFixed(2)}px, ${(shift * 0.5).toFixed(2)}px)`;
  markM.style.transform = `translate(${(shift * 0.9).toFixed(2)}px, ${(shift * 0.6).toFixed(2)}px)`;
  markY.style.transform = `translate(${(shift * 0.15).toFixed(2)}px, ${(-shift).toFixed(2)}px)`;
}

function draw() {
  uniforms.uAlign.value = state.align;
  syncUI(state.align);
  renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
const texture = loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uImageSize.value.set(tex.image.width || 1600, tex.image.height || 1000);
  uniforms.uMap.value = tex;
  resize();
  draw();
});
uniforms.uMap.value = texture;

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate: draw,
  },
});
timeline.to(state, { align: 1, ease: 'none', duration: 1, onUpdate: draw }, 0);

resize();
draw();

new ResizeObserver(() => {
  resize();
  draw();
}).observe(stage);
