/**
 * Shader blend modes. Two plates share a WebGL plane: a base and a transparency laid over
 * it. Scroll lifts the plate, slides it to a new registration and switches how its ink
 * combines with the layer below, stepping through five blend modes computed per pixel.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BASE = '/assets/abstract-05.jpg'; // the sheet: layered dunes
const PLATE = '/assets/abstract-02.jpg'; // the transparency: concentric arcs
const MODES = [
  { name: 'Multiply', note: 'base × plate', shift: 0 },
  { name: 'Screen', note: '1 − (1 − base) × (1 − plate)', shift: 0.14 },
  { name: 'Overlay', note: 'multiply or screen, as the plate decides', shift: -0.1 },
  { name: 'Difference', note: '|base − plate|', shift: 0.07 },
  { name: 'Luminosity', note: 'base hue, plate light', shift: -0.12 },
];
const SCRUB = 1; // seconds the plate lags behind the scroll
const HOLD = 0.35; // share of each segment rested on a mode before the plate moves on
const PIXEL_RATIO = 1.5;
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-stage]');
const rows = [...document.querySelectorAll('.modes li')];
const names = [document.querySelector('[data-name-a]'), document.querySelector('[data-name-b]')];
const formula = document.querySelector('[data-formula]');

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
renderer.setClearColor(0x000000, 0);
frame.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const load = (url) =>
  new Promise((resolve) =>
    new THREE.TextureLoader().load(url, (texture) => {
      // The shader blends encoded values, exactly as CSS blend modes do, so nothing is decoded.
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      resolve(texture);
    }),
  );
const [base, plate] = await Promise.all([BASE, PLATE].map(load));

const uniforms = {
  uBase: { value: base },
  uPlate: { value: plate },
  uModeA: { value: 0 },
  uModeB: { value: 1 },
  uBlend: { value: 0 },
  uShift: { value: MODES[0].shift },
  uPlaneAspect: { value: 1 },
  uImageAspect: { value: plate.image.width / plate.image.height },
};
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uBase;
        uniform sampler2D uPlate;
        uniform float uModeA;
        uniform float uModeB;
        uniform float uBlend;
        uniform float uShift;
        uniform float uPlaneAspect;
        uniform float uImageAspect;
        varying vec2 vUv;

        // Scale UVs so the picture covers the plane without distortion.
        vec2 cover(vec2 uv) {
          float ratio = uPlaneAspect / uImageAspect;
          return ratio > 1.0 ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5) : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
        }

        float lum(vec3 c) {
          return dot(c, vec3(0.3, 0.59, 0.11));
        }

        // Pull a colour back into gamut while keeping its lightness, as the compositing spec does.
        vec3 clipColor(vec3 c) {
          float l = lum(c);
          float n = min(c.r, min(c.g, c.b));
          float x = max(c.r, max(c.g, c.b));
          if (n < 0.0) c = l + (c - l) * l / (l - n);
          if (x > 1.0) c = l + (c - l) * (1.0 - l) / (x - l);
          return c;
        }

        vec3 applyMode(float mode, vec3 b, vec3 s) {
          if (mode < 0.5) return b * s;
          if (mode < 1.5) return b + s - b * s;
          if (mode < 2.5) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, s));
          if (mode < 3.5) return abs(b - s);
          return clipColor(b + (lum(s) - lum(b)));
        }

        void main() {
          vec3 b = texture2D(uBase, cover(vUv)).rgb;
          vec3 s = texture2D(uPlate, cover(vUv + vec2(uShift, 0.0))).rgb;
          gl_FragColor = vec4(mix(applyMode(uModeA, b, s), applyMode(uModeB, b, s), uBlend), 1.0);
        }
      `,
    }),
  ),
);

const plateAt = { position: 0 };
let shown = -1;
const fade = (value, from, to) => gsap.utils.clamp(0, 1, (value - from) / (to - from));

// Position runs from mode 0 to the last mode, resting on each whole number.
const draw = () => {
  const index = Math.min(MODES.length - 2, Math.floor(plateAt.position));
  const local = plateAt.position - index;
  const t = index === 0 ? local : fade(local, HOLD, 1);
  const eased = t * t * (3 - 2 * t);
  if (index !== shown) {
    shown = index;
    uniforms.uModeA.value = index;
    uniforms.uModeB.value = index + 1;
    names[0].textContent = MODES[index].name;
    names[1].textContent = MODES[index + 1].name;
  }
  uniforms.uBlend.value = eased;
  uniforms.uShift.value = gsap.utils.interpolate(MODES[index].shift, MODES[index + 1].shift, eased);

  // The current name leaves before the next arrives; the formula and index follow the leader.
  gsap.set(names[0], { autoAlpha: 1 - fade(t, 0, 0.4), y: -fade(t, 0, 0.4) * 0.5 });
  gsap.set(names[1], { autoAlpha: fade(t, 0.6, 1), y: (1 - fade(t, 0.6, 1)) * 0.5 });
  const at = index + (t >= 0.5 ? 1 : 0);
  if (+rows[0].dataset.active !== at) {
    rows.forEach((row, i) => {
      row.classList.toggle('is-active', i === at);
      delete row.dataset.active;
    });
    rows[0].dataset.active = at;
    formula.textContent = MODES[at].note;
  }
  renderer.render(scene, camera);
};

gsap.to(plateAt, {
  position: MODES.length - 1,
  ease: 'none',
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

const resize = () => {
  const { width, height } = frame.getBoundingClientRect();
  renderer.setSize(width, height, false);
  uniforms.uPlaneAspect.value = width / height;
  shown = -1;
  draw();
};
window.addEventListener('resize', resize);
resize();

// Redraw only while the scrubbed position is moving.
let drawn = NaN;
gsap.ticker.add(() => {
  if (plateAt.position === drawn) return;
  drawn = plateAt.position;
  draw();
});
