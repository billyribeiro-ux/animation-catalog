/**
 * Ordered dithering pass. A soft-lit still life renders normally; a single post pass then
 * quantises the frame to a scroll-driven number of levels, offset by a Bayer 8×8 threshold
 * tile evaluated on device pixels. Scroll mixes the dither in, walks the level count down
 * and finally tints the quantised result toward ink on paper.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the quantisation lags behind the scroll
const LEVELS_START = 24; // colour steps per channel at the top of the sheet
const LEVELS_MID = 8; // colour steps per channel at the middle of the sheet
const LEVELS_END = 3; // colour steps per channel at the bottom
const MONO_MAX = 0.9; // how far the final frame tints toward warm monochrome
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const levelsReadout = document.querySelector('[data-levels]');
const mixReadout = document.querySelector('[data-mix]');
const monoReadout = document.querySelector('[data-mono]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe9dd');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.2, 6.4);

// A barely-there gradient backdrop gives the dither something to bite on.
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(42, 24),
  new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color('#f3ede2') },
      uBottom: { value: new THREE.Color('#cfc7b6') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uTop;
      uniform vec3 uBottom;
      void main() {
        vec3 col = mix(uBottom, uTop, smoothstep(0.12, 0.92, vUv.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
backdrop.position.z = -9;
scene.add(backdrop);

// The still life: smooth copper spirals and a matte sphere, arranged once and left still so
// the scroll alone decides what the pass does to the frame.
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.15, 0.36, 200, 36),
  new THREE.MeshStandardMaterial({ color: 0xc05a2e, metalness: 0.9, roughness: 0.2, envMapIntensity: 0.7 })
);
knot.position.set(2.45, 1.05, -0.2);
knot.scale.setScalar(0.65);
knot.rotation.set(0.7, 0.5, 0);
scene.add(knot);

const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.95, 48, 32),
  new THREE.MeshStandardMaterial({ color: 0x262019, metalness: 0.1, roughness: 0.3, envMapIntensity: 0.4 })
);
sphere.position.set(-2.5, -1.5, 0.4);
scene.add(sphere);

const pearl = new THREE.Mesh(
  new THREE.SphereGeometry(0.4, 32, 24),
  new THREE.MeshStandardMaterial({ color: 0xefe7d8, metalness: 0, roughness: 0.5, envMapIntensity: 0.35 })
);
pearl.position.set(0.25, 1.75, -1.2);
pearl.scale.setScalar(0.8);
scene.add(pearl);

scene.add(new THREE.DirectionalLight(0xfff2e2, 1.6).translateX(4).translateY(6).translateZ(5));
scene.add(new THREE.AmbientLight(0xe8e0d0, 0.3));

// The pass: Bayer 8×8 thresholds on device pixels, levels and tint driven by scroll.
const dither = {
  uniforms: {
    tDiffuse: { value: null },
    uLevels: { value: LEVELS_START },
    uMix: { value: 0 },
    uMono: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uLevels;
    uniform float uMix;
    uniform float uMono;

    float bayer2(vec2 a) {
      a = floor(a);
      return fract(a.x / 2.0 + a.y * a.y * 0.75);
    }
    float bayer4(vec2 a) {
      return bayer2(0.5 * a) * 0.25 + bayer2(a);
    }
    float bayer8(vec2 a) {
      return bayer4(0.5 * a) * 0.25 + bayer2(a);
    }

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float b = bayer8(gl_FragCoord.xy);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 toned = mix(col, vec3(luma) * vec3(1.03, 0.985, 0.9), uMono);
      vec3 q = floor(toned * uLevels + b) / uLevels;
      gl_FragColor = vec4(mix(col, q, uMix), 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const ditherPass = new ShaderPass(dither);
composer.addPass(ditherPass);
composer.addPass(new OutputPass());

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value; the
// timeline spans 0–1 so scroll progress maps onto the whole story.
const key = { levels: LEVELS_START, mix: 0, mono: 0 };
const pct = (v) => String(Math.round(v * 100)).padStart(3, '0');
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      levelsReadout.textContent = String(Math.round(key.levels));
      mixReadout.textContent = pct(key.mix);
      monoReadout.textContent = pct(key.mono);
    },
  },
});
timeline.to(key, { mix: 1, duration: 0.5 }, 0);
timeline.to(key, { levels: LEVELS_MID, duration: 0.5 }, 0);
timeline.to(key, { levels: LEVELS_END, duration: 0.5 }, 0.5);
timeline.to(key, { mono: MONO_MAX, duration: 0.55 }, 0.45);

renderer.setAnimationLoop(() => {
  ditherPass.uniforms.uLevels.value = key.levels;
  ditherPass.uniforms.uMix.value = key.mix;
  ditherPass.uniforms.uMono.value = key.mono;
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
