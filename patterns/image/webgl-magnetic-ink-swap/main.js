/**
 * Ferrofluid bloom photograph swap on a fullscreen WebGL quad.
 *
 * Seven bloom centres are driven from JavaScript: each one travels in from an edge of the
 * frame to an anchor while its radius grows, staggered across the cover phase, and drains
 * back out through the reveal phase. The fragment shader sums their metaball fields; the
 * spike ring around each bloom is an angular sine sharpened by a cubic, rotated over time
 * so the edges crawl like magnetic ink. A brief full flood guarantees clean coverage at
 * the moment the photograph underneath is swapped. Click anywhere to pulse the field.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.7; // seconds for the full bloom-in, flood and drain cycle
const PHASE_SPEED = 2.4; // how fast the spike rings rotate while the field is live
const SPIKE_FREQ = 15.0; // spikes around each bloom
const SPIKE_AMP = 0.32; // spike depth as a share of the bloom radius
const IMAGES = [
  '/assets/abstract-01.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-03.jpg',
  '/assets/abstract-07.jpg',
];
// Bloom anchors, entries and exits live in aspect-corrected UV space (x is multiplied by
// the viewport aspect). d1 staggers the arrival, d2 the departure.
const BLOOMS = [
  { anchor: [0.95, 0.32], entry: [-0.35, 0.32], exit: [2.15, 0.32], r: 0.30, d1: 0.0, d2: 0.20 },
  { anchor: [0.52, 0.64], entry: [0.52, -0.35], exit: [0.52, 1.35], r: 0.24, d1: 0.25, d2: 0.00 },
  { anchor: [1.32, 0.70], entry: [2.15, 0.70], exit: [-0.35, 0.70], r: 0.34, d1: 0.45, d2: 0.35 },
  { anchor: [0.28, 0.40], entry: [-0.35, 0.40], exit: [2.15, 0.40], r: 0.22, d1: 0.60, d2: 0.15 },
  { anchor: [1.58, 0.44], entry: [2.15, 0.44], exit: [-0.35, 0.44], r: 0.28, d1: 0.80, d2: 0.45 },
  { anchor: [0.80, 0.86], entry: [0.80, -0.35], exit: [0.80, 1.35], r: 0.26, d1: 1.00, d2: 0.30 },
  { anchor: [1.18, 0.16], entry: [1.18, 1.35], exit: [1.18, -0.35], r: 0.30, d1: 1.00, d2: 0.55 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const counter = document.querySelector('[data-counter]');
const pad = (n) => String(n).padStart(2, '0');
const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#f4f3ef');
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loadTexture = (url) =>
  new Promise((resolve, reject) => {
    const tex = new THREE.TextureLoader().load(url, resolve, undefined, reject);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  });

const textures = await Promise.all(IMAGES.map(loadTexture));

const coverFor = () => {
  const imageAspect = 1.6;
  const viewAspect = window.innerWidth / Math.max(1, window.innerHeight);
  return imageAspect > viewAspect
    ? new THREE.Vector2(viewAspect / imageAspect, 1)
    : new THREE.Vector2(1, imageAspect / viewAspect);
};

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  varying vec2 vUv;

  uniform sampler2D uFrom;
  uniform sampler2D uTo;
  uniform vec2 uCoverFrom;
  uniform vec2 uCoverTo;
  uniform float uProgress;
  uniform float uAspect;
  uniform float uPhase;

  const int N = 7;
  uniform vec2 uCenters[N];
  uniform float uRadii[N];

  void main() {
    vec2 uvF = (vUv - 0.5) * uCoverFrom + 0.5;
    vec2 uvT = (vUv - 0.5) * uCoverTo + 0.5;
    vec3 from = texture2D(uFrom, uvF).rgb;
    vec3 to = texture2D(uTo, uvT).rgb;
    vec3 photo = mix(from, to, smoothstep(0.44, 0.56, uProgress));

    vec2 st = vec2(vUv.x * uAspect, vUv.y);
    float f = 0.0;
    for (int i = 0; i < N; i++) {
      vec2 dv = st - uCenters[i];
      float d = max(length(dv), 1e-4);
      float ang = atan(dv.y, dv.x + 1e-5);
      float spikes = pow(0.5 + 0.5 * sin(ang * ${SPIKE_FREQ.toFixed(1)} + uPhase * (float(i) * 1.7 + 1.3)), 3.0);
      float rr = uRadii[i] * (1.0 + ${SPIKE_AMP.toFixed(2)} * spikes);
      f += (rr * rr) / (d * d);
    }

    float ink = smoothstep(0.7, 1.5, f);
    // a short full flood seals the swap between the bloom-in and the drain-out
    float flood = smoothstep(0.40, 0.48, uProgress) * (1.0 - smoothstep(0.48, 0.58, uProgress));
    ink = max(ink, flood);

    vec3 inkCol = vec3(0.043, 0.047, 0.058);
    inkCol += vec3(0.23, 0.25, 0.30) * smoothstep(1.2, 3.5, f) * 0.5;
    float rim = ink * (1.0 - ink) * 4.0;
    inkCol += vec3(0.60, 0.63, 0.70) * rim * 0.28;
    inkCol += vec3(0.9) * pow(0.5 + 0.5 * sin(f * 26.0 - uPhase * 5.0), 8.0) * 0.05;

    gl_FragColor = vec4(mix(photo, inkCol, ink), 1.0);
  }
`;

const centers = BLOOMS.map(() => new THREE.Vector2(-10, -10));
const radii = new Float32Array(BLOOMS.length);

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uCoverFrom: { value: coverFor() },
  uCoverTo: { value: coverFor() },
  uProgress: { value: 0 },
  uAspect: { value: window.innerWidth / Math.max(1, window.innerHeight) },
  uPhase: { value: 0 },
  uCenters: { value: centers },
  uRadii: { value: radii },
};

const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const state = { p: 0 };
const clock = new THREE.Clock();

const updateBlooms = () => {
  const p = state.p;
  const aspect = uniforms.uAspect.value;
  for (let i = 0; i < BLOOMS.length; i++) {
    const b = BLOOMS[i];
    const inStart = b.d1 * 0.4;
    const outStart = 0.5 + b.d2 * 0.35;
    const go = easeOutCubic(sstep(inStart, inStart + 0.28, p));
    const back = sstep(outStart, outStart + 0.3, p);
    let x = b.entry[0] + (b.anchor[0] - b.entry[0]) * go;
    let y = b.entry[1] + (b.anchor[1] - b.entry[1]) * go;
    x += (b.exit[0] - x) * back * back;
    y += (b.exit[1] - y) * back * back;
    centers[i].set(x * aspect, y);
    radii[i] = b.r * go * (1 - back);
  }
};

const render = () => {
  if (animating) {
    uniforms.uPhase.value += clock.getDelta() * PHASE_SPEED;
    updateBlooms();
  }
  renderer.render(scene, camera);
};

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);
  uniforms.uCoverFrom.value.copy(coverFor());
  uniforms.uCoverTo.value.copy(coverFor());
  render();
});

let index = 0;
let animating = false;

stage.addEventListener('click', () => {
  if (animating) return;
  animating = true;
  const next = (index + 1) % textures.length;
  uniforms.uFrom.value = textures[index];
  uniforms.uTo.value = textures[next];
  uniforms.uCoverFrom.value.copy(coverFor());
  uniforms.uCoverTo.value.copy(coverFor());
  counter.textContent = pad(next + 1);
  gsap.fromTo(state, { p: 0 }, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      uniforms.uProgress.value = state.p;
    },
    onComplete() {
      index = next;
      uniforms.uFrom.value = textures[index];
      uniforms.uTo.value = textures[(index + 1) % textures.length];
      uniforms.uCoverFrom.value.copy(coverFor());
      uniforms.uCoverTo.value.copy(coverFor());
      uniforms.uProgress.value = 0;
      state.p = 0;
      updateBlooms();
      animating = false;
      render();
    },
  });
});

renderer.setAnimationLoop(render);
render();
