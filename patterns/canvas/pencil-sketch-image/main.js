/**
 * Pencil sketch image. Samples a photograph into a luminance and gradient field, then renders
 * layered graphite hatching, cross-hatching, and contour strokes onto warm paper with a
 * continuous drawing sweep.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const SAMPLE_W = 280; // offscreen analysis width
const SAMPLE_H = 175; // offscreen analysis height
const HATCH_STEP = 5; // pixel spacing between hatch lines in sample space
const CROSS_THRESHOLD = 0.52; // darkness above which cross-hatching is added
const EDGE_THRESHOLD = 0.16; // gradient strength for graphite contour lines
const SWEEP_PERIOD = 4.2; // seconds for a full sketch sweep cycle
const PAPER_COLOR = '#f3eee4';
const GRAPHITE_RGB = '28, 26, 23';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let ready = false;
let strokes = [];
let contours = [];

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function analyzeImage(img) {
  const off = document.createElement('canvas');
  off.width = SAMPLE_W;
  off.height = SAMPLE_H;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, SAMPLE_W, SAMPLE_H);
  const { data } = octx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);

  const luma = new Float32Array(SAMPLE_W * SAMPLE_H);
  for (let i = 0; i < SAMPLE_W * SAMPLE_H; i++) {
    const p = i * 4;
    luma[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
  }

  const rand = mulberry32(42);
  strokes = [];
  contours = [];

  // Build diagonal graphite hatching strokes weighted by darkness.
  for (let y = 2; y < SAMPLE_H - 2; y += HATCH_STEP) {
    for (let x = 2; x < SAMPLE_W - 2; x += HATCH_STEP) {
      const dark = 1 - luma[y * SAMPLE_W + x];
      if (dark < 0.14) continue;

      const u = (x + (rand() - 0.5) * 2.4) / SAMPLE_W;
      const v = (y + (rand() - 0.5) * 2.4) / SAMPLE_H;
      const len = (0.018 + dark * 0.032) * (0.8 + rand() * 0.4);
      const angle = -0.68 + (rand() - 0.5) * 0.14;
      const order = (u * 0.65 + v * 0.35 + rand() * 0.08) % 1;
      strokes.push({ u, v, len, angle, alpha: 0.14 + dark * 0.42, width: 0.65 + dark * 0.9, order });

      if (dark > CROSS_THRESHOLD) {
        const crossAngle = 0.72 + (rand() - 0.5) * 0.16;
        strokes.push({
          u,
          v,
          len: len * 0.85,
          angle: crossAngle,
          alpha: 0.12 + (dark - CROSS_THRESHOLD) * 0.55,
          width: 0.6 + dark * 0.75,
          order: (order + 0.18) % 1,
        });
      }
    }
  }

  // Sobel edge contours for crisp pencil outlines.
  for (let y = 1; y < SAMPLE_H - 1; y += 2) {
    for (let x = 1; x < SAMPLE_W - 1; x += 2) {
      const tl = luma[(y - 1) * SAMPLE_W + (x - 1)];
      const t = luma[(y - 1) * SAMPLE_W + x];
      const tr = luma[(y - 1) * SAMPLE_W + (x + 1)];
      const l = luma[y * SAMPLE_W + (x - 1)];
      const r = luma[y * SAMPLE_W + (x + 1)];
      const bl = luma[(y + 1) * SAMPLE_W + (x - 1)];
      const b = luma[(y + 1) * SAMPLE_W + x];
      const br = luma[(y + 1) * SAMPLE_W + (x + 1)];
      const gx = -tl - 2 * l - bl + tr + 2 * r + br;
      const gy = -tl - 2 * t - tr + bl + 2 * b + br;
      const mag = Math.hypot(gx, gy);
      if (mag > EDGE_THRESHOLD) {
        const tangent = Math.atan2(gy, gx) + Math.PI / 2;
        contours.push({
          u: x / SAMPLE_W,
          v: y / SAMPLE_H,
          angle: tangent + (rand() - 0.5) * 0.1,
          len: 0.012 + Math.min(0.025, mag * 0.03),
          alpha: Math.min(0.75, 0.25 + mag * 0.65),
          order: (x / SAMPLE_W * 0.7 + y / SAMPLE_H * 0.3) % 1,
        });
      }
    }
  }
  ready = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(now) {
  ctx.fillStyle = PAPER_COLOR;
  ctx.fillRect(0, 0, width, height);

  if (!ready) return;

  // Subtle paper tooth lines
  ctx.strokeStyle = 'rgba(28, 26, 23, 0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Cover-fit image rectangle
  const imgAspect = SAMPLE_W / SAMPLE_H;
  const viewAspect = width / height;
  let drawW = width;
  let drawH = height;
  let ox = 0;
  let oy = 0;
  if (viewAspect > imgAspect) {
    drawH = width / imgAspect;
    oy = (height - drawH) * 0.5;
  } else {
    drawW = height * imgAspect;
    ox = (width - drawW) * 0.5;
  }

  // Continuous graphite sketch progress + gentle breathing sweep
  const cycle = ((now / SWEEP_PERIOD) + 0.35) % 1;
  const wave = 0.55 + 0.45 * Math.sin(cycle * Math.PI * 2);
  const jitterPhase = Math.floor(now * 6) * 0.37;

  ctx.lineCap = 'round';
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const local = (s.order - cycle + 1) % 1;
    const grow = local < 0.75 ? Math.min(1, local / 0.12) : Math.max(0.25, (1 - local) / 0.25);
    const cx = ox + s.u * drawW;
    const cy = oy + s.v * drawH;
    const half = s.len * drawW * 0.5 * (0.65 + 0.35 * grow);
    const dx = Math.cos(s.angle) * half;
    const dy = Math.sin(s.angle) * half;
    const j = Math.sin(i * 1.7 + jitterPhase) * 0.6;

    ctx.strokeStyle = `rgba(${GRAPHITE_RGB}, ${(s.alpha * (0.55 + 0.45 * grow)).toFixed(3)})`;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(cx - dx + j, cy - dy);
    ctx.lineTo(cx + dx + j, cy + dy);
    ctx.stroke();
  }

  for (let i = 0; i < contours.length; i++) {
    const c = contours[i];
    const pulse = 0.6 + 0.4 * Math.sin((c.order * 2 + now * 0.6) * Math.PI);
    const cx = ox + c.u * drawW;
    const cy = oy + c.v * drawH;
    const half = c.len * drawW * 0.5 * (0.75 + 0.25 * wave);
    const dx = Math.cos(c.angle) * half;
    const dy = Math.sin(c.angle) * half;

    ctx.strokeStyle = `rgba(${GRAPHITE_RGB}, ${(c.alpha * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();
  }
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => analyzeImage(img);
if (img.complete && img.naturalWidth > 0) analyzeImage(img);

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
