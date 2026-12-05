/**
 * Wet paint smear. A displacement state lives in a low-resolution render target and is
 * ping-ponged each frame: every pass decays the state back to rest and stamps a Gaussian
 * blob of smoothed pointer velocity, so the print smears like wet oil paint along the trail
 * and relaxes as the hand slows. The display pass drags the artwork along the stored
 * displacement with a slight chromatic split and a sheen where the paint is still wet.
 * three.js, two small passes, no post chain.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RT_SCALE = 0.3;   // state buffer scale vs viewport
const RADIUS = 0.075;   // splat radius in aspect-corrected UV
const STRENGTH = 0.16;  // velocity to displacement gain
const VEL_MAX = 2.2;    // clamp on pointer velocity, uv/s
const RELAX = 1.5;      // state decay rate, 1/s
const MAX_DISP = 0.12;  // peak image displacement in UV
const SHEEN = 0.5;      // wet sheen strength
const SMOOTH = 12;      // velocity smoothing rate, 1/s
const ATTACK = 6;        // how fast the brush activates on entry, 1/s
const MAX_DPR = 1.5;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const viscEl = document.querySelector('[data-visc]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xded5c4, 1);
stage.appendChild(renderer.domElement);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const sharedVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const stateUniforms = {
  uPrev: { value: null },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uVel: { value: new THREE.Vector2(0, 0) },
  uActive: { value: 0 },
  uDecay: { value: 1 },
  uRadius: { value: RADIUS },
  uAspect: { value: 1 },
};

const stateMaterial = new THREE.ShaderMaterial({
  uniforms: stateUniforms,
  vertexShader: sharedVertex,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPrev;
    uniform vec2 uPointer;
    uniform vec2 uVel;
    uniform float uActive;
    uniform float uDecay;
    uniform float uRadius;
    uniform float uAspect;
    void main() {
      vec2 state = texture2D(uPrev, vUv).xy * uDecay;
      vec2 d = vUv - uPointer;
      d.x *= uAspect;
      float splat = exp(-dot(d, d) / (uRadius * uRadius)) * uActive;
      state += uVel * splat;
      state = clamp(state, vec2(-2.0), vec2(2.0));
      gl_FragColor = vec4(state, 0.0, 1.0);
    }
  `,
});

const displayUniforms = {
  uTex: { value: new THREE.DataTexture(new Uint8Array([222, 213, 196, 255]), 1, 1) },
  uState: { value: null },
  uCover: { value: new THREE.Vector2(1, 1) },
};

const displayMaterial = new THREE.ShaderMaterial({
  uniforms: displayUniforms,
  vertexShader: sharedVertex,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform sampler2D uState;
    uniform vec2 uCover;
    void main() {
      vec2 st = texture2D(uState, vUv).xy;
      vec2 cuv = (vUv - 0.5) * uCover + 0.5;
      vec2 off = st * ${MAX_DISP.toFixed(3)};
      vec3 col;
      col.r = texture2D(uTex, cuv + off).r;
      col.g = texture2D(uTex, cuv + off * 0.9).g;
      col.b = texture2D(uTex, cuv + off * 0.8).b;
      float wet = min(1.0, length(st) * 2.4);
      col += vec3(0.22, 0.16, 0.1) * wet * ${SHEEN.toFixed(2)};
      col *= 1.0 - min(1.0, wet * (1.0 - wet) * 4.0) * 0.12;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const stateScene = new THREE.Scene();
stateScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), stateMaterial));
const displayScene = new THREE.Scene();
displayScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), displayMaterial));

let rtA;
let rtB;

function makeTargets() {
  const w = Math.max(2, Math.round(window.innerWidth * RT_SCALE));
  const h = Math.max(2, Math.round(window.innerHeight * RT_SCALE));
  // Half-float storage: the displacement is signed, so byte targets would clamp the negative half.
  const options = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false };
  rtA = new THREE.WebGLRenderTarget(w, h, options);
  rtB = new THREE.WebGLRenderTarget(w, h, options);
  // Zero both buffers: rendering the state pass into a target while sampling it would be a
  // feedback loop (undefined data), so clear instead and let the loop stamp real splats.
  renderer.setClearColor(0x000000, 0);
  for (const rt of [rtA, rtB]) {
    renderer.setRenderTarget(rt);
    renderer.clearColor();
  }
  renderer.setRenderTarget(null);
  renderer.setClearColor(0xded5c4, 1);
}
makeTargets();

new THREE.TextureLoader().load('/assets/abstract-02.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  displayUniforms.uTex.value = texture;
  computeCover();
});

function computeCover() {
  const img = displayUniforms.uTex.value.image;
  if (!img || !img.width) return;
  const ia = img.width / img.height;
  const va = window.innerWidth / window.innerHeight;
  if (ia > va) displayUniforms.uCover.value.set(va / ia, 1);
  else displayUniforms.uCover.value.set(1, ia / va);
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  stateUniforms.uAspect.value = window.innerWidth / window.innerHeight;
  if (rtA) rtA.dispose();
  if (rtB) rtB.dispose();
  makeTargets();
  computeCover();
}
window.addEventListener('resize', resize);
stateUniforms.uAspect.value = window.innerWidth / window.innerHeight;
computeCover();

// --- Pointer ----------------------------------------------------------------------------------
let inside = false;
let rawX = 0.5;
let rawY = 0.5;
let prevX = 0.5;
let prevY = 0.5;
const vel = new THREE.Vector2(0, 0);

let lastMove = -10;

window.addEventListener('pointermove', (event) => {
  inside = true;
  rawX = event.clientX / window.innerWidth;
  rawY = 1 - event.clientY / window.innerHeight;
  lastMove = performance.now() / 1000;
});
document.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) inside = false;
});

const VISCOSITY_WORDS = ['running', 'loose', 'buttery', 'firm', 'setting', 'dry'];
let lastFrame = performance.now();

renderer.setAnimationLoop((tms) => {
  const now = tms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - (renderer.lastTime || now)));
  renderer.lastTime = now;

  // Smoothed pointer velocity in uv/s.
  const ivx = (rawX - prevX) / dt;
  const ivy = (rawY - prevY) / dt;
  prevX = rawX;
  prevY = rawY;
  const k = 1 - Math.exp(-dt * SMOOTH);
  vel.x += (ivx - vel.x) * k;
  vel.y += (ivy - vel.y) * k;
  const speed = vel.length();
  if (speed > VEL_MAX) vel.multiplyScalar(VEL_MAX / speed);

  stateUniforms.uPointer.value.set(rawX, rawY);
  stateUniforms.uVel.value.copy(vel).multiplyScalar(STRENGTH);
  stateUniforms.uActive.value += ((inside ? 1 : 0) - stateUniforms.uActive.value) * (1 - Math.exp(-dt * ATTACK));
  stateUniforms.uDecay.value = Math.exp(-dt * RELAX);

  // Ping-pong the state, then show it.
  stateUniforms.uPrev.value = rtA.texture;
  renderer.setRenderTarget(rtB);
  renderer.render(stateScene, camera);
  renderer.setRenderTarget(null);
  displayUniforms.uState.value = rtB.texture;
  renderer.render(displayScene, camera);
  const swap = rtA;
  rtA = rtB;
  rtB = swap;

  // A wetness readout: the paint sets as the hand rests.
  const wet = Math.max(0, Math.exp(-(now - lastMove) * 1.1) * (0.4 + Math.min(1, speed)));
  const word = VISCOSITY_WORDS[Math.min(VISCOSITY_WORDS.length - 1, Math.floor(wet * VISCOSITY_WORDS.length))];
  if (viscEl.textContent !== word) viscEl.textContent = word;
});
