/**
 * Kaleidoscope scrubbed by scroll.
 *
 * An abstract artwork is mirrored into N wedge-shaped clips arranged around a centre point,
 * alternating a vertical flip so adjacent wedges reflect each other like a real mirror ring.
 * Scroll progress scrubs three things at once: the ring's rotation, the symmetry count —
 * eased through 16, 7 and 11 wedges across three chapters — and a slow zoom into the source.
 * A small inset viewport shows the untouched source image next to its reflections. The whole
 * page is a pure function of progress and redraws only on change.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SEG_KEYS = [16, 7, 11]; // wedge count per chapter
const SPIN = 2.1; // radians of rotation across the full scroll
const ZOOM = [0.85, 1.35]; // zoom into the source at scroll 0 and 1
const RADIUS = 0.44; // kaleidoscope radius as a fraction of min(w, h)
const IMAGE = '/assets/abstract-07.jpg';
const TAU = Math.PI * 2;
const WINDOWS = [[-0.06, 0.3], [0.36, 0.62], [0.7, 1.06]]; // caption visibility windows
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 2;
let height = 2;
let imageReady = false;
const img = new Image();
img.onload = () => {
  imageReady = true;
  lastDrawn = -1; // the placeholder was drawn; force a repaint with the real image
  requestRender();
};
img.src = IMAGE;

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smoothStep = (t) => {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};
const smooth01 = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

function wedgeCount(p) {
  const seg = p * 2;
  if (seg < 1) return Math.round(SEG_KEYS[0] + (SEG_KEYS[1] - SEG_KEYS[0]) * smoothStep(seg));
  return Math.round(SEG_KEYS[1] + (SEG_KEYS[2] - SEG_KEYS[1]) * smoothStep(seg - 1));
}

function drawWedges(p, cx, cy, radius) {
  const n = Math.max(3, wedgeCount(p));
  const seg = TAU / n;
  const rot = 0.35 + p * SPIN;
  const cover = (radius * 2.35) / Math.hypot(img.width, img.height);
  const zoom = cover * (ZOOM[0] + (ZOOM[1] - ZOOM[0]) * p);
  const dw = img.width * zoom;
  const dh = img.height * zoom;
  for (let k = 0; k < n; k++) {
    const a0 = rot + k * seg;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius + 3, a0 - 0.006, a0 + seg + 0.006);
    ctx.closePath();
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(a0);
    if (k % 2) ctx.scale(1, -1);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }
}

function drawPlaceholder(cx, cy, radius) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, '#3a2454');
  grad.addColorStop(0.6, '#2a1a44');
  grad.addColorStop(1, '#181024');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 179, 106, 0.35)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.stroke();
  }
}

function drawRing(cx, cy, radius) {
  ctx.strokeStyle = 'rgba(217, 179, 106, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 14, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217, 179, 106, 0.3)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * TAU;
    const len = k % 6 === 0 ? 9 : 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (radius + 20), cy + Math.sin(a) * (radius + 20));
    ctx.lineTo(cx + Math.cos(a) * (radius + 20 + len), cy + Math.sin(a) * (radius + 20 + len));
    ctx.stroke();
  }
  ctx.fillStyle = '#181024';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 179, 106, 0.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#ff6a3d';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, TAU);
  ctx.fill();
}

function drawSource(cx, cy, radius) {
  const r = radius * 0.14;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  if (imageReady) {
    const s = Math.max((r * 2) / img.width, (r * 2) / img.height);
    ctx.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s);
  } else {
    ctx.fillStyle = '#3a2454';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(217, 179, 106, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  ctx.font = `500 10px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.letterSpacing = '3px';
  ctx.fillStyle = 'rgba(217, 179, 106, 0.8)';
  ctx.textAlign = 'center';
  ctx.fillText('SOURCE 07', cx, cy + r + 22);
}

function draw(p) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#181024';
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height * 0.52;
  const radius = Math.min(width, height) * RADIUS;
  if (imageReady) drawWedges(p, cx, cy, radius);
  else drawPlaceholder(cx, cy, radius);
  drawRing(cx, cy, radius);
  drawSource(width * 0.82, height * 0.82, radius);
}

function updateCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const a = WINDOWS[i][0];
    const b = WINDOWS[i][1];
    const fin = smooth01((p - a) / 0.06);
    const fout = 1 - smooth01((p - b) / 0.08);
    const alpha = Math.min(fin, fout);
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha > 0.001 ? 'visible' : 'hidden';
    el.style.transform = `translate3d(0, ${((1 - fin) * 12).toFixed(1)}px, 0)`;
  }
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

let currentProgress = 0;
let lastDrawn = -1;
function requestRender() {
  if (Math.abs(currentProgress - lastDrawn) < 0.0005) return;
  lastDrawn = currentProgress;
  draw(currentProgress);
  updateCaptions(currentProgress);
  const deg = Math.round(((0.35 + currentProgress * SPIN) * 180) / Math.PI) % 360;
  readout.textContent = `${String(deg).padStart(3, '0')}°`;
  fill.style.transform = `scaleX(${currentProgress.toFixed(4)})`;
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    currentProgress = self.progress;
    requestRender();
  },
});

window.addEventListener('resize', () => {
  layout();
  lastDrawn = -1;
  requestRender();
});

layout();
requestRender();
