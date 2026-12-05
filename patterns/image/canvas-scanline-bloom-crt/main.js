/**
 * CRT display. The photograph is pre-warped once through a barrel distortion, then each
 * frame is composited like a tube: an RGB phosphor triad multiplied over the picture, a
 * scanline mask that hums up and down, a blurred bloom layer flickering on top, a slow
 * retrace band rolling down the screen, and the occasional sync slip that tears one band
 * of the image sideways for a beat.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-04.jpg';
const BULGE = 0.1; // barrel curvature; 0 is flat
const OVERSCAN = 1.05; // zoom so the curved edges stay inside the tube
const TRIAD_ALPHA = 0.8; // strength of the RGB phosphor stripes
const SCAN_ALPHA = 0.42; // darkness of the scanline gaps
const SCAN_PERIOD = 3; // px between scanlines
const HUM_AMP = 1.5; // px the scanline mask drifts vertically
const HUM_HZ = 0.6; // hum frequency
const BLOOM_BLUR = 7; // px blur of the bloom layer
const BLOOM_BASE = 0.3; // average bloom strength
const RETRACE_ALPHA = 0.2; // brightness of the rolling retrace band
const RETRACE_SPEED = 150; // px/s the retrace band travels
const SYNC_EVERY = [1.0, 2.2]; // min/max seconds between sync slips
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 0;
let height = 0;
let warped = null;
let bloom = null;
let triadPattern = null;
let scanPattern = null;
let vignette = null;
let ready = false;
let nextSync = 0;
let syncUntil = -1;
let tearY = 0;

function drawCover(context, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height) * OVERSCAN;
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

  // Flat source at tube resolution.
  const flat = document.createElement('canvas');
  flat.width = canvas.width;
  flat.height = canvas.height;
  drawCover(flat.getContext('2d'), img, width, height);

  // Barrel warp in horizontal slices: rows near the middle stay wide, rows at the
  // top and bottom pinch in.
  warped = document.createElement('canvas');
  warped.width = canvas.width;
  warped.height = canvas.height;
  const wctx = warped.getContext('2d');
  wctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const slices = 110;
  const sliceH = height / slices;
  const cx = width / 2;
  for (let i = 0; i < slices; i++) {
    const v = (2 * (i + 0.5)) / slices - 1;
    const s = 1 - BULGE * v * v;
    const sw = width * s;
    const y = i * sliceH;
    wctx.drawImage(
      flat,
      ((width - sw) / 2) * DPR, y * DPR, sw * DPR, sliceH * DPR + 1,
      (width - sw) / 2, y, sw, sliceH + 1
    );
  }

  // Bloom: a blurred, brightened copy of the warped tube, built at quarter
  // resolution — it is heavily blurred anyway, and software compositors only
  // manage a few full-size frames per second otherwise.
  bloom = document.createElement('canvas');
  bloom.width = Math.max(2, Math.round(canvas.width / 4));
  bloom.height = Math.max(2, Math.round(canvas.height / 4));
  const bctx = bloom.getContext('2d');
  bctx.filter = `blur(${Math.max(1, BLOOM_BLUR / 4)}px) brightness(1.45) saturate(1.15)`;
  bctx.drawImage(warped, 0, 0, bloom.width, bloom.height);
  bctx.filter = 'none';

  // RGB phosphor triad: three 1px stripes, multiplied over the picture.
  const triad = document.createElement('canvas');
  triad.width = 3;
  triad.height = 1;
  const tctx = triad.getContext('2d');
  ['#ff2a00', '#00e23a', '#0040ff'].forEach((col, i) => {
    tctx.fillStyle = col;
    tctx.fillRect(i, 0, 1, 1);
  });
  triadPattern = ctx.createPattern(triad, 'repeat');

  // Scanline mask: one dark row every SCAN_PERIOD.
  const scan = document.createElement('canvas');
  scan.width = 1;
  scan.height = SCAN_PERIOD;
  const sctx = scan.getContext('2d');
  sctx.fillStyle = `rgba(0, 0, 0, ${SCAN_ALPHA})`;
  sctx.fillRect(0, 0, 1, 1);
  scanPattern = ctx.createPattern(scan, 'repeat');

  vignette = ctx.createRadialGradient(width / 2, height * 0.46, Math.min(width, height) * 0.42, width / 2, height * 0.5, Math.max(width, height) * 0.72);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.55)');

  nextSync = SYNC_EVERY[0] + Math.random() * (SYNC_EVERY[1] - SYNC_EVERY[0]);
  ready = true;
}

function render(now) {
  const t = now / 1000;
  if (t >= nextSync) {
    syncUntil = t + 0.16;
    tearY = Math.random() * height;
    nextSync = t + SYNC_EVERY[0] + Math.random() * (SYNC_EVERY[1] - SYNC_EVERY[0]);
  }
  const slipping = t < syncUntil;
  const xoff = slipping ? (Math.random() - 0.5) * 12 : 0;

  ctx.fillStyle = '#050605';
  ctx.fillRect(0, 0, width, height);

  // The picture, slipped sideways while the sync is out.
  ctx.drawImage(warped, xoff, 0, width, height);
  if (slipping) {
    const bandH = 16 + Math.random() * 18;
    ctx.drawImage(warped, 0, tearY, canvas.width, bandH * DPR, 8 + Math.random() * 10, tearY, width, bandH);
  }

  // Phosphor triads.
  ctx.globalAlpha = TRIAD_ALPHA;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = triadPattern;
  ctx.fillRect(0, 0, width, height);

  // Scanlines humming on their own slow beat.
  const hum = Math.sin(t * HUM_HZ * Math.PI * 2) * HUM_AMP;
  ctx.save();
  ctx.translate(0, hum);
  ctx.fillStyle = scanPattern;
  ctx.fillRect(-2, -SCAN_PERIOD, width + 4, height + SCAN_PERIOD * 2);
  ctx.restore();

  // Bloom flickering on top: a slow surge (period ~1.25 s, so any two frames ~0.65 s
  // apart catch opposite phases) plus a fast buzz on top of it.
  ctx.globalCompositeOperation = 'lighter';
  const flicker = BLOOM_BASE + 0.3 * Math.sin(t * 0.8 * Math.PI * 2) + 0.07 * Math.sin(t * 43) + 0.04 * Math.sin(t * 17.3);
  ctx.globalAlpha = Math.max(0.06, flicker);
  ctx.drawImage(bloom, xoff * 0.5, 0, width, height);

  // Retrace band rolling down the tube.
  const bandY = ((t * RETRACE_SPEED) % (height + 240)) - 120;
  const band = ctx.createLinearGradient(0, bandY, 0, bandY + 110);
  band.addColorStop(0, 'rgba(255, 224, 180, 0)');
  band.addColorStop(0.5, `rgba(255, 224, 180, ${RETRACE_ALPHA})`);
  band.addColorStop(1, 'rgba(255, 224, 180, 0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = band;
  ctx.fillRect(0, bandY, width, 110);

  // Corner falloff and back to normal compositing.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

const img = new Image();
img.onload = () => {
  build();
  render(0);
  const loop = (now) => {
    render(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
img.src = IMAGE;

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (img.complete && img.naturalWidth) build();
  }, 220);
});
