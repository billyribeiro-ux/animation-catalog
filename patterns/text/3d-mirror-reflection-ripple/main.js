/**
 * Floor reflection with a rippling waterline. The headline is rasterised once into an
 * offscreen canvas (gradient-filled), flipped and vertically squashed into a second one,
 * then every frame the reflection is drawn back in two-pixel strips whose horizontal offset
 * follows a travelling pair of sine waves — the mark stays sharp while the water shimmers.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'UNDERTOW';
const FONT_SIZE = 150; // px at the reference 720p height
const SQUASH = 0.6; // how much the reflection is vertically compressed
const STRIP = 2; // px per reflection strip
const GAP = 12; // px between the mark and the waterline
const BASE_ALPHA = 0.42; // opacity of the freshest water
const FADE_POW = 1.6; // how quickly the reflection dies with distance
const RIPPLE_AMP = 8; // px of horizontal sway at the reflection's far edge
const RIPPLE_FREQ = 0.05; // primary wave, radians per px
const RIPPLE_SPEED = 1.7; // primary wave, radians per second
const CROSS_AMP = 0.45; // share of RIPPLE_AMP carried by the cross-wave
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const swellEl = document.querySelector('[data-swell]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let floorY = 0;
let mark = null;
let flip = null;
let markX = 0;

const fontSpec = (size) => `${size}px "Mona Sans Var", "Inter Var", sans-serif`;

function buildMark() {
  const size = Math.round(FONT_SIZE * unit);
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = fontSpec(size);
  const m = measure.measureText(WORD);
  const ascent = Math.ceil(m.actualBoundingBoxAscent) + 10;
  const descent = Math.ceil(m.actualBoundingBoxDescent) + 10;
  const w = Math.ceil(m.width) + 24;

  mark = document.createElement('canvas');
  mark.width = w;
  mark.height = ascent + descent;
  const g = mark.getContext('2d');
  g.font = fontSpec(size);
  const grad = g.createLinearGradient(0, 0, 0, mark.height);
  grad.addColorStop(0, '#f2fffb');
  grad.addColorStop(1, '#8fd2c4');
  g.fillStyle = grad;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText(WORD, w / 2, ascent);

  flip = document.createElement('canvas');
  flip.width = w;
  flip.height = Math.max(2, Math.round(mark.height * SQUASH));
  const f = flip.getContext('2d');
  f.setTransform(1, 0, 0, -SQUASH, 0, flip.height);
  f.drawImage(mark, 0, 0);
  // Tint the mirrored copy cooler and fainter than the mark itself.
  f.globalCompositeOperation = 'source-atop';
  f.fillStyle = 'rgba(96, 190, 205, 0.3)';
  f.fillRect(0, 0, flip.width, flip.height / SQUASH);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.35, Math.min(W / 1280, H / 720)));
  floorY = Math.round(H * 0.6);
  buildMark();
  markX = Math.round(W / 2 - mark.width / 2);
}
window.addEventListener('resize', layout);
layout();

function render(t) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a2e33');
  bg.addColorStop(1, '#04161b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, floorY, 0, W / 2, floorY, W * 0.5);
  glow.addColorStop(0, 'rgba(94, 232, 205, 0.1)');
  glow.addColorStop(1, 'rgba(94, 232, 205, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.drawImage(mark, markX, floorY - GAP - mark.height);

  // The waterline itself.
  ctx.fillStyle = 'rgba(94, 224, 201, 0.5)';
  ctx.fillRect(markX - 40, floorY, mark.width + 80, 1.5);

  // The reflection: strip by strip, each row swayed by travelling sine waves.
  const top = floorY + Math.round(GAP * 0.4);
  for (let sy = 0; sy < flip.height; sy += STRIP) {
    const u = sy / flip.height;
    const amp = RIPPLE_AMP * (0.22 + u);
    const phase = sy * RIPPLE_FREQ + t * RIPPLE_SPEED;
    const dx = Math.sin(phase) * amp + Math.sin(phase * 1.9 + 1.3) * amp * CROSS_AMP;
    ctx.globalAlpha = BASE_ALPHA * (1 - u) ** FADE_POW;
    ctx.drawImage(flip, 0, sy, flip.width, STRIP, markX + dx, top + sy, flip.width, STRIP);
  }
  ctx.globalAlpha = 1;

  swellEl.textContent = `${(0.4 + 0.35 * Math.sin(t * 0.5)).toFixed(2)} m swell`;
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Rebuild the mark once the display font is really in, then keep rendering.
document.fonts.ready.then(layout);
