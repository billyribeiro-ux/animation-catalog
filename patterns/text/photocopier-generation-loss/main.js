/**
 * Photocopier generation loss.
 *
 * Ten xerographic passes are pre-baked deterministically on load from a crisp master proof:
 * each generation inherits the previous canvas with subtle optical skew, high-contrast S-curve
 * toner bloom, horizontal fuser banding, vertical drum scratches, encroaching platen borders,
 * and white dropouts. Scroll drives an optical scan bar across the sheet, revealing each
 * degraded pass behind the sweeping lamp.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'VERBATIM';
const GENERATIONS = 10;
const SKEW_PER_PASS = 0.55; // max degrees added per pass
const DROPOUT_RATE = 1.0; // multiplier for dropouts and toner scars
const BANDING_STRENGTH = 1.0; // multiplier for horizontal banding and vertical drum streaks
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const statusEl = document.querySelector('[data-status]');
const lossEl = document.querySelector('[data-loss]');
const driftEl = document.querySelector('[data-drift]');
const pipsRoot = document.querySelector('[data-pips]');
const lampEl = document.querySelector('[data-lamp]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SHEET_W = 580;
const SHEET_H = 380;

const pips = [];
for (let i = 0; i < GENERATIONS; i++) {
  const pip = document.createElement('span');
  pip.className = 'pip';
  pipsRoot.appendChild(pip);
  pips.push(pip);
}

// Deterministic PRNG so every load and capture shows identical xerographic scars.
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const passCanvases = [];
const passDrifts = [0];

function buildMasterCanvas() {
  const c = document.createElement('canvas');
  c.width = SHEET_W;
  c.height = SHEET_H;
  const g = c.getContext('2d');

  // Warm archival paper stock
  g.fillStyle = '#f3efe5';
  g.fillRect(0, 0, SHEET_W, SHEET_H);

  // Subtle paper fiber grain
  const rng = makeRng(101);
  g.fillStyle = 'rgba(30, 26, 22, 0.035)';
  for (let i = 0; i < 900; i++) {
    g.fillRect(rng() * SHEET_W, rng() * SHEET_H, 1 + rng() * 2, 1);
  }

  // Crisp registration frame & corner crop marks
  g.strokeStyle = '#1b1a18';
  g.lineWidth = 1.5;
  const m = 28;
  const k = 14;
  // Top-left, top-right, bottom-left, bottom-right crop marks
  [
    [m, m, 1, 1],
    [SHEET_W - m, m, -1, 1],
    [m, SHEET_H - m, 1, -1],
    [SHEET_W - m, SHEET_H - m, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    g.beginPath();
    g.moveTo(x + dx * k, y);
    g.lineTo(x, y);
    g.lineTo(x, y + dy * k);
    g.stroke();
  });

  // Header metadata line on the printed sheet
  g.fillStyle = '#24221f';
  g.font = '600 11px "Inter Var", sans-serif';
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillText('ARCHIVAL PROOF · SHEET 04-A', 46, 44);
  g.textAlign = 'right';
  g.fillText('ORIG. 1:1', SHEET_W - 46, 44);

  // Thin editorial rules framing the hero word
  g.fillStyle = '#1a1917';
  g.fillRect(46, 68, SHEET_W - 92, 1.5);
  g.fillRect(46, SHEET_H - 76, SHEET_W - 92, 1.5);

  // The hero word itself — bold, crisp, unmistakable
  g.fillStyle = '#141311';
  g.font = '800 94px "Mona Sans Var", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(WORD, SHEET_W / 2, SHEET_H / 2 - 4);

  // Sub-caption below the word
  g.font = '500 12px "Inter Var", sans-serif';
  g.fillStyle = '#36332e';
  g.fillText('DUPLICATE WITHOUT ALTERATION · STANDARD PLATEN FEED', SHEET_W / 2, SHEET_H / 2 + 64);

  // Footer micro-bar
  g.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.textAlign = 'left';
  g.fillStyle = '#3a3732';
  g.fillText('REF // 001-XRX-94', 46, SHEET_H - 58);
  g.textAlign = 'right';
  g.fillText('TONER DENSITY: NOMINAL', SHEET_W - 46, SHEET_H - 58);

  return c;
}

function degradeFrom(prevCanvas, genIndex) {
  // genIndex runs from 1 (gen 2) to 9 (gen 10)
  const c = document.createElement('canvas');
  c.width = SHEET_W;
  c.height = SHEET_H;
  const g = c.getContext('2d');
  const rng = makeRng(407 + genIndex * 997);
  const severity = genIndex / (GENERATIONS - 1); // 0.11 .. 1.0

  // Fill with slightly darker warm-grey paper as generations accumulate
  const bgVal = Math.round(240 - severity * 34);
  g.fillStyle = `rgb(${bgVal}, ${bgVal - 4}, ${bgVal - 11})`;
  g.fillRect(0, 0, SHEET_W, SHEET_H);

  // Micro-skew, scale creep, and roller slip from feeding the sheet again
  const deltaDeg = (rng() * 2 - 0.82) * SKEW_PER_PASS * (0.7 + severity * 0.7);
  const cumDeg = passDrifts[passDrifts.length - 1] + deltaDeg;
  passDrifts.push(cumDeg);

  const shiftX = (rng() - 0.5) * (1.8 + severity * 2.4);
  const shiftY = (rng() - 0.45) * (1.5 + severity * 2.2);
  const scale = 1.003 + severity * 0.004;

  g.save();
  g.translate(SHEET_W / 2 + shiftX, SHEET_H / 2 + shiftY);
  g.rotate((deltaDeg * Math.PI) / 180);
  g.scale(scale, scale);
  // Slight optical blur via double-draw offset simulates copier lens softening before thresholding
  g.globalAlpha = 0.86;
  g.drawImage(prevCanvas, -SHEET_W / 2, -SHEET_H / 2);
  g.globalAlpha = 0.28;
  g.drawImage(prevCanvas, -SHEET_W / 2 + (rng() - 0.5) * 2.4, -SHEET_H / 2 + (rng() - 0.5) * 1.8);
  g.restore();

  // Pixel-level xerographic contrast crush + toner bloom + horizontal banding
  const img = g.getImageData(0, 0, SHEET_W, SHEET_H);
  const d = img.data;
  const bandPhase = rng() * Math.PI * 2;
  const bandFreq = 0.065 + rng() * 0.06;
  const contrast = 1.18 + severity * 0.62;
  const bias = -4 - severity * 14;

  // Precompute a few vertical drum-blade scratch columns
  const scratches = [];
  const scratchCount = Math.round((2 + genIndex * 1.4) * BANDING_STRENGTH);
  for (let s = 0; s < scratchCount; s++) {
    scratches.push({
      x: Math.floor(24 + rng() * (SHEET_W - 48)),
      w: 1 + Math.floor(rng() * (1 + severity * 2.5)),
      dark: rng() < 0.62,
      strength: 38 + rng() * 88 * (0.5 + severity * 0.7),
    });
  }

  for (let y = 0; y < SHEET_H; y++) {
    const hBand =
      Math.sin(y * bandFreq + bandPhase) * (6 + severity * 22) * BANDING_STRENGTH +
      Math.sin(y * 0.29 + genIndex * 1.7) * (4 + severity * 14) * BANDING_STRENGTH;
    const edgeY = Math.min(y, SHEET_H - 1 - y);
    const borderY = edgeY < 16 + severity * 26 ? (1 - edgeY / (16 + severity * 26)) * (45 + severity * 130) : 0;

    for (let x = 0; x < SHEET_W; x++) {
      const idx = (y * SHEET_W + x) * 4;
      let lum = d[idx] * 0.299 + d[idx + 1] * 0.587 + d[idx + 2] * 0.114;

      const edgeX = Math.min(x, SHEET_W - 1 - x);
      const borderX = edgeX < 18 + severity * 30 ? (1 - edgeX / (18 + severity * 30)) * (50 + severity * 140) : 0;

      // High-contrast xerox transfer curve
      const grain = (rng() - 0.5) * (20 + severity * 78) * DROPOUT_RATE;
      lum = (lum - 128) * contrast + 128 + bias + hBand + grain - borderX - borderY;

      // Hard xerographic crush on later passes
      if (severity > 0.35) {
        const crush = (severity - 0.35) / 0.65;
        const thresh = 136 + (rng() - 0.5) * 46;
        const bin = lum < thresh ? 16 : 230 - severity * 22;
        lum = lum * (1 - crush * 0.58) + bin * (crush * 0.58);
      }

      lum = Math.max(10, Math.min(242, lum));
      d[idx] = lum;
      d[idx + 1] = lum - 2;
      d[idx + 2] = Math.max(8, lum - 7);
      d[idx + 3] = 255;
    }
  }

  // Apply vertical drum scratches directly into imageData
  for (const sc of scratches) {
    for (let y = 0; y < SHEET_H; y++) {
      if (rng() < 0.08) continue; // broken toner line
      for (let dx = 0; dx < sc.w; dx++) {
        const x = sc.x + dx;
        if (x < 0 || x >= SHEET_W) continue;
        const idx = (y * SHEET_W + x) * 4;
        const delta = sc.dark ? -sc.strength : sc.strength * 1.15;
        d[idx] = Math.max(10, Math.min(244, d[idx] + delta));
        d[idx + 1] = Math.max(10, Math.min(242, d[idx + 1] + delta));
        d[idx + 2] = Math.max(8, Math.min(238, d[idx + 2] + delta));
      }
    }
  }

  g.putImageData(img, 0, 0);

  // Add vector-crisp toner scars, dropouts (white holes eaten out of black strokes), and blotches
  const dropoutCount = Math.round((8 + genIndex * 14) * DROPOUT_RATE);
  for (let i = 0; i < dropoutCount; i++) {
    const x = 34 + rng() * (SHEET_W - 68);
    const y = 78 + rng() * (SHEET_H - 156);
    const w = 2 + rng() * (5 + severity * 14);
    const h = 1.5 + rng() * (3 + severity * 9);
    g.fillStyle = `rgba(235, 231, 222, ${0.42 + severity * 0.52})`;
    g.fillRect(x, y, w, h);
  }

  // Toner pepper speckles and black roller smudges
  const speckCount = Math.round((30 + genIndex * 42) * DROPOUT_RATE);
  for (let i = 0; i < speckCount; i++) {
    const x = rng() * SHEET_W;
    const y = rng() * SHEET_H;
    const r = 0.7 + rng() * (1.2 + severity * 2.6);
    g.fillStyle = `rgba(18, 17, 15, ${0.35 + rng() * 0.6})`;
    g.fillRect(x, y, r, r * (0.7 + rng() * 1.5));
  }

  // Heavy horizontal toner tear bands in late generations
  if (genIndex >= 3) {
    const bandCount = Math.round((genIndex - 2) * 1.6 * BANDING_STRENGTH);
    for (let b = 0; b < bandCount; b++) {
      const y = 24 + rng() * (SHEET_H - 48);
      const h = 1.5 + rng() * (2 + severity * 6);
      const isWhite = rng() < 0.45;
      g.fillStyle = isWhite
        ? `rgba(234, 230, 221, ${0.22 + severity * 0.48})`
        : `rgba(16, 15, 14, ${0.18 + severity * 0.42})`;
      g.fillRect(0, y, SHEET_W, h);
    }
  }

  // Encroaching dark platen edge shadow on later copies
  if (genIndex >= 2) {
    const borderThickness = 4 + severity * 20;
    g.fillStyle = `rgba(16, 15, 14, ${0.18 + severity * 0.65})`;
    g.fillRect(0, 0, SHEET_W, borderThickness * 0.7);
    g.fillRect(0, SHEET_H - borderThickness * 0.85, SHEET_W, borderThickness * 0.85);
    g.fillRect(0, 0, borderThickness * 0.9, SHEET_H);
    g.fillRect(SHEET_W - borderThickness * 0.65, 0, borderThickness * 0.65, SHEET_H);
  }

  return c;
}

function bakeAllGenerations() {
  passCanvases.length = 0;
  passDrifts.length = 0;
  passDrifts.push(0);
  let cur = buildMasterCanvas();
  passCanvases.push(cur);
  for (let i = 1; i < GENERATIONS; i++) {
    cur = degradeFrom(cur, i);
    passCanvases.push(cur);
  }
}

let vw = window.innerWidth;
let vh = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let currentProgress = 0;

function resize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  draw(currentProgress);
}

function updateReadout(progress) {
  const scaled = progress * (GENERATIONS - 1);
  const idx = Math.min(GENERATIONS - 1, Math.floor(scaled + 0.001));
  const frac = scaled - Math.floor(scaled);
  const isScanning = progress > 0.01 && progress < 0.99 && frac > 0.06 && frac < 0.94;
  const displayGen = Math.min(GENERATIONS, isScanning ? idx + 2 : Math.round(scaled) + 1);

  genEl.textContent = `GEN ${String(displayGen).padStart(2, '0')} / ${GENERATIONS}`;
  if (progress <= 0.01) {
    statusEl.textContent = 'MASTER PROOF';
    lampEl.style.background = '#5ee6a0';
  } else if (progress >= 0.99) {
    statusEl.textContent = 'TERMINAL LOSS';
    lampEl.style.background = '#e06d44';
  } else if (isScanning) {
    statusEl.textContent = `SCANNING PASS ${String(displayGen).padStart(2, '0')}`;
    lampEl.style.background = '#7affbe';
  } else {
    statusEl.textContent = `COPY ${String(displayGen).padStart(2, '0')} SETTLED`;
    lampEl.style.background = '#5ee6a0';
  }

  const lossPct = Math.round(Math.pow(progress, 1.15) * 94);
  lossEl.textContent = `${String(lossPct).padStart(2, '0')}%`;

  const driftIdx = Math.min(passDrifts.length - 1, displayGen - 1);
  const driftVal = passDrifts[driftIdx] || 0;
  driftEl.textContent = `${driftVal >= 0 ? '+' : ''}${driftVal.toFixed(1)}°`;

  for (let i = 0; i < GENERATIONS; i++) {
    pips[i].classList.toggle('lit', i < displayGen && displayGen < 8);
    pips[i].classList.toggle('wreck', i < displayGen && displayGen >= 8);
  }
}

function draw(progress) {
  currentProgress = Math.max(0, Math.min(1, progress));
  if (!passCanvases.length) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, vw, vh);

  // Layout the photocopier platen strictly to the right of the copy column
  const copyRight = Math.min(430, vw * 0.37);
  const padX = Math.max(28, vw * 0.035);
  const availW = Math.max(320, vw - copyRight - padX * 1.5);
  const availH = Math.max(260, vh - 96);

  const platenW = Math.min(availW, availH * 1.48, 760);
  const platenH = platenW / 1.48;
  const platenX = copyRight + (availW - platenW) * 0.52;
  const platenY = (vh - platenH) * 0.5;

  // Outer photocopier housing bezel
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#22252a';
  roundRect(ctx, platenX - 22, platenY - 26, platenW + 44, platenH + 52, 12);
  ctx.fill();
  ctx.restore();

  // Metallic bezel trim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  roundRect(ctx, platenX - 22, platenY - 26, platenW + 44, platenH + 52, 12);
  ctx.stroke();

  // Dark glass platen bed
  ctx.fillStyle = '#0c0e11';
  roundRect(ctx, platenX, platenY, platenW, platenH, 4);
  ctx.fill();

  // Glass calibration ruler along top & left bezel
  ctx.fillStyle = '#737a84';
  ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const tickCount = 12;
  for (let i = 0; i <= tickCount; i++) {
    const tx = platenX + 24 + ((platenW - 48) * i) / tickCount;
    const tall = i % 3 === 0;
    ctx.fillStyle = tall ? 'rgba(240, 237, 230, 0.45)' : 'rgba(240, 237, 230, 0.2)';
    ctx.fillRect(tx, platenY - (tall ? 12 : 8), 1, tall ? 9 : 5);
    if (tall) {
      ctx.fillStyle = 'rgba(240, 237, 230, 0.48)';
      ctx.fillText(`${i * 25}`, tx, platenY - 18);
    }
  }

  // Sheet rectangle inside the platen
  const sheetPadX = platenW * 0.075;
  const sheetPadY = platenH * 0.085;
  const sx = platenX + sheetPadX;
  const sy = platenY + sheetPadY;
  const sw = platenW - sheetPadX * 2;
  const sh = platenH - sheetPadY * 2;

  // Determine which two generations are transitioning and where the scan bar sits
  const scaled = currentProgress * (GENERATIONS - 1);
  const fromIdx = Math.min(GENERATIONS - 2, Math.floor(scaled));
  const toIdx = Math.min(GENERATIONS - 1, fromIdx + 1);
  const localT = currentProgress >= 1 ? 1 : scaled - fromIdx;

  // Subtle sheet shadow on the glass bed
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#e5e0d4';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.restore();

  if (currentProgress <= 0.001) {
    ctx.drawImage(passCanvases[0], sx, sy, sw, sh);
  } else if (currentProgress >= 0.999) {
    ctx.drawImage(passCanvases[GENERATIONS - 1], sx, sy, sw, sh);
  } else {
    // Draw the older pass on the right side, and the newly scanned pass on the left side of the scan bar
    const scanFrac = reduced ? (localT > 0.5 ? 1 : 0) : localT;
    const splitX = sx + sw * scanFrac;

    ctx.drawImage(passCanvases[fromIdx], sx, sy, sw, sh);

    if (scanFrac > 0.001) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy, sw * scanFrac, sh);
      ctx.clip();
      ctx.drawImage(passCanvases[toIdx], sx, sy, sw, sh);
      ctx.restore();
    }

    // Optical xerographic scan bar sweeping across the platen
    if (!reduced && scanFrac > 0.01 && scanFrac < 0.99) {
      const barX = splitX;
      // Wide green-white optical lamp bloom
      const glow = ctx.createLinearGradient(barX - 72, 0, barX + 72, 0);
      glow.addColorStop(0, 'rgba(94, 230, 160, 0)');
      glow.addColorStop(0.38, 'rgba(94, 230, 160, 0.24)');
      glow.addColorStop(0.5, 'rgba(235, 255, 244, 0.92)');
      glow.addColorStop(0.62, 'rgba(94, 230, 160, 0.24)');
      glow.addColorStop(1, 'rgba(94, 230, 160, 0)');

      ctx.save();
      ctx.beginPath();
      ctx.rect(platenX + 2, platenY + 2, platenW - 4, platenH - 4);
      ctx.clip();
      ctx.fillStyle = glow;
      ctx.fillRect(barX - 72, platenY, 144, platenH);

      // Crisp optical carriage bar
      ctx.fillStyle = '#ebfff4';
      ctx.fillRect(barX - 2, platenY, 4, platenH);

      // Carriage rail tabs top & bottom
      ctx.fillStyle = '#383d45';
      ctx.fillRect(barX - 10, platenY, 20, 10);
      ctx.fillRect(barX - 10, platenY + platenH - 10, 20, 10);
      ctx.restore();
    }
  }

  // Parked optical lamp rail at left (gen 1) or right (gen 10)
  if (currentProgress <= 0.001 || currentProgress >= 0.999) {
    const parkedX = currentProgress <= 0.001 ? platenX + 10 : platenX + platenW - 14;
    ctx.fillStyle = 'rgba(94, 230, 160, 0.22)';
    ctx.fillRect(parkedX - 4, platenY + 4, 12, platenH - 8);
    ctx.fillStyle = currentProgress <= 0.001 ? '#5ee6a0' : '#e06d44';
    ctx.fillRect(parkedX, platenY + 6, 3, platenH - 12);
  }

  // Bottom platen status strip
  ctx.fillStyle = 'rgba(240, 237, 230, 0.42)';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('PLATEN GLASS // A4 LANDSCAPE', platenX, platenY + platenH + 15);
  ctx.textAlign = 'right';
  const passNum = Math.min(GENERATIONS, Math.round(currentProgress * (GENERATIONS - 1)) + 1);
  ctx.fillText(`PASS ${String(passNum).padStart(2, '0')} OF ${GENERATIONS}`, platenX + platenW, platenY + platenH + 15);

  ctx.restore();
  updateReadout(currentProgress);
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

async function init() {
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('800 94px "Mona Sans Var"'),
    document.fonts.load('600 12px "Inter Var"'),
  ]);

  bakeAllGenerations();
  resize();

  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      draw(self.progress);
    },
  });

  window.addEventListener('resize', resize);
}

init();
