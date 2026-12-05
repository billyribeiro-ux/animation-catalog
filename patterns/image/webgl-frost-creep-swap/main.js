/**
 * Frost creep swap. A single full-screen plane runs a shader that builds procedural frost —
 * layered fbm with ridged crystalline facets and a time-driven sparkle — and grows it inward
 * from the frame edges. At peak coverage the two photographs trade places underneath the
 * ice, then the frost recedes and reveals the next print. A click tweens uProgress; the
 * whole handover takes a little over two seconds.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWAP = 2.3; // seconds for frost to grow, swap and recede
const EASE = 'power2.inOut';
const FROST_NOISE_SCALE = 5.0; // base scale of the frost fbm
const CRYSTAL_SCALE = 14.0; // scale of the crystalline ridge layer
const EDGE_NOISE = 0.32; // how ragged the creep front is
const PHOTOS = ['/assets/abstract-04.jpg', '/assets/abstract-01.jpg'];
const TEX_ASPECT = 1.6;
// ---------------------------------------------------------------------------------------------

const NOISE = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.17 + vec2(19.19);
    a *= 0.5;
  }
  return v;
}
vec2 coverUv(vec2 uv, float sa, float ta) {
  vec2 s = sa > ta ? vec2(1.0, ta / sa) : vec2(sa / ta, 1.0);
  return 0.5 + (uv - 0.5) * s;
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform float uProgress;
uniform float uTime;
uniform float uAspect;
varying vec2 vUv;
${NOISE}
void main() {
  float grow = uProgress < 0.5
    ? smoothstep(0.0, 0.45, uProgress)
    : 1.0 - smoothstep(0.55, 1.0, uProgress);
  float front = grow * 1.2;
  float n1 = fbm2(vUv * ${FROST_NOISE_SCALE.toFixed(1)} + vec2(0.0, uTime * 0.02));
  float n2 = fbm2(vUv * ${(FROST_NOISE_SCALE * 2.2).toFixed(1)} - vec2(uTime * 0.015, 0.0));
  float frostN = n1 * 0.72 + n2 * 0.28;
  float border = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float d = border - frostN * ${EDGE_NOISE.toFixed(2)};
  float mask = smoothstep(front, front - 0.24, d);
  vec2 uvP = coverUv(vUv, uAspect, ${TEX_ASPECT.toFixed(1)}) + (n2 - 0.5) * 0.014 * mask;
  vec3 photo = mix(texture2D(uTexA, uvP), texture2D(uTexB, uvP), step(0.5, uProgress)).rgb;
  float ridge = 1.0 - abs(2.0 * fbm2(vUv * ${CRYSTAL_SCALE.toFixed(1)} + n1 * 2.0) - 1.0);
  vec3 ice = mix(vec3(0.44, 0.57, 0.74), vec3(0.93, 0.96, 1.0), ridge);
  float sparkle = pow(ridge, 8.0) * (0.55 + 0.45 * sin(uTime * 2.6 + frostN * 37.0));
  ice += sparkle * 0.4;
  // As the frost seals the frame, deepen it towards ice-blue so the page never whites out.
  ice *= mix(vec3(1.0), vec3(0.40, 0.50, 0.66), smoothstep(0.35, 0.8, grow));
  vec3 col = mix(photo, ice, mask * 0.95);
  col = mix(col, col * vec3(0.9, 0.95, 1.08), mask * 0.35);
  gl_FragColor = vec4(col, 1.0);
}
`;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const counter = document.querySelector('[data-counter]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTexA: { value: null },
  uTexB: { value: null },
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
};

const loader = new THREE.TextureLoader();
const textures = [];
let loaded = 0;
PHOTOS.forEach((src, index) => {
  loader.load(src, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    textures[index] = texture;
    loaded++;
    if (loaded === PHOTOS.length) {
      uniforms.uTexA.value = textures[0];
      uniforms.uTexB.value = textures[1];
      renderer.render(scene, camera);
    }
  });
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })));

// Compile the shader up front so the first textured frame is cheap.
renderer.render(scene, camera);

let busy = false;
let cur = 0;
function swap() {
  if (busy || !uniforms.uTexA.value) return;
  busy = true;
  uniforms.uTexA.value = textures[cur];
  uniforms.uTexB.value = textures[(cur + 1) % textures.length];
  uniforms.uProgress.value = 0;
  gsap.to(uniforms.uProgress, {
    value: 1,
    duration: SWAP,
    ease: EASE,
    onComplete() {
      cur = (cur + 1) % textures.length;
      uniforms.uTexA.value = textures[cur];
      uniforms.uProgress.value = 0;
      busy = false;
      counter.textContent = `PRINT ${String(cur + 1).padStart(2, '0')} / ${String(textures.length).padStart(2, '0')}`;
    },
  });
}
stage.addEventListener('click', swap);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.render(scene, camera);
});

renderer.setAnimationLoop((time) => {
  if (!uniforms.uTexA.value) return;
  uniforms.uTime.value = time / 1000;
  renderer.render(scene, camera);
});
