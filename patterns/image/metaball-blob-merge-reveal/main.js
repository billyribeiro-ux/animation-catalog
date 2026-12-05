/**
 * Metaball merge reveal. Six soft bodies drift on independent orbits and swell on a
 * shared clock. They are rasterised to a low-resolution mask, passed through a
 * blur-then-contrast threshold chain so overlapping bodies fuse into one gooey blob,
 * and that mask is punched into the photograph with destination-in. When the bodies
 * reach full size their union covers the frame: the plate is fully unmasked. Then the
 * blob melts away and the cycle begins again. Everything is a pure function of the
 * clock, so the reveal seeks cleanly under any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SOURCE = '/assets/abstract-08.jpg';
const GROW = 3.0; // seconds of swelling until the blob covers the frame
const HOLD = 2.2; // seconds the unmasked photograph holds
const RELEASE = 1.6; // seconds the blob melts away before restarting
const MIN_R = 0.07; // resting radius as a fraction of the small frame side
const MAX_R = 0.66; // swollen radius fraction for the largest body
const MASK_SCALE = 0.34; // mask canvas resolution relative to the stage
const GOO_BLUR = 7; // px of blur feeding the threshold
const GOO_CONTRAST = 34; // contrast that snaps the blurred mask to a membrane
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const typeWrap = document.querySelector('[data-type]');
const fill = document.querySelector('[data-fill]');
const percent = document.querySelector('[data-percent]');
const ctx = canvas.getContext('2d');

const CYCLE = GROW + HOLD + RELEASE;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Bodies: a big central mass, four anchored near the corners, one stray. Orbit radii
// are small enough that the swollen union always closes over the whole frame.
const BODIES = [
  { cx: 0.5, cy: 0.52, ox: 0.05, oy: 0.04, fx: 0.21, fy: 0.17, share: 1.0 },
  { cx: 0.14, cy: 0.2, ox: 0.05, oy: 0.06, fx: 0.13, fy: 0.23, share: 0.92 },
  { cx: 0.87, cy: 0.16, ox: 0.05, oy: 0.05, fx: 0.19, fy: 0.12, share: 0.9 },
  { cx: 0.13, cy: 0.83, ox: 0.06, oy: 0.04, fx: 0.16, fy: 0.2, share: 0.94 },
  { cx: 0.86, cy: 0.85, ox: 0.05, oy: 0.06, fx: 0.11, fy: 0.15, share: 0.9 },
  { cx: 0.51, cy: 0.17, ox: 0.09, oy: 0.05, fx: 0.24, fy: 0.19, share: 0.8 },
].map((body, index) => ({ ...body, phase: index * 1.9 }));

let width = 1;
let height = 1;
let photoLayer = null;
let maskCanvas = null;
let maskCtx = null;
let gooCanvas = null;
let gooCtx = null;
let lastReadout = -1;
let supportsFilter = true;

const photo = new Image();
photo.src = SOURCE;
photo.onload = layout;
layout();

function buildPhotoLayer() {
  photoLayer = document.createElement('canvas');
  photoLayer.width = width;
  photoLayer.height = height;
  const pctx = photoLayer.getContext('2d');
  const scale = Math.max(width / photo.width, height / photo.height);
  const dw = photo.width * scale;
  const dh = photo.height * scale;
  pctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = width;
  canvas.height = height;

  const mw = Math.max(2, Math.round(width * MASK_SCALE));
  const mh = Math.max(2, Math.round(height * MASK_SCALE));
  maskCanvas = document.createElement('canvas');
  maskCanvas.width = mw;
  maskCanvas.height = mh;
  maskCtx = maskCanvas.getContext('2d');
  gooCanvas = document.createElement('canvas');
  gooCanvas.width = mw;
  gooCanvas.height = mh;
  gooCtx = gooCanvas.getContext('2d');
  supportsFilter = typeof maskCtx.filter === 'string';

  if (photo.complete && photo.naturalWidth) buildPhotoLayer();
}

function coverage(t) {
  const phase = t % CYCLE;
  if (phase < GROW) return easeInOutCubic(phase / GROW);
  if (phase < GROW + HOLD) return 1;
  const local = (phase - GROW - HOLD) / RELEASE;
  return 1 - local * local; // melts away fast, then slows into the dark
}

function render(now) {
  const t = now / 1000;
  const cov = coverage(t);
  const mw = maskCanvas.width;
  const mh = maskCanvas.height;
  const minWH = Math.min(width, height);

  // Rasterise the bodies blurred; the contrast pass afterwards snaps them to a membrane.
  maskCtx.clearRect(0, 0, mw, mh);
  if (supportsFilter) maskCtx.filter = `blur(${Math.max(1, GOO_BLUR * MASK_SCALE)}px)`;
  maskCtx.fillStyle = '#fff';
  for (const body of BODIES) {
    const bx = (body.cx + body.ox * Math.sin(t * body.fx * Math.PI * 2 + body.phase)) * mw;
    const by = (body.cy + body.oy * Math.cos(t * body.fy * Math.PI * 2 + body.phase * 1.7)) * mh;
    const base = MIN_R + (MAX_R * body.share - MIN_R) * cov * cov;
    const r = (base * (1 + 0.07 * Math.sin(t * 2.1 + body.phase)) * minWH) / 2;
    maskCtx.beginPath();
    maskCtx.arc(bx, by, Math.max(0, r * MASK_SCALE), 0, Math.PI * 2);
    maskCtx.fill();
  }
  if (supportsFilter) maskCtx.filter = 'none';

  gooCtx.clearRect(0, 0, mw, mh);
  if (supportsFilter) gooCtx.filter = `contrast(${GOO_CONTRAST})`;
  gooCtx.drawImage(maskCanvas, 0, 0);
  if (supportsFilter) gooCtx.filter = 'none';

  ctx.clearRect(0, 0, width, height);
  if (photoLayer) {
    ctx.drawImage(photoLayer, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(gooCanvas, 0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  }

  if (t - lastReadout > 0.12) {
    lastReadout = t;
    const pct = Math.round(cov * 100);
    percent.textContent = `${String(pct).padStart(3, '0')}%`;
    fill.style.transform = `scaleX(${cov.toFixed(4)})`;
    typeWrap.style.opacity = Math.max(0, 1 - cov * 1.25).toFixed(3);
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
