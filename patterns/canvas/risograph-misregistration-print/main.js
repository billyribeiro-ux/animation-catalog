/**
 * Risograph misregistration print.
 *
 * The photograph is separated once into two ink masks (steel blue for the mid tones,
 * fluorescent pink for the darks) with a Bayer-dithered threshold for riso grain. The press
 * then stamps on a loop: every PASS seconds a fresh pair of layers is multiplied onto the
 * print bed, each drum at its own offset — a per-pass jump from a hash of the pass number plus
 * a continuous lissajous wander — so the inks drift in and out of misregistered overlap.
 * A destination-out pass fades the bed slowly, leaving ghost impressions of the run, and a
 * registration cross tracks the live drift over the crop marks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PASS = 4.4; // seconds between stamps
const RISE = 0.35; // seconds for a stamp to appear
const HOLD = 1.6; // seconds a stamp sits fully inked before fading
const FADE = 2.1; // seconds a stamp takes to leave
const BED_RATE = 0.45; // per-second exponential fade of the print bed
const JUMP = 14; // max px of per-pass registration jump (at bed scale)
const WANDER = 3; // px of continuous lissajous wander
const MASK_W = 440; // ink separation working width
const MASK_H = 275; // ink separation working height
const BED_SCALE = 0.62; // print bed scale relative to the sheet
const INK_BLUE = [43, 70, 200];
const INK_PINK = [255, 63, 168];
// ---------------------------------------------------------------------------------------------

const press = document.querySelector('.press');
const canvas = document.querySelector('[data-canvas]');
const regLabel = document.querySelector('[data-reg]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);

// Ink separations are computed once from the photograph.
const inks = [null, null];
const photo = new Image();
photo.onload = () => {
  try {
    const work = document.createElement('canvas');
    work.width = MASK_W;
    work.height = MASK_H;
    const g = work.getContext('2d');
    const ia = photo.naturalWidth / photo.naturalHeight;
    const pa = MASK_W / MASK_H;
    let dw;
    let dh;
    if (ia > pa) {
      dh = MASK_H;
      dw = MASK_H * ia;
    } else {
      dw = MASK_W;
      dh = MASK_W / ia;
    }
    g.drawImage(photo, (MASK_W - dw) / 2, (MASK_H - dh) / 2, dw, dh);
    const data = g.getImageData(0, 0, MASK_W, MASK_H).data;
    const bands = [
      { color: INK_BLUE, lo: 0.28, hi: 0.74 }, // mid tones
      { color: INK_PINK, lo: 0.0, hi: 0.42 }, // darks
    ];
    bands.forEach((band, slot) => {
      const layer = document.createElement('canvas');
      layer.width = MASK_W;
      layer.height = MASK_H;
      const lg = layer.getContext('2d');
      const out = lg.createImageData(MASK_W, MASK_H);
      const px = out.data;
      for (let y = 0; y < MASK_H; y++) {
        for (let x = 0; x < MASK_W; x++) {
          const i = (y * MASK_W + x) * 4;
          const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          const dither = BAYER[(y % 4) * 4 + (x % 4)] - 0.5;
          const l = lum + dither * 0.14;
          if (l >= band.lo && l < band.hi) {
            px[i] = band.color[0];
            px[i + 1] = band.color[1];
            px[i + 2] = band.color[2];
            px[i + 3] = 255;
          }
        }
      }
      lg.putImageData(out, 0, 0);
      inks[slot] = layer;
    });
  } catch (error) {
    inks[0] = null;
    inks[1] = null;
  }
};
photo.src = '/assets/abstract-07.jpg';

const bed = document.createElement('canvas');
const bctx = bed.getContext('2d');

let width = 1;
let height = 1;
function layout() {
  width = Math.max(1, press.clientWidth);
  height = Math.max(1, press.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  const bw = Math.max(2, Math.round(width * BED_SCALE));
  const bh = Math.max(2, Math.round(height * BED_SCALE));
  if (bed.width !== bw || bed.height !== bh) {
    bed.width = bw;
    bed.height = bh;
  }
}
layout();

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const envelope = (p) => {
  const rise = Math.min(1, p / (RISE / PASS));
  const fall = 1 - Math.max(0, (p - (RISE + HOLD) / PASS) / (FADE / PASS));
  return Math.min(rise, Math.max(0, fall));
};

function stamp(time, dt) {
  const w = bed.width;
  const h = bed.height;
  // ghosts of the run: the whole bed fades slowly toward the paper
  bctx.globalCompositeOperation = 'destination-out';
  bctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-dt * BED_RATE)})`;
  bctx.fillRect(0, 0, w, h);
  bctx.globalCompositeOperation = 'source-over';

  const pass = Math.floor(time / PASS);
  const alpha = envelope(time % PASS);
  if (alpha <= 0 || !inks[0] || !inks[1]) return null;
  const jumpAngle = hash(pass) * Math.PI * 2;
  const jumpR = JUMP * (0.35 + 0.65 * hash(pass + 7)) * 0.5;
  const wx = Math.cos(time * 0.9) * WANDER * 0.5;
  const wy = Math.sin(time * 0.7) * WANDER * 0.5;
  const ax = w / 2 + Math.cos(jumpAngle) * jumpR + wx;
  const ay = h / 2 + Math.sin(jumpAngle) * jumpR + wy;
  const bx = w / 2 - Math.cos(jumpAngle) * jumpR - wx;
  const by = h / 2 - Math.sin(jumpAngle) * jumpR - wy;
  const iw = Math.min(w, h * (MASK_W / MASK_H));
  const ih = (iw * MASK_H) / MASK_W;

  bctx.globalCompositeOperation = 'multiply';
  bctx.globalAlpha = alpha;
  bctx.drawImage(inks[0], ax - iw / 2, ay - ih / 2, iw, ih);
  bctx.drawImage(inks[1], bx - iw / 2, by - ih / 2, iw, ih);
  bctx.globalAlpha = 1;
  bctx.globalCompositeOperation = 'source-over';
  // drift between the two drums, in sheet CSS pixels
  return { dx: (bx - ax) / BED_SCALE };
}

function render(time, dt) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#f7f2e6';
  ctx.fillRect(0, 0, w, h);

  const drift = stamp(time, dt);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bed, 0, 0, w, h);

  // crop marks, fixed
  const m = Math.round(18 * DPR);
  const arm = Math.round(12 * DPR);
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.6)';
  ctx.lineWidth = Math.max(1, DPR);
  ctx.beginPath();
  ctx.moveTo(m - arm, m);
  ctx.lineTo(m + arm, m);
  ctx.moveTo(m, m - arm);
  ctx.lineTo(m, m + arm);
  const x2 = w - m;
  ctx.moveTo(x2 - arm, m);
  ctx.lineTo(x2 + arm, m);
  ctx.moveTo(x2, m - arm);
  ctx.lineTo(x2, m + arm);
  const y2 = h - m;
  ctx.moveTo(m - arm, y2);
  ctx.lineTo(m + arm, y2);
  ctx.moveTo(m, y2 - arm);
  ctx.lineTo(m, y2 + arm);
  ctx.moveTo(x2 - arm, y2);
  ctx.lineTo(x2 + arm, y2);
  ctx.moveTo(x2, y2 - arm);
  ctx.lineTo(x2, y2 + arm);
  ctx.stroke();

  // live registration cross, wandering with the drift
  if (drift) {
    const cx = w / 2 + drift.dx * DPR;
    const cy = h / 2;
    const r = Math.round(9 * DPR);
    ctx.strokeStyle = 'rgba(38, 34, 26, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.moveTo(cx - r * 1.5, cy);
    ctx.lineTo(cx + r * 1.5, cy);
    ctx.moveTo(cx, cy - r * 1.5);
    ctx.lineTo(cx, cy + r * 1.5);
    ctx.stroke();
  }

  if (regLabel) {
    const dx = drift ? drift.dx : 0;
    regLabel.textContent = `registration Δ ${dx >= 0 ? '+' : ''}${dx.toFixed(1)} px`;
  }
}

let last = performance.now();
function frameLoop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  render(now / 1000, dt);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

new ResizeObserver(layout).observe(press);
