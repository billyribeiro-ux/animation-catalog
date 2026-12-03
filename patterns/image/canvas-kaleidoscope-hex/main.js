/**
 * Hexagonal kaleidoscope. A 60-degree wedge of the source image is baked into a sprite each
 * frame — the sample point wanders the photograph, the sample rotates and zooms — and that
 * sprite is mirrored twelve ways around the centre of a clipped hexagon, with two small
 * satellite hexes re-using the same facet at their own phases. Pure clock-driven motion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPIN = 0.34; // rad/s rotation of the hero hex
const ZOOM_BASE = 1.12; // base sample zoom into the source
const ZOOM_BREATH = 0.14; // amplitude of the zoom breathing
const HERO_R = 0.42; // hero hex radius, share of min(view w, h)
const SAT_R = 64; // satellite hex radius, px
const SAMPLE_DRIFT = 0.3; // how far the sample point wanders, share of the image
const IMAGE_URL = '/assets/abstract-08.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const thetaOut = document.querySelector('[data-theta]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = IMAGE_URL;

const S = 380; // sprite size, px
const sprite = document.createElement('canvas');
sprite.width = S;
sprite.height = S;
const sctx = sprite.getContext('2d');

let W = 1;
let H = 1;
let lastTheta = '';

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function hexPath(cx, cy, r, rot) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = rot + (k * Math.PI) / 3;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function bakeSprite(t) {
  const sx = 0.5 + SAMPLE_DRIFT * Math.sin(t * 0.1) * img.width;
  const sy = 0.5 + SAMPLE_DRIFT * Math.sin(t * 0.063 + 1.7) * img.height;
  const zoom = ZOOM_BASE + ZOOM_BREATH * Math.sin(t * 0.11);
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, S, S);
  sctx.save();
  sctx.translate(0, S / 2);
  sctx.rotate(t * 0.05);
  sctx.scale(zoom, zoom);
  sctx.translate(-sx, -sy);
  sctx.drawImage(img, 0, 0);
  sctx.restore();
  sctx.globalCompositeOperation = 'destination-in';
  sctx.beginPath();
  sctx.moveTo(0, S / 2);
  sctx.lineTo(0.866 * S, 0);
  sctx.lineTo(0.866 * S, S);
  sctx.closePath();
  sctx.fillStyle = '#fff';
  sctx.fill();
  sctx.globalCompositeOperation = 'source-over';
}

function drawFacets(cx, cy, r, rot) {
  const k = r / (0.866 * S);
  const half = (k * S) / 2;
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.drawImage(sprite, 0, -half, k * S, k * S);
    ctx.scale(1, -1);
    ctx.drawImage(sprite, 0, -half, k * S, k * S);
    ctx.restore();
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  bakeSprite(t);

  const R = HERO_R * Math.min(W, H);
  const cx = W * 0.56;
  const cy = H * 0.52;
  const rot = t * SPIN;

  ctx.save();
  hexPath(cx, cy, R, rot * 0.18);
  ctx.clip();
  drawFacets(cx, cy, R, rot);
  ctx.restore();
  hexPath(cx, cy, R, rot * 0.18);
  ctx.strokeStyle = 'rgba(239, 233, 245, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawSatellite(W * 0.86, H * 0.8, SAT_R, t * 0.52 + 1.4);
  drawSatellite(W * 0.94, H * 0.56, SAT_R * 0.62, -t * 0.44 + 3.1);

  const deg = Math.round(((rot * 180) / Math.PI) % 360);
  const label = String((deg + 360) % 360).padStart(3, '0') + '\u00b0';
  if (label !== lastTheta) {
    lastTheta = label;
    thetaOut.textContent = label;
  }
}

function drawSatellite(cx, cy, r, rot) {
  ctx.save();
  hexPath(cx, cy, r, rot * 0.3);
  ctx.clip();
  drawFacets(cx, cy, r, rot);
  ctx.restore();
  hexPath(cx, cy, r, rot * 0.3);
  ctx.strokeStyle = 'rgba(239, 233, 245, 0.22)';
  ctx.stroke();
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

img.decode().then(() => {
  resize();
  new ResizeObserver(resize).observe(stage);
  render(0);
  requestAnimationFrame(frame);
});
