/**
 * Chroma key pass. The scene renders on pure chroma green; a single post pass scores every
 * pixel's greenness (green minus the strongest other channel), eases a mask around a
 * tolerance, suppresses green spill on the subject's antialiased edge and composites a
 * cover-fit backdrop into the keyed area. Scroll scrubs the whole plate-to-composite story.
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
const SCRUB = 1.0; // seconds the key lags behind the scroll
const TOLERANCE = 0.3; // greenness at which a pixel counts as fully keyed
const SPILL = 0.85; // how much green is pulled off partially keyed edges
const BG_ASPECT = 1.6; // aspect of the backdrop plate (1600×1000)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const keyReadout = document.querySelector('[data-key]');
const phaseReadout = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x00ff00);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.2, 6.6);

// The subject: warm metals and cream so nothing on the stage competes with the key colour.
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.05, 0.36, 200, 36),
  new THREE.MeshStandardMaterial({ color: 0xc05a2e, metalness: 0.9, roughness: 0.28, envMapIntensity: 0.5 })
);
knot.position.set(-0.9, -0.05, 0);
knot.rotation.set(0.6, 0.4, 0);
scene.add(knot);

const cream = new THREE.Mesh(
  new THREE.SphereGeometry(0.42, 32, 24),
  new THREE.MeshStandardMaterial({ color: 0xefe7d8, metalness: 0, roughness: 0.5, envMapIntensity: 0.35 })
);
cream.position.set(1.2, 0.45, -0.2);
scene.add(cream);

const bead = new THREE.Mesh(
  new THREE.SphereGeometry(0.26, 24, 18),
  new THREE.MeshStandardMaterial({ color: 0xc05a2e, metalness: 0.9, roughness: 0.3, envMapIntensity: 0.5 })
);
bead.position.set(0.65, -0.95, 0.5);
scene.add(bead);

scene.add(new THREE.DirectionalLight(0xfff4e6, 1.3).translateX(4).translateY(6).translateZ(5));
scene.add(new THREE.AmbientLight(0xe8e0d0, 0.2));

// The pass: greenness score, eased mask, spill suppression, cover-fit backdrop.
const chroma = {
  uniforms: {
    tDiffuse: { value: null },
    tBg: { value: null },
    uMix: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uBgAspect: { value: BG_ASPECT },
    uTolerance: { value: TOLERANCE },
    uSpill: { value: SPILL },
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
    uniform sampler2D tBg;
    uniform float uMix;
    uniform float uAspect;
    uniform float uBgAspect;
    uniform float uTolerance;
    uniform float uSpill;

    void main() {
      vec3 fg = texture2D(tDiffuse, vUv).rgb;
      float greenness = fg.g - max(fg.r, fg.b);
      float mask = smoothstep(uTolerance * 0.4, uTolerance, greenness);
      vec3 despilled = vec3(fg.r, min(fg.g, max(fg.r, fg.b) + (1.0 - uSpill) * 0.35), fg.b);
      despilled = mix(fg, despilled, mask);
      float scale = uAspect / uBgAspect;
      vec2 tuv = vUv;
      if (scale > 1.0) {
        tuv.y = (vUv.y - 0.5) / scale + 0.5;
      } else {
        tuv.x = (vUv.x - 0.5) * scale + 0.5;
      }
      vec3 bg = texture2D(tBg, tuv).rgb;
      gl_FragColor = vec4(mix(despilled, bg, mask * uMix), 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const chromaPass = new ShaderPass(chroma);
composer.addPass(chromaPass);
composer.addPass(new OutputPass());

const loader = new THREE.TextureLoader();
loader.load('/assets/abstract-01.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  chromaPass.uniforms.tBg.value = texture;
});

// Scroll scrubs the mix from raw plate to final composite; the readout narrates the phase.
const key = { mix: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      keyReadout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      phaseReadout.textContent = self.progress < 0.05 ? 'PLATE' : self.progress < 0.92 ? 'KEYING' : 'COMPOSITE';
    },
  },
});
timeline.to(key, { mix: 1, duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  chromaPass.uniforms.uMix.value = key.mix;
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  chromaPass.uniforms.uAspect.value = camera.aspect;
});
