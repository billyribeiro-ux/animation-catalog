/**
 * Pixelation dissolve. A post pass snaps the whole frame to a grid of square cells whose size
 * is animated on a triangle wave: full resolution, coarser and coarser to a chunky mosaic,
 * then back. The scene keeps rotating underneath, so the dissolve reads as a transition
 * device rather than a static filter. One ShaderPass, no extra render targets.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 5.6; // seconds for the full fine -> blocky -> fine cycle
const CELL_MAX = 40; // largest cell, in device pixels
const SPIN = 0.3; // radians per second the shapes turn
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const cellEl = document.querySelector('[data-cell]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1633c9');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);

// Poster shapes: acid icosahedron, ivory torus, coral sphere, a dark orbit ring.
const ico = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.9, 0),
  new THREE.MeshStandardMaterial({ color: 0xe8ff52, roughness: 0.4, flatShading: true })
);
ico.position.set(-2.7, 1.5, 0);
scene.add(ico);

const torus = new THREE.Mesh(
  new THREE.TorusGeometry(1.5, 0.55, 24, 64),
  new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35 })
);
torus.position.set(2.8, -0.5, -0.6);
torus.rotation.x = 0.7;
scene.add(torus);

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(1.15, 48, 32),
  new THREE.MeshStandardMaterial({ color: 0xff6b4a, roughness: 0.3 })
);
ball.position.set(0.3, -1.8, 1.4);
scene.add(ball);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(3.6, 0.07, 8, 100),
  new THREE.MeshBasicMaterial({ color: 0x0d1440 })
);
ring.rotation.x = 1.2;
scene.add(ring);

scene.add(new THREE.AmbientLight(0xb8c4ff, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(5, 8, 6);
scene.add(sun);

// The pixelation pass.
const PixelShader = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1280, 720) },
    uCell: { value: 1 },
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
    uniform vec2 uRes;
    uniform float uCell;
    varying vec2 vUv;
    void main() {
      vec2 grid = max(vec2(1.0), floor(uRes / max(uCell, 1.0)));
      vec2 uvq = (floor(vUv * grid) + 0.5) / grid;
      gl_FragColor = vec4(texture2D(tDiffuse, uvq).rgb, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
const pixelPass = new ShaderPass(PixelShader);
composer.addPass(pixelPass);

const bufferSize = new THREE.Vector2();
const syncSizes = () => {
  renderer.getDrawingBufferSize(bufferSize);
  pixelPass.uniforms.uRes.value.copy(bufferSize);
};
syncSizes();

function renderFrame(ms) {
  const t = ms / 1000;
  ico.rotation.y = t * SPIN;
  ico.rotation.x = Math.sin(t * 0.4) * 0.3;
  torus.rotation.z = t * SPIN * 0.6;
  ball.position.y = -1.8 + Math.sin(t * 0.9) * 0.35;
  ring.rotation.z = t * 0.15;
  camera.position.set(Math.sin(t * 0.09) * 0.4, Math.sin(t * 0.07) * 0.3, 9.2);
  camera.lookAt(0, 0, 0);

  // Triangle wave 0 -> 1 -> 0, smoothed, drives the cell size.
  const phase = (t % PERIOD) / PERIOD;
  const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
  const s = tri * tri * (3 - 2 * tri);
  const cell = 1 + (CELL_MAX - 1) * s;
  pixelPass.uniforms.uCell.value = cell;
  cellEl.textContent = String(Math.max(1, Math.round(cell / renderer.getPixelRatio())));

  composer.render();
}

renderer.setAnimationLoop(renderFrame);
renderFrame(0); // one synchronous frame so the first capture never meets a blank canvas

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  syncSizes();
});
