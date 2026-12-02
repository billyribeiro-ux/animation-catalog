/**
 * Pixelation post-processing. The still life renders at full resolution into the composer,
 * then a full-screen pass snaps every sample to the centre of a square cell of a coarser
 * grid, so the whole frame is re-rendered as chunky pixels. Scroll scrubs the cell size
 * along a keyframed curve — crisp at the top, coarse in the middle, settled at the end —
 * and a smoothstep dwell between keys lets each resolution hold long enough to read.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the render lags behind the scroll
const PIXEL_KEYS = [4, 30, 9]; // cell size in px at 0%, 50% and 100% of the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // keep the post chain light for software WebGL
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0a12');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 3.6, 11.5);
camera.lookAt(0, 1.9, 0);

// Still life: a faceted sculpture on a plinth, ringed by a thin emissive halo.
const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(1.7, 2, 0.9, 48),
  new THREE.MeshStandardMaterial({ color: 0x1b1a28, roughness: 0.6, metalness: 0.1 })
);
plinth.position.y = 0.45;
scene.add(plinth);

const hero = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.9, 1),
  new THREE.MeshStandardMaterial({ color: 0xcdd2e2, roughness: 0.3, metalness: 0.35, flatShading: true })
);
hero.position.y = 3.1;
scene.add(hero);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(3.6, 0.05, 12, 96),
  new THREE.MeshStandardMaterial({ color: 0x241f14, emissive: 0xffb454, emissiveIntensity: 1.6, roughness: 0.5 })
);
ring.position.y = 3.1;
ring.rotation.x = Math.PI / 2.4;
scene.add(ring);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(16, 48),
  new THREE.MeshStandardMaterial({ color: 0x14131f, roughness: 0.92 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.AmbientLight(0x33324a, 1.2));
const key = new THREE.DirectionalLight(0xfff1e0, 1.5);
key.position.set(6, 9, 6);
scene.add(key);
const rim = new THREE.PointLight(0x6de0ff, 42, 40, 2);
rim.position.set(-7, 4.5, -5);
scene.add(rim);
const lamp = new THREE.PointLight(0xffb454, 24, 30, 2);
lamp.position.set(4.5, 2.2, 5);
scene.add(lamp);

// The pixelation pass: quantise uv to cell centres before sampling the render.
const PixelateShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uSize: { value: PIXEL_KEYS[0] },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSize;
    varying vec2 vUv;
    void main() {
      vec2 grid = max(uResolution / max(uSize, 1.0), vec2(1.0));
      vec2 cellUv = (floor(vUv * grid) + 0.5) / grid;
      gl_FragColor = vec4(texture2D(tDiffuse, cellUv).rgb, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const pixelPass = new ShaderPass(PixelateShader);
composer.addPass(pixelPass);
composer.addPass(new OutputPass());

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
  pixelPass.uniforms.uResolution.value.copy(renderer.getDrawingBufferSize(new THREE.Vector2()));
}
window.addEventListener('resize', resize);
resize();

// Cell size through the scroll: smoothstep between keys so each stop holds its resolution.
const sizeAt = (progress) => {
  const scaled = progress * (PIXEL_KEYS.length - 1);
  const segment = Math.min(PIXEL_KEYS.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  const smooth = local * local * (3 - 2 * local);
  return PIXEL_KEYS[segment] + (PIXEL_KEYS[segment + 1] - PIXEL_KEYS[segment]) * smooth;
};

// One timeline spans the whole scroll at duration 1, so progress maps exactly onto it.
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(pixelPass.uniforms.uSize.value)).padStart(2, '0')}px cells`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1 }, 0);

gsap.set(captions[1], { autoAlpha: 0, y: 26 });
gsap.set(captions[2], { autoAlpha: 0 });
timeline.to(captions[0], { autoAlpha: 0, y: -18, duration: 0.06 }, 0.26);
timeline.to(captions[1], { autoAlpha: 1, y: 0, duration: 0.06 }, 0.36);
timeline.to(captions[1], { autoAlpha: 0, y: -18, duration: 0.06 }, 0.58);
timeline.to(captions[2], { autoAlpha: 1, duration: 0.06 }, 0.7);

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  pixelPass.uniforms.uSize.value = sizeAt(state.progress);
  hero.rotation.y = t * 0.14;
  hero.rotation.x = Math.sin(t * 0.11) * 0.18;
  ring.rotation.z = t * 0.1;
  composer.render();
});
