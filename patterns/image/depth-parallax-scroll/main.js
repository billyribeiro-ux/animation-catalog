/**
 * Depth map parallax driven by scroll.
 *
 * A fullscreen WebGL plane samples a colour landscape and its matching grayscale depth map
 * (dark = far, bright = near). Scroll progress sweeps a virtual camera offset, zoom and focal
 * depth through a five-step parallax occlusion refinement so foreground ridges glide cleanly
 * over distant slopes.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the camera offset lags behind scroll
const DEPTH_STRENGTH = 0.078; // maximum UV displacement driven by the depth map
const ZOOM_RANGE = [0.88, 0.72]; // cover UV scale from top to bottom of scroll (smaller = zoomed in)
const FOCUS_RANGE = [0.22, 0.8]; // neutral depth plane where parallax displacement is zero
const POINTER_SWAY = 0.14; // subtle pointer parallax layered over the scroll vantage
const OCCLUSION_STEPS = 5; // iterative depth refinement passes for clean silhouettes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const offsetEl = document.querySelector('[data-offset]');
const planeEl = document.querySelector('[data-plane]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const colorTex = loader.load('/assets/depth-color.jpg', (tex) => {
  uniforms.uImageSize.value.set(tex.image.width, tex.image.height);
  renderNow();
});
const depthTex = loader.load('/assets/depth-map.jpg', () => {
  renderNow();
});
[colorTex, depthTex].forEach((tex) => {
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
});

const uniforms = {
  uColor: { value: colorTex },
  uDepth: { value: depthTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uOffset: { value: new THREE.Vector2(-0.85, -0.45) },
  uZoom: { value: ZOOM_RANGE[0] },
  uFocus: { value: FOCUS_RANGE[0] },
  uStrength: { value: DEPTH_STRENGTH },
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

  uniform sampler2D uColor;
  uniform sampler2D uDepth;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform vec2 uOffset;
  uniform float uZoom;
  uniform float uFocus;
  uniform float uStrength;

  varying vec2 vUv;

  vec2 fitCover(vec2 uv, vec2 viewSize, vec2 texSize) {
    float viewAspect = viewSize.x / max(viewSize.y, 1.0);
    float texAspect = texSize.x / max(texSize.y, 1.0);
    vec2 scale = viewAspect > texAspect
      ? vec2(1.0, texAspect / viewAspect)
      : vec2(viewAspect / texAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 baseUv = (fitCover(vUv, uResolution, uImageSize) - 0.5) * uZoom + 0.5;

    // Iterative depth refinement keeps foreground edges from smearing into the distance.
    vec2 sampleUv = baseUv;
    for (int i = 0; i < ${OCCLUSION_STEPS}; i++) {
      float depthSample = texture2D(uDepth, clamp(sampleUv, 0.002, 0.998)).r;
      sampleUv = baseUv + uOffset * (depthSample - uFocus) * uStrength;
    }

    vec2 finalUv = clamp(sampleUv, 0.002, 0.998);
    float depthVal = texture2D(uDepth, finalUv).r;
    vec3 col = texture2D(uColor, finalUv).rgb;

    // Subtle atmospheric contrast and a gentle focal-plane highlight along the active ridge.
    float bandDist = (depthVal - uFocus) / 0.22;
    float focusBand = exp(-(bandDist * bandDist));
    col += vec3(0.05, 0.035, 0.02) * focusBand;
    col = mix(col * vec3(0.92, 0.95, 1.02), col * 1.04, smoothstep(0.15, 0.85, depthVal));

    vec2 centered = vUv - 0.5;
    float vig = 1.0 - dot(centered, centered) * 0.42;
    gl_FragColor = vec4(col * vig, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
);
scene.add(mesh);

// Set initial caption states before building the scrubbed timeline so scroll 0 is visible.
gsap.set(captions[0], { autoAlpha: 1, yPercent: 0 });
gsap.set(captions.slice(1), { autoAlpha: 0, yPercent: 14 });

const move = { progress: 0 };
const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 };

function applyUniforms() {
  const p = move.progress;
  const scrollX = -0.88 + p * 1.78;
  const scrollY = -0.48 + Math.sin(p * Math.PI) * 0.42 + p * 0.86;
  const zoom = ZOOM_RANGE[0] + (ZOOM_RANGE[1] - ZOOM_RANGE[0]) * p;
  const focus = FOCUS_RANGE[0] + (FOCUS_RANGE[1] - FOCUS_RANGE[0]) * p;

  uniforms.uOffset.value.set(scrollX + pointer.x * POINTER_SWAY, scrollY + pointer.y * POINTER_SWAY);
  uniforms.uZoom.value = zoom;
  uniforms.uFocus.value = focus;

  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  offsetEl.textContent = (scrollX >= 0 ? '+' : '') + scrollX.toFixed(2);
  planeEl.textContent = focus.toFixed(2);
  gsap.set(fill, { scaleX: p });
}

function renderNow() {
  applyUniforms();
  renderer.render(scene, camera);
}

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  onUpdate: renderNow,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate: renderNow,
  },
});

timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -10, duration: 0.14, ease: 'power2.in' }, 0.16);
timeline.to(captions[1], { autoAlpha: 1, yPercent: 0, duration: 0.14, ease: 'power2.out' }, 0.36);
timeline.to(captions[1], { autoAlpha: 0, yPercent: -10, duration: 0.14, ease: 'power2.in' }, 0.62);
timeline.to(captions[2], { autoAlpha: 1, yPercent: 0, duration: 0.14, ease: 'power2.out' }, 0.82);

let pointerRaf = 0;
function tickPointer() {
  pointer.x += (pointer.targetX - pointer.x) * 0.12;
  pointer.y += (pointer.targetY - pointer.y) * 0.12;
  renderNow();
  if (Math.abs(pointer.targetX - pointer.x) > 0.001 || Math.abs(pointer.targetY - pointer.y) > 0.001) {
    pointerRaf = requestAnimationFrame(tickPointer);
  } else {
    pointerRaf = 0;
  }
}

window.addEventListener('pointermove', (event) => {
  pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.targetY = -((event.clientY / window.innerHeight) * 2 - 1);
  if (!pointerRaf) pointerRaf = requestAnimationFrame(tickPointer);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  renderNow();
});

renderNow();
