/**
 * ASCII shader. A glyph ramp is baked into an atlas; the fragment shader lays a character grid
 * over the page, reads the light at the centre of each cell and prints the character that
 * matches it. Scroll re-screens the photograph at a coarser grid.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/sequence/frame-024.jpg'; // the photograph being set in type
const RAMP = ' .:;+=xX#%@'; // characters from a blank cell to the densest one
const GLYPH = [40, 72]; // atlas cell for one character, in pixels
const COLS_MAX = 150; // characters across the page at the top of the scroll
const COLS_MIN = 52; // characters across at the end of the scroll
const OFFSET = [0.06, 0]; // shifts the photograph inside the page, in UV units
const BLACK = 0.08; // tone that prints as a blank cell
const WHITE = 0.92; // tone that prints the densest character
const TINT = 0.6; // how much of the photograph's colour the characters keep
const INK = '#ebe4d6'; // character colour before the tint
const PAPER = '#0d0e12'; // the page behind the characters
const SCRUB = 1; // seconds the re-screening lags behind the scroll
const PIXEL_RATIO = 1.5;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const colsOut = document.querySelector('[data-cols]');
const rowsOut = document.querySelector('[data-rows]');

// Bake the ramp: one column per character, centred, in the page's own sans so no system
// monospace font is needed.
const atlas = document.createElement('canvas');
atlas.width = GLYPH[0] * RAMP.length;
atlas.height = GLYPH[1];
const pen = atlas.getContext('2d');
await document.fonts.load(`700 ${Math.round(GLYPH[1] * 0.86)}px "Inter Var"`);
pen.font = `700 ${Math.round(GLYPH[1] * 0.86)}px "Inter Var", system-ui, sans-serif`;
pen.textAlign = 'center';
pen.textBaseline = 'middle';
pen.fillStyle = '#fff';
[...RAMP].forEach((glyph, at) => pen.fillText(glyph, (at + 0.5) * GLYPH[0], GLYPH[1] * 0.56));

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const image = await new Promise((resolve) =>
  new THREE.TextureLoader().load(IMAGE, (texture) => {
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    resolve(texture);
  }),
);
const glyphs = new THREE.CanvasTexture(atlas); // mipmapped, so fine grids resolve to clean tone
const rgb = (hex) => new THREE.Vector3(...[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255));

const uniforms = {
  uImage: { value: image },
  uAtlas: { value: glyphs },
  uCols: { value: COLS_MAX },
  uPlaneAspect: { value: 1 },
  uImageAspect: { value: image.image.width / image.image.height },
  uCellAspect: { value: GLYPH[1] / GLYPH[0] },
  uLevels: { value: RAMP.length },
  uLod: { value: 0 },
  uOffset: { value: new THREE.Vector2(...OFFSET) },
  uBlack: { value: BLACK },
  uWhite: { value: WHITE },
  uTint: { value: TINT },
  uInk: { value: rgb(INK) },
  uPaper: { value: rgb(PAPER) },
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
        uniform sampler2D uImage;
        uniform sampler2D uAtlas;
        uniform float uCols;
        uniform float uPlaneAspect;
        uniform float uImageAspect;
        uniform float uCellAspect;
        uniform float uLevels;
        uniform float uLod;
        uniform vec2 uOffset;
        uniform float uBlack;
        uniform float uWhite;
        uniform float uTint;
        uniform vec3 uInk;
        uniform vec3 uPaper;
        varying vec2 vUv;

        // Scale UVs so the picture covers the plane without distortion.
        vec2 cover(vec2 uv) {
          float ratio = uPlaneAspect / uImageAspect;
          vec2 c = ratio > 1.0 ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5) : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
          return c + uOffset;
        }

        void main() {
          // A grid of cells, each as tall as a character is wide.
          vec2 cells = vec2(uCols, floor(uCols * uPlaneAspect / uCellAspect));
          vec2 grid = (vUv - 0.5) * cells + 0.5;
          vec2 cell = floor(grid);

          // The light at the centre of the cell picks one character from the ramp.
          vec3 source = texture2D(uImage, cover(cell / cells + 0.5)).rgb;
          float luma = dot(source, vec3(0.299, 0.587, 0.114));
          float tone = clamp((luma - uBlack) / (uWhite - uBlack), 0.0, 1.0);
          float level = min(uLevels - 1.0, floor(tone * uLevels));
          vec2 atlasUv = vec2((level + fract(grid.x)) / uLevels, fract(grid.y));
          float glyph = textureLod(uAtlas, atlasUv, uLod).r;

          // Characters keep some of the photograph's colour; the rest is the page ink.
          vec3 tinted = source / max(luma, 0.02) * 0.72;
          gl_FragColor = vec4(mix(uPaper, mix(uInk, tinted, uTint), glyph), 1.0);
        }
      `,
    }),
  ),
);

const screen = { progress: 0 };
const rows = () => Math.floor(uniforms.uCols.value * uniforms.uPlaneAspect.value / uniforms.uCellAspect.value);
const draw = () => {
  // The grid coarsens geometrically, so every step reads as "one size bigger".
  uniforms.uCols.value = Math.round(COLS_MAX * (COLS_MIN / COLS_MAX) ** screen.progress);
  // Sample the atlas at the mip level that matches the cell size on screen.
  uniforms.uLod.value = Math.max(0, Math.log2((GLYPH[0] * uniforms.uCols.value) / renderer.domElement.width));
  colsOut.textContent = uniforms.uCols.value;
  rowsOut.textContent = rows();
  renderer.render(scene, camera);
};

gsap.to(screen, {
  progress: 1,
  ease: 'none',
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

const resize = () => {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  uniforms.uPlaneAspect.value = width / height;
  draw();
};
window.addEventListener('resize', resize);
resize();

// Redraw only while the scrubbed progress is moving.
let drawn = -1;
gsap.ticker.add(() => {
  if (screen.progress === drawn) return;
  drawn = screen.progress;
  draw();
});
