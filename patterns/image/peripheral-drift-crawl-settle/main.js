/**
 * Peripheral-drift crawl and settle. The plate is tiled with rotating-snakes coils — rings
 * built from an asymmetric dark-blue-white-yellow luminance cycle that appears to crawl in
 * peripheral vision. The scroll sweeps a calming front across the plate: coils first turn
 * grey, then vanish, until only the true photograph beneath is left. Everything is a pure
 * function of scroll progress; the mosaic fields are prerendered once per layout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO_URL = '/assets/abstract-07.jpg';
const COIL_R_SHARE = 0.155; // coil radius, share of plate height
const TILE = 1.62; // centre spacing between coils, in coil radii
const BAND = 0.17; // width of the grey calm band, share of plate width
const FEATHER = 0.06; // softness of the settled edge, share of plate width
const SEED = 11; // layout seed, fixed so relayouts keep the same tiling
const RING_SEGS = 11; // segments per ring
const RING_COUNT = 4; // rings per coil
const SLICE = [0.3, 0.24, 0.24, 0.22]; // asymmetric steps of the drift cycle
const VIVID = ['#0f0f16', '#2b3fc4', '#f2f0e6', '#dfc84b']; // black, blue, white, yellow
const CALM = ['#15151a', '#575b64', '#eceae2', '#c9c2ab']; // the same cycle, desaturated
const PAGE_BG = '#f1ebdf';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const copy = document.querySelector('.copy');
const caption = document.querySelector('.caption');
const readout = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

let W = 2;
let H = 2;
const plate = { x: 0, y: 0, w: 0, h: 0 };
let coils = [];
let total = 0;
let nSettled = 0;
let progress = 0;
let photo = null;
let photoL = null;
let vividL = null;
let calmL = null;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLayer(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w * DPR));
  cv.height = Math.max(2, Math.round(h * DPR));
  const c = cv.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { cv, c };
}

function coverDraw(c, img, x, y, w, h) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih || w < 2 || h < 2) return;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const top = copy.getBoundingClientRect().bottom + Math.max(10, H * 0.022);
  const bottom = caption.getBoundingClientRect().top - Math.max(10, H * 0.028);
  plate.x = Math.round(W * 0.05);
  plate.w = W - plate.x * 2;
  plate.y = Math.round(top);
  plate.h = Math.max(60, Math.round(bottom - top));
  buildAll();
  draw(progress);
}

function buildAll() {
  const rnd = mulberry32(SEED);
  const r0 = Math.min(64, Math.max(18, plate.h * COIL_R_SHARE));
  const stepX = r0 * TILE;
  const stepY = r0 * TILE * 0.9;
  coils = [];
  let row = 0;
  for (let y = plate.y + r0 * 0.7; y < plate.y + plate.h + r0; y += stepY, row++) {
    const off = row % 2 ? stepX / 2 : 0;
    for (let x = plate.x - r0 * 0.4 + off; x < plate.x + plate.w + r0; x += stepX) {
      coils.push({
        x,
        y,
        r: r0 * (0.9 + rnd() * 0.18),
        u: (x - plate.x) / plate.w,
        ph: rnd() * TAU,
      });
    }
  }
  total = coils.length;
  if (!photo) return;
  photoL = makeLayer(plate.w, plate.h);
  coverDraw(photoL.c, photo, 0, 0, plate.w, plate.h);
  vividL = makeLayer(plate.w, plate.h);
  vividL.c.fillStyle = '#14131a';
  vividL.c.fillRect(0, 0, plate.w, plate.h);
  coils.forEach((coil) =>
    drawRings(vividL.c, { x: coil.x - plate.x, y: coil.y - plate.y, r: coil.r, ph: coil.ph }, VIVID)
  );
  calmL = makeLayer(plate.w, plate.h);
  calmL.c.fillStyle = '#9c968a';
  calmL.c.fillRect(0, 0, plate.w, plate.h);
  coils.forEach((coil) =>
    drawRings(calmL.c, { x: coil.x - plate.x, y: coil.y - plate.y, r: coil.r, ph: coil.ph }, CALM)
  );
}

function sector(c, x, y, rO, rI, a0, a1, col) {
  c.beginPath();
  c.arc(x, y, rO, a0, a1);
  if (rI > 0.8) c.arc(x, y, rI, a1, a0, true);
  else c.lineTo(x, y);
  c.closePath();
  c.fillStyle = col;
  c.fill();
}

function drawRings(c, coil, pal) {
  for (let i = 0; i < RING_COUNT; i++) {
    const rO = coil.r * (1 - i / (RING_COUNT + 0.6));
    const rI = coil.r * (1 - (i + 1) / (RING_COUNT + 0.6));
    for (let s = 0; s < RING_SEGS; s++) {
      const a0 = (s / RING_SEGS) * TAU + i * ((TAU / RING_SEGS) * 0.5) + coil.ph;
      let a = a0;
      for (let k = 0; k < 4; k++) {
        const a1 = a + (TAU / RING_SEGS) * SLICE[k];
        sector(c, coil.x, coil.y, rO, rI, a, a1, pal[(s + i + k) % 4]);
        a = a1;
      }
    }
  }
}

function blit(layer, coil) {
  const b = coil.r + 3;
  let sx = (coil.x - b - plate.x) * DPR;
  let sy = (coil.y - b - plate.y) * DPR;
  let sw = 2 * b * DPR;
  let sh = 2 * b * DPR;
  if (sx < 0) {
    sw += sx;
    sx = 0;
  }
  if (sy < 0) {
    sh += sy;
    sy = 0;
  }
  sw = Math.min(sw, layer.cv.width - sx);
  sh = Math.min(sh, layer.cv.height - sy);
  if (sw <= 1 || sh <= 1) return;
  ctx.drawImage(layer.cv, sx, sy, sw, sh, plate.x + sx / DPR, plate.y + sy / DPR, sw / DPR, sh / DPR);
}

function draw(p) {
  progress = clamp01(p);
  ctx.fillStyle = PAGE_BG;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.beginPath();
  ctx.rect(plate.x, plate.y, plate.w, plate.h);
  ctx.clip();

  if (photoL && vividL && calmL) {
    ctx.drawImage(photoL.cv, plate.x, plate.y, plate.w, plate.h);
    const front = -0.25 + progress * 1.5;
    nSettled = 0;
    for (let i = 0; i < coils.length; i++) {
      const coil = coils[i];
      const settled = clamp01((front - BAND * 0.45 - coil.u) / FEATHER);
      if (settled >= 0.999) {
        nSettled++;
        continue;
      }
      const ringA = 1 - settled;
      const calmShare = clamp01((front + BAND * 0.55 - coil.u) / (BAND * 0.5));
      ctx.save();
      ctx.beginPath();
      ctx.arc(coil.x, coil.y, coil.r + 1.5, 0, TAU);
      ctx.clip();
      if (calmShare < 0.999) {
        ctx.globalAlpha = ringA * (1 - calmShare);
        blit(vividL, coil);
      }
      if (calmShare > 0.001) {
        ctx.globalAlpha = ringA * calmShare;
        blit(calmL, coil);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = '#171410';
    ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(27,24,17,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(plate.x + 1, plate.y + 1, plate.w - 2, plate.h - 2);
  ctx.strokeStyle = 'rgba(27,24,17,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(plate.x + 6.5, plate.y + 6.5, plate.w - 13, plate.h - 13);

  readout.textContent = `SETTLED ${String(Math.min(nSettled, total)).padStart(2, '0')} / ${total} COILS`;
}

function loadPhoto() {
  const img = new Image();
  img.onload = () => {
    photo = img;
    buildAll();
    draw(progress);
  };
  img.src = PHOTO_URL;
}

function onScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  draw(window.scrollY / max);
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
layout();
loadPhoto();
