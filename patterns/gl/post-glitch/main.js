/**
 * Glitch post-processing pass. The scene renders to a buffer, then a single fullscreen pass
 * tears horizontal slices, separates RGB, corrupts blocks, lays scanlines and rolls a bright
 * sweep up the frame. The burst envelope spikes hard and decays within each period, so the
 * picture reads as a breaking broadcast: violent for a beat, calm between bursts. Rendered
 * through EffectComposer with OutputPass handling tone mapping and colour space at the end.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const BURST_PERIOD = 1.6; // seconds between glitch bursts
const BASE_AMOUNT = 0.05; // idle corruption floor between bursts
const SLICES = 22.0; // horizontal bands that can tear
const RGB_SPLIT = 1.0; // multiplier on the RGB separation
const SWEEP_SPEED = 0.13; // revolutions per second of the bright sweep
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const signalEl = document.querySelector('[data-signal]');
const dropEl = document.querySelector('[data-drop]');
const sinEl = document.querySelector('[data-sin]');
const tsEl = document.querySelector('[data-ts]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050507');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.1, 7.6);

// The broadcast: an artwork feed in a dark bezel over a wireframe control grid.
const screenGroup = new THREE.Group();
const bezel = new THREE.Mesh(new THREE.BoxGeometry(4.9, 3.14, 0.16), new THREE.MeshBasicMaterial({ color: '#14161c' }));
screenGroup.add(bezel);
const feedTexture = new THREE.TextureLoader().load('/assets/depth-color.jpg');
feedTexture.colorSpace = THREE.SRGBColorSpace;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.75), new THREE.MeshBasicMaterial({ map: feedTexture }));
screen.position.z = 0.085;
screenGroup.add(screen);
screenGroup.position.y = 0.85;
screenGroup.scale.setScalar(0.94);
scene.add(screenGroup);

const grid = new THREE.GridHelper(60, 44, 0x1d4a3e, 0x123029);
grid.position.y = -1.55;
grid.material.transparent = true;
grid.material.opacity = 0.7;
scene.add(grid);

const towerMatA = new THREE.MeshBasicMaterial({ color: '#2ce8c0' });
const towerMatB = new THREE.MeshBasicMaterial({ color: '#2ce8c0' });
const towerA = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.3, 0.09), towerMatA);
towerA.position.set(-3.4, -1.55 + 1.15, -2.5);
scene.add(towerA);
const towerB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.0, 0.09), towerMatB);
towerB.position.set(3.4, -1.55 + 1.0, -3.5);
scene.add(towerB);

const STARS = 500;
const starPositions = new Float32Array(STARS * 3);
for (let i = 0; i < STARS; i++) {
  starPositions[i * 3] = (Math.random() - 0.5) * 40;
  starPositions[i * 3 + 1] = Math.random() * 12 - 1;
  starPositions[i * 3 + 2] = -4 - Math.random() * 24;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({
  color: '#2a2f3a',
  size: 0.02,
  transparent: true,
  opacity: 0.7,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
})));

// The pass: everything above is colour, everything below is damage.
const GLITCH_SHADER = {
  name: 'BroadcastGlitchShader',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAmount: { value: 0 },
    uSlices: { value: SLICES },
    uRgbSplit: { value: RGB_SPLIT },
    uSweepSpeed: { value: SWEEP_SPEED },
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
    uniform float uTime;
    uniform float uAmount;
    uniform float uSlices;
    uniform float uRgbSplit;
    uniform float uSweepSpeed;
    varying vec2 vUv;
    float hash(float n) { return fract(sin(n) * 43758.5453123); }
    float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    void main() {
      vec2 uv = vUv;
      float t = uTime;
      float g = uAmount;

      // Torn horizontal slices: a random subset of bands shifts sideways each frame.
      float band = floor(uv.y * uSlices);
      float gate = step(1.0 - 0.55 * g, hash(band * 7.31 + floor(t * 14.0) * 0.37));
      float off = (hash(band * 3.77 + floor(t * 20.0) * 1.91) - 0.5) * 0.1 * g * gate;
      uv.x += off;

      // Occasional vertical roll.
      float roll = step(0.96, hash(floor(t * 2.0) + 91.7)) * g;
      uv.y = fract(uv.y + roll * 0.08 * hash(floor(t * 2.0) + 4.2));

      // RGB separation.
      float shift = (0.0018 + 0.016 * g) * (0.6 + 0.4 * hash(floor(t * 24.0))) * uRgbSplit;
      float r = texture2D(tDiffuse, uv + vec2(shift, 0.0)).r;
      float gr = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - vec2(shift, 0.0)).b;
      vec3 col = vec3(r, gr, b);

      // Corrupt blocks.
      vec2 block = floor(uv * vec2(16.0, 9.0));
      float bgate = step(1.0 - 0.3 * g, hash2(block + floor(t * 9.0) * 0.11));
      vec3 blockCol = vec3(hash2(block + 1.3), hash2(block + 2.7), hash2(block + 5.1));
      col = mix(col, blockCol, bgate * 0.75 * g);

      // Scanlines and a bright sweep rolling up the frame.
      col *= 0.92 + 0.08 * sin(vUv.y * 750.0 + t * 9.0);
      float sd = (vUv.y - fract(t * uSweepSpeed)) * 60.0;
      col += exp(-sd * sd) * 0.05;

      // Vignette.
      float vig = smoothstep(1.25, 0.35, length(vUv - 0.5));
      col *= mix(0.75, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.setPixelRatio(renderer.getPixelRatio());
composer.addPass(new RenderPass(scene, camera));
const glitchPass = new ShaderPass(GLITCH_SHADER);
composer.addPass(glitchPass);
composer.addPass(new OutputPass());

const fract = (x) => x - Math.floor(x);
const pad = (n) => String(n).padStart(2, '0');

setInterval(() => {
  const now = performance.now() / 1000;
  const bursting = (now % BURST_PERIOD) / BURST_PERIOD < 0.25;
  const quality = bursting ? 52 + Math.random() * 26 : 88 + Math.random() * 9;
  const cells = Math.max(1, Math.min(5, Math.round(quality / 20)));
  signalEl.textContent = `SIGNAL ${'▮'.repeat(cells)}${'▯'.repeat(5 - cells)} ${quality.toFixed(1)}%`;
  dropEl.textContent = `DROP ${(bursting ? 6 + Math.random() * 8 : 0.4 + Math.random() * 1.6).toFixed(1)}%`;
  sinEl.textContent = `SIN −${(28 + quality * 0.12 + Math.random() * 2).toFixed(0)}dB`;
  tsEl.textContent = `TS ${pad(Math.floor(now / 3600))}:${pad(Math.floor(now / 60) % 60)}:${pad(Math.floor(now) % 60)}`;
}, 240);

renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  screenGroup.position.y = 0.85 + Math.sin(t * 0.7) * 0.05;
  screenGroup.rotation.y = Math.sin(t * 0.21) * 0.1;
  screenGroup.rotation.z = Math.sin(t * 0.47) * 0.012;
  camera.position.x = Math.sin(t * 0.16) * 0.55;
  camera.position.y = 1.1 + Math.sin(t * 0.11) * 0.1;
  camera.lookAt(0, 0.75, 0);

  towerMatA.color.setHex(0x2ce8c0).multiplyScalar(0.4 + 0.6 * Math.max(0, Math.sin(t * 5.2)));
  towerMatB.color.setHex(0x2ce8c0).multiplyScalar(0.4 + 0.6 * Math.max(0, Math.sin(t * 5.2 + Math.PI)));

  const index = Math.floor(t / BURST_PERIOD);
  const phase = (t % BURST_PERIOD) / BURST_PERIOD;
  const seed = fract(Math.sin(index * 127.1 + 3.7) * 43758.5453);
  const strength = seed > 0.3 ? 1 : 0.32;
  glitchPass.uniforms.uTime.value = t;
  glitchPass.uniforms.uAmount.value =
    BASE_AMOUNT + Math.exp(-phase * 6.5) * strength * (0.55 + 0.45 * Math.abs(Math.sin(t * 23.0)));

  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
