/**
 * God rays through letter gaps: giant capitals are rasterised twice — once as a glyph mask,
 * once as a "clerestory" mask where only the gaps between the letters are bright. A radial
 * scatter pass marches every fragment toward the light and accumulates that mask, so beams
 * stream out of the letterforms and die off with distance. Scrolling pulls the title toward
 * centre and raises the light's intensity; rendering happens only while progress changes.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7;          // seconds the beams lag behind the scroll
const RAYS_SAMPLES = 56;    // scatter taps per fragment
const RAYS_DENSITY = 1.6;   // how far the march travels toward the light
const RAYS_DECAY = 0.962;   // per-tap falloff of the beams
const RAYS_WEIGHT = 0.09;   // overall beam gain
const BOOST_START = 0.15;   // light intensity at the top of the page
const BOOST_END = 0.9;      // intensity once the title reaches centre
const TITLE_START = 0.1;    // title offset above centre at the top of the page
const TITLE_END = 0.0;
const SCALE_START = 0.8;    // title scale at the top of the page
const SCALE_END = 1.0;
const LIGHT_START = 0.88;   // sun position at the top of the page
const LIGHT_END = 0.62;
const WORD_WIDTH = 0.72;    // fraction of the viewport the word spans at full scale
const WORD = 'SOL';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// Two canvases from one layout pass: the glyph alpha, and the clerestory mask whose only
// bright pixels are the gaps between and inside the letters.
async function glyphTextures() {
  await document.fonts.load('900 620px "Mona Sans Var"');
  await document.fonts.ready;
  const W = 1600;
  const H = 900;
  const gap = 110;
  const sizes = [];

  const draw = (ctx, fill) => {
    ctx.fillStyle = fill;
    ctx.font = '900 620px "Mona Sans Var"';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const widths = [...WORD].map((c) => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (WORD.length - 1);
    sizes.push([W / 2 - total / 2, total]);
    let x = W / 2 - total / 2;
    for (let i = 0; i < WORD.length; i++) {
      ctx.fillText(WORD[i], x + widths[i] / 2, 455);
      x += widths[i] + gap;
    }
  };

  const textCanvas = document.createElement('canvas');
  textCanvas.width = W;
  textCanvas.height = H;
  draw(textCanvas.getContext('2d'), '#ffffff');

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const mctx = maskCanvas.getContext('2d');
  mctx.fillStyle = '#000000';
  mctx.fillRect(0, 0, W, H);
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.roundRect(sizes[0][0] - 70, 190, sizes[0][1] + 140, 530, 40);
  mctx.fill();
  draw(mctx, '#000000');

  const mk = (canvas) => {
    const t = new THREE.CanvasTexture(canvas);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  };
  return { text: mk(textCanvas), mask: mk(maskCanvas), coverage: sizes[0][1] / W };
}

const uniforms = {
  uText: { value: null },
  uMask: { value: null },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uDraw: { value: new THREE.Vector2(1, 1) },
  uLight: { value: new THREE.Vector2(0.5, LIGHT_START) },
  uOffset: { value: new THREE.Vector2(0, TITLE_START) },
  uScale: { value: SCALE_START },
  uBoost: { value: BOOST_START },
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
    uniform sampler2D uText, uMask;
    uniform float uAspect, uScale, uBoost;
    uniform vec2 uDraw, uLight, uOffset;

    vec2 fitUv(vec2 uv) {
      return 0.5 + (uv - vec2(0.5, 0.44)) / uDraw;
    }
    vec2 titleUv(vec2 uv) {
      return (fitUv(uv) - 0.5 - uOffset) / uScale + 0.5;
    }

    void main() {
      vec2 asp = vec2(uAspect, 1.0);

      // radial scatter toward the light, accumulating the clerestory mask
      float illum = 1.0;
      float sum = 0.0;
      vec2 uv = vUv;
      vec2 stepV = (uLight - vUv) * (${RAYS_DENSITY.toFixed(2)} / float(${RAYS_SAMPLES}));
      for (int i = 0; i < ${RAYS_SAMPLES}; i++) {
        uv += stepV;
        vec2 t = clamp(titleUv(uv), 0.0, 1.0);
        sum += texture2D(uMask, t).r * illum;
        illum *= ${RAYS_DECAY.toFixed(3)};
      }
      float rays = sum * ${RAYS_WEIGHT.toFixed(2)} * uBoost;

      vec3 col = mix(vec3(0.052, 0.043, 0.032), vec3(0.016, 0.013, 0.011),
        clamp(length((vUv - vec2(0.5, 0.58)) * asp) * 0.9, 0.0, 1.0));
      col += vec3(1.0, 0.72, 0.35) * min(rays, 1.5);
      float ld = length((vUv - uLight) * asp);
      col += vec3(1.0, 0.55, 0.22) * exp(-(ld * ld) * 22.0) * (0.05 + uBoost * 0.16);

      // the capitals themselves: near-black silhouettes with a warm sunlit rim
      vec2 tt = titleUv(vUv);
      float a0 = texture2D(uText, clamp(tt, 0.0, 1.0)).a;
      float g = smoothstep(0.35, 0.62, a0);
      float rim = smoothstep(0.30, 0.48, a0) * (1.0 - smoothstep(0.48, 0.66, a0));
      col = mix(col, vec3(0.03, 0.026, 0.021), g * 0.94);
      col += vec3(1.0, 0.62, 0.28) * rim * (0.15 + uBoost * 0.5);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

async function init() {
  const textures = await glyphTextures();
  uniforms.uText.value = textures.text;
  uniforms.uMask.value = textures.mask;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  // word spans WORD_WIDTH of the viewport at full scale, centred at 44% height
  const setDraw = () => {
    const drawW = Math.min(2.4, Math.max(0.4, WORD_WIDTH / textures.coverage));
    uniforms.uDraw.value.set(drawW, (drawW * window.innerWidth) / (window.innerHeight * (1600 / 900)));
  };
  setDraw();

  const render = () => renderer.render(scene, camera);
  render();

  const apply = (p) => {
    const eased = 1 - Math.pow(1 - p, 3);
    uniforms.uBoost.value = BOOST_START + (BOOST_END - BOOST_START) * eased;
    uniforms.uOffset.value.set(0, TITLE_START + (TITLE_END - TITLE_START) * p);
    uniforms.uScale.value = SCALE_START + (SCALE_END - SCALE_START) * p;
    uniforms.uLight.value.set(0.5, LIGHT_START + (LIGHT_END - LIGHT_START) * p);
    render();
  };

  const state = { progress: 0 };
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
    progress: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      apply(state.progress);
    },
  }, 0);

  window.addEventListener('resize', () => {
    uniforms.uAspect.value = window.innerWidth / window.innerHeight;
    renderer.setSize(window.innerWidth, window.innerHeight);
    setDraw();
    apply(state.progress);
  });
}

init();
