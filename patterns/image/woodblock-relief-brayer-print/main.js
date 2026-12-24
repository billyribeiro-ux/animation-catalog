/**
 * Woodblock Relief Brayer Print.
 *
 * A scroll-scrubbed WebGL shader renders three distinct printmaking stages:
 *   0.0 — Carved cherry-wood relief block freshly inked by a passing rubber brayer.
 *   0.5 — Pale, dry-textured first proof on fibrous mulberry washi registered at the kento corners.
 *   1.0 — Dense, velvety sumi-black final impression with wood grain and vermilion chop seal.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the press progression lags behind scroll
const WOOD_GRAIN = 0.26; // visibility of horizontal cherry-wood grain fibers
const FIRST_PROOF_INK = 0.36; // ink transfer density on the pale first pull
const FINAL_PROOF_INK = 0.96; // ink density on the rich final pull
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const stageNameEl = document.querySelector('[data-stage-name]');
const pullsEl = document.querySelector('[data-pulls]');
const densityEl = document.querySelector('[data-density]');
const kentoEl = document.querySelector('[data-kento]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const makeFallback = () => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#8b5a34';
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  uArt: { value: makeFallback() },
  uNoise: { value: makeFallback() },
  uProgress: { value: 0 },
  uResolution: { value: new THREE.Vector2(740, 610) },
  uArtAspect: { value: 1.6 },
  uWoodGrain: { value: WOOD_GRAIN },
  uFirstProofInk: { value: FIRST_PROOF_INK },
  uFinalProofInk: { value: FINAL_PROOF_INK },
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

  uniform sampler2D uArt;
  uniform sampler2D uNoise;
  uniform float uProgress;
  uniform vec2 uResolution;
  uniform float uArtAspect;
  uniform float uWoodGrain;
  uniform float uFirstProofInk;
  uniform float uFinalProofInk;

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

    // Margins for the print bed / washi border
    vec2 pad = vec2(0.085, 0.105);
    vec2 plateUv = (vUv - pad) / (1.0 - 2.0 * pad);
    float inPlate =
      step(0.0, plateUv.x) * step(plateUv.x, 1.0) *
      step(0.0, plateUv.y) * step(plateUv.y, 1.0);

    // Horizontal elongated cherry-wood grain fibers
    vec2 grainUv = vec2(vUv.x * 1.15, vUv.y * 14.0);
    float grainFine = texture2D(uNoise, fract(grainUv)).r;
    float grainWave = sin(vUv.y * 165.0 + grainFine * 7.5 + sin(vUv.x * 5.0) * 1.4) * 0.5 + 0.5;
    float woodFiber = mix(grainFine, grainWave, 0.52);

    // Mulberry washi fiber tooth
    float washiFine = texture2D(uNoise, fract(vUv * 4.5)).r;
    float washiCoarse = texture2D(uNoise, fract(vUv * 1.7 + vec2(0.23, 0.41))).r;
    float paperTooth = washiFine * 0.65 + washiCoarse * 0.35;

    // Sample artwork (mirrored on woodblock stage, right-reading on printed proof)
    vec2 mirroredPlateUv = vec2(1.0 - plateUv.x, plateUv.y);
    float proofBlend = smoothstep(0.18, 0.42, p);
    vec2 activePlateUv = mix(mirroredPlateUv, plateUv, step(0.30, p));

    vec2 artUv = coverUv(activePlateUv, viewAspect * 1.04, uArtAspect);
    float artLuma = toLuma(texture2D(uArt, artUv).rgb);

    // Carve relief heightmap: dark tones in artwork become raised ink-bearing wood ridges
    float ridgeRaw = 1.0 - artLuma;
    // Add crisp woodcut posterization + carved gouge texture in valleys
    float gouge = texture2D(uNoise, fract(activePlateUv * vec2(3.0, 18.0))).r;
    float relief = smoothstep(0.24, 0.66, ridgeRaw + (woodFiber - 0.5) * 0.14);
    float highRidge = smoothstep(0.42, 0.78, ridgeRaw + (gouge - 0.5) * 0.08);
    float carvedMask = clamp(relief * 0.78 + highRidge * 0.38, 0.0, 1.0) * inPlate;

    // --- STAGE 1: INKED CHERRY WOODBLOCK + BRAYER ROLLER (p around 0.0) ---
    vec3 rawCherry = mix(vec3(0.45, 0.27, 0.15), vec3(0.64, 0.42, 0.24), woodFiber);
    // Recessed carved valleys show lighter gouged wood
    vec3 carvedValley = mix(rawCherry * 1.08, vec3(0.72, 0.52, 0.33), gouge * 0.45);
    // Raised surface loaded with wet glossy sumi black ink
    vec3 wetSumi = vec3(0.065, 0.062, 0.058) + vec3(0.045, 0.042, 0.038) * (1.0 - woodFiber);
    // Subtle bevel highlight along carved ridge edges
    float edgeHighlight = smoothstep(0.22, 0.44, relief) * (1.0 - smoothstep(0.48, 0.70, relief)) * inPlate;
    vec3 blockCol = mix(carvedValley, wetSumi, carvedMask);
    blockCol += vec3(0.14, 0.09, 0.05) * edgeHighlight * 0.65;

    // Outer wooden block frame bevel
    vec2 edgeDist = min(plateUv, 1.0 - plateUv);
    float blockRim = (1.0 - smoothstep(0.0, 0.018, min(edgeDist.x, edgeDist.y))) * inPlate;
    blockCol = mix(blockCol, vec3(0.32, 0.19, 0.10), blockRim * 0.45);
    // Bench border around the woodblock
    vec3 benchWood = mix(vec3(0.55, 0.36, 0.21), vec3(0.44, 0.27, 0.15), woodFiber);
    blockCol = mix(benchWood, blockCol, inPlate);

    // Brayer rubber roller sweeping across top of block at p = 0.0, exiting upward by p = 0.32
    float brayerY = 0.68 + smoothstep(0.0, 0.30, p) * 0.52;
    float brayerHalfH = 0.072;
    float inBrayerX = step(0.12, vUv.x) * step(vUv.x, 0.88);
    float dyBrayer = (vUv.y - brayerY) / brayerHalfH;
    float inBrayer = inBrayerX * step(abs(dyBrayer), 1.0);
    // Cylindrical shading on rubber roller
    float cylNorm = sqrt(max(0.0, 1.0 - dyBrayer * dyBrayer));
    float specular = pow(max(0.0, cylNorm * 0.85 + dyBrayer * 0.35), 10.0);
    vec3 rollerCol = vec3(0.09, 0.09, 0.10) + vec3(0.18, 0.17, 0.16) * cylNorm + vec3(0.32) * specular;
    // Wooden handle yoke above the brayer
    float inHandle = step(0.47, vUv.x) * step(vUv.x, 0.53) * step(brayerY + brayerHalfH, vUv.y) * step(vUv.y, brayerY + brayerHalfH + 0.18);
    vec3 handleCol = mix(vec3(0.48, 0.30, 0.16), vec3(0.66, 0.45, 0.26), abs(vUv.x - 0.50) * 16.0);
    // Contact shadow below brayer
    float brayerShadow = inBrayerX * exp(-pow((vUv.y - (brayerY - brayerHalfH - 0.025)) / 0.032, 2.0)) * 0.45;
    // Wet sheen trail behind brayer
    float wetBand = inPlate * smoothstep(brayerY - 0.22, brayerY, vUv.y) * step(vUv.y, brayerY);
    blockCol += vec3(0.08, 0.075, 0.07) * wetBand * carvedMask;
    blockCol *= (1.0 - brayerShadow);
    blockCol = mix(blockCol, handleCol, inHandle);
    blockCol = mix(blockCol, rollerCol, inBrayer);

    // --- STAGE 2 & 3: WASHI PAPER PROOFS (pale ghost first pull -> dense final print) ---
    vec3 washiBase = mix(vec3(0.925, 0.898, 0.842), vec3(0.962, 0.942, 0.895), paperTooth);
    // Subtle blind-embossed plate indentation along the artwork edge
    float embossShadow = (1.0 - smoothstep(0.0, 0.008, min(edgeDist.x, edgeDist.y))) * inPlate;
    washiBase -= vec3(0.045, 0.042, 0.038) * embossShadow;

    // Ink density progresses from pale ghost (p = 0.5) to rich sumi black (p = 1.0)
    float densityT = smoothstep(0.46, 0.94, p);
    float inkLoad = mix(uFirstProofInk, uFinalProofInk, densityT);

    // Pale first pull has dry-brush skips where paper tooth rejects thin ink
    float drySkip = smoothstep(0.32, 0.78, paperTooth * 0.72 + woodFiber * 0.45);
    float paleTransfer = carvedMask * inkLoad * mix(0.42, 1.0, drySkip);

    // Dense final pull saturates deeply while retaining crisp wood-grain striations
    float grainBreath = 1.0 - uWoodGrain * (1.0 - woodFiber) * 0.85;
    float denseTransfer = carvedMask * inkLoad * grainBreath;
    float finalInk = clamp(mix(paleTransfer, denseTransfer, densityT), 0.0, 0.98);

    // Ink color deepens from cool charcoal-gray on first pull to warm carbon sumi black on final
    vec3 paleInkCol = vec3(0.32, 0.31, 0.295);
    vec3 richSumiCol = vec3(0.068, 0.063, 0.058);
    vec3 inkCol = mix(paleInkCol, richSumiCol, densityT);
    vec3 proofCol = mix(washiBase, inkCol, finalInk);

    // Vermilion hanko artist chop seal appears in bottom-left margin on the final print
    float sealReveal = smoothstep(0.76, 0.96, p);
    vec2 sealCenter = vec2(0.115, 0.165);
    vec2 sealHalf = vec2(0.022, 0.028);
    vec2 sd = abs(vUv - sealCenter) - sealHalf;
    float inSeal = step(max(sd.x, sd.y), 0.0);
    float sealBorder = inSeal * step(-0.005, max(sd.x, sd.y));
    float sealGlyph = inSeal * step(0.46, texture2D(uNoise, fract((vUv - sealCenter) * 32.0)).r);
    float sealMask = max(sealBorder, sealGlyph * 0.85) * sealReveal * (0.78 + 0.22 * paperTooth);
    proofCol = mix(proofCol, vec3(0.71, 0.20, 0.12), sealMask);

    // Blend between inked woodblock (stage 1) and washi proof (stages 2 & 3)
    vec3 col = mix(blockCol, proofCol, proofBlend);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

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

const updateState = (p) => {
  uniforms.uProgress.value = p;
  gsap.set(fillEl, { scaleX: p });

  if (p < 0.28) {
    stageNameEl.textContent = '01 · INKED BLOCK';
    pullsEl.textContent = '0 / 3 · BRAYER LOAD';
    densityEl.textContent = 'WET RELIEF';
    kentoEl.textContent = 'BLOCK READY';
  } else if (p < 0.72) {
    stageNameEl.textContent = '02 · FIRST PROOF';
    pullsEl.textContent = '1 / 3 · GHOST PULL';
    densityEl.textContent = '36% · PALE SUMI';
    kentoEl.textContent = 'LOCKED · 0.0 MM';
  } else {
    stageNameEl.textContent = '03 · FINAL PRINT';
    pullsEl.textContent = '3 / 3 · EDITION';
    densityEl.textContent = '96% · DEEP SUMI';
    kentoEl.textContent = 'SEALED · HANKO';
  }

  renderFrame();
};

const setupTex = (tex, repeat = false) => {
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
};

loader.load('/assets/depth-color.jpg', (tex) => {
  setupTex(tex);
  uniforms.uArt.value = tex;
  uniforms.uArtAspect.value = tex.image.width / tex.image.height;
  renderFrame();
});

loader.load('/assets/noise.png', (tex) => {
  setupTex(tex, true);
  uniforms.uNoise.value = tex;
  renderFrame();
});

const state = { progress: 0 };

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  onUpdate() {
    updateState(state.progress);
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
updateState(0);
