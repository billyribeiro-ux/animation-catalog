/**
 * Morphing Julia set rendered directly into a compact 2D ImageData buffer scaled up by CSS.
 *
 * The complex constant c orbits a circle of radius ORBIT_RADIUS around the origin so the fractal
 * sweeps smoothly through spirals, dendrites and basilica symmetries. A precomputed cosine RGB
 * lookup table turns smooth escape-time values into luminous jewel bands with zero allocations
 * inside the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUF_W = 420; // internal pixel buffer width (<= 480 for software rendering budget)
const BUF_H = 236; // internal pixel buffer height (16:9)
const MAX_ITER = 52; // escape-time iteration ceiling
const ORBIT_RADIUS = 0.7885; // magnitude |c| along the classic Julia orbit
const ORBIT_SPEED = 0.52; // radians per second along the complex orbit
const START_ANGLE = 2.08; // initial angle in radians (spiraling tendrils)
const VIEW_SCALE = 1.48; // half-height of the visible complex plane
const OFFSET_X = -0.52; // horizontal shift in complex units to frame the fractal right of copy
const LUT_SIZE = 1024; // entries in the precomputed palette table
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const paramEl = document.querySelector('[data-param]');
const ctx = canvas.getContext('2d');

canvas.width = BUF_W;
canvas.height = BUF_H;

const imageData = ctx.createImageData(BUF_W, BUF_H);
const pixels = imageData.data;

// Precompute an obsidian-indigo-magenta-gold cosine palette lookup table.
const lut = new Uint8Array(LUT_SIZE * 3);
for (let i = 0; i < LUT_SIZE; i++) {
  const u = i / LUT_SIZE;
  const r = Math.max(0, Math.min(255, Math.round((0.52 + 0.48 * Math.cos(6.28318 * (u * 1.15 + 0.02))) * 255)));
  const g = Math.max(0, Math.min(255, Math.round((0.36 + 0.42 * Math.cos(6.28318 * (u * 1.15 + 0.24))) * 255)));
  const b = Math.max(0, Math.min(255, Math.round((0.54 + 0.44 * Math.cos(6.28318 * (u * 1.15 + 0.56))) * 255)));
  const env = Math.pow(Math.min(1, u * 3.2), 0.72);
  lut[i * 3] = Math.round(7 + r * env);
  lut[i * 3 + 1] = Math.round(6 + g * env);
  lut[i * 3 + 2] = Math.round(14 + b * env);
}

const INV_LOG2 = 1 / Math.LN2;
const ASPECT = BUF_W / BUF_H;

function render(now) {
  const angle = START_ANGLE + now * ORBIT_SPEED;
  const cRe = ORBIT_RADIUS * Math.cos(angle);
  const cIm = ORBIT_RADIUS * Math.sin(angle);
  const sign = cIm >= 0 ? '+' : '-';
  paramEl.innerHTML = `c = <span>${cRe.toFixed(3)} ${sign} ${Math.abs(cIm).toFixed(3)}i</span>`;

  const halfH = VIEW_SCALE;
  const halfW = halfH * ASPECT;
  const minRe = OFFSET_X - halfW;
  const minIm = -halfH;
  const stepRe = (halfW * 2) / BUF_W;
  const stepIm = (halfH * 2) / BUF_H;
  const colorShift = now * 0.08;

  let offset = 0;
  for (let py = 0; py < BUF_H; py++) {
    const z0Im = minIm + py * stepIm;
    for (let px = 0; px < BUF_W; px++) {
      let zr = minRe + px * stepRe;
      let zi = z0Im;
      let zr2 = zr * zr;
      let zi2 = zi * zi;
      let iter = 0;

      while (zr2 + zi2 <= 16 && iter < MAX_ITER) {
        zi = 2 * zr * zi + cIm;
        zr = zr2 - zi2 + cRe;
        zr2 = zr * zr;
        zi2 = zi * zi;
        iter++;
      }

      if (iter === MAX_ITER) {
        // Interior: deep velvety obsidian with subtle trap shading.
        const trap = Math.min(1, Math.sqrt(zr2 + zi2) * 0.45);
        pixels[offset] = Math.round(10 + trap * 18);
        pixels[offset + 1] = Math.round(8 + trap * 12);
        pixels[offset + 2] = Math.round(20 + trap * 30);
        pixels[offset + 3] = 255;
      } else {
        const mag = zr2 + zi2;
        const smooth = iter + 1 - Math.log(Math.log(mag) * 0.5) * INV_LOG2;
        const norm = (smooth / MAX_ITER + colorShift) % 1;
        const idx = (((norm < 0 ? norm + 1 : norm) * (LUT_SIZE - 1)) | 0) * 3;
        pixels[offset] = lut[idx];
        pixels[offset + 1] = lut[idx + 1];
        pixels[offset + 2] = lut[idx + 2];
        pixels[offset + 3] = 255;
      }
      offset += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
