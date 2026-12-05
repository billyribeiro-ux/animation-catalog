/**
 * Heat haze shimmer. One fullscreen shader warps the artwork with rising value-noise inside
 * a plume-shaped falloff anchored to the (eased) pointer: wide above it, tight below, so the
 * heat reads as rising. Adds a warm tint, a faint flicker and a touch of chromatic drag, and
 * fades out once the pointer leaves. three.js, single pass, no post-processing.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WOBBLE = 0.12;     // peak displacement in UV
const PLUME_X = 0.11;   // horizontal falloff radius of the plume
const PLUME_UP = 0.3;    // how far the heat reaches above the pointer
const PLUME_DOWN = 0.09; // tight falloff below the pointer
const RISE = 1.5;        // upward scroll speed of the shimmer noise
const WARMTH = 0.26;     // warm tint added inside the plume
const ATTACK = 2.2;      // how fast the shimmer ramps in, 1/s
const DECAY = 0.55;      // how fast it fades after the pointer leaves, 1/s
const EASE = 7;          // pointer easing rate
const MAX_DPR = 1.25;    // software-rendering budget
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tempEl = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x150f09, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTex: { value: new THREE.DataTexture(new Uint8Array([46, 30, 18, 255]), 1, 1) },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uCover: { value: new THREE.Vector2(1, 1) },
  uStrength: { value: 0 },
  uTime: { value: 0 },
  uAspect: { value: 1 },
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
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2 uPointer;
    uniform vec2 uCover;
    uniform float uStrength;
    uniform float uTime;
    uniform float uAspect;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    float fbm2(vec2 p) {
      return 0.65 * vnoise(p) + 0.35 * vnoise(p * 2.3 + 7.7);
    }

    void main() {
      vec2 cuv = (vUv - 0.5) * uCover + 0.5;
      vec2 d = vUv - uPointer;
      d.x *= uAspect;
      float sx = d.x / ${PLUME_X.toFixed(3)};
      float sy = d.y > 0.0 ? d.y / ${PLUME_UP.toFixed(3)} : d.y / ${PLUME_DOWN.toFixed(3)};
      float plume = exp(-(sx * sx + sy * sy)) * uStrength;

      vec2 np = vec2(vUv.x * 20.0, vUv.y * 26.0 - uTime * ${RISE.toFixed(2)});
      vec2 warp = vec2(fbm2(np), fbm2(np + vec2(4.1, 2.7))) - 0.5;
      vec2 off = warp * plume * ${WOBBLE.toFixed(3)};
      off.y += plume * 0.012 * sin(uTime * 2.2 + vUv.y * 26.0);

      vec3 col;
      col.r = texture2D(uTex, cuv + off * 1.14).r;
      col.g = texture2D(uTex, cuv + off).g;
      col.b = texture2D(uTex, cuv + off * 0.86).b;
      col += vec3(0.1, 0.045, 0.0) * plume * ${(WARMTH * 10).toFixed(2)} * (0.55 + 0.45 * sin(uTime * 2.6 + vUv.y * 22.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// The numbers under the pointer: a slowly warming readout gives the page a pulse.
const readout = { temp: 38, target: 38 };

new THREE.TextureLoader().load('/assets/abstract-05.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  uniforms.uTex.value = texture;
  computeCover();
});

function computeCover() {
  const img = uniforms.uTex.value.image;
  if (!img || !img.width) return;
  const ia = img.width / img.height;
  const va = window.innerWidth / window.innerHeight;
  if (ia > va) uniforms.uCover.value.set(va / ia, 1);
  else uniforms.uCover.value.set(1, ia / va);
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  computeCover();
}
window.addEventListener('resize', resize);
resize();

// --- Pointer ----------------------------------------------------------------------------------
let inside = false;
let tx = 0.5;
let ty = 0.5;

window.addEventListener('pointermove', (event) => {
  inside = true;
  tx = event.clientX / window.innerWidth;
  ty = 1 - event.clientY / window.innerHeight;
  readout.target = 38 + Math.min(6, Math.hypot(tx - uniforms.uPointer.value.x, ty - uniforms.uPointer.value.y) * 260);
});
document.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) inside = false;
});

renderer.setAnimationLoop((tms) => {
  const now = tms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - (renderer.lastTime || now)));
  renderer.lastTime = now;

  const p = uniforms.uPointer.value;
  const k = 1 - Math.exp(-dt * EASE);
  p.x += (tx - p.x) * k;
  p.y += (ty - p.y) * k;

  const target = inside ? 1 : 0;
  const rate = inside ? ATTACK : DECAY;
  uniforms.uStrength.value += (target - uniforms.uStrength.value) * (1 - Math.exp(-dt * rate));
  uniforms.uTime.value = now;

  readout.temp += (readout.target - readout.temp) * (1 - Math.exp(-dt * 1.4));
  readout.target += (38 - readout.target) * (1 - Math.exp(-dt * 0.5));
  tempEl.textContent = `${readout.temp.toFixed(1)}°C`;

  renderer.render(scene, camera);
});
