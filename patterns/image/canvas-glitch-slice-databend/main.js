/**
 * Glitch: slice displacement + databend in bursts.
 *
 * The plate sits in a fixed internal buffer, drawn once per frame. A pulse train turns
 * burst periods on and off; inside a burst each horizontal slice takes a deterministic
 * (hashed) displacement, a stretched source window — the databend smear — an occasional
 * red/cyan channel tear, and repeated segments. Between bursts the image mostly
 * re-registers, keeping only a micro-jitter so the signal never fully rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IW = 480; // internal buffer width
const IH = 300; // internal buffer height
const SLICES = 26; // horizontal slices per burst
const PERIOD = 1.5; // seconds between burst starts
const WIDTH = 1.05; // seconds each burst stays active
const OFFSET = 0.1; // phase offset of the first burst
const MAX_DX = 64; // widest slice displacement at full burst, px
const MAX_SMEAR = 0.42; // largest share of the row width a databend stretch removes
const IDLE = 0.055; // displacement floor between bursts
const JITTER_ROWS = 5; // micro-jitter rows between bursts
const JITTER_PX = 3; // micro-jitter distance, px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const burstEl = document.querySelector('[data-burst]');
const gainEl = document.querySelector('[data-gain]');
const meterEl = document.querySelector('[data-meter]');

const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 127.1) * 43758.5453);

const src = document.createElement('canvas');
src.width = IW;
src.height = IH;
const sctx = src.getContext('2d');
const red = document.createElement('canvas');
red.width = IW;
red.height = IH;
const rctx = red.getContext('2d');
const cyan = document.createElement('canvas');
cyan.width = IW;
cyan.height = IH;
const cctx = cyan.getContext('2d');

// Scanline overlay, drawn once as a pattern.
const scan = document.createElement('canvas');
scan.width = 4;
scan.height = 4;
const scanCtx = scan.getContext('2d');
scanCtx.fillStyle = 'rgba(0, 0, 0, 0.3)';
scanCtx.fillRect(0, 0, 4, 2);
const scanPattern = ctx.createPattern(scan, 'repeat');

function tint(context, color) {
  context.drawImage(src, 0, 0);
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = color;
  context.fillRect(0, 0, IW, IH);
  context.globalCompositeOperation = 'source-over';
}

let t0 = 0;

function frame(now) {
  if (!t0) t0 = now;
  const t = (now - t0) / 1000;
  const phase = ((t + OFFSET) % PERIOD) / PERIOD;
  const bursting = phase < WIDTH / PERIOD;
  const env = bursting ? Math.sin(Math.PI * ((phase * PERIOD) / WIDTH)) ** 1.35 : 0;
  const e = Math.max(env, IDLE);
  const gen = Math.floor((t + OFFSET) / PERIOD);

  ctx.drawImage(src, 0, 0);

  const rh = IH / SLICES;
  for (let i = 0; i < SLICES; i++) {
    const y0 = Math.round(i * rh);
    const y1 = Math.min(IH, Math.round((i + 1) * rh));
    const hh = y1 - y0;
    const r1 = hash(i * 7.13 + gen * 3.71);
    const r2 = hash(i * 3.92 + gen * 9.24);
    const r3 = hash(i * 5.47 + gen * 1.33);
    const dx = (r1 - 0.5) * 2 * MAX_DX * e;
    const sw = IW * (1 - MAX_SMEAR * r3 * e);
    const sx = r3 * (IW - sw);
    ctx.drawImage(src, sx, y0, sw, hh, dx, y0, IW, hh);

    if (r2 < e * 0.85) {
      const off = 3 + 9 * e;
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.6;
      ctx.drawImage(red, sx, y0, sw, hh, dx - off, y0, IW, hh);
      ctx.drawImage(cyan, sx, y0, sw, hh, dx + off, y0, IW, hh);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    // Databend: repeat one segment of the slice side by side.
    if (r3 > 1 - 0.55 * e) {
      const cw = 26 + r1 * 54;
      const x0 = Math.max(0, Math.min(IW - cw * 3, Math.round(dx + r2 * (IW - cw))));
      for (let k = 1; k <= 2; k++) ctx.drawImage(canvas, x0, y0, cw, hh, x0 + k * cw, y0, cw, hh);
    }
  }

  // Micro-jitter between bursts keeps the carrier alive.
  const jgen = Math.floor(t * 9);
  for (let i = 0; i < JITTER_ROWS; i++) {
    const y = Math.floor(hash(i * 11.3 + jgen * 2.17) * (IH - 4));
    const dx = (hash(i + jgen * 5.1) - 0.5) * 2 * JITTER_PX;
    ctx.drawImage(src, 0, y, IW, 3, dx, y, IW, 3);
  }

  ctx.fillStyle = scanPattern;
  ctx.fillRect(0, 0, IW, IH);
  if (env > 0.55) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${((env - 0.55) * 0.5).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, IW - 1, IH - 1);
  }

  burstEl.textContent = String(gen + 1).padStart(3, '0');
  gainEl.textContent = (0.06 + e * 1.35).toFixed(2);
  meterEl.style.transform = `scaleX(${e.toFixed(3)})`;
  requestAnimationFrame(frame);
}

function drawCover(context, image, w, h) {
  const s = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const dw = image.naturalWidth * s;
  const dh = image.naturalHeight * s;
  context.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

const plate = new Image();
plate.src = '/assets/abstract-06.jpg';
plate.onload = () => {
  drawCover(sctx, plate, IW, IH);
  tint(rctx, '#ff2b1e');
  tint(cctx, '#00c8ff');
  requestAnimationFrame(frame);
};
