/**
 * RGB channel separation. The photograph is baked once into three subtractive channel plates
 * (pure red, green, blue multiplied over it). On hover the plates are drawn additively at
 * split offsets, which recomposes the full-colour image when they align; a horizontal band
 * around the pointer separates harder. Leaving the plate re-registers the channels.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT = 13; // px of full channel separation on hover
const BAND_EXTRA = 2.8; // extra separation multiplier inside the band
const BAND_H = 96; // px height of the band around the pointer
const TWANG = 7.3; // Hz of the separation wobble while hovered
const PLATE_W = 800; // baked channel plate width
const PLATE_H = 500; // baked channel plate height
const IMAGE_URL = '/assets/abstract-04.jpg';
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const deltaOut = document.querySelector('[data-delta]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = IMAGE_URL;

let W = 1;
let H = 1;
let chR = null;
let chG = null;
let chB = null;
let hovered = false;
let amount = 0;
let pointerY = 0.5;
let shownY = 0.5;
let lastDelta = '';

function bakeChannel(color) {
  const c = document.createElement('canvas');
  c.width = PLATE_W;
  c.height = PLATE_H;
  const cc = c.getContext('2d');
  const k = Math.max(PLATE_W / img.width, PLATE_H / img.height);
  cc.drawImage(img, (PLATE_W - img.width * k) / 2, (PLATE_H - img.height * k) / 2, img.width * k, img.height * k);
  cc.globalCompositeOperation = 'multiply';
  cc.fillStyle = color;
  cc.fillRect(0, 0, PLATE_W, PLATE_H);
  return c;
}

function resize() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

plate.addEventListener('pointerenter', () => {
  hovered = true;
});
plate.addEventListener('pointerleave', () => {
  hovered = false;
});
window.addEventListener('pointermove', (e) => {
  const box = plate.getBoundingClientRect();
  pointerY = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
});

function drawPlates(dx, dy, stretch) {
  ctx.drawImage(chR, (W - PLATE_W * stretch) / 2 + dx, (H - PLATE_H * stretch) / 2 + dy, PLATE_W * stretch, PLATE_H * stretch);
  ctx.drawImage(chG, (W - PLATE_W * stretch) / 2, (H - PLATE_H * stretch) / 2, PLATE_W * stretch, PLATE_H * stretch);
  ctx.drawImage(chB, (W - PLATE_W * stretch) / 2 - dx, (H - PLATE_H * stretch) / 2 - dy, PLATE_W * stretch, PLATE_H * stretch);
}

function render(t) {
  shownY += (pointerY - shownY) * 0.12;
  amount += ((hovered ? 1 : 0) - amount) * 0.09;
  const wobble = amount * (0.72 + 0.28 * Math.sin(t * TWANG * Math.PI * 2)) + amount * 0.12 * Math.sin(t * 2.1);
  const dx = SHIFT * wobble;
  const dy = dx * 0.42;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#050609';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  drawPlates(dx, dy, 1);

  if (amount > 0.05) {
    const bandTop = shownY * H - BAND_H / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bandTop, W, BAND_H);
    ctx.clip();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#050609';
    ctx.fillRect(0, bandTop, W, BAND_H);
    ctx.globalCompositeOperation = 'lighter';
    drawPlates(dx * BAND_EXTRA, dy * 2, 1);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';

  const label = (SHIFT * wobble).toFixed(1);
  if (label !== lastDelta) {
    lastDelta = label;
    deltaOut.textContent = label;
  }
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

img.decode().then(() => {
  chR = bakeChannel('#ff0000');
  chG = bakeChannel('#00ff00');
  chB = bakeChannel('#0000ff');
  resize();
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame(frame);
});
