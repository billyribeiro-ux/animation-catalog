/**
 * Image Frost.
 *
 * Precomputes an organic inward frost-growth field from perimeter distance and multi-octave
 * noise, a pre-blurred crystalline rime version of the photograph, and recursive hexagonal
 * ice dendrites rooted around the frame edges. Moving the cursor warms a local thaw pocket.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUF_W = 360; // offscreen frost buffer width
const BUF_H = 225; // offscreen frost buffer height
const FREEZE_DURATION = 3.8; // seconds for frost to spread across the glass
const HOLD_DURATION = 0.8; // seconds held at full winter rime
const THAW_DURATION = 0.8; // seconds to melt back before repeating
const WARMUP = 0.55; // seconds already frosted on initial load
const BLUR_RADIUS = 5; // frosted glass softness (box-blur passes on the buffer)
const NOISE_STRENGTH = 0.44; // feathery irregularity of the advancing rime edge
const DENDRITE_ROOTS = 22; // crystalline fern clusters anchored around the border
const SPARKLE_COUNT = 120; // tiny ice glint points along the crystallized field
const IMAGE_SRC = '/assets/abstract-02.jpg';
const NOISE_SRC = '/assets/noise.png';
// ---------------------------------------------------------------------------------------------

const CYCLE = FREEZE_DURATION + HOLD_DURATION + THAW_DURATION;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const tempOut = document.querySelector('[data-temp]');
const coverOut = document.querySelector('[data-cover]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const workCanvas = document.createElement('canvas');
workCanvas.width = BUF_W;
workCanvas.height = BUF_H;
const workCtx = workCanvas.getContext('2d');
const outImage = workCtx.createImageData(BUF_W, BUF_H);
const outData = outImage.data;

// Pre-rendered icy star-glint sprite (zero per-frame gradient allocations).
const glintSprite = document.createElement('canvas');
glintSprite.width = 24;
glintSprite.height = 24;
const gctx = glintSprite.getContext('2d');
const gg = gctx.createRadialGradient(12, 12, 0, 12, 12, 11);
gg.addColorStop(0, 'rgba(255, 255, 255, 1)');
gg.addColorStop(0.25, 'rgba(195, 240, 255, 0.85)');
gg.addColorStop(1, 'rgba(140, 215, 255, 0)');
gctx.fillStyle = gg;
gctx.fillRect(0, 0, 24, 24);
gctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
gctx.lineWidth = 1;
gctx.beginPath();
gctx.moveTo(12, 2);
gctx.lineTo(12, 22);
gctx.moveTo(2, 12);
gctx.lineTo(22, 12);
gctx.stroke();

// Pre-rendered glacial ambient backlight sprite.
const auraSprite = document.createElement('canvas');
auraSprite.width = 256;
auraSprite.height = 256;
const actx = auraSprite.getContext('2d');
const ag = actx.createRadialGradient(128, 128, 0, 128, 128, 128);
ag.addColorStop(0, 'rgba(120, 210, 255, 0.2)');
ag.addColorStop(0.55, 'rgba(56, 130, 185, 0.07)');
ag.addColorStop(1, 'rgba(8, 16, 24, 0)');
actx.fillStyle = ag;
actx.fillRect(0, 0, 256, 256);

const pixelCount = BUF_W * BUF_H;
const frostField = new Float32Array(pixelCount);
const crystalTex = new Float32Array(pixelCount);
let sharpPixels = null;
let frostedPixels = null;
let ready = false;

// Dendrite branch segments stored in flat typed arrays for fast rendering.
const branches = [];
const sparkles = [];

let seed = 91823;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let width = 1;
let height = 1;
const frameRect = { x: 0, y: 0, w: 1, h: 1 };
const pointer = { x: -1, y: -1, active: false };
const epoch = performance.now() / 1000 - WARMUP;

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sampleCover(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d');
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  cx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
  return cx.getImageData(0, 0, w, h).data;
}

function buildFrostedPixels(src, noise) {
  // Fast separable 2-pass box blur to create frosted-glass diffusion once at startup.
  const tmp = new Uint8ClampedArray(src.length);
  const dst = new Uint8ClampedArray(src.length);
  const r = BLUR_RADIUS;
  const span = r * 2 + 1;

  for (let y = 0; y < BUF_H; y++) {
    const row = y * BUF_W;
    for (let x = 0; x < BUF_W; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const sx = Math.max(0, Math.min(BUF_W - 1, x + k));
        const p = (row + sx) * 4;
        sr += src[p];
        sg += src[p + 1];
        sb += src[p + 2];
      }
      const p = (row + x) * 4;
      tmp[p] = sr / span;
      tmp[p + 1] = sg / span;
      tmp[p + 2] = sb / span;
      tmp[p + 3] = 255;
    }
  }

  for (let y = 0; y < BUF_H; y++) {
    for (let x = 0; x < BUF_W; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const sy = Math.max(0, Math.min(BUF_H - 1, y + k));
        const p = (sy * BUF_W + x) * 4;
        sr += tmp[p];
        sg += tmp[p + 1];
        sb += tmp[p + 2];
      }
      const idx = y * BUF_W + x;
      const p = idx * 4;
      const gx = (x * 3) % BUF_W;
      const gy = (y * 3) % BUF_H;
      const grain = noise[(gy * BUF_W + gx) * 4] / 255;
      crystalTex[idx] = grain;
      // Blend diffused artwork toward luminous glacial white-blue rime.
      const br = sr / span;
      const bg = sg / span;
      const bb = sb / span;
      const rime = 0.44 + grain * 0.24;
      dst[p] = Math.min(255, br * (1 - rime) + 216 * rime + grain * 18);
      dst[p + 1] = Math.min(255, bg * (1 - rime) + 239 * rime + grain * 20);
      dst[p + 2] = Math.min(255, bb * (1 - rime) + 255 * rime + grain * 16);
      dst[p + 3] = 255;
    }
  }
  return dst;
}

function buildFrostField(noise) {
  let minV = Infinity;
  let maxV = -Infinity;
  for (let y = 0; y < BUF_H; y++) {
    const ny = (y / (BUF_H - 1)) * 2 - 1;
    for (let x = 0; x < BUF_W; x++) {
      const nx = (x / (BUF_W - 1)) * 2 - 1;
      const idx = y * BUF_W + x;
      // Corners freeze first, then edges, then the warm center last.
      const edgeDist = 1 - Math.max(Math.abs(nx), Math.abs(ny));
      const radial = 1 - Math.min(1, Math.hypot(nx * 0.85, ny) / 1.15);
      const base = edgeDist * 0.55 + radial * 0.45;
      const n1 = noise[idx * 4] / 255;
      const fx = (x * 2) % BUF_W;
      const fy = (y * 2) % BUF_H;
      const n2 = noise[(fy * BUF_W + fx) * 4] / 255;
      const ang = Math.atan2(ny, nx);
      const lobe = 0.5 + 0.5 * Math.sin(ang * 7 + n1 * 4.5);
      const v = base * (1 - NOISE_STRENGTH) + (n1 * 0.58 + n2 * 0.26 + lobe * 0.16) * NOISE_STRENGTH;
      frostField[idx] = v;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }
  const span = maxV - minV || 1;
  for (let i = 0; i < pixelCount; i++) {
    frostField[i] = (frostField[i] - minV) / span;
  }
}

function buildDendrites() {
  branches.length = 0;
  sparkles.length = 0;

  function grow(x, y, angle, len, depth, birth) {
    if (depth <= 0 || len < 0.018 || birth > 0.96) return;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len * 1.45;
    const duration = 0.09 + len * 0.35;
    branches.push({
      x0: x,
      y0: y,
      x1: x2,
      y1: y2,
      birth,
      done: birth + duration,
      width: 0.45 + depth * 0.38,
      alpha: 0.28 + depth * 0.14,
    });

    // Main crystalline spine continues slightly deflected.
    grow(x2, y2, angle + (rand() - 0.5) * 0.24, len * (0.72 + rand() * 0.12), depth - 1, birth + duration * 0.65);

    // Side hexagonal frost needles at +/- 52-62 degrees.
    const sideAngle = 0.92 + rand() * 0.18;
    const midX = x + (x2 - x) * 0.58;
    const midY = y + (y2 - y) * 0.58;
    grow(midX, midY, angle + sideAngle, len * (0.56 + rand() * 0.12), depth - 1, birth + duration * 0.45);
    grow(midX, midY, angle - sideAngle, len * (0.56 + rand() * 0.12), depth - 1, birth + duration * 0.52);
  }

  for (let i = 0; i < DENDRITE_ROOTS; i++) {
    const side = i % 4;
    let rx;
    let ry;
    let baseAngle;
    if (side === 0) {
      rx = rand();
      ry = 0.005;
      baseAngle = Math.PI * 0.5 + (0.5 - rx) * 0.5;
    } else if (side === 1) {
      rx = 0.995;
      ry = rand();
      baseAngle = Math.PI + (0.5 - ry) * 0.5;
    } else if (side === 2) {
      rx = rand();
      ry = 0.995;
      baseAngle = -Math.PI * 0.5 + (rx - 0.5) * 0.5;
    } else {
      rx = 0.005;
      ry = rand();
      baseAngle = (ry - 0.5) * 0.5;
    }
    const cornerBoost = Math.hypot(rx - 0.5, ry - 0.5) > 0.55 ? 0.02 : 0.1;
    grow(rx, ry, baseAngle + (rand() - 0.5) * 0.3, 0.11 + rand() * 0.06, 4, cornerBoost + rand() * 0.14);
  }

  for (let i = 0; i < SPARKLE_COUNT; i++) {
    const sx = rand();
    const sy = rand();
    const px = Math.min(BUF_W - 1, Math.floor(sx * BUF_W));
    const py = Math.min(BUF_H - 1, Math.floor(sy * BUF_H));
    sparkles.push({
      x: sx,
      y: sy,
      birth: frostField[py * BUF_W + px],
      phase: rand() * Math.PI * 2,
      size: 5 + rand() * 8,
    });
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  const aspect = BUF_W / BUF_H;
  if (side) {
    const availW = width * 0.54;
    const availH = height * 0.78;
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }
    frameRect.w = Math.round(w);
    frameRect.h = Math.round(h);
    frameRect.x = Math.round(width * 0.41 + (availW - w) * 0.5);
    frameRect.y = Math.round((height - h) * 0.5);
  } else {
    const w = width * 0.88;
    const h = Math.min(height * 0.5, w / aspect);
    frameRect.w = Math.round(h * aspect);
    frameRect.h = Math.round(h);
    frameRect.x = Math.round((width - frameRect.w) * 0.5);
    frameRect.y = Math.round(height - frameRect.h - 28);
  }
}

function updateFrostBuffer(level) {
  const feather = 0.095;
  const invFeather = 1 / feather;
  const hasWarm = pointer.active;
  const wx = pointer.x * BUF_W;
  const wy = pointer.y * BUF_H;
  const warmR2 = 52 * 52;

  for (let y = 0; y < BUF_H; y++) {
    const row = y * BUF_W;
    const dy = y - wy;
    for (let x = 0; x < BUF_W; x++) {
      const idx = row + x;
      const p = idx * 4;
      let eff = level - frostField[idx];
      if (hasWarm) {
        const dx = x - wx;
        const d2 = dx * dx + dy * dy;
        if (d2 < warmR2) {
          eff -= (1 - d2 / warmR2) * 0.48;
        }
      }

      if (eff <= 0) {
        outData[p] = sharpPixels[p];
        outData[p + 1] = sharpPixels[p + 1];
        outData[p + 2] = sharpPixels[p + 2];
        outData[p + 3] = 255;
      } else if (eff >= feather) {
        outData[p] = frostedPixels[p];
        outData[p + 1] = frostedPixels[p + 1];
        outData[p + 2] = frostedPixels[p + 2];
        outData[p + 3] = 255;
      } else {
        const t = eff * invFeather;
        const smooth = t * t * (3 - 2 * t);
        // Crystalline white highlight peaking right on the freezing nucleation edge.
        const rim = Math.sin(t * Math.PI) * (0.4 + crystalTex[idx] * 0.6) * 58;
        outData[p] = Math.min(255, sharpPixels[p] + (frostedPixels[p] - sharpPixels[p]) * smooth + rim * 0.85);
        outData[p + 1] = Math.min(255, sharpPixels[p + 1] + (frostedPixels[p + 1] - sharpPixels[p + 1]) * smooth + rim * 0.95);
        outData[p + 2] = Math.min(255, sharpPixels[p + 2] + (frostedPixels[p + 2] - sharpPixels[p + 2]) * smooth + rim);
        outData[p + 3] = 255;
      }
    }
  }
  workCtx.putImageData(outImage, 0, 0);
}

function render(now) {
  ctx.clearRect(0, 0, width, height);

  const elapsed = Math.max(0, now - epoch);
  const local = elapsed % CYCLE;
  let progress;
  if (local < FREEZE_DURATION) {
    const u = local / FREEZE_DURATION;
    progress = 0.08 + u * 0.84;
  } else if (local < FREEZE_DURATION + HOLD_DURATION) {
    progress = 0.92;
  } else {
    const r = (local - FREEZE_DURATION - HOLD_DURATION) / THAW_DURATION;
    progress = 0.92 - r * r * (3 - 2 * r) * 0.84;
  }

  const pct = Math.round(progress * 100);
  if (coverOut) coverOut.textContent = `${String(pct).padStart(2, '0')}%`;
  if (tempOut) tempOut.textContent = `-${(1.8 + progress * 16.4).toFixed(1)}°C`;

  const { x, y, w, h } = frameRect;

  // Cool glacial halo behind the glass pane.
  const ar = Math.max(w, h) * 0.82;
  ctx.globalAlpha = 0.5 + progress * 0.5;
  ctx.drawImage(auraSprite, x + w * 0.5 - ar, y + h * 0.5 - ar, ar * 2, ar * 2);
  ctx.globalAlpha = 1;

  // Cold metallic window bezel.
  ctx.fillStyle = '#0d1823';
  ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
  ctx.strokeStyle = 'rgba(180, 232, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 10.5, y - 10.5, w + 21, h + 21);

  if (ready) {
    updateFrostBuffer(progress);
    ctx.drawImage(workCanvas, x, y, w, h);

    // Draw branching crystalline frost dendrites clipped to the glass pane.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.lineCap = 'round';
    for (let i = 0; i < branches.length; i++) {
      const b = branches[i];
      if (progress <= b.birth) continue;
      const t = Math.min(1, (progress - b.birth) / (b.done - b.birth));
      const bx0 = x + b.x0 * w;
      const by0 = y + b.y0 * h;
      const bx1 = bx0 + (b.x1 - b.x0) * w * t;
      const by1 = by0 + (b.y1 - b.y0) * h * t;
      ctx.strokeStyle = `rgba(232, 248, 255, ${(b.alpha * t).toFixed(3)})`;
      ctx.lineWidth = b.width;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx1, by1);
      ctx.stroke();
    }

    // Subtle icy specular sparkles across crystallized facets.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      if (progress < sp.birth + 0.02) continue;
      const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(now * 2.8 + sp.phase), 3);
      ctx.globalAlpha = tw * 0.78;
      const sx = x + sp.x * w;
      const sy = y + sp.y * h;
      ctx.drawImage(glintSprite, sx - sp.size, sy - sp.size, sp.size * 2, sp.size * 2);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = '#111d29';
    ctx.fillRect(x, y, w, h);
  }
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const lx = (e.clientX - rect.left - frameRect.x) / frameRect.w;
  const ly = (e.clientY - rect.top - frameRect.y) / frameRect.h;
  if (lx >= 0 && lx <= 1 && ly >= 0 && ly <= 1) {
    pointer.x = lx;
    pointer.y = ly;
    pointer.active = true;
  } else {
    pointer.active = false;
  }
});
canvas.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(layout).observe(hero);
layout();

Promise.all([loadImg(IMAGE_SRC), loadImg(NOISE_SRC)]).then(([img, noiseImg]) => {
  sharpPixels = sampleCover(img, BUF_W, BUF_H);
  const noisePixels = sampleCover(noiseImg, BUF_W, BUF_H);
  frostedPixels = buildFrostedPixels(sharpPixels, noisePixels);
  buildFrostField(noisePixels);
  buildDendrites();
  ready = true;
  render(performance.now() / 1000);
});

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
