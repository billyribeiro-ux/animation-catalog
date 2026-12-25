import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const HEX_RADIUS = 18;
const MAX_ITERS = 24;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const psfCanvas = document.getElementById('psf-canvas');
const psfCtx = psfCanvas.getContext('2d');

const imgColor = document.getElementById('img-color');
const imgDepth = document.getElementById('img-depth');

const elIter = document.getElementById('val-iter');
const elRes = document.getElementById('val-res');
const elZ = document.getElementById('val-z');
const elPsfTitle = document.getElementById('psf-title');
const elPsfSub = document.getElementById('psf-sub');
const elPhaseText = document.getElementById('phase-text');
const elProgress = document.getElementById('progress-fill');

const proxy = { t: 0 };

const BUF_W = 640;
const BUF_H = 400;

const buffers = {
  ready: false,
  sharp: makeCanvas(BUF_W, BUF_H),
  midBlur: makeCanvas(BUF_W, BUF_H),
  rawBlur: makeCanvas(BUF_W, BUF_H),
  depthThumb: makeCanvas(BUF_W, BUF_H),
  contours: makeCanvas(BUF_W, BUF_H),
  layers: [makeCanvas(BUF_W, BUF_H), makeCanvas(BUF_W, BUF_H), makeCanvas(BUF_W, BUF_H)],
};

// 19-hole hexagonal MURA-inspired aperture offsets (normalized)
const HEX_TAPS = (() => {
  const taps = [{ x: 0, y: 0, w: 1.0 }];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    taps.push({ x: Math.cos(a) * 0.52, y: Math.sin(a) * 0.52, w: 0.72 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    taps.push({ x: Math.cos(a) * 0.96, y: Math.sin(a) * 0.96, w: 0.55 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    taps.push({ x: Math.cos(a) * 1.18, y: Math.sin(a) * 1.18, w: 0.36 });
  }
  return taps;
})();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function waitForImage(img) {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

function drawCover(targetCtx, img, w, h) {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const scale = Math.max(w / iw, h / ih);
  const sw = iw * scale;
  const sh = ih * scale;
  targetCtx.drawImage(img, (w - sw) * 0.5, (h - sh) * 0.5, sw, sh);
}

function prepareBuffers() {
  const sharpCtx = buffers.sharp.getContext('2d');
  drawCover(sharpCtx, imgColor, BUF_W, BUF_H);

  // Add subtle architectural observatory reticle & micro horizon peaks for razor focus read
  sharpCtx.save();
  sharpCtx.strokeStyle = 'rgba(255, 248, 228, 0.22)';
  sharpCtx.lineWidth = 1;
  sharpCtx.beginPath();
  sharpCtx.arc(BUF_W * 0.654, BUF_H * 0.312, 46, 0, Math.PI * 2);
  sharpCtx.stroke();
  sharpCtx.restore();

  // Read depth map
  const depthCtx = buffers.depthThumb.getContext('2d');
  drawCover(depthCtx, imgDepth, BUF_W, BUF_H);
  const depthData = depthCtx.getImageData(0, 0, BUF_W, BUF_H).data;
  const sharpData = sharpCtx.getImageData(0, 0, BUF_W, BUF_H).data;

  // Colorize depth thumbnail in scientific slate-to-cyan-to-amber ramp
  const dOut = depthCtx.createImageData(BUF_W, BUF_H);
  for (let i = 0; i < depthData.length; i += 4) {
    const z = depthData[i] / 255;
    let r, g, b;
    if (z < 0.5) {
      const k = z * 2;
      r = lerp(10, 42, k);
      g = lerp(20, 180, k);
      b = lerp(38, 214, k);
    } else {
      const k = (z - 0.5) * 2;
      r = lerp(42, 245, k);
      g = lerp(180, 178, k);
      b = lerp(214, 72, k);
    }
    dOut.data[i] = r;
    dOut.data[i + 1] = g;
    dOut.data[i + 2] = b;
    dOut.data[i + 3] = 255;
  }
  depthCtx.putImageData(dOut, 0, 0);

  // Build 3 clean depth-sliced layers
  const lCtx0 = buffers.layers[0].getContext('2d');
  const lCtx1 = buffers.layers[1].getContext('2d');
  const lCtx2 = buffers.layers[2].getContext('2d');
  const lImg0 = lCtx0.createImageData(BUF_W, BUF_H);
  const lImg1 = lCtx1.createImageData(BUF_W, BUF_H);
  const lImg2 = lCtx2.createImageData(BUF_W, BUF_H);

  // Pre-build ridge contour edges from depth map
  const cCtx = buffers.contours.getContext('2d');
  const cImg = cCtx.createImageData(BUF_W, BUF_H);

  for (let y = 0; y < BUF_H; y++) {
    for (let x = 0; x < BUF_W; x++) {
      const idx = (y * BUF_W + x) * 4;
      const z = depthData[idx];
      const r = sharpData[idx];
      const g = sharpData[idx + 1];
      const b = sharpData[idx + 2];

      // Far sky & sun plane keeps full background fill so exploded layers look complete
      const a0 = z < 96 ? 255 : Math.max(0, 255 - (z - 96) * 2.4);
      lImg0.data[idx] = r;
      lImg0.data[idx + 1] = g;
      lImg0.data[idx + 2] = b;
      lImg0.data[idx + 3] = z < 70 ? 255 : Math.max(40, a0);

      // Midground violet ridges
      const a1 = z >= 62 && z < 162 ? 255 : z >= 52 && z < 62 ? (z - 52) * 25.5 : 0;
      lImg1.data[idx] = r;
      lImg1.data[idx + 1] = g;
      lImg1.data[idx + 2] = b;
      lImg1.data[idx + 3] = a1;

      // Foreground dark ridge
      const a2 = z >= 152 ? 255 : z >= 140 ? (z - 140) * 21.25 : 0;
      lImg2.data[idx] = r;
      lImg2.data[idx + 1] = g;
      lImg2.data[idx + 2] = b;
      lImg2.data[idx + 3] = a2;

      // Topographic depth contours
      if (x > 1 && y > 1 && x < BUF_W - 2 && y < BUF_H - 2) {
        const dzx = Math.abs(depthData[idx + 8] - depthData[idx - 8]);
        const dzy = Math.abs(depthData[idx + BUF_W * 8] - depthData[idx - BUF_W * 8]);
        const edge = Math.min(255, (dzx + dzy) * 2.4);
        if (edge > 28) {
          cImg.data[idx] = z > 140 ? 245 : 76;
          cImg.data[idx + 1] = z > 140 ? 174 : 216;
          cImg.data[idx + 2] = z > 140 ? 64 : 238;
          cImg.data[idx + 3] = edge;
        }
      }
    }
  }
  lCtx0.putImageData(lImg0, 0, 0);
  lCtx1.putImageData(lImg1, 0, 0);
  lCtx2.putImageData(lImg2, 0, 0);
  cCtx.putImageData(cImg, 0, 0);

  // Build coded-aperture hexagonal PSF blur buffers
  renderHexConvolved(buffers.rawBlur.getContext('2d'), buffers.sharp, 34, 4.5, true);
  renderHexConvolved(buffers.midBlur.getContext('2d'), buffers.sharp, 14, 1.8, false);

  buffers.ready = true;
}

function renderHexConvolved(tCtx, src, spread, softBlur, strongEcho) {
  tCtx.save();
  tCtx.fillStyle = '#090c12';
  tCtx.fillRect(0, 0, BUF_W, BUF_H);

  // Pre-soften base so every pinhole stamp reads optically soft
  const tmp = makeCanvas(BUF_W, BUF_H);
  const tmpCtx = tmp.getContext('2d');
  tmpCtx.filter = `blur(${softBlur}px)`;
  tmpCtx.drawImage(src, 0, 0);
  tmpCtx.filter = 'none';

  // Base dim ambient wash so outer edges never turn black
  tCtx.globalAlpha = 0.85;
  tCtx.drawImage(tmp, 0, 0);

  const totalW = HEX_TAPS.reduce((s, t) => s + t.w, 0);
  tCtx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < HEX_TAPS.length; i++) {
    const tap = HEX_TAPS[i];
    tCtx.globalAlpha = (tap.w / totalW) * (strongEcho ? 1.5 : 1.25);
    tCtx.drawImage(tmp, tap.x * spread, tap.y * spread);
  }

  // Distinct hexagonal bright-source PSF rosette echo (signature of coded aperture!)
  tCtx.globalCompositeOperation = 'screen';
  for (let i = 1; i < 13; i++) {
    const tap = HEX_TAPS[i];
    tCtx.globalAlpha = strongEcho ? 0.14 : 0.06;
    tCtx.drawImage(tmp, tap.x * spread * 1.42, tap.y * spread * 1.42);
  }

  // Subtle chromatic coded fringing
  if (strongEcho) {
    tCtx.globalAlpha = 0.18;
    tCtx.filter = 'blur(2px) hue-rotate(30deg)';
    tCtx.drawImage(tmp, -18, 10);
    tCtx.filter = 'blur(2px) hue-rotate(-30deg)';
    tCtx.drawImage(tmp, 18, -10);
    tCtx.filter = 'none';
  }

  tCtx.restore();
}

function drawHexPath(c, cx, cy, r) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

function drawPsfInset(t) {
  const w = psfCanvas.width;
  const h = psfCanvas.height;
  psfCtx.clearRect(0, 0, w, h);

  // Dark sensor well
  psfCtx.fillStyle = '#060a10';
  psfCtx.fillRect(0, 0, w, h);

  // Crosshair ticks
  psfCtx.strokeStyle = 'rgba(140,178,214,0.16)';
  psfCtx.lineWidth = 1;
  psfCtx.beginPath();
  psfCtx.moveTo(w / 2, 10);
  psfCtx.lineTo(w / 2, h - 10);
  psfCtx.moveTo(10, h / 2);
  psfCtx.lineTo(w - 10, h / 2);
  psfCtx.stroke();

  // Converging hex PSF taps -> single sharp delta impulse!
  const spread = lerp(42, 0.5, smooth(0.0, 0.92, t));
  const holeR = lerp(8.5, 4.2, smooth(0.0, 0.92, t));

  for (let i = HEX_TAPS.length - 1; i >= 0; i--) {
    const tap = HEX_TAPS[i];
    const px = w / 2 + tap.x * spread;
    const py = h / 2 + tap.y * spread;
    const fade = i === 0 ? 1 : lerp(0.85, 0.08, smooth(0.2, 0.92, t));
    psfCtx.save();
    drawHexPath(psfCtx, px, py, holeR);
    psfCtx.fillStyle = i === 0
      ? `rgba(243, 166, 59, ${lerp(0.65, 1.0, t)})`
      : `rgba(76, 212, 235, ${fade * tap.w})`;
    psfCtx.fill();
    psfCtx.strokeStyle = `rgba(243, 240, 233, ${fade * 0.45})`;
    psfCtx.lineWidth = 1;
    psfCtx.stroke();
    psfCtx.restore();
  }

  // Sharp impulse ring at high t
  if (t > 0.6) {
    const k = smooth(0.6, 1.0, t);
    psfCtx.strokeStyle = `rgba(76, 212, 235, ${k * 0.85})`;
    psfCtx.lineWidth = 1.5;
    psfCtx.beginPath();
    psfCtx.arc(w / 2, h / 2, lerp(28, 12, k), 0, Math.PI * 2);
    psfCtx.stroke();
  }
}

function drawMachinedFrame(x, y, w, h, label, accent) {
  ctx.save();
  // Outer recessed shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(x - 10, y - 10, w + 20, h + 20);

  // Subtle anodized bezel
  ctx.strokeStyle = 'rgba(155, 190, 224, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);

  // Corner fiducial L-brackets
  const br = 18;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  const corners = [
    [x - 8, y - 8, 1, 1],
    [x + w + 8, y - 8, -1, 1],
    [x - 8, y + h + 8, 1, -1],
    [x + w + 8, y + h + 8, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * br, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * br);
    ctx.stroke();
  }

  // Scale ticks along bottom rail
  ctx.strokeStyle = 'rgba(155, 190, 224, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    const tx = x + (w * i) / 16;
    const len = i % 4 === 0 ? 8 : 4;
    ctx.beginPath();
    ctx.moveTo(tx, y + h + 6);
    ctx.lineTo(tx, y + h + 6 + len);
    ctx.stroke();
  }

  // Top-left plate tag
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(243, 240, 233, 0.72)';
  ctx.fillText(label, x, y - 14);
  ctx.restore();
}

function drawHexMaskOverlay(x, y, w, h, t) {
  const alpha = lerp(0.92, 0.0, smooth(0.18, 0.76, t));
  if (alpha < 0.02) return;

  const slideX = lerp(0, -w * 0.14, smooth(0.15, 0.75, t));
  const slideY = lerp(0, -h * 0.08, smooth(0.15, 0.75, t));
  const r = HEX_RADIUS * (w / 720);
  const stepX = r * 1.78;
  const stepY = r * 1.54;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Dark coded aperture mask screen with crisp open hex apertures
  const maskCanvas = makeMaskTile(w, h, stepX, stepY, r * 0.68, slideX, slideY);
  ctx.globalAlpha = alpha * 0.56;
  ctx.drawImage(maskCanvas, x, y);

  // Highlight machined brass/cyan hex rings directly on the sensor plane
  ctx.strokeStyle = `rgba(243, 166, 59, ${alpha * 0.45})`;
  ctx.lineWidth = 1.1;
  let row = 0;
  for (let py = -stepY; py < h + stepY; py += stepY) {
    const ox = row % 2 === 0 ? 0 : stepX * 0.5;
    let col = 0;
    for (let px = -stepX; px < w + stepX; px += stepX) {
      // Deterministic MURA pseudo-open pattern
      const hash = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
      const open = hash - Math.floor(hash) > 0.46;
      if (open) {
        drawHexPath(ctx, x + px + ox + slideX, y + py + slideY, r * 0.72);
        ctx.stroke();
      }
      col++;
    }
    row++;
  }
  ctx.restore();
}

let cachedMaskTile = null;
let cachedMaskDims = '';
function makeMaskTile(w, h, stepX, stepY, holeR, sx, sy) {
  const key = `${Math.round(w)}x${Math.round(h)}:${Math.round(sx)}`;
  if (cachedMaskTile && cachedMaskDims === key) return cachedMaskTile;
  const c = makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const mc = c.getContext('2d');
  mc.fillStyle = '#070a10';
  mc.fillRect(0, 0, c.width, c.height);

  mc.globalCompositeOperation = 'destination-out';
  mc.fillStyle = '#000';
  let row = 0;
  for (let py = -stepY; py < c.height + stepY; py += stepY) {
    const ox = row % 2 === 0 ? 0 : stepX * 0.5;
    let col = 0;
    for (let px = -stepX; px < c.width + stepX; px += stepX) {
      const hash = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
      const open = hash - Math.floor(hash) > 0.46;
      if (open) {
        drawHexPath(mc, px + ox + sx, py + sy, holeR);
        mc.fill();
      }
      col++;
    }
    row++;
  }
  cachedMaskTile = c;
  cachedMaskDims = key;
  return c;
}

function drawRoundedLayer(img, x, y, w, h, borderCol, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x, y, w, h);
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function render(t) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  // Subtle optical bench dot grid across the viewport
  ctx.fillStyle = 'rgba(130, 170, 210, 0.08)';
  const grid = vw < 720 ? 28 : 42;
  for (let gx = grid / 2; gx < vw; gx += grid) {
    for (let gy = grid / 2; gy < vh; gy += grid) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Optical plate geometry — strictly clear of the left editorial rail
  const compact = vw < 720;
  const railRight = compact ? 185 : 374;
  const availW = vw - railRight - (compact ? 18 : 56);
  const availH = vh - (compact ? 42 : 168);
  const plateAspect = 1.56;
  let pw = Math.min(availW, availH * plateAspect, compact ? 260 : 770);
  let ph = pw / plateAspect;
  if (ph > availH) {
    ph = availH;
    pw = ph * plateAspect;
  }
  const px = railRight + (availW - pw) * 0.5;
  const py = (vh - ph) * 0.5 + (compact ? 0 : 12);

  if (!buffers.ready) return;

  // Progress milestones
  const blurToMid = smooth(0.0, 0.52, t);
  const midToSharp = smooth(0.32, 0.86, t);
  const split = smooth(0.46, 0.98, t); // 3-plane depth separation!
  const sweepX = lerp(-0.12, 1.15, smooth(0.18, 0.82, t));
  const contourAmt = smooth(0.28, 0.62, t) * (1 - 0.55 * smooth(0.86, 1.0, t));

  // Optical axis reference lines
  ctx.save();
  ctx.strokeStyle = 'rgba(76, 212, 235, 0.14)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(railRight - 14, py + ph * 0.5);
  ctx.lineTo(px + pw + 24, py + ph * 0.5);
  ctx.stroke();
  ctx.restore();

  if (split < 0.04) {
    // Flat sensor plate mode (raw -> early deconvolve)
    drawMachinedFrame(px, py, pw, ph, 'SENSOR PLATE · 1600×1000 EQ', t < 0.2 ? '#f3a63b' : '#4cd4eb');
    ctx.drawImage(buffers.rawBlur, px, py, pw, ph);
    if (blurToMid > 0.01) {
      ctx.save();
      ctx.globalAlpha = blurToMid;
      ctx.drawImage(buffers.midBlur, px, py, pw, ph);
      ctx.restore();
    }
    drawHexMaskOverlay(px, py, pw, ph, t);
  } else {
    // Mid-deconvolution transitioning smoothly into exploded 3-plane depth stack!
    const baseOpacity = 1 - smooth(0.46, 0.72, t);
    if (baseOpacity > 0.02) {
      ctx.save();
      ctx.globalAlpha = baseOpacity;
      drawMachinedFrame(px, py, pw, ph, 'DECONVOLVING · WIENER-RL', '#4cd4eb');
      ctx.drawImage(buffers.midBlur, px, py, pw, ph);

      // Progressive crisp sweep from left to right
      const sx = px + pw * clamp(sweepX, 0, 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, Math.max(0, sx - px), ph);
      ctx.clip();
      ctx.drawImage(buffers.sharp, px, py, pw, ph);
      ctx.restore();

      drawHexMaskOverlay(px, py, pw, ph, t);
      ctx.restore();
    }

    // Active vertical deconvolution sweep line (mid state signature!)
    if (t > 0.22 && t < 0.85) {
      const lx = px + pw * clamp(sweepX, 0, 1);
      const glow = Math.sin(clamp((t - 0.22) / 0.63, 0, 1) * Math.PI);
      ctx.save();
      const grad = ctx.createLinearGradient(lx - 44, 0, lx + 26, 0);
      grad.addColorStop(0, 'rgba(76, 212, 235, 0)');
      grad.addColorStop(0.68, `rgba(76, 212, 235, ${0.32 * glow})`);
      grad.addColorStop(1, 'rgba(243, 166, 59, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(lx - 44, py, 70, ph);

      ctx.strokeStyle = `rgba(76, 212, 235, ${0.95 * glow})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, py - 10);
      ctx.lineTo(lx, py + ph + 10);
      ctx.stroke();
      ctx.restore();
    }

    // Exploded 3-plane depth stack!
    const layerOffsets = [
      { dx: -pw * 0.11 * split, dy: -ph * 0.12 * split, scale: lerp(1.0, 0.78, split), label: 'Z₀ · 18.0 m  SKY / SUN', col: 'rgba(243,166,59,0.72)' },
      { dx: 0.0, dy: 0.0, scale: lerp(1.0, 0.78, split), label: 'Z₁ · 4.8 m   MID RIDGES', col: 'rgba(76,212,235,0.85)' },
      { dx: pw * 0.11 * split, dy: ph * 0.12 * split, scale: lerp(1.0, 0.78, split), label: 'Z₂ · 1.2 m   FOREGROUND', col: 'rgba(243,240,233,0.9)' },
    ];

    const stackAlpha = smooth(0.46, 0.7, t);
    // Faint optical projection rails tying the 3 corner corners together
    if (split > 0.12) {
      const w0 = pw * layerOffsets[0].scale;
      const h0 = ph * layerOffsets[0].scale;
      const cx0 = px + pw * 0.5 + layerOffsets[0].dx - w0 * 0.5;
      const cy0 = py + ph * 0.5 + layerOffsets[0].dy - h0 * 0.5;
      const cx2 = px + pw * 0.5 + layerOffsets[2].dx - w0 * 0.5;
      const cy2 = py + ph * 0.5 + layerOffsets[2].dy - h0 * 0.5;

      ctx.save();
      ctx.strokeStyle = `rgba(76, 212, 235, ${0.32 * split})`;
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1;
      [
        [0, 0],
        [w0, 0],
        [0, h0],
        [w0, h0],
      ].forEach(([ox, oy]) => {
        ctx.beginPath();
        ctx.moveTo(cx0 + ox, cy0 + oy);
        ctx.lineTo(cx2 + ox, cy2 + oy);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Draw each separated depth layer with soft contoured drop shadow & crisp frame
    for (let i = 0; i < 3; i++) {
      const info = layerOffsets[i];
      const lw = pw * info.scale;
      const lh = ph * info.scale;
      const lx = px + pw * 0.5 + info.dx - lw * 0.5;
      const ly = py + ph * 0.5 + info.dy - lh * 0.5;

      // Real alpha-contoured shadow (never dims transparent regions behind!)
      ctx.save();
      ctx.globalAlpha = stackAlpha;
      if (i > 0) {
        ctx.shadowColor = 'rgba(4, 7, 14, 0.58)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetX = 6;
        ctx.shadowOffsetY = 8;
      }
      ctx.drawImage(buffers.layers[i], lx, ly, lw, lh);
      ctx.restore();

      // Crisp plane glass border
      ctx.save();
      ctx.globalAlpha = stackAlpha;
      ctx.strokeStyle = info.col;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(lx, ly, lw, lh);
      ctx.restore();

      // Sharp decoded base reinforcement when stack is just emerging
      if (i === 0 && midToSharp > 0.2) {
        ctx.save();
        ctx.globalAlpha = stackAlpha * (1 - split * 0.85);
        ctx.drawImage(buffers.sharp, lx, ly, lw, lh);
        ctx.restore();
      }

      // Clean high-contrast callout pill tags outside plane corners once separated
      if (!compact && split > 0.25) {
        ctx.save();
        ctx.globalAlpha = smooth(0.25, 0.72, split);
        ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
        const tw = ctx.measureText(info.label).width;
        const padX = 7;
        const pillH = 18;
        const tagY = i === 0 ? ly - 24 : i === 1 ? ly + 10 : ly + lh + 7;
        const tagX =
          i === 0
            ? lx
            : i === 1
              ? Math.min(vw - (tw + padX * 2) - 18, lx + lw + 10)
              : lx + lw - (tw + padX * 2);
        ctx.fillStyle = 'rgba(8, 12, 19, 0.9)';
        ctx.strokeStyle = info.col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(tagX, tagY, tw + padX * 2, pillH, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = info.col;
        ctx.fillText(info.label, tagX + padX, tagY + 12.5);
        ctx.restore();
      }
    }

    // Mini depth-map thumbnail parked cleanly in bottom-left margin of hero area
    if (!compact && split > 0.28) {
      const mw = 128;
      const mh = 80;
      const mx = px - 12;
      const my = py + ph - mh + 18;
      const ma = smooth(0.28, 0.82, split);
      ctx.save();
      ctx.globalAlpha = ma;
      ctx.fillStyle = 'rgba(8, 12, 19, 0.9)';
      ctx.fillRect(mx - 6, my - 20, mw + 12, mh + 26);
      ctx.strokeStyle = 'rgba(76, 212, 235, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 6, my - 20, mw + 12, mh + 26);
      ctx.drawImage(buffers.depthThumb, mx, my, mw, mh);
      ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
      ctx.fillStyle = '#4cd4eb';
      ctx.fillText('DEPTH MAP · 3-Z', mx, my - 7);
      ctx.restore();
    }
  }

  // Scientific topographic depth contour overlay across mid-deconvolution
  if (contourAmt > 0.04 && split < 0.75) {
    ctx.save();
    ctx.globalAlpha = contourAmt * (1 - smooth(0.45, 0.75, t));
    ctx.drawImage(buffers.contours, px, py, pw, ph);
    ctx.restore();
  }

  // Update PSF inset & HUD readouts
  drawPsfInset(t);
  const iter = Math.round(t * MAX_ITERS);
  const res = lerp(68.4, 0.4, smooth(0.0, 0.96, t)).toFixed(1);
  const sigma = lerp(14.0, 0.3, smooth(0.0, 0.96, t)).toFixed(1);

  elIter.textContent = `ITER ${String(iter).padStart(2, '0')} / ${MAX_ITERS}`;
  elRes.textContent = `${res}%`;
  elPsfSub.textContent = `σ = ${sigma} px spread`;
  elProgress.style.width = `${(t * 100).toFixed(1)}%`;

  if (t < 0.25) {
    elPhaseText.textContent = 'RAW SHADOWGRAM';
    elPsfTitle.textContent = '19-Pin Hex Array';
    elZ.textContent = 'LOCKED · 1Z';
  } else if (t < 0.78) {
    elPhaseText.textContent = 'DECONVOLVING';
    elPsfTitle.textContent = 'Inverting Kernel';
    elZ.textContent = 'SPLITTING · 3Z';
  } else {
    elPhaseText.textContent = 'DECODED + DEPTH';
    elPsfTitle.textContent = 'Impulse Resolved';
    elZ.textContent = 'SEPARATED · 3Z';
  }
}

async function init() {
  await Promise.all([waitForImage(imgColor), waitForImage(imgDepth)]);
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  prepareBuffers();

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    proxy.t = 1;
    render(1);
    return;
  }

  render(0);

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });

  window.addEventListener('resize', () => render(proxy.t));
}

init();
