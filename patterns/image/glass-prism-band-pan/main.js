/**
 * Glass prism band pan: three vertical refractive glass bars glide smoothly across a
 * canvas-rendered studio plate, bending, shifting and magnifying stripes inside each bar
 * with crisp optical bevel highlights along both glass edges.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUF_W = 480; // processing buffer width, upscaled cleanly by CSS
const BUF_H = 270; // processing buffer height
const BAR_COUNT = 3; // vertical glass bars gliding across the plate
const BAR_WIDTH = 66; // width of each vertical glass bar in buffer pixels
const GLIDE = 0.12; // bar-train travel in buffer widths per second
const MAGNIFY = 1.26; // optical magnification inside each bar
const SHIFT = 15; // horizontal refractive shift at bar center in buffer pixels
const EDGE_SOFT = 4; // softness of the optical bevel boundary in buffer pixels
const WARMUP = 1.4; // seconds elapsed on the first frame so all 3 bars sit on the plate
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const posEl = document.querySelector('[data-pos]');
const magEl = document.querySelector('[data-mag]');
const ctx = canvas.getContext('2d');

canvas.width = BUF_W;
canvas.height = BUF_H;

const colShiftX = new Float32Array(BUF_W);
const colScaleY = new Float32Array(BUF_W);
const colTint = new Float32Array(BUF_W);
const colSpec = new Float32Array(BUF_W);
const hasBar = new Uint8Array(BUF_W);

let srcBytes = null;
const out = ctx.createImageData(BUF_W, BUF_H);
const outBytes = out.data;
const invMag = 1 / MAGNIFY;
const span = BUF_W + BAR_WIDTH * 1.6;
const halfH = BUF_H * 0.5;

function refractionTable(time) {
  const centers = [];
  const spacing = span / BAR_COUNT;
  for (let k = 0; k < BAR_COUNT; k++) {
    const c = ((time * GLIDE * BUF_W + k * spacing) % span) - BAR_WIDTH * 0.8;
    centers.push(c);
  }
  const halfBar = BAR_WIDTH * 0.5;

  for (let x = 0; x < BUF_W; x++) {
    let best = -1;
    let bestEnv = 0;
    for (let k = 0; k < BAR_COUNT; k++) {
      const d = Math.abs(x - centers[k]);
      const env = Math.max(0, Math.min(1, (halfBar + EDGE_SOFT - d) / (EDGE_SOFT * 2)));
      const soft = env * env * (3 - 2 * env);
      if (soft > bestEnv) {
        bestEnv = soft;
        best = k;
      }
    }
    if (best >= 0 && bestEnv > 0.01) {
      const rel = (x - centers[best]) / halfBar; // -1..+1 across bar
      hasBar[x] = 1;
      // Cylindrical lens refraction: lateral shift plus subtle magnification across the bar.
      colShiftX[x] = ((x - centers[best]) * (invMag - 1) + SHIFT * Math.cos(rel * 1.15)) * bestEnv;
      colScaleY[x] = 1 + (invMag - 1) * 0.65 * bestEnv;
      colTint[x] = bestEnv * 0.14;
      const leftRim = Math.exp(-(((rel + 0.86) / 0.12) ** 2));
      const rightRim = Math.exp(-(((rel - 0.88) / 0.1) ** 2)) * 0.55;
      const bodyGlint = Math.exp(-(((rel + 0.25) / 0.45) ** 2)) * 0.22;
      colSpec[x] = (leftRim + rightRim + bodyGlint) * bestEnv;
    } else {
      hasBar[x] = 0;
      colShiftX[x] = 0;
      colScaleY[x] = 1;
      colTint[x] = 0;
      colSpec[x] = 0;
    }
  }

  const lead = ((centers[0] + BAR_WIDTH * 0.8) % span + span) % span;
  posEl.textContent = `${String(Math.round((lead / span) * 100)).padStart(3, '0')}%`;
  magEl.textContent = `${MAGNIFY.toFixed(2)}×`;
}

function render() {
  if (!srcBytes) return;
  const src = srcBytes;
  const dst = outBytes;
  const wMax = BUF_W - 1;
  const hMax = BUF_H - 1;

  for (let y = 0; y < BUF_H; y++) {
    const row = y * BUF_W;
    const dy = y - halfH;
    for (let x = 0; x < BUF_W; x++) {
      const di = (row + x) << 2;
      if (!hasBar[x]) {
        dst[di] = src[di];
        dst[di + 1] = src[di + 1];
        dst[di + 2] = src[di + 2];
        dst[di + 3] = 255;
        continue;
      }
      let sx = (x + colShiftX[x]) | 0;
      let sy = (halfH + dy * colScaleY[x]) | 0;
      if (sx < 0) sx = 0;
      else if (sx > wMax) sx = wMax;
      if (sy < 0) sy = 0;
      else if (sy > hMax) sy = hMax;

      // Subtle chromatic dispersion across R and B channels inside the glass prism.
      const sxR = sx + 2 <= wMax ? sx + 2 : wMax;
      const sxB = sx - 2 >= 0 ? sx - 2 : 0;
      const baseRow = sy * BUF_W;
      const siR = (baseRow + sxR) << 2;
      const siG = (baseRow + sx) << 2;
      const siB = (baseRow + sxB) << 2;

      const tint = colTint[x];
      const spec = colSpec[x] * 145;
      const r = src[siR] * (1 - tint) + 216 * tint + spec;
      const g = src[siG + 1] * (1 - tint) + 214 * tint + spec;
      const b = src[siB + 2] * (1 - tint) + 238 * tint + spec * 0.92;
      dst[di] = r > 255 ? 255 : r;
      dst[di + 1] = g > 255 ? 255 : g;
      dst[di + 2] = b > 255 ? 255 : b;
      dst[di + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
}

const source = new Image();
source.src = '/assets/abstract-03.jpg';
source.onload = () => {
  const off = document.createElement('canvas');
  off.width = BUF_W;
  off.height = BUF_H;
  const octx = off.getContext('2d');
  const ir = source.naturalWidth / source.naturalHeight;
  const cr = BUF_W / BUF_H;
  let dw = BUF_W;
  let dh = BUF_H;
  let dx = 0;
  let dy = 0;
  if (ir > cr) {
    dw = BUF_H * ir;
    dx = (BUF_W - dw) * 0.5;
  } else {
    dh = BUF_W / ir;
    dy = (BUF_H - dh) * 0.5;
  }
  octx.drawImage(source, dx, dy, dw, dh);
  srcBytes = octx.getImageData(0, 0, BUF_W, BUF_H).data;
  refractionTable(WARMUP);
  render();
};

const start = performance.now();
function frame(now) {
  const t = (now - start) / 1000 + WARMUP;
  refractionTable(t);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
