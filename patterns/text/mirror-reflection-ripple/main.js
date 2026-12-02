/**
 * Mirror Reflection Ripple.
 * Renders an inverted copy of the headline onto an offscreen 2D canvas and blits horizontal
 * scanline strips with depth-scaled sine-wave displacement and fading specular shimmer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_AMPLITUDE = 15; // max horizontal ripple displacement in CSS pixels near bottom
const WAVE_FREQUENCY = 0.085; // radians per vertical pixel for the primary surface wave
const WAVE_SPEED = 3.2; // radians per second the ripple phase travels downward
const SLICE_HEIGHT = 2; // vertical height in CSS pixels of each displaced reflection strip
const MAX_ALPHA = 0.56; // opacity of the reflection immediately below the waterline
const SHIMMER_BANDS = 7; // subtle horizontal water glint lines drifting across the reflection
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const water = document.querySelector('[data-water]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const source = document.createElement('canvas');
const srcCtx = source.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

let width = 1;
let height = 1;

function rebuildSource() {
  width = Math.max(1, water.clientWidth);
  height = Math.max(1, water.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  source.width = canvas.width;
  source.height = canvas.height;
  srcCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  srcCtx.clearRect(0, 0, width, height);

  const style = getComputedStyle(headline);
  const fontSize = parseFloat(style.fontSize);
  const letterSpacing = parseFloat(style.letterSpacing) || 0;
  const text = headline.textContent.trim();

  // Draw the mirrored headline anchored cleanly at the top waterline of the reflection canvas.
  srcCtx.save();
  srcCtx.translate(width / 2, 0);
  srcCtx.scale(1, -1);
  srcCtx.font = `600 ${fontSize}px "Mona Sans Var", sans-serif`;
  srcCtx.fillStyle = '#c8e4f5';
  srcCtx.textAlign = 'center';
  srcCtx.textBaseline = 'alphabetic';

  const chars = [...text];
  const widths = chars.map((ch) => srcCtx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + letterSpacing * (chars.length - 1);
  let cursorX = -totalWidth / 2;
  const baselineY = -Math.round(fontSize * 0.08);

  srcCtx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    srcCtx.fillText(ch, cursorX, baselineY);
    cursorX += widths[idx] + letterSpacing;
  });
  srcCtx.restore();
}

function render(seconds) {
  const t = reduced ? 0.6 : seconds;
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient water reflection gradient behind the displaced text.
  const wash = ctx.createLinearGradient(0, 0, 0, height);
  wash.addColorStop(0, 'rgba(112, 184, 224, 0.12)');
  wash.addColorStop(0.55, 'rgba(72, 134, 174, 0.04)');
  wash.addColorStop(1, 'rgba(4, 7, 11, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  const srcW = source.width;
  const sliceSrcH = Math.max(1, Math.round(SLICE_HEIGHT * DPR));

  for (let y = 0; y < height; y += SLICE_HEIGHT) {
    const depth = y / height;
    const damp = Math.pow(depth, 0.85);
    const primary = Math.sin(y * WAVE_FREQUENCY - t * WAVE_SPEED);
    const harmonic = Math.sin(y * WAVE_FREQUENCY * 1.9 + t * WAVE_SPEED * 1.35) * 0.35;
    const dx = (primary + harmonic) * WAVE_AMPLITUDE * damp;

    const alpha = MAX_ALPHA * Math.pow(1 - depth, 1.45);
    if (alpha <= 0.008) continue;

    const sy = Math.min(source.height - sliceSrcH, Math.round(y * DPR));
    ctx.globalAlpha = alpha;
    ctx.drawImage(source, 0, sy, srcW, sliceSrcH, dx, y, width, SLICE_HEIGHT + 0.5);
  }

  // Drifting horizontal water shimmer lines synced with the wave phase.
  ctx.globalAlpha = 1;
  for (let i = 0; i < SHIMMER_BANDS; i++) {
    const frac = (i + 0.5) / SHIMMER_BANDS;
    const y = frac * height * 0.86 + Math.sin(t * 1.6 + i * 1.7) * 5;
    const span = width * (0.28 + 0.22 * Math.sin(t * 1.2 + i * 2.1));
    const cx = width * 0.5 + Math.sin(t * 1.9 - i * 1.4) * (width * 0.14);
    const glow = 0.06 + 0.07 * (0.5 + 0.5 * Math.sin(t * 2.8 + i * 2.4));

    const grad = ctx.createLinearGradient(cx - span / 2, y, cx + span / 2, y);
    grad.addColorStop(0, 'rgba(165, 220, 250, 0)');
    grad.addColorStop(0.5, `rgba(185, 232, 255, ${(glow * (1 - frac * 0.6)).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(165, 220, 250, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - span / 2, y, span, 1.5);
  }
}

function frame(now) {
  render((now - startTime) / 1000);
  if (!reduced) requestAnimationFrame(frame);
}

Promise.all([
  document.fonts.ready,
  document.fonts.load('600 96px "Mona Sans Var"'),
]).then(() => {
  rebuildSource();
  render(0);
  if (!reduced) requestAnimationFrame(frame);
});

new ResizeObserver(() => {
  rebuildSource();
  render((performance.now() - startTime) / 1000);
}).observe(water);
