/**
 * RGB channel slide registration on 2D canvas.
 *
 * A photograph is separated once on load into pure red, green, and blue offscreen plates.
 * Scroll drives all three plates from distinct offset translations and angles using additive
 * ('lighter') compositing until both the image and corner registration crosshairs lock sharp.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the channel plates lag behind scroll
const IMAGE_SRC = '/assets/abstract-02.jpg';
const RED_OFFSET = { x: -78, y: -30, deg: -3.4 };
const GREEN_OFFSET = { x: 16, y: 42, deg: 1.5 };
const BLUE_OFFSET = { x: 76, y: -22, deg: 3.6 };
const PLATE_SCALE = 0.74; // fraction of stage occupied by the centered photo plate
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const outR = document.querySelector('[data-r]');
const outG = document.querySelector('[data-g]');
const outB = document.querySelector('[data-b]');
const outStatus = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const state = { progress: 0 };

const img = new Image();
img.src = IMAGE_SRC;

let width = 1;
let height = 1;
let plates = null; // [redCanvas, greenCanvas, blueCanvas]

function buildChannelPlates() {
  if (!img.complete || !img.naturalWidth) return;
  const pw = 640;
  const ph = 400;
  const src = document.createElement('canvas');
  src.width = pw;
  src.height = ph;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, pw, ph);
  const pixels = sctx.getImageData(0, 0, pw, ph).data;

  plates = [0, 1, 2].map((channel) => {
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const cctx = c.getContext('2d');
    const out = cctx.createImageData(pw, ph);
    const dst = out.data;
    for (let i = 0; i < pixels.length; i += 4) {
      dst[i] = channel === 0 ? pixels[i] : 0;
      dst[i + 1] = channel === 1 ? pixels[i + 1] : 0;
      dst[i + 2] = channel === 2 ? pixels[i + 2] : 0;
      dst[i + 3] = 255;
    }
    cctx.putImageData(out, 0, 0);
    return c;
  });
}

function drawCrosshair(x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, size * 0.55, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlate(plateCanvas, offset, t, strokeColor, drawW, drawH) {
  const ease = 1 - Math.pow(1 - t, 3);
  const rem = 1 - ease;
  const dx = offset.x * rem;
  const dy = offset.y * rem;
  const rad = (offset.deg * rem * Math.PI) / 180;

  ctx.save();
  ctx.translate(width * 0.5 + dx, height * 0.5 + dy);
  ctx.rotate(rad);
  ctx.drawImage(plateCanvas, -drawW * 0.5, -drawH * 0.5, drawW, drawH);

  // Printer registration crosshairs outside the four corners of each separation plate.
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.25;
  const mx = drawW * 0.5 + 18;
  const my = drawH * 0.5 + 18;
  drawCrosshair(-mx, -my, 7);
  drawCrosshair(mx, -my, 7);
  drawCrosshair(-mx, my, 7);
  drawCrosshair(mx, my, 7);

  ctx.strokeRect(-drawW * 0.5 - 0.5, -drawH * 0.5 - 0.5, drawW + 1, drawH + 1);
  ctx.restore();
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#040507';
  ctx.fillRect(0, 0, width, height);

  if (!plates) return;

  const targetAspect = 16 / 10;
  let drawW = width * PLATE_SCALE;
  let drawH = drawW / targetAspect;
  if (drawH > height * 0.78) {
    drawH = height * 0.78;
    drawW = drawH * targetAspect;
  }

  const t = state.progress;
  ctx.globalCompositeOperation = 'lighter';
  drawPlate(plates[0], RED_OFFSET, t, 'rgba(255, 70, 70, 0.85)', drawW, drawH);
  drawPlate(plates[1], GREEN_OFFSET, t, 'rgba(70, 255, 110, 0.85)', drawW, drawH);
  drawPlate(plates[2], BLUE_OFFSET, t, 'rgba(80, 140, 255, 0.85)', drawW, drawH);
  ctx.globalCompositeOperation = 'source-over';

  const rem = Math.pow(1 - t, 3);
  const fmt = (val, unit) => `${val >= 0 ? '+' : ''}${val.toFixed(1)}${unit}`;
  outR.textContent = `R ${fmt(RED_OFFSET.x * rem, 'px')} · ${fmt(RED_OFFSET.deg * rem, '°')}`;
  outG.textContent = `G ${fmt(GREEN_OFFSET.x * rem, 'px')} · ${fmt(GREEN_OFFSET.deg * rem, '°')}`;
  outB.textContent = `B ${fmt(BLUE_OFFSET.x * rem, 'px')} · ${fmt(BLUE_OFFSET.deg * rem, '°')}`;
  outStatus.textContent =
    t > 0.96 ? 'REGISTERED · LOCKED' : `CONVERGING · ${String(Math.round(t * 100)).padStart(2, '0')}%`;
}

function resize() {
  width = Math.max(1, wrap.clientWidth);
  height = Math.max(1, wrap.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

img.addEventListener('load', () => {
  buildChannelPlates();
  render();
});

new ResizeObserver(resize).observe(wrap);
resize();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, onUpdate: render }, 0);
