/**
 * Chromatic Lens Zoom Pulse.
 *
 * A Three.js orthographic shader renders a cover-fitted photograph with radial barrel
 * dispersion and a lens-breath zoom curve scrubbed by ScrollTrigger. RGB channels split
 * radially toward the frame perimeter at peak pulse before settling into a clean close crop.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DISPERSION = 0.044; // peak radial RGB channel offset at frame edges
const PULSE_ZOOM = 0.12; // extra breathing zoom added at mid-scroll peak
const FINAL_ZOOM = 0.3; // settled telephoto magnification at scroll end
const BARREL_STRENGTH = 0.16; // subtle spherical edge curvature at peak breath
const SCRUB = 0.55; // seconds the optical uniforms lag behind scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const focalEl = document.querySelector('[data-focal]');
const dispEl = document.querySelector('[data-disp]');
const zoomEl = document.querySelector('[data-zoom]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTex: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uZoom: { value: 1.0 },
  uDispersion: { value: 0.004 },
  uBarrel: { value: 0.0 },
  uPulse: { value: 0.0 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uTex;
    uniform vec2 uResolution;
    uniform vec2 uImageSize;
    uniform float uZoom;
    uniform float uDispersion;
    uniform float uBarrel;
    uniform float uPulse;
    varying vec2 vUv;

    vec2 coverUv(vec2 uv, vec2 res, vec2 img) {
      float screenAspect = res.x / max(1.0, res.y);
      float imgAspect = img.x / max(1.0, img.y);
      vec2 ratio = vec2(
        min(screenAspect / imgAspect, 1.0),
        min(imgAspect / screenAspect, 1.0)
      );
      return (uv - 0.5) * ratio + 0.5;
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      float edgeMask = smoothstep(0.14, 0.78, dist);

      // Gentle barrel distortion and zoom breath
      vec2 warped = centered * (1.0 + uBarrel * dist * dist) / uZoom;
      vec2 baseUv = coverUv(warped + 0.5, uResolution, uImageSize);

      // Radial spectral offset strongest at perimeter
      vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);
      vec2 shift = dir * uDispersion * edgeMask * (0.65 + dist);

      float r = texture2D(uTex, clamp(baseUv + shift * 1.15, 0.001, 0.999)).r;
      float g = texture2D(uTex, clamp(baseUv, 0.001, 0.999)).g;
      float b = texture2D(uTex, clamp(baseUv - shift * 1.15, 0.001, 0.999)).b;

      vec3 col = vec3(r, g, b);

      // Subtle prismatic halo flare at perimeter during peak pulse
      float ring = smoothstep(0.32, 0.62, dist) * smoothstep(0.88, 0.58, dist);
      vec3 flare = vec3(0.16, 0.42, 0.55) * ring * uPulse * 0.24;
      col += flare;

      // Optical vignette
      float vig = 1.0 - smoothstep(0.45, 1.05, dist) * (0.34 + uPulse * 0.16);
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const state = { progress: 0 };

function draw() {
  const p = state.progress;
  const pulse = Math.sin(p * Math.PI);
  const zoom = 1.0 + p * FINAL_ZOOM + pulse * PULSE_ZOOM;
  const disp = 0.003 + Math.pow(pulse, 1.1) * MAX_DISPERSION;

  uniforms.uZoom.value = zoom;
  uniforms.uDispersion.value = disp;
  uniforms.uBarrel.value = pulse * BARREL_STRENGTH;
  uniforms.uPulse.value = pulse;

  focalEl.textContent = `${(35 + p * 50 + pulse * 12).toFixed(1)} mm`;
  dispEl.textContent = disp.toFixed(3);
  zoomEl.textContent = `${zoom.toFixed(2)}×`;
  phaseEl.textContent = p < 0.2 ? 'Resting Focus' : p < 0.8 ? 'Peak Dispersion Breath' : 'Locked Telephoto';

  renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
loader.load('/assets/abstract-05.jpg', (texture) => {
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  uniforms.uTex.value = texture;
  uniforms.uImageSize.value.set(texture.image.width, texture.image.height);
  draw();
});

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: draw,
  },
  0,
);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  draw();
});
