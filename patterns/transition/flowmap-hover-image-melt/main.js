/**
 * Flowmap melt. Pointer movement is written every frame into a ping-pong pair of float
 * buffers as a decaying velocity field: each pass reads the previous field, multiplies it
 * by a per-second decay and splats the pointer's velocity under a gaussian brush. The
 * display pass displaces, sags downward and slightly chromatically splits the artwork
 * along that field, so the print melts wherever the pointer travels and heals once the
 * flow dies down.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LIFE_FLOW = 2.8; // seconds the velocity field takes to decay to 37%
const LIFE_AMP = 2.0; // seconds the melt crest takes to decay
const BRUSH = 340; // gaussian falloff of the pointer splat; higher is a finer brush
const STRENGTH = 1.6; // multiplier on pointer velocity when splatting
const MAX_STEP = 0.35; // clamp on per-frame pointer travel, uv units
const FLOW_SIZE = 512; // flow buffer resolution
const CLAMP_FLOW = 0.3; // max uv displacement the flow may apply
const DRIP = 0.1; // downward sag per unit of melt crest
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xefede6, 1);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const scene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
scene.add(quad);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const flowMat = new THREE.ShaderMaterial({
  depthTest: false,
  uniforms: {
    uPrev: { value: null },
    uPointer: { value: new THREE.Vector2(0.5, 0.52) },
    uVelocity: { value: new THREE.Vector2() },
    uDecayFlow: { value: 1 },
    uDecayAmp: { value: 1 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uBrush: { value: BRUSH },
  },
  vertexShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPrev;
    uniform vec2 uPointer;
    uniform vec2 uVelocity;
    uniform float uDecayFlow;
    uniform float uDecayAmp;
    uniform float uAspect;
    uniform float uBrush;

    void main() {
      vec3 prev = texture2D(uPrev, vUv).rgb;
      vec2 flow = prev.rg * uDecayFlow;
      float amp = prev.b * uDecayAmp;
      vec2 d = vUv - uPointer;
      d.x *= uAspect;
      float fall = exp(-dot(d, d) * uBrush);
      flow += uVelocity * fall;
      amp += fall * length(uVelocity) * 10.0;
      gl_FragColor = vec4(clamp(flow, vec2(-0.5), vec2(0.5)), clamp(amp, 0.0, 1.0), 1.0);
    }
  `,
});

const displayMat = new THREE.ShaderMaterial({
  depthTest: false,
  uniforms: {
    uFlow: { value: null },
    uTex: { value: null },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uTexAspect: { value: 1.6 },
    uClampFlow: { value: CLAMP_FLOW },
    uDrip: { value: DRIP },
  },
  vertexShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uFlow;
    uniform sampler2D uTex;
    uniform float uAspect;
    uniform float uTexAspect;
    uniform float uClampFlow;
    uniform float uDrip;

    vec2 coverUv(vec2 uv) {
      vec2 s = uTexAspect > uAspect
        ? vec2(uAspect / uTexAspect, 1.0)
        : vec2(1.0, uTexAspect / uAspect);
      return (uv - 0.5) / s + 0.5;
    }

    void main() {
      vec3 f = texture2D(uFlow, vUv).rgb;
      vec2 flow = clamp(f.rg, vec2(-uClampFlow), vec2(uClampFlow));
      float amp = f.b;
      vec2 suv = coverUv(vUv);
      // smear along the pointer's path, sag downward where the crest is hot
      vec2 off = flow * 2.1 + vec2(0.0, -amp * uDrip);
      vec3 c;
      c.r = texture2D(uTex, suv + off * 1.28).r;
      c.g = texture2D(uTex, suv + off).g;
      c.b = texture2D(uTex, suv + off * 0.72).b;
      c += amp * 0.16;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
});

const options = {
  type: THREE.HalfFloatType,
  format: THREE.RGBAFormat,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: false,
  stencilBuffer: false,
};
let read = new THREE.WebGLRenderTarget(FLOW_SIZE, FLOW_SIZE, options);
let write = new THREE.WebGLRenderTarget(FLOW_SIZE, FLOW_SIZE, options);

const loader = new THREE.TextureLoader();
loader.load('/assets/abstract-05.jpg', (t) => {
  displayMat.uniforms.uTex.value = t;
  step(performance.now()); // one synchronous frame so the plate is present immediately
});

const pointer = new THREE.Vector2(0.5, 0.52);
const previous = pointer.clone();
window.addEventListener('pointermove', (e) => {
  pointer.set(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight);
});

let last = performance.now();
function step(now) {
  const dt = Math.min(Math.max((now - last) / 1000, 1 / 240), 0.1);
  last = now;

  const velocity = pointer.clone().sub(previous);
  previous.copy(pointer);
  if (velocity.length() > MAX_STEP) velocity.setLength(MAX_STEP);
  velocity.multiplyScalar(STRENGTH);

  flowMat.uniforms.uVelocity.value.copy(velocity);
  flowMat.uniforms.uPointer.value.copy(pointer);
  flowMat.uniforms.uDecayFlow.value = Math.exp(-dt / LIFE_FLOW);
  flowMat.uniforms.uDecayAmp.value = Math.exp(-dt / LIFE_AMP);
  flowMat.uniforms.uPrev.value = read.texture;

  quad.material = flowMat;
  renderer.setRenderTarget(write);
  renderer.render(scene, camera);

  displayMat.uniforms.uFlow.value = write.texture;
  quad.material = displayMat;
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);

  const swap = read;
  read = write;
  write = swap;
}

function frame(now) {
  step(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  const aspect = window.innerWidth / window.innerHeight;
  flowMat.uniforms.uAspect.value = aspect;
  displayMat.uniforms.uAspect.value = aspect;
});
