/**
 * Sand dune drift. One ~26k-point sheet laid out as a grid; the vertex shader stacks two
 * slow value-noise octaves (the dunes) with a fast travelling sine ripple (the wind), so
 * crests migrate downwind while the ripple races across them. Point colour is a height ramp
 * from deep shadow to sunlit crest with a little crest sparkle, fading into the background
 * haze with distance.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 220; // points across the sheet
const ROWS = 118; // points along the sheet (about 26k total)
const WIDTH = 96; // world width of the sheet
const DEPTH = 58; // world depth of the sheet
const RIPPLE_FREQ = 1.5; // ripple frequency, rad per world unit
const RIPPLE_SPEED = 2.6; // rad/s of ripple travel along the wind
const DUNE_SPEED = 0.14; // how fast the large dunes migrate downwind
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const speedBar = document.querySelector('[data-speed]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#170c06');

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 160);
camera.position.set(0, 8.5, 26);
camera.lookAt(0, 1.0, -10);

// Grid positions; the shader owns the height.
const count = COLS * ROWS;
const pos = new Float32Array(count * 3);
const seeds = new Float32Array(count);
let i = 0;
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    pos[i * 3] = (col / (COLS - 1) - 0.5) * WIDTH;
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = 16 - (row / (ROWS - 1)) * DEPTH;
    seeds[i] = (row * 7 + col * 13) % 97;
    i += 1;
  }
}
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: true,
  uniforms: {
    uTime: { value: 0 },
    uPixel: { value: renderer.getPixelRatio() },
    uProj: { value: 1 },
    uSpacing: { value: WIDTH / (COLS - 1) },
    uRippleFreq: { value: RIPPLE_FREQ },
    uRippleSpeed: { value: RIPPLE_SPEED },
    uDuneSpeed: { value: DUNE_SPEED },
    uDeep: { value: new THREE.Color('#2b1207') },
    uMid: { value: new THREE.Color('#a4521d') },
    uCrest: { value: new THREE.Color('#ffc07e') },
    uHaze: { value: new THREE.Color('#170c06') },
  },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    uniform float uTime;
    uniform float uPixel;
    uniform float uProj;
    uniform float uSpacing;
    uniform float uRippleFreq;
    uniform float uRippleSpeed;
    uniform float uDuneSpeed;
    varying float vH;
    varying float vFace;
    varying float vSeed;
    varying float vDist;
    float sdHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float sdNoise(vec2 p) {
      vec2 q = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = sdHash(q);
      float b = sdHash(q + vec2(1.0, 0.0));
      float c = sdHash(q + vec2(0.0, 1.0));
      float e = sdHash(q + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, e, u.x), u.y);
    }
    void main() {
      vec2 q = position.xz;
      vec2 wind = vec2(0.898, 0.439);
      float t1 = uTime * uDuneSpeed;
      float d1 = sdNoise(q * 0.042 + wind * t1);
      float d2 = sdNoise(q * 0.090 + wind * t1 * 1.7 + 7.31);
      float d3 = sdNoise(q * 0.100 - wind * uTime * 0.045 + 3.7);
      float h = d1 * d1 * 4.6 + d2 * 1.5 + d3 * 1.4;
      float rip = sin(dot(q, wind) * uRippleFreq * 2.6 + (d1 + d2) * 5.0 - uTime * uRippleSpeed);
      h += rip * 0.20 * (0.35 + d2 * 0.9);
      vec4 mv = modelViewMatrix * vec4(position.x, h, position.z, 1.0);
      vH = h;
      vFace = rip;
      vDist = -mv.z;
      vSeed = aSeed;
      gl_PointSize = clamp(uSpacing * uProj / max(4.0, vDist) * 1.25 * uPixel, 1.0, 26.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uCrest;
    uniform vec3 uHaze;
    varying float vH;
    varying float vFace;
    varying float vSeed;
    varying float vDist;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d) * 4.0;
      if (r2 > 1.0) discard;
      float ramp = clamp(vH * 0.22, 0.0, 1.0);
      vec3 col = mix(uDeep, uMid, smoothstep(0.0, 0.55, ramp));
      col = mix(col, uCrest, smoothstep(0.55, 0.95, ramp) * (0.55 + 0.45 * clamp(vFace, 0.0, 1.0)));
      col *= 0.85 + 0.3 * sin(uTime * 2.6 + vSeed * 31.0) * smoothstep(0.6, 1.0, ramp);
      float fade = 1.0 - smoothstep(30.0, 62.0, vDist);
      float a = 1.0 - smoothstep(0.55, 1.0, r2);
      gl_FragColor = vec4(mix(uHaze, col, fade), a);
    }
  `,
});

const sheet = new THREE.Points(geo, material);
sheet.frustumCulled = false;
scene.add(sheet);

const projectScale = () =>
  (window.innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
const applyProj = () => {
  material.uniforms.uProj.value = projectScale();
};
applyProj();
// Ripple travel speed in world units per second, for the readout.
speedBar.textContent = (RIPPLE_SPEED / (RIPPLE_FREQ * 2.6)).toFixed(2);

renderer.setAnimationLoop((ms) => {
  material.uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});
// One synchronous frame so the first capture never lands on a half-built scene.
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyProj();
  material.uniforms.uPixel.value = renderer.getPixelRatio();
});
