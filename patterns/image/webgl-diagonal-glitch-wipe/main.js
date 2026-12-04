/**
 * Diagonal glitch wipe. A diagonal band, whose position chases the pointer, tears the
 * photograph: inside the band the picture is sliced along the diagonal and each slice is
 * displaced by a time-scrambled hash, the RGB channels are pulled apart along the band
 * direction, and thin cyan edge lines mark the tear. Outside the band the photograph is
 * untouched.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TAN_C = 0.62; // slope of the diagonal band
const BAND_W = 0.1; // half-width of the band in diagonal space
const SPLIT_AMP = 0.05; // peak RGB separation inside the band, in screen units
const TEAR = 0.055; // peak slice displacement inside the band
const SLICES = 34; // tear slices along the diagonal
const FOLLOW = 4.0; // how quickly the band chases the pointer (1/s)
const IMG_ASPECT = 1.6;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0a0c10, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([10, 12, 16, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  tTex: { value: blank() },
  uBand: { value: 0.5 },
  uSplit: { value: 0.55 },
  uTime: { value: 0 },
  uCover: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tTex;
    uniform float uBand;
    uniform float uSplit;
    uniform float uTime;
    uniform vec2 uCover;
    varying vec2 vUv;

    const float TAN_C = ${TAN_C.toFixed(2)};
    const float BAND_W = ${BAND_W.toFixed(3)};
    const float SPLIT_AMP = ${SPLIT_AMP.toFixed(3)};
    const float TEAR = ${TEAR.toFixed(3)};
    const float SLICES = ${SLICES.toFixed(1)};

    float hash(vec2 v) {
      return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453);
    }

    float sq(float x) { return x * x; }

    vec2 coverUv(vec2 v) {
      return 0.5 + (v - 0.5) * uCover;
    }

    void main() {
      float diag = (vUv.x + vUv.y * TAN_C) / (1.0 + TAN_C);
      float dB = diag - uBand;
      float profile = exp(-sq(dB / BAND_W));
      float sliceId = floor(diag * SLICES);
      float tick = floor(uTime * 9.0);
      float tear = (hash(vec2(sliceId, tick)) - 0.5) * TEAR * profile;
      vec2 base = vUv + vec2(tear, 0.0);
      vec2 dirB = vec2(1.0, -TAN_C) / sqrt(1.0 + TAN_C * TAN_C);
      float amp = uSplit * SPLIT_AMP * profile;
      float rr = texture2D(tTex, coverUv(base + dirB * amp)).r;
      float gg = texture2D(tTex, coverUv(base)).g;
      float bb = texture2D(tTex, coverUv(base - dirB * amp)).b;
      vec3 col = vec3(rr, gg, bb);
      col *= 1.0 + 0.16 * profile * sin(diag * 260.0 + uTime * 34.0);
      float edge = exp(-sq((abs(dB) - BAND_W * 0.85) / 0.006));
      col += vec3(0.35, 0.95, 1.0) * edge * 0.5;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function setCover() {
  const va = window.innerWidth / window.innerHeight;
  uniforms.uCover.value.set(Math.min(1, va / IMG_ASPECT), Math.min(1, IMG_ASPECT / va));
}
setCover();

new THREE.TextureLoader().load('/assets/abstract-07.jpg', (t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  uniforms.tTex.value = t;
});

// The band's position and split strength chase the pointer with an exponential lag.
const pointer = { band: 0.5, split: 0.55 };
window.addEventListener('pointermove', (event) => {
  pointer.band = Math.min(0.95, Math.max(0.05, event.clientX / window.innerWidth));
  pointer.split = 0.35 + 0.45 * (1 - event.clientY / window.innerHeight);
});

let last = null;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last === null ? 0.016 : Math.min(0.1, t - last);
  last = t;
  uniforms.uTime.value = t;
  const k = 1 - Math.exp(-dt * FOLLOW);
  uniforms.uBand.value += (pointer.band - uniforms.uBand.value) * k;
  uniforms.uSplit.value += (pointer.split - uniforms.uSplit.value) * k;
  renderer.render(scene, camera);
  readout.innerHTML = `band <b>${uniforms.uBand.value.toFixed(2)}</b> · split <b>${uniforms.uSplit.value.toFixed(2)}</b>`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  setCover();
});
