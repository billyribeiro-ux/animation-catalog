/**
 * Two-ink risograph proof.
 *
 * The photograph is separated once into two ink plates: a riso blue keyed from the red
 * channel and a fluorescent pink keyed from green plus blue, each pushed through a Bayer
 * dot screen. Every frame prints both plates in `multiply` on paper, offset a few pixels
 * out of register on a slow double sine, with a jittering paper grain over the top — the
 * way a misfed riso drifts and never lands twice on the same sheet.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-05.jpg';
const NOISE = '/assets/noise.png';
const PAPER = '#f6f1e4';
const INK_BLUE = [0, 120, 191]; // riso blue — keyed from the red channel
const INK_PINK = [255, 72, 176]; // fluorescent pink — keyed from green + blue
const PLATE_CURVE = 1.3; // contrast applied to each plate's channel key
const SCREEN_SHARE = 0.4; // share of each plate that goes through the dot screen
const GRAIN_ALPHA = 0.07; // strength of the paper grain pass
const DRIFT_AMP = 6; // px the plates wander out of register
const DRIFT_SPEED = 1.05; // rad/s of the main drift
const DRIFT_WOBBLE = 2.2; // px of a slower, secondary drift
const MAX_PLATE_WIDTH = 1100;
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const driftText = document.querySelector('[data-drift]');
const meterFill = document.querySelector('[data-meter]');

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((value) => value / 16 + 1 / 32));

const photo = new Image();
photo.src = IMAGE;
const grain = new Image();
grain.src = NOISE;

let width = 2;
let height = 2;
let bluePlate = null;
let pinkPlate = null;
let grainPattern = null;

function makePlate(source, ink, key) {
  const plate = document.createElement('canvas');
  plate.width = width;
  plate.height = height;
  const pctx = plate.getContext('2d');
  const out = pctx.createImageData(width, height);
  const src = source.data;
  const dst = out.data;
  for (let y = 0; y < height; y++) {
    const row = BAYER[y & 3];
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let a = key(src[i], src[i + 1], src[i + 2]);
      a = Math.min(1, Math.max(0, (a - 0.5) * PLATE_CURVE + 0.5));
      a = a * (1 - SCREEN_SHARE) + (a > row[x & 3] ? 1 : 0) * SCREEN_SHARE;
      dst[i] = ink[0];
      dst[i + 1] = ink[1];
      dst[i + 2] = ink[2];
      dst[i + 3] = a * 255;
    }
  }
  pctx.putImageData(out, 0, 0);
  return plate;
}

function buildPlates() {
  const rect = sheet.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;
  const scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), MAX_PLATE_WIDTH / rect.width);
  const w = Math.max(2, Math.round(rect.width * scale));
  const h = Math.max(2, Math.round(rect.height * scale));
  canvas.width = w;
  canvas.height = h;
  if (!photo.complete || !photo.naturalWidth) return;
  width = w;
  height = h;
  grainPattern = null;
  const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const dw = photo.naturalWidth * cover;
  const dh = photo.naturalHeight * cover;
  const hold = document.createElement('canvas');
  hold.width = width;
  hold.height = height;
  const hctx = hold.getContext('2d');
  hctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
  const scanned = hctx.getImageData(0, 0, width, height);
  bluePlate = makePlate(scanned, INK_BLUE, (r) => 1 - r / 255);
  pinkPlate = makePlate(scanned, INK_PINK, (r, g, b) => 1 - (g + b) / 510);
}

function frame(now) {
  const t = now / 1000;
  const drift = DRIFT_AMP * Math.sin(t * DRIFT_SPEED) + DRIFT_WOBBLE * Math.sin(t * 0.31 + 1.7);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  if (bluePlate && pinkPlate) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(bluePlate, drift, -drift * 0.45);
    ctx.drawImage(pinkPlate, -drift * 0.85, drift * 0.6);
    if (grain.complete && grain.naturalWidth) {
      if (!grainPattern) grainPattern = ctx.createPattern(grain, 'repeat');
      const gx = Math.floor(Math.random() * 90);
      const gy = Math.floor(Math.random() * 90);
      ctx.save();
      ctx.translate(-gx, -gy);
      ctx.globalAlpha = GRAIN_ALPHA;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, width + gx, height + gy);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  if (driftText && meterFill) {
    driftText.textContent = `${drift >= 0 ? '+' : '-'}${Math.abs(drift).toFixed(1)} px`;
    meterFill.style.transform = `scaleX(${Math.min(1, Math.abs(drift) / (DRIFT_AMP + DRIFT_WOBBLE)).toFixed(3)})`;
  }
  requestAnimationFrame(frame);
}

photo.addEventListener('load', buildPlates);
new ResizeObserver(buildPlates).observe(sheet);
buildPlates();
requestAnimationFrame(frame);
