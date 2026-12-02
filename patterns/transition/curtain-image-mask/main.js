/**
 * Curtain image mask transition.
 *
 * A full-screen WebGL curtain sweeps up across the outgoing view, swaps the view beneath it,
 * and then dissolves away through the luminance contours of a real artwork mask texture,
 * revealing the incoming view through sweeping sculpted openings with a warm bronze edge.
 */
import * as THREE from 'three';
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // total seconds for curtain entry + image-mask reveal
const ENTER_SPLIT = 0.34; // progress fraction where the curtain finishes covering View A
const FEATHER = 0.085; // softness of the image-mask threshold edge
const MASK_IMAGE = '/assets/abstract-02.jpg'; // luminance map carving the reveal shapes
const NOISE_IMAGE = '/assets/noise.png'; // fine grain blended into the mask edge
const CURTAIN_HEX = '#100e0d'; // base tone of the sweeping curtain
const RIM_HEX = '#e09152'; // luminous accent along the active mask contour
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-curtain]');
const buttons = [...document.querySelectorAll('[data-transition]')];

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const maskTex = loader.load(MASK_IMAGE, () => render());
maskTex.minFilter = THREE.LinearFilter;
maskTex.magFilter = THREE.LinearFilter;

const noiseTex = loader.load(NOISE_IMAGE, () => render());
noiseTex.wrapS = THREE.RepeatWrapping;
noiseTex.wrapT = THREE.RepeatWrapping;

const uniforms = {
  uProgress: { value: 0 },
  uEnterSplit: { value: ENTER_SPLIT },
  uFeather: { value: FEATHER },
  uMaskTex: { value: maskTex },
  uNoiseTex: { value: noiseTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uCurtainColor: { value: new THREE.Color(CURTAIN_HEX) },
  uRimColor: { value: new THREE.Color(RIM_HEX) },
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

  uniform float uProgress;
  uniform float uEnterSplit;
  uniform float uFeather;
  uniform sampler2D uMaskTex;
  uniform sampler2D uNoiseTex;
  uniform vec2 uResolution;
  uniform vec3 uCurtainColor;
  uniform vec3 uRimColor;

  vec2 coverUv(vec2 uv, vec2 res, float texAspect) {
    float viewAspect = res.x / max(res.y, 1.0);
    vec2 s = uv - 0.5;
    if (viewAspect > texAspect) {
      s.y *= texAspect / viewAspect;
    } else {
      s.x *= viewAspect / texAspect;
    }
    return s + 0.5;
  }

  void main() {
    if (uProgress <= 0.001 || uProgress >= 0.999) {
      gl_FragColor = vec4(0.0);
      return;
    }

    vec2 mUv = coverUv(vUv, uResolution, 1.6);
    vec3 maskRgb = texture2D(uMaskTex, mUv).rgb;
    float maskLuma = dot(maskRgb, vec3(0.299, 0.587, 0.114));
    float grain = texture2D(uNoiseTex, vUv * 2.4).r;

    vec2 centered = (vUv - 0.5) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    float radial = clamp(1.0 - length(centered) * 0.72, 0.0, 1.0);

    // Sculpted image-mask field: bright graphic bands and central focus open first.
    float field = clamp(maskLuma * 0.64 + radial * 0.28 + grain * 0.08, 0.0, 1.0);

    float alpha = 0.0;
    float rim = 0.0;

    if (uProgress < uEnterSplit) {
      float enterT = clamp(uProgress / uEnterSplit, 0.0, 1.0);
      float eased = enterT * enterT * (3.0 - 2.0 * enterT);
      float edgeWave = (maskLuma - 0.5) * 0.24 + (grain - 0.5) * 0.06;
      float sweep = mix(-0.18, 1.18, eased);
      float pos = vUv.y + edgeWave;
      alpha = 1.0 - smoothstep(sweep - 0.04, sweep + 0.04, pos);
      rim = smoothstep(sweep - 0.09, sweep, pos) * (1.0 - smoothstep(sweep, sweep + 0.03, pos));
    } else {
      float revealT = clamp((uProgress - uEnterSplit) / (1.0 - uEnterSplit), 0.0, 1.0);
      float eased = revealT * revealT * (3.0 - 2.0 * revealT);
      float thresh = mix(1.0 + uFeather, -uFeather, eased);
      alpha = 1.0 - smoothstep(thresh - uFeather, thresh + uFeather, field);
      rim = smoothstep(thresh - uFeather * 1.5, thresh, field)
          * (1.0 - smoothstep(thresh, thresh + uFeather * 0.85, field));
    }

    vec3 surface = uCurtainColor + maskRgb * 0.15 + vec3(grain * 0.035);
    vec3 color = mix(surface, uRimColor, clamp(rim * 1.65, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }),
);
scene.add(quad);

function render() {
  renderer.render(scene, camera);
}
render();

let current = 0;
let busy = false;
const state = { progress: 0 };

function setActive(index) {
  views.forEach((view, i) => view.classList.toggle('is-active', i === index));
  document.documentElement.style.background = index === 0 ? '#0c0d10' : '#f3eee5';
  document.body.style.background = index === 0 ? '#0c0d10' : '#f3eee5';
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;
  let swapped = false;
  state.progress = 0;

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      if (!swapped && state.progress >= ENTER_SPLIT) {
        swapped = true;
        current = nextIndex;
        setActive(current);
      }
      uniforms.uProgress.value = state.progress;
      render();
    },
    onComplete() {
      uniforms.uProgress.value = 0;
      render();
      busy = false;
    },
  });
}

buttons.forEach((button) => {
  button.addEventListener('click', () => transitionTo((current + 1) % views.length));
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  render();
});
