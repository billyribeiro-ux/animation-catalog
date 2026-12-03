/**
 * Posterize pass. The scene — gradient sky dome, sun disc, lit floor pools — renders into the
 * composer, then one ShaderPass quantises every channel to N evenly spaced levels, turning
 * smooth ramps into hard colour bands. The level count itself breathes between ten and three
 * on a cosine, so the banding appears, coarsens and resolves while the sun and sky drift.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const LEVELS_MAX = 10; // levels at the finest point of the breath
const LEVELS_MIN = 3; // levels at the coarsest point
const PERIOD = 7; // seconds for one finest -> coarsest -> finest breath
const SKY_DRIFT = 0.12; // radians per second of the gradient drift
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const levelsEl = document.querySelector('[data-levels]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 120);

// Gradient sky dome — the smooth ramps the posterizer will snap into bands.
const SkyShader = {
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vPos;
    void main() {
      vPos = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vPos;
    void main() {
      float h = normalize(vPos).y;
      float k = clamp(h * 0.5 + 0.5 + sin(uTime * 0.12) * 0.06, 0.0, 1.0);
      vec3 col = mix(vec3(0.42, 0.14, 0.30), vec3(0.98, 0.45, 0.25), smoothstep(0.0, 0.5, k));
      col = mix(col, vec3(0.22, 0.12, 0.42), smoothstep(0.45, 1.0, k));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  side: THREE.BackSide,
  depthWrite: false,
};
scene.add(new THREE.Mesh(new THREE.SphereGeometry(44, 32, 24), new THREE.ShaderMaterial(SkyShader)));

const sun = new THREE.Mesh(
  new THREE.CircleGeometry(3.2, 48),
  new THREE.MeshBasicMaterial({ color: 0xffd9a0 })
);
sun.position.set(0, 4.5, -33);
scene.add(sun);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(60, 48),
  new THREE.MeshStandardMaterial({ color: 0x1c1430, metalness: 0.25, roughness: 0.5 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Dark glossy spheres that catch the light pools as smooth gradients.
for (const [x, z, r] of [[-8, -3, 1.4], [-3.6, 1.5, 0.9], [0.4, -1.5, 1.2], [4.4, 2, 1.0], [8, -2, 1.5]]) {
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(r, 40, 28),
    new THREE.MeshStandardMaterial({ color: 0x2a2140, metalness: 0.7, roughness: 0.3 })
  );
  orb.position.set(x, r, z);
  scene.add(orb);
}

const pink = new THREE.PointLight(0xff5f9e, 90, 50, 2);
pink.position.set(-6, 5, 3);
const orange = new THREE.PointLight(0xff9a5f, 90, 50, 2);
orange.position.set(7, 6, -3);
scene.add(pink, orange, new THREE.HemisphereLight(0x4a3a68, 0x140f22, 0.6));

// The posterize pass, after OutputPass so it quantises display-referred colours evenly.
const PosterizeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uLevels: { value: 6 },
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
    uniform float uLevels;
    varying vec2 vUv;
    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      col = floor(col * uLevels + 0.5) / uLevels;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
const posterizePass = new ShaderPass(PosterizeShader);
composer.addPass(posterizePass);

const TAU = Math.PI * 2;

function renderFrame(ms) {
  const t = ms / 1000;
  SkyShader.uniforms.uTime.value = t;
  sun.position.y = 4.5 + Math.sin(t * 0.2) * 0.6;
  pink.position.x = -6 + Math.sin(t * 0.15) * 2;
  orange.position.z = -3 + Math.cos(t * 0.11) * 2;
  camera.position.set(Math.sin(t * 0.05) * 0.6, 2.6, 12);
  camera.lookAt(0, 3.2, -12);

  // Cosine breath between the level counts, midpoint at seven.
  const levels = LEVELS_MIN + (LEVELS_MAX - LEVELS_MIN) * (0.5 + 0.5 * Math.cos((t * TAU) / PERIOD));
  posterizePass.uniforms.uLevels.value = levels;
  levelsEl.textContent = String(Math.round(levels));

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
