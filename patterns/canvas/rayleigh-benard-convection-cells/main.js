/**
 * Rayleigh-Bénard convection cells. A cross-section of a shallow fluid layer sits between a
 * cool plate and a heated plate; dye flecks trace the rolls. Every fleck's position is a
 * closed-form function of the clock along an orbit that morphs through three regimes — onset
 * rolls, ordered cells with plumes at alternate seams, and break-up — so the page is
 * frame-rate independent and the gate's captures land on planned stages. Plate temperatures,
 * the ΔT readout and the drawing all come from one heat value.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.8; // seconds per cycle
const ONSET_AT = 2.8; // seconds in when the rolls organise
const ORDER_DUR = 0.7; // seconds the organisation takes
const BREAKUP_AT = 5.6; // seconds in when the drive overpowers the order
const BREAKUP_DUR = 0.85; // seconds the break-up takes
const CELLS = 6; // convection cells across the layer
const FLECKS = 840; // tracer dye flecks
const OMEGA = 1.9; // nominal roll speed, radians per second
const COLD_T = 28.4; // cool plate, degrees C
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SANS = '"Inter Var", Inter, sans-serif';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
};
const lerp = (a, b, u) => a + (b - a) * u;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const regimeEl = document.querySelector('[data-regime]');
const dtEl = document.querySelector('[data-dt]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let U = 1;
let sx0 = 0;
let slabW = 0;
let coldTop = 0;
let barH = 16;
let layerTop = 0;
let layerBot = 0;
let layerH = 1;
let benchTop = 0;
let cellW = 1;
let aw = 1;
let bh = 1;
let cy = 0;
let slabA, slabB, glowGrad, hotGrad, riseCore, riseSheath, sinkGrad;
const RISE = [];
const SINK = [];

// Roll strength over time; its running integral drives every fleck's orbit phase.
function strength(t) {
  if (t < ONSET_AT) return 0.3;
  if (t < ONSET_AT + ORDER_DUR) return 0.3 + (0.7 * (t - ONSET_AT)) / ORDER_DUR;
  if (t < BREAKUP_AT) return 1;
  if (t < BREAKUP_AT + 0.6) return 1 - (0.45 * (t - BREAKUP_AT)) / 0.6;
  return 0.55;
}
const TH = [];
{
  let acc = 0;
  for (let t = 0; t <= LOOP + 0.02; t += 0.02) {
    TH.push(acc);
    acc += strength(t) * 0.02;
  }
}
function thetaAt(t) {
  const f = clamp01(t / LOOP) * (TH.length - 1);
  const i = Math.min(TH.length - 2, Math.floor(f));
  return TH[i] + (TH[i + 1] - TH[i]) * (f - i);
}
// Scale the roll speed so the orbit phase returns to its start exactly on the wrap.
const OMEGA_EFF = (Math.max(1, Math.round((thetaAt(LOOP) * OMEGA) / TAU)) * TAU) / thetaAt(LOOP);

// Heated plate temperature: climbs during onset, holds, overshoots into break-up, then the
// bench cools back to its start so the loop wraps clean.
function hotTemp(t) {
  if (t < ONSET_AT) return 32 + (9.6 * t) / ONSET_AT;
  if (t < BREAKUP_AT) return 41.6;
  if (t < BREAKUP_AT + 1) return 41.6 + 2.6 * smooth(t - BREAKUP_AT);
  return 44.2 - (12.2 * (t - BREAKUP_AT - 1)) / (LOOP - BREAKUP_AT - 1);
}

// Dye fleck constants.
let seed = 23;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const cell = new Uint8Array(FLECKS);
const ru = new Float32Array(FLECKS);
const rv = new Float32Array(FLECKS);
const th0 = new Float32Array(FLECKS);
const jx = new Float32Array(FLECKS);
const jy = new Float32Array(FLECKS);
const ph = new Float32Array(FLECKS);
const js = new Float32Array(FLECKS);
const bucket = new Uint8Array(FLECKS);
const X1 = new Float32Array(FLECKS);
const Y1 = new Float32Array(FLECKS);
const X2 = new Float32Array(FLECKS);
const Y2 = new Float32Array(FLECKS);
for (let i = 0; i < FLECKS; i++) {
  cell[i] = i % CELLS;
  ru[i] = 0.18 + rand() * 0.67;
  rv[i] = 0.18 + rand() * 0.67;
  th0[i] = rand() * TAU;
  jx[i] = (rand() * 2 - 1) * 34;
  jy[i] = (rand() * 2 - 1) * 26;
  ph[i] = rand() * TAU;
  js[i] = 0.88 + rand() * 0.24;
  const r = rand();
  bucket[i] = r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.82 ? 2 : 3;
}
const B_COLOR = ['#f6b269', '#d98a45', '#8fc3ab', '#7c4626'];
const B_WIDTH = [3, 2.6, 2.4, 2.2];

const cxs = new Float32Array(CELLS);

function fleckXY(i, t, X, Y) {
  const k = cell[i];
  const dir = k & 1 ? -1 : 1;
  const th = th0[i] + dir * OMEGA_EFF * thetaAt(t) * js[i];
  // Onset: small lazy loops clustered near the heated plate.
  const ox = cxs[k] + jx[i] + Math.cos(th * 1.3 + ph[i]) * 13;
  const oy = layerBot - 70 * U + jy[i] * U + Math.sin(th) * 26 * U;
  // Ordered: nested ellipses around each roll centre.
  const qx = cxs[k] + Math.cos(th) * aw * ru[i];
  const qy = cy + Math.sin(th) * bh * rv[i];
  const m = smooth((t - ONSET_AT) / (ORDER_DUR + 0.15));
  let x = lerp(ox, qx, m);
  let y = lerp(oy, qy, m);
  if (t > BREAKUP_AT) {
    const bw = smooth((t - BREAKUP_AT) / BREAKUP_DUR);
    const tilt = 0.45 * Math.sin((t * TAU * 3) / LOOP + k * 1.9);
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const rx0 = x - cxs[k];
    const ry0 = y - cy;
    const drx = (rx0 * ct - ry0 * st) * (1 + 0.18 * bw) + 16 * Math.sin((t * TAU * 2) / LOOP + k * 0.7);
    const dry = (rx0 * st + ry0 * ct) * (1 + 0.3 * bw) + 12 * Math.cos((t * TAU * 2) / LOOP + k * 1.3);
    x = lerp(x, cxs[k] + drx, bw);
    y = lerp(y, cy + dry, bw);
  }
  X[i] = x;
  Y[i] = y;
}

function strandPath(seamX, t, phase, ampMul) {
  ctx.beginPath();
  const topY = layerBot - layerH * 0.64;
  for (let s = 0; s <= 10; s++) {
    const yy = layerBot - 4 - (s / 10) * (layerBot - 4 - topY);
    const uu = (layerBot - yy) / layerH;
    const xx = seamX + Math.sin(yy * 0.032 + t * 2.6 + phase) * (3 + 15 * uu) * U * ampMul;
    if (s === 0) ctx.moveTo(xx, yy);
    else ctx.lineTo(xx, yy);
  }
}

function drawStrands(list, t, sheath, core, widen, alphaMul) {
  for (let si = 0; si < list.length; si++) {
    for (let st = 0; st < 3; st++) {
      const phase = st * 2.1 + si * 1.3;
      const amp = 1 + widen;
      strandPath(list[si], t, phase, amp);
      ctx.strokeStyle = sheath;
      ctx.lineWidth = 9 * U * (1 + widen * 0.7);
      ctx.globalAlpha = 0.35 * alphaMul;
      ctx.stroke();
      strandPath(list[si], t, phase, amp);
      ctx.strokeStyle = core;
      ctx.lineWidth = 3.2 * U;
      ctx.globalAlpha = 0.8 * alphaMul;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W / 1280, H / 720);
  if (!(U > 0.35)) U = 0.5;

  sx0 = Math.round(W * 0.102);
  slabW = Math.round(W * 0.898) - sx0;
  coldTop = Math.round(H * 0.3);
  barH = Math.max(14, Math.round(H * 0.033));
  layerTop = coldTop + barH;
  layerBot = Math.round(H * 0.82);
  layerH = Math.max(40, layerBot - layerTop);
  benchTop = layerBot + barH + 6;
  cellW = slabW / CELLS;
  aw = cellW * 0.42;
  bh = layerH * 0.4;
  cy = layerTop + layerH * 0.5;
  for (let k = 0; k < CELLS; k++) cxs[k] = sx0 + cellW * (k + 0.5);
  RISE.length = 0;
  SINK.length = 0;
  for (const k of [1, 3, 5]) RISE.push(sx0 + cellW * k);
  for (const k of [2, 4]) SINK.push(sx0 + cellW * k);

  slabA = ctx.createLinearGradient(0, layerTop, 0, layerBot);
  slabA.addColorStop(0, '#5a3220');
  slabA.addColorStop(1, '#c17840');
  slabB = ctx.createLinearGradient(0, layerTop, 0, layerBot);
  slabB.addColorStop(0, '#4e2b1c');
  slabB.addColorStop(1, '#d08a4e');
  glowGrad = ctx.createLinearGradient(0, layerBot - layerH * 0.5, 0, layerBot);
  glowGrad.addColorStop(0, 'rgba(255, 150, 70, 0)');
  glowGrad.addColorStop(1, 'rgba(255, 150, 70, 0.5)');
  hotGrad = ctx.createLinearGradient(0, layerBot, 0, layerBot + barH);
  hotGrad.addColorStop(0, '#e59a58');
  hotGrad.addColorStop(1, '#a34f20');
  riseCore = ctx.createLinearGradient(0, layerBot, 0, layerBot - layerH * 0.66);
  riseCore.addColorStop(0, 'rgba(255, 215, 160, 0.85)');
  riseCore.addColorStop(0.5, 'rgba(255, 190, 120, 0.4)');
  riseCore.addColorStop(1, 'rgba(255, 190, 120, 0)');
  riseSheath = ctx.createLinearGradient(0, layerBot, 0, layerBot - layerH * 0.66);
  riseSheath.addColorStop(0, 'rgba(240, 150, 80, 0.5)');
  riseSheath.addColorStop(1, 'rgba(240, 150, 80, 0)');
  sinkGrad = ctx.createLinearGradient(0, layerTop, 0, layerBot);
  sinkGrad.addColorStop(0, 'rgba(25, 10, 5, 0)');
  sinkGrad.addColorStop(0.5, 'rgba(25, 10, 5, 0.28)');
  sinkGrad.addColorStop(1, 'rgba(25, 10, 5, 0.05)');
}

function drawBars(t) {
  const hot = hotTemp(t);
  // Cool plate
  ctx.fillStyle = '#46403a';
  ctx.fillRect(sx0 - 8, coldTop, slabW + 16, barH);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(sx0 - 8, coldTop, slabW + 16, 2);
  // Heated plate
  ctx.fillStyle = hotGrad;
  ctx.fillRect(sx0 - 8, layerBot, slabW + 16, barH);
  // Bezel
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(sx0 - 10, coldTop - 10, slabW + 20, layerH + barH * 2 + 20, 10);
  ctx.stroke();
  // Labels on the plates
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2.5px';
  ctx.font = `500 ${Math.round(12.5 * U)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d6cec4';
  ctx.fillText(`COOL PLATE · ${COLD_T.toFixed(1)}°C`, sx0 + slabW / 2, coldTop + barH / 2 + 1);
  ctx.fillStyle = '#33190a';
  ctx.fillText(`HEATED PLATE · ${hot.toFixed(1)}°C`, sx0 + slabW / 2, layerBot + barH / 2 + 1);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

let lastRegime = '';
let lastDt = '';

function render(t) {
  const hot = hotTemp(t);
  const m = smooth((t - ONSET_AT) / (ORDER_DUR + 0.15));
  const bw = smooth((t - BREAKUP_AT) / BREAKUP_DUR);

  ctx.fillStyle = '#1d1410';
  ctx.fillRect(0, 0, W, H);
  // Bench under the apparatus
  ctx.fillStyle = '#191009';
  ctx.fillRect(0, benchTop, W, H - benchTop);

  // Fluid layer: copper gradient, breathing between two mixes.
  ctx.fillStyle = slabA;
  ctx.fillRect(sx0, layerTop, slabW, layerH);
  ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.55 + 1);
  ctx.fillStyle = slabB;
  ctx.fillRect(sx0, layerTop, slabW, layerH);
  ctx.globalAlpha = Math.min(1, 0.22 + 0.5 * ((hot - 32) / 12.2));
  ctx.fillStyle = glowGrad;
  ctx.fillRect(sx0, layerTop, slabW, layerH);
  ctx.globalAlpha = 1;

  // Cell dividers appear as the rolls organise.
  if (m > 0.02) {
    ctx.fillStyle = '#100502';
    ctx.globalAlpha = 0.22 * m;
    for (const k of [1, 2, 3, 4, 5]) ctx.fillRect(sx0 + cellW * k - 1, layerTop, 2, layerH);
    ctx.globalAlpha = 1;
  }

  // Sinking seams: faint dark return flow, appearing with the cells.
  drawStrands(SINK, t, sinkGrad, sinkGrad, bw * 0.8, m * 0.9);

  // Dye flecks: position now and a moment ahead for the streak direction.
  for (let i = 0; i < FLECKS; i++) fleckXY(i, t, X1, Y1);
  const t2 = t + 0.07 > LOOP ? t - 0.07 : t + 0.07;
  for (let i = 0; i < FLECKS; i++) fleckXY(i, t2, X2, Y2);
  ctx.globalAlpha = 0.95;
  for (let b = 0; b < 4; b++) {
    ctx.beginPath();
    for (let i = 0; i < FLECKS; i++) {
      if (bucket[i] !== b) continue;
      const dx = X2[i] - X1[i];
      const dy = Y2[i] - Y1[i];
      const l = Math.hypot(dx, dy) || 1;
      const ln = (5 + 7 * ru[i]) * U;
      ctx.moveTo(X1[i], Y1[i]);
      ctx.lineTo(X1[i] + (dx / l) * ln, Y1[i] + (dy / l) * ln);
    }
    ctx.lineWidth = B_WIDTH[b] * Math.max(U, 0.7);
    ctx.strokeStyle = B_COLOR[b];
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Rising plumes at alternate seams, rising with the cells.
  drawStrands(RISE, t, riseSheath, riseCore, bw * 1.6, m);
  // Detached dye blobs once the mosaic breaks up.
  if (bw > 0.04) {
    ctx.fillStyle = '#ffd9a8';
    for (const seam of RISE) {
      for (let b2 = 0; b2 < 3; b2++) {
        const uu = 0.5 + b2 * 0.17;
        const yy = layerBot - 4 - uu * layerH * 0.64;
        const xx = seam + Math.sin(yy * 0.032 + t * 2.6) * 18 * (1 + bw) + 16 * Math.sin(t * 2.14 + b2 * 2.2 + uu * 9);
        ctx.globalAlpha = bw * 0.55 * Math.max(0, 0.55 + 0.45 * Math.sin(t * 3.1 + b2 * 1.7));
        ctx.beginPath();
        ctx.arc(xx, yy, (4.5 + 3 * uu) * U, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawBars(t);

  // Readouts from the same values as the drawing.
  const regime = t < ONSET_AT ? 'Onset' : t < BREAKUP_AT ? 'Ordered cells' : 'Break-up';
  if (regime !== lastRegime) {
    regimeEl.textContent = regime;
    lastRegime = regime;
  }
  const dt = `${(hot - COLD_T).toFixed(1)} K`;
  if (dt !== lastDt) {
    dtEl.textContent = dt;
    lastDt = dt;
  }
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  layout();
  t0 = null;
});

new ResizeObserver(layout).observe(hero);
