/**
 * Dodge and burn brushes, worked by hand. The print starts flattened — low contrast,
 * lifted blacks — on a landscape plate with real tonal structure. Warm dodges lift
 * the sky, the sun and the dark foothills as they pass; deep burns sink the bright
 * sky to dusk and deepen the ridges. A thin tool ring rides each dominant brush so
 * the darkroom gesture reads at a glance, and paper grain keeps the print honest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/depth-color.jpg'; // the print: sun, bright sky, layered hills
const CONTRAST = 'contrast(0.8) brightness(0.9) saturate(0.92)'; // the unworked print
const GRAIN_URL = '/assets/noise.png';
const GRAIN_ALPHA = 0.08; // paper grain strength
const RING_ALPHA = 0.4; // tool-ring strength on the dominant brushes
const BRUSHES = [
  // kind, r (fraction of min edge), home (cx, cy), loop size (ax, ay), loop speed (sx, sy),
  // phase, peak strength, cycle period (s) and tint
  { kind: 'dodge', r: 0.22, cx: 0.6, cy: 0.33, ax: 0.1, ay: 0.06, sx: 0.24, sy: 0.19, phase: 0.9, peak: 0.72, period: 5.2, tint: [255, 226, 176] },
  { kind: 'dodge', r: 0.3, cx: 0.5, cy: 0.8, ax: 0.3, ay: 0.05, sx: 0.12, sy: 0.23, phase: 2.6, peak: 0.62, period: 6.6, tint: [255, 196, 118] },
  { kind: 'burn', r: 0.3, cx: 0.3, cy: 0.34, ax: 0.16, ay: 0.08, sx: 0.16, sy: 0.13, phase: 1.4, peak: 0.65, period: 6.0, tint: [74, 28, 52] },
  { kind: 'burn', r: 0.24, cx: 0.66, cy: 0.55, ax: 0.16, ay: 0.07, sx: 0.24, sy: 0.19, phase: 4.1, peak: 0.62, period: 4.4, tint: [30, 12, 10] },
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
let grain = null;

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

function brushPos(br, t) {
  return {
    x: W * (br.cx + br.ax * Math.sin(2 * Math.PI * br.sx * t + br.phase * 1.7)),
    y: H * (br.cy + br.ay * Math.sin(2 * Math.PI * br.sy * t + br.phase)),
  };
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
      // Every tool keeps a working floor so a dodge and a burn always read in a still.
      const env = 0.42 + 0.58 * Math.pow(Math.max(0, Math.sin((2 * Math.PI * t) / br.period + br.phase)), 1.2);
      const { x, y } = brushPos(br, t);
      const R = br.r * Math.min(W, H);
      const a = br.peak * env;
      const [cr, cg, cb] = br.tint;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${a.toFixed(3)})`);
      g.addColorStop(0.5, `rgba(${cr},${cg},${cb},${(a * 0.55).toFixed(3)})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.globalCompositeOperation = br.kind === 'dodge' ? 'screen' : 'multiply';
      ctx.fillStyle = g;
      ctx.fillRect(x - R, y - R, R * 2, R * 2);
      const slot = { env, br, x, y, R };
      if (br.kind === 'dodge') {
        if (!bestD || env > bestD.env) bestD = slot;
      } else if (!bestB || env > bestB.env) bestB = slot;
    }
    // Tool rings: a thin circle marks where each dominant brush is working.
    ctx.globalCompositeOperation = 'source-over';
    for (const best of [bestD, bestB]) {
      if (!best) continue;
      const [cr, cg, cb] = best.br.tint;
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${(RING_ALPHA * (0.45 + 0.55 * best.env)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(best.x, best.y, best.R, 0, 2 * Math.PI);
      ctx.stroke();
    }
    // Paper grain.
    if (grain) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = GRAIN_ALPHA;
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    chipDodge.textContent = bestD ? `DODGE +${(bestD.env * bestD.br.peak * 8).toFixed(1)} s` : 'DODGE — lifted';
    chipBurn.textContent = bestB ? `BURN −${(bestB.env * bestB.br.peak * 8).toFixed(1)} s` : 'BURN — sunk';
    chipDodge.style.opacity = bestD ? (0.4 + bestD.env * 0.6).toFixed(2) : '0.4';
    chipBurn.style.opacity = bestB ? (0.4 + bestB.env * 0.6).toFixed(2) : '0.4';
    exposureEl.textContent = `${t.toFixed(1).padStart(5, '0')} s`;
  }
  requestAnimationFrame(frame);
}

const imgEl = new Image();
imgEl.onload = () => build();
imgEl.src = IMAGE_URL;

const grainEl = new Image();
grainEl.onload = () => {
  grain = ctx.createPattern(grainEl, 'repeat');
};
grainEl.src = GRAIN_URL;

requestAnimationFrame(frame);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (imgEl.complete) build();
  }, 180);
});
