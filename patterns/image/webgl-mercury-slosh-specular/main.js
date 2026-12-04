/**
 * Liquid-mercury photo slosh.
 *
 * A fullscreen shader treats the photograph as the surface of liquid metal. A flowing
 * height field bends the surface normals; the normals refract the photo and reflect a
 * procedural studio environment, which is where the moving specular highlights live.
 * Pointer velocity pumps energy into the field, so a fast stroke raises dense ripples
 * that settle over roughly a second; an ambient slosh keeps the surface alive at rest.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO = '/assets/abstract-01.jpg';
const RES_SCALE = 0.75; // render scale; CSS upscales, software GL stays cheap
const AMBIENT_FLOW = 0.55; // speed of the idle slosh
const POINTER_GAIN = 0.028; // pointer speed (px/ms) to surface energy
const POINTER_DECAY = 1.8; // per-second decay of surface energy
const RIPPLE_DENSITY = 30.0; // spatial frequency of the pointer ripples
const BUMP = 0.16; // height-to-normal strength
const REFLECT_MIX = 0.5; // 0 = flat photo, 1 = full chrome mirror
const SPEC_POWER = 44.0; // tightness of the specular highlights
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-energy]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';
renderer.domElement.style.display = 'block';
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uTex: { value: null },
  uScreenAspect: { value: 1 },
  uImgAspect: { value: 1.6 },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uEnergy: { value: 0 },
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
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform float uTime;
    uniform float uScreenAspect;
    uniform float uImgAspect;
    uniform vec2 uPointer;
    uniform float uEnergy;

    float mhash(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    float mnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = mhash(i);
      float b = mhash(i + vec2(1.0, 0.0));
      float c = mhash(i + vec2(0.0, 1.0));
      float d = mhash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    float slosh(vec2 p) {
      float h = mnoise(p * 2.7 + vec2(uTime * 0.34, -uTime * 0.21)) * 0.64;
      h += mnoise(p * 5.6 - vec2(uTime * 0.47, uTime * 0.29)) * 0.36;
      vec2 pc = (uPointer - 0.5) * 1.6;
      float d = distance(p, pc);
      h += sin(d * ${RIPPLE_DENSITY.toFixed(1)} - uTime * 6.5) * exp(-d * 6.0) * uEnergy * 0.55;
      return h;
    }
    vec3 menv(vec3 r) {
      float h = r.y;
      vec3 col = mix(vec3(0.04, 0.045, 0.06), vec3(0.42, 0.45, 0.52), smoothstep(-0.7, 0.9, h));
      float boxA = exp(-pow((h - 0.42 - sin(uTime * 0.22) * 0.12) * 4.5, 2.0));
      float boxB = exp(-pow((h + 0.28 + cos(uTime * 0.17) * 0.1) * 5.5, 2.0)) * 0.5;
      float slit = smoothstep(0.55, 0.95, sin(atan(r.z, r.x) * 6.0 + uTime * 0.4)) * 0.3;
      return col + (boxA + boxB + slit) * vec3(1.05, 1.0, 0.92);
    }
    void main() {
      vec2 cuv = vUv - 0.5;
      if (uScreenAspect > uImgAspect) cuv.y *= uImgAspect / uScreenAspect;
      else cuv.x *= uScreenAspect / uImgAspect;
      vec2 p = cuv * 1.6;
      float e = 1.0 / 190.0;
      float hC = slosh(p);
      float hX = slosh(p + vec2(e, 0.0));
      float hY = slosh(p + vec2(0.0, e));
      vec3 N = normalize(vec3(
        -(hX - hC) / e * ${BUMP.toFixed(2)},
        -(hY - hC) / e * ${BUMP.toFixed(2)},
        1.0
      ));
      vec3 V = normalize(vec3(cuv * vec2(uScreenAspect, 1.0) * 0.85, 1.3));
      vec3 R = reflect(-V, N);
      vec3 env = menv(R);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 photo = texture2D(uTex, cuv + 0.5 + N.xy * 0.1).rgb;
      vec3 metal = photo * photo * vec3(1.15, 1.22, 1.32);
      vec3 col = mix(metal * (0.4 + 0.6 * env), env, clamp(${REFLECT_MIX.toFixed(2)} + fres * 0.5, 0.0, 1.0));
      vec3 L = normalize(vec3(-0.38, 0.82, 0.5));
      col += pow(max(dot(R, L), 0.0), ${SPEC_POWER.toFixed(1)}) * (1.3 + uEnergy * 1.8);
      float vig = smoothstep(1.3, 0.3, length(cuv * 2.1));
      col *= 0.5 + 0.5 * vig;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

new THREE.TextureLoader().load(PHOTO, (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  uniforms.uTex.value = texture;
  uniforms.uImgAspect.value = texture.image.width / texture.image.height;
});

// --- Pointer energy ---------------------------------------------------------------------------
const pointerTarget = new THREE.Vector2(0.5, 0.5);
let lastSample = null;
let energy = 0;

stage.addEventListener('pointermove', (event) => {
  const box = stage.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = 1 - (event.clientY - box.top) / box.height;
  const now = performance.now();
  if (lastSample) {
    const dt = Math.max(1, now - lastSample.t);
    const speed = (Math.hypot(x - lastSample.x, y - lastSample.y) * box.width) / dt;
    energy = Math.min(1, energy + speed * POINTER_GAIN);
  }
  lastSample = { x, y, t: now };
  pointerTarget.set(x, y);
});

function layout() {
  const w = Math.max(2, Math.round(stage.clientWidth * RES_SCALE));
  const h = Math.max(2, Math.round(stage.clientHeight * RES_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uScreenAspect.value = stage.clientWidth / Math.max(1, stage.clientHeight);
}
window.addEventListener('resize', layout);
layout();

// One synchronous frame so the very first paint is never blank.
renderer.render(scene, camera);

let phase = 0;
let previous = performance.now();
const smoothed = uniforms.uPointer.value.clone();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - previous) / 1000));
  previous = now;
  energy *= Math.exp(-POINTER_DECAY * dt);
  phase += dt * (AMBIENT_FLOW + energy * 2.6);
  smoothed.lerp(pointerTarget, Math.min(1, dt * 9));
  uniforms.uTime.value = phase;
  uniforms.uPointer.value.copy(smoothed);
  uniforms.uEnergy.value = energy;
  readout.textContent = String(Math.round(energy * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${Math.max(0.02, energy).toFixed(3)})`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
