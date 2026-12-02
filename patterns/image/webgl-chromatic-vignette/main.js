/**
 * WebGL chromatic aberration vignette shader.
 *
 * A 7-tap radial spectral dispersion splits wavelengths quadratically with distance from the
 * optical center, paired with subtle barrel lens curvature and smooth cos^4 optical falloff.
 * Scroll drives dispersion intensity and vignette depth; pointer movement shifts the optical axis.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the lens parameters lag behind the scroll
const MIN_ABERRATION = 0.008; // starting radial RGB split at scroll top
const MAX_ABERRATION = 0.082; // peak radial spectral dispersion at scroll bottom
const MIN_VIGNETTE = 0.28; // starting edge darkening
const MAX_VIGNETTE = 0.94; // deep optical vignette at scroll bottom
const MAX_BARREL = 0.24; // subtle lens curvature strength
const IMAGE_URL = '/assets/abstract-02.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const ring = document.querySelector('[data-ring]');
const focusEl = document.querySelector('[data-focus-readout]');
const aberrationEl = document.querySelector('[data-aberration]');
const vignetteEl = document.querySelector('[data-vignette]');
const barrelEl = document.querySelector('[data-barrel]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uCenter: { value: new THREE.Vector2(0.5, 0.5) },
  uAberration: { value: MIN_ABERRATION },
  uVignette: { value: MIN_VIGNETTE },
  uBarrel: { value: 0.04 },
  uZoom: { value: 1.0 },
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

  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform vec2 uCenter;
  uniform float uAberration;
  uniform float uVignette;
  uniform float uBarrel;
  uniform float uZoom;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenAspect = res.x / max(res.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * (scale / uZoom) + 0.5;
  }

  vec3 spectralWeight(float t) {
    // Smooth 3-band spectral filter across 0..1 (red -> yellow/green -> cyan/blue).
    float r = smoothstep(0.65, 0.0, t);
    float g = 1.0 - abs(t * 2.0 - 1.0);
    float b = smoothstep(0.35, 1.0, t);
    return vec3(r, g, b);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 delta = vUv - uCenter;
    vec2 aspectDelta = delta * aspect;
    float distSq = dot(aspectDelta, aspectDelta);
    float dist = sqrt(distSq);

    // Subtle barrel warp pulls perimeter pixels inward like a wide cinema prime.
    vec2 warpedUv = uCenter + delta * (1.0 + uBarrel * distSq * 0.45);
    vec2 baseUv = coverUv(warpedUv, uResolution, uImageSize);

    // Radial dispersion grows quadratically from the sharp central sweet spot.
    vec2 dir = delta * (0.25 + dist * 1.45);

    vec3 accum = vec3(0.0);
    vec3 weightSum = vec3(0.0);
    const int SAMPLES = 7;
    for (int i = 0; i < SAMPLES; i++) {
      float t = float(i) / float(SAMPLES - 1);
      float offset = (t - 0.5) * 2.0 * uAberration;
      vec2 sampleUv = clamp(baseUv - dir * offset, 0.0, 1.0);
      vec3 w = spectralWeight(t);
      accum += texture2D(uMap, sampleUv).rgb * w;
      weightSum += w;
    }
    vec3 color = accum / max(weightSum, vec3(0.0001));

    // Prismatic edge boost makes the spectral fringe clearly legible near the vignette boundary.
    float fringe = smoothstep(0.22, 0.95, dist) * uAberration * 4.0;
    color = mix(color, color * 1.12, clamp(fringe, 0.0, 0.35));

    // Smooth optical vignette darkening + faint cool/warm perimeter tint.
    float vigCurve = smoothstep(0.28, 1.12, dist);
    float vigFactor = 1.0 - vigCurve * vigCurve * uVignette;
    color *= max(0.06, vigFactor);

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

const state = { progress: 0 };

function renderState() {
  const p = state.progress;
  const aberration = MIN_ABERRATION + (MAX_ABERRATION - MIN_ABERRATION) * p;
  const vignette = MIN_VIGNETTE + (MAX_VIGNETTE - MIN_VIGNETTE) * p;
  const barrel = 0.04 + (MAX_BARREL - 0.04) * p;

  uniforms.uAberration.value = aberration;
  uniforms.uVignette.value = vignette;
  uniforms.uBarrel.value = barrel;
  uniforms.uZoom.value = 1.0 + p * 0.14;

  aberrationEl.textContent = `${(aberration * 100).toFixed(1)}%`;
  vignetteEl.textContent = `${(-0.5 - vignette * 2.4).toFixed(1)} EV`;
  barrelEl.textContent = barrel.toFixed(2);
  gsap.set(ring, {
    scale: 1.0 - p * 0.24,
    opacity: 0.32 + p * 0.55,
  });

  renderer.render(scene, camera);
}

new THREE.TextureLoader().load(IMAGE_URL, (texture) => {
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.wrapT = THREE.MirroredRepeatWrapping;
  uniforms.uMap.value = texture;
  uniforms.uImageSize.value.set(texture.image.naturalWidth || 1600, texture.image.naturalHeight || 1000);
  renderState();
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
  onUpdate: renderState,
});

// Pointer subtly shifts the optical center when a visitor moves across the frame.
window.addEventListener('pointermove', (event) => {
  const nx = 0.5 + (event.clientX / window.innerWidth - 0.5) * 0.28;
  const ny = 0.5 - (event.clientY / window.innerHeight - 0.5) * 0.28;
  gsap.to(uniforms.uCenter.value, {
    x: nx,
    y: ny,
    duration: 0.45,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => {
      focusEl.textContent = `Optical Axis ${uniforms.uCenter.value.x.toFixed(2)} / ${uniforms.uCenter.value.y.toFixed(2)}`;
      renderer.render(scene, camera);
    },
  });
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});

renderState();
