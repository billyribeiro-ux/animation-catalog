/**
 * Auto-playing slideshow with displacement-map transitions.
 *
 * A wall-clock state machine alternates hold and transition phases over four slides. During a
 * transition the fragment shader displaces both photographs along two octaves of a noise map
 * whose lookup itself drifts, sweeps the blend boundary through the noise (so the incoming
 * slide surfaces in organic tongues), and splits RGB channels near the seam. Gentle Ken Burns
 * pan and zoom keep the plate alive between transitions. All timings run on performance.now,
 * so playback stays correct even when the renderer drops frames.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_HOLD = 0.95; // seconds the first slide holds before the first transition
const TRANS = 1.15; // seconds one displacement transition takes
const HOLD = 2.45; // seconds each settled slide holds before the next transition
const DISP = 0.4; // peak uv displacement applied to both plates mid-transition
const ROUGH = 0.35; // how much the noise breaks the blend boundary into tongues
const SOFT = 0.2; // width of the soft blend band at the boundary
const SPLIT = 0.06; // RGB channel separation around the boundary at peak
const MAP_SCALE = 2.4; // tiling of the displacement map across the plate
const SLIDES = [
  { src: '/assets/abstract-02.jpg', title: 'Arc Study', meta: 'No. 01 · Screenprint · 2023' },
  { src: '/assets/abstract-04.jpg', title: 'Dot Field', meta: 'No. 02 · Lithograph · 2024' },
  { src: '/assets/abstract-06.jpg', title: 'Interference', meta: 'No. 03 · Riskograph · 2022' },
  { src: '/assets/abstract-08.jpg', title: 'Mosaic', meta: 'No. 04 · Tessellate · 2025' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const titleEl = document.querySelector('[data-title]');
const metaEl = document.querySelector('[data-meta]');
const counterEl = document.querySelector('[data-counter]');
const fillEl = document.querySelector('[data-fill]');
const dotEls = [...document.querySelectorAll('[data-dots] i')];

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setClearColor(0xd9d2c2, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const clockStart = performance.now();
const now = () => (performance.now() - clockStart) / 1000;

const loader = new THREE.TextureLoader();
const textures = [];
let loaded = 0;
let readyAt = null;

SLIDES.forEach((slide) => {
  const tex = loader.load(slide.src, () => {
    tex.userData.aspect = tex.image.width / tex.image.height;
    loaded += 1;
    if (loaded === SLIDES.length) readyAt = now();
  });
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.userData.aspect = 1.6;
  textures.push(tex);
});

const noiseMap = loader.load('/assets/noise.png', () => {
  noiseMap.wrapS = THREE.RepeatWrapping;
  noiseMap.wrapT = THREE.RepeatWrapping;
  noiseMap.generateMipmaps = false;
  noiseMap.minFilter = THREE.LinearFilter;
});
noiseMap.wrapS = THREE.RepeatWrapping;
noiseMap.wrapT = THREE.RepeatWrapping;
noiseMap.generateMipmaps = false;
noiseMap.minFilter = THREE.LinearFilter;

const uniforms = {
  uTexFrom: { value: textures[0] },
  uTexTo: { value: textures[0] },
  uMap: { value: noiseMap },
  uProgress: { value: 1 },
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uAspectFrom: { value: 1.6 },
  uAspectTo: { value: 1.6 },
  uDisp: { value: DISP },
  uRough: { value: ROUGH },
  uSoft: { value: SOFT },
  uSplit: { value: SPLIT },
  uMapScale: { value: MAP_SCALE },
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

  uniform sampler2D uTexFrom;
  uniform sampler2D uTexTo;
  uniform sampler2D uMap;
  uniform float uProgress;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uAspectFrom;
  uniform float uAspectTo;
  uniform float uDisp;
  uniform float uRough;
  uniform float uSoft;
  uniform float uSplit;
  uniform float uMapScale;

  const float PI = 3.14159265;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 scale = vec2(1.0);
    if (viewAspect > imgAspect) {
      scale.y = imgAspect / viewAspect;
    } else {
      scale.x = viewAspect / imgAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float p = clamp(uProgress, 0.0, 1.0);
    float env = sin(p * PI);

    // The displacement map lookup drifts on its own so the warping pattern crawls.
    vec2 drift = vec2(sin(uTime * 0.13), cos(uTime * 0.11)) * 0.06;
    float n = texture2D(uMap, vUv * uMapScale + drift).r;

    // Gentle Ken Burns drift shared by both plates.
    float zoom = 1.0 + 0.02 * sin(uTime * 0.16);
    vec2 base = (vUv - 0.5) / zoom + 0.5 + vec2(sin(uTime * 0.09), cos(uTime * 0.07)) * 0.012;

    // Warp both plates along the noise, strongest at the midpoint of the transition.
    vec2 duv = base + (vec2(n, 1.0 - n) - 0.5) * uDisp * env;

    vec3 a = texture2D(uTexFrom, coverUv(duv, viewAspect, uAspectFrom)).rgb;
    vec3 b = texture2D(uTexTo, coverUv(duv, viewAspect, uAspectTo)).rgb;

    // The blend boundary follows the noise, with RGB channels straddling the seam.
    float mid = p + (n - 0.5) * uRough;
    float split = uSplit * env;
    float mR = smoothstep(uSoft, 1.0 - uSoft, mid - split);
    float mG = smoothstep(uSoft, 1.0 - uSoft, mid);
    float mB = smoothstep(uSoft, 1.0 - uSoft, mid + split);

    gl_FragColor = vec4(
      vec3(mix(a.r, b.r, mR), mix(a.g, b.g, mG), mix(a.b, b.b, mB)),
      1.0
    );
  }
`;

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
})));

// --- Slideshow state machine ------------------------------------------------------------------
const PERIOD = TRANS + HOLD;
let shownIndex = 0;

function setMeta(index) {
  const slide = SLIDES[index];
  counterEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`;
  dotEls.forEach((dot, i) => dot.classList.toggle('on', i === index));
  gsap.to(titleEl, {
    opacity: 0,
    y: 10,
    duration: 0.26,
    ease: 'power2.in',
    onComplete() {
      titleEl.textContent = slide.title;
      metaEl.textContent = slide.meta;
      gsap.to(titleEl, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' });
    },
  });
}

function syncAspects() {
  uniforms.uAspectFrom.value = uniforms.uTexFrom.value.userData.aspect || 1.6;
  uniforms.uAspectTo.value = uniforms.uTexTo.value.userData.aspect || 1.6;
}

renderer.setAnimationLoop(() => {
  const t = readyAt === null ? 0 : Math.max(0, now() - readyAt);

  let fromIdx = 0;
  let toIdx = 0;
  let progress = 1;
  let cycleFill = 0;

  if (readyAt !== null) {
    if (t < FIRST_HOLD) {
      cycleFill = t / FIRST_HOLD;
    } else {
      const cycleT = t - FIRST_HOLD;
      const k = Math.floor(cycleT / PERIOD);
      const local = cycleT - k * PERIOD;
      fromIdx = k % SLIDES.length;
      toIdx = (k + 1) % SLIDES.length;
      if (local < TRANS) {
        progress = local / TRANS;
        cycleFill = local / PERIOD;
      } else {
        progress = 1;
        fromIdx = toIdx;
        cycleFill = local / PERIOD;
      }
    }
  }

  uniforms.uTexFrom.value = textures[fromIdx];
  uniforms.uTexTo.value = textures[toIdx];
  uniforms.uProgress.value = progress;
  uniforms.uTime.value = t;
  syncAspects();

  const visibleIndex = fromIdx === toIdx ? toIdx : (progress >= 0.5 ? toIdx : fromIdx);
  if (visibleIndex !== shownIndex) {
    shownIndex = visibleIndex;
    setMeta(visibleIndex);
  }
  fillEl.style.width = `${(cycleFill * 100).toFixed(1)}%`;

  renderer.render(scene, camera);
});

new ResizeObserver(() => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}).observe(stage);
