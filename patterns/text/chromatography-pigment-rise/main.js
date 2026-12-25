import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const WORD = 'CHROMA';
const SCRUB = 0.6;
const RF_OCHRE = 0.34;
const RF_MAGENTA = 0.62;
const RF_CYAN = 0.87;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const rfFrontEl = document.getElementById('rfFront');
const bandStateEl = document.getElementById('bandState');
const stageChipEl = document.getElementById('stageChip');

const proxy = { t: 0 };

let vw = 1280;
let vh = 720;
let dpr = 1;

// Offscreen caches
let paperTile = null;
let wordMask = null;
let strokeBins = null; // 1D column coverage profile of the printed word
const WORD_W = 900;
const WORD_H = 190;
const BIN_W = 3; // horizontal pixel slice width for vertical capillary wicking
const NUM_BINS = Math.floor(WORD_W / BIN_W);

// Offscreen band strip cache per pigment (white-masked vertical gradient tinting via multiply)
let bandCanvases = null;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);

// Deterministic smooth organic wave for wicking fronts
function capillaryWave(nx, seed) {
  return (
    Math.sin(nx * 19.3 + seed * 1.7) * 0.42 +
    Math.sin(nx * 41.7 + seed * 3.1) * 0.28 +
    Math.sin(nx * 83.2 + seed * 0.9) * 0.16 +
    Math.cos(nx * 9.4 + seed * 2.3) * 0.14
  );
}

function buildPaperTexture() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#f4eee1';
  g.fillRect(0, 0, 320, 320);

  // Subtle cellulose cotton fibers
  for (let i = 0; i < 650; i += 1) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const px = Math.abs(x) * 320;
    const py = Math.abs(y) * 320;
    const ang = (i * 2.13) % Math.PI;
    const len = 5 + (i % 9);
    g.strokeStyle =
      i % 2 === 0 ? 'rgba(182, 168, 144, 0.12)' : 'rgba(255, 252, 245, 0.24)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    g.stroke();
  }

  // Tiny warm pulp flecks
  for (let i = 0; i < 180; i += 1) {
    const px = Math.abs(Math.sin(i * 45.12) * 320);
    const py = Math.abs(Math.cos(i * 91.77) * 320);
    g.fillStyle = 'rgba(145, 130, 108, 0.11)';
    g.fillRect(px, py, 1.3, 1.3);
  }
  paperTile = c;
}

function buildWordMaskAndProfile() {
  const c = document.createElement('canvas');
  c.width = WORD_W;
  c.height = WORD_H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, WORD_W, WORD_H);
  g.fillStyle = '#000000';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = '900 162px "Mona Sans Var", "Inter Var", system-ui, sans-serif';

  const letters = WORD.split('');
  const advance = 142;
  const startX = WORD_W / 2 - ((letters.length - 1) * advance) / 2;
  letters.forEach((ch, idx) => {
    g.fillText(ch, startX + idx * advance, WORD_H - 18);
  });
  wordMask = c;

  // Sample per-column ink density & vertical bounds for authentic per-stroke capillary climb
  const img = g.getImageData(0, 0, WORD_W, WORD_H).data;
  strokeBins = new Float32Array(NUM_BINS);
  for (let b = 0; b < NUM_BINS; b += 1) {
    let sum = 0;
    const x0 = b * BIN_W;
    for (let dx = 0; dx < BIN_W; dx += 1) {
      for (let y = 0; y < WORD_H; y += 2) {
        const a = img[(y * WORD_W + x0 + dx) * 4 + 3] / 255;
        sum += a;
      }
    }
    const maxSample = BIN_W * (WORD_H / 2);
    // Boost partial curves slightly so every letter stroke reads distinctly
    strokeBins[b] = Math.min(1, Math.pow(sum / (maxSample * 0.48), 0.72));
  }

  // Pre-build 3 tinted vertical pigment band sprites (soft top & bottom feathery edges)
  const specs = [
    { key: 'ochre', cTop: 'rgba(218, 152, 22, 0.0)', cMid: 'rgba(216, 146, 18, 0.92)', cBot: 'rgba(186, 118, 12, 0.0)', cPeak: 'rgba(232, 168, 28, 0.96)' },
    { key: 'magenta', cTop: 'rgba(198, 32, 98, 0.0)', cMid: 'rgba(202, 30, 102, 0.90)', cBot: 'rgba(164, 20, 82, 0.0)', cPeak: 'rgba(222, 42, 118, 0.96)' },
    { key: 'cyan', cTop: 'rgba(12, 134, 180, 0.0)', cMid: 'rgba(10, 138, 188, 0.92)', cBot: 'rgba(8, 106, 154, 0.0)', cPeak: 'rgba(16, 158, 212, 0.98)' },
  ];

  bandCanvases = {};
  specs.forEach((sp) => {
    const bc = document.createElement('canvas');
    bc.width = 48;
    bc.height = 128;
    const bg = bc.getContext('2d');
    const gr = bg.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.0, sp.cTop);
    gr.addColorStop(0.18, sp.cPeak);
    gr.addColorStop(0.55, sp.cMid);
    gr.addColorStop(0.84, sp.cPeak);
    gr.addColorStop(1.0, sp.cBot);
    bg.fillStyle = gr;
    bg.fillRect(0, 0, 48, 128);
    bandCanvases[sp.key] = bc;
  });
}

function traceWaveEdge(g, leftX, width, baseY, amp, seed) {
  const steps = 64;
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const x = leftX + f * width;
    const y = baseY + capillaryWave(f, seed) * amp;
    if (i === 0) g.lineTo(x, y);
    else g.lineTo(x, y);
  }
}

function drawPigmentBand(g, opts) {
  const {
    key,
    leftX,
    drawW,
    baseY,
    targetY,
    bandProgress,
    bandHeight,
    seed,
    alpha,
  } = opts;

  if (bandProgress <= 0.015 || alpha <= 0.01) return;

  const sprite = bandCanvases[key];
  const centerY = lerp(baseY, targetY, bandProgress);
  const bh = bandHeight * lerp(0.52, 1.0, bandProgress);
  const halfH = bh / 2;

  g.save();
  g.globalCompositeOperation = 'multiply';

  const colScreenW = drawW / NUM_BINS;
  for (let b = 0; b < NUM_BINS; b += 1) {
    const density = strokeBins[b];
    if (density < 0.06) continue;

    const nf = b / NUM_BINS;
    const x = leftX + b * colScreenW;

    // Gentle organic capillary variation across fibers (soft continuous diffusion, no barcode striping)
    const fiberWave = capillaryWave(nf, seed) * 11 * (0.35 + 0.65 * bandProgress);
    const fineStreak = 0.88 + 0.12 * Math.sin(b * 0.78 + seed * 3.1);
    const yTop = centerY - halfH + fiberWave;
    const stretchH = bh + Math.abs(Math.sin(b * 0.45 + seed)) * 9;

    // Feathered leading/trailing pigment concentration matching each letter stroke
    g.globalAlpha = clamp01(alpha * Math.pow(density, 0.88) * fineStreak);
    g.drawImage(sprite, 0, 0, 48, 128, x - 0.9, yTop, colScreenW + 1.8, stretchH);

    // Subtle trailing vertical wick tail linking each rising stroke down toward the origin
    if (bandProgress > 0.08) {
      const tailLen = Math.min((baseY - centerY) * 0.52, stretchH * 1.15);
      g.globalAlpha = clamp01(alpha * density * fineStreak * 0.22);
      g.drawImage(sprite, 0, 40, 48, 72, x - 0.8, yTop + stretchH * 0.48, colScreenW + 1.6, tailLen);
    }
  }
  g.restore();
}

function drawRulerAndMarkers(g, leftMargin, rightMargin, baseY, maxRise, tideRf, t) {
  const compact = vw < 640;
  if (compact) return;

  g.save();
  g.strokeStyle = 'rgba(25, 23, 20, 0.22)';
  g.fillStyle = 'rgba(25, 23, 20, 0.48)';
  g.font = '600 10px ui-monospace, "SFMono-Regular", Menlo, monospace';

  // Left vertical millimeter chromatography scale (0.0 -> 1.0)
  const scaleX = leftMargin;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(scaleX, baseY);
  g.lineTo(scaleX, baseY - maxRise);
  g.stroke();

  const majorTicks = 5;
  for (let i = 0; i <= majorTicks * 4; i += 1) {
    const f = i / (majorTicks * 4);
    const y = baseY - f * maxRise;
    const isMajor = i % 4 === 0;
    const len = isMajor ? 12 : 6;
    g.beginPath();
    g.moveTo(scaleX - len, y);
    g.lineTo(scaleX, y);
    g.stroke();
    if (isMajor) {
      g.textAlign = 'right';
      g.fillText(`${(f * 10).toFixed(0)}`, scaleX - 16, y + 3.5);
    }
  }
  g.textAlign = 'right';
  g.fillStyle = 'rgba(25, 23, 20, 0.36)';
  g.fillText('CM', scaleX - 16, baseY - maxRise - 12);

  // Horizontal faint pencil origin baseline (Rf 0.00)
  g.save();
  g.strokeStyle = 'rgba(25, 23, 20, 0.28)';
  g.setLineDash([4, 5]);
  g.beginPath();
  g.moveTo(scaleX + 8, baseY);
  g.lineTo(rightMargin - 8, baseY);
  g.stroke();
  g.restore();

  // Right-side Rf retention markers lighting up as each pigment band climbs past
  const marks = [
    { rf: 0.0, label: '0.00 ORIGIN', color: '#2b2824', active: true },
    { rf: RF_OCHRE, label: `${RF_OCHRE.toFixed(2)} OCHRE`, color: '#c4830c', active: t > 0.35 },
    { rf: RF_MAGENTA, label: `${RF_MAGENTA.toFixed(2)} MAGENTA`, color: '#c21e60', active: t > 0.58 },
    { rf: RF_CYAN, label: `${RF_CYAN.toFixed(2)} CYAN`, color: '#0c88b8', active: t > 0.8 },
    { rf: 1.0, label: '1.00 FRONT', color: '#48768f', active: tideRf > 0.92 },
  ];

  marks.forEach((m) => {
    const y = baseY - m.rf * maxRise;
    g.strokeStyle = m.active ? m.color : 'rgba(25, 23, 20, 0.16)';
    g.lineWidth = m.active ? 1.4 : 1;
    g.beginPath();
    g.moveTo(rightMargin, y);
    g.lineTo(rightMargin + 14, y);
    g.stroke();

    g.beginPath();
    g.arc(rightMargin, y, m.active ? 3.2 : 2, 0, Math.PI * 2);
    g.fillStyle = m.active ? m.color : 'rgba(25, 23, 20, 0.2)';
    g.fill();

    g.textAlign = 'left';
    g.fillStyle = m.active ? m.color : 'rgba(25, 23, 20, 0.34)';
    g.fillText(m.label, rightMargin + 20, y + 3.5);
  });

  g.restore();
}

function render(rawT) {
  const t = clamp01(rawT);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Fill dry warm cotton rag background
  if (paperTile) {
    const pat = ctx.createPattern(paperTile, 'repeat');
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, vw, vh);
  } else {
    ctx.fillStyle = '#f4eee1';
    ctx.fillRect(0, 0, vw, vh);
  }

  // Subtle archival paper edge vignette
  const vig = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.34, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
  vig.addColorStop(0, 'rgba(255, 252, 245, 0)');
  vig.addColorStop(1, 'rgba(130, 114, 92, 0.16)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, vw, vh);

  const compact = vw < 640;
  const topLimit = compact ? 36 : 92;
  const baseY = compact ? vh * 0.74 : vh * 0.72;
  const maxRise = Math.max(80, baseY - topLimit);

  // Word layout centered cleanly between margins
  const wordMaxW = compact ? vw * 0.86 : Math.min(920, vw - 290);
  const drawW = Math.max(180, wordMaxW);
  const drawH = drawW * (WORD_H / WORD_W);
  const leftX = (vw - drawW) / 2;

  // Solvent front climbs smoothly from baseline to top rule (~0.52 at scroll midpoint!)
  const tideProgress = clamp01(lerp(t, smooth(t), 0.22));
  const tideY = baseY - tideProgress * maxRise;

  // Update telemetry readouts
  rfFrontEl.textContent = tideProgress.toFixed(2);
  if (t < 0.08) {
    bandStateEl.textContent = 'COMPOSITE';
    bandStateEl.style.color = '#191714';
    stageChipEl.textContent = '01 / 03 · SOLID INK';
  } else if (t < 0.84) {
    bandStateEl.textContent = 'SEPARATING';
    bandStateEl.style.color = '#b02458';
    stageChipEl.textContent = '02 / 03 · RISING BANDS';
  } else {
    bandStateEl.textContent = 'RESOLVED';
    bandStateEl.style.color = '#0b84b0';
    stageChipEl.textContent = '03 / 03 · SPLIT SPECTRA';
  }

  // Wet paper capillary zone (below solvent front: noticeably dampened warm tone!)
  const wetBandLeft = compact ? 0 : Math.max(0, leftX - 48);
  const wetBandRight = compact ? vw : Math.min(vw, leftX + drawW + 48);
  const wetBandW = wetBandRight - wetBandLeft;

  if (tideProgress > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(wetBandLeft, baseY + 56);
    ctx.lineTo(wetBandLeft, tideY);
    traceWaveEdge(ctx, wetBandLeft, wetBandW, tideY, compact ? 4 : 9, 1.4 + t * 0.6);
    ctx.lineTo(wetBandRight, baseY + 56);
    ctx.closePath();

    // Damp warm cotton-rag darkening (clearly separates dry ivory vs wet blotting zone!)
    const wetGrad = ctx.createLinearGradient(0, tideY, 0, baseY + 46);
    wetGrad.addColorStop(0, 'rgba(138, 152, 156, 0.22)');
    wetGrad.addColorStop(0.18, 'rgba(156, 148, 134, 0.14)');
    wetGrad.addColorStop(0.85, 'rgba(136, 144, 146, 0.16)');
    wetGrad.addColorStop(1, 'rgba(92, 128, 148, 0.24)');
    ctx.fillStyle = wetGrad;
    ctx.fill();

    // Subtle crisp wet meniscus line crowning the rising tide front
    ctx.beginPath();
    ctx.moveTo(wetBandLeft, tideY + capillaryWave(0, 1.4 + t * 0.6) * (compact ? 4 : 9));
    traceWaveEdge(ctx, wetBandLeft, wetBandW, tideY, compact ? 4 : 9, 1.4 + t * 0.6);
    ctx.strokeStyle = `rgba(62, 108, 134, ${0.42 + 0.24 * smooth(t * 2)})`;
    ctx.lineWidth = compact ? 1.8 : 2.6;
    ctx.stroke();

    // Delicate inner cool sheen directly beneath the wet line
    ctx.beginPath();
    ctx.moveTo(wetBandLeft, tideY + 4 + capillaryWave(0, 1.4 + t * 0.6) * (compact ? 4 : 9));
    traceWaveEdge(ctx, wetBandLeft, wetBandW, tideY + 4, compact ? 4 : 9, 1.4 + t * 0.6);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Subtle horizontal blue-slate solvent trough feeding the base of the blotting paper
  const waterTop = baseY + (compact ? 14 : 26);
  const waterGrad = ctx.createLinearGradient(0, waterTop, 0, waterTop + 34);
  waterGrad.addColorStop(0, 'rgba(72, 118, 143, 0.34)');
  waterGrad.addColorStop(0.45, 'rgba(72, 118, 143, 0.16)');
  waterGrad.addColorStop(1, 'rgba(72, 118, 143, 0)');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(wetBandLeft, waterTop, wetBandW, 34);
  ctx.strokeStyle = 'rgba(62, 108, 134, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(wetBandLeft, waterTop);
  ctx.lineTo(wetBandRight, waterTop);
  ctx.stroke();

  // Draw the three separated pigment bands aligned exactly to right-margin Rf marker heights
  const strokeAnchorY = baseY - drawH * 0.3;
  const bandScale = compact ? 0.55 : 1.0;

  const ochreTargetY = baseY - RF_OCHRE * maxRise;
  const magentaTargetY = baseY - RF_MAGENTA * maxRise;
  const cyanTargetY = baseY - RF_CYAN * maxRise;

  // Balanced climb progress so at t=0.5 the bands are vividly HALF-RISEN beneath the mid tide line!
  const ochreP = clamp01(smooth((t - 0.04) / 0.88) * 1.02);
  const magentaP = clamp01(smooth((t - 0.06) / 0.90));
  const cyanP = clamp01(smooth((t - 0.08) / 0.90));

  // Cyan climbs farthest (just under the wet tide line)
  drawPigmentBand(ctx, {
    key: 'cyan',
    leftX,
    drawW,
    baseY: strokeAnchorY,
    targetY: cyanTargetY,
    bandProgress: cyanP,
    bandHeight: 82 * bandScale,
    seed: 2.3,
    alpha: smooth((t - 0.06) / 0.22) * 0.94,
  });

  // Magenta settles in the middle spectral band
  drawPigmentBand(ctx, {
    key: 'magenta',
    leftX,
    drawW,
    baseY: strokeAnchorY,
    targetY: magentaTargetY,
    bandProgress: magentaP,
    bandHeight: 78 * bandScale,
    seed: 5.1,
    alpha: smooth((t - 0.05) / 0.2) * 0.92,
  });

  // Ochre lingers lowest, warm golden-amber
  drawPigmentBand(ctx, {
    key: 'ochre',
    leftX,
    drawW,
    baseY: strokeAnchorY,
    targetY: ochreTargetY,
    bandProgress: ochreP,
    bandHeight: 70 * bandScale,
    seed: 8.7,
    alpha: smooth((t - 0.03) / 0.18) * 0.92,
  });

  // Original composite black ink word anchored at the baseline:
  // Solid velvet black at t=0 -> softens to a legible residual charcoal anchor ghost as dyes leach upward!
  if (wordMask) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = lerp(0.96, 0.28, smooth((t - 0.05) / 0.85));
    ctx.drawImage(wordMask, leftX, baseY - drawH + (compact ? 10 : 14), drawW, drawH);
    ctx.restore();
  }

  // Scientific centimeter ruler & Rf band leader marks flanking the blot sheet
  const leftMargin = Math.max(54, leftX - 46);
  const rightMargin = Math.min(vw - 112, leftX + drawW + 46);
  drawRulerAndMarkers(ctx, leftMargin, rightMargin, baseY, maxRise, tideProgress, t);
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  render(proxy.t);
}

async function init() {
  await document.fonts.ready;
  await document.fonts.load('900 162px "Mona Sans Var"');
  buildPaperTexture();
  buildWordMaskAndProfile();
  resize();
  window.addEventListener('resize', resize);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    proxy.t = 1;
    render(1);
    return;
  }

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });
}

init();
