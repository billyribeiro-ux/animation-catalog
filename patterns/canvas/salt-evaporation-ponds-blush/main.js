/**
 * Salt evaporation ponds. An aerial saltern of rectangular pans separated by levees.
 * A feed channel runs along the top; pans fill with brine one after another in a
 * diagonal wave, each blushes from teal through green and salmon to apricot as its
 * halophiles bloom, and a rake crosses the ripest pans leaving dark furrows. The whole
 * harvest is a pure function of a loop clock, so it warms up, holds and fades without
 * keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 3;
const COLS = 6; // pond columns across the field
const ROWS = 4; // pond rows down the field
const FIELD = { x: 0.375, y: 0.155, w: 0.575, h: 0.76 }; // pond field as fractions of the stage
const LEVEE = 12; // px gap between ponds
const FILL_DUR = 0.95; // seconds a pan takes to fill with brine
const BLUSH_DELAY = 0.5; // seconds between a pan filling and its bloom starting
const BLUSH_DUR = 1.9; // seconds a pan takes to blush from teal to apricot
const RAKE_DUR = 1.7; // seconds the rake takes to draw across a pan
const RAKES = [
  { c: 2, r: 1, t0: 5.25 },
  { c: 4, r: 0, t0: 6.6 },
];
const HOLD = 1.5; // seconds the finished harvest holds before the fade
const FADE = 0.8; // seconds of the fade before the pans drain and refill
const RAMP = [
  [0, 15, 110, 106],
  [0.38, 66, 124, 74],
  [0.66, 186, 108, 84],
  [1, 240, 158, 144],
];
// ---------------------------------------------------------------------------------------------

const LOOP = 6.6 + RAKE_DUR + HOLD + FADE;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let ponds = [];
let speckles = [];
let vig = null;
let fadeA = 1;

let seedN = SEED;
const rnd = () => {
  seedN = (seedN * 16807) % 2147483647;
  return seedN / 2147483647;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (v) => 1 - (1 - clamp01(v)) * (1 - clamp01(v));

function buildPonds() {
  seedN = SEED;
  ponds = [];
  const fx = FIELD.x * W;
  const fy = FIELD.y * H;
  const fw = FIELD.w * W;
  const fh = FIELD.h * H;
  const pw = (fw - LEVEE * (COLS - 1)) / COLS;
  const ph = (fh - LEVEE * (ROWS - 1)) / ROWS;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const order = (c / (COLS - 1)) * 0.55 + (r / (ROWS - 1)) * 0.45;
      const fs = 0.1 + order * 1.5 + rnd() * 0.12;
      ponds.push({
        x: fx + c * (pw + LEVEE),
        y: fy + r * (ph + LEVEE),
        w: pw,
        h: ph,
        fs,
        bs: fs + FILL_DUR + BLUSH_DELAY + 0.4 + rnd() * 0.35,
      });
    }
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildPonds();
  seedN = SEED + 5;
  speckles = [];
  for (let i = 0; i < 160; i++) speckles.push([rnd(), rnd()]);
  vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.3, W * 0.5, H * 0.52, Math.max(W, H) * 0.72);
  vig.addColorStop(0, 'rgba(90,62,30,0)');
  vig.addColorStop(1, 'rgba(90,62,30,0.22)');
}

function rampColour(u) {
  for (let k = 1; k < RAMP.length; k++) {
    if (u <= RAMP[k][0]) {
      const f = (u - RAMP[k - 1][0]) / (RAMP[k][0] - RAMP[k - 1][0]);
      return [
        Math.round(lerp(RAMP[k - 1][1], RAMP[k][1], f)),
        Math.round(lerp(RAMP[k - 1][2], RAMP[k][2], f)),
        Math.round(lerp(RAMP[k - 1][3], RAMP[k][3], f)),
      ];
    }
  }
  const last = RAMP[RAMP.length - 1];
  return [last[1], last[2], last[3]];
}

function render(t) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d8c29c';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = fadeA;
  ctx.fillStyle = 'rgba(120,90,50,0.1)';
  for (const [sx, sy] of speckles) ctx.fillRect(sx * W, sy * H, 2, 2);
  // feed channel along the top of the field, with flow dashes
  const chY = FIELD.y * H - 16;
  ctx.fillStyle = '#0f6e6a';
  ctx.fillRect(FIELD.x * W, chY, FIELD.w * W, 9);
  ctx.fillStyle = 'rgba(240,250,246,0.5)';
  const cw = FIELD.w * W;
  for (let k = 0; k < 14; k++) {
    const dx = FIELD.x * W + ((((k * 44 + t * 36) % cw) + cw) % cw);
    ctx.fillRect(dx, chY + 3.5, 16, 2);
  }
  // pans
  for (const p of ponds) {
    const fill = clamp01((t - p.fs) / FILL_DUR);
    const blush = clamp01((t - p.bs) / BLUSH_DUR);
    ctx.fillStyle = '#6d573a';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = 'rgba(40,26,12,0.5)';
    ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
    if (fill > 0) {
      const wh = p.h * easeOut(fill);
      const wy = p.y + p.h - wh;
      const [r, g, b] = rampColour(blush);
      const wg = ctx.createLinearGradient(0, wy, 0, p.y + p.h);
      wg.addColorStop(0, `rgb(${Math.min(255, r + 26)},${Math.min(255, g + 26)},${Math.min(255, b + 26)})`);
      wg.addColorStop(1, `rgb(${Math.round(r * 0.78)},${Math.round(g * 0.78)},${Math.round(b * 0.78)})`);
      ctx.fillStyle = wg;
      ctx.fillRect(p.x, wy, p.w, wh);
      if (fill < 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x <= p.w; x += 8) {
          const yy = wy + Math.sin(x * 0.11 + t * 3.1) * 1.4;
          if (x) ctx.lineTo(p.x + x, yy);
          else ctx.moveTo(p.x, yy);
        }
        ctx.stroke();
      }
      if (blush > 0) {
        ctx.globalAlpha = fadeA * blush;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(p.x, wy, p.w, wh);
        ctx.fillStyle = 'rgba(20,10,6,0.1)';
        ctx.fillRect(p.x, wy, p.w, Math.min(22, wh * 0.2));
        ctx.globalAlpha = fadeA;
      }
    }
  }
  // furrows and the rake
  for (const rake of RAKES) {
    const pond = ponds[rake.r * COLS + rake.c];
    const tp = (t - rake.t0) / RAKE_DUR;
    if (tp <= 0) continue;
    const headX = pond.x + pond.w * (0.08 + clamp01(tp) * 0.84);
    ctx.save();
    ctx.beginPath();
    ctx.rect(pond.x, pond.y, pond.w, pond.h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(70,34,22,0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const yy = pond.y + pond.h * (0.2 + k * 0.15);
      ctx.moveTo(pond.x + pond.w * 0.08, yy);
      ctx.lineTo(headX, yy);
    }
    ctx.stroke();
    if (tp < 1) {
      const bob = Math.sin(tp * 26) * 1.3;
      const yC = pond.y + pond.h * 0.5 + bob;
      ctx.strokeStyle = '#2f1d10';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(headX - 6, yC - 9);
      ctx.lineTo(headX - 6, yC + 9);
      for (let k = 0; k < 7; k++) {
        const yy = yC - 9 + (k * 18) / 6;
        ctx.moveTo(headX - 6, yy);
        ctx.lineTo(headX + 9, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = fadeA;
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  let phase = 'flooding the pans';
  if (t > 1.8 && t < 4) phase = 'halophiles blooming';
  else if (t >= 4 && t < RAKES[0].t0) phase = 'full-strength brine';
  else if (t >= RAKES[0].t0) phase = 'drawing the crop';
  readout.textContent = `${phase} · brine ${Math.round(35 + t * 22)}‰`;
}

function frame(now) {
  const t = (now / 1000 + 0.15) % LOOP;
  fadeA = 1;
  const q0 = LOOP - FADE;
  if (t > q0) fadeA = clamp01(1 - (t - q0) / FADE);
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
