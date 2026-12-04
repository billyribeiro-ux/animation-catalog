/**
 * Spectral ridge lines with hidden-line occlusion. Rows are drawn back to front; before a
 * row is stroked, the area under it is filled with the background colour, so nearer ridges
 * cut the ones behind them. Every ridge is a smooth noise field — three sines with random
 * frequencies, phases and drift speeds under a centred Gaussian envelope — sampled along x
 * and evolved in time as a pure function of the frame timestamp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 36; // ridge lines stacked from back to front
const COLS = 150; // samples along one ridge
const PEAK = 1.25; // peak height as a share of the local row gap
const DRIFT = 0.9; // global speed of the noise field
const INK = '#f2efe6';
const BG = '#0a0a0c';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
let seed = 19790615;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const OCTAVES = 3;
const OCT_AMP = [0.55, 0.3, 0.15];
const OCT_F = new Float32Array(ROWS * OCTAVES);
const OCT_P = new Float32Array(ROWS * OCTAVES);
const OCT_S = new Float32Array(ROWS * OCTAVES);
const ENV_C = new Float32Array(ROWS);
const ENV_W = new Float32Array(ROWS);
const ENV_A = new Float32Array(ROWS);
for (let r = 0; r < ROWS; r++) {
  for (let o = 0; o < OCTAVES; o++) {
    const i = r * OCTAVES + o;
    OCT_F[i] = TAU * (2 + rand() * 3) * (o + 1) * (o + 1) * 0.55;
    OCT_P[i] = rand() * TAU;
    OCT_S[i] = (0.4 + rand() * 0.7 + o * 0.3) * DRIFT * (rand() < 0.5 ? 1 : -1);
  }
  ENV_C[r] = 0.28 + rand() * 0.44;
  ENV_W[r] = 0.1 + rand() * 0.14;
  ENV_A[r] = 0.35 + rand() * 0.3;
}

const ys = new Float32Array(COLS + 1);
const rowY = new Float32Array(ROWS);
const rowGap = new Float32Array(ROWS);
const rowAmp = new Float32Array(ROWS);
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let x0 = 0;
let span = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  x0 = W * 0.12;
  span = W * 0.76;
  const top = H * 0.36;
  const region = H * 0.52;
  let weightSum = 0;
  for (let r = 0; r < ROWS; r++) weightSum += 0.72 + (0.6 * r) / (ROWS - 1);
  let acc = top;
  for (let r = 0; r < ROWS; r++) {
    rowY[r] = acc;
    const gapR = ((0.72 + (0.6 * r) / (ROWS - 1)) / weightSum) * region;
    rowGap[r] = gapR;
    rowAmp[r] = gapR * PEAK;
    acc += gapR;
  }
}

function ridge(u, r, t) {
  let env = Math.exp(-(((u - 0.5) / 0.3) ** 2));
  env += ENV_A[r] * Math.exp(-(((u - ENV_C[r]) / ENV_W[r]) ** 2));
  let v = 0;
  for (let o = 0; o < OCTAVES; o++) {
    const i = r * OCTAVES + o;
    v += OCT_AMP[o] * Math.sin(u * OCT_F[i] + OCT_P[i] + t * OCT_S[i]);
  }
  return v * env;
}

function frame(now) {
  const t = now / 1000;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      ys[c] = rowY[r] - rowAmp[r] * ridge(c / COLS, r, t);
    }
    // hidden-line occlusion: fill under this ridge, past the next baseline
    const skirt = rowY[r] + rowGap[r] * 0.96 + 2;
    ctx.beginPath();
    ctx.moveTo(x0, ys[0]);
    for (let c = 1; c <= COLS; c++) ctx.lineTo(x0 + (span * c) / COLS, ys[c]);
    ctx.lineTo(x0 + span, skirt);
    ctx.lineTo(x0, skirt);
    ctx.closePath();
    ctx.fillStyle = BG;
    ctx.fill();
    // the line itself
    ctx.beginPath();
    ctx.moveTo(x0, ys[0]);
    for (let c = 1; c <= COLS; c++) ctx.lineTo(x0 + (span * c) / COLS, ys[c]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
