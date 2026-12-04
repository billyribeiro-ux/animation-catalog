/**
 * Hexagonal mosaic.
 *
 * The photograph is resampled once into a honeycomb: each cell draws a rectangle of the
 * image scaled by its own ripple factor, and a single stroked Path2D of every hex outline
 * lays the dark grout over the lot. An idle wave breathes through the cells, and each pass
 * of the pointer drops a ripple — a travelling Gaussian ring that swells tile scale and
 * warms the crest tiles with a soft glow while a wide halo rides the front.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-03.jpg';
const HEX_R = 15; // circumradius of one cell, px at working scale
const GROUT = 4; // width of the dark cell wall between tiles
const AMBIENT = 0.08; // depth of the idle breathing wave
const AMBIENT_K = 0.02; // spatial frequency of the idle wave, 1/px
const AMBIENT_SPEED = 1.4; // rad/s of the idle wave
const RIPPLE_SPEED = 300; // px/s a ripple front expands
const RIPPLE_DECAY = 0.55; // 1/s fade of a ripple
const RIPPLE_AMP = 0.5; // peak scale excursion at a ripple crest
const RIPPLE_WIDTH = 64; // px width of the crest ring
const GLOW = 0.45; // peak warmth of a glowing crest tile
const IDLE_EVERY = 3; // seconds between ripples the page drops on its own
const MAX_RIPPLES = 5;
const MAX_WIDTH = 1280;
// ---------------------------------------------------------------------------------------------

const BG = '#17110a';
const SQRT3 = Math.sqrt(3);
const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tilesText = document.querySelector('[data-tiles]');
const ripplesText = document.querySelector('[data-ripples]');

const photo = new Image();
photo.src = IMAGE;

let width = 2;
let height = 2;
let base = null; // offscreen cover-cropped sheet the cells sample from
let mapScale = 1;
let cropX = 0;
let cropY = 0;
let tiles = [];
let hw = 6;
let hh = 6;
let groutPath = null;
let seeded = false;
let nextIdle = 2.2;
const ripples = [];

function hexPath(path, cx, cy) {
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2;
    const px = cx + HEX_R * Math.cos(a);
    const py = cy + HEX_R * Math.sin(a);
    if (k === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();
}

function layout() {
  const rect = stage.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;
  const scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), MAX_WIDTH / rect.width);
  width = Math.max(2, Math.round(rect.width * scale));
  height = Math.max(2, Math.round(rect.height * scale));
  canvas.width = width;
  canvas.height = height;
  if (!photo.complete || !photo.naturalWidth) return;
  base = document.createElement('canvas');
  base.width = width;
  base.height = height;
  const bctx = base.getContext('2d');
  const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const dw = photo.naturalWidth * cover;
  const dh = photo.naturalHeight * cover;
  bctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
  mapScale = cover;
  cropX = (width - dw) / 2;
  cropY = (height - dh) / 2;
  hw = Math.max(4, SQRT3 * HEX_R * 0.5 - GROUT);
  hh = Math.max(4, HEX_R - GROUT * 1.2);
  tiles = [];
  const colW = SQRT3 * HEX_R;
  const rowH = 1.5 * HEX_R;
  for (let row = 0; row * rowH < height + HEX_R; row++) {
    const y = HEX_R + row * rowH;
    const xo = row % 2 ? colW / 2 : 0;
    for (let col = -1; col * colW + xo < width + colW; col++) {
      tiles.push({ x: col * colW + xo, y });
    }
  }
  groutPath = new Path2D();
  for (const tile of tiles) hexPath(groutPath, tile.x, tile.y);
  if (tilesText) tilesText.textContent = `${(tiles.length / 1000).toFixed(1)}k`;
}

function spawn(x, y, t) {
  ripples.push({ x, y, t0: t });
  if (ripples.length > MAX_RIPPLES) ripples.shift();
}

let lastSpawn = { x: -1e5, y: -1e5, at: -1 };
window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = (event.clientX - rect.left) * (width / rect.width);
  const y = (event.clientY - rect.top) * (height / rect.height);
  const now = performance.now() / 1000;
  const dx = x - lastSpawn.x;
  const dy = y - lastSpawn.y;
  if (dx * dx + dy * dy > 22 * 22 && now - lastSpawn.at > 0.11) {
    spawn(x, y, now);
    lastSpawn = { x, y, at: now };
  }
});

function frame(now) {
  const t = now / 1000;
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  if (base) {
    if (!seeded) {
      seeded = true;
      spawn(width * 0.5, height * 0.5, t - 0.15);
    }
    if (t >= nextIdle) {
      nextIdle = t + IDLE_EVERY;
      spawn(width * (0.6 + 0.28 * Math.sin(t * 0.23 + 1.1)), height * (0.42 + 0.3 * Math.sin(t * 0.17 + 2.2)), t);
    }
    const cxc = width / 2;
    const cyc = height / 2;
    const alive = [];
    const reach = Math.hypot(width, height) + RIPPLE_WIDTH * 6;
    for (const ripple of ripples) {
      const age = t - ripple.t0;
      if (age >= 0 && age * RIPPLE_SPEED < reach) alive.push(ripple);
    }
    ripples.length = 0;
    ripples.push(...alive);
    const glow = [];
    for (const tile of tiles) {
      let w = AMBIENT * Math.sin(Math.hypot(tile.x - cxc, tile.y - cyc) * AMBIENT_K - t * AMBIENT_SPEED);
      for (const ripple of alive) {
        const ring = Math.hypot(tile.x - ripple.x, tile.y - ripple.y) - (t - ripple.t0) * RIPPLE_SPEED;
        w += RIPPLE_AMP * Math.exp(-(t - ripple.t0) * RIPPLE_DECAY) * Math.exp(-((ring / RIPPLE_WIDTH) ** 2));
      }
      const s = Math.min(1.9, Math.max(0.55, 1 + w));
      const sw = (2 * hw) / s / mapScale;
      const sh = (2 * hh) / s / mapScale;
      const scx = (tile.x + cropX) / mapScale;
      const scy = (tile.y + cropY) / mapScale;
      const sx = Math.min(Math.max(scx - sw / 2, 0), Math.max(0, base.width - sw));
      const sy = Math.min(Math.max(scy - sh / 2, 0), Math.max(0, base.height - sh));
      ctx.drawImage(base, sx, sy, sw, sh, tile.x - hw, tile.y - hh, 2 * hw, 2 * hh);
      if (w > 0.1) glow.push(tile.x, tile.y, Math.min(1, w / RIPPLE_AMP));
    }
    ctx.strokeStyle = BG;
    ctx.lineWidth = GROUT;
    ctx.stroke(groutPath);
    for (let i = 0; i < glow.length; i += 3) {
      const cell = new Path2D();
      hexPath(cell, glow[i], glow[i + 1]);
      ctx.fillStyle = `rgba(255, 187, 92, ${(GLOW * glow[i + 2]).toFixed(3)})`;
      ctx.fill(cell);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const ripple of alive) {
      const age = t - ripple.t0;
      const a = Math.exp(-age * RIPPLE_DECAY) * 0.1;
      if (a < 0.004) continue;
      const front = age * RIPPLE_SPEED;
      const outer = front + RIPPLE_WIDTH * 2;
      const grad = ctx.createRadialGradient(ripple.x, ripple.y, Math.max(1, front - RIPPLE_WIDTH), ripple.x, ripple.y, outer);
      grad.addColorStop(0, 'rgba(255, 180, 84, 0)');
      grad.addColorStop(0.55, `rgba(255, 180, 84, ${a.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 180, 84, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(ripple.x - outer, ripple.y - outer, outer * 2, outer * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (ripplesText) ripplesText.textContent = String(ripples.length);
  requestAnimationFrame(frame);
}

photo.addEventListener('load', layout);
new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
