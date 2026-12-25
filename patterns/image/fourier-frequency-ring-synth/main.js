import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scrub = 0.65;
const FFT_SIZE = 128;
const RING_COUNT = 9;
const CUTOFFS = [0.048, 0.088, 0.145, 0.22, 0.315, 0.44, 0.60, 0.79, 1.0];

const canvas = document.getElementById('fft-canvas');
const ctx = canvas.getContext('2d');

const cutoffVal = document.getElementById('cutoff-val');
const ringPill = document.getElementById('ring-pill');
const energyVal = document.getElementById('energy-val');
const modesVal = document.getElementById('modes-val');
const footLabel = document.getElementById('foot-label');
const stepEls = Array.from(document.querySelectorAll('.step'));
const barWrap = document.getElementById('spectrum-bars');

const barEls = [];
for (let i = 0; i < RING_COUNT; i++) {
  const b = document.createElement('div');
  b.className = 'spec-bar';
  b.style.height = `${Math.round(92 - i * 8)}%`;
  barWrap.appendChild(b);
  barEls.push(b);
}

let W = 0;
let H = 0;
let dpr = 1;
let srcImg = null;
let ready = false;

// Real FFT outputs
let bandCanvases = [];
let spectrumDiscCanvas = null;
let ringEnergies = new Array(RING_COUNT).fill(0);
let ringModes = new Array(RING_COUNT).fill(0);
let totalModes = FFT_SIZE * FFT_SIZE;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Iterative radix-2 Cooley-Tukey 1D FFT (in-place)
function fft1d(re, im, invert) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      let ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  const dir = invert ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (dir * 2 * Math.PI) / len;
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let j = 0; j < half; j++) {
        const uR = re[i + j];
        const uI = im[i + j];
        const vR = re[i + j + half] * wR - im[i + j + half] * wI;
        const vI = re[i + j + half] * wI + im[i + j + half] * wR;
        re[i + j] = uR + vR;
        im[i + j] = uI + vI;
        re[i + j + half] = uR - vR;
        im[i + j + half] = uI - vI;
        const nwR = wR * wlenR - wI * wlenI;
        wI = wR * wlenI + wI * wlenR;
        wR = nwR;
      }
    }
  }
  if (invert) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

function fft2d(re, im, n, invert) {
  const rowR = new Float32Array(n);
  const rowI = new Float32Array(n);
  // Rows
  for (let y = 0; y < n; y++) {
    const off = y * n;
    for (let x = 0; x < n; x++) {
      rowR[x] = re[off + x];
      rowI[x] = im[off + x];
    }
    fft1d(rowR, rowI, invert);
    for (let x = 0; x < n; x++) {
      re[off + x] = rowR[x];
      im[off + x] = rowI[x];
    }
  }
  // Cols
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      rowR[y] = re[y * n + x];
      rowI[y] = im[y * n + x];
    }
    fft1d(rowR, rowI, invert);
    for (let y = 0; y < n; y++) {
      re[y * n + x] = rowR[y];
      im[y * n + x] = rowI[y];
    }
  }
}

function buildFourierBank(img) {
  const N = FFT_SIZE;
  const total = N * N;

  // Draw source image into N x N working buffer
  const sample = document.createElement('canvas');
  sample.width = N;
  sample.height = N;
  const sctx = sample.getContext('2d');
  sctx.drawImage(img, 0, 0, N, N);
  const data = sctx.getImageData(0, 0, N, N).data;

  const chRe = [new Float32Array(total), new Float32Array(total), new Float32Array(total)];
  const chIm = [new Float32Array(total), new Float32Array(total), new Float32Array(total)];

  for (let i = 0; i < total; i++) {
    chRe[0][i] = data[i * 4];
    chRe[1][i] = data[i * 4 + 1];
    chRe[2][i] = data[i * 4 + 2];
  }

  for (let c = 0; c < 3; c++) {
    fft2d(chRe[c], chIm[c], N, false);
  }

  // Precompute normalized radial distance from DC in unshifted FFT coords
  const normDist = new Float32Array(total);
  const half = N * 0.5;
  const maxR = Math.hypot(half, half);
  for (let y = 0; y < N; y++) {
    const dy = y <= half ? y : y - N;
    for (let x = 0; x < N; x++) {
      const dx = x <= half ? x : x - N;
      normDist[y * N + x] = Math.hypot(dx, dy) / half;
    }
  }

  // Build authentic shifted 2D FFT log-magnitude circular spectrum disc texture
  const discRes = 256;
  spectrumDiscCanvas = document.createElement('canvas');
  spectrumDiscCanvas.width = discRes;
  spectrumDiscCanvas.height = discRes;
  const dctx = spectrumDiscCanvas.getContext('2d');
  const dImg = dctx.createImageData(discRes, discRes);
  const magLog = new Float32Array(total);
  let maxLog = 0.001;
  let totalPower = 0;

  for (let i = 0; i < total; i++) {
    const pR = chRe[0][i] * chRe[0][i] + chIm[0][i] * chIm[0][i];
    const pG = chRe[1][i] * chRe[1][i] + chIm[1][i] * chIm[1][i];
    const pB = chRe[2][i] * chRe[2][i] + chIm[2][i] * chIm[2][i];
    const pwr = pR + pG + pB;
    totalPower += pwr;
    const ml = Math.log1p(Math.sqrt(pwr) * 0.012);
    magLog[i] = ml;
    if (ml > maxLog) maxLog = ml;
  }

  // Paint centered circular disc (upscaled neatly 2x from N to discRes)
  const dHalf = discRes * 0.5;
  for (let py = 0; py < discRes; py++) {
    for (let px = 0; px < discRes; px++) {
      const nx = (px - dHalf) / dHalf;
      const ny = (py - dHalf) / dHalf;
      const r = Math.hypot(nx, ny);
      const outIdx = (py * discRes + px) * 4;
      if (r > 1.0) {
        dImg.data[outIdx + 3] = 0;
        continue;
      }
      // Map shifted disc coord back to FFT index
      const fx = (Math.floor((nx * 0.5 + 1) * N) % N + N) % N;
      const fy = (Math.floor((ny * 0.5 + 1) * N) % N + N) % N;
      const val = clamp(Math.pow(magLog[fy * N + fx] / maxLog, 0.72), 0, 1);

      // Ice-cyan low core -> electric blue -> warm amber high-frequency rim peaks
      const radMix = smoothstep(0.18, 0.88, r);
      const rr = lerp(lerp(28, 255, radMix), 255, Math.pow(val, 2.2));
      const gg = lerp(lerp(182, 138, radMix), 250, Math.pow(val, 1.8));
      const bb = lerp(lerp(255, 68, radMix), 240, Math.pow(val, 2.6));
      const boost = 0.25 + val * 0.75;
      dImg.data[outIdx] = clamp(Math.round(rr * boost + 10), 0, 255);
      dImg.data[outIdx + 1] = clamp(Math.round(gg * boost + 18), 0, 255);
      dImg.data[outIdx + 2] = clamp(Math.round(bb * boost + 34), 0, 255);
      dImg.data[outIdx + 3] = clamp(Math.round((1 - smoothstep(0.94, 1.0, r)) * (110 + val * 145)), 0, 255);
    }
  }
  dctx.putImageData(dImg, 0, 0);

  // Build cumulative low-pass inverse-FFT canvas bank (true phase-accurate Fourier reconstructions!)
  bandCanvases = [];
  const wRe = new Float32Array(total);
  const wIm = new Float32Array(total);

  for (let b = 0; b < RING_COUNT; b++) {
    const cutoff = CUTOFFS[b];
    // Steep cosine transition reveals genuine low-pass blur & mid-band Gibbs ringing
    const edge = b === RING_COUNT - 1 ? 0.5 : Math.max(0.012, cutoff * 0.14);

    let bandPower = 0;
    let modes = 0;
    const out = document.createElement('canvas');
    out.width = N;
    out.height = N;
    const octx = out.getContext('2d');
    const outImg = octx.createImageData(N, N);

    for (let c = 0; c < 3; c++) {
      const srcR = chRe[c];
      const srcI = chIm[c];
      for (let i = 0; i < total; i++) {
        const d = normDist[i];
        let mask = 1;
        if (b < RING_COUNT - 1) {
          if (d >= cutoff + edge) mask = 0;
          else if (d > cutoff - edge) {
            mask = 0.5 * (1 + Math.cos((Math.PI * (d - (cutoff - edge))) / (2 * edge)));
          }
        }
        const rr = srcR[i] * mask;
        const ii = srcI[i] * mask;
        wRe[i] = rr;
        wIm[i] = ii;
        if (c === 0 && mask > 0.5) modes++;
        bandPower += rr * rr + ii * ii;
      }
      fft2d(wRe, wIm, N, true);
      for (let i = 0; i < total; i++) {
        outImg.data[i * 4 + c] = clamp(Math.round(wRe[i]), 0, 255);
      }
    }
    for (let i = 0; i < total; i++) {
      outImg.data[i * 4 + 3] = 255;
    }
    octx.putImageData(outImg, 0, 0);
    bandCanvases.push(out);

    ringEnergies[b] = clamp((bandPower / totalPower) * 100, 0, 100);
    ringModes[b] = modes;
  }

  // Update spectrum bar heights to reflect actual radial log energy delta
  const maxBar = Math.max(
    0.001,
    ...ringEnergies.map((e, i) => (i === 0 ? 32 : Math.max(4, (e - ringEnergies[i - 1]) * 3.2)))
  );
  for (let i = 0; i < RING_COUNT; i++) {
    const val = i === 0 ? 32 : Math.max(6, (ringEnergies[i] - ringEnergies[i - 1]) * 3.2);
    const pct = clamp(Math.round((val / maxBar) * 100), 22, 100);
    barEls[i].style.height = `${pct}%`;
  }

  void maxR;
  ready = true;
}

function drawRingPlane(p, ringCx, ringCy, rx, ry, cutoffNorm, activeBandFloat) {
  ctx.save();

  // Subtle ambient cyan/amber pool beneath the tilted Fourier plane
  const underGlow = ctx.createRadialGradient(ringCx, ringCy, rx * 0.08, ringCx, ringCy, rx * 1.18);
  underGlow.addColorStop(0, `rgba(56, 219, 255, ${0.28 + p * 0.14})`);
  underGlow.addColorStop(0.55, `rgba(42, 118, 224, ${0.14 + p * 0.08})`);
  underGlow.addColorStop(0.86, `rgba(255, 130, 64, ${0.06 + p * 0.16})`);
  underGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = underGlow;
  ctx.beginPath();
  ctx.ellipse(ringCx, ringCy, rx * 1.24, ry * 1.48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Base dark optical stage pedestal disc
  ctx.save();
  ctx.translate(ringCx, ringCy);
  ctx.scale(1, ry / rx);

  ctx.fillStyle = 'rgba(8, 14, 24, 0.92)';
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.03, 0, Math.PI * 2);
  ctx.fill();

  // Outer schematic ring border
  ctx.strokeStyle = 'rgba(130, 188, 240, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.03, 0, Math.PI * 2);
  ctx.stroke();

  // Radial crosshair axes on spectrum plane
  ctx.strokeStyle = 'rgba(128, 188, 238, 0.16)';
  ctx.lineWidth = 1.4;
  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * -rx, Math.sin(ang) * -rx);
    ctx.lineTo(Math.cos(ang) * rx, Math.sin(ang) * rx);
    ctx.stroke();
  }

  // Dim ghost preview of the entire unadmitted FFT spectrum disc
  if (spectrumDiscCanvas) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(spectrumDiscCanvas, -rx, -rx, rx * 2, rx * 2);
    ctx.restore();

    // Bright glowing admitted spectrum inside active cutoff radius!
    const admR = rx * clamp(cutoffNorm, 0.04, 1.0);
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.arc(0, 0, admR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(spectrumDiscCanvas, -rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  // Concentric frequency ring dividers (admitted = luminous cyan/amber, unadmitted = dim dashed)
  for (let i = 0; i < RING_COUNT; i++) {
    const rr = rx * CUTOFFS[i];
    const lit = i <= activeBandFloat;
    const partial = clamp(activeBandFloat - (i - 1), 0, 1);
    const colMix = i / (RING_COUNT - 1);
    if (lit || partial > 0.08) {
      ctx.strokeStyle =
        colMix > 0.62
          ? `rgba(255, 148, 84, ${0.28 + 0.62 * partial})`
          : `rgba(88, 224, 255, ${0.28 + 0.62 * partial})`;
      ctx.lineWidth = i === Math.floor(activeBandFloat) ? 3.5 : 1.8;
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(130, 178, 220, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([7, 7]);
    }
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Blazing active admission gate ring highlight
  const gateR = rx * clamp(cutoffNorm, 0.048, 1.0);
  const gateColor = cutoffNorm > 0.68 ? 'rgba(255, 148, 72, 0.95)' : 'rgba(120, 240, 255, 0.95)';
  ctx.strokeStyle = gateColor;
  ctx.lineWidth = 5.5;
  ctx.shadowColor = gateColor;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, gateR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner DC origin pulse dot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Small crisp frequency ticks flanking the left/right edges of the outer disc
  ctx.save();
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.fillStyle = 'rgba(196, 224, 248, 0.64)';
  ctx.textAlign = 'right';
  ctx.fillText('−fₙ', ringCx - rx * 1.08, ringCy + 3);
  ctx.textAlign = 'left';
  ctx.fillText('+fₙ', ringCx + rx * 1.08, ringCy + 3);
  ctx.textAlign = 'center';
  ctx.fillStyle = cutoffNorm > 0.68 ? 'rgba(255, 184, 128, 0.92)' : 'rgba(116, 232, 255, 0.92)';
  ctx.fillText(`DC CENTER · f = 0`, ringCx, ringCy + ry + 18);
  ctx.restore();

  ctx.restore();
}

function drawProjectionBeams(ringCx, ringCy, rx, ry, cutoffNorm, plateX, plateY, plateW, plateH) {
  const gateRx = rx * clamp(cutoffNorm, 0.048, 1.0);
  const gateRy = ry * clamp(cutoffNorm, 0.048, 1.0);
  const leftPtX = ringCx - gateRx;
  const rightPtX = ringCx + gateRx;
  const backPtY = ringCy - gateRy;
  const frontPtY = ringCy + gateRy;

  const pLeft = plateX + 18;
  const pRight = plateX + plateW - 18;
  const pBottom = plateY + plateH;

  // Translucent spectral cone lifting from active ring up into the photographic plate
  ctx.save();
  const coneGrad = ctx.createLinearGradient(0, pBottom, 0, ringCy);
  const isWarm = cutoffNorm > 0.68;
  coneGrad.addColorStop(0, isWarm ? 'rgba(255, 148, 84, 0.02)' : 'rgba(56, 219, 255, 0.02)');
  coneGrad.addColorStop(0.55, isWarm ? 'rgba(255, 148, 84, 0.09)' : 'rgba(56, 219, 255, 0.11)');
  coneGrad.addColorStop(1, isWarm ? 'rgba(255, 148, 84, 0.2)' : 'rgba(56, 219, 255, 0.22)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(pLeft, pBottom);
  ctx.lineTo(pRight, pBottom);
  ctx.lineTo(rightPtX, ringCy);
  ctx.ellipse(ringCx, ringCy, gateRx, gateRy, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();

  // Sharp left/right luminous transfer rails from gate ring edges to plate frame
  ctx.strokeStyle = isWarm ? 'rgba(255, 158, 96, 0.56)' : 'rgba(72, 224, 255, 0.56)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(leftPtX, ringCy);
  ctx.lineTo(pLeft, pBottom);
  ctx.moveTo(rightPtX, ringCy);
  ctx.lineTo(pRight, pBottom);
  ctx.stroke();
  ctx.setLineDash([]);

  // Small tangent emitter nodes on the active ring
  ctx.fillStyle = isWarm ? '#ffb37e' : '#96f0ff';
  ctx.beginPath();
  ctx.arc(leftPtX, ringCy, 3.5, 0, Math.PI * 2);
  ctx.arc(rightPtX, ringCy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  void backPtY;
  void frontPtY;
  ctx.restore();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

function render(p) {
  p = clamp(p, 0, 1);

  const bandPos = p * (RING_COUNT - 1);
  const loIdx = Math.min(RING_COUNT - 1, Math.floor(bandPos));
  const hiIdx = Math.min(RING_COUNT - 1, loIdx + 1);
  const frac = bandPos - loIdx;

  const cutoffNorm = lerp(CUTOFFS[loIdx], CUTOFFS[hiIdx], frac);
  const energy = lerp(ringEnergies[loIdx] || 68, ringEnergies[hiIdx] || 100, frac);
  const modes = Math.round(lerp(ringModes[loIdx] || 16, ringModes[hiIdx] || totalModes, frac));
  const bandDisplay = Math.min(RING_COUNT, Math.floor(bandPos) + 1);

  cutoffVal.textContent = cutoffNorm.toFixed(2);
  ringPill.textContent = `Band ${bandDisplay} / ${RING_COUNT}`;
  ringPill.classList.toggle('full', p > 0.84);
  energyVal.textContent = `${energy.toFixed(1)}%`;
  modesVal.textContent = modes >= 1000 ? `${(modes / 1000).toFixed(1)}k / 16.4k` : `${modes} / 16.4k`;

  barEls.forEach((el, idx) => el.classList.toggle('on', idx <= Math.round(bandPos)));
  const stepIdx = p < 0.25 ? 0 : p < 0.82 ? 1 : 2;
  stepEls.forEach((el, i) => el.classList.toggle('active', i === stepIdx));
  if (stepIdx === 0) {
    footLabel.textContent = 'Phase locked · Soft harmonic base';
  } else if (stepIdx === 1) {
    footLabel.textContent = 'Mid-frequency edge rings joining';
  } else {
    footLabel.textContent = 'All 9 bands admitted · Full grain';
  }

  // Deep scientific obsidian-navy background with crisp radial glow
  const bg = ctx.createRadialGradient(W * 0.64, H * 0.62, 30, W * 0.64, H * 0.56, Math.max(W, H) * 0.78);
  bg.addColorStop(0, '#0e1a2c');
  bg.addColorStop(0.48, '#080e19');
  bg.addColorStop(1, '#04070d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Faint optical bench coordinate grid right of rail
  const railW = W > 820 ? 344 : 0;
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 178, 224, 0.055)';
  ctx.lineWidth = 1;
  for (let x = railW; x < W; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 56) {
    ctx.beginPath();
    ctx.moveTo(railW, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Layout: generously large reconstructed plate in upper right + tilted glowing ring-plane below
  const availW = W - railW - 76;
  const plateW = Math.min(availW * 0.86, Math.max(380, H * 0.94), 680);
  const plateH = plateW * 0.625;
  const plateX = railW + (W - railW - plateW) * 0.5;
  const plateY = Math.max(34, H * 0.055);

  const ringCx = plateX + plateW * 0.5;
  const ringRx = Math.min(plateW * 0.56, (W - railW) * 0.42);
  const ringRy = Math.min(ringRx * 0.255, Math.max(58, (H - (plateY + plateH)) * 0.36));
  const ringCy = Math.min(H - ringRy - 32, plateY + plateH + ringRy + 38);

  // Projection cone & beams rising from glowing frequency ring into plate frame
  drawProjectionBeams(ringCx, ringCy, ringRx, ringRy, cutoffNorm, plateX, plateY, plateW, plateH);

  // Tilted 3D perspective glowing ring-plane of real 2D FFT spectrum
  drawRingPlane(p, ringCx, ringCy, ringRx, ringRy, cutoffNorm, bandPos);

  // Reconstructed photographic plate
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#0c121d';
  ctx.fillRect(plateX - 8, plateY - 8, plateW + 16, plateH + 16);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(plateX, plateY, plateW, plateH);
  ctx.clip();

  if (ready && bandCanvases.length === RING_COUNT) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bandCanvases[loIdx], plateX, plateY, plateW, plateH);
    if (hiIdx !== loIdx && frac > 0.01) {
      ctx.globalAlpha = frac;
      ctx.drawImage(bandCanvases[hiIdx], plateX, plateY, plateW, plateH);
      ctx.globalAlpha = 1;
    }
    // Cross-fade into razor-sharp original high-resolution plate as outer Nyquist band joins
    const hiResBlend = smoothstep(0.76, 1.0, p);
    if (hiResBlend > 0.01 && srcImg) {
      ctx.globalAlpha = hiResBlend;
      ctx.drawImage(srcImg, plateX, plateY, plateW, plateH);
      ctx.globalAlpha = 1;
    }
  } else if (srcImg) {
    ctx.drawImage(srcImg, plateX, plateY, plateW, plateH);
  }
  ctx.restore();

  // Crisp precision frame outline + corner optical reticles
  ctx.strokeStyle = p > 0.78 ? 'rgba(255, 162, 108, 0.62)' : 'rgba(92, 224, 255, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(plateX - 0.5, plateY - 0.5, plateW + 1, plateH + 1);

  const tick = 14;
  const corners = [
    [plateX - 8, plateY - 8, 1, 1],
    [plateX + plateW + 8, plateY - 8, -1, 1],
    [plateX - 8, plateY + plateH + 8, 1, -1],
    [plateX + plateW + 8, plateY + plateH + 8, -1, -1],
  ];
  ctx.strokeStyle = 'rgba(238, 244, 250, 0.8)';
  ctx.lineWidth = 1.8;
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * tick, cy);
    ctx.stroke();
  }

  // Subtle plate top-right chip indicating active synthesis band
  const chipTxt = p < 0.14 ? 'LOW-PASS · DC CORE' : p > 0.88 ? 'FULL SPECTRUM · SHARP' : `RING ${bandDisplay} · f ≤ ${cutoffNorm.toFixed(2)} fₙ`;
  ctx.save();
  ctx.font = '600 10px "Inter Var", sans-serif';
  const tw = ctx.measureText(chipTxt).width + 18;
  const chX = plateX + plateW - tw - 10;
  const chY = plateY + 10;
  ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
  ctx.strokeStyle = p > 0.78 ? 'rgba(255, 148, 84, 0.6)' : 'rgba(56, 219, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(chX, chY, tw, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#eef4fa';
  ctx.textBaseline = 'middle';
  ctx.fillText(chipTxt, chX + 9, chY + 11.5);
  ctx.restore();
}

const proxy = { p: 0 };

srcImg = new Image();
srcImg.onload = () => {
  buildFourierBank(srcImg);
  render(proxy.p);
};
srcImg.src = '/assets/abstract-07.jpg';

resize();
window.addEventListener('resize', resize);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
  render(0);
}
