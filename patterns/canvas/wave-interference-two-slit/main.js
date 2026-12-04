/**
 * Two-source circular wave interference, in the shape of Young's two-slit experiment. A
 * plane wave rolls in from the left, hits a barrier with two gaps, and the two gaps radiate
 * circular waves that sum per pixel: crests meeting crests flare into stationary bright
 * fringes while crests meeting troughs cancel to dark. The field is computed at a small
 * offscreen resolution with precomputed distances and a colour LUT, then scaled up.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 400; // offscreen field width in pixels
const LAMBDA = 34; // field pixels between crests
const PERIOD = 2.4; // seconds for a crest to advance one wavelength
const SLIT_X = 0.26; // barrier position, fraction of the field width
const SLIT_GAP = 0.17; // separation of the two slits, fraction of the field height
const WARMUP = 1.3; // seconds of age the scene starts with
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

// Signed palette for v in [-2, 2]: deep troughs, dark zero crossings, white-hot crests.
const LUT = new Uint8Array(512 * 3);
const STOPS = [
  [-2, 6, 20, 38],
  [-1, 10, 33, 64],
  [0, 15, 47, 76],
  [0.7, 28, 108, 122],
  [1.4, 150, 224, 216],
  [2, 242, 255, 255],
];
for (let i = 0; i < 512; i++) {
  const v = (i / 511) * 4 - 2;
  let k = 0;
  while (k < STOPS.length - 2 && v > STOPS[k + 1][0]) k += 1;
  const span = STOPS[k + 1][0] - STOPS[k][0];
  const f = Math.max(0, Math.min(1, (v - STOPS[k][0]) / span));
  LUT[i * 3] = Math.round(STOPS[k][1] + (STOPS[k + 1][1] - STOPS[k][1]) * f);
  LUT[i * 3 + 1] = Math.round(STOPS[k][2] + (STOPS[k + 1][2] - STOPS[k][2]) * f);
  LUT[i * 3 + 2] = Math.round(STOPS[k][3] + (STOPS[k + 1][3] - STOPS[k][3]) * f);
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const field = document.createElement('canvas');
const fieldCtx = field.getContext('2d');
let image = null;
let data = null;
let r1 = null;
let r2 = null;
let fall = null;
let fw = 1;
let fh = 1;
let slit1y = 0;
let slit2y = 0;

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Rebuild the precomputed distance fields for the current aspect.
  fw = FIELD_W;
  fh = Math.max(2, Math.round((FIELD_W * height) / width));
  field.width = fw;
  field.height = fh;
  image = fieldCtx.createImageData(fw, fh);
  data = image.data;
  const n = fw * fh;
  r1 = new Float32Array(n);
  r2 = new Float32Array(n);
  fall = new Float32Array(n);
  const bx = fw * SLIT_X;
  slit1y = fh * (0.5 - SLIT_GAP / 2);
  slit2y = fh * (0.5 + SLIT_GAP / 2);
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const i = y * fw + x;
      if (x < bx) {
        // Incident plane wave, rendered dim behind the barrier.
        r1[i] = x;
        r2[i] = x;
        fall[i] = 0.24;
      } else {
        const d1 = Math.sqrt((x - bx) * (x - bx) + (y - slit1y) * (y - slit1y));
        const d2 = Math.sqrt((x - bx) * (x - bx) + (y - slit2y) * (y - slit2y));
        r1[i] = d1;
        r2[i] = d2;
        fall[i] = Math.min(1, 300 / (160 + Math.min(d1, d2)));
      }
    }
  }
}

function render(time) {
  const k = (Math.PI * 2) / LAMBDA;
  const phase = ((Math.PI * 2) / PERIOD) * time;
  const n = fw * fh;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const v = (Math.sin(k * r1[i] - phase) + Math.sin(k * r2[i] - phase)) * fall[i];
    const c = (((v + 2) * 127.5) | 0) * 3;
    data[j] = LUT[c];
    data[j + 1] = LUT[c + 1];
    data[j + 2] = LUT[c + 2];
    data[j + 3] = 255;
  }
  fieldCtx.putImageData(image, 0, 0);

  ctx.fillStyle = '#070d18';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(field, 0, 0, width, height);

  // Barrier with two gaps, slit markers and labels, drawn over the field.
  const bx = width * SLIT_X;
  const y1 = (height * (0.5 - SLIT_GAP / 2));
  const y2 = (height * (0.5 + SLIT_GAP / 2));
  ctx.strokeStyle = 'rgba(214, 232, 240, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, 0);
  ctx.lineTo(bx, y1 - 7);
  ctx.moveTo(bx, y1 + 7);
  ctx.lineTo(bx, y2 - 7);
  ctx.moveTo(bx, y2 + 7);
  ctx.lineTo(bx, height);
  ctx.stroke();
  for (const sy of [y1, y2]) {
    ctx.beginPath();
    ctx.arc(bx, sy, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#d9f6f2';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 246, 242, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, sy, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(217, 246, 242, 0.7)';
  ctx.fillText('S₁', bx - 30, y1 + 4);
  ctx.fillText('S₂', bx - 30, y2 + 4);

  const phaseDeg = Math.round(((phase % (Math.PI * 2)) * 180) / Math.PI);
  readout.textContent = `λ ${LAMBDA} px · T ${PERIOD.toFixed(1)} s · PHASE ${String(phaseDeg).padStart(3, '0')}°`;
}

function frame(now) {
  render(now / 1000 + WARMUP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(WARMUP);
requestAnimationFrame(frame);
