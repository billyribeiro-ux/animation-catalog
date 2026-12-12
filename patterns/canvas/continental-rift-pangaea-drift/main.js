/**
 * Continental rift, Pangaea drift. Two lobed landmasses share one centroid at scroll 0
 * and read as a single engraved Pangaea; scroll drives them apart along a shared drift
 * vector while a mid-ocean ridge lights up in the widening seam, bathymetric stripes
 * spreads symmetrically from it, and fault scarps flare rust at mid-rift. Labels track
 * their masses and a geological clock runs down. Pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 12;
const DRIFT = 0.44; // fraction of the chart width the coasts travel apart
const SPLIT = [0.55, 0.45]; // share of the drift taken by each mass
const RIFT_AT = 0.07; // scroll progress where the seam begins to open
const RIFT_DONE = 0.34; // scroll progress where the ridge is fully alight
const MA0 = 252; // millions of years ago at scroll 0
const MA1 = 66; // millions of years ago at scroll 100
const LANDS = [
  {
    name: 'LAURASIA',
    cx: 0.53, cy: 0.4, rx: 0.1235, ry: 0.1495,
    sx: 0, sy: -1.2,
    lobes: [[3, 0.2], [5, 0.11], [9, 0.055]],
    ph: [0.8, 2.1, 4.4],
  },
  {
    name: 'GONDWANA',
    cx: 0.61, cy: 0.63, rx: 0.117, ry: 0.1365,
    sx: 0.54, sy: 0.2,
    lobes: [[4, 0.18], [7, 0.1], [11, 0.05]],
    ph: [2.6, 5.0, 1.2],
  },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const maEl = document.querySelector('[data-ma]');
const eraEl = document.querySelector('[data-era]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let mottle = [];
let stipple = [];
let stain = null;
let sheen = null;

let seedN = SEED;
const rnd = () => {
  seedN = (seedN * 16807) % 2147483647;
  return seedN / 2147483647;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

function buildStatics() {
  seedN = SEED;
  mottle = [];
  for (let i = 0; i < 26; i++) mottle.push([rnd(), rnd(), 50 + rnd() * 130]);
  stipple = [];
  for (let i = 0; i < 90; i++) stipple.push([rnd(), rnd()]);
  for (const land of LANDS) {
    land.hills = [];
    let guard = 0;
    while (land.hills.length < 24 && guard++ < 200) {
      const u = rnd() * 2 - 1;
      const v = rnd() * 2 - 1;
      if (u * u + v * v < 0.72) land.hills.push([u, v]);
    }
  }
}

function makeSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function blit(sprite, x, y, r, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

function traceBlob(land, cx, cy, s) {
  ctx.beginPath();
  const N = 72;
  for (let k = 0; k <= N; k++) {
    const th = (k / N) * Math.PI * 2;
    let f = 1;
    for (let i = 0; i < land.lobes.length; i++) {
      f += land.lobes[i][1] * Math.sin(land.lobes[i][0] * th + land.ph[i]);
    }
    const x = cx + Math.cos(th) * land.rx * W * s * f;
    const y = cy + Math.sin(th) * land.ry * H * s * f;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function label(text, x, y, px, alpha, face, family, spacing) {
  if (alpha <= 0.02) return;
  ctx.font = `${face} ${px}px ${family}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillStyle = `rgba(66,50,28,${alpha})`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function eraName(ma) {
  if (ma > 250) return 'latest Permian';
  if (ma > 201) return 'Triassic';
  if (ma > 145) return 'Jurassic';
  return 'Cretaceous';
}

function render(p) {
  const ease = smooth(p);
  const sep = ease * DRIFT * W;
  const seamOpen = smooth((p - RIFT_AT) / (RIFT_DONE - RIFT_AT));
  const faultA = seamOpen * clamp01(1 - (p - 0.55) / 0.35) * 0.7;
  ctx.fillStyle = '#eae0c6';
  ctx.fillRect(0, 0, W, H);
  for (const [mx, my, mr] of mottle) blit(stain, mx * W, my * H, mr, 0.09);
  for (const [sx, sy] of stipple) {
    ctx.fillStyle = 'rgba(96,76,44,0.08)';
    ctx.fillRect(sx * W, sy * H, 1.6, 1.6);
  }
  ctx.strokeStyle = 'rgba(90,70,40,0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 7; i++) {
    ctx.moveTo((i / 7) * W, 0);
    ctx.lineTo((i / 7) * W, H);
  }
  for (let j = 1; j < 4; j++) {
    ctx.moveTo(0, (j / 4) * H);
    ctx.lineTo(W, (j / 4) * H);
  }
  ctx.stroke();
  // landmass centres and the seam between them
  const cxA = (LANDS[0].cx + LANDS[0].sx * ease * DRIFT) * W;
  const cyA = (LANDS[0].cy + LANDS[0].sy * ease * 0.06) * H;
  const cxB = (LANDS[1].cx + LANDS[1].sx * ease * DRIFT) * W;
  const cyB = (LANDS[1].cy + LANDS[1].sy * ease * 0.06) * H;
  const aRight = cxA + LANDS[0].rx * W;
  const bLeft = cxB - LANDS[1].rx * W;
  const ridgeX = (aRight + bLeft) / 2;
  // bathymetric stripes, symmetric about the ridge, revealed as the seam opens
  const bw = W * 0.02;
  for (let k = 1; k <= 15; k++) {
    const a = 0.11 * (1 - k / 16) * seamOpen;
    ctx.fillStyle = k % 2 ? `rgba(196,170,120,${a})` : `rgba(240,232,210,${a})`;
    ctx.fillRect(ridgeX + k * bw, 0, bw, H);
    ctx.fillRect(ridgeX - (k + 1) * bw, 0, bw, H);
  }
  // the ridge itself, alight
  if (seamOpen > 0.02) {
    const passes = [[16, 0.13, 'rgba(217,154,78,1)'], [7, 0.28, 'rgba(232,174,98,1)'], [2.4, 0.9, 'rgba(255,233,191,1)']];
    for (const [lw, al, col] of passes) {
      ctx.beginPath();
      for (let y = 0; y <= H + 24; y += 24) {
        const x = ridgeX + Math.sin(y * 0.012 + p * 3) * 10 + Math.sin(y * 0.05 + 1.7) * 4;
        if (y) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = col;
      ctx.globalAlpha = seamOpen * al;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#b9743a';
    ctx.globalAlpha = seamOpen * 0.8;
    for (let k = 0; k < 12; k++) {
      const y = ((k * 89) % H);
      ctx.beginPath();
      ctx.arc(ridgeX + Math.sin(y * 0.012 + p * 3) * 10, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // landmasses, engraved
  const positions = [[cxA, cyA], [cxB, cyB]];
  for (let li = 0; li < LANDS.length; li++) {
    const land = LANDS[li];
    const cx = positions[li][0];
    const cy = positions[li][1];
    const coastInk = 0.3 + 0.6 * ease;
    traceBlob(land, cx, cy, 1);
    ctx.fillStyle = '#d3bf97';
    ctx.fill();
    ctx.save();
    traceBlob(land, cx, cy, 1);
    ctx.clip();
    ctx.strokeStyle = 'rgba(96,76,44,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const x0 = cx - land.rx * W * 1.3;
    const x1 = cx + land.rx * W * 1.3;
    const y0 = cy - land.ry * H * 1.4;
    const y1 = cy + land.ry * H * 1.4;
    for (let x = x0; x < x1; x += 9) {
      ctx.moveTo(x, y1);
      ctx.lineTo(x + (y1 - y0), y0);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(80,60,32,0.28)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const [u, v] of land.hills) {
      const hx = cx + u * land.rx * W * 0.85;
      const hy = cy + v * land.ry * H * 0.85;
      ctx.moveTo(hx - 4, hy + 2);
      ctx.lineTo(hx, hy - 3);
      ctx.lineTo(hx + 4, hy + 2);
    }
    ctx.stroke();
    ctx.restore();
    if (faultA > 0.02) {
      traceBlob(land, cx, cy, 1);
      ctx.strokeStyle = `rgba(154,64,28,${faultA})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    traceBlob(land, cx, cy, 0.94);
    ctx.strokeStyle = `rgba(67,51,29,${coastInk * 0.4})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    traceBlob(land, cx, cy, 1);
    ctx.strokeStyle = `rgba(64,48,26,${coastInk})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  // chart furniture: double frame and a scale bar
  ctx.strokeStyle = 'rgba(66,50,28,0.55)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(12.5, 12.5, W - 25, H - 25);
  ctx.strokeStyle = 'rgba(66,50,28,0.32)';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(20.5, 20.5, W - 41, H - 41);
  ctx.strokeStyle = 'rgba(66,50,28,0.6)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(W - 260, H - 46);
  ctx.lineTo(W - 100, H - 46);
  ctx.moveTo(W - 260, H - 52);
  ctx.lineTo(W - 260, H - 40);
  ctx.moveTo(W - 100, H - 52);
  ctx.lineTo(W - 100, H - 40);
  ctx.stroke();
  label('500 KM', W - 180, H - 60, 11, 0.7, '600', '"Mona Sans Var", sans-serif', 2);
  // labels
  const pangaeaA = smooth((0.16 - seamOpen) / 0.16);
  label('PANGAEA', (cxA + cxB) / 2, (cyA + cyB) / 2, W * 0.02, pangaeaA * 0.85, '600', '"Mona Sans Var", sans-serif', W * 0.0064);
  const landA = smooth((seamOpen - 0.25) / 0.3) * 0.8;
  label(LANDS[0].name, cxA, cyA - LANDS[0].ry * H * 0.35, W * 0.016, landA, '600', '"Mona Sans Var", sans-serif', W * 0.0042);
  label(LANDS[1].name, cxB, cyB + LANDS[1].ry * H * 0.1, W * 0.016, landA, '600', '"Mona Sans Var", sans-serif', W * 0.0042);
  label('TETHYS', ridgeX - W * 0.07, H * 0.52, W * 0.014, smooth((p - 0.5) / 0.25) * 0.8, 'italic 400', '"Lora Var", serif', W * 0.0056);
  // readouts
  const ma = Math.round(MA0 + (MA1 - MA0) * p);
  maEl.textContent = String(ma);
  eraEl.textContent = eraName(ma);
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${p})`;
}

function frame() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  render(clamp01(window.scrollY / max));
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
buildStatics();
stain = makeSprite(256, [[0, 'rgba(150,120,70,0.5)'], [1, 'rgba(150,120,70,0)']]);
sheen = makeSprite(256, [[0, 'rgba(255,248,230,0.4)'], [1, 'rgba(255,248,230,0)']]);
Promise.race([
  Promise.all([
    document.fonts.load('600 26px "Mona Sans Var"'),
    document.fonts.load('italic 400 18px "Lora Var"'),
  ]),
  new Promise((res) => setTimeout(res, 900)),
]).then(() => requestAnimationFrame(frame));
