/**
 * Vertical pixel columns shimmering with layered emerald-green and violet northern-lights
 * curtain waves above an Arctic mountain horizon. Three drifting harmonic ribbon layers
 * accumulate luminance into a quantized vertical pixel grid for a crisp luminous pixel-art curtain.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_W = 10; // px horizontal width of each vertical pixel column
const CELL_H = 10; // px vertical pixel cell height
const CELL_GAP = 2; // px dark gap between discrete pixel tiles
const DRIFT_SPEED = 0.85; // curtain horizontal phase speed
const SHIMMER_SPEED = 3.2; // vertical plasma flicker speed
const CURTAIN_LAYERS = [
  { baseFrac: 0.62, ampFrac: 0.08, heightFrac: 0.44, freq: 2.3, speed: 1.0, phase: 0.3, gain: 1.05 },
  { baseFrac: 0.50, ampFrac: 0.09, heightFrac: 0.38, freq: 3.1, speed: -0.78, phase: 2.1, gain: 0.82 },
  { baseFrac: 0.40, ampFrac: 0.07, heightFrac: 0.32, freq: 4.2, speed: 1.25, phase: 4.4, gain: 0.65 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const kpEl = document.querySelector('[data-kp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let skyGrad = null;

// Deterministic starfield & horizon ridge silhouette
let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const stars = Array.from({ length: 110 }, () => ({
  x: rand(),
  y: rand() * 0.72,
  size: rand() > 0.78 ? 2 : 1.2,
  phase: rand() * Math.PI * 2,
}));

const RIDGE_PTS = 36;
const ridgeNorm = new Float32Array(RIDGE_PTS + 1);
for (let i = 0; i <= RIDGE_PTS; i++) {
  const u = i / RIDGE_PTS;
  const peak1 = 0.14 * Math.exp(-(((u - 0.18) / 0.16) ** 2));
  const peak2 = 0.11 * Math.exp(-(((u - 0.64) / 0.14) ** 2));
  const peak3 = 0.16 * Math.exp(-(((u - 0.88) / 0.15) ** 2));
  const jagged = (rand() - 0.5) * 0.028;
  ridgeNorm[i] = 0.86 - peak1 - peak2 - peak3 + jagged;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#040610');
  skyGrad.addColorStop(0.55, '#071022');
  skyGrad.addColorStop(1, '#091826');
}

function render(t) {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle twinkling Arctic starfield
  for (const st of stars) {
    const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.8 + st.phase));
    ctx.fillStyle = `rgba(218, 236, 255, ${a.toFixed(2)})`;
    ctx.fillRect(st.x * width, st.y * height, st.size, st.size);
  }

  const cols = Math.ceil(width / CELL_W);
  const rows = Math.ceil((height * 0.84) / CELL_H);
  const tileW = CELL_W - CELL_GAP;
  const tileH = CELL_H - CELL_GAP;

  // Render layered pixel-quantized vertical aurora curtains with additive blending
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let l = 0; l < CURTAIN_LAYERS.length; l++) {
    const layer = CURTAIN_LAYERS[l];
    const phaseT = t * DRIFT_SPEED * layer.speed + layer.phase;

    for (let c = 0; c < cols; c++) {
      const u = c / cols;
      // Undulating curtain fold ribbon + derivative for edge-on fold brightening
      const w1 = Math.sin(u * Math.PI * layer.freq + phaseT);
      const w2 = Math.sin(u * Math.PI * (layer.freq * 1.9) - phaseT * 1.35 + l * 1.7);
      const w3 = Math.cos(u * Math.PI * 5.6 + phaseT * 0.7);
      const ribbonY = (layer.baseFrac + (w1 * 0.55 + w2 * 0.3 + w3 * 0.15) * layer.ampFrac) * height;

      // Vertical ray density pulses along the horizontal curtain
      const rayPulse =
        0.5 +
        0.5 * Math.sin(u * 26 + phaseT * 2.1 + w2 * 2.4) * Math.cos(u * 11 - phaseT * 1.4);
      const foldBoost = 0.55 + 0.75 * Math.pow(Math.max(0, 0.5 + 0.5 * Math.cos(u * Math.PI * layer.freq + phaseT)), 1.6);
      const colStrength = layer.gain * (0.28 + 0.72 * rayPulse) * foldBoost;
      if (colStrength < 0.14) continue;

      const curtainH = layer.heightFrac * height * (0.62 + 0.48 * rayPulse);
      const bottomRow = Math.min(rows - 1, Math.floor(ribbonY / CELL_H));
      const topRow = Math.max(0, Math.floor((ribbonY - curtainH) / CELL_H));
      const x = c * CELL_W + 1;

      for (let r = topRow; r <= bottomRow; r++) {
        const alt = (bottomRow - r) / Math.max(1, bottomRow - topRow); // 0 at bright base, 1 at high violet tip
        const verticalProfile = Math.sin(Math.pow(alt, 0.62) * Math.PI);
        const shimmer = 0.78 + 0.22 * Math.sin(r * 0.55 - t * SHIMMER_SPEED + c * 0.37 + l);
        const alpha = Math.min(0.92, colStrength * verticalProfile * shimmer * 0.55);
        if (alpha < 0.035) continue;

        // Altitude spectral transition: bright oxygen-green base -> cyan-teal mid -> nitrogen violet-magenta top
        let R, G, B;
        if (alt < 0.45) {
          const f = alt / 0.45;
          R = Math.round(32 + f * 12);
          G = Math.round(248 - f * 26);
          B = Math.round(142 + f * 96);
        } else {
          const f = (alt - 0.45) / 0.55;
          R = Math.round(44 + f * 158);
          G = Math.round(222 - f * 158);
          B = Math.round(238 + f * 17);
        }

        ctx.fillStyle = `rgba(${R},${G},${B},${alpha.toFixed(3)})`;
        ctx.fillRect(x, r * CELL_H + 1, tileW, tileH);
      }
    }
  }
  ctx.restore();

  // Crisp dark fjord mountain silhouette anchoring the foreground
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i <= RIDGE_PTS; i++) {
    ctx.lineTo((i / RIDGE_PTS) * width, ridgeNorm[i] * height);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = '#050810';
  ctx.fill();

  // Faint emerald horizon rim bounce along the ridge crest
  ctx.beginPath();
  for (let i = 0; i <= RIDGE_PTS; i++) {
    const rx = (i / RIDGE_PTS) * width;
    const ry = ridgeNorm[i] * height;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.strokeStyle = 'rgba(72, 240, 164, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  kpEl.textContent = (5.8 + 0.9 * (0.5 + 0.5 * Math.sin(t * 0.9))).toFixed(1);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
