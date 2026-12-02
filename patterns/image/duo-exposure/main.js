/**
 * Duo exposure: two photographic plates blend through a scroll-driven luminous exposure wipe.
 * A feathered diagonal front mixes both images with screen/light-leak overexposure inside the
 * transition band so the mid-scroll state reads as an authentic film double exposure.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the wipe lags behind the scroll
const WIPE_SOFTNESS = 0.34; // width of the double-exposure blending band
const WIPE_ANGLE = 0.28; // diagonal tilt of the exposure front
const EXPOSURE_FLASH = 0.85; // peak overexposure bloom along the moving seam
const IMAGE_A = '/assets/abstract-01.jpg';
const IMAGE_B = '/assets/abstract-05.jpg';
const NOISE_MAP = '/assets/noise.png';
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
  uTexA: { value: null },
  uTexB: { value: null },
  uNoise: { value: null },
  uProgress: { value: 0 },
  uSoftness: { value: WIPE_SOFTNESS },
  uAngle: { value: WIPE_ANGLE },
  uFlash: { value: EXPOSURE_FLASH },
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
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform sampler2D uNoise;
  uniform float uProgress;
  uniform float uSoftness;
  uniform float uAngle;
  uniform float uFlash;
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

  vec3 screenBlend(vec3 a, vec3 b) {
    return 1.0 - (1.0 - a) * (1.0 - b);
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = coverUv(vUv, viewAspect, uImageAspect);

    float grain = texture2D(uNoise, uv * 1.4).r;
    float sweep = uv.x * cos(uAngle) + (1.0 - uv.y) * sin(uAngle);
    float normSweep = (sweep - 0.0) / (cos(uAngle) + sin(uAngle));
    float edge = mix(-uSoftness, 1.0 + uSoftness, uProgress);

    // Offset UV slightly inside the exposure band for a subtle optical drift.
    float bandMask = 1.0 - smoothstep(0.0, uSoftness * 0.9, abs(normSweep - edge));
    vec2 drift = vec2(0.018, -0.01) * bandMask;

    vec3 colA = texture2D(uTexA, clamp(uv - drift * uProgress, 0.001, 0.999)).rgb;
    vec3 colB = texture2D(uTexB, clamp(uv + drift * (1.0 - uProgress), 0.001, 0.999)).rgb;

    float noisySweep = normSweep + (grain - 0.5) * 0.14;
    float mixFactor = 1.0 - smoothstep(edge - uSoftness, edge + uSoftness, noisySweep);

    // Double-exposure mid-band mixes screen-blended plates with a warm film overexposure flare.
    vec3 dbl = screenBlend(colA * 0.82, colB * 0.88);
    float midWeight = 4.0 * mixFactor * (1.0 - mixFactor);
    vec3 base = mix(colA, colB, mixFactor);
    vec3 color = mix(base, dbl, midWeight * 0.9);

    vec3 warmLeak = vec3(1.0, 0.72, 0.44) * uFlash * pow(bandMask, 1.6) * (0.65 + 0.35 * grain);
    color += warmLeak * 0.55;
    color = color / (1.0 + color * 0.18);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
);
scene.add(mesh);

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
  render();
}

function render() {
  if (!uniforms.uTexA.value || !uniforms.uTexB.value || !uniforms.uNoise.value) return;
  renderer.render(scene, camera);
}

const state = { progress: 0 };

function updateReadout(p) {
  const pct = String(Math.round(p * 100)).padStart(3, '0');
  const label = p < 0.2 ? 'Plate A' : p > 0.8 ? 'Plate B' : 'Double Exposure';
  readout.textContent = `${pct}% · ${label}`;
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
  loader.loadAsync(IMAGE_A),
  loader.loadAsync(IMAGE_B),
  loader.loadAsync(NOISE_MAP),
]).then(([texA, texB, texNoise]) => {
  texA.colorSpace = THREE.SRGBColorSpace;
  texB.colorSpace = THREE.SRGBColorSpace;
  texNoise.wrapS = THREE.RepeatWrapping;
  texNoise.wrapT = THREE.RepeatWrapping;
  uniforms.uTexA.value = texA;
  uniforms.uTexB.value = texB;
  uniforms.uNoise.value = texNoise;
  uniforms.uImageAspect.value = texA.image.width / texA.image.height;
  resize();
  updateReadout(0);
});

new ResizeObserver(resize).observe(stage);
resize();
