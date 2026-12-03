/**
 * Vignette + chromatic aberration lens pass. A single ShaderPass after the render: each
 * channel is sampled along a radial offset that grows with the squared distance from the
 * centre (so the middle stays clean and the frame edges split into fringes), and a vignette
 * whose inner edge breathes on a sine darkens the corners. The scene rotates underneath so
 * the fringes read against bright edges in motion.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const ABERRATION = 0.055; // peak radial channel shear, in UV units
const VIGNETTE = 0.85; // how dark the corners get at the tightest point
const BREATH_SPEED = 1.3; // radians per second of the vignette breathing
const VIGNETTE_BREATH = 0.12; // how far the vignette edge travels as it breathes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const aberrEl = document.querySelector('[data-aberr]');
const vigEl = document.querySelector('[data-vig]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08070c');
scene.fog = new THREE.FogExp2('#08070c', 0.02);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 90);

// The rig: a chrome knot, two tilted neon rings, a floor that catches the colours.
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.9, 0.55, 220, 36),
  new THREE.MeshStandardMaterial({ color: 0x1a1e2e, metalness: 0.95, roughness: 0.15 })
);
knot.position.y = 0.6;
scene.add(knot);

const ringA = new THREE.Mesh(
  new THREE.TorusGeometry(3.6, 0.025, 8, 100),
  new THREE.MeshBasicMaterial({ color: 0x22d3ee })
);
ringA.position.y = 0.6;
ringA.rotation.x = 1.1;
scene.add(ringA);

const ringB = new THREE.Mesh(
  new THREE.TorusGeometry(4.15, 0.02, 8, 100),
  new THREE.MeshBasicMaterial({ color: 0xff2f7e })
);
ringB.position.y = 0.6;
ringB.rotation.x = -0.6;
ringB.rotation.z = 0.5;
scene.add(ringB);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(60, 48),
  new THREE.MeshStandardMaterial({ color: 0x14121d, metalness: 0.3, roughness: 0.4 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.6;
scene.add(floor);

const magenta = new THREE.PointLight(0xff2f7e, 95, 42, 2);
magenta.position.set(-5, 3, 3);
const cyan = new THREE.PointLight(0x22d3ee, 95, 42, 2);
cyan.position.set(5, 2.5, -3);
const white = new THREE.DirectionalLight(0xffffff, 0.6);
white.position.set(2, 6, 4);
scene.add(magenta, cyan, white, new THREE.HemisphereLight(0x2a2438, 0x08070c, 0.7));

// The lens pass.
const LensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAberr: { value: ABERRATION },
    uVig: { value: VIGNETTE },
    uBreathSpeed: { value: BREATH_SPEED },
    uVigBreath: { value: VIGNETTE_BREATH },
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
    uniform float uAberr;
    uniform float uVig;
    uniform float uBreathSpeed;
    uniform float uVigBreath;
    varying vec2 vUv;
    void main() {
      vec2 off = vUv - 0.5;
      float r2 = dot(off, off);
      vec2 shift = off * (r2 * uAberr);
      vec3 col = vec3(
        texture2D(tDiffuse, vUv + shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - shift).b
      );
      float d = length(off) * 2.0;
      float breathe = sin(uTime * uBreathSpeed) * uVigBreath;
      float vig = smoothstep(0.58 + breathe, 1.62 + breathe, d);
      col *= 1.0 - vig * uVig;
      col += vec3(0.0, 0.02, 0.05) * vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
const lensPass = new ShaderPass(LensShader);
composer.addPass(lensPass);

const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function renderFrame(ms) {
  const t = ms / 1000;
  knot.rotation.y = t * 0.28;
  knot.rotation.x = Math.sin(t * 0.11) * 0.4;
  ringA.rotation.y = t * 0.3;
  ringB.rotation.y = -t * 0.22;
  camera.position.set(Math.sin(t * 0.05) * 0.6, 1.1, 9.6);
  camera.lookAt(0, 0.4, 0);

  lensPass.uniforms.uTime.value = t;

  // Live readouts mirror the shader maths at the frame edge.
  aberrEl.textContent = `${(0.25 * ABERRATION * window.innerWidth).toFixed(1)} px`;
  const breathe = Math.sin(t * BREATH_SPEED) * VIGNETTE_BREATH;
  const vig = smooth((1.414 - (0.58 + breathe)) / 1.04) * VIGNETTE;
  vigEl.textContent = `−${Math.round(vig * 100)}%`;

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
