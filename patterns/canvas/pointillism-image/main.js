/**
 * Pointillism (Divisionist dot painting) over an image on 2D canvas.
 *
 * Pre-generates a multi-scale sequence of pigment dabs sampled from a photograph, applying
 * optical color splitting (alternating warm/cool hue shifts and saturation lift) so
 * neighboring dots mix optically over a warm primed-gesso canvas. Incremental offscreen
 * painting sweeps across the canvas in wall-clock time so each frame deepens visibly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-01.jpg'; // source artwork sampled for pigment dabs
const DOT_COUNT = 5200; // total pointillist pigment dabs painted per cycle
const PAINT_DURATION = 3.8; // seconds to complete the divisionist buildup
const HOLD_DURATION = 2.4; // seconds to hold the completed painting before resetting
const WARMUP = 0.4; // seconds already painted when the page opens
const COLOR_SPLIT = 28; // RGB optical divisionist shift applied per dab
const MAX_RADIUS = 10.2; // largest foundation dab radius (px at 1280x720)
const MIN_RADIUS = 3.2; // smallest detail stipple radius (px at 1280x720)
// ---------------------------------------------------------------------------------------------

const LOOP = PAINT_DURATION + HOLD_DURATION;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const dotsOut = document.querySelector('[data-dots]');

const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
const gessoCanvas = document.createElement('canvas');
const gessoCtx = gessoCanvas.getContext('2d');
const paintCanvas = document.createElement('canvas');
const paintCtx = paintCanvas.getContext('2d');

const img = new Image();
img.decoding = 'async';
img.src = IMAGE_SRC;

let width = 1;
let height = 1;
let scale = 1;
let dabs = [];
let drawnCount = 0;
let ready = false;
let startMs = performance.now();

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function bakeGesso() {
  gessoCanvas.width = width;
  gessoCanvas.height = height;
  const g = gessoCtx;
  g.fillStyle = '#f6f1e6';
  g.fillRect(0, 0, width, height);

  g.fillStyle = 'rgba(132, 118, 96, 0.065)';
  for (let y = 0; y < height; y += 4) {
    g.fillRect(0, y, width, 1);
  }
  for (let x = 0; x < width; x += 5) {
    g.fillRect(x, 0, 1, height);
  }
}

function resetPaintLayer() {
  paintCanvas.width = width;
  paintCanvas.height = height;
  paintCtx.drawImage(gessoCanvas, 0, 0);
  drawnCount = 0;
}

function buildDabs() {
  if (!img.naturalWidth || !img.naturalHeight) return;

  const sw = 240;
  const sh = Math.max(100, Math.round(sw * (height / width)));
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

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  dabs = new Array(DOT_COUNT);

  for (let i = 0; i < DOT_COUNT; i++) {
    const frac = i / DOT_COUNT;
    let rx, ry, rBase, order;

    if (frac < 0.36) {
      // Sweeping bold foundation dabs emerging across the canvas from left-center outward.
      rx = rand();
      ry = rand();
      rBase = (MAX_RADIUS * (0.68 + rand() * 0.35)) * scale;
      order = rx * 0.65 + ry * 0.2 + rand() * 0.15;
    } else if (frac < 0.74) {
      // Medium optical-mixing dots deepening color fields behind the leading wave.
      rx = rand();
      ry = rand();
      rBase = (MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * (0.28 + rand() * 0.34)) * scale;
      order = 0.22 + rx * 0.58 + rand() * 0.2;
    } else {
      // Fine finishing stipples adding shimmer across the whole composition.
      rx = rand();
      ry = rand();
      rBase = (MIN_RADIUS * (0.85 + rand() * 0.5)) * scale;
      order = 0.48 + rx * 0.34 + rand() * 0.18;
    }

    const px = Math.min(sw - 1, Math.floor(rx * sw));
    const py = Math.min(sh - 1, Math.floor(ry * sh));
    const off = (py * sw + px) << 2;

    let r = pixels[off];
    let g = pixels[off + 1];
    let b = pixels[off + 2];
    const avg = (r + g + b) / 3;
    // Deepen pale highlights slightly so dots read vividly against warm gesso.
    const sat = 1.42;
    r = avg + (r - avg) * sat - 12;
    g = avg + (g - avg) * sat - 10;
    b = avg + (b - avg) * sat - 4;

    const splitMode = i % 3;
    if (splitMode === 0) {
      r += COLOR_SPLIT * (0.45 + rand() * 0.55);
      g += COLOR_SPLIT * 0.15;
      b -= COLOR_SPLIT * 0.35;
    } else if (splitMode === 1) {
      r -= COLOR_SPLIT * 0.3;
      g += COLOR_SPLIT * 0.25;
      b += COLOR_SPLIT * (0.5 + rand() * 0.5);
    } else {
      const lift = (rand() - 0.45) * COLOR_SPLIT * 1.1;
      r += lift;
      g += lift * 0.85;
      b += lift * 0.6;
    }

    const cr = clamp(Math.round(r), 14, 240);
    const cg = clamp(Math.round(g), 14, 240);
    const cb = clamp(Math.round(b), 14, 244);

    dabs[i] = {
      order,
      x: rx * width,
      y: ry * height,
      rx: rBase * (0.88 + rand() * 0.34),
      ry: rBase * (0.72 + rand() * 0.26),
      rot: rand() * Math.PI,
      color: `rgb(${cr},${cg},${cb})`,
      hiColor: `rgba(${clamp(cr + 42, 0, 255)},${clamp(cg + 42, 0, 255)},${clamp(cb + 42, 0, 255)},0.5)`,
    };
  }

  dabs.sort((a, b) => a.order - b.order);
  resetPaintLayer();
  ready = true;
}

function paintDab(targetCtx, d) {
  targetCtx.save();
  targetCtx.translate(d.x, d.y);
  targetCtx.rotate(d.rot);
  targetCtx.globalAlpha = 0.94;
  targetCtx.fillStyle = d.color;
  targetCtx.beginPath();
  targetCtx.ellipse(0, 0, d.rx, d.ry, 0, 0, Math.PI * 2);
  targetCtx.fill();

  if (d.rx > 4.2) {
    targetCtx.fillStyle = d.hiColor;
    targetCtx.beginPath();
    targetCtx.ellipse(-d.rx * 0.18, -d.ry * 0.2, d.rx * 0.4, d.ry * 0.32, 0, 0, Math.PI * 2);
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

  bakeGesso();
  if (img.naturalWidth) {
    buildDabs();
    render((performance.now() - startMs) / 1000);
  }
}

function render(now) {
  if (!ready) {
    ctx.drawImage(gessoCanvas, 0, 0);
    return;
  }

  const t = (now + WARMUP) % LOOP;
  const u = Math.min(1, t / PAINT_DURATION);
  const targetCount = Math.min(DOT_COUNT, Math.floor(u * DOT_COUNT));

  if (targetCount < drawnCount) {
    resetPaintLayer();
  }

  for (let i = drawnCount; i < targetCount; i++) {
    paintDab(paintCtx, dabs[i]);
  }
  drawnCount = targetCount;

  ctx.drawImage(paintCanvas, 0, 0);

  if (u < 0.995 && drawnCount > 12) {
    for (let i = Math.max(0, drawnCount - 12); i < drawnCount; i++) {
      const d = dabs[i];
      ctx.strokeStyle = d.color;
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.rx * 1.45, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  dotsOut.textContent = `${String(drawnCount).padStart(4, '0')} / ${String(DOT_COUNT).padStart(4, '0')}`;
}

img.addEventListener('load', () => {
  startMs = performance.now();
  buildDabs();
  render(0);
});
if (img.complete && img.naturalWidth) {
  buildDabs();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render((now - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
