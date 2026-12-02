/**
 * Radial blur post pass: an isotropic blur whose radius grows with distance from a sharp
 * centre. A tunnel of glowing rings streams past the camera; the scroll drives the blur from
 * none to full, so the vanishing point stays crisp while the edges of the frame dissolve into
 * the rush. Sampling is a spiral-disc — taps wind outward from the pixel, which reads as a
 * smooth defocus rather than a directional smear.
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
const BLUR_MAX = 26;      // blur radius in pixels at the corners, at full strength
const SAMPLES = 12;       // spiral taps per pixel
const SPIRAL_TURNS = 2.4; // turns the sampling spiral makes
const RING_COUNT = 16;    // rings in the tunnel
const RING_SPACING = 3;   // world units between rings
const RING_SPEED = 3.4;   // world units per second the tunnel streams past
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const notes = [...document.querySelectorAll('[data-note]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070c');
scene.fog = new THREE.FogExp2('#05070c', 0.07);

// The camera rides the tunnel axis; the rings wrap around it forever.
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 0, 5);

const SPAN = RING_COUNT * RING_SPACING;
const Z_MIN = -46;
const mod = (n, m) => ((n % m) + m) % m;

const ringGeometry = new THREE.TorusGeometry(3.3, 0.06, 8, 80);
const palette = ['#3fd0c5', '#ff9d4d', '#8f7bff'];
const rings = [];
for (let index = 0; index < RING_COUNT; index++) {
  const ring = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({ color: palette[index % palette.length] }));
  ring.userData.baseZ = Z_MIN + index * RING_SPACING;
  ring.userData.wobbleX = Math.sin(index * 0.9) * 0.5;
  ring.userData.wobbleY = Math.cos(index * 0.7) * 0.5;
  ring.rotation.x = Math.sin(index * 0.5) * 0.15;
  rings.push(ring);
  scene.add(ring);
}

const driftCount = 700;
const driftPositions = new Float32Array(driftCount * 3);
const driftHome = new Float32Array(driftCount);
for (let index = 0; index < driftCount; index++) {
  const radius = 0.5 + Math.pow(Math.random(), 0.6) * 2.6;
  const angle = Math.random() * Math.PI * 2;
  driftPositions[index * 3] = Math.cos(angle) * radius;
  driftPositions[index * 3 + 1] = Math.sin(angle) * radius;
  driftHome[index] = Z_MIN + Math.random() * SPAN;
  driftPositions[index * 3 + 2] = driftHome[index];
}
const driftGeometry = new THREE.BufferGeometry();
driftGeometry.setAttribute('position', new THREE.BufferAttribute(driftPositions, 3));
const drift = new THREE.Points(driftGeometry, new THREE.PointsMaterial({ color: 0x9fb4c8, size: 0.05, transparent: true, opacity: 0.75, depthWrite: false }));
scene.add(drift);

const anchor = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xeaf4ff }));
anchor.position.set(0, 0, -4);
scene.add(anchor);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

const RadialBlurShader = {
  name: 'RadialBlurShader',
  defines: { SAMPLES },
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0 },
    uBlurMax: { value: BLUR_MAX },
    uTurns: { value: SPIRAL_TURNS },
    uResolution: { value: new THREE.Vector2(1, 1) },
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
    uniform float uBlurMax;
    uniform float uTurns;
    uniform vec2 uResolution;
    varying vec2 vUv;

    void main() {
      vec2 d = vUv - 0.5;
      float dist = length(d);
      // The circle of confusion grows with distance from the focus at the centre.
      float blurPx = uStrength * uBlurMax * smoothstep(0.08, 0.62, dist);
      vec2 texel = 1.0 / uResolution;
      vec3 acc = texture2D(tDiffuse, vUv).rgb;
      float total = 1.0;
      for (int i = 1; i <= SAMPLES; i++) {
        float t = float(i) / float(SAMPLES);
        float ang = t * uTurns * 6.2831853 + 2.39996323;
        float rad = sqrt(t) * blurPx;
        acc += texture2D(tDiffuse, vUv + vec2(cos(ang), sin(ang)) * rad * texel).rgb;
        total += 1.0;
      }
      gl_FragColor = vec4(acc / total, 1.0);
    }
  `,
};
const blurPass = new ShaderPass(RadialBlurShader);
composer.addPass(blurPass);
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

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
  blurPass.uniforms.uResolution.value.set(width, height).multiplyScalar(Math.min(window.devicePixelRatio, 1.5));
}
window.addEventListener('resize', resize);
resize();

let travel = 0;
let last = 0;
renderer.setAnimationLoop((timeMs) => {
  const dt = Math.min(0.25, (timeMs - last) / 1000);
  last = timeMs;
  const t = timeMs / 1000;
  const progress = move.progress;
  travel += RING_SPEED * dt;

  blurPass.uniforms.uStrength.value = progress;
  rings.forEach((ring) => {
    ring.position.z = Z_MIN + mod(ring.userData.baseZ - Z_MIN + travel, SPAN);
    ring.position.x = ring.userData.wobbleX;
    ring.position.y = ring.userData.wobbleY;
    ring.rotation.z = ring.userData.baseZ * 0.35 + t * 0.06;
  });
  for (let index = 0; index < driftCount; index++) {
    driftPositions[index * 3 + 2] = Z_MIN + mod(driftHome[index] - Z_MIN + travel * 1.15, SPAN);
  }
  driftGeometry.attributes.position.needsUpdate = true;
  camera.position.x = Math.sin(t * 0.3) * 0.12;
  camera.position.y = Math.cos(t * 0.23) * 0.1;
  applyNotes(progress);
  composer.render();
});
