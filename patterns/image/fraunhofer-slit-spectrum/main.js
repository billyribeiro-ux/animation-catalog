/**
 * Fraunhofer slit spectrum. A slit walks the photograph as the page scrolls; a prism under
 * the slit fans that column's light into a small live spectrum, and a ribbon under the plate
 * records the colours of every column the slit has passed. Dark Fraunhofer calibration lines
 * cross the ribbon as it is revealed. The whole plate is a pure function of scroll progress,
 * so it seeks and settles without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO_URL = '/assets/depth-color.jpg';
const SLIT_START = 0.06; // where the walk begins, share of plate width
const SLIT_END = 0.945; // where the walk ends, share of plate width
const GAP_SHARE = 0.15; // bench gap that carries the prism and fan, share of free height
const RIBBON_SHARE = 0.148; // height of the recorded ribbon, share of free height
const AXIS_STRIP = 42; // px of labelled axis under the ribbon
const HEAD_BAND = 122; // px width of the live spectrum at the slit
const BEAM_COUNT = 7; // rays in the prism fan
const SAMPLE_COLS = 512; // sampling resolution across the photograph
const SAMPLE_ROWS = 48; // sampling resolution down the photograph
const LAMBDA_MIN = 380; // nm at the left end of the ribbon
const LAMBDA_MAX = 720; // nm at the right end of the ribbon
const LINES = [
  { el: 'C', wl: 656 },
  { el: 'D', wl: 589 },
  { el: 'b', wl: 517 },
  { el: 'F', wl: 486 },
  { el: 'K', wl: 393 },
];
const SPECTRUM = ['#472bd0', '#2456e0', '#1f9a72', '#63b83e', '#d8cf3a', '#e69a28', '#d8402a'];
const BENCH = '#0c0a07';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const copy = document.querySelector('.copy');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const clamp01 = (v) => Math.min(1, Math.max(0, v));

let W = 2;
let H = 2;
const plate = { x: 0, y: 0, w: 0, h: 0 };
const rib = { x: 0, y: 0, w: 0, h: 0 };
let laneY = 0;
let progress = 0;
let photo = null;
let samples = null;
let ribbonLayer = null;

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
  const top = Math.round(copy.getBoundingClientRect().bottom + H * 0.014);
  const avail = Math.max(150, H - top);
  const gap = Math.max(34, Math.round(avail * GAP_SHARE));
  const ribH = Math.max(26, Math.round(avail * RIBBON_SHARE));
  const strip = W < 700 ? 30 : AXIS_STRIP;
  plate.x = Math.round(W * 0.05);
  plate.w = W - plate.x * 2;
  plate.y = top;
  plate.h = Math.max(60, avail - gap - ribH - strip);
  rib.x = plate.x;
  rib.w = plate.w;
  rib.y = plate.y + plate.h + gap;
  rib.h = ribH;
  laneY = rib.y + rib.h + 10;
  buildRibbon();
  draw(progress);
}

function loadPhoto() {
  const img = new Image();
  img.onload = () => {
    photo = img;
    const sc = document.createElement('canvas');
    sc.width = SAMPLE_COLS;
    sc.height = SAMPLE_ROWS;
    const scx = sc.getContext('2d', { willReadFrequently: true });
    coverDraw(scx, img, 0, 0, SAMPLE_COLS, SAMPLE_ROWS);
    try {
      samples = scx.getImageData(0, 0, SAMPLE_COLS, SAMPLE_ROWS);
    } catch (err) {
      samples = null;
    }
    buildRibbon();
    draw(progress);
  };
  img.src = PHOTO_URL;
}

function sampleAt(u, v) {
  const ix = Math.min(SAMPLE_COLS - 1, Math.max(0, Math.round(u * (SAMPLE_COLS - 1))));
  const iy = Math.min(SAMPLE_ROWS - 1, Math.max(0, Math.round(v * (SAMPLE_ROWS - 1))));
  const o = (iy * SAMPLE_COLS + ix) * 4;
  return [samples.data[o], samples.data[o + 1], samples.data[o + 2]];
}

function buildRibbon() {
  if (!rib.w || !rib.h) return;
  ribbonLayer = makeLayer(rib.w, rib.h);
  if (!samples) return;
  const { cv, c } = ribbonLayer;
  const img = c.createImageData(cv.width, cv.height);
  const pw = cv.width;
  const ph = cv.height;
  for (let px = 0; px < pw; px++) {
    const u = px / (pw - 1);
    for (let py = 0; py < ph; py++) {
      const v = py / (ph - 1);
      const col = sampleAt(u, v);
      const o = (py * pw + px) * 4;
      img.data[o] = col[0];
      img.data[o + 1] = col[1];
      img.data[o + 2] = col[2];
      img.data[o + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
}

function draw(p) {
  progress = clamp01(p);
  const disp = 1 + Math.round(progress * 99);
  const frac = SLIT_START + (SLIT_END - SLIT_START) * progress;
  const headX = rib.x + frac * rib.w;
  const small = W < 700;
  const rowA = laneY + (small ? 12 : 14);
  const rowB = laneY + (small ? 22 : 27);

  ctx.fillStyle = BENCH;
  ctx.fillRect(0, 0, W, H);

  // Axis lane under the ribbon.
  ctx.strokeStyle = 'rgba(236,228,212,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rib.x, laneY + 0.5);
  ctx.lineTo(rib.x + rib.w, laneY + 0.5);
  ctx.moveTo(rib.x + 0.5, laneY - 5);
  ctx.lineTo(rib.x + 0.5, laneY);
  ctx.moveTo(rib.x + rib.w - 0.5, laneY - 5);
  ctx.lineTo(rib.x + rib.w - 0.5, laneY);
  ctx.stroke();
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = '#95896f';
  ctx.textAlign = 'left';
  ctx.fillText('380 nm', rib.x, rowB);
  ctx.textAlign = 'right';
  ctx.fillText('720 nm', rib.x + rib.w, rowA);

  // The photograph.
  if (photo) {
    coverDraw(ctx, photo, plate.x, plate.y, plate.w, plate.h);
  } else {
    ctx.fillStyle = '#181310';
    ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  }

  // Light leaking around the slit.
  ctx.save();
  ctx.beginPath();
  ctx.rect(plate.x, plate.y, plate.w, plate.h);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = '#ffe9b8';
  ctx.fillRect(headX - 8, plate.y, 16, plate.h);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  ctx.strokeStyle = 'rgba(236,228,212,0.30)';
  ctx.lineWidth = 1;
  ctx.strokeRect(plate.x + 0.5, plate.y + 0.5, plate.w - 1, plate.h - 1);

  // The slit.
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.fillRect(headX - 2.6, plate.y, 5.2, plate.h);
  ctx.fillStyle = 'rgba(255,240,214,0.95)';
  ctx.fillRect(headX - 0.9, plate.y, 1.8, plate.h);
  ctx.fillRect(headX - 7, plate.y, 14, 2);
  ctx.fillRect(headX - 7, plate.y + plate.h - 2, 14, 2);

  // Prism and its fan on the bench between plate and ribbon.
  const plateBot = plate.y + plate.h;
  const gapH = rib.y - plateBot;
  const prismH = Math.max(18, gapH * 0.62);
  const prismTop = plateBot + (gapH - prismH) / 2;
  const prismBot = prismTop + prismH;
  const fanA = clamp01((0.985 - progress) / 0.02);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(headX, plateBot, headX, prismTop);
  beam.addColorStop(0, 'rgba(255,242,214,0.85)');
  beam.addColorStop(1, 'rgba(255,242,214,0.4)');
  ctx.fillStyle = beam;
  ctx.fillRect(headX - 1.4, plateBot, 2.8, prismTop - plateBot);
  ctx.restore();
  if (fanA > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const wedge = ctx.createLinearGradient(headX - HEAD_BAND / 2, 0, headX + HEAD_BAND / 2, 0);
    SPECTRUM.forEach((col, i) => wedge.addColorStop(i / (SPECTRUM.length - 1), col));
    ctx.globalAlpha = 0.5 * fanA;
    ctx.fillStyle = wedge;
    ctx.beginPath();
    ctx.moveTo(headX - 9, prismBot);
    ctx.lineTo(headX + 9, prismBot);
    ctx.lineTo(headX + HEAD_BAND / 2, rib.y);
    ctx.lineTo(headX - HEAD_BAND / 2, rib.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.5 * fanA;
    ctx.strokeStyle = 'rgba(255,244,214,0.5)';
    ctx.lineWidth = 0.8;
    for (let k = 1; k < BEAM_COUNT - 1; k++) {
      const t = k / (BEAM_COUNT - 1);
      const bx = headX - 7 + t * 14;
      const tx = headX - HEAD_BAND / 2 + t * HEAD_BAND;
      ctx.beginPath();
      ctx.moveTo(bx, prismBot);
      ctx.lineTo(tx, rib.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(headX, prismTop);
  ctx.lineTo(headX - 11, prismBot);
  ctx.lineTo(headX + 11, prismBot);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(236,228,212,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Ribbon lane and the record built so far.
  ctx.strokeStyle = 'rgba(236,228,212,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rib.x + 0.5, rib.y + 0.5, rib.w - 1, rib.h - 1);
  if (ribbonLayer && photo) {
    const recW = Math.max(1, headX - rib.x);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rib.x, rib.y, recW, rib.h);
    ctx.clip();
    const sw = Math.min(ribbonLayer.cv.width, Math.max(2, Math.ceil(recW * DPR)));
    ctx.drawImage(ribbonLayer.cv, 0, 0, sw, ribbonLayer.cv.height, rib.x, rib.y, sw / DPR, rib.h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(236,228,212,0.35)';
    ctx.strokeRect(rib.x + 0.5, rib.y + 0.5, Math.max(1, recW - 1), rib.h - 1);
  }

  // Live spectrum spread at the slit.
  const half = HEAD_BAND / 2;
  const g = ctx.createLinearGradient(headX - half, 0, headX + half, 0);
  [
    [0, '#472bd0'],
    [0.18, '#2456e0'],
    [0.38, '#1f9a72'],
    [0.55, '#63b83e'],
    [0.72, '#d8cf3a'],
    [0.86, '#e69a28'],
    [1, '#d8402a'],
  ].forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g;
  ctx.fillRect(headX - half, rib.y, HEAD_BAND, rib.h);
  ctx.strokeStyle = 'rgba(255,226,160,0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(headX - half + 0.75, rib.y + 0.75, HEAD_BAND - 1.5, rib.h - 1.5);

  // Fraunhofer calibration lines, revealed with the record.
  ctx.font = `10px ${MONO}`;
  LINES.forEach((line) => {
    const fx = rib.x + ((line.wl - LAMBDA_MIN) / (LAMBDA_MAX - LAMBDA_MIN)) * rib.w;
    if (fx > headX + 18) return;
    ctx.fillStyle = 'rgba(8,7,5,0.85)';
    ctx.fillRect(fx - 0.8, rib.y, 1.6, rib.h);
    ctx.fillRect(fx - 0.5, laneY - 6, 1, 6);
    ctx.fillStyle = '#a99b78';
    ctx.textAlign = 'center';
    ctx.fillText(`${line.el} ${line.wl}`, fx, rowA);
  });

  // Readout on the labelled axis strip.
  const label = `SLIT ${String(disp).padStart(3, '0')} / 100` + (progress > 0.985 ? ' · PLATE COMPLETE' : '');
  ctx.font = `500 12px ${MONO}`;
  ctx.fillStyle = '#ffe9bd';
  ctx.textAlign = 'right';
  ctx.fillText(label, rib.x + rib.w, rowB);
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
