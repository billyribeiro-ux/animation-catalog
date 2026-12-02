/**
 * Watercolor wash image renderer on 2D canvas.
 *
 * Transforms a photograph into translucent wet-on-wet watercolor glazes over cold-press
 * paper grain. Multi-lobed deformed polygons are composited with `multiply` blending and
 * darker capillary edge rims so overlapping washes pool realistically like wet pigment.
 * Incremental offscreen painting advances across three distinct glaze passes in wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg'; // source artwork converted into watercolor washes
const NOISE_SRC = '/assets/noise.png'; // paper tooth texture overlaid on the finished sheet
const WASH_COUNT = 420; // total translucent watercolor blooms painted per cycle
const WASH_DURATION = 4.6; // seconds to complete all three glaze passes
const HOLD_DURATION = 2.4; // seconds to hold the completed watercolor before re-wetting
const WARMUP = 0.25; // seconds already glazed when the page opens
const GLAZE_ALPHA = 0.095; // base opacity per translucent polygon lobe
const PAPER_COLOR = '#f5f0e5'; // warm cold-press cotton sheet base tone
// ---------------------------------------------------------------------------------------------

const LOOP = WASH_DURATION + HOLD_DURATION;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const glazeOut = document.querySelector('[data-glaze]');
const countOut = document.querySelector('[data-count]');

const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
const paperCanvas = document.createElement('canvas');
const paperCtx = paperCanvas.getContext('2d');
const washCanvas = document.createElement('canvas');
const washCtx = washCanvas.getContext('2d');

const img = new Image();
img.decoding = 'async';
img.src = IMAGE_SRC;

const noiseImg = new Image();
noiseImg.decoding = 'async';
noiseImg.src = NOISE_SRC;

let width = 1;
let height = 1;
let scale = 1;
let washes = [];
let drawnCount = 0;
let ready = false;
let startMs = performance.now();

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function bakePaper() {
  paperCanvas.width = width;
  paperCanvas.height = height;
  const g = paperCtx;
  g.fillStyle = PAPER_COLOR;
  g.fillRect(0, 0, width, height);

  if (noiseImg.complete && noiseImg.naturalWidth) {
    const pattern = g.createPattern(noiseImg, 'repeat');
    if (pattern) {
      g.save();
      g.globalAlpha = 0.14;
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = pattern;
      g.fillRect(0, 0, width, height);
      g.restore();
    }
  } else {
    g.fillStyle = 'rgba(130, 118, 98, 0.05)';
    for (let y = 0; y < height; y += 3) {
      g.fillRect(0, y, width, 1);
    }
  }
}

function resetWashLayer() {
  washCanvas.width = width;
  washCanvas.height = height;
  washCtx.globalCompositeOperation = 'source-over';
  washCtx.globalAlpha = 1;
  washCtx.drawImage(paperCanvas, 0, 0);
  drawnCount = 0;
}

function makeBlobPoints(sides, jitter, rand) {
  const pts = new Array(sides);
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2;
    const wobble = 1 + (rand() - 0.5) * jitter + Math.sin(angle * 3 + jitter * 6) * 0.12;
    pts[i] = [Math.cos(angle) * wobble, Math.sin(angle) * wobble];
  }
  return pts;
}

function buildWashes() {
  if (!img.naturalWidth || !img.naturalHeight) return;

  const sw = 200;
  const sh = Math.max(90, Math.round(sw * (height / width)));
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const viewRatio = sw / sh;
  let cx = 0;
  let cy = 0;
  let cw = img.naturalWidth;
  let ch = img.naturalHeight;
  if (imgRatio > viewRatio) {
    cw = img.naturalHeight * viewRatio;
    cx = (img.naturalWidth - cw) * 0.5;
  } else {
    ch = img.naturalWidth / viewRatio;
    cy = (img.naturalHeight - ch) * 0.5;
  }
  sampleCtx.drawImage(img, cx, cy, cw, ch, 0, 0, sw, sh);
  const pixels = sampleCtx.getImageData(0, 0, sw, sh).data;

  let seed = 8843;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  washes = new Array(WASH_COUNT);
  const pass1End = Math.floor(WASH_COUNT * 0.32);
  const pass2End = Math.floor(WASH_COUNT * 0.68);

  for (let i = 0; i < WASH_COUNT; i++) {
    let rx, ry, radX, radY, alpha, rimAlpha, lobes;

    if (i < pass1End) {
      // Pass 1: Sweeping pale atmospheric washes across left-to-right on bare paper.
      const f = i / pass1End;
      rx = clamp(f * 0.88 + 0.06 + (rand() - 0.5) * 0.18, 0.04, 0.96);
      ry = clamp(0.06 + rand() * 0.88, 0.04, 0.96);
      radX = (66 + rand() * 58) * scale;
      radY = radX * (0.58 + rand() * 0.44);
      alpha = GLAZE_ALPHA * 0.85;
      rimAlpha = 0.09;
      lobes = 3;
    } else if (i < pass2End) {
      // Pass 2: Luminous mid-tone blooms building vibrant dunes and color bleeds.
      const f = (i - pass1End) / (pass2End - pass1End);
      rx = clamp(f * 0.9 + 0.05 + (rand() - 0.5) * 0.22, 0.03, 0.97);
      ry = clamp(0.05 + rand() * 0.9, 0.03, 0.97);
      radX = (36 + rand() * 38) * scale;
      radY = radX * (0.52 + rand() * 0.52);
      alpha = GLAZE_ALPHA * 1.05;
      rimAlpha = 0.15;
      lobes = 3;
    } else {
      // Pass 3: Focused darker ridges, capillary drying rims, and fine pigment splatters.
      const f = (i - pass2End) / (WASH_COUNT - pass2End);
      rx = clamp(f * 0.92 + 0.04 + (rand() - 0.5) * 0.26, 0.03, 0.97);
      ry = clamp(0.04 + rand() * 0.92, 0.03, 0.97);
      radX = (16 + rand() * 24) * scale;
      radY = radX * (0.55 + rand() * 0.55);
      alpha = GLAZE_ALPHA * 1.15;
      rimAlpha = 0.22;
      lobes = 2;
    }

    const px = Math.min(sw - 1, Math.floor(rx * sw));
    const py = Math.min(sh - 1, Math.floor(ry * sh));
    const off = (py * sw + px) << 2;

    // Lift shadow floor so stacked multiply glazes stay luminous rather than muddy black.
    let r = pixels[off];
    let g = pixels[off + 1];
    let b = pixels[off + 2];
    const avg = (r + g + b) / 3;
    r = clamp(Math.round(avg + (r - avg) * 1.2 + 34), 48, 248);
    g = clamp(Math.round(avg + (g - avg) * 1.2 + 30), 44, 248);
    b = clamp(Math.round(avg + (b - avg) * 1.2 + 26), 44, 248);

    const rimR = clamp(Math.round(r * 0.72), 26, 224);
    const rimG = clamp(Math.round(g * 0.72), 24, 224);
    const rimB = clamp(Math.round(b * 0.72), 24, 224);

    const shapes = [];
    for (let l = 0; l < lobes; l++) {
      shapes.push({
        dx: (rand() - 0.5) * radX * 0.34,
        dy: (rand() - 0.5) * radY * 0.34,
        s: 0.8 + rand() * 0.34,
        pts: makeBlobPoints(12, 0.42, rand),
      });
    }

    washes[i] = {
      x: rx * width,
      y: ry * height,
      radX,
      radY,
      rot: (rand() - 0.5) * 1.2,
      fill: `rgb(${r},${g},${b})`,
      rim: `rgb(${rimR},${rimG},${rimB})`,
      alpha,
      rimAlpha,
      shapes,
      splatter: i >= pass2End && rand() < 0.28 ? {
        dx: (rand() - 0.5) * radX * 2.4,
        dy: (rand() - 0.5) * radY * 2.4,
        r: (1.8 + rand() * 3.2) * scale,
      } : null,
    };
  }

  resetWashLayer();
  ready = true;
}

function traceBlob(targetCtx, pts, rx, ry) {
  const n = pts.length;
  const firstX = (pts[n - 1][0] + pts[0][0]) * 0.5 * rx;
  const firstY = (pts[n - 1][1] + pts[0][1]) * 0.5 * ry;
  targetCtx.beginPath();
  targetCtx.moveTo(firstX, firstY);
  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const midX = (cur[0] + next[0]) * 0.5 * rx;
    const midY = (cur[1] + next[1]) * 0.5 * ry;
    targetCtx.quadraticCurveTo(cur[0] * rx, cur[1] * ry, midX, midY);
  }
  targetCtx.closePath();
}

function paintWash(targetCtx, w, growth = 1) {
  targetCtx.save();
  targetCtx.translate(w.x, w.y);
  targetCtx.rotate(w.rot);
  targetCtx.globalCompositeOperation = 'multiply';

  for (let l = 0; l < w.shapes.length; l++) {
    const sh = w.shapes[l];
    targetCtx.save();
    targetCtx.translate(sh.dx * growth, sh.dy * growth);
    traceBlob(targetCtx, sh.pts, w.radX * sh.s * growth, w.radY * sh.s * growth);
    targetCtx.globalAlpha = w.alpha;
    targetCtx.fillStyle = w.fill;
    targetCtx.fill();

    if (l === w.shapes.length - 1) {
      targetCtx.globalAlpha = w.rimAlpha;
      targetCtx.strokeStyle = w.rim;
      targetCtx.lineWidth = Math.max(1.1, 1.8 * scale);
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  if (w.splatter && growth > 0.85) {
    targetCtx.globalAlpha = w.alpha * 2.2;
    targetCtx.fillStyle = w.rim;
    targetCtx.beginPath();
    targetCtx.arc(w.splatter.dx, w.splatter.dy, w.splatter.r, 0, Math.PI * 2);
    targetCtx.fill();
  }

  targetCtx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));

  bakePaper();
  if (img.naturalWidth) {
    buildWashes();
    render((performance.now() - startMs) / 1000);
  }
}

function render(now) {
  if (!ready) {
    ctx.drawImage(paperCanvas, 0, 0);
    return;
  }

  const t = (now + WARMUP) % LOOP;
  const u = Math.min(1, t / WASH_DURATION);
  const exact = u * WASH_COUNT;
  const settled = Math.max(0, Math.min(WASH_COUNT, Math.floor(exact) - 6));

  if (settled < drawnCount) {
    resetWashLayer();
  }

  for (let i = drawnCount; i < settled; i++) {
    paintWash(washCtx, washes[i], 1);
  }
  drawnCount = settled;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(washCanvas, 0, 0);

  const activeEnd = Math.min(WASH_COUNT, Math.ceil(exact));
  for (let i = settled; i < activeEnd; i++) {
    const g = clamp((exact - i) / 6, 0.25, 1);
    paintWash(ctx, washes[i], g);
  }

  if (noiseImg.complete && noiseImg.naturalWidth) {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(paperCanvas, 0, 0);
    ctx.restore();
  }

  const passNum = u < 0.34 ? '01' : u < 0.72 ? '02' : '03';
  glazeOut.textContent = `Pass ${passNum} / 03`;
  countOut.textContent = String(activeEnd).padStart(3, '0');
}

function onAssetLoad() {
  bakePaper();
  if (img.complete && img.naturalWidth) {
    startMs = performance.now();
    buildWashes();
    render(0);
  }
}

img.addEventListener('load', onAssetLoad);
noiseImg.addEventListener('load', () => {
  bakePaper();
  if (ready) {
    resetWashLayer();
    render((performance.now() - startMs) / 1000);
  }
});
if (img.complete && img.naturalWidth) {
  buildWashes();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render((now - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
