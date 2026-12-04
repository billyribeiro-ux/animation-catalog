/**
 * Interlace fields merge. The frame is split once, at load, into two field canvases holding
 * the even and the odd scanlines. Per frame the two fields are drawn back onto the sheet with
 * opposite offsets that fall to zero as scroll advances, so the comb pattern visibly slides
 * together and interlocks into one crisp image. Low-opacity ghost copies trail each field
 * while it is still travelling.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const MAX_SHIFT = 96; // px each field travels sideways at scroll 0
const SHIFT_Y = 0.3; // vertical travel as a fraction of the horizontal shift
const GHOST_ALPHA = 0.22; // opacity of the motion-blur trail copies
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const aOut = document.querySelector('[data-a]');
const bOut = document.querySelector('[data-b]');
const mergeOut = document.querySelector('[data-merge]');
const stateOut = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let fieldA = null; // even scanlines
let fieldB = null; // odd scanlines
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
  if (image) splitFields();
}

function drawCover(target, targetCtx) {
  targetCtx.imageSmoothingEnabled = true;
  const scale = Math.max(target.width / image.width, target.height / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  targetCtx.drawImage(image, (target.width - dw) / 2, (target.height - dh) / 2, dw, dh);
}

// De-interlace: copy alternating 2px strips of a full-resolution cover render into the two
// field canvases.
function splitFields() {
  const full = document.createElement('canvas');
  full.width = canvas.width;
  full.height = canvas.height;
  drawCover(full, full.getContext('2d'));
  const strip = Math.max(2, Math.round(DPR));
  fieldA = document.createElement('canvas');
  fieldB = document.createElement('canvas');
  fieldA.width = fieldB.width = full.width;
  fieldA.height = fieldB.height = full.height;
  const aCtx = fieldA.getContext('2d');
  const bCtx = fieldB.getContext('2d');
  for (let y = 0; y < full.height; y += strip * 2) {
    aCtx.drawImage(full, 0, y, full.width, strip, 0, y, full.width, strip);
    bCtx.drawImage(full, 0, y + strip, full.width, strip, 0, y + strip, full.width, strip);
  }
}

function draw(at) {
  if (!fieldA) return;
  const shift = 1 - smoothstep(at);
  const ax = -shift * MAX_SHIFT;
  const bx = shift * MAX_SHIFT;
  const ay = -shift * MAX_SHIFT * SHIFT_Y;
  const by = shift * MAX_SHIFT * SHIFT_Y;

  ctx.fillStyle = '#0b0c0e';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  if (shift > 0.02) {
    ctx.globalAlpha = GHOST_ALPHA;
    ctx.drawImage(fieldA, ax * 1.7, ay * 1.7, width, height);
    ctx.drawImage(fieldB, bx * 1.7, by * 1.7, width, height);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(fieldA, ax, ay, width, height);
  ctx.drawImage(fieldB, bx, by, width, height);

  const sign = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1).padStart(5, '0')} px`;
  aOut.textContent = sign(ax);
  bOut.textContent = sign(bx);
  mergeOut.textContent = String(Math.round(at * 100)).padStart(3, '0');
  stateOut.textContent = shift <= 0.004 ? 'Interlocked' : 'Travelling';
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
img
  .decode()
  .then(() => {
    image = img;
    layout();
    draw(progress);
  })
  .catch(() => {});
