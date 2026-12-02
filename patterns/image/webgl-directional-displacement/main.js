/**
 * Directional displacement driven by scroll.
 *
 * A scrubbed ScrollTrigger timeline drives a directional noise-map displacement sweep across
 * a full-bleed WebGL quad, shearing Plate A into Plate B along a configurable vector angle
 * with anisotropic streaks and chromatic edge dispersion.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_A = '/assets/abstract-03.jpg';
const IMAGE_B = '/assets/abstract-07.jpg';
const NOISE_URL = '/assets/noise.png';
const SCRUB = 0.85; // seconds the displacement lags behind scroll
const ANGLE_DEG = 28; // direction of the displacement shear vector in degrees
const STRENGTH = 0.42; // peak UV displacement amplitude along the vector
const SWEEP_WIDTH = 0.34; // softness of the moving directional wavefront
const STREAK_DENSITY = 3.6; // perpendicular tiling of the directional noise map
const CHROMATIC = 0.24; // subtle RGB separation along the shear vector
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapterEl = document.querySelector('[data-chapter]');
const titleEl = document.querySelector('[data-title]');
const copyEl = document.querySelector('[data-copy]');
const vectorEl = document.querySelector('[data-vector]');
const arrowEl = document.querySelector('[data-arrow]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

arrowEl.style.transform = `rotate(${-ANGLE_DEG}deg)`;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const makePlaceholder = (r, g, b) => {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  tex.needsUpdate = true;
  return tex;
};

const uniforms = {
  uTexA: { value: makePlaceholder(14, 18, 26) },
  uTexB: { value: makePlaceholder(14, 18, 26) },
  uNoise: { value: makePlaceholder(128, 128, 128) },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uSizeA: { value: new THREE.Vector2(1600, 1000) },
  uSizeB: { value: new THREE.Vector2(1600, 1000) },
  uProgress: { value: 0 },
  uAngle: { value: (ANGLE_DEG * Math.PI) / 180 },
  uStrength: { value: STRENGTH },
  uSweepWidth: { value: SWEEP_WIDTH },
  uStreakDensity: { value: STREAK_DENSITY },
  uChromatic: { value: CHROMATIC },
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

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform sampler2D uNoise;
  uniform vec2 uResolution;
  uniform vec2 uSizeA;
  uniform vec2 uSizeB;
  uniform float uProgress;
  uniform float uAngle;
  uniform float uStrength;
  uniform float uSweepWidth;
  uniform float uStreakDensity;
  uniform float uChromatic;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenAspect = res.x / max(1.0, res.y);
    float imgAspect = imgRes.x / max(1.0, imgRes.y);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 dir = vec2(cos(uAngle), sin(uAngle));
    vec2 perp = vec2(-dir.y, dir.x);

    // Directional coordinate across the frame from 0 (trailing) to 1 (leading).
    float proj = dot(vUv - 0.5, dir) / (abs(dir.x) + abs(dir.y)) + 0.5;

    // Anisotropic noise stretched along the displacement vector.
    vec2 streakUv = vec2(
      dot(vUv, dir) * 0.55 - uProgress * 0.42,
      dot(vUv, perp) * uStreakDensity
    );
    float n1 = texture2D(uNoise, streakUv).r;
    float n2 = texture2D(uNoise, streakUv * vec2(1.4, 2.3) + vec2(0.31, 0.67)).r;
    float field = (n1 * 0.68 + n2 * 0.32) - 0.5;

    // Travelling directional wave front from 0 -> 1.
    float sweepPos = uProgress * (1.0 + 2.0 * uSweepWidth) - uSweepWidth;
    float edge = smoothstep(proj - uSweepWidth, proj + uSweepWidth, sweepPos);
    float localBell = sin(edge * 3.14159265);
    float globalBell = sin(uProgress * 3.14159265);

    float shear = (0.34 * globalBell + 0.66 * localBell) * uStrength;
    vec2 shiftA = dir * (field * shear + edge * localBell * 0.16);
    vec2 shiftB = -dir * (field * shear + (1.0 - edge) * localBell * 0.16);

    vec2 baseA = coverUv(vUv, uResolution, uSizeA);
    vec2 baseB = coverUv(vUv, uResolution, uSizeB);

    vec2 chroma = dir * (0.018 * localBell * (0.4 + abs(field) * 1.8) * uChromatic * 4.0);

    vec3 colA = vec3(
      texture2D(uTexA, clamp(baseA + shiftA + chroma, 0.001, 0.999)).r,
      texture2D(uTexA, clamp(baseA + shiftA, 0.001, 0.999)).g,
      texture2D(uTexA, clamp(baseA + shiftA - chroma, 0.001, 0.999)).b
    );

    vec3 colB = vec3(
      texture2D(uTexB, clamp(baseB + shiftB + chroma, 0.001, 0.999)).r,
      texture2D(uTexB, clamp(baseB + shiftB, 0.001, 0.999)).g,
      texture2D(uTexB, clamp(baseB + shiftB - chroma, 0.001, 0.999)).b
    );

    float mixT = smoothstep(0.16, 0.84, edge);
    vec3 color = mix(colA, colB, mixT);

    // Subtle directional luminous sheen along the steepest shear front.
    float sheen = localBell * smoothstep(0.12, 0.5, abs(field)) * 0.16;
    color += vec3(0.55, 0.78, 1.0) * sheen;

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

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const STAGES = [
  {
    chapter: 'Plate 01 — Linear Strata',
    title: 'Parallel Strata',
    copy: 'Scroll drives an anisotropic noise displacement field along a fixed angle, shearing one photographic plate directly into the next.',
  },
  {
    chapter: 'Transition — Directional Shear',
    title: 'Vector Shear',
    copy: 'Mid-sweep pixels stretch along the 28-degree displacement axis with directional chromatic dispersion before resolving into the arriving plate.',
  },
  {
    chapter: 'Plate 02 — Orbital Study',
    title: 'Concentric Orbit',
    copy: 'Once the displacement front clears the opposite corner, the incoming composition settles crisp and unstretched.',
  },
];

let currentStage = -1;
const state = { progress: 0 };
let lastRendered = -1;
let needsRender = true;

function updateUI(progress) {
  const idx = progress < 0.28 ? 0 : progress < 0.72 ? 1 : 2;
  if (idx !== currentStage) {
    currentStage = idx;
    chapterEl.textContent = STAGES[idx].chapter;
    titleEl.textContent = STAGES[idx].title;
    copyEl.textContent = STAGES[idx].copy;
  }
  const shearVal = Math.sin(progress * Math.PI) * STRENGTH;
  vectorEl.textContent = `${ANGLE_DEG}° · SHEAR ${shearVal.toFixed(2)}`;
  pctEl.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: progress });
}

function renderScene() {
  uniforms.uProgress.value = state.progress;
  updateUI(state.progress);
  renderer.render(scene, camera);
  lastRendered = state.progress;
  needsRender = false;
}

const loader = new THREE.TextureLoader();

loader.load(IMAGE_A, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTexA.value = tex;
  uniforms.uSizeA.value.set(tex.image.naturalWidth || 1600, tex.image.naturalHeight || 1000);
  needsRender = true;
  renderScene();
});

loader.load(IMAGE_B, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTexB.value = tex;
  uniforms.uSizeB.value.set(tex.image.naturalWidth || 1600, tex.image.naturalHeight || 1000);
  needsRender = true;
  renderScene();
});

loader.load(NOISE_URL, (tex) => {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uNoise.value = tex;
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
