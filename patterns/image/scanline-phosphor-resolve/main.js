/**
 * Scanline Phosphor Resolve: a scroll-scrubbed WebGL shader materializes a studio photograph
 * out of glowing horizontal CRT phosphor scanlines that tighten in pitch and duty cycle until
 * the frame locks into full photographic clarity.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const SCRUB = 0.65; // scroll scrub smoothing in seconds
const MIN_LINES = 44; // coarse horizontal scanline count at scroll start
const MAX_LINES = 420; // fine scanline count before resolving cleanly
const PHOSPHOR_GLOW = 1.65; // bloom intensity on bright scanline peaks
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const linesEl = document.querySelector('[data-lines]');
const pctEl = document.querySelector('[data-pct]');
const modeEl = document.querySelector('[data-mode]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uResolve: { value: 0 },
  uTime: { value: 0 },
  uMinLines: { value: MIN_LINES },
  uMaxLines: { value: MAX_LINES },
  uGlow: { value: PHOSPHOR_GLOW },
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
  uniform float uResolve;
  uniform float uTime;
  uniform float uMinLines;
  uniform float uMaxLines;
  uniform float uGlow;

  vec2 coverUv(vec2 uv) {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 scale = viewAspect > imgAspect
      ? vec2(1.0, imgAspect / viewAspect)
      : vec2(viewAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  float hash11(float p) {
    return fract(sin(p * 127.1) * 43758.5453);
  }

  void main() {
    float r = clamp(uResolve, 0.0, 1.0);
    float scanStrength = 1.0 - smoothstep(0.68, 0.99, r);

    // Line count tightens exponentially as the beam focuses.
    float lineCount = mix(uMinLines, uMaxLines, pow(r, 1.45));
    float rowId = floor(vUv.y * lineCount);
    float rowFrac = fract(vUv.y * lineCount);

    // Slight horizontal beam sync jitter that vanishes as focus locks.
    float jitter = (hash11(rowId + floor(uTime * 14.0)) - 0.5) * 0.016 * pow(1.0 - r, 2.0);
    vec2 uv = coverUv(vec2(vUv.x + jitter, vUv.y));

    // Quantize vertical sampling gently to each scanline while unresolved.
    float quantY = (rowId + 0.5) / lineCount;
    vec2 quantUv = coverUv(vec2(vUv.x + jitter, mix(quantY, vUv.y, smoothstep(0.15, 0.82, r))));

    // Horizontal phosphor persistence smears highlights slightly along the beam sweep.
    float smear = 0.008 * (1.0 - r);
    vec3 colC = texture2D(uMap, clamp(quantUv, 0.001, 0.999)).rgb;
    vec3 colL = texture2D(uMap, clamp(quantUv - vec2(smear, 0.0), 0.001, 0.999)).rgb;
    vec3 colR = texture2D(uMap, clamp(quantUv + vec2(smear, 0.0), 0.001, 0.999)).rgb;
    vec3 beamCol = colC * 0.62 + (colL + colR) * 0.19;

    // Phosphor color cast shifts from luminous cool-green/amber CRT into natural studio color.
    float lumaVal = dot(beamCol, vec3(0.299, 0.587, 0.114));
    vec3 phosphorTint = mix(vec3(0.55, 0.98, 0.72), vec3(0.95, 1.02, 0.84), lumaVal);
    vec3 crtColor = mix(beamCol, beamCol * phosphorTint * 1.15, (1.0 - smoothstep(0.0, 0.78, r)) * 0.72);

    // Horizontal scanline beam profile: narrow glowing slit at 0, widening into seamless fill at 1.
    float beamWidth = mix(0.24, 0.52, r);
    float distCenter = abs(rowFrac - 0.5);
    float slit = 1.0 - smoothstep(beamWidth * 0.35, beamWidth, distCenter);
    float halo = exp(-((distCenter * 3.8) * (distCenter * 3.8))) * uGlow * (0.45 + 0.55 * lumaVal);

    vec3 scanResult = crtColor * (slit * 1.25 + halo * 0.45);

    // Crisp native photograph at full resolve.
    vec3 cleanPhoto = texture2D(uMap, clamp(uv, 0.001, 0.999)).rgb;
    vec3 finalColor = mix(cleanPhoto, scanResult, scanStrength);

    // Gentle dark tube vignette fading away as the photograph locks in.
    vec2 centered = vUv * 2.0 - 1.0;
    float vig = 1.0 - dot(centered, centered) * 0.24 * scanStrength;
    finalColor *= vig;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const state = { resolve: 0 };

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
}

function updateUI(r) {
  const lines = Math.round(MIN_LINES + (MAX_LINES - MIN_LINES) * Math.pow(r, 1.45));
  linesEl.textContent = r > 0.96 ? 'NATIVE' : `${String(lines).padStart(3, '0')} LINES`;
  pctEl.textContent = `${String(Math.round(r * 100)).padStart(3, '0')}%`;
  modeEl.textContent = r < 0.2 ? 'SCANLINE' : r < 0.88 ? 'FOCUSING' : 'LOCKED';
}

const loader = new THREE.TextureLoader();
const texture = loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uImageSize.value.set(tex.image.width || 1600, tex.image.height || 1000);
  uniforms.uMap.value = tex;
  resize();
  renderer.render(scene, camera);
});
uniforms.uMap.value = texture;

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { resolve: 1, ease: 'none', duration: 1 }, 0);

resize();
updateUI(0);
renderer.render(scene, camera);

new ResizeObserver(() => {
  resize();
  renderer.render(scene, camera);
}).observe(stage);

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms * 0.001;
  uniforms.uResolve.value = state.resolve;
  updateUI(state.resolve);
  renderer.render(scene, camera);
});
