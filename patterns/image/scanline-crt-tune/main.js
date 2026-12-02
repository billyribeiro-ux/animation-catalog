/**
 * Scanline CRT tune: scroll scrubs a broadcast monitor image from horizontal scanline
 * jitter, separated RGB phosphor channels, and bright phosphor bloom into a clean,
 * locked display.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the tuning lags behind scroll
const MAX_JITTER = 34; // max horizontal scanline shear in pixels at scroll 0
const MAX_RGB_SPLIT = 18; // max horizontal R/B phosphor separation in pixels
const STRIP_H = 4; // height of each horizontal scanline jitter strip
const BLOOM_STRENGTH = 0.72; // phosphor bloom overlay intensity when untuned
const SCANLINE_ALPHA = 0.56; // peak CRT dark scanline contrast when untuned
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const dotEl = document.querySelector('[data-dot]');
const modeEl = document.querySelector('[data-mode]');
const jitterEl = document.querySelector('[data-jitter]');
const rgbEl = document.querySelector('[data-rgb]');
const lockEl = document.querySelector('[data-lock]');
const fillEl = document.querySelector('[data-fill]');
const hzEl = document.querySelector('[data-hz]');

const BUF_W = 640;
const BUF_H = 400;
canvas.width = BUF_W;
canvas.height = BUF_H;

const srcCanvas = document.createElement('canvas');
const rCanvas = document.createElement('canvas');
const gCanvas = document.createElement('canvas');
const bCanvas = document.createElement('canvas');
[srcCanvas, rCanvas, gCanvas, bCanvas].forEach((c) => {
  c.width = BUF_W;
  c.height = BUF_H;
});

let ready = false;
const state = { tune: 0 };

const photo = new Image();
photo.src = '/assets/abstract-07.jpg';

function buildChannels() {
  const sctx = srcCanvas.getContext('2d');
  // Cover-fit image into 640x400 buffer.
  const imgRatio = photo.naturalWidth / photo.naturalHeight;
  const bufRatio = BUF_W / BUF_H;
  let sw = photo.naturalWidth;
  let sh = photo.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (imgRatio > bufRatio) {
    sw = photo.naturalHeight * bufRatio;
    sx = (photo.naturalWidth - sw) * 0.5;
  } else {
    sh = photo.naturalWidth / bufRatio;
    sy = (photo.naturalHeight - sh) * 0.5;
  }
  sctx.drawImage(photo, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);

  const raw = sctx.getImageData(0, 0, BUF_W, BUF_H);
  const src = raw.data;

  const rImg = new ImageData(BUF_W, BUF_H);
  const gImg = new ImageData(BUF_W, BUF_H);
  const bImg = new ImageData(BUF_W, BUF_H);

  for (let i = 0; i < src.length; i += 4) {
    rImg.data[i] = src[i];
    rImg.data[i + 3] = 255;

    gImg.data[i + 1] = src[i + 1];
    gImg.data[i + 3] = 255;

    bImg.data[i + 2] = src[i + 2];
    bImg.data[i + 3] = 255;
  }

  rCanvas.getContext('2d').putImageData(rImg, 0, 0);
  gCanvas.getContext('2d').putImageData(gImg, 0, 0);
  bCanvas.getContext('2d').putImageData(bImg, 0, 0);
  ready = true;
}

function drawCRT(tune) {
  const clamped = Math.max(0, Math.min(1, tune));
  const noiseAmt = Math.pow(1 - clamped, 1.45);
  const splitAmt = Math.pow(1 - clamped, 1.35);

  // Update telemetry readouts.
  const curJitter = MAX_JITTER * noiseAmt;
  const curRgb = MAX_RGB_SPLIT * splitAmt;
  const pct = Math.round(clamped * 100);

  jitterEl.textContent = `±${curJitter.toFixed(1)} px`;
  rgbEl.textContent = `${curRgb.toFixed(1)} px`;
  lockEl.textContent = `${String(pct).padStart(2, '0')}%`;
  fillEl.style.width = `${pct}%`;
  hzEl.textContent = `${(58.12 + 1.88 * clamped).toFixed(2)} Hz`;

  if (clamped > 0.92) {
    modeEl.textContent = 'SYNC LOCKED · CLEAN';
    modeEl.style.color = '#7cf5c7';
    dotEl.style.background = '#7cf5c7';
    dotEl.style.boxShadow = '0 0 12px rgba(124, 245, 199, 0.85)';
  } else if (clamped > 0.35) {
    modeEl.textContent = 'CONVERGING · PHASE';
    modeEl.style.color = '#f6d265';
    dotEl.style.background = '#f6d265';
    dotEl.style.boxShadow = '0 0 12px rgba(246, 210, 101, 0.8)';
  } else {
    modeEl.textContent = 'NO SYNC · SCANNING';
    modeEl.style.color = '#f6a64c';
    dotEl.style.background = '#f6a64c';
    dotEl.style.boxShadow = '0 0 12px rgba(246, 166, 76, 0.85)';
  }

  if (!ready) return;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#050709';
  ctx.fillRect(0, 0, BUF_W, BUF_H);

  if (clamped > 0.985) {
    // Locked display: draw clean crisp source with whisper-thin reference scanline texture.
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let y = 0; y < BUF_H; y += 3) {
      ctx.fillRect(0, y, BUF_W, 1);
    }
    return;
  }

  // 1. Additive RGB phosphor channels with horizontal scanline jitter & convergence split.
  ctx.globalCompositeOperation = 'lighter';
  const rollY = Math.round(noiseAmt * 38);

  for (let y = 0; y < BUF_H; y += STRIP_H) {
    const sy = (y + rollY) % BUF_H;
    const h = Math.min(STRIP_H, BUF_H - sy);
    const wave =
      Math.sin(y * 0.09 + clamped * 14) * 0.55 +
      Math.sin(y * 0.31 - clamped * 27) * 0.35 +
      Math.cos(y * 0.67 + clamped * 41) * 0.28;

    // Occasional horizontal sync tear spikes at low tune values.
    const band = Math.sin(y * 0.045 + clamped * 9);
    const tear = band > 0.84 ? Math.sin(y * 1.3) * 1.45 : 0;
    const dx = (wave + tear) * curJitter;

    const rShift = dx + curRgb;
    const gShift = dx;
    const bShift = dx - curRgb;

    ctx.drawImage(rCanvas, 0, sy, BUF_W, h, rShift, y, BUF_W, h);
    ctx.drawImage(gCanvas, 0, sy, BUF_W, h, gShift, y, BUF_W, h);
    ctx.drawImage(bCanvas, 0, sy, BUF_W, h, bShift, y, BUF_W, h);
  }

  // 2. Phosphor bloom pass: soft overdriven vertical/horizontal glow that fades on lock.
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = BLOOM_STRENGTH * noiseAmt;
  ctx.drawImage(srcCanvas, -curRgb * 0.5, -2, BUF_W + curRgb, BUF_H + 4);

  // Rolling luminous vertical blanking hum bar.
  const barY = (0.28 + clamped * 0.58) * BUF_H;
  const barH = 54 + noiseAmt * 44;
  const humGrad = ctx.createLinearGradient(0, barY - barH, 0, barY + barH);
  humGrad.addColorStop(0, 'rgba(124, 245, 199, 0)');
  humGrad.addColorStop(0.5, `rgba(175, 250, 225, ${(0.32 * noiseAmt).toFixed(3)})`);
  humGrad.addColorStop(1, 'rgba(124, 245, 199, 0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = humGrad;
  ctx.fillRect(0, barY - barH, BUF_W, barH * 2);

  // 3. Horizontal CRT scanline grille that settles from stark shadow lines to fine mask.
  ctx.globalCompositeOperation = 'source-over';
  const lineAlpha = 0.08 + SCANLINE_ALPHA * noiseAmt;
  ctx.fillStyle = `rgba(3, 6, 9, ${lineAlpha.toFixed(3)})`;
  for (let y = 0; y < BUF_H; y += 3) {
    ctx.fillRect(0, y, BUF_W, 1.5);
  }

  // Faint horizontal sync snow bursts when far from lock.
  if (noiseAmt > 0.12) {
    ctx.fillStyle = `rgba(210, 248, 236, ${(0.42 * noiseAmt).toFixed(3)})`;
    for (let i = 0; i < 18; i++) {
      const sy = ((i * 73 + Math.round(clamped * 310)) % (BUF_H - 4));
      const sx = ((i * 197 + Math.round(clamped * 420)) % (BUF_W - 90));
      const sw = 28 + ((i * 37) % 110) * noiseAmt;
      ctx.fillRect(sx, sy, sw, 1.5);
    }
  }
}

photo.addEventListener('load', () => {
  buildChannels();
  drawCRT(state.tune);
});
if (photo.complete && photo.naturalWidth > 0) {
  buildChannels();
}

// Render initial untuned frame before timeline creation.
drawCRT(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  tune: 1,
  onUpdate: () => drawCRT(state.tune),
}, 0);

window.addEventListener('resize', () => {
  drawCRT(state.tune);
  ScrollTrigger.refresh();
});
