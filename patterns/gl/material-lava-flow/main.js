/**
 * Flowing emissive lava. The crust is displaced and cracked open entirely in shaders: fbm
 * noise pushes the surface in and out, a domain-warped field decides where the crust has
 * split, and the exposed melt is emissive HDR colour that a bloom pass turns into real glow.
 * Ember motes rise around the sphere, all animated on the GPU.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const FLOW_SPEED = 0.11; // how fast the melt crawls across the surface
const NOISE_SCALE = 1.55; // size of the crust cells
const CRACK_LEVEL = 0.52; // noise value above which the crust has split open
const CRACK_SOFTNESS = 0.17; // width of the glowing seam around a crack
const DISPLACEMENT = 0.2; // depth of the crust relief
const EMBER_COUNT = 1100; // rising motes around the sphere
const BLOOM_STRENGTH = 0.7; // intensity of the bloom on the emissive channels
const SPIN = 0.09; // radians per second the sphere turns
// ---------------------------------------------------------------------------------------------

const NOISE_GLSL = `
  float hash(vec3 p){
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x){
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p){
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++){
      v += a * noise(p);
      p = p * 2.03 + vec3(13.7);
      a *= 0.5;
    }
    return v;
  }
`;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // bloom + shared software-GL budget
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0604');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.15, 5.4);

const uniforms = {
  uTime: { value: 0 },
  uScale: { value: NOISE_SCALE },
  uFlow: { value: FLOW_SPEED },
  uCrack: { value: CRACK_LEVEL },
  uSoft: { value: CRACK_SOFTNESS },
  uDisp: { value: DISPLACEMENT },
};

const lavaMaterial = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    uniform float uTime;
    uniform float uScale;
    uniform float uFlow;
    uniform float uDisp;
    varying vec3 vPos;
    varying vec3 vNormal;
    ${NOISE_GLSL}
    float field(vec3 p){
      float base = fbm(p * uScale + vec3(0.0, -uTime * uFlow, uTime * uFlow * 0.35));
      float ridge = 1.0 - abs(fbm(p * uScale * 2.4 + 7.31) * 2.0 - 1.0);
      return base + ridge * 0.3;
    }
    void main(){
      vec3 n = normalize(position);
      float radius = length(position);
      float h = field(position);
      vec3 t1 = normalize(cross(n, normalize(vec3(0.32, 1.0, 0.18))));
      vec3 t2 = normalize(cross(n, t1));
      float e = 0.07;
      float h1 = field(normalize(position + t1 * e) * radius);
      float h2 = field(normalize(position + t2 * e) * radius);
      vec3 displaced = n * (radius + h * uDisp);
      vNormal = normalize(n - t1 * ((h1 - h) / e * uDisp) - t2 * ((h2 - h) / e * uDisp));
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uScale;
    uniform float uFlow;
    uniform float uCrack;
    uniform float uSoft;
    varying vec3 vPos;
    varying vec3 vNormal;
    ${NOISE_GLSL}
    void main(){
      vec3 q = vPos * uScale * 1.15 + vec3(0.0, -uTime * uFlow * 1.3, uTime * uFlow * 0.4);
      float w = fbm(q + 1.9 * fbm(q + uTime * uFlow * 0.6));
      float seam = smoothstep(uCrack - 0.05, uCrack + uSoft * 0.7, w);
      float core = smoothstep(uCrack + uSoft * 0.6, uCrack + uSoft * 2.1, w);
      vec3 hot = mix(vec3(1.0, 0.3, 0.02), vec3(1.0, 0.85, 0.45), core);
      hot *= 1.5 + 2.4 * core;
      vec3 crust = vec3(0.05, 0.038, 0.03)
        * (0.65 + 0.7 * clamp(dot(normalize(vNormal), vec3(0.35, 0.75, 0.55)), 0.0, 1.0));
      crust += vec3(0.5, 0.12, 0.02)
        * pow(clamp((w - (uCrack - 0.2)) / 0.2, 0.0, 1.0), 1.7) * 0.6;
      vec3 col = mix(crust, hot, seam);
      col *= 0.92 + 0.08 * sin(uTime * 1.9 + w * 16.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const lava = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 36), lavaMaterial);
lava.position.x = 1.7;
scene.add(lava);

const emberGeo = new THREE.BufferGeometry();
const emberPos = new Float32Array(EMBER_COUNT * 3);
const emberSeed = new Float32Array(EMBER_COUNT);
for (let i = 0; i < EMBER_COUNT; i++) {
  const angle = Math.random() * Math.PI * 2;
  const r = 1.9 + Math.random() * 2.6;
  emberPos[i * 3] = Math.cos(angle) * r;
  emberPos[i * 3 + 1] = Math.random() * 9;
  emberPos[i * 3 + 2] = Math.sin(angle) * r * 0.85 - 0.4;
  emberSeed[i] = Math.random();
}
emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 1));

const emberMaterial = new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    uniform float uTime;
    attribute float aSeed;
    varying float vLife;
    void main(){
      float speed = 0.35 + aSeed * 0.5;
      vec3 p = position;
      p.y = mod(p.y - uTime * speed, 9.0) - 3.2;
      p.x += sin(uTime * (0.6 + aSeed) + aSeed * 40.0) * 0.22;
      float band = p.y + 3.2;
      vLife = smoothstep(0.0, 1.2, band) * (1.0 - smoothstep(6.5, 8.8, band));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = min((3.0 + aSeed * 4.0) * (4.5 / -mv.z), 9.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vLife;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.08, d) * vLife * 0.75;
      gl_FragColor = vec4(vec3(1.0, 0.5, 0.16) * a, a);
    }
  `,
});
const embers = new THREE.Points(emberGeo, emberMaterial);
embers.position.x = 1.7;
scene.add(embers);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), BLOOM_STRENGTH, 0.8, 0.62));
composer.addPass(new OutputPass());

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  lava.rotation.y = t * SPIN;
  embers.rotation.y = t * SPIN * 0.4;
  camera.position.x = Math.sin(t * 0.1) * 0.3;
  camera.position.y = 0.15 + Math.sin(t * 0.13) * 0.12;
  camera.lookAt(0.55, 0, 0);
  readout.textContent = `${(1148 + Math.round(Math.sin(t * 0.7) * 42)).toLocaleString('en-US')} °C`;
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
