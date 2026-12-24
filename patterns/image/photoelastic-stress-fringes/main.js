/**
 * Photoelastic Stress Fringes.
 *
 * A scroll-scrubbed polariscope rotates an optical analyser from 0° (parallel) through 45°
 * to 90° (crossed). Using RGB wavelength-dependent retardation sin²(π · Δ / λ), photoelastic
 * isochromatic rainbow bands and dark isoclinic brushes bloom across the compressed regions
 * of the photographic specimen plate.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds analyser rotation lags behind scroll
const MAX_ORDER = 4.6; // peak fringe order at 90° crossed polarizers
const ISOCLINIC_STRENGTH = 0.34; // depth of dark principal-axis isoclinic brushes
const STRESS_CONCENTRATION = 1.15; // gain of internal stress pooling at compressed regions
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const angleEl = document.querySelector('[data-angle]');
const modeEl = document.querySelector('[data-mode]');
const orderEl = document.querySelector('[data-order]');
const badgeEl = document.querySelector('[data-badge]');
const needleEl = document.querySelector('[data-dial-needle]');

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
  g.fillStyle = '#242936';
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  uColor: { value: makeFallback() },
  uDepth: { value: makeFallback() },
  uProgress: { value: 0 },
  uResolution: { value: new THREE.Vector2(684, 574) },
  uTexAspect: { value: 1.6 },
  uMaxOrder: { value: MAX_ORDER },
  uIsoclinic: { value: ISOCLINIC_STRENGTH },
  uStressGain: { value: STRESS_CONCENTRATION },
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

  uniform sampler2D uColor;
  uniform sampler2D uDepth;
  uniform float uProgress;
  uniform vec2 uResolution;
  uniform float uTexAspect;
  uniform float uMaxOrder;
  uniform float uIsoclinic;
  uniform float uStressGain;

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

  // Physically inspired photoelastic spectral interference across RGB wavelengths
  // (650nm red, 532nm green, 460nm blue) with higher-order damping
  vec3 photoelasticSpectrum(float retardNm) {
    vec3 lambda = vec3(650.0, 532.0, 460.0);
    vec3 phase = 3.14159265 * retardNm / lambda;
    vec3 s = sin(phase);
    vec3 intensity = s * s;

    // Slight spectral coherence roll-off at higher fringe orders for realistic Newton colors
    float coherence = exp(-retardNm * 0.00018);
    vec3 vivid = mix(vec3(0.52), intensity, 0.35 + 0.65 * coherence);
    // Boost chromatic richness slightly for dark-field polariscope readability
    float mean = (vivid.r + vivid.g + vivid.b) / 3.0;
    return clamp(mix(vec3(mean), vivid, 1.38), 0.0, 1.0);
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    vec2 uv = coverUv(vUv, viewAspect, uTexAspect);

    vec3 photo = texture2D(uColor, uv).rgb;
    float depth = texture2D(uDepth, uv).r;

    // Sample local gradients of the depth/structure map to find compressed ridges & edges
    vec2 texel = vec2(1.0 / 320.0, 1.0 / 200.0);
    float dL = texture2D(uDepth, clamp(uv - vec2(texel.x, 0.0), 0.0, 1.0)).r;
    float dR = texture2D(uDepth, clamp(uv + vec2(texel.x, 0.0), 0.0, 1.0)).r;
    float dD = texture2D(uDepth, clamp(uv - vec2(0.0, texel.y), 0.0, 1.0)).r;
    float dU = texture2D(uDepth, clamp(uv + vec2(0.0, texel.y), 0.0, 1.0)).r;
    vec2 grad = vec2(dR - dL, dU - dD);
    float gradMag = length(grad);

    // Contact-compression lobes from the top & bottom machined clamps on the specimen
    vec2 topClamp = vUv - vec2(0.5, 0.99);
    vec2 botClamp = vUv - vec2(0.5, 0.01);
    float rTop = max(0.06, length(topClamp * vec2(viewAspect, 1.0)));
    float rBot = max(0.06, length(botClamp * vec2(viewAspect, 1.0)));
    // Flamant / diametral compression stress lobes
    float clampStress = 0.22 / (rTop * 1.45 + 0.16) + 0.22 / (rBot * 1.45 + 0.16);

    // Combined principal stress difference (sigma1 - sigma2) pooling at compressed image regions
    float structureStress = depth * 1.15 + smoothstep(0.01, 0.22, gradMag) * 0.95;
    float stressField = (structureStress * 0.72 + clampStress * 0.68) * uStressGain;

    // Principal stress direction theta for isoclinic extinction brushes
    float thetaClamp = atan(topClamp.y, topClamp.x) + atan(botClamp.y, botClamp.x);
    float thetaStruct = atan(grad.y, grad.x + 0.0001);
    float theta = mix(thetaClamp * 0.5, thetaStruct, smoothstep(0.02, 0.14, gradMag));

    // Analyser rotation alpha: 0 -> pi/2 (0° parallel -> 90° crossed)
    float alpha = p * 1.5707963;
    float crossFactor = sin(alpha); // 0 at 0°, 0.707 at 45°, 1.0 at 90°

    // Retardation in nanometers grows as the analyser rotates into crossed extinction
    float retardNm = stressField * (560.0 * uMaxOrder) * (0.04 + 0.96 * crossFactor * crossFactor);
    vec3 fringes = photoelasticSpectrum(retardNm);

    // Dark isoclinic brushes rotate with the analyser angle
    float isoWave = sin(2.0 * (theta - alpha));
    float isoclinic = 1.0 - uIsoclinic * (1.0 - isoWave * isoWave) * smoothstep(0.12, 0.85, p);

    // Base specimen under parallel polarizers (0°): cool neutral optical glass plate
    float luma = toLuma(photo);
    vec3 glassMono = mix(vec3(0.07, 0.09, 0.12), vec3(0.82, 0.87, 0.92), smoothstep(0.05, 0.95, luma));
    vec3 basePlate = mix(glassMono, photo * 0.92, 0.24);

    // Dark-field crossed polarizer response: background darkens while compressed regions glow
    // with luminous spectral interference fringes
    float fringeWeight = smoothstep(0.04, 0.92, crossFactor);
    float stressMask = smoothstep(0.28, 1.35, stressField);

    // Modulate fringes by the specimen's own photographic tone so the subject stays legible
    vec3 darkFieldPlate = basePlate * mix(1.0, 0.28, fringeWeight);
    vec3 spectralGlow = fringes * (0.34 + 0.86 * luma) * (0.38 + 0.62 * stressMask) * isoclinic;

    vec3 col = mix(basePlate, darkFieldPlate + spectralGlow * 1.08, fringeWeight);

    // Subtle circular polariscope aperture vignette
    float rad = length((vUv - 0.5) * vec2(1.05, 1.0));
    float vig = 1.0 - smoothstep(0.46, 0.76, rad) * 0.34;
    col *= vig;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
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
  const deg = p * 90;
  const degStr = `${deg.toFixed(1).padStart(4, '0')}°`;
  const order = (p * p * MAX_ORDER).toFixed(1);

  angleEl.textContent = degStr;
  orderEl.textContent = `N = ${order}`;
  needleEl.setAttribute('transform', `rotate(${deg.toFixed(1)} 34 34)`);

  if (p < 0.22) {
    modeEl.textContent = 'PARALLEL ∥';
    modeEl.classList.remove('crossed');
    badgeEl.textContent = `ANALYSER ${degStr} · ∥`;
  } else if (p < 0.78) {
    modeEl.textContent = 'OBLIQUE ∠';
    modeEl.classList.add('crossed');
    badgeEl.textContent = `ANALYSER ${degStr} · ∠`;
  } else {
    modeEl.textContent = 'CROSSED ⊥';
    modeEl.classList.add('crossed');
    badgeEl.textContent = `ANALYSER ${degStr} · ⊥`;
  }

  renderFrame();
};

const setupTex = (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
};

loader.load('/assets/depth-color.jpg', (tex) => {
  setupTex(tex);
  uniforms.uColor.value = tex;
  uniforms.uTexAspect.value = tex.image.width / tex.image.height;
  renderFrame();
});

loader.load('/assets/depth-map.jpg', (tex) => {
  setupTex(tex);
  uniforms.uDepth.value = tex;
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
