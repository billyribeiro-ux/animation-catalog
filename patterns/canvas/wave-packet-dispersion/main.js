/**
 * Wave packet dispersion on a 1D infinite potential well.
 *
 * The initial Gaussian packet is projected once onto N_MODES Dirichlet sine eigenstates.
 * Each frame evaluates the exact unitary time evolution psi(x, t) = sum c_n sin(n pi x) exp(-i E_n t),
 * producing physical dispersion, crisp boundary reflections and interference ripples with zero drift.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N_MODES = 64; // sine eigenstates in the spectral basis
const SAMPLES = 240; // spatial grid points along the rail
const INIT_X = 0.24; // starting centroid along [0, 1]
const INIT_SIGMA = 0.052; // initial Gaussian width
const MOMENTUM = 36; // initial wavenumber k0 (controls group velocity)
const TIME_SCALE = 0.0052; // dimensionless hbar/(2m) speed factor
const CYCLE = 11.5; // seconds before smoothly refocusing a fresh packet
const PALETTE = {
  bg: '#f4f1e8',
  grid: 'rgba(22, 24, 32, 0.065)',
  rail: '#161820',
  wall: '#161820',
  probFill: 'rgba(29, 78, 216, 0.16)',
  probStroke: '#1d4ed8',
  real: '#1e3a8a',
  imag: '#c2410c',
  marker: '#c2410c',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const posOut = document.querySelector('[data-pos]');
const spreadOut = document.querySelector('[data-spread]');
const k0Out = document.querySelector('[data-k0]');
k0Out.textContent = `${MOMENTUM.toFixed(1)} π`;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Precompute spatial basis sin(n * pi * x) and eigenstate coefficients c_n.
const basis = new Float32Array(N_MODES * SAMPLES);
const coefRe = new Float32Array(N_MODES);
const coefIm = new Float32Array(N_MODES);
const omega = new Float32Array(N_MODES);

const dx = 1 / (SAMPLES - 1);
const invTwoSigmaSq = 1 / (2 * INIT_SIGMA * INIT_SIGMA);

for (let n = 0; n < N_MODES; n++) {
  const mode = n + 1;
  omega[n] = mode * mode * Math.PI * Math.PI * TIME_SCALE;
  let sumRe = 0;
  let sumIm = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const x = i * dx;
    const s = Math.sin(mode * Math.PI * x);
    basis[n * SAMPLES + i] = s;
    const d = x - INIT_X;
    const env = Math.exp(-(d * d) * invTwoSigmaSq);
    const phase = MOMENTUM * Math.PI * d;
    sumRe += env * Math.cos(phase) * s * dx * 2;
    sumIm += env * Math.sin(phase) * s * dx * 2;
  }
  coefRe[n] = sumRe;
  coefIm[n] = sumIm;
}

// Normalize total probability so max amplitude stays well framed.
let normSq = 0;
for (let n = 0; n < N_MODES; n++) {
  normSq += coefRe[n] * coefRe[n] + coefIm[n] * coefIm[n];
}
const invNorm = 1 / Math.sqrt(normSq || 1);
for (let n = 0; n < N_MODES; n++) {
  coefRe[n] *= invNorm;
  coefIm[n] *= invNorm;
}

const psiRe = new Float32Array(SAMPLES);
const psiIm = new Float32Array(SAMPLES);
const prob = new Float32Array(SAMPLES);
const modeCos = new Float32Array(N_MODES);
const modeSin = new Float32Array(N_MODES);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const t = (now + 0.35) % CYCLE;
  const fade = t > CYCLE - 0.6 ? (CYCLE - t) / 0.6 : t < 0.25 ? t / 0.25 : 1;

  for (let n = 0; n < N_MODES; n++) {
    const ang = omega[n] * t;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    modeCos[n] = coefRe[n] * c + coefIm[n] * s;
    modeSin[n] = coefIm[n] * c - coefRe[n] * s;
  }

  let meanX = 0;
  let meanX2 = 0;
  let totalP = 0;
  for (let i = 0; i < SAMPLES; i++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N_MODES; n++) {
      const b = basis[n * SAMPLES + i];
      re += modeCos[n] * b;
      im += modeSin[n] * b;
    }
    psiRe[i] = re;
    psiIm[i] = im;
    const p = re * re + im * im;
    prob[i] = p;
    const x = i * dx;
    totalP += p;
    meanX += p * x;
    meanX2 += p * x * x;
  }
  meanX /= totalP || 1;
  const variance = Math.max(0, meanX2 / (totalP || 1) - meanX * meanX);
  const spread = Math.sqrt(variance);

  posOut.textContent = `${meanX.toFixed(2)} L`;
  spreadOut.textContent = `${spread.toFixed(3)} L`;

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  const railLeft = width * 0.06;
  const railRight = width * 0.94;
  const railW = railRight - railLeft;
  const railY = height * 0.69;
  const ampH = height * 0.19;
  const probH = height * 0.29;
  const wallTop = height * 0.39;
  const wallBottom = height * 0.87;

  // Fine engineering graph grid.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const cols = 20;
  for (let i = 0; i <= cols; i++) {
    const gx = Math.round(railLeft + (railW * i) / cols) + 0.5;
    ctx.moveTo(gx, wallTop);
    ctx.lineTo(gx, wallBottom);
  }
  const rows = 8;
  for (let j = 0; j <= rows; j++) {
    const gy = Math.round(wallTop + ((wallBottom - wallTop) * j) / rows) + 0.5;
    ctx.moveTo(railLeft, gy);
    ctx.lineTo(railRight, gy);
  }
  ctx.stroke();

  // Reflecting potential barriers at x = 0 and x = L.
  ctx.strokeStyle = PALETTE.wall;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(railLeft, wallTop);
  ctx.lineTo(railLeft, wallBottom);
  ctx.moveTo(railRight, wallTop);
  ctx.lineTo(railRight, wallBottom);
  ctx.stroke();

  // Diagonal hatch marks outside barriers.
  ctx.strokeStyle = 'rgba(22, 24, 32, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = wallTop + 8; y < wallBottom; y += 14) {
    ctx.moveTo(railLeft - 10, y + 8);
    ctx.lineTo(railLeft, y);
    ctx.moveTo(railRight, y + 8);
    ctx.lineTo(railRight + 10, y);
  }
  ctx.stroke();

  // Baseline 1D rail with tick marks.
  ctx.strokeStyle = PALETTE.rail;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(railLeft, railY);
  ctx.lineTo(railRight, railY);
  for (let i = 0; i <= 10; i++) {
    const tx = railLeft + (railW * i) / 10;
    ctx.moveTo(tx, railY - 4);
    ctx.lineTo(tx, railY + 4);
  }
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = fade;

  // Probability density |psi(x, t)|^2 filled envelope above rail.
  ctx.beginPath();
  ctx.moveTo(railLeft, railY);
  for (let i = 0; i < SAMPLES; i++) {
    const px = railLeft + i * dx * railW;
    const py = railY - Math.min(probH * 1.15, prob[i] * probH * 0.22);
    ctx.lineTo(px, py);
  }
  ctx.lineTo(railRight, railY);
  ctx.closePath();
  ctx.fillStyle = PALETTE.probFill;
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < SAMPLES; i++) {
    const px = railLeft + i * dx * railW;
    const py = railY - Math.min(probH * 1.15, prob[i] * probH * 0.22);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = PALETTE.probStroke;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Imaginary component Im(psi).
  ctx.beginPath();
  for (let i = 0; i < SAMPLES; i++) {
    const px = railLeft + i * dx * railW;
    const py = railY - psiIm[i] * ampH * 0.34;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = PALETTE.imag;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Real component Re(psi).
  ctx.beginPath();
  for (let i = 0; i < SAMPLES; i++) {
    const px = railLeft + i * dx * railW;
    const py = railY - psiRe[i] * ampH * 0.34;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = PALETTE.real;
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // Centroid marker and spread bracket on the rail.
  const cx = railLeft + meanX * railW;
  const sw = Math.max(8, spread * railW);
  const bracketY = wallBottom - 16;
  ctx.strokeStyle = PALETTE.marker;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - sw, bracketY);
  ctx.lineTo(cx + sw, bracketY);
  ctx.moveTo(cx - sw, bracketY - 5);
  ctx.lineTo(cx - sw, bracketY + 5);
  ctx.moveTo(cx + sw, bracketY - 5);
  ctx.lineTo(cx + sw, bracketY + 5);
  ctx.stroke();

  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(cx, wallTop);
  ctx.lineTo(cx, bracketY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = PALETTE.marker;
  ctx.beginPath();
  ctx.arc(cx, railY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
