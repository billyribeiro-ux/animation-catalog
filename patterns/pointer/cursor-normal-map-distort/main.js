/**
 * Normal-map lens. A fullscreen quad resamples a plate image; inside a circle around a
 * chase point the surface normal is built like a normal map (a hemisphere Z plus X/Y from
 * the offset from centre, wobbled by scrolling noise), and the plate is offset along that
 * normal with a slight per-channel spread, so the mosaic beneath bends like glass. The
 * buffer renders at 0.75 scale and is CSS-upscaled for the software renderer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LENS_R = 0.22; // lens radius in viewport-height units
const REFRACT = 0.55; // how far the plate is pushed along the normal
const CHROMA = 0.12; // per-channel spread of the refraction offset
const CHASE = 6; // 1/s exponential chase of the pointer
const WOBBLE = 0.006; // uv units of idle drift so the lens never freezes
const RENDER_SCALE = 0.75; // internal buffer scale, CSS-upscaled
// ---------------------------------------------------------------------------------------------

import * as THREE from 'three';

const stage = document.querySelector('.stage');
const lensEl = document.querySelector('[data-lens]');
const centreEl = document.querySelector('[data-centre]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uImage: { value: null },
  uNoise: { value: null },
  uMouse: { value: new THREE.Vector2(0.5, 0.5) },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uTexAspect: { value: 1.6 },
  uRadius: { value: LENS_R },
  uStrength: { value: REFRACT },
  uChroma: { value: CHROMA },
  uTime: { value: 0 },
  uReady: { value: 0 },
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
    uniform sampler2D uImage;
    uniform sampler2D uNoise;
    uniform vec2 uMouse;
    uniform float uAspect;
    uniform float uTexAspect;
    uniform float uRadius;
    uniform float uStrength;
    uniform float uChroma;
    uniform float uTime;
    uniform float uReady;
    varying vec2 vUv;

    void main() {
      if (uReady < 0.5) {
        gl_FragColor = vec4(0.055, 0.062, 0.075, 1.0);
        return;
      }
      vec2 aspect = vec2(uAspect, 1.0);
      vec2 delta = (vUv - uMouse) * aspect;
      float dist = length(delta);
      float inside = 1.0 - smoothstep(uRadius * 0.92, uRadius, dist);

      // Hemisphere normal, the way a normal map would encode it, plus a travelling ripple.
      float ratio = min(1.0, dist / uRadius);
      float nz = sqrt(max(0.02, 1.0 - ratio * ratio));
      vec3 surfaceN = vec3(delta / uRadius, nz);
      float ripple = texture2D(uNoise, vUv * 5.0 + vec2(uTime * 0.03, -uTime * 0.02)).r;
      surfaceN.xy += (ripple - 0.5) * 0.55 * inside;
      surfaceN = normalize(surfaceN);

      // Cover-fit the plate inside the frame.
      vec2 cuv = vUv - 0.5;
      if (uTexAspect > uAspect) cuv.x *= uTexAspect / uAspect;
      else cuv.y *= uAspect / uTexAspect;

      vec2 off = surfaceN.xy * uStrength * inside;
      vec3 col;
      col.r = texture2D(uImage, cuv + 0.5 + off * (1.0 + uChroma)).r;
      col.g = texture2D(uImage, cuv + 0.5 + off).g;
      col.b = texture2D(uImage, cuv + 0.5 + off * (1.0 - uChroma)).b;

      // Rim light, interior shading and a soft page vignette.
      float rim = 1.0 - smoothstep(0.0, 0.012, abs(dist - uRadius));
      col += rim * 0.3;
      col *= 1.0 - inside * 0.08;
      float vig = length((vUv - 0.5) * aspect) / 0.85;
      col *= 1.0 - 0.32 * smoothstep(0.5, 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const loader = new THREE.TextureLoader();
let loaded = 0;
const markLoaded = () => {
  loaded += 1;
  if (loaded === 2) uniforms.uReady.value = 1;
};
const plate = loader.load('/assets/abstract-08.jpg', (tex) => {
  uniforms.uTexAspect.value = tex.image.width / tex.image.height;
  markLoaded();
});
const noiseTex = loader.load('/assets/noise.png', () => markLoaded());
noiseTex.wrapS = THREE.RepeatWrapping;
noiseTex.wrapT = THREE.RepeatWrapping;
uniforms.uImage.value = plate;
uniforms.uNoise.value = noiseTex;

let pointerU = 0.5;
let pointerV = 0.5;
window.addEventListener('pointermove', (event) => {
  pointerU = event.clientX / window.innerWidth;
  pointerV = 1 - event.clientY / window.innerHeight;
});

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(Math.round(w * RENDER_SCALE), Math.round(h * RENDER_SCALE), false);
  uniforms.uAspect.value = w / h;
}
window.addEventListener('resize', resize);
resize();

let lensU = 0.5;
let lensV = 0.5;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const t = now / 1000;
  const chase = 1 - Math.exp(-CHASE * dt);
  lensU += (pointerU + Math.sin(t * 1.4) * WOBBLE - lensU) * chase;
  lensV += (pointerV + Math.cos(t * 1.1) * WOBBLE - lensV) * chase;
  uniforms.uMouse.value.set(lensU, lensV);
  uniforms.uTime.value = t;
  renderer.render(scene, camera);
  lensEl.textContent = `${Math.round(LENS_R * window.innerHeight)} px`;
  centreEl.textContent = `${lensU.toFixed(2)} · ${lensV.toFixed(2)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
