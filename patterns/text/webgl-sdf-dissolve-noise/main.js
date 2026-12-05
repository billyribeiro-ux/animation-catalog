/**
 * Noise-threshold dissolve over a rasterised glyph mask.
 *
 * The headline is drawn to an offscreen canvas and sampled as a coverage mask. A fbm value
 * noise field assigns every fragment a release moment: fragments whose grain sits below the
 * scroll-driven threshold are gone, the iso-contour where noise crosses the threshold burns
 * as a glowing ember edge, and a thin smoke tint lingers just behind the front. A ScrollTrigger
 * scrubs the threshold across a tall track; rendering happens only when progress changes.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;             // seconds the dissolve lags behind the scroll
const THRESHOLD_START = -0.16; // noise threshold at the top of the page (fully solid)
const THRESHOLD_END = 0.58;    // threshold at the bottom; how much of the word survives
const NOISE_SCALE = 8.2;       // grain density across the word block
const EDGE_BAND = 0.05;        // width of the burning ember edge, in noise units
const SMOKE_TRAIL = 0.34;      // how far behind the front the smoke lingers
const WORD_WIDTH = 0.88;       // fraction of the viewport the word spans
const WORD = 'EVANESCE';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

async function glyphTexture() {
  await document.fonts.load('800 320px "Mona Sans Var"');
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 320px "Mona Sans Var"';
  ctx.letterSpacing = '10px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WORD, 1024, 268);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return { texture, coverage: ctx.measureText(WORD).width / canvas.width };
}

const uniforms = {
  uText: { value: null },
  uProgress: { value: THRESHOLD_START },
  uEdge: { value: EDGE_BAND },
  uNoiseScale: { value: NOISE_SCALE },
  uSmoke: { value: SMOKE_TRAIL },
  uDraw: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uText;
    uniform float uProgress, uEdge, uNoiseScale, uSmoke;
    uniform vec2 uDraw;

    float hash(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float grain(vec2 p) {
      float v = 0.0;
      float amp = 0.55;
      for (int i = 0; i < 4; i++) {
        v += amp * vnoise(p);
        p = p * 2.07 + vec2(19.19, 7.33);
        amp *= 0.5;
      }
      return v;
    }
    void main() {
      vec2 tuv = 0.5 + (vUv - vec2(0.5, 0.40)) / uDraw;
      float glyph = smoothstep(0.30, 0.62, texture2D(uText, tuv).a);

      // the noise field lives in texture space so the grain sticks to the glyphs
      vec2 np = tuv * vec2(4.0, 1.0) * uNoiseScale;
      float n = grain(np);
      float t = uProgress;

      float keep = smoothstep(t - uEdge, t + uEdge, n);
      float dx = (n - t) / (uEdge * 1.7);
      float band = exp(-(dx * dx));
      float cx = (n - t) / (uEdge * 0.8);
      float core = exp(-(cx * cx));

      float shade = 0.78 + 0.22 * vnoise(np * 1.7);
      vec3 col = vec3(0.952, 0.921, 0.855) * shade;
      col = mix(col, vec3(1.0, 0.52, 0.14), band * 0.9);
      col = mix(col, vec3(1.0, 0.86, 0.55), core * 0.95);
      float alpha = glyph * max(keep, band * 0.85);

      float smoke = glyph * smoothstep(t - uSmoke, t - uEdge * 0.6, n) * (1.0 - keep);

      vec3 bg = mix(vec3(0.086, 0.066, 0.047), vec3(0.038, 0.030, 0.024), length(vUv - vec2(0.5, 0.44)));
      vec3 outc = mix(bg, col, alpha);
      outc = mix(outc, vec3(0.157, 0.125, 0.098), smoke * 0.5);
      gl_FragColor = vec4(outc, 1.0);
    }
  `,
});

async function init() {
  const { texture, coverage } = await glyphTexture();
  uniforms.uText.value = texture;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  // the texture is drawn so the word spans WORD_WIDTH of the viewport, centred at 40% height
  const setDraw = () => {
    const drawW = Math.min(2.4, Math.max(0.4, WORD_WIDTH / coverage));
    uniforms.uDraw.value.set(drawW, (drawW * window.innerWidth) / (window.innerHeight * (2048 / 512)));
  };
  setDraw();

  const render = () => renderer.render(scene, camera);
  render();

  // One scrubbed timeline spans the whole track; the tween carries the threshold.
  const state = { progress: THRESHOLD_START };
  gsap.timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  }).to(state, {
    progress: THRESHOLD_END,
    ease: 'none',
    duration: 1,
    onUpdate() {
      uniforms.uProgress.value = state.progress;
      render();
    },
  }, 0);

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    setDraw();
    render();
  });
}

init();
