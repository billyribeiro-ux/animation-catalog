/**
 * Glitched slices of an image. The picture is drawn whole, then horizontal bands are copied on
 * top of themselves with a sideways offset. Bursts add large displaced slices, slices whose red
 * and cyan halves are pulled apart (two pre-tinted copies of the picture, added back together)
 * and inverted bands; between bursts only thin slices jitter and a tracking band rolls through.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MICRO = [3, 6]; // thin slices that jitter between bursts: fewest and most
const MICRO_EVERY = [70, 140]; // milliseconds between re-rolls of the thin slices
const BURST_EVERY = [500, 1500]; // milliseconds of calm between bursts
const BURST = [5, 9]; // slices in a burst: fewest and most
const SHIFT = [50, 170]; // how far a burst slice slides, in px at 1280 wide
const SPLIT = 14; // px between the red and cyan copies of a split slice
const BLOCKS = 12; // copied rectangles of noise in a burst
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const signal = document.querySelector('[data-signal]');
const picture = document.querySelector('[data-art]');
const ctx = canvas.getContext('2d');
await picture.decode();

// Red-only and cyan-only copies: added together they rebuild the full colour.
const tinted = (colour) => {
  const copy = document.createElement('canvas');
  copy.width = picture.naturalWidth;
  copy.height = picture.naturalHeight;
  const paint = copy.getContext('2d');
  paint.drawImage(picture, 0, 0);
  paint.globalCompositeOperation = 'multiply';
  paint.fillStyle = colour;
  paint.fillRect(0, 0, copy.width, copy.height);
  return copy;
};
const RED = tinted('#ff0000');
const CYAN = tinted('#00ffff');

let W = 0;
let H = 0;
let dpr = 1;
let unit = 1;
let scale = 1;
let offsetX = 0;
let offsetY = 0;
function layout() {
  W = hero.clientWidth;
  H = hero.clientHeight;
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  unit = W / 1280;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  // Cover fit: the picture fills the frame and is cropped on one axis.
  scale = Math.max(W / picture.naturalWidth, H / picture.naturalHeight);
  offsetX = (W - picture.naturalWidth * scale) / 2;
  offsetY = (H - picture.naturalHeight * scale) / 2;
}

// Draw the band of the picture that belongs at destX across the full width, height tall.
function band(source, destX, y, height) {
  ctx.drawImage(source, (destX - offsetX) / scale, (y - offsetY) / scale, W / scale, height / scale, destX, y, W, height);
}

const between = (range) => range[0] + Math.random() * (range[1] - range[0]);
let micro = [];
let bursts = [];
let blocks = [];
let microAt = 0;
let burstAt = 600;

function roll(now) {
  if (now > microAt) {
    microAt = now + between(MICRO_EVERY);
    micro = Array.from({ length: between(MICRO) | 0 }, () => ({ y: Math.random() * H, h: 2 + Math.random() * 8, dx: (Math.random() - 0.5) * 60 * unit }));
  }
  if (now > burstAt) {
    burstAt = now + between(BURST_EVERY);
    const life = 160 + Math.random() * 220;
    bursts = Array.from({ length: between(BURST) | 0 }, () => {
      const split = Math.random() < 0.4;
      return { y: Math.random() * H, h: 8 + Math.random() * 54, dx: (Math.random() - 0.5) * 2 * between(SHIFT) * unit, split: split ? SPLIT * unit * (0.5 + Math.random()) : 0, invert: !split && Math.random() < 0.25, until: now + life * (0.6 + Math.random() * 0.6) };
    });
    blocks = Array.from({ length: BLOCKS }, () => {
      const w = (30 + Math.random() * 130) * unit;
      const h = (5 + Math.random() * 26) * unit;
      return { x: Math.random() * W, y: Math.random() * H, w, h, ox: (Math.random() - 0.5) * 220 * unit, oy: (Math.random() - 0.5) * 90 * unit, wash: Math.random() < 0.35 ? (Math.random() < 0.5 ? '#ff2e7e' : '#6cf2ff') : null, until: now + life };
    });
  }
}

function frameTick(now) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(picture, offsetX, offsetY, picture.naturalWidth * scale, picture.naturalHeight * scale);
  roll(now);

  for (const slice of micro) band(picture, slice.dx, slice.y, slice.h);
  for (const slice of bursts) {
    if (slice.until < now) continue;
    const y = Math.max(0, slice.y);
    const h = Math.min(slice.h, H - y);
    if (h <= 0) continue;
    if (slice.split) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, y, W, h);
      ctx.globalCompositeOperation = 'lighter';
      band(RED, slice.dx - slice.split, y, h);
      band(CYAN, slice.dx + slice.split, y, h);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      band(picture, slice.dx, y, h);
      if (slice.invert) {
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, y, W, h);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  for (const block of blocks) {
    if (block.until < now) continue;
    ctx.drawImage(picture, (block.x + block.ox - offsetX) / scale, (block.y + block.oy - offsetY) / scale, block.w / scale, block.h / scale, block.x, block.y, block.w, block.h);
    if (!block.wash) continue;
    ctx.globalCompositeOperation = block.wash === '#ff2e7e' ? 'multiply' : 'screen';
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = block.wash;
    ctx.fillRect(block.x, block.y, block.w, block.h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // A tracking band rolls down the picture and a few hairlines flicker.
  const rollY = ((now / 3400) % 1) * (H + 240) - 120;
  const sweep = ctx.createLinearGradient(0, rollY - 120, 0, rollY + 120);
  sweep.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sweep.addColorStop(0.5, 'rgba(255, 255, 255, 0.09)');
  sweep.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(0, rollY - 120, W, 240);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, Math.random() * H, W, 1);
  requestAnimationFrame(frameTick);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frameTick);
setInterval(() => {
  signal.textContent = `${(91 + Math.random() * 8).toFixed(1)}%`;
}, 900);
