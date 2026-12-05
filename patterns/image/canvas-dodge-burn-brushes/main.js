/**
 * Dodge and burn brushes. The print starts flattened in contrast, then soft radial
 * darkroom brushes — warming dodges that lift the highlights, deep burns that sink the
 * shadows — sweep along slow looping paths over time, sculpting the photograph's light.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-01.jpg';
const CONTRAST = 'contrast(0.76) brightness(0.86) saturate(0.9)'; // the unworked print
const BRUSHES = [
  { kind: 'dodge', r: 0.34, ax: 0.36, ay: 0.2, sx: 0.09, sy: 0.16, phase: 0.0, peak: 0.42, period: 9.5, tint: [255, 238, 214] },
  { kind: 'dodge', r: 0.26, ax: 0.3, ay: 0.28, sx: 0.13, sy: 0.06, phase: 2.1, peak: 0.34, period: 12.5, tint: [255, 224, 200] },
  { kind: 'dodge', r: 0.2, ax: 0.42, ay: 0.34, sx: 0.05, sy: 0.12, phase: 4.4, peak: 0.3, period: 8.2, tint: [255, 245, 230] },
  { kind: 'burn', r: 0.38, ax: 0.3, ay: 0.24, sx: 0.07, sy: 0.1, phase: 1.2, peak: 0.5, period: 13.5, tint: [26, 10, 6] },
  { kind: 'burn', r: 0.3, ax: 0.38, ay: 0.3, sx: 0.11, sy: 0.05, phase: 3.6, peak: 0.44, period: 10.8, tint: [16, 8, 8] },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipDodge = document.querySelector('[data-chip-dodge]');
const chipBurn = document.querySelector('[data-chip-burn]');
const exposureEl = document.querySelector('[data-exposure]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let base = null;

function build() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const b = base.getContext('2d');
  b.filter = CONTRAST;
  const s = Math.max(base.width / imgEl.width, base.height / imgEl.height);
  b.drawImage(imgEl, (base.width - imgEl.width * s) / 2, (base.height - imgEl.height * s) / 2, imgEl.width * s, imgEl.height * s);
  b.filter = 'none';
}

function frame(now) {
  const t = now / 1000;
  if (base) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(base, 0, 0, W, H);
    let bestD = null;
    let bestB = null;
    for (const br of BRUSHES) {
      const env = Math.pow(Math.max(0, Math.sin((2 * Math.PI * t) / br.period + br.phase)), 1.4);
      if (env < 0.02) continue;
      const x = W * (0.5 + br.ax * Math.sin(2 * Math.PI * br.sx * t + br.phase * 1.7));
      const y = H * (0.5 + br.ay * Math.sin(2 * Math.PI * br.sy * t + br.phase));
      const R = br.r * Math.min(W, H);
      const a = br.peak * env;
      const cr = br.tint[0];
      const cg = br.tint[1];
      const cb = br.tint[2];
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${a.toFixed(3)})`);
      g.addColorStop(0.55, `rgba(${cr},${cg},${cb},${(a * 0.45).toFixed(3)})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.globalCompositeOperation = br.kind === 'dodge' ? 'screen' : 'multiply';
      ctx.fillStyle = g;
      ctx.fillRect(x - R, y - R, R * 2, R * 2);
      const slot = { env, br };
      if (br.kind === 'dodge') {
        if (!bestD || env > bestD.env) bestD = slot;
      } else if (!bestB || env > bestB.env) bestB = slot;
    }
    ctx.globalCompositeOperation = 'source-over';
    chipDodge.textContent = bestD ? `DODGE +${(bestD.env * bestD.br.peak * 6).toFixed(1)} s` : 'DODGE — lifted';
    chipBurn.textContent = bestB ? `BURN −${(bestB.env * bestB.br.peak * 6).toFixed(1)} s` : 'BURN — sunk';
    chipDodge.style.opacity = bestD ? (0.3 + bestD.env * 0.7).toFixed(2) : '0.3';
    chipBurn.style.opacity = bestB ? (0.3 + bestB.env * 0.7).toFixed(2) : '0.3';
    exposureEl.textContent = `${t.toFixed(1).padStart(5, '0')} s`;
  }
  requestAnimationFrame(frame);
}

const imgEl = new Image();
imgEl.onload = () => build();
imgEl.src = IMAGE_URL;
requestAnimationFrame(frame);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (imgEl.complete) build();
  }, 180);
});
