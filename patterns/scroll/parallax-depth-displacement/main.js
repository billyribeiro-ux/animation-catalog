/**
 * Depth-map parallax displacement.
 *
 * A single quad samples the landscape and its depth map; each pixel's uv is offset along a
 * slowly turning direction by an amount proportional to its depth, so scrolling shears the
 * image apart — near ridges travel far, the far fog line barely moves — exactly like the
 * layered cards a designer would cut by hand, but per pixel. Scroll drives the shift from
 * flat to fully separated; frames re-render only when scroll or size changes.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SHIFT = 0.2; // uv units the nearest plane can travel at full shift
const NEAR_BIAS = 0.24; // depth value treated as the pivot plane (0 far, 1 near)
const BASE_ZOOM = 1.3; // headroom so displaced sampling never shows an edge
const IMG_ASPECT = 1.6; // aspect of the source landscape
const SCRUB = 1.0; // seconds the shift lags behind the scroll
// ---------------------------------------------------------------------------------------------

const wrapper = document.querySelector('[data-plate]');
const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const colorTex = loader.load('/assets/depth-color.jpg', () => render());
colorTex.colorSpace = THREE.SRGBColorSpace;
const depthTex = loader.load('/assets/depth-map.jpg', () => render());

const uniforms = {
  uColor: { value: colorTex },
  uDepth: { value: depthTex },
  uShift: { value: 0 },
  uDir: { value: new THREE.Vector2(1, 0) },
  uZoom: { value: BASE_ZOOM },
  uPlaneAspect: { value: 1.6 },
  uImageAspect: { value: IMG_ASPECT },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uColor;
    uniform sampler2D uDepth;
    uniform float uShift;
    uniform vec2 uDir;
    uniform float uZoom;
    uniform float uPlaneAspect;
    uniform float uImageAspect;

    void main() {
      vec2 uv = vUv - 0.5;
      if (uPlaneAspect > uImageAspect) {
        uv.y *= uPlaneAspect / uImageAspect;
      } else {
        uv.x *= uImageAspect / uPlaneAspect;
      }
      uv /= uZoom;
      float d = texture2D(uDepth, uv + 0.5).r;
      uv += uDir * (d - ${NEAR_BIAS.toFixed(2)}) * uShift * ${MAX_SHIFT.toFixed(2)};
      vec3 col = texture2D(uColor, clamp(uv + 0.5, 0.0, 1.0)).rgb;
      float vig = smoothstep(1.25, 0.4, length(vUv * vec2(1.0, 0.85)));
      col *= mix(0.9, 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function size() {
  const w = Math.max(2, wrapper.clientWidth);
  const h = Math.max(2, wrapper.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uPlaneAspect.value = w / h;
}
size();

function render() {
  renderer.render(scene, camera);
}

const angle = { value: -0.28 }; // radians the shear direction turns, low to high
const state = { p: 0 };

function apply() {
  uniforms.uShift.value = state.p;
  uniforms.uDir.value.set(Math.cos(angle.value), Math.sin(angle.value));
  render();
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.p = self.progress;
      angle.value = -0.28 + self.progress * 0.5;
      apply();
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', () => {
  size();
  render();
});

apply();
