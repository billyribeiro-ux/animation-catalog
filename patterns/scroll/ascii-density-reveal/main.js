/**
 * ASCII density reveal. The image is sampled once into a grid whose cells match the monospace
 * glyph metrics, each cell holding a darkness value. A scroll-driven density window decides
 * which cells typeset at all: near the top of the page only the darkest cells clear the cut
 * and print as periods; as the window widens more cells join and every cell climbs the ten
 * step ramp toward dense shading, ending as full ASCII art.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-06.jpg';
const FONT_SIZE = 13; // px of the monospace glyph
const LINE_HEIGHT = 12.6; // px between cell rows
const RAMP = ' .:-=+*#%@'; // index 0 is never drawn; visible glyphs start at '.'
const START_CUT = 0.92; // darkness a cell needs at scroll 0 to print at all
const GLYPH_COLOR = '#e8e3d6';
const BG = '#0b0d10';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const glyphsOut = document.querySelector('[data-glyphs]');
const densityOut = document.querySelector('[data-density]');
const windowOut = document.querySelector('[data-window]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let charW = 8;
let cols = 1;
let rows = 1;
let lum = null; // Float32Array darkness per cell
let progress = 0;

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

function layout() {
  width = Math.max(2, hero.clientWidth);
  height = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.font = `500 ${FONT_SIZE}px ${MONO}`;
  charW = ctx.measureText('M').width;
  cols = Math.max(4, Math.floor(width / charW));
  rows = Math.max(4, Math.floor(height / LINE_HEIGHT));
  if (image) sample();
}

function sample() {
  const work = document.createElement('canvas');
  work.width = cols;
  work.height = rows;
  const workCtx = work.getContext('2d', { willReadFrequently: true });
  workCtx.imageSmoothingEnabled = true;
  const scale = Math.max(cols / image.width, rows / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  workCtx.drawImage(image, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
  const data = workCtx.getImageData(0, 0, cols, rows).data;
  lum = new Float32Array(cols * rows);
  for (let i = 0, px = 0; i < lum.length; i++, px += 4) {
    const bright = (0.2126 * data[px] + 0.7152 * data[px + 1] + 0.0722 * data[px + 2]) / 255;
    lum[i] = 1 - bright;
  }
}

function draw(at) {
  if (!lum) return;
  const eased = smoothstep(at);
  const cut = START_CUT * (1 - eased);
  const span = Math.max(0.3, 1 - cut);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  ctx.font = `500 ${FONT_SIZE}px ${MONO}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = GLYPH_COLOR;
  let count = 0;
  for (let row = 0; row < rows; row++) {
    const y = row * LINE_HEIGHT + LINE_HEIGHT / 2 + 3;
    const base = row * cols;
    for (let col = 0; col < cols; col++) {
      const darkness = lum[base + col];
      if (darkness <= cut) continue;
      const f = Math.min(1, (darkness - cut) / span);
      const glyph = RAMP[1 + Math.round(f * (RAMP.length - 2))];
      ctx.globalAlpha = 0.4 + 0.6 * f;
      ctx.fillText(glyph, col * charW, y);
      count++;
    }
  }
  ctx.globalAlpha = 1;
  glyphsOut.textContent = String(count).padStart(5, '0');
  densityOut.textContent = `${((count / (cols * rows)) * 100).toFixed(1).padStart(4, '0')}%`;
  windowOut.textContent = (1 - cut).toFixed(2).padStart(4, '0');
}

function update(to) {
  progress = to;
  draw(progress);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    update(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  draw(progress);
});

const img = new Image();
img.src = IMAGE_SRC;
Promise.all([img.decode(), document.fonts.ready])
  .then(() => {
    image = img;
    layout();
    draw(progress);
  })
  .catch(() => {});
