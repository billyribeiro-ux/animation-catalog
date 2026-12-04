/**
 * Barrel-lens zoom transition between two photographs.
 *
 * A single fullscreen quad samples the outgoing and incoming plates through a radial
 * barrel warp — sample radius grows with the square of its distance from the centre —
 * whose strength peaks mid-transition. The outgoing plate punches in while the incoming
 * one settles from slightly wide, each with a small red/blue split tied to the warp, and
 * the two cross through each other at the centre of the move. At rest a faint barrel
 * breathe keeps the lens character visible on the still frame.
 */

import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3;       // seconds for one plate change
const BARREL_PEAK = 0.42;   // warp strength at the middle of the transition
const BARREL_IDLE = 0.045;  // resting warp so the lens character shows on stills
const BREATHE = 0.02;       // amplitude of the idle warp breathing
const ZOOM_OUT = 0.5;       // how far the outgoing plate punches in
const ZOOM_IN = 0.3;        // how wide the incoming plate starts
const CHROMA = 0.05;        // red/blue sample split tied to the warp
const IMAGE_ASPECT = 1.6;   // the vendored plates are all 1600 x 1000
const PLATES = [
  { src: '/assets/abstract-03.jpg', title: 'Mesh gradient, interlaced' },
  { src: '/assets/abstract-08.jpg', title: 'Mosaic tessellation, offset' },
  { src: '/assets/abstract-01.jpg', title: 'Aurora mesh, long exposure' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const counterOut = document.querySelector('[data-counter]');
const capTitle = document.querySelector('[data-cap-title]');
const capIndex = document.querySelector('[data-cap-index]');
const dots = [...document.querySelectorAll('[data-dots] i')];

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setClearColor(0x0f1216, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  tFrom: { value: null },
  tTo: { value: null },
  uP: { value: 0 },
  uWarp: { value: BARREL_IDLE },
  uZoomFrom: { value: 1 },
  uZoomTo: { value: 1 },
  uCoverScale: { value: new THREE.Vector2(1, 1) },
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
    uniform sampler2D tFrom;
    uniform sampler2D tTo;
    uniform float uP;
    uniform float uWarp;
    uniform float uZoomFrom;
    uniform float uZoomTo;
    uniform vec2 uCoverScale;
    uniform float uAspect;
    varying vec2 vUv;

    vec2 lens(vec2 uv, float k, float zoom) {
      vec2 d = uv - 0.5;
      d.x *= uAspect;
      float r2 = dot(d, d);
      d *= (1.0 + k * r2) / zoom;
      d.x /= uAspect;
      return d + 0.5;
    }

    vec3 plate(sampler2D tex, float k, float zoom) {
      float ca = k * ${CHROMA.toFixed(3)} + 0.002;
      vec2 uvR = lens(vUv, k * (1.0 + ca), zoom);
      vec2 uvG = lens(vUv, k, zoom);
      vec2 uvB = lens(vUv, k * (1.0 - ca), zoom);
      return vec3(
        texture2D(tex, (uvR - 0.5) * uCoverScale + 0.5).r,
        texture2D(tex, (uvG - 0.5) * uCoverScale + 0.5).g,
        texture2D(tex, (uvB - 0.5) * uCoverScale + 0.5).b
      );
    }

    void main() {
      float m = smoothstep(0.28, 0.6, uP);
      float k = uWarp * (0.5 + 0.5 * uP);
      vec3 fromCol = plate(tFrom, k, uZoomFrom);
      vec3 toCol = plate(tTo, k, uZoomTo);
      vec3 col = mix(fromCol, toCol, m);
      vec2 dc = vUv - 0.5;
      dc.x *= uAspect;
      float vig = 1.0 - sin(uP * 3.14159) * 0.3 * smoothstep(0.2, 0.85, length(dc));
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const loader = new THREE.TextureLoader();
const textures = PLATES.map(
  ({ src }) =>
    new Promise((resolve) => {
      loader.load(src, (texture) => {
        texture.minFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        resolve(texture);
      });
    })
);

let current = 0;
let move = null; // { to, start }
let plates = null; // resolved textures

function setChrome(index) {
  const n = PLATES.length;
  counterOut.textContent = `${String(index + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  capTitle.textContent = PLATES[index].title;
  capIndex.textContent = `Plate ${String(index + 1).padStart(2, '0')} · 1600 × 1000`;
  dots.forEach((dot, i) => dot.classList.toggle('on', i === index));
}

function go(step, now) {
  if (move || !plates) return;
  const to = (current + step + PLATES.length) % PLATES.length;
  move = { to, start: now };
  uniforms.tTo.value = plates[to];
  setChrome(to);
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function fit() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  renderer.setSize(w, h);
  const aspect = w / h;
  uniforms.uAspect.value = aspect;
  uniforms.uCoverScale.value.copy(
    aspect > IMAGE_ASPECT
      ? new THREE.Vector2(1, IMAGE_ASPECT / aspect)
      : new THREE.Vector2(aspect / IMAGE_ASPECT, 1)
  );
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const breathe = BARREL_IDLE + BREATHE * Math.sin(now * 0.7);
  if (move) {
    const p = clamp01((now - move.start) / DURATION);
    const pe = easeInOutCubic(p);
    uniforms.uP.value = pe;
    uniforms.uWarp.value = breathe + BARREL_PEAK * Math.sin(Math.PI * pe);
    uniforms.uZoomFrom.value = 1 + ZOOM_OUT * clamp01(p / 0.6);
    uniforms.uZoomTo.value = 1 + ZOOM_IN * (1 - clamp01((p - 0.3) / 0.7));
    if (p >= 1) {
      current = move.to;
      move = null;
      uniforms.tFrom.value = plates[current];
      uniforms.tTo.value = plates[(current + 1) % PLATES.length];
      uniforms.uP.value = 0;
      uniforms.uZoomFrom.value = 1;
      uniforms.uZoomTo.value = 1;
    }
  } else {
    uniforms.uP.value = 0;
    uniforms.uWarp.value = breathe;
    uniforms.uZoomFrom.value = 1;
    uniforms.uZoomTo.value = 1;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

Promise.all(textures).then((loaded) => {
  plates = loaded;
  uniforms.tFrom.value = plates[0];
  uniforms.tTo.value = plates[1 % plates.length];
  fit();
  setChrome(0);
  renderer.render(scene, camera); // one synchronous frame so the page is never blank
  requestAnimationFrame(frame);
});

fit();
new ResizeObserver(fit).observe(stage);

document.querySelector('[data-next]').addEventListener('click', () => go(1, performance.now() / 1000));
document.querySelector('[data-prev]').addEventListener('click', () => go(-1, performance.now() / 1000));
