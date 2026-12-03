/**
 * Luma radial burn swap.
 * A WebGL shader drives an expanding circular luma-matte ring modulated by procedural noise
 * and an incandescent amber-white rim to transition cleanly between two editorial plates.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the burn radius lags behind scroll
const RING_WIDTH = 0.068; // thickness of the incandescent burn rim
const EDGE_FEATHER = 0.036; // softness of the luma-matte crossover edge
const NOISE_AMP = 0.095; // organic noise displacement along the expanding ring
const NOISE_SCALE = 2.6; // tiling frequency of the luma grain map
const BURN_INTENSITY = 2.0; // brightness multiplier for the glowing edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const copyA = document.querySelector('[data-copy-a]');
const copyB = document.querySelector('[data-copy-b]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const uniforms = {
  uTexA: { value: null },
  uTexB: { value: null },
  uNoise: { value: null },
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgSizeA: { value: new THREE.Vector2(1600, 1000) },
  uImgSizeB: { value: new THREE.Vector2(1600, 1000) },
  uRingWidth: { value: RING_WIDTH },
  uFeather: { value: EDGE_FEATHER },
  uNoiseAmp: { value: NOISE_AMP },
  uNoiseScale: { value: NOISE_SCALE },
  uBurnIntensity: { value: BURN_INTENSITY },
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
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTexA;
    uniform sampler2D uTexB;
    uniform sampler2D uNoise;
    uniform float uProgress;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec2 uImgSizeA;
    uniform vec2 uImgSizeB;
    uniform float uRingWidth;
    uniform float uFeather;
    uniform float uNoiseAmp;
    uniform float uNoiseScale;
    uniform float uBurnIntensity;

    vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
      float sAspect = res.x / max(res.y, 1.0);
      float iAspect = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = sAspect > iAspect
        ? vec2(1.0, iAspect / sAspect)
        : vec2(sAspect / iAspect, 1.0);
      return (uv - 0.5) * scale + 0.5;
    }

    void main() {
      vec2 uvA = coverUv(vUv, uResolution, uImgSizeA);
      vec2 uvB = coverUv(vUv, uResolution, uImgSizeB);

      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 centered = (vUv - 0.5) * vec2(aspect, 1.0);
      float dist = length(centered);
      float maxR = length(vec2(aspect * 0.5, 0.5)) + uNoiseAmp + uRingWidth;

      float n1 = texture2D(uNoise, vUv * uNoiseScale + vec2(uTime * 0.02, -uTime * 0.015)).r;
      float n2 = texture2D(uNoise, vUv * (uNoiseScale * 2.1) - vec2(uTime * 0.03, uTime * 0.02)).r;
      float grain = n1 * 0.65 + n2 * 0.35;

      vec3 colA = texture2D(uTexA, uvA).rgb;
      vec3 colB = texture2D(uTexB, uvB).rgb;
      float lumaA = dot(colA, vec3(0.299, 0.587, 0.114));

      float radius = uProgress * maxR;
      float warpedDist = dist + (grain - 0.5) * uNoiseAmp + (lumaA - 0.5) * 0.05;
      float edge = radius - warpedDist;

      float mask = smoothstep(-uFeather, uFeather, edge);

      float activeGlow = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
      float ringBand = exp(-((edge / max(uRingWidth, 0.001)) * (edge / max(uRingWidth, 0.001))) * 3.6);
      float hotCore = exp(-((edge / max(uRingWidth * 0.34, 0.001)) * (edge / max(uRingWidth * 0.34, 0.001))) * 5.0);

      vec2 radialDir = dist > 0.0001 ? centered / dist : vec2(0.0);
      vec2 refractedA = uvA + radialDir * ringBand * activeGlow * 0.016;
      vec2 refractedB = uvB - radialDir * ringBand * activeGlow * 0.012;
      colA = texture2D(uTexA, refractedA).rgb;
      colB = texture2D(uTexB, refractedB).rgb;

      vec3 baseCol = mix(colA, colB, mask);

      vec3 outerFire = vec3(1.0, 0.44, 0.12);
      vec3 innerCore = vec3(1.0, 0.94, 0.78);
      vec3 glow = (outerFire * ringBand + innerCore * hotCore * 1.05) * uBurnIntensity * activeGlow;

      gl_FragColor = vec4(baseCol + glow, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function setupTexture(tex, isNoise = false) {
  tex.wrapS = isNoise ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = isNoise ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

uniforms.uTexA.value = setupTexture(
  loader.load('/assets/abstract-05.jpg', (tex) => {
    uniforms.uImgSizeA.value.set(tex.image.width, tex.image.height);
    renderer.render(scene, camera);
  })
);
uniforms.uTexB.value = setupTexture(
  loader.load('/assets/abstract-01.jpg', (tex) => {
    uniforms.uImgSizeB.value.set(tex.image.width, tex.image.height);
    renderer.render(scene, camera);
  })
);
uniforms.uNoise.value = setupTexture(
  loader.load('/assets/noise.png', () => {
    renderer.render(scene, camera);
  }),
  true
);

gsap.set(copyA, { autoAlpha: 1, y: 0 });
gsap.set(copyB, { autoAlpha: 0, y: 18 });

const state = { progress: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: p });
    },
  },
});

tl.to(state, { progress: 1, duration: 1, ease: 'none' }, 0);
tl.to(copyA, { autoAlpha: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 0.25);
tl.to(copyB, { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power2.out' }, 0.52);

renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms / 1000;
  uniforms.uProgress.value = state.progress;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});
