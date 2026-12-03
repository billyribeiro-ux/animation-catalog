/**
 * Ordered vs blue-noise dither, A/B split over one scene. The post pass quantises the frame
 * to four levels per channel, adding a per-pixel threshold before rounding: the left half
 * uses the compact 8x8 Bayer matrix (a cross-hatch pattern), the right a 128x128 blue-noise
 * tile generated at startup by relaxing white noise toward a locally flat histogram and
 * rank-normalising it (a smoother wash). The gradient scene drifts underneath so both
 * textures keep working against it.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const LEVELS = 4; // quantisation steps per channel
const NOISE_SIZE = 128; // blue-noise tile edge, pixels
const RELAX_PASSES = 8; // relaxation iterations when generating the tile
const DRIFT = 0.15; // speed of the background gradient drift
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 120);

// Slowly shifting gradient dome.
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
      float k = clamp(h * 0.5 + 0.5 + sin(uTime * 0.15) * 0.08, 0.0, 1.0);
      vec3 col = mix(vec3(0.02, 0.14, 0.16), vec3(0.10, 0.42, 0.38), smoothstep(0.0, 0.55, k));
      col = mix(col, vec3(0.62, 0.84, 0.78), smoothstep(0.5, 0.9, k));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  side: THREE.BackSide,
  depthWrite: false,
};
scene.add(new THREE.Mesh(new THREE.SphereGeometry(44, 32, 24), new THREE.ShaderMaterial(SkyShader)));

// Ivory spheres drifting through the gradient give the dither edges to chew on.
const orbSpecs = [
  [0.0, 1.3, 1.4, 1.3],
  [1.5, 0.9, 0.9, 0.9],
  [3.1, 0.6, 0.6, 0.6],
];
const orbs = orbSpecs.map(([x0, y, z, r]) => {
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 28),
    new THREE.MeshStandardMaterial({ color: 0xe9e4d4, roughness: 0.5, metalness: 0.05 })
  );
  orb.scale.setScalar(r);
  orb.userData.base = { x0, y, z };
  scene.add(orb);
  return orb;
});

const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
keyLight.position.set(4, 6, 3);
scene.add(keyLight, new THREE.HemisphereLight(0x9fd8c8, 0x06282e, 0.8));

// Blue-noise-ish tile: relax white noise against its 3x3 local mean, then rank-normalise so
// the histogram stays uniform. The result clusters like blue noise instead of clumping.
const S = NOISE_SIZE;
const n = S * S;
let field = new Float32Array(n);
for (let i = 0; i < n; i++) field[i] = Math.random();
const order = Array.from({ length: n }, (_, i) => i);
for (let pass = 0; pass < RELAX_PASSES; pass++) {
  const next = new Float32Array(n);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          sum += field[((y + dy + S) % S) * S + ((x + dx + S) % S)];
        }
      }
      const i = y * S + x;
      next[i] = field[i] + (field[i] - sum / 9) * 0.6;
    }
  }
  order.sort((a, b) => next[a] - next[b]);
  const ranked = new Float32Array(n);
  for (let r = 0; r < n; r++) ranked[order[r]] = r / (n - 1);
  field = ranked;
}
const noiseData = new Uint8Array(n);
for (let i = 0; i < n; i++) noiseData[i] = Math.round(field[i] * 255);
const noiseTex = new THREE.DataTexture(noiseData, S, S, THREE.RedFormat, THREE.UnsignedByteType);
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.minFilter = THREE.NearestFilter;
noiseTex.magFilter = THREE.NearestFilter;
noiseTex.needsUpdate = true;

// The dither pass: threshold before rounding, different texture per half.
const DitherShader = {
  uniforms: {
    tDiffuse: { value: null },
    tNoise: { value: noiseTex },
    uLevels: { value: LEVELS },
    uNoiseSize: { value: S },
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
    uniform sampler2D tNoise;
    uniform float uLevels;
    uniform float uNoiseSize;
    varying vec2 vUv;
    float bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
    float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
    float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
    void main() {
      float m;
      if (vUv.x < 0.5) {
        m = bayer8(gl_FragCoord.xy);
      } else {
        m = texture2D(tNoise, gl_FragCoord.xy / uNoiseSize).r;
      }
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      col = floor(col * uLevels + 0.5 + (m - 0.5)) / uLevels;
      if (abs(vUv.x - 0.5) < 0.0012) col = vec3(0.02, 0.04, 0.04);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
const ditherPass = new ShaderPass(DitherShader);
composer.addPass(ditherPass);

function renderFrame(ms) {
  const t = ms / 1000;
  SkyShader.uniforms.uTime.value = t;
  orbs.forEach((orb, i) => {
    const { x0, y, z } = orb.userData.base;
    const phase = t * 0.2 + i * 2.1;
    orb.position.set(x0 + Math.sin(phase) * 2.2, y + Math.sin(phase * 0.7) * 0.5, z + Math.cos(phase * 0.6) * 1.6);
  });
  camera.position.set(Math.sin(t * 0.06) * 0.5, 2.2, 11);
  camera.lookAt(0, 1.6, -4);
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
