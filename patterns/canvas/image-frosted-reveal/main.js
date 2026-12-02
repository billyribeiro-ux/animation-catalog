/**
 * Image Frosted Reveal.
 *
 * Renders a sharp cover-fit artwork beneath an offscreen frosted-glass mask canvas filled with
 * blurred, milky crystal-grained condensation. Sweeping the pointer wipes strokes away with a
 * textured cloth brush via `destination-out`; while the cursor rests on the pane, residual warmth
 * gently blooms the cleared window wider and sends tiny melt beads down the exposed surface.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MASK_W = 420; // offscreen frosted-glass buffer width
const MASK_H = 264; // offscreen frosted-glass buffer height
const BLUR_RADIUS = 7; // diffusion radius of the frosted condensation layer
const WIPE_RADIUS = 46; // brush radius in mask-buffer pixels (~76px on screen)
const WARM_GROW_RATE = 44; // px/s gentle radial warmth bloom while pointer rests on the pane
const WARM_MAX_RADIUS = 138; // maximum radius of the resting warmth bloom in mask pixels
const IMAGE_SRC = '/assets/abstract-03.jpg';
const NOISE_SRC = '/assets/noise.png';
// ---------------------------------------------------------------------------------------------

const pane = document.querySelector('[data-frost-pane]');
const canvas = document.querySelector('[data-canvas]');
const refrostBtn = document.querySelector('[data-refrost]');
const clearedOut = document.querySelector('[data-cleared]');
const hintEl = document.querySelector('[data-hint]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Sharp artwork buffer + original frost template + live erasable frost canvas.
const sharpCanvas = document.createElement('canvas');
const sharpCtx = sharpCanvas.getContext('2d');

const frostTemplate = document.createElement('canvas');
frostTemplate.width = MASK_W;
frostTemplate.height = MASK_H;
const templateCtx = frostTemplate.getContext('2d');

const frostLive = document.createElement('canvas');
frostLive.width = MASK_W;
frostLive.height = MASK_H;
const liveCtx = frostLive.getContext('2d');

// Pre-rendered textured cloth wiper brush (feathered core + subtle fiber streaks).
const brushCanvas = document.createElement('canvas');
brushCanvas.width = 128;
brushCanvas.height = 128;
const bctx = brushCanvas.getContext('2d');
const bg = bctx.createRadialGradient(64, 64, 16, 64, 64, 62);
bg.addColorStop(0, 'rgba(0, 0, 0, 1)');
bg.addColorStop(0.62, 'rgba(0, 0, 0, 0.92)');
bg.addColorStop(0.84, 'rgba(0, 0, 0, 0.38)');
bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
bctx.fillStyle = bg;
bctx.fillRect(0, 0, 128, 128);
// Subtle radial streak notches so the wiped edge reads like hand/cloth rather than a sterile circle.
bctx.globalCompositeOperation = 'destination-out';
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2;
  const dist = 54 + (i % 3) * 4;
  bctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  bctx.beginPath();
  bctx.arc(64 + Math.cos(a) * dist, 64 + Math.sin(a) * dist, 6 + (i % 4) * 2, 0, Math.PI * 2);
  bctx.fill();
}

// Pre-rendered soft melt bead sprite for condensation rolling off freshly warmed edges.
const beadSprite = document.createElement('canvas');
beadSprite.width = 24;
beadSprite.height = 24;
const bdctx = beadSprite.getContext('2d');
const bdg = bdctx.createRadialGradient(10, 9, 1, 12, 12, 10);
bdg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
bdg.addColorStop(0.45, 'rgba(220, 240, 252, 0.45)');
bdg.addColorStop(0.85, 'rgba(20, 45, 65, 0.35)');
bdg.addColorStop(1, 'rgba(20, 45, 65, 0)');
bdctx.fillStyle = bdg;
bdctx.fillRect(0, 0, 24, 24);

let width = 1;
let height = 1;
let imgRef = null;
let ready = false;
let lastTime = performance.now() / 1000;

// Low-res grid to track approximate cleared percentage without slow readbacks.
const GRID_W = 28;
const GRID_H = 18;
const clearedGrid = new Uint8Array(GRID_W * GRID_H);
let clearedCount = 0;

// Pointer state & resting warmth bloom.
const pointer = {
  inside: false,
  mx: -1,
  my: -1,
  lastMx: -1,
  lastMy: -1,
  warmR: WIPE_RADIUS,
  hasWiped: false,
};

// Tiny melt beads dripping down from warmed edges.
const drips = [];

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function buildFrostTemplate(img, noiseImg) {
  // Draw cover-fit artwork into frostTemplate and run separable 2-pass blur + frosty crystalline veil.
  const scale = Math.max(MASK_W / img.naturalWidth, MASK_H / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  templateCtx.drawImage(img, (MASK_W - dw) * 0.5, (MASK_H - dh) * 0.5, dw, dh);
  const src = templateCtx.getImageData(0, 0, MASK_W, MASK_H).data;

  const nc = document.createElement('canvas');
  nc.width = MASK_W;
  nc.height = MASK_H;
  const nctx = nc.getContext('2d');
  nctx.drawImage(noiseImg, 0, 0, MASK_W, MASK_H);
  const noise = nctx.getImageData(0, 0, MASK_W, MASK_H).data;

  const tmp = new Uint8ClampedArray(src.length);
  const out = templateCtx.createImageData(MASK_W, MASK_H);
  const dst = out.data;
  const r = BLUR_RADIUS;
  const span = r * 2 + 1;

  for (let y = 0; y < MASK_H; y++) {
    const row = y * MASK_W;
    for (let x = 0; x < MASK_W; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const sx = Math.max(0, Math.min(MASK_W - 1, x + k));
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

  for (let y = 0; y < MASK_H; y++) {
    const ny = y / (MASK_H - 1);
    for (let x = 0; x < MASK_W; x++) {
      const nx = x / (MASK_W - 1);
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const sy = Math.max(0, Math.min(MASK_H - 1, y + k));
        const p = (sy * MASK_W + x) * 4;
        sr += tmp[p];
        sg += tmp[p + 1];
        sb += tmp[p + 2];
      }
      const idx = y * MASK_W + x;
      const p = idx * 4;
      const n1 = noise[p] / 255;
      const fx = (x * 3) % MASK_W;
      const fy = (y * 3) % MASK_H;
      const n2 = noise[(fy * MASK_W + fx) * 4] / 255;
      const sheen = Math.max(0, 1 - Math.abs(nx * 0.72 + ny * 0.55 - 0.62) * 3.8) * 18;
      // Rich milky-blue etched frost letting soft diffused artwork hues glow faintly through.
      const milk = 0.72 + n1 * 0.14 + n2 * 0.06;
      const br = sr / span;
      const bgVal = sg / span;
      const bb = sb / span;
      dst[p] = Math.min(255, br * (1 - milk) + 234 * milk + sheen);
      dst[p + 1] = Math.min(255, bgVal * (1 - milk) + 243 * milk + sheen);
      dst[p + 2] = Math.min(255, bb * (1 - milk) + 249 * milk + sheen);
      dst[p + 3] = 255;
    }
  }
  templateCtx.putImageData(out, 0, 0);

  // Subtle etched crystalline stipple lines across the glass surface.
  templateCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  templateCtx.lineWidth = 1;
  for (let i = 0; i < 36; i++) {
    const sx = ((i * 73) % MASK_W);
    const sy = ((i * 41) % MASK_H);
    const len = 18 + (i % 5) * 9;
    const ang = (i % 6) * 0.52;
    templateCtx.beginPath();
    templateCtx.moveTo(sx, sy);
    templateCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    templateCtx.stroke();
  }
}

function resetFrost() {
  liveCtx.globalCompositeOperation = 'source-over';
  liveCtx.globalAlpha = 1;
  liveCtx.clearRect(0, 0, MASK_W, MASK_H);
  liveCtx.drawImage(frostTemplate, 0, 0);
  clearedGrid.fill(0);
  clearedCount = 0;
  drips.length = 0;
  pointer.hasWiped = false;
  pointer.warmR = WIPE_RADIUS;
  if (clearedOut) clearedOut.textContent = '00%';
  if (hintEl) hintEl.classList.remove('faded');
}

function markCleared(mx, my, rad) {
  const gx0 = Math.max(0, Math.floor(((mx - rad * 0.75) / MASK_W) * GRID_W));
  const gx1 = Math.min(GRID_W - 1, Math.floor(((mx + rad * 0.75) / MASK_W) * GRID_W));
  const gy0 = Math.max(0, Math.floor(((my - rad * 0.75) / MASK_H) * GRID_H));
  const gy1 = Math.min(GRID_H - 1, Math.floor(((my + rad * 0.75) / MASK_H) * GRID_H));
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const idx = gy * GRID_W + gx;
      if (!clearedGrid[idx]) {
        const cx = ((gx + 0.5) / GRID_W) * MASK_W;
        const cy = ((gy + 0.5) / GRID_H) * MASK_H;
        const dx = cx - mx;
        const dy = cy - my;
        if (dx * dx + dy * dy <= rad * rad * 0.6) {
          clearedGrid[idx] = 1;
          clearedCount++;
        }
      }
    }
  }
  const pct = Math.min(100, Math.round((clearedCount / (GRID_W * GRID_H)) * 100));
  if (clearedOut) clearedOut.textContent = `${String(pct).padStart(2, '0')}%`;
}

function stampWipe(mx, my, rad, alpha = 1) {
  liveCtx.save();
  liveCtx.globalCompositeOperation = 'destination-out';
  liveCtx.globalAlpha = alpha;
  liveCtx.drawImage(brushCanvas, mx - rad, my - rad, rad * 2, rad * 2);
  liveCtx.restore();
  markCleared(mx, my, rad);
}

function wipeSegment(x0, y0, x1, y1, rad) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(6, rad * 0.22);
  const count = Math.max(1, Math.ceil(dist / step));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    stampWipe(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad, 0.92);
  }
}

function buildSharpBuffer() {
  if (!imgRef) return;
  const sw = Math.max(1, Math.round(width * DPR));
  const sh = Math.max(1, Math.round(height * DPR));
  sharpCanvas.width = sw;
  sharpCanvas.height = sh;
  const scale = Math.max(sw / imgRef.naturalWidth, sh / imgRef.naturalHeight);
  const dw = imgRef.naturalWidth * scale;
  const dh = imgRef.naturalHeight * scale;
  sharpCtx.drawImage(imgRef, (sw - dw) * 0.5, (sh - dh) * 0.5, dw, dh);
}

function layout() {
  width = Math.max(1, pane.clientWidth);
  height = Math.max(1, pane.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (imgRef) buildSharpBuffer();
}

function handleMove(clientX, clientY) {
  if (!ready) return;
  const rect = pane.getBoundingClientRect();
  const lx = clientX - rect.left;
  const ly = clientY - rect.top;
  const mx = (lx / rect.width) * MASK_W;
  const my = (ly / rect.height) * MASK_H;
  const inside = lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height;

  if (inside) {
    if (!pointer.hasWiped) {
      pointer.hasWiped = true;
      if (hintEl) hintEl.classList.add('faded');
    }
    if (pointer.lastMx >= 0) {
      wipeSegment(pointer.lastMx, pointer.lastMy, mx, my, WIPE_RADIUS);
    } else {
      stampWipe(mx, my, WIPE_RADIUS, 0.95);
    }
    if (drips.length < 18 && Math.hypot(mx - pointer.lastMx, my - pointer.lastMy) > 10) {
      drips.push({
        mx: mx + (Math.random() - 0.5) * WIPE_RADIUS * 0.8,
        my: my + WIPE_RADIUS * 0.45,
        vy: 16 + Math.random() * 24,
        r: 3 + Math.random() * 3.5,
        life: 2.2 + Math.random() * 1.4,
      });
    }
    pointer.inside = true;
    pointer.mx = mx;
    pointer.my = my;
    pointer.warmR = WIPE_RADIUS * 1.05;
  } else {
    pointer.inside = false;
  }
  pointer.lastMx = mx;
  pointer.lastMy = my;
}

window.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY));
pane.addEventListener('pointerleave', () => {
  pointer.inside = false;
});
refrostBtn.addEventListener('click', () => {
  if (ready) resetFrost();
});

function render(now) {
  const dt = Math.min(0.45, Math.max(0, now - lastTime));
  lastTime = now;

  if (!ready) {
    ctx.fillStyle = '#dde6ee';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // While the pointer hovers on the glass, hand warmth gently expands the cleared opening
  // and trails tiny melt beads downward so the glass stays visibly alive while hovered.
  if (pointer.inside && pointer.mx >= 0) {
    if (pointer.warmR < WARM_MAX_RADIUS) {
      const prevR = pointer.warmR;
      pointer.warmR = Math.min(WARM_MAX_RADIUS, pointer.warmR + dt * WARM_GROW_RATE);
      // Organic asymmetric warmth bloom around the resting cursor.
      const wobX = Math.cos(now * 2.2) * (pointer.warmR * 0.14);
      const wobY = Math.sin(now * 1.7) * (pointer.warmR * 0.12);
      stampWipe(pointer.mx + wobX, pointer.my + wobY, pointer.warmR, 0.65);
      if (Math.floor(pointer.warmR / 18) > Math.floor(prevR / 18) && drips.length < 22) {
        drips.push({
          mx: pointer.mx + (Math.cos(now * 5.3) * pointer.warmR * 0.55),
          my: pointer.my + pointer.warmR * 0.5,
          vy: 22 + (drips.length % 4) * 8,
          r: 3.4 + (drips.length % 3) * 1.2,
          life: 2.6,
        });
      }
    }
  }

  // Advance rolling melt beads and let them carve fine vertical clear filaments.
  for (let i = drips.length - 1; i >= 0; i--) {
    const d = drips[i];
    d.life -= dt;
    d.my += d.vy * dt;
    d.vy += 26 * dt;
    stampWipe(d.mx, d.my, d.r * 2.4, 0.85);
    if (d.life <= 0 || d.my > MASK_H + 10) drips.splice(i, 1);
  }

  // 1. Crisp underlying artwork.
  ctx.drawImage(sharpCanvas, 0, 0, width, height);

  // 2. Live frosted glass sheet with wiped clear windows.
  ctx.drawImage(frostLive, 0, 0, width, height);

  // 3. Tiny glistening melt beads descending along freshly thawed tracks.
  const sx = width / MASK_W;
  const sy = height / MASK_H;
  for (let i = 0; i < drips.length; i++) {
    const d = drips[i];
    const r = d.r * sx * 1.25;
    ctx.globalAlpha = Math.min(1, d.life * 0.8);
    ctx.drawImage(beadSprite, d.mx * sx - r, d.my * sy - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  // 4. Subtle glass edge reflection frame.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, width - 1.5, height - 1.5);
}

new ResizeObserver(layout).observe(pane);
layout();

Promise.all([loadImg(IMAGE_SRC), loadImg(NOISE_SRC)]).then(([img, noiseImg]) => {
  imgRef = img;
  buildSharpBuffer();
  buildFrostTemplate(img, noiseImg);
  resetFrost();
  ready = true;
  lastTime = performance.now() / 1000;
  render(lastTime);
});

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
