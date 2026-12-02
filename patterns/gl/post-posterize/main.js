/**
 * Posterize pass. A copper torus knot turns slowly through studio light; a single post pass
 * quantises every channel to five values, so the smooth shading of the metal becomes hard
 * plates of colour that travel across the form as it rotates. The satellites and the camera
 * drift a little so the composition never sits still.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const LEVELS = 5; // quantisation steps per channel
const SPIN = 0.42; // radians per second of the knot's yaw
const DRIFT = 0.35; // how far the camera sways sideways
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17110d');
scene.fog = new THREE.FogExp2('#17110d', 0.052);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.4, 7);

const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.5, 0.5, 240, 40),
  new THREE.MeshStandardMaterial({ color: 0xe08a4e, metalness: 1, roughness: 0.18, envMapIntensity: 1.1 })
);
knot.position.y = -0.35;
knot.scale.setScalar(0.78);
scene.add(knot);

const satellites = [];
[
  { radius: 3.4, baseY: 1.1, size: 0.32, speed: 0.22, phase: 0 },
  { radius: 4.2, baseY: -0.7, size: 0.42, speed: 0.16, phase: 2.1 },
  { radius: 3.8, baseY: 0.2, size: 0.26, speed: 0.27, phase: 4.2 },
].forEach((spec) => {
  const sat = new THREE.Mesh(
    new THREE.SphereGeometry(spec.size, 32, 24),
    new THREE.MeshStandardMaterial({ color: 0x4a3526, metalness: 0.1, roughness: 0.55, envMapIntensity: 0.5 })
  );
  sat.userData = spec;
  scene.add(sat);
  satellites.push(sat);
});

scene.add(new THREE.DirectionalLight(0xffe3c4, 1.5).translateX(5).translateY(7).translateZ(6));
const rim = new THREE.PointLight(0xff5a1f, 60, 40, 2);
rim.position.set(-6, 2, 4);
scene.add(rim);

// The pass: round each channel to LEVELS values. That is the whole technique.
const posterize = {
  uniforms: {
    tDiffuse: { value: null },
    uLevels: { value: LEVELS },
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
    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      col = floor(col * uLevels + 0.5) / uLevels;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const posterizePass = new ShaderPass(posterize);
composer.addPass(posterizePass);
composer.addPass(new OutputPass());

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  knot.rotation.y = t * SPIN;
  knot.rotation.x = Math.sin(t * 0.31) * 0.35;
  satellites.forEach((sat, i) => {
    const angle = t * sat.userData.speed + sat.userData.phase;
    sat.position.set(
      Math.cos(angle) * sat.userData.radius,
      sat.userData.baseY + Math.sin(t * 0.7 + i * 1.9) * 0.3,
      Math.sin(angle) * sat.userData.radius
    );
  });
  camera.position.x = Math.sin(t * 0.12) * DRIFT;
  camera.lookAt(0, 0.3, 0);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
