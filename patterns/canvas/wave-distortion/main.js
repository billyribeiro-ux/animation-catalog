/**
 * Full-canvas traveling wave distortion with fold shading.
 *
 * Two diagonal traveling sine waves and their cosine slopes are precomputed into 1D lookup
 * tables once per frame (zero trig calls inside the pixel loop). Each pixel samples displaced
 * coordinates with subtle RGB dispersion and directional fold lighting so the artwork ripples
 * like heavy silk across the entire viewport.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-04.jpg'; // geometric dot grid that highlights wave curvature
const BUF_W = 420; // pixel-processing buffer width (scaled up by CSS)
const BUF_H = 236; // pixel-processing buffer height
const WAVE_SPEED = 3.1; // traveling phase speed in radians per second
const PRIMARY_FREQ = 0.048; // spatial frequency of the main diagonal swell
const CROSS_FREQ = 0.032; // spatial frequency of the counter-diagonal harmonic
const AMP_X = 13.5; // horizontal pixel displacement amplitude
const AMP_Y = 10.5; // vertical pixel displacement amplitude
const SHEEN = 0.28; // directional lighting contrast along wave slopes
const CHROMA_PX = 2; // horizontal chromatic dispersion in buffer pixels at wave crests
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const phaseEl = document.querySelector('[data-phase]');
const ampEl = document.querySelector('[data-amp]');

canvas.width = BUF_W;
canvas.height = BUF_H;

const offCanvas = document.createElement('canvas');
offCanvas.width = BUF_W;
offCanvas.height = BUF_H;
const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

const dstData = ctx.createImageData(BUF_W, BUF_H);
const dstBytes = dstData.data;

let srcBytes = new Uint8ClampedArray(BUF_W * BUF_H * 4);

const diagLen = BUF_W + BUF_H;
const diagWave = new Float32Array(diagLen);
const diagSlope = new Float32Array(diagLen);
const antiWave = new Float32Array(diagLen);
const antiSlope = new Float32Array(diagLen);

function seedFallbackGrid() {
  offCtx.fillStyle = '#1b1412';
  offCtx.fillRect(0, 0, BUF_W, BUF_H);
  offCtx.fillStyle = '#f2a65a';
  for (let y = 10; y < BUF_H; y += 16) {
    for (let x = 10; x < BUF_W; x += 16) {
      offCtx.beginPath();
      offCtx.arc(x, y, 4.2, 0, Math.PI * 2);
      offCtx.fill();
    }
  }
  srcBytes = offCtx.getImageData(0, 0, BUF_W, BUF_H).data;
}

function loadArtwork(img) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = sh * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = sw / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  // Crisp structural hairline lattice makes the traveling cloth folds unmistakably legible.
  offCtx.strokeStyle = 'rgba(247, 242, 234, 0.16)';
  offCtx.lineWidth = 1;
  offCtx.beginPath();
  for (let gx = 20; gx < BUF_W; gx += 26) {
    offCtx.moveTo(gx + 0.5, 0);
    offCtx.lineTo(gx + 0.5, BUF_H);
  }
  for (let gy = 18; gy < BUF_H; gy += 26) {
    offCtx.moveTo(0, gy + 0.5);
    offCtx.lineTo(BUF_W, gy + 0.5);
  }
  offCtx.stroke();
  srcBytes = offCtx.getImageData(0, 0, BUF_W, BUF_H).data;
}

seedFallbackGrid();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => loadArtwork(img);

let pointerBoost = 1;
let targetBoost = 1;
let lastTime = 0;

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  const ny = (e.clientY - rect.top) / rect.height;
  targetBoost = 0.85 + ny * 0.65;
});
hero.addEventListener('pointerleave', () => {
  targetBoost = 1;
});

function render(now) {
  const dt = lastTime ? Math.min(0.35, Math.max(0.001, now - lastTime)) : 0.016;
  lastTime = now;
  pointerBoost += (targetBoost - pointerBoost) * (1 - Math.exp(-4.5 * dt));

  const phase1 = now * WAVE_SPEED;
  const phase2 = now * WAVE_SPEED * 0.72 + 1.1;
  const ampScale = pointerBoost * (1 + 0.12 * Math.sin(now * 1.4));
  const ax = AMP_X * ampScale;
  const ay = AMP_Y * ampScale;

  // Precompute diagonal and counter-diagonal waves once per frame.
  for (let i = 0; i < diagLen; i++) {
    const a1 = i * PRIMARY_FREQ - phase1;
    diagWave[i] = Math.sin(a1);
    diagSlope[i] = Math.cos(a1);

    const a2 = i * CROSS_FREQ - phase2;
    antiWave[i] = Math.sin(a2);
    antiSlope[i] = Math.cos(a2);
  }

  const maxX = BUF_W - 1;
  const maxY = BUF_H - 1;

  for (let y = 0; y < BUF_H; y++) {
    const rowOff = y * BUF_W;
    const invY = maxY - y;
    for (let x = 0; x < BUF_W; x++) {
      const dIdx = x + y;
      const aIdx = x + invY;
      const w1 = diagWave[dIdx];
      const w2 = antiWave[aIdx];
      const slope = diagSlope[dIdx] * 0.68 + antiSlope[aIdx] * 0.32;

      const gx = x + w1 * ax + w2 * ax * 0.44;
      const gy = y + w1 * ay - w2 * ay * 0.48;

      const sxG = gx < 0 ? 0 : gx > maxX ? maxX : gx | 0;
      const sy = gy < 0 ? 0 : gy > maxY ? maxY : gy | 0;
      const chroma = (slope * CHROMA_PX) | 0;
      const sxR = sxG + chroma < 0 ? 0 : sxG + chroma > maxX ? maxX : sxG + chroma;
      const sxB = sxG - chroma < 0 ? 0 : sxG - chroma > maxX ? maxX : sxG - chroma;

      const light = 1 + slope * SHEEN;
      const syRow = sy * BUF_W;
      const o = (rowOff + x) * 4;

      const r = srcBytes[(syRow + sxR) * 4] * light;
      const g = srcBytes[(syRow + sxG) * 4 + 1] * light;
      const b = srcBytes[(syRow + sxB) * 4 + 2] * light;

      dstBytes[o] = r > 255 ? 255 : r < 0 ? 0 : r;
      dstBytes[o + 1] = g > 255 ? 255 : g < 0 ? 0 : g;
      dstBytes[o + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
      dstBytes[o + 3] = 255;
    }
  }

  ctx.putImageData(dstData, 0, 0);
  phaseEl.textContent = `${(phase1 % (Math.PI * 2)).toFixed(2)} RAD`;
  ampEl.textContent = `${ax.toFixed(1)} PX`;
}

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
