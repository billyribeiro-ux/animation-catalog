/**
 * Pointillism. The photograph is sampled into tens of thousands of small dots of pure local
 * colour, laid onto a primed ground band by band (top to bottom, shuffled inside each band)
 * over a few seconds — Seurat working at speed. Once the picture resolves, a shimmer of
 * sunlight dots and a slow varnish sheen keep the surface alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-01.jpg';
const BUILD = 4.6; // seconds for the whole picture to be laid in
const BUILD_DELAY = 0.15; // seconds before the first dot lands
const DOTS_PER_KPX = 74; // dots per thousand canvas pixels (density)
const R_MIN = 1.6; // smallest dot radius, px
const R_VAR = 1.7; // extra random radius on top
const BANDS = 12; // diagonal bands the painting sweeps through
const HUE_JITTER = 14; // per-dot brightness jitter, 0-255 units
const SHIMMER_DOTS = 130; // sunlight dots drawn per frame after the build
const SHIMMER_ALPHA = 0.1;
const SHEEN_ALPHA = 0.05; // moving varnish sheen strength
const GROUND = '#f6efdc'; // primed canvas colour
// ---------------------------------------------------------------------------------------------

const holder = document.querySelector('.canvas-frame');
const canvas = document.querySelector('[data-canvas]');
const dotsOut = document.querySelector('[data-dots]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 0;
let height = 0;
let dots = [];
let shimmer = [];
let ptr = 0;
let ground = null;
let painting = null;
let paintCtx = null;
let sprite = null;
let completeAt = 0;

let seed = 9871;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function drawCover(context, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  context.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function build() {
  width = Math.max(2, canvas.clientWidth);
  height = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Coarse sample of the photograph for dot colours.
  const sampleW = 320;
  const sample = document.createElement('canvas');
  sample.width = sampleW;
  sample.height = Math.max(2, Math.round((sampleW * height) / width));
  drawCover(sample.getContext('2d'), img, sample.width, sample.height);
  const data = sample.getContext('2d').getImageData(0, 0, sample.width, sample.height).data;
  const colorAt = (x, y) => {
    const xi = Math.max(0, Math.min(sample.width - 1, Math.round((x / width) * sample.width)));
    const yi = Math.max(0, Math.min(sample.height - 1, Math.round((y / height) * sample.height)));
    const k = (yi * sample.width + xi) * 4;
    return [data[k], data[k + 1], data[k + 2]];
  };

  seed = 9871;
  const count = Math.round((width * height * DOTS_PER_KPX) / 1000);
  dots = [];
  for (let i = 0; i < count; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const [r, g, b] = colorAt(x, y);
    const j = Math.round((rand() - 0.5) * 2 * HUE_JITTER);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    dots.push({
      x,
      y,
      r: R_MIN + rand() * R_VAR,
      col: `rgb(${Math.max(0, Math.min(255, r + j))}, ${Math.max(0, Math.min(255, g + j))}, ${Math.max(0, Math.min(255, b + j))})`,
      band: Math.floor((y / height + (x / width) * 0.45) * BANDS) + (rand() - 0.5) * 0.8,
      lum,
    });
  }
  dots.sort((a, b) => a.band - b.band);
  shimmer = dots.filter((d) => d.lum < 0.86);
  dotsOut.textContent = count.toLocaleString('en-US');
  ptr = 0;
  completeAt = 0;

  // Primed ground: tone, weave, a whisper of vignette.
  ground = document.createElement('canvas');
  ground.width = canvas.width;
  ground.height = canvas.height;
  const gctx = ground.getContext('2d');
  gctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gctx.fillStyle = GROUND;
  gctx.fillRect(0, 0, width, height);
  const noise = document.createElement('canvas');
  noise.width = 256;
  noise.height = 256;
  const nctx = noise.getContext('2d');
  nctx.drawImage(noiseImg, 0, 0, 256, 256);
  gctx.globalAlpha = 0.05;
  gctx.fillStyle = gctx.createPattern(noise, 'repeat');
  gctx.fillRect(0, 0, width, height);
  gctx.globalAlpha = 1;
  const vig = gctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.max(width, height) * 0.75);
  vig.addColorStop(0, 'rgba(60, 40, 12, 0)');
  vig.addColorStop(1, 'rgba(60, 40, 12, 0.08)');
  gctx.fillStyle = vig;
  gctx.fillRect(0, 0, width, height);

  // The painting accumulates here, so dots are only ever laid down once.
  painting = document.createElement('canvas');
  painting.width = canvas.width;
  painting.height = canvas.height;
  paintCtx = painting.getContext('2d');
  paintCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Soft sunlight sprite for the shimmer.
  sprite = document.createElement('canvas');
  sprite.width = 24;
  sprite.height = 24;
  const sp = sprite.getContext('2d');
  const sg = sp.createRadialGradient(12, 12, 0, 12, 12, 12);
  sg.addColorStop(0, 'rgba(255, 244, 214, 0.9)');
  sg.addColorStop(1, 'rgba(255, 244, 214, 0)');
  sp.fillStyle = sg;
  sp.fillRect(0, 0, 24, 24);
}

function render(now) {
  const t = now / 1000;
  const buildT = Math.min(1, Math.max(0, (t - BUILD_DELAY) / BUILD));
  const target = Math.round(buildT * dots.length);
  if (ptr < target) {
    for (; ptr < target; ptr++) {
      const d = dots[ptr];
      paintCtx.fillStyle = d.col;
      paintCtx.beginPath();
      paintCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      paintCtx.fill();
    }
    if (ptr >= dots.length && !completeAt) completeAt = t;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(ground, 0, 0, width, height);
  ctx.drawImage(painting, 0, 0, width, height);

  // Sunlight shimmer on the finished surface.
  if (completeAt) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < SHIMMER_DOTS; i++) {
      const d = shimmer[(Math.random() * shimmer.length) | 0];
      const s = 10 + 8 * Math.sin(t * 3 + i * 1.7);
      ctx.globalAlpha = SHIMMER_ALPHA * (0.6 + 0.4 * Math.sin(t * 2.2 + d.x));
      ctx.drawImage(sprite, d.x - s / 2, d.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    // Varnish sheen drifting across.
    const sx = width * (0.5 + 0.6 * Math.sin(t * 0.16));
    const sheen = ctx.createLinearGradient(sx - width * 0.25, 0, sx + width * 0.25, height * 0.4);
    sheen.addColorStop(0, 'rgba(255, 250, 235, 0)');
    sheen.addColorStop(0.5, `rgba(255, 250, 235, ${SHEEN_ALPHA})`);
    sheen.addColorStop(1, 'rgba(255, 250, 235, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  }
}

const noiseImg = new Image();
noiseImg.src = '/assets/noise.png';
const img = new Image();
let imgReady = false;
let noiseReady = false;
let started = false;
function maybeStart() {
  if (started || !imgReady || !noiseReady) return;
  started = true;
  build();
  render(0);
  const loop = (now) => {
    render(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
img.onload = () => {
  imgReady = true;
  maybeStart();
};
noiseImg.onload = () => {
  noiseReady = true;
  maybeStart();
};
img.src = IMAGE;

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (img.complete && img.naturalWidth) {
      const finished = ptr >= dots.length;
      build();
      if (finished) {
        // Re-lay the finished painting instantly on resize.
        for (; ptr < dots.length; ptr++) {
          const d = dots[ptr];
          paintCtx.fillStyle = d.col;
          paintCtx.beginPath();
          paintCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          paintCtx.fill();
        }
        completeAt = performance.now() / 1000;
      }
    }
  }, 220);
});
