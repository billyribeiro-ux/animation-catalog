/**
 * Anthotype fade print. The sheet is coated in violet plant pigment; a glass negative
 * shades the image area while the sun bleaches the exposed field away, so the print
 * emerges as the surviving pigment. Scroll runs coating, then mid-fade, then the fixed
 * print. The bleach is computed per pixel on a small mask canvas built from the
 * photograph's tones.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MASK_W = 480; // mask width the bleach is computed on
const MASK_H = 300; // mask height
const EXPOSURE_MAX = 0.94; // scroll progress at which the bleach finishes
const BLEACH_GAIN = 1.45; // how strongly bright mask areas fade
const BLEACH_BIAS = 0.18; // dark-area resistance so shaded pigment survives
const NOISE = 0.14; // emulsion grain mixed into the mask
const VIOLET = [96, 58, 124]; // base RGB of the plant pigment
const PAPER = [243, 236, 217]; // bleached paper tone
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
const steps = [...document.querySelectorAll('[data-step]')];
const pct = document.querySelector('[data-pct]');

let width = 1;
let height = 1;
let sheet = { x: 0, y: 0, w: 0, h: 0 };
let coating = { x: 0, y: 0, w: 0, h: 0 };
let edge = [];
let stains = [];
let lastP = 0;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Mask: the photograph in grayscale, read once into luminance.
const image = new Image();
image.src = '/assets/abstract-05.jpg';
const mask = document.createElement('canvas');
mask.width = MASK_W;
mask.height = MASK_H;
const mctx = mask.getContext('2d', { willReadFrequently: true });
let lum = null;

function buildMask() {
  const s = Math.max(MASK_W / image.naturalWidth, MASK_H / image.naturalHeight);
  const dw = image.naturalWidth * s;
  const dh = image.naturalHeight * s;
  mctx.filter = 'grayscale(1) contrast(1.32) brightness(1.06)';
  mctx.drawImage(image, (MASK_W - dw) / 2, (MASK_H - dh) / 2, dw, dh);
  mctx.filter = 'none';
  const data = mctx.getImageData(0, 0, MASK_W, MASK_H).data;
  lum = new Float32Array(MASK_W * MASK_H);
  for (let i = 0; i < lum.length; i++) {
    lum[i] = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255;
  }
}

image.addEventListener('load', () => {
  buildMask();
  draw(lastP);
});

// The print itself is painted here, one ImageData per exposure level.
const result = document.createElement('canvas');
result.width = MASK_W;
result.height = MASK_H;
const rctx = result.getContext('2d');
const out = rctx.createImageData(MASK_W, MASK_H);

function paintPrint(e) {
  const d = out.data;
  let i4 = 0;
  for (let py = 0; py < MASK_H; py++) {
    for (let px = 0; px < MASK_W; px++, i4 += 4) {
      const h1 = ((px * 73856093) ^ (py * 19349663)) >>> 0;
      const n1 = (h1 % 1024) / 1024;
      const n2 = ((h1 >>> 10) % 1024) / 1024;
      const light = lum ? lum[i4 >> 2] + (n1 - 0.5) * NOISE : 0.5;
      const bleach = Math.min(1, Math.max(0, e * (light * BLEACH_GAIN - BLEACH_BIAS)));
      const grain = (n2 - 0.5) * 20;
      d[i4] = VIOLET[0] + grain + (PAPER[0] - VIOLET[0]) * bleach;
      d[i4 + 1] = VIOLET[1] + grain * 0.7 + (PAPER[1] - VIOLET[1]) * bleach;
      d[i4 + 2] = VIOLET[2] + grain * 0.9 + (PAPER[2] - VIOLET[2]) * bleach;
      d[i4 + 3] = 255;
    }
  }
  rctx.putImageData(out, 0, 0);
}

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

  sheet = { x: width * 0.4, y: height * 0.15, w: width * 0.54, h: height * 0.78 };
  coating = {
    x: sheet.x + sheet.w * 0.065,
    y: sheet.y + sheet.h * 0.065,
    w: sheet.w * 0.87,
    h: sheet.h * 0.87,
  };

  // Deckle edge: the sheet perimeter with a small wobble.
  edge = [];
  let rs = 5;
  const r = () => {
    rs = (rs * 48271) % 2147483647;
    return rs / 2147483647;
  };
  const wob = Math.min(sheet.w, sheet.h) * 0.012;
  const push = (px, py) => edge.push([px + (r() - 0.5) * wob * 2, py + (r() - 0.5) * wob * 2]);
  const seg = 26;
  for (let i = 0; i <= seg; i++) push(sheet.x + (i / seg) * sheet.w, sheet.y);
  for (let i = 1; i <= seg; i++) push(sheet.x + sheet.w, sheet.y + (i / seg) * sheet.h);
  for (let i = 1; i <= seg; i++) push(sheet.x + sheet.w - (i / seg) * sheet.w, sheet.y + sheet.h);
  for (let i = 1; i < seg; i++) push(sheet.x, sheet.y + sheet.h - (i / seg) * sheet.h);

  // Pigment stains along the deckle margin.
  stains = [];
  const mx = sheet.x + (coating.x - sheet.x) / 2;
  const mxR = sheet.x + sheet.w - (coating.x - sheet.x) / 2;
  const my = sheet.y + (coating.y - sheet.y) / 2;
  const myB = sheet.y + sheet.h - (coating.y - sheet.y) / 2;
  for (let i = 0; i < 18; i++) {
    const side = i % 4;
    const t = r();
    let cx;
    let cy;
    if (side === 0) {
      cx = sheet.x + t * sheet.w;
      cy = my + (r() - 0.5) * 8;
    } else if (side === 1) {
      cx = mxR + (r() - 0.5) * 8;
      cy = sheet.y + t * sheet.h;
    } else if (side === 2) {
      cx = sheet.x + t * sheet.w;
      cy = myB + (r() - 0.5) * 8;
    } else {
      cx = mx + (r() - 0.5) * 8;
      cy = sheet.y + t * sheet.h;
    }
    stains.push({ cx, cy, rx: 8 + r() * 14, ry: 6 + r() * 10, rot: r() * Math.PI, a: 0.28 + r() * 0.25 });
  }
}

function drawNegative(cx, cy, w, alpha, rot, lifted) {
  const h = w / 1.6;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(40, 30, 20, 0.4)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 24 + 26 * lifted;
  ctx.fillStyle = 'rgba(24, 20, 30, 0.92)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 8);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 5);
  ctx.clip();
  ctx.filter = 'invert(1) contrast(1.15)';
  const box = { x: -w / 2 + 5, y: -h / 2 + 5, w: w - 10, h: h - 10 };
  const s = Math.max(box.w / MASK_W, box.h / MASK_H);
  const dw = MASK_W * s;
  const dh = MASK_H * s;
  ctx.drawImage(mask, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
  ctx.filter = 'none';
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = w * 0.03;
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h / 2);
  ctx.lineTo(-w * 0.12, h / 2);
  ctx.stroke();
  ctx.lineWidth = w * 0.015;
  ctx.beginPath();
  ctx.moveTo(w * 0.16, -h / 2);
  ctx.lineTo(w * 0.26, h / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 8);
  ctx.stroke();
  ctx.restore();
}

function draw(p) {
  lastP = p = clamp01(p);
  const e = Math.pow(clamp01(p / EXPOSURE_MAX), 0.9);
  paintPrint(e);
  const sunX = width * 0.84;
  const sunY = height * 0.07;
  const sunR = Math.min(width, height) * 0.065;

  // Sky, rays and sun.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#f6ecd2');
  sky.addColorStop(1, '#eadcbd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = `rgba(255, 196, 110, ${(0.07 + 0.07 * e).toFixed(3)})`;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.32 + (i / 8) * 0.62);
    const len = height * 0.85;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(sunX + dx * len - dy * 14, sunY + dy * len + dx * 14);
    ctx.lineTo(sunX + dx * len + dy * 14, sunY + dy * len - dx * 14);
    ctx.closePath();
    ctx.fill();
  }
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.4);
  halo.addColorStop(0, 'rgba(255, 208, 122, 0.85)');
  halo.addColorStop(1, 'rgba(255, 208, 122, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd48e';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // The coated sheet with its deckle edge.
  ctx.save();
  ctx.shadowColor = 'rgba(96, 72, 40, 0.4)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 18;
  ctx.beginPath();
  edge.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = '#f8f3e7';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  edge.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(120, 96, 60, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Emulsion staining the deckle; the bleach takes most of it back.
  const stainKeep = 1 - 0.75 * e;
  ctx.fillStyle = `rgb(${VIOLET[0]}, ${VIOLET[1]}, ${VIOLET[2]})`;
  for (const st of stains) {
    ctx.globalAlpha = st.a * stainKeep;
    ctx.beginPath();
    ctx.ellipse(st.cx, st.cy, st.rx, st.ry, st.rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The coated field, fading from violet toward paper as the exposure runs.
  ctx.save();
  ctx.beginPath();
  ctx.rect(coating.x, coating.y, coating.w, coating.h);
  ctx.clip();
  const tgtA = coating.w / coating.h;
  let sw = MASK_W;
  let sh = MASK_H;
  let sx = 0;
  let sy = 0;
  if (MASK_W / MASK_H > tgtA) {
    sw = MASK_H * tgtA;
    sx = (MASK_W - sw) / 2;
  } else {
    sh = MASK_W / tgtA;
    sy = (MASK_H - sh) / 2;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(result, sx, sy, sw, sh, coating.x, coating.y, coating.w, coating.h);
  ctx.restore();

  // The glass negative: resting on the coating, lifted as exposure runs, gone at the end.
  const liftT = clamp01((p - 0.12) / 0.3);
  const removeT = clamp01((p - 0.6) / 0.12);
  if (removeT < 1) {
    const negW = sheet.w * 0.46;
    const cx = sheet.x + sheet.w / 2 + width * 0.01;
    const cy = sheet.y + sheet.h * 0.46 - height * 0.26 * liftT;
    drawNegative(cx, cy, negW, 1 - removeT, -0.05 - 0.04 * liftT, liftT);
  }

  // Readouts agree with the drawing.
  const stage = p < 0.18 ? 0 : p < 0.68 ? 1 : 2;
  steps.forEach((el, i) => el.classList.toggle('on', i === stage));
  pct.textContent = String(Math.round(e * 100));
}

ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  draw(lastP);
});

layout();
draw(0);
