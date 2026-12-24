/**
 * Aurora Curtain Ribbon Shader.
 *
 * A full-viewport Three.js fragment shader layers five folded aurora curtains with vertical
 * fluted rays above a silhouetted fjord ridge and rippled water reflection. Scroll progress
 * drives geomagnetic activity from a low quiet emerald arc to tall undulating violet-green
 * ribbons crowned with storm crimson.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CURTAIN_LAYERS = 5;
const SHIMMER_SPEED = 0.28;
const STAR_DENSITY = 1.0;
const FJORD_HEIGHT = 0.24;
// ---------------------------------------------------------------------------------------------

const STAGES = [
  {
    phase: 'Phase 01 · Quiet Emerald Arc',
    title: 'Polar Aurora',
    lede: 'Charged solar wind glides along geomagnetic field lines, lighting a low emerald arc above the fjord.',
    dot: '#2ef2a5',
  },
  {
    phase: 'Phase 02 · Folded Ion Curtains',
    title: 'Solar Substorm',
    lede: 'Magnetic reconnection lifts the curtains skyward into tall fluted emerald and violet ribbons.',
    dot: '#7d5cff',
  },
  {
    phase: 'Phase 03 · G4 Crimson Crown',
    title: 'Geomagnetic Storm',
    lede: 'High-altitude oxygen ignites crimson-violet crowns across the zenith while the fjord mirrors the storm.',
    dot: '#e54282',
  },
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.querySelector('.stage');
const kpEl = document.querySelector('[data-kp]');
const fluxEl = document.querySelector('[data-flux]');
const phaseEl = document.querySelector('[data-phase]');
const titleEl = document.querySelector('[data-title]');
const ledeEl = document.querySelector('[data-lede]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const dotEl = document.querySelector('[data-dot]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uActivity: { value: 0 },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uStarDensity: { value: STAR_DENSITY },
  uFjordHeight: { value: FJORD_HEIGHT },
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

  uniform float uTime;
  uniform float uActivity;
  uniform vec2 uResolution;
  uniform float uStarDensity;
  uniform float uFjordHeight;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float val = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      val += amp * vnoise(p);
      p = rot * p * 2.02 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return val;
  }

  float mountainRidge(float x) {
    float h = 0.0;
    h += 0.065 * sin(x * 3.1 + 0.6);
    h += 0.042 * sin(x * 7.4 - 1.2);
    h += 0.022 * sin(x * 15.2 + 2.3);
    h += 0.011 * vnoise(vec2(x * 18.0, 3.1));
    // Carve a fjord channel left-of-center so water and reflections open up cleanly
    float fjordDip = exp(-pow((x - 0.54) / 0.24, 2.0)) * 0.095;
    float rightPeak = exp(-pow((x - 0.88) / 0.16, 2.0)) * 0.075;
    float leftPeak = exp(-pow((x - 0.12) / 0.18, 2.0)) * 0.045;
    return clamp(uFjordHeight + h - fjordDip + rightPeak + leftPeak, 0.12, 0.42);
  }

  vec3 renderSky(vec2 uv, float act, float t) {
    // Night indigo sky gradient with subtle horizon glow
    vec3 zenith = mix(vec3(0.016, 0.028, 0.085), vec3(0.035, 0.022, 0.115), act);
    vec3 horizon = mix(vec3(0.045, 0.095, 0.18), vec3(0.075, 0.14, 0.24), act);
    vec3 col = mix(horizon, zenith, pow(clamp(uv.y, 0.0, 1.0), 0.72));

    // Crisp twinkling starfield
    vec2 starGrid = uv * vec2(uResolution.x / uResolution.y, 1.0) * 68.0;
    vec2 sCell = floor(starGrid);
    vec2 sLocal = fract(starGrid) - 0.5;
    float sHash = hash21(sCell);
    if (sHash > 0.955 - 0.015 * uStarDensity) {
      vec2 jitter = (vec2(hash21(sCell + 11.7), hash21(sCell + 29.3)) - 0.5) * 0.65;
      float d = length(sLocal - jitter);
      float twinkle = 0.62 + 0.38 * sin(t * (2.2 + sHash * 4.0) + sHash * 40.0);
      float star = smoothstep(0.11, 0.015, d) * twinkle * smoothstep(0.18, 0.52, uv.y);
      vec3 starTint = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.93, 0.82), fract(sHash * 17.3));
      col += starTint * star * 1.15;
    }

    // Multi-layered folded aurora curtains
    vec3 emerald = vec3(0.14, 0.96, 0.62);
    vec3 cyanGlow = vec3(0.08, 0.78, 0.88);
    vec3 ionViolet = vec3(0.56, 0.30, 0.98);
    vec3 stormCrimson = vec3(0.92, 0.20, 0.48);

    vec3 auroraSum = vec3(0.0);
    for (int i = 0; i < ${CURTAIN_LAYERS}; i++) {
      float fi = float(i);
      float layerNorm = fi / float(${CURTAIN_LAYERS} - 1);

      // Layer visibility grows with geomagnetic activity (layers 0-1 visible at quiet arc)
      float layerOn = smoothstep(layerNorm * 0.62 - 0.18, layerNorm * 0.62 + 0.18, act);
      if (layerOn <= 0.001) continue;

      float drift = t * (0.35 + fi * 0.09) + fi * 2.1;
      float foldFreq = mix(2.4, 4.6, act) + fi * 0.55;
      float foldAmp = mix(0.045, 0.115, act) * (1.0 - fi * 0.08);

      // Undulating ribbon path across the sky
      float warp = fbm2(vec2(uv.x * 2.2 + fi * 1.3, t * 0.12 + fi * 0.7)) - 0.5;
      float baseY = mix(0.31, 0.36, layerNorm)
        + sin(uv.x * foldFreq + drift + warp * 3.8) * foldAmp
        + cos(uv.x * (foldFreq * 0.55) - drift * 0.65) * foldAmp * 0.55
        + act * (0.04 + layerNorm * 0.15);

      float dy = uv.y - baseY;
      // Curtain height grows dramatically from quiet arc to storm ribbons
      float ribbonHeight = mix(0.16, 0.46, act) * (0.85 + 0.35 * sin(uv.x * 3.4 + fi * 1.9 + drift * 0.5));
      float hNorm = dy / max(ribbonHeight, 0.01);

      // Sharp glowing lower edge + tall feathered upper curtain
      float lowerEdge = smoothstep(-0.045, 0.025, dy);
      float upperFade = exp(-max(hNorm, 0.0) * mix(3.4, 1.85, act));
      float envelope = lowerEdge * upperFade * smoothstep(1.35, 0.2, hNorm);

      // Vertical fluted magnetic field striations
      float rayCoord = uv.x * (18.0 + fi * 6.0) + warp * 5.2 + sin(dy * 5.0 - drift) * 0.35;
      float rays = 0.52 + 0.48 * sin(rayCoord + t * (1.1 + fi * 0.2));
      float fineRays = vnoise(vec2(uv.x * 46.0 + warp * 8.0, uv.y * 3.0 - t * 0.4 + fi * 3.0));
      float striation = mix(0.65, 1.35, rays * 0.6 + fineRays * 0.4);

      // Folded ribbon intensity peaks where the curtain turns toward the viewer
      float foldBright = 0.72 + 0.55 * pow(0.5 + 0.5 * cos(uv.x * foldFreq + drift + warp * 3.8), 2.0);

      // Altitude-dependent emission spectrum: emerald base -> cyan/violet mid -> crimson storm crown
      vec3 lowCol = mix(emerald, cyanGlow, 0.22 + 0.25 * layerNorm);
      vec3 midCol = mix(emerald, ionViolet, smoothstep(0.15, 0.68, hNorm) * mix(0.28, 0.95, act));
      vec3 crownCol = mix(ionViolet, stormCrimson, smoothstep(0.32, 0.92, act));
      vec3 ribbonCol = mix(lowCol, midCol, smoothstep(0.06, 0.48, hNorm));
      ribbonCol = mix(ribbonCol, crownCol, smoothstep(0.42, 0.95, hNorm) * smoothstep(0.35, 0.95, act));

      // Extra bright lower ionization rim
      float rim = exp(-pow((dy - 0.014) / 0.024, 2.0)) * 0.55;
      ribbonCol += emerald * rim;

      float gain = mix(0.62, 0.72, act) * layerOn * (1.0 - layerNorm * 0.14);
      auroraSum += ribbonCol * envelope * striation * foldBright * gain;
    }

    // Soft atmospheric scatter from the aurora onto the sky dome
    col += auroraSum;
    col += mix(emerald, ionViolet, act) * (0.04 + 0.08 * act) * exp(-abs(uv.y - 0.35) * 3.5);
    return col;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * ${SHIMMER_SPEED.toFixed(2)};
    float act = clamp(uActivity, 0.0, 1.0);

    float waterLine = uFjordHeight * 0.74;
    float ridgeY = mountainRidge(uv.x);

    vec3 col;
    if (uv.y < waterLine) {
      // Dark rippled fjord water mirroring the aurora curtains above
      float depth = (waterLine - uv.y) / max(waterLine, 0.001);
      float ripple = sin(uv.y * 190.0 + t * 4.0 + vnoise(vec2(uv.x * 16.0, uv.y * 40.0)) * 4.0) * (0.004 + depth * 0.012);
      vec2 reflUv = vec2(clamp(uv.x + ripple, 0.0, 1.0), clamp(waterLine + (waterLine - uv.y) * 1.55, 0.0, 1.0));
      vec3 refl = renderSky(reflUv, act, t);
      vec3 waterBase = vec3(0.015, 0.028, 0.068);
      float fresnel = mix(0.56, 0.24, depth);
      col = mix(waterBase, refl * 0.72, fresnel);
      // Subtle specular shimmer streaks on the fjord
      float glint = smoothstep(0.62, 0.96, vnoise(vec2(uv.x * 38.0, uv.y * 120.0 - t * 2.4)));
      col += mix(vec3(0.18, 0.85, 0.62), vec3(0.75, 0.38, 0.95), act) * glint * (0.08 + 0.12 * act) * (1.0 - depth * 0.65);
    } else if (uv.y < ridgeY) {
      // Silhouetted fjord mountain wall with faint snow-ridge rim light
      float edgeDist = ridgeY - uv.y;
      float slopeShade = vnoise(vec2(uv.x * 14.0, uv.y * 22.0));
      vec3 rock = vec3(0.018, 0.026, 0.055) + vec3(0.01, 0.018, 0.03) * slopeShade;
      float rimGlow = exp(-edgeDist * 130.0) * (0.22 + 0.35 * act);
      vec3 rimTint = mix(vec3(0.18, 0.95, 0.65), vec3(0.78, 0.35, 0.92), act * 0.75);
      col = rock + rimTint * rimGlow;
    } else {
      col = renderSky(uv, act, t);
    }

    // Gentle filmic shoulder to preserve vivid emerald, violet, and crimson highlights
    col = col / (1.0 + col * 0.42);
    col = pow(max(col, 0.0), vec3(0.94));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(quad);

let currentProgress = 0;

function updateUI(progress) {
  const p = Math.min(1, Math.max(0, progress));
  currentProgress = p;
  uniforms.uActivity.value = p;

  const kp = (1.8 + p * 6.8).toFixed(1);
  const flux = Math.round(118 + p * p * 842);
  kpEl.textContent = `KP ${kp}`;
  fluxEl.textContent = `${flux} nT`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  fillEl.style.transform = `scaleX(${Math.max(0.06, p)})`;

  const idx = p < 0.34 ? 0 : p < 0.76 ? 1 : 2;
  const stage = STAGES[idx];
  phaseEl.textContent = stage.phase;
  titleEl.textContent = stage.title;
  ledeEl.textContent = stage.lede;
  phaseEl.style.color = stage.dot;
  dotEl.style.background = stage.dot;
  dotEl.style.boxShadow = `0 0 10px ${stage.dot}`;
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    updateUI(self.progress);
    renderer.render(scene, camera);
  },
});

updateUI(0);
renderer.render(scene, camera);

let startMs = performance.now();
function animate(nowMs) {
  if (!reducedMotion) {
    uniforms.uTime.value = (nowMs - startMs) / 1000;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  renderer.render(scene, camera);
});
