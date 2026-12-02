/**
 * WebGL multi-texture blend scrubbed by scroll.
 *
 * Four textures are loaded once and cross-blended in a single fragment shader using a
 * noise-modulated directional dissolve front with paired UV displacement so each scroll
 * chapter melts organically into the next.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the texture blend lags behind scroll position
const SOFTNESS = 0.24; // feather width of the noise dissolve seam
const WARP_STRENGTH = 0.11; // UV push along the active transition front
const ZOOM_PUNCH = 0.08; // subtle scale breath during mid-transition
const CHAPTERS = [
  {
    url: '/assets/abstract-01.jpg',
    tag: 'Plate 01',
    title: 'Chromatic Drift',
    subtitle: 'Atmosphere & Field',
    note: 'Soft atmospheric gradients anchor the opening chapter before the dissolve wave sweeps across the plate.',
  },
  {
    url: '/assets/abstract-04.jpg',
    tag: 'Plate 02',
    title: 'Halftone Matrix',
    subtitle: 'Order & Rhythm',
    note: 'Structured dot cadence replaces soft colour fields along a noise-carved ink boundary.',
  },
  {
    url: '/assets/abstract-05.jpg',
    tag: 'Plate 03',
    title: 'Ochre Dunes',
    subtitle: 'Contour & Warmth',
    note: 'Sweeping topographic curves emerge mid-scroll as two adjacent plates interlock across the transition front.',
  },
  {
    url: '/assets/abstract-08.jpg',
    tag: 'Plate 04',
    title: 'Tessellated Study',
    subtitle: 'Structure & Closure',
    note: 'High-contrast mosaic geometry resolves the sequence as the scroll reaches the final chapter.',
  },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const pctEl = document.querySelector('[data-pct]');
const plateTagEl = document.querySelector('[data-plate-tag]');
const titleEl = document.querySelector('[data-title]');
const subtitleEl = document.querySelector('[data-subtitle]');
const noteEl = document.querySelector('[data-note]');
const badgeEl = document.querySelector('[data-blend-badge]');
const items = [...document.querySelectorAll('[data-item]')];
const itemFills = [...document.querySelectorAll('[data-item-fill]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTexA: { value: null },
  uTexB: { value: null },
  uNoise: { value: null },
  uMix: { value: 0.0 },
  uSoftness: { value: SOFTNESS },
  uWarp: { value: WARP_STRENGTH },
  uZoomPunch: { value: ZOOM_PUNCH },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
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
  uniform float uMix;
  uniform float uSoftness;
  uniform float uWarp;
  uniform float uZoomPunch;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes, float zoom) {
    float screenAspect = res.x / max(res.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * (scale / zoom) + 0.5;
  }

  void main() {
    float t = clamp(uMix, 0.0, 1.0);
    float arc = sin(t * 3.14159265);

    // Combine a diagonal sweep with multi-scale noise for an editorial ink-wash boundary.
    float n1 = texture2D(uNoise, vUv * 1.4).r;
    float n2 = texture2D(uNoise, vUv * 3.1 + vec2(0.37, 0.19)).r;
    float noiseField = n1 * 0.65 + n2 * 0.35;
    float sweep = (vUv.x * 0.55 + (1.0 - vUv.y) * 0.45) * 0.62 + noiseField * 0.38;

    float threshold = mix(-uSoftness, 1.0 + uSoftness, t);
    float mask = smoothstep(threshold - uSoftness, threshold + uSoftness, sweep);
    float blend = 1.0 - mask;

    // Opposing directional UV pushes along the blend seam accentuate the material exchange.
    vec2 flowDir = normalize(vec2(0.85, -0.52));
    vec2 disp = flowDir * (noiseField - 0.5) * uWarp;

    vec2 uvA = coverUv(vUv + disp * t, uResolution, uImageSize, 1.0 + uZoomPunch * t);
    vec2 uvB = coverUv(vUv - disp * (1.0 - t), uResolution, uImageSize, 1.0 + uZoomPunch * (1.0 - t));

    vec3 colA = texture2D(uTexA, clamp(uvA, 0.0, 1.0)).rgb;
    vec3 colB = texture2D(uTexB, clamp(uvB, 0.0, 1.0)).rgb;

    vec3 color = mix(colA, colB, blend);

    // Subtle warm paper-glow edge tracing the active dissolve front.
    float seam = 4.0 * blend * (1.0 - blend) * arc;
    color += vec3(0.18, 0.09, 0.04) * seam;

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

const textures = new Array(CHAPTERS.length).fill(null);
const loader = new THREE.TextureLoader();

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
  renderer.render(scene, camera);
}

const state = { progress: 0 };

function applyProgress(p) {
  const segments = CHAPTERS.length - 1;
  const scaled = Math.max(0, Math.min(segments, p * segments));
  const indexA = Math.min(segments - 1, Math.floor(scaled));
  const indexB = indexA + 1;
  const local = scaled - indexA;

  if (textures[indexA]) uniforms.uTexA.value = textures[indexA];
  if (textures[indexB]) uniforms.uTexB.value = textures[indexB];
  uniforms.uMix.value = local;

  const activeIdx = Math.min(CHAPTERS.length - 1, Math.round(scaled));
  const chapter = CHAPTERS[activeIdx];
  plateTagEl.textContent = chapter.tag;
  titleEl.textContent = chapter.title;
  subtitleEl.textContent = chapter.subtitle;
  noteEl.textContent = chapter.note;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;

  if (local > 0.04 && local < 0.96) {
    badgeEl.textContent = `Blending 0${indexA + 1} -> 0${indexB + 1} · ${Math.round(local * 100)}%`;
  } else {
    badgeEl.textContent = `${CHAPTERS[activeIdx].tag} · Settled`;
  }

  items.forEach((item, idx) => {
    item.classList.toggle('is-active', idx === activeIdx);
    const fill = Math.max(0, Math.min(1, scaled - idx + 1));
    gsap.set(itemFills[idx], { scaleX: idx === 0 ? 1 : Math.max(0, Math.min(1, scaled - (idx - 1))) });
  });

  renderer.render(scene, camera);
}

loader.load('/assets/noise.png', (noise) => {
  noise.wrapS = THREE.RepeatWrapping;
  noise.wrapT = THREE.RepeatWrapping;
  uniforms.uNoise.value = noise;
  applyProgress(state.progress);
});

CHAPTERS.forEach((chapter, idx) => {
  loader.load(chapter.url, (tex) => {
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.MirroredRepeatWrapping;
    tex.wrapT = THREE.MirroredRepeatWrapping;
    textures[idx] = tex;
    if (idx === 0) {
      uniforms.uImageSize.value.set(tex.image.naturalWidth || 1600, tex.image.naturalHeight || 1000);
    }
    applyProgress(state.progress);
  });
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

new ResizeObserver(resize).observe(stage);
resize();
applyProgress(0);
