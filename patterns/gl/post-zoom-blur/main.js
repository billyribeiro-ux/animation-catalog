/**
 * Zoom blur post pass: each pixel averages samples taken along the line toward the frame
 * centre, so bright points stretch into radial streaks while the centre stays sharp. A
 * starfield streams toward the camera and the scroll spins the warp up — at rest the field
 * is points, at full warp it is lines. Use it for dolly-zoom punch, hyperspace jumps and
 * impact frames.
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
const STREAK = 0.24;     // how far the farthest sample reaches toward the centre, as a share of radius
const SAMPLES = 16;      // taps along the zoom line
const BASE_SPEED = 5;    // world units per second the field drifts at rest
const WARP_SPEED = 34;   // extra world units per second at full warp
const STAR_COUNT = 2300; // ice stars
const EMBER_COUNT = 380; // warm stars
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const notes = [...document.querySelectorAll('[data-note]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060b');
scene.fog = new THREE.FogExp2('#04060b', 0.022);

const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 0, 2);

const SPAN = 92;
const Z_MIN = -88;
const mod = (n, m) => ((n % m) + m) % m;

function makeStars(count, color, size, opacity) {
  const positions = new Float32Array(count * 3);
  const home = new Float32Array(count);
  for (let index = 0; index < count; index++) {
    const radius = 0.8 + Math.pow(Math.random(), 0.65) * 13;
    const angle = Math.random() * Math.PI * 2;
    positions[index * 3] = Math.cos(angle) * radius;
    positions[index * 3 + 1] = Math.sin(angle) * radius;
    home[index] = Z_MIN + Math.random() * SPAN;
    positions[index * 3 + 2] = home[index];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false }));
  scene.add(points);
  return { positions, home, geometry };
}
const ice = makeStars(STAR_COUNT, 0xd7e6fb, 0.075, 0.95);
const ember = makeStars(EMBER_COUNT, 0xffc27a, 0.1, 0.9);

// The core every streak bends around.
const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff3dd }));
core.position.set(0, 0, -7);
scene.add(core);
const halo = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffdfae, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
halo.position.copy(core.position);
scene.add(halo);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

const ZoomBlurShader = {
  name: 'ZoomBlurShader',
  defines: { SAMPLES },
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0 },
    uStreak: { value: STREAK },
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
    uniform float uStrength;
    uniform float uStreak;
    varying vec2 vUv;

    void main() {
      vec2 toCentre = vUv - 0.5;
      vec3 acc = vec3(0.0);
      float total = 0.0;
      for (int i = 0; i < SAMPLES; i++) {
        float t = float(i) / float(SAMPLES - 1);
        float scale = 1.0 - uStrength * uStreak * t;
        float w = 1.0 - t * 0.5;
        acc += texture2D(tDiffuse, clamp(vec2(0.5) + toCentre * scale, vec2(0.0), vec2(1.0))).rgb * w;
        total += w;
      }
      gl_FragColor = vec4(acc / total, 1.0);
    }
  `,
};
const zoomPass = new ShaderPass(ZoomBlurShader);
composer.addPass(zoomPass);
composer.addPass(new OutputPass());

const move = { progress: 0 };
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    move.progress = self.progress;
  },
});

const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const FADE = 0.07;
const WINDOWS = [
  [-1, 0.38],
  [0.42, 0.92],
  [0.93, 3],
];
function applyNotes(progress) {
  notes.forEach((note, index) => {
    const [inn, out] = WINDOWS[index];
    const alpha = Math.min(smooth01((progress - inn) / FADE), 1 - smooth01((progress - out) / FADE));
    note.style.opacity = alpha.toFixed(3);
    note.style.transform = `translateY(${((1 - alpha) * 10).toFixed(2)}px)`;
  });
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

let travel = 0;
let last = 0;
renderer.setAnimationLoop((timeMs) => {
  const dt = Math.min(0.25, (timeMs - last) / 1000);
  last = timeMs;
  const progress = move.progress;
  travel += (BASE_SPEED + progress * WARP_SPEED) * dt;

  zoomPass.uniforms.uStrength.value = progress;
  [ice, ember].forEach(({ positions, home, geometry }) => {
    for (let index = 0; index < home.length; index++) {
      positions[index * 3 + 2] = Z_MIN + mod(home[index] - Z_MIN + travel, SPAN);
    }
    geometry.attributes.position.needsUpdate = true;
  });
  halo.scale.setScalar(1 + Math.sin(last / 240) * 0.06);
  applyNotes(progress);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
