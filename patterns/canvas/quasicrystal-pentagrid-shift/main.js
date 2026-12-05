/**
 * Pentagrid quasicrystal.
 *
 * Five families of plane waves whose directions sit 72 degrees apart are summed per pixel and
 * posterized into brightness bands, which reads as shimmering rhombus quasicrystal tiles. The
 * whole vector set revolves very slowly, so the tiles continuously cut and realign; the faint
 * pentagrid ruling and the small vector compass share the same rotating frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROTATE = 0.16;   // rad/s — how fast the five generating vectors revolve
const LAMBDA = 30;     // field px — wavelength of one wave family before upscaling
const LEVELS = 9;      // posterized brightness bands = rhombus tones
const SHIMMER = 0.1;   // amplitude of the slow luminance ripple across the tiles
const FIELD_W = 440;   // offscreen field width in px (height follows the window aspect)
const DRIFT = 1.1;     // rad/s of the phase drift that makes tiles shimmer
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Dark ink-blue to warm rose ramp; posterization picks one stop per band.
const RAMP = ['#191b3a', '#252a5e', '#333a86', '#4852ae', '#6a6cd0', '#9280dd', '#b78ed3', '#da9db9', '#f2b39c'];
const LUT = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const band = Math.min(RAMP.length - 1, Math.floor((i * RAMP.length) / 256));
  const hex = RAMP[band];
  LUT[i * 3] = parseInt(hex.slice(1, 3), 16);
  LUT[i * 3 + 1] = parseInt(hex.slice(3, 5), 16);
  LUT[i * 3 + 2] = parseInt(hex.slice(5, 7), 16);
}

// Offscreen field and its pixel buffer.
const field = document.createElement('canvas');
const fctx = field.getContext('2d');
let img = null;

const kx = new Float64Array(5);
const ky = new Float64Array(5);
const ph = new Float64Array(5);
const angles = new Float64Array(5);

let W = 1;
let H = 1;
let fw = FIELD_W;
let fh = 180;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fh = Math.max(120, Math.min(300, Math.round((FIELD_W * H) / W)));
  field.width = fw;
  field.height = fh;
  img = fctx.createImageData(fw, fh);
}

function render(t) {
  for (let i = 0; i < 5; i++) {
    const a = ROTATE * t + (i * TAU) / 5;
    angles[i] = a;
    kx[i] = Math.cos(a);
    ky[i] = Math.sin(a);
    ph[i] = DRIFT * Math.sin(t * 0.31 + i * 1.7) + i * 2.1;
  }

  const data = img.data;
  const inv = 1 / LAMBDA;
  let o = 0;
  for (let y = 0; y < fh; y++) {
    const py = y - fh * 0.5;
    for (let x = 0; x < fw; x++, o += 4) {
      const qx = x - fw * 0.5;
      const s =
        Math.cos((qx * kx[0] + py * ky[0]) * inv + ph[0]) +
        Math.cos((qx * kx[1] + py * ky[1]) * inv + ph[1]) +
        Math.cos((qx * kx[2] + py * ky[2]) * inv + ph[2]) +
        Math.cos((qx * kx[3] + py * ky[3]) * inv + ph[3]) +
        Math.cos((qx * kx[4] + py * ky[4]) * inv + ph[4]);
      let q = s * 0.2 + SHIMMER * Math.sin(qx * 0.052 + py * 0.036 + t * 1.9);
      if (q < -1) q = -1;
      else if (q > 1) q = 1;
      const li = (((q * 0.5 + 0.5) * 255) | 0) * 3;
      data[o] = LUT[li];
      data[o + 1] = LUT[li + 1];
      data[o + 2] = LUT[li + 2];
      data[o + 3] = 255;
    }
  }
  fctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(field, 0, 0, W, H);

  // Pentagrid ruling: one family of parallel lines per wave vector, same rotating frame.
  const cx = W * 0.5;
  const cy = H * 0.5;
  const half = Math.hypot(W, H) * 0.5;
  const step = (TAU * LAMBDA * (W / fw)) * 0.5;
  const reach = Math.ceil(half / step) + 1;
  ctx.strokeStyle = 'rgba(235, 240, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const nx = kx[i];
    const ny = ky[i];
    const dx = -ky[i];
    const dy = kx[i];
    for (let m = -reach; m <= reach; m++) {
      const off = m * step;
      ctx.moveTo(cx + nx * off - dx * half, cy + ny * off - dy * half);
      ctx.lineTo(cx + nx * off + dx * half, cy + ny * off + dy * half);
    }
  }
  ctx.stroke();

  // Vector compass: the five generating vectors, live.
  const ccx = W - 86;
  const ccy = H - 96;
  ctx.strokeStyle = 'rgba(240, 242, 255, 0.3)';
  ctx.beginPath();
  ctx.arc(ccx, ccy, 34, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(ccx, ccy);
    ctx.lineTo(ccx + Math.cos(angles[i]) * 29, ccy + Math.sin(angles[i]) * 29);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(242, 179, 156, 0.9)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(ccx + Math.cos(angles[i]) * 29, ccy + Math.sin(angles[i]) * 29, 2, 0, TAU);
    ctx.fill();
  }

  // Ticking readout.
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(201, 205, 239, 0.7)';
  const sweep = ((ROTATE * t) % TAU).toFixed(2);
  ctx.fillText('pentagrid  \u0394\u03B8 ' + sweep + ' rad', W - 44, H - 40);
  ctx.textAlign = 'left';
}

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
