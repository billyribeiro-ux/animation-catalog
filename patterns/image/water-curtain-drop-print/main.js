/**
 * Water curtain drop print. A fountain wall prints a photograph in falling water. Every
 * drop on the page is a pure function of the clock: nozzles release trains of drops that
 * fall under gravity, and each drop is backlit by the photograph's luminance at the band it
 * crosses. The picture scans downward as the cascade fills, holds at full tone, then thins
 * to a scattering tail once the pump stops, and the cycle loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.6; // seconds for the full print cycle
const SPOOL = 0.18; // seconds of stagger between nozzle start times
const DROP_GAP = 0.173; // seconds between drops in one nozzle's train
const FALL_V = 75; // drop launch speed, px/s at 720 tall
const FALL_G = 16; // gravity on the falls, px/s² at 720 tall
const PUMP_STOP = 4.2; // moment the pump stops releasing new drops
const WIND = 0.5; // seconds the pump takes to wind down
const SPLASH_T = 0.45; // seconds a splash lives at the pool
// ---------------------------------------------------------------------------------------------

const ss = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, u) => a + (b - a) * u;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 12.9898) * 43758.5453);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('.copy');
const chip = document.querySelector('[data-chip]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const G = {};
let W = 1;
let H = 1;
let grid = [];
let stars = [];

// The photograph as an analytic luminance field over the curtain (u, v in 0..1):
// a full moon over ridged mountains and a lake, its glint running down the water.
function lumAt(u, v) {
  const HOR = 0.62;
  const MX = 0.7;
  const MY = 0.26;
  const MR = 0.085;
  let L;
  if (v < HOR) {
    L = 0.07 + 0.3 * Math.pow(v / HOR, 1.9);
    L += 0.16 * Math.exp(-Math.pow((v - 0.34) / 0.03, 2)) * (0.55 + 0.45 * Math.sin(u * 34 + 1.3));
    L += 0.12 * Math.exp(-Math.pow((v - 0.47) / 0.024, 2)) * (0.55 + 0.45 * Math.sin(u * 22 + 4.1));
    const d = Math.hypot((u - MX) * 1.9, v - MY);
    if (d < MR) L = 1;
    else L += 0.5 * Math.exp(-Math.pow((d - MR) / 0.055, 2));
  } else {
    L = 0.3 - 0.16 * ((v - HOR) / (1 - HOR));
    if (v < HOR + 0.05) L *= 0.6;
    const gu = Math.abs(u - MX) - 0.016 * Math.sin(v * 42);
    if (gu < 0.035) L = Math.min(1, 0.55 + 0.3 * Math.abs(Math.sin(v * 68)));
    L *= 0.85 + 0.15 * Math.sin(u * 57 + v * 19);
  }
  const rb = HOR - 0.085 - 0.05 * Math.sin(u * 7 + 0.8) - 0.03 * Math.sin(u * 17 + 2.1);
  const rf = HOR - 0.038 - 0.034 * Math.sin(u * 11 + 2.6);
  if (v > rf) L = 0.05;
  else if (v > rb) L = 0.11;
  return clamp(Math.pow(clamp(L, 0, 1), 0.9), 0, 1);
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cb = copy.getBoundingClientRect();
  G.headY = Math.max(cb.bottom + 26, H * 0.42);
  G.poolY = H - Math.max(26, H * 0.048);
  G.cX0 = W * 0.035;
  G.cX1 = Math.min(W * 0.965 - 94, W - 130);
  G.cTop = G.headY + 22;
  G.cBot = G.poolY - 6;
  G.curtH = Math.max(60, G.cBot - G.cTop);
  G.cols = clamp(Math.round((G.cX1 - G.cX0) / 13), 24, 120);
  G.colW = (G.cX1 - G.cX0) / G.cols;
  G.rows = clamp(Math.round(G.curtH / 12), 10, 44);
  grid = [];
  for (let c = 0; c < G.cols; c++) {
    const col = [];
    for (let r = 0; r < G.rows; r++) {
      let L = lumAt((c + 0.5) / G.cols, (r + 0.5) / G.rows);
      L *= 0.9 + 0.2 * hash(c * 7.13 + r * 3.71);
      col.push(clamp(L, 0, 1));
    }
    grid.push(col);
  }
  stars = [];
  for (let i = 0; i < 26; i++) {
    stars.push([hash(i * 3.3 + 1) * W, hash(i * 7.7 + 2) * G.headY * 0.8, 0.12 + 0.2 * hash(i * 5.1 + 3)]);
  }
  const k = G.curtH / 330;
  G.v = FALL_V * k;
  G.g = FALL_G * k;
  G.fallT = (-G.v + Math.sqrt(G.v * G.v + 2 * G.g * G.curtH)) / G.g;
}

function pumpFrac(t) {
  return ss(t / 0.45) * (1 - ss((t - PUMP_STOP) / WIND));
}

function nozzleX(c) {
  return G.cX0 + (c + 0.5) * G.colW + (hash(c * 11.7) - 0.5) * 2.6;
}

function drawBackdrop() {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#04070b');
  bg.addColorStop(1, '#081019');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  stars.forEach(([x, y, a]) => {
    ctx.fillStyle = 'rgba(214, 235, 255, ' + a.toFixed(3) + ')';
    ctx.fillRect(x, y, 1.4, 1.4);
  });
  // Backlight rising off the pool behind the curtain.
  [0.22, 0.52, 0.82].forEach((fx, i) => {
    const x = W * fx;
    const g = ctx.createLinearGradient(0, G.poolY, 0, G.headY + 20);
    g.addColorStop(0, 'rgba(96, 210, 240, ' + (0.1 - i * 0.02).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(96, 210, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 55, G.poolY);
    ctx.lineTo(x - 150, G.headY + 20);
    ctx.lineTo(x + 150, G.headY + 20);
    ctx.lineTo(x + 55, G.poolY);
    ctx.closePath();
    ctx.fill();
  });
}

function drawHeader(t) {
  const pf = pumpFrac(t);
  const bx = G.cX1 + 6;
  const bw = Math.min(84, W - bx - 12);
  // Pipe
  const pg = ctx.createLinearGradient(0, G.headY, 0, G.headY + 13);
  pg.addColorStop(0, '#2e3a46');
  pg.addColorStop(0.5, '#1a242e');
  pg.addColorStop(1, '#101820');
  ctx.fillStyle = pg;
  ctx.fillRect(G.cX0 - 12, G.headY, bx - (G.cX0 - 12), 13);
  ctx.fillStyle = 'rgba(140, 230, 250, 0.28)';
  ctx.fillRect(G.cX0 - 12, G.headY + 12, bx - (G.cX0 - 12), 1);
  // Nozzles
  for (let c = 0; c < G.cols; c++) {
    const x = nozzleX(c);
    ctx.fillStyle = '#23303a';
    ctx.fillRect(x - 1.5, G.headY + 13, 3, 5);
    const on = t > SPOOL * hash(c + 1) && t <= PUMP_STOP && pf > 0.03;
    if (on) {
      ctx.fillStyle = 'rgba(120, 220, 245, ' + (0.16 * pf).toFixed(3) + ')';
      ctx.fillRect(x - 3, G.headY + 14, 6, 8);
      ctx.fillStyle = 'rgba(207, 246, 255, ' + (0.4 + 0.5 * pf).toFixed(3) + ')';
      ctx.fillRect(x - 1.2, G.headY + 16, 2.4, 3.4);
    }
  }
  // Pump housing with a pressure dial driven by the same pump fraction as the chip.
  const hg = ctx.createLinearGradient(0, G.headY - 8, 0, G.headY + 66);
  hg.addColorStop(0, '#1b232c');
  hg.addColorStop(1, '#121920');
  ctx.beginPath();
  ctx.roundRect(bx, G.headY - 8, bw, 74, 6);
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const dcx = bx + bw / 2;
  const dcy = G.headY + 24;
  ctx.beginPath();
  ctx.arc(dcx, dcy, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#0d141b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 227, 245, 0.25)';
  ctx.stroke();
  for (let i = 0; i <= 4; i++) {
    const a = lerp((-150 + i * 45) * Math.PI) ;
    const ang = ((-150 + i * 45) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(dcx + Math.cos(ang) * 11, dcy + Math.sin(ang) * 11);
    ctx.lineTo(dcx + Math.cos(ang) * 13.5, dcy + Math.sin(ang) * 13.5);
    ctx.strokeStyle = 'rgba(143, 227, 245, 0.35)';
    ctx.stroke();
  }
  const na = lerp(-150, 30, pf) * (Math.PI / 180);
  ctx.strokeStyle = '#8fe3f5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dcx, dcy);
  ctx.lineTo(dcx + Math.cos(na) * 12, dcy + Math.sin(na) * 12);
  ctx.stroke();
  ctx.fillStyle = '#8fe3f5';
  ctx.beginPath();
  ctx.arc(dcx, dcy, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(143, 227, 245, ' + (0.15 + 0.75 * pf).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(bx + 11, G.headY + 2, 3, 0, Math.PI * 2);
  ctx.fill();
  if (!narrowLayout()) {
    ctx.fillStyle = '#5f7482';
    ctx.font = '600 8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PUMP', dcx, G.headY + 56);
    ctx.textAlign = 'left';
  }
}

function narrowLayout() {
  return W < 700;
}

function drawPool(t) {
  const g = ctx.createLinearGradient(0, G.poolY, 0, H);
  g.addColorStop(0, '#061019');
  g.addColorStop(1, '#030609');
  ctx.fillStyle = g;
  ctx.fillRect(0, G.poolY, W, H - G.poolY);
  ctx.fillStyle = 'rgba(126, 224, 246, 0.3)';
  ctx.fillRect(0, G.poolY, W, 1);
  for (let i = 0; i < 10; i++) {
    const x = fract(i * 0.13 + 0.04 * Math.sin(t * 0.8 + i * 2.1)) * W;
    ctx.fillStyle = 'rgba(126, 224, 246, ' + (0.04 + 0.04 * hash(i)).toFixed(3) + ')';
    ctx.fillRect(x, G.poolY + 5 + (i % 4) * 6, 30 + 30 * hash(i * 3), 1);
  }
}

function drawDrop(x, y, L) {
  const wd = 1.4 + 2.6 * L;
  if (L > 0.5) {
    ctx.fillStyle = 'rgba(120, 220, 245, ' + (0.1 * L).toFixed(3) + ')';
    ctx.fillRect(x - 3.5, y - 6.5, 7, 13);
  }
  const cr = Math.round(lerp(96, 235, L));
  const cg = Math.round(lerp(190, 246, L));
  const cb = Math.round(lerp(226, 255, L));
  ctx.fillStyle = 'rgba(' + cr + ',' + cg + ',' + cb + ',' + (0.18 + 0.8 * L).toFixed(3) + ')';
  ctx.fillRect(x - wd / 2, y - 4.5, wd, 9);
  if (L > 0.55) {
    ctx.fillStyle = 'rgba(255, 255, 255, ' + ((L - 0.55) * 1.2).toFixed(3) + ')';
    ctx.fillRect(x - wd * 0.22, y - 3.5, Math.max(1, wd * 0.44), 7);
  }
}

function drawSplash(x, py, pt, L) {
  const u = pt / SPLASH_T;
  ctx.strokeStyle = 'rgba(150, 228, 248, ' + (0.3 * (1 - u)).toFixed(3) + ')';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, py + 2, 3 + 24 * u, (3 + 24 * u) * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();
  const dy = 16 * pt - 36 * pt * pt;
  ctx.fillStyle = 'rgba(210, 244, 255, ' + (0.75 * (1 - u)).toFixed(3) + ')';
  ctx.fillRect(x - 3 - 8 * u, py - 2 - dy, 1.6, 2.6);
  ctx.fillRect(x + 3 + 8 * u, py - 2 - dy * 0.8, 1.6, 2.2);
}

function render(t) {
  t = Math.max(0, t % LOOP);
  drawBackdrop();
  drawHeader(t);
  drawPool(t);
  // The print: one falling train per nozzle, each drop lit by the photograph.
  const bandH = G.curtH / G.rows;
  const pf = pumpFrac(t);
  let lit = 0;
  for (let c = 0; c < G.cols; c++) {
    const x = nozzleX(c);
    const oc = SPOOL * hash(c + 1);
    const kMax = Math.floor((Math.min(t, PUMP_STOP) - oc) / DROP_GAP);
    const kMin = Math.max(0, Math.ceil((t - G.fallT - oc) / DROP_GAP));
    for (let k = kMin; k <= kMax; k++) {
      const b = oc + k * DROP_GAP;
      const tau = t - b;
      const y = G.cTop + G.v * tau + 0.5 * G.g * tau * tau;
      if (y >= G.poolY - 1) {
        const pt = t - (b + G.fallT);
        if (pt >= 0 && pt < SPLASH_T) {
          const L = grid[c][G.rows - 1];
          if (L > 0.4) drawSplash(x, G.poolY, pt, L);
        }
        continue;
      }
      if (y < G.cTop - 12) continue;
      const band = clamp(Math.floor((y - G.cTop) / bandH), 0, G.rows - 1);
      const L = grid[c][band];
      if (L < 0.06) continue;
      lit++;
      drawDrop(x, y, L);
    }
  }
  // Corner vignette keeps the night wall reading as a lit stage, not a flat void.
  const v = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.4, W / 2, H * 0.55, Math.max(W, H) * 0.85);
  v.addColorStop(0, 'rgba(2, 4, 7, 0)');
  v.addColorStop(1, 'rgba(2, 4, 7, 0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  const txt =
    'PUMP ' + Math.round(pf * 100) + '% · ' + lit + ' DROPS LIT · FLOW ' +
    (pf * 13.6).toFixed(1) + ' L/MIN';
  if (chip.textContent !== txt) chip.textContent = txt;
}

let t0 = -1;
document.fonts.ready.then(() => {
  requestAnimationFrame(() => {
    t0 = performance.now();
  });
});

function frame() {
  render(t0 < 0 ? -1 : (performance.now() - t0) / 1000);
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
