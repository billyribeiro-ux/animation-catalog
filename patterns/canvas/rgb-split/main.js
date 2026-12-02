/**
 * Additive RGB channel splitting on an image using a 2D canvas.
 *
 * Extracts pure R, G and B plates once on image load into three offscreen canvases, then
 * composites them with globalCompositeOperation = 'lighter' at animated prism offsets plus
 * horizontal chromatic shear bands. Because zero pixel loops run inside requestAnimationFrame,
 * the additive fringes render crisply even under software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPLIT = 38; // max CSS px separation radius during peak dispersion
const ORBIT_SPEED = 1.65; // radians/sec rotating the RGB split vector
const BAND_COUNT = 6; // horizontal chromatic tear bands with extra channel displacement
const POINTER_PULL = 26; // extra px offset when the pointer moves across the hero
const BUFFER_W = 480; // width of the pre-extracted R/G/B channel plates
const IMAGE_SRC = '/assets/sequence/frame-018.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const rOut = document.querySelector('[data-r]');
const gOut = document.querySelector('[data-g]');
const bOut = document.querySelector('[data-b]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let plateW = BUFFER_W;
let plateH = 300;
const drawRect = { x: 0, y: 0, w: 1, h: 1 };

// Three pre-extracted channel canvases (computed once when image loads).
const chR = document.createElement('canvas');
const chG = document.createElement('canvas');
const chB = document.createElement('canvas');
const rCtx = chR.getContext('2d');
const gCtx = chG.getContext('2d');
const bCtx = chB.getContext('2d');

const sourceImg = new Image();
let imageReady = false;

const pointer = { tx: 0, ty: 0, x: 0, y: 0 };

function hash(n) {
  let x = (n | 0) * 1664525 + 1013904223;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function extractChannels() {
  plateW = BUFFER_W;
  plateH = imageReady
    ? Math.max(120, Math.round(BUFFER_W * (sourceImg.naturalHeight / sourceImg.naturalWidth)))
    : 300;

  chR.width = chG.width = chB.width = plateW;
  chR.height = chG.height = chB.height = plateH;

  // Draw source onto rCtx temporarily to extract pixel data once.
  rCtx.fillStyle = '#090b12';
  rCtx.fillRect(0, 0, plateW, plateH);
  if (imageReady) {
    rCtx.drawImage(sourceImg, 0, 0, plateW, plateH);
  } else {
    // Fallback crisp metallic rings before image finishes loading.
    rCtx.strokeStyle = '#ffffff';
    rCtx.lineWidth = 18;
    rCtx.beginPath();
    rCtx.arc(plateW * 0.56, plateH * 0.5, plateH * 0.3, 0, Math.PI * 2);
    rCtx.stroke();
  }

  const srcData = rCtx.getImageData(0, 0, plateW, plateH);
  const src = srcData.data;
  const redImg = rCtx.createImageData(plateW, plateH);
  const grnImg = gCtx.createImageData(plateW, plateH);
  const bluImg = bCtx.createImageData(plateW, plateH);
  const rd = redImg.data;
  const gd = grnImg.data;
  const bd = bluImg.data;

  for (let i = 0; i < src.length; i += 4) {
    // Lift the dark studio backdrop cleanly to pure black so additive compositing leaves zero edge seams.
    const r = Math.min(255, Math.max(0, (src[i] - 28) * 1.14));
    const g = Math.min(255, Math.max(0, (src[i + 1] - 28) * 1.14));
    const b = Math.min(255, Math.max(0, (src[i + 2] - 28) * 1.14));

    rd[i] = r;
    rd[i + 3] = 255;

    gd[i + 1] = g;
    gd[i + 3] = 255;

    bd[i + 2] = b;
    bd[i + 3] = 255;
  }

  rCtx.putImageData(redImg, 0, 0);
  gCtx.putImageData(grnImg, 0, 0);
  bCtx.putImageData(bluImg, 0, 0);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Cover-fit image slightly biased right so the sculpture balances the left headline.
  const scale = Math.max((width * 0.92) / plateW, (height * 0.92) / plateH);
  drawRect.w = plateW * scale;
  drawRect.h = plateH * scale;
  drawRect.x = width * 0.58 - drawRect.w * 0.5;
  drawRect.y = (height - drawRect.h) * 0.5;
}

function fmt(v) {
  const n = Math.round(v);
  return `${n >= 0 ? '+' : '-'}${String(Math.abs(n)).padStart(2, '0')}`;
}

function render(nowSec) {
  pointer.x += (pointer.tx - pointer.x) * 0.14;
  pointer.y += (pointer.ty - pointer.y) * 0.14;

  // Dynamic dispersion envelope: swings visibly between tight split and wide prism spread.
  const angle = nowSec * ORBIT_SPEED + 0.35;
  const pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(nowSec * 2.25 - 0.3));
  const amp = MAX_SPLIT * pulse;

  const rx = Math.cos(angle) * amp + pointer.x * POINTER_PULL;
  const ry = Math.sin(angle) * amp * 0.55 + pointer.y * POINTER_PULL * 0.6;
  const gx = Math.cos(angle + (Math.PI * 2) / 3) * amp * 0.28;
  const gy = Math.sin(angle + (Math.PI * 2) / 3) * amp * 0.22;
  const bx = -rx * 1.05;
  const by = -ry * 1.05;

  // 1. Deep dark background so additive R+G+B recombination is true to optical physics.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, width, height);

  // 2. Additive three-plate RGB composite.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(chR, drawRect.x + rx, drawRect.y + ry, drawRect.w, drawRect.h);
  ctx.drawImage(chG, drawRect.x + gx, drawRect.y + gy, drawRect.w, drawRect.h);
  ctx.drawImage(chB, drawRect.x + bx, drawRect.y + by, drawRect.w, drawRect.h);
  ctx.restore();

  // 3. Horizontal prismatic tear bands for extra dynamic channel separation.
  const step = Math.floor(nowSec * 6.5) + 1;
  for (let i = 0; i < BAND_COUNT; i++) {
    const k = step * 83 + i * 29;
    const normY = 0.08 + hash(k) * 0.84;
    const normH = 0.018 + hash(k + 1) * 0.055;
    const sy = Math.floor(normY * plateH);
    const sh = Math.max(2, Math.floor(normH * plateH));
    const dy = drawRect.y + normY * drawRect.h;
    const dh = normH * drawRect.h;
    const extra = (hash(k + 2) - 0.5) * 2 * (26 + amp * 1.15);

    ctx.fillStyle = '#07080d';
    ctx.fillRect(0, dy, width, dh);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(chR, 0, sy, plateW, sh, drawRect.x + rx + extra, dy + ry * 0.5, drawRect.w, dh);
    ctx.drawImage(chG, 0, sy, plateW, sh, drawRect.x + gx, dy + gy * 0.5, drawRect.w, dh);
    ctx.drawImage(chB, 0, sy, plateW, sh, drawRect.x + bx - extra, dy + by * 0.5, drawRect.w, dh);
    ctx.restore();
  }

  // 4. Subtle RGB registration crosshairs in top-right corner mirroring live offset vector.
  const cx = width - 72;
  const cy = 62;
  const drawCross = (ox, oy, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + ox - 11, cy + oy);
    ctx.lineTo(cx + ox + 11, cy + oy);
    ctx.moveTo(cx + ox, cy + oy - 11);
    ctx.lineTo(cx + ox, cy + oy + 11);
    ctx.stroke();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawCross(rx * 0.32, ry * 0.32, '#ff2a55');
  drawCross(gx * 0.32, gy * 0.32, '#2eff78');
  drawCross(bx * 0.32, by * 0.32, '#289cff');
  ctx.restore();

  if (rOut) rOut.textContent = `R ${fmt(rx)}, ${fmt(ry)}`;
  if (gOut) gOut.textContent = `G ${fmt(gx)}, ${fmt(gy)}`;
  if (bOut) bOut.textContent = `B ${fmt(bx)}, ${fmt(by)}`;
}

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointer.tx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
  pointer.ty = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
});
hero.addEventListener('pointerleave', () => {
  pointer.tx = 0;
  pointer.ty = 0;
});

extractChannels();
new ResizeObserver(layout).observe(hero);
layout();

sourceImg.onload = () => {
  imageReady = true;
  extractChannels();
  layout();
  render(performance.now() / 1000);
};
sourceImg.src = IMAGE_SRC;

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
