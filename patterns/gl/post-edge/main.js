/**
 * Edge-detection outline post. The pastel still life renders normally; a Sobel pass measures
 * the luminance gradient of the finished frame and mixes ink over pixels where the gradient
 * crosses the threshold, so silhouettes and material boundaries become drawn lines. Hovering
 * the scene eases the ink in over the rendered frame, and a slow camera orbit keeps the
 * linework alive.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const THICKNESS = 1.6; // edge sampling radius, in buffer texels
const THRESHOLD = 0.18; // luminance gradient where ink starts
const INK = '#181410';
const REVEAL_SPEED = 8; // how fast the ink fades in on hover, per second
const ORBIT = 0.11; // radians per second the camera drifts
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2ede3');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);

// Pastel still life: an arch, a sphere, a cylinder, a cone and one ink-dark accent.
const paper = new THREE.MeshStandardMaterial({ color: 0xe7e0d1, roughness: 0.95 });
const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 48), paper);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
const arch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.7), matte(0xd97f5e));
arch.position.set(-2.4, 1.6, -1.2);
scene.add(arch);
const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.3, 48, 32), matte(0x9db08a));
sphere.position.set(1.9, 1.3, 0.5);
scene.add(sphere);
const column = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.6, 48), matte(0x7f9bb8));
column.position.set(0.3, 1.3, -2.6);
scene.add(column);
const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.9, 40), matte(0xe0b84c));
cone.position.set(3.6, 0.95, -1.8);
scene.add(cone);
const pebble = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 24), matte(0x181410));
pebble.position.set(-0.7, 0.45, 1.3);
scene.add(pebble);

scene.add(new THREE.HemisphereLight(0xfffaf0, 0xcabb9f, 1.15));
const key = new THREE.DirectionalLight(0xfff4e4, 1.35);
key.position.set(4, 8, 5);
scene.add(key);

// Sobel edge pass on the luminance of the rendered frame.
const EdgeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTexel: { value: new THREE.Vector2(1, 1) },
    uThickness: { value: THICKNESS },
    uThreshold: { value: THRESHOLD },
    uReveal: { value: 0 },
    uInk: { value: new THREE.Color(INK) },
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
    uniform vec2 uTexel;
    uniform float uThickness;
    uniform float uThreshold;
    uniform float uReveal;
    uniform vec3 uInk;
    varying vec2 vUv;
    float lum(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }
    void main() {
      vec2 px = uTexel * uThickness;
      float tl = lum(texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb);
      float tc = lum(texture2D(tDiffuse, vUv + vec2(0.0, -px.y)).rgb);
      float tr = lum(texture2D(tDiffuse, vUv + vec2(px.x, -px.y)).rgb);
      float ml = lum(texture2D(tDiffuse, vUv + vec2(-px.x, 0.0)).rgb);
      float mr = lum(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb);
      float bl = lum(texture2D(tDiffuse, vUv + vec2(-px.x, px.y)).rgb);
      float bc = lum(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb);
      float br = lum(texture2D(tDiffuse, vUv + vec2(px.x, px.y)).rgb);
      float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
      float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
      float gradient = length(vec2(gx, gy));
      float edge = smoothstep(uThreshold, uThreshold * 2.4, gradient) * uReveal;
      vec3 base = texture2D(tDiffuse, vUv).rgb;
      gl_FragColor = vec4(mix(base, uInk, edge), 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const edgePass = new ShaderPass(EdgeShader);
composer.addPass(edgePass);
composer.addPass(new OutputPass());

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
  edgePass.uniforms.uTexel.value.copy(
    new THREE.Vector2(1 / renderer.domElement.width, 1 / renderer.domElement.height)
  );
}
window.addEventListener('resize', resize);
resize();

// The pointer fades the ink in and back out. The gate parks the pointer over the stage
// centre, so the reveal eases on once the move starts and stays while it hovers.
let hovering = false;
let reveal = 0;
window.addEventListener('pointermove', () => {
  hovering = true;
});
document.documentElement.addEventListener('pointerleave', () => {
  hovering = false;
});

const target = new THREE.Vector3(0, 1.2, 0);
let last = null;

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const dt = last === null ? 0.016 : Math.min(0.05, t - last);
  last = t;

  reveal += ((hovering ? 1 : 0) - reveal) * (1 - Math.exp(-dt * REVEAL_SPEED));
  edgePass.uniforms.uReveal.value = reveal;

  const angle = 0.45 + t * ORBIT;
  camera.position.set(Math.sin(angle) * 9.5, 3.6, Math.cos(angle) * 9.5);
  camera.lookAt(target);

  sphere.rotation.y = t * 0.12;
  composer.render();
});
