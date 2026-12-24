/**
 * Electrophoretic E-Ink Refresh.
 *
 * A scroll-scrubbed WebGL shader simulates a 4-bit Carta e-paper display turning from Plate I
 * to Plate II through a real biphasic waveform: microcapsule particle swirl, a full-panel
 * inverse flash with residual ghosting of the outgoing image, and a crisp matte settle.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the refresh lags behind scroll
const DITHER_LEVELS = 16.0; // 4-bit grayscale steps
const SWIRL_STRENGTH = 0.042; // microcapsule particle displacement during voltage pulse
const GHOST_DECAY = 0.36; // strength of outgoing plate ghost during inverse beat
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const voltageEl = document.querySelector('[data-voltage]');
const ghostEl = document.querySelector('[data-ghost]');
const fillEl = document.querySelector('[data-fill]');
const folioTop = document.querySelector('[data-folio-top]');
const folioBot = document.querySelector('[data-folio-bot]');
const folioTitle = document.querySelector('[data-folio-title]');
const folioNum = document.querySelector('[data-folio-num]');
const folioState = document.querySelector('[data-folio-state]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const makeFallback = (seedVal) => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 64);
  grad.addColorStop(0, seedVal ? '#d8d3c5' : '#40403c');
  grad.addColorStop(1, seedVal ? '#353430' : '#d5d0c3');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  uTexA: { value: makeFallback(0) },
  uTexB: { value: makeFallback(1) },
  uNoise: { value: makeFallback(0) },
  uProgress: { value: 0 },
  uResolution: { value: new THREE.Vector2(600, 520) },
  uTexAspectA: { value: 1.6 },
  uTexAspectB: { value: 1.6 },
  uDitherLevels: { value: DITHER_LEVELS },
  uSwirlStrength: { value: reduced ? 0.008 : SWIRL_STRENGTH },
  uGhostDecay: { value: GHOST_DECAY },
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

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform sampler2D uNoise;
  uniform float uProgress;
  uniform vec2 uResolution;
  uniform float uTexAspectA;
  uniform float uTexAspectB;
  uniform float uDitherLevels;
  uniform float uSwirlStrength;
  uniform float uGhostDecay;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float bayer4(vec2 px) {
    vec2 cell = mod(floor(px), 4.0);
    int x = int(cell.x);
    int y = int(cell.y);
    int idx = y * 4 + x;
    if (idx == 0) return 0.0 / 16.0;
    if (idx == 1) return 8.0 / 16.0;
    if (idx == 2) return 2.0 / 16.0;
    if (idx == 3) return 10.0 / 16.0;
    if (idx == 4) return 12.0 / 16.0;
    if (idx == 5) return 4.0 / 16.0;
    if (idx == 6) return 14.0 / 16.0;
    if (idx == 7) return 6.0 / 16.0;
    if (idx == 8) return 3.0 / 16.0;
    if (idx == 9) return 11.0 / 16.0;
    if (idx == 10) return 1.0 / 16.0;
    if (idx == 11) return 9.0 / 16.0;
    if (idx == 12) return 15.0 / 16.0;
    if (idx == 13) return 7.0 / 16.0;
    if (idx == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  vec2 coverUv(vec2 uv, float viewAspect, float texAspect) {
    vec2 res = uv;
    if (viewAspect > texAspect) {
      float scale = texAspect / viewAspect;
      res.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = viewAspect / texAspect;
      res.x = (uv.x - 0.5) * scale + 0.5;
    }
    return clamp(res, 0.0, 1.0);
  }

  float toLuma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float viewAspect = uResolution.x / max(1.0, uResolution.y);

    // Inner artwork frame inside the e-paper page margins (leaves room for folio header/footer)
    vec2 margin = vec2(0.055, 0.115);
    vec2 innerUv = (vUv - margin) / (1.0 - 2.0 * margin);
    float insidePlate =
      step(0.0, innerUv.x) * step(innerUv.x, 1.0) *
      step(0.0, innerUv.y) * step(innerUv.y, 1.0);

    // Biphasic pulse envelope peaks around p = 0.50
    float pulse = exp(-pow((p - 0.50) / 0.21, 2.0));
    float swirlEnv = smoothstep(0.06, 0.42, p) * (1.0 - smoothstep(0.58, 0.94, p));

    // Vortex microcapsule agitation vector from procedural noise texture
    vec2 nUv = vUv * 2.4 + vec2(p * 0.75, -p * 0.45);
    float n1 = texture2D(uNoise, fract(nUv)).r;
    float n2 = texture2D(uNoise, fract(nUv * 1.9 + vec2(0.37, 0.61))).r;
    float ang = (n1 * 2.0 - 1.0) * 6.28318;
    vec2 swirlOffset = vec2(cos(ang), sin(ang)) * uSwirlStrength * swirlEnv * (0.45 + 0.55 * n2);

    vec2 uvA = coverUv(innerUv + swirlOffset * 0.85, viewAspect * 1.06, uTexAspectA);
    vec2 uvB = coverUv(innerUv - swirlOffset * 0.65, viewAspect * 1.06, uTexAspectB);

    float lumaA = toLuma(texture2D(uTexA, uvA).rgb);
    float lumaB = toLuma(texture2D(uTexB, uvB).rgb);

    // Increase editorial contrast for e-ink plates
    lumaA = smoothstep(0.08, 0.92, lumaA);
    lumaB = smoothstep(0.06, 0.94, lumaB);

    // Plate A and Plate B sit on warm e-paper margin
    float pageA = mix(0.95, lumaA, insidePlate);
    float pageB = mix(0.95, lumaB, insidePlate);

    // Horizontal refresh scanline sweep descending through the display during mid-beat
    float scanY = 1.0 - smoothstep(0.18, 0.82, p);
    float scanBand = exp(-pow((vUv.y - scanY) / 0.08, 2.0)) * pulse;

    // Crossfade from A to B with ghosting persistence of A
    float blendAB = smoothstep(0.36, 0.76, p);
    float baseTone = mix(pageA, pageB, blendAB);

    // Residual ghosting of outgoing Plate A during the inverse & settle transition
    float ghostAmt = uGhostDecay * smoothstep(0.15, 0.48, p) * (1.0 - smoothstep(0.62, 0.95, p));
    float ghosted = mix(baseTone, min(baseTone, mix(0.5, pageA, 0.85)), ghostAmt);

    // Biphasic polarity inversion: entire e-paper panel flashes inverse around p = 0.50
    float invWeight = smoothstep(0.24, 0.47, p) * (1.0 - smoothstep(0.54, 0.78, p));
    float inverted = 1.0 - ghosted;
    float tone = mix(ghosted, inverted, invWeight);

    // Microcapsule black/white particle speckle swirling during voltage switching
    vec2 microPx = floor(gl_FragCoord.xy * 0.75);
    float speck = hash21(microPx + floor(p * 36.0) * 13.7);
    float capsuleBurst = (speck - 0.5) * 0.58 * (swirlEnv * 0.75 + scanBand * 0.85);
    tone = clamp(tone + capsuleBurst, 0.0, 1.0);

    // Scanline voltage stripe across active row drivers
    float rowNoise = hash21(vec2(floor(gl_FragCoord.y * 0.5), floor(p * 40.0)));
    tone = mix(tone, 1.0 - tone, scanBand * 0.35 * step(0.45, rowNoise));

    // Ordered 4x4 Bayer dithering into 4-bit e-ink levels
    float bayer = bayer4(gl_FragCoord.xy);
    float dithered = floor(tone * (uDitherLevels - 1.0) + bayer) / (uDitherLevels - 1.0);

    // Subtle matte Carta paper grain (microcapsule surface texture)
    float paperGrain = (texture2D(uNoise, fract(vUv * 5.2)).r - 0.5) * 0.045;

    // Map 0..1 grayscale to physical e-ink carbon black and warm matte Carta white
    vec3 inkBlack = vec3(0.102, 0.105, 0.098);
    vec3 paperWhite = vec3(0.892, 0.875, 0.828);
    vec3 col = mix(inkBlack, paperWhite, clamp(dithered + paperGrain, 0.0, 1.0));

    // Fine 1px inner border around the artwork plate
    vec2 borderDist = min(innerUv, 1.0 - innerUv);
    float borderLine = (1.0 - smoothstep(0.0, 0.004, min(borderDist.x, borderDist.y))) * insidePlate;
    vec3 borderCol = mix(inkBlack, paperWhite, invWeight);
    col = mix(col, borderCol, borderLine * 0.65);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const renderFrame = () => {
  renderer.render(scene, camera);
};

const syncSize = () => {
  const rect = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderFrame();
};

const updateReadout = (p) => {
  uniforms.uProgress.value = p;
  gsap.set(fillEl, { scaleX: p });

  const invWeight =
    gsap.utils.clamp(0, 1, (p - 0.24) / 0.23) * (1 - gsap.utils.clamp(0, 1, (p - 0.54) / 0.24));
  const folioColor = invWeight > 0.45 ? '#e4dfd2' : '#1a1b19';
  folioTop.style.color = folioColor;
  folioBot.style.color = folioColor;

  if (p < 0.26) {
    phaseEl.textContent = '01 · PAGE HOLD';
    phaseEl.classList.remove('pulse');
    voltageEl.textContent = '0.0 V · STATIC';
    ghostEl.textContent = '0%';
    folioTitle.textContent = 'PLATE I · HIGHLAND RIDGE';
    folioNum.textContent = '01 / 02';
    folioState.textContent = 'MATTE HOLD';
  } else if (p < 0.74) {
    const ghostPct = Math.round(
      36 * Math.exp(-(((p - 0.5) / 0.22) ** 2))
    );
    phaseEl.textContent = '02 · BIPHASIC INVERSE';
    phaseEl.classList.add('pulse');
    voltageEl.textContent = '±15.0 V · PULSE';
    ghostEl.textContent = `${ghostPct}% LINGERING`;
    folioTitle.textContent = p < 0.52 ? 'PLATE I → II · CLEARING' : 'PLATE II · WRITING';
    folioNum.textContent = '01 → 02';
    folioState.textContent = 'INVERSE FLASH';
  } else {
    phaseEl.textContent = '03 · MATTE SETTLE';
    phaseEl.classList.remove('pulse');
    voltageEl.textContent = '0.0 V · LOCKED';
    ghostEl.textContent = '0%';
    folioTitle.textContent = 'PLATE II · CONCENTRIC ARCS';
    folioNum.textContent = '02 / 02';
    folioState.textContent = 'PAPER CRISP';
  }

  renderFrame();
};

const setupTexture = (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
};

loader.load('/assets/depth-color.jpg', (tex) => {
  setupTexture(tex);
  uniforms.uTexA.value = tex;
  uniforms.uTexAspectA.value = tex.image.width / tex.image.height;
  renderFrame();
});

loader.load('/assets/abstract-02.jpg', (tex) => {
  setupTexture(tex);
  uniforms.uTexB.value = tex;
  uniforms.uTexAspectB.value = tex.image.width / tex.image.height;
  renderFrame();
});

loader.load('/assets/noise.png', (tex) => {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  setupTexture(tex);
  uniforms.uNoise.value = tex;
  renderFrame();
});

const state = { progress: 0 };

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  onUpdate() {
    updateReadout(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
});

tl.to(state, { progress: 1 }, 0);

window.addEventListener('resize', syncSize);
syncSize();
updateReadout(0);
