/**
 * CRT barrel post pass. The scene renders into the composer, then one ShaderPass maps the
 * frame onto a curved tube face: coordinates bow outward with the squared radius, scanlines
 * ride the bent coordinate, the screen face falls off toward the rim, a rounded-rect mask
 * cuts the corners, and everything outside becomes bezel. Phosphor-green wireframes rotate
 * behind the glass so the curvature has geometry to bend.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const CURVATURE = 0.085; // how hard the tube face bows, per squared radius
const CORNER = 0.16; // corner rounding of the screen face, in screen units
const SCREEN = [0.8, 0.72]; // screen face size as a fraction of the frame
const SCAN = 380.0; // scanline frequency across the bent coordinate
const SPIN = 0.3; // radians per second the knot turns
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#020403');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);

// Phosphor wireframes: a knot, a small icosahedron, and a test-card grid floor.
const knot = new THREE.LineSegments(
  new THREE.WireframeGeometry(new THREE.TorusKnotGeometry(1.7, 0.55, 100, 14)),
  new THREE.LineBasicMaterial({ color: 0x58ff9d, transparent: true, opacity: 0.72, toneMapped: false })
);
scene.add(knot);

const ico = new THREE.LineSegments(
  new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.1, 0)),
  new THREE.LineBasicMaterial({ color: 0x2f9f66, transparent: true, opacity: 0.55, toneMapped: false })
);
ico.position.set(-3.4, 1.6, -1.5);
scene.add(ico);

const grid = new THREE.GridHelper(30, 30, 0x2f6b45, 0x173321);
grid.position.y = -2.4;
grid.material.toneMapped = false;
scene.add(grid);

// The CRT pass.
const CrtShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uCurve: { value: CURVATURE },
    uCorner: { value: CORNER },
    uScan: { value: SCAN },
    uScreen: { value: new THREE.Vector2(SCREEN[0], SCREEN[1]) },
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
    uniform float uCurve;
    uniform float uCorner;
    uniform float uScan;
    uniform vec2 uScreen;
    varying vec2 vUv;
    float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    void main() {
      vec2 c = (vUv - 0.5) / (uScreen * 0.5);
      float r2 = dot(c, c);
      vec2 cb = c * (1.0 - uCurve * r2);
      float band = step(0.995, hash21(vec2(floor((cb.y + uTime * 0.6) * 60.0), floor(uTime * 5.0)))) * 0.006;
      cb.x += band;
      vec2 suv = 0.5 + cb * (uScreen * 0.5);
      vec3 col = texture2D(tDiffuse, suv).rgb;
      col *= 0.88 + 0.12 * sin(cb.y * uScan);
      col *= 1.0 - 0.45 * smoothstep(0.35, 1.5, r2);
      vec2 q = abs(c) - (vec2(1.0) - uCorner);
      float corner = length(max(q, vec2(0.0))) - uCorner;
      float inside = 1.0 - step(0.0, corner);
      col *= 0.4 + 0.6 * smoothstep(0.0, 0.28, -corner);
      col *= 1.0 + 0.025 * sin(uTime * 71.0 + cb.y * 12.0);
      vec3 bezel = vec3(0.035, 0.045, 0.038);
      col = mix(bezel, col, inside);
      col += vec3(0.05, 0.07, 0.055) * inside * (1.0 - smoothstep(0.0, 0.02, abs(corner)));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
const crtPass = new ShaderPass(CrtShader);
composer.addPass(crtPass);
composer.addPass(new FXAAPass());

const pad = (n) => String(n).padStart(2, '0');

function renderFrame(ms) {
  const t = ms / 1000;
  knot.rotation.y = t * SPIN;
  knot.rotation.x = Math.sin(t * 0.17) * 0.35;
  ico.rotation.y = -t * 0.45;
  ico.rotation.z = t * 0.2;
  camera.position.set(Math.sin(t * 0.06) * 0.5, 2.6, 8.8);
  camera.lookAt(0, 0.4, 0);

  crtPass.uniforms.uTime.value = t;
  clockEl.textContent = `${pad(Math.floor(t / 60))}:${pad(Math.floor(t % 60))}`;

  composer.render();
}

renderer.setAnimationLoop(renderFrame);
renderFrame(0); // one synchronous frame so the first capture never meets a blank canvas

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
