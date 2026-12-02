/**
 * Ink reveal: a WebGL noise-mask shader blooms a photograph across warm paper like wet ink
 * soaking through cotton fibers, with a dark capillary bleed rim along the expanding edge.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the ink spread lags behind scroll
const NOISE_STRENGTH = 0.42; // how ragged and fibrous the ink frontier looks
const INK_RIM_WIDTH = 0.085; // thickness of the dark wet ink border ahead of the image
const PAPER_COLOR = '#ebe4d4'; // unrevealed rag-paper backdrop color
const IMAGE_SRC = '/assets/abstract-04.jpg';
const NOISE_SRC = '/assets/noise.png';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTex: { value: null },
  uNoise: { value: null },
  uProgress: { value: 0 },
  uNoiseStrength: { value: NOISE_STRENGTH },
  uRimWidth: { value: INK_RIM_WIDTH },
  uPaper: { value: new THREE.Color(PAPER_COLOR) },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageAspect: { value: 1600 / 1000 },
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
  uniform sampler2D uTex;
  uniform sampler2D uNoise;
  uniform float uProgress;
  uniform float uNoiseStrength;
  uniform float uRimWidth;
  uniform vec3 uPaper;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  varying vec2 vUv;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 outUv = uv - 0.5;
    if (viewAspect > imgAspect) {
      outUv.y *= imgAspect / viewAspect;
    } else {
      outUv.x *= viewAspect / imgAspect;
    }
    return outUv + 0.5;
  }

  float fbmNoise(vec2 uv) {
    float n1 = texture2D(uNoise, uv * 1.15).r;
    float n2 = texture2D(uNoise, uv * 2.6 + vec2(0.37, 0.19)).r;
    float n3 = texture2D(uNoise, uv * 5.8 - vec2(0.14, 0.43)).r;
    return n1 * 0.55 + n2 * 0.30 + n3 * 0.15;
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = coverUv(vUv, viewAspect, uImageAspect);

    // Subtle cotton-paper tooth on the unrevealed backdrop
    float grain = texture2D(uNoise, vUv * 4.0).r;
    vec3 paper = uPaper - (grain - 0.5) * 0.045;

    // Combine two off-centre ink drops so the bloom grows organically rather than as a rigid circle
    vec2 p = (vUv - 0.5) * vec2(viewAspect, 1.0);
    float d1 = length(p - vec2(-0.14, 0.04));
    float d2 = length(p - vec2(0.18, -0.08)) * 1.12;
    float field = min(d1, d2);

    float organic = fbmNoise(vUv);
    float dist = field - (organic - 0.5) * uNoiseStrength;

    // Progress starts with a compact ink seed at 0% and expands smoothly across the plate
    float radius = mix(0.11, 1.32, pow(uProgress, 1.35));
    float mask = 1.0 - smoothstep(radius - 0.035, radius + 0.02, dist);

    // Wet capillary ink rim right outside the revealed image
    float outerBleed = 1.0 - smoothstep(radius + uRimWidth - 0.03, radius + uRimWidth + 0.04, dist);
    float rim = clamp(outerBleed - mask, 0.0, 1.0);

    vec3 img = texture2D(uTex, uv).rgb;
    vec3 inkCol = vec3(0.08, 0.09, 0.11);

    vec3 color = mix(paper, inkCol, rim * (0.78 + 0.22 * organic));
    color = mix(color, img, mask);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
);
scene.add(mesh);

function render() {
  if (!uniforms.uTex.value || !uniforms.uNoise.value) return;
  renderer.render(scene, camera);
}

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
  render();
}

const state = { progress: 0 };

function updateReadout(p) {
  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(fill, { scaleX: p });
}

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateReadout(self.progress);
    },
  },
});

tl.to(state, {
  progress: 1,
  onUpdate() {
    uniforms.uProgress.value = state.progress;
    render();
  },
}, 0);

const loader = new THREE.TextureLoader();
Promise.all([
  loader.loadAsync(IMAGE_SRC),
  loader.loadAsync(NOISE_SRC),
]).then(([tex, noiseTex]) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  uniforms.uTex.value = tex;
  uniforms.uNoise.value = noiseTex;
  uniforms.uImageAspect.value = tex.image.width / tex.image.height;
  resize();
  updateReadout(0);
});

new ResizeObserver(resize).observe(stage);
resize();
