/**
 * Heliotropism: young sunflower heads track the sun's bearing across a field row. The sun
 * climbs from the east at dawn, passes overhead at noon and settles in the west at dusk;
 * every head tilts with it, and a compass inset reads the same bearing. The view faces
 * due south, so east sits on the left of the frame and the dial's cardinals follow. Every
 * frame is a pure function of the day clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 14; // seconds for the full day-and-night cycle
const DAY_S = 12; // seconds of daylight inside the loop
const HEAD_TILT = 38; // degrees a head swings from vertical at dawn and dusk
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};

// Day progress: dawn, noon and dusk each hold their stage a while before handing over.
function dayProgress(t) {
  if (t > DAY_S) return 1 + ((t - DAY_S) / (LOOP - DAY_S)) * 0.67;
  const scaled = (t / DAY_S) * 3;
  const seg = Math.min(2, Math.floor(scaled));
  return (seg + smooth(scaled - seg)) / 3;
}

const SKIES = [
  { at: 0, stops: ['#54608c', '#8e7f96', '#d99a6c', '#f4bd83'] },
  { at: 0.4, stops: ['#6fa3cf', '#8fc0e0', '#c2e0ef', '#e8f2f2'] },
  { at: 0.72, stops: ['#5d6a96', '#a98a86', '#e0a35e', '#f2bd72'] },
  { at: 1.0, stops: ['#3a3f66', '#7c5f78', '#d8825a', '#f0a45c'] },
  { at: 1.33, stops: ['#131c30', '#1b2740', '#25324e', '#31405c'] },
  { at: 1.67, stops: ['#54608c', '#8e7f96', '#d99a6c', '#f4bd83'] },
];
const FRONT = [
  { fx: 0.49, scale: 1.0, seed: 0.5 },
  { fx: 0.64, scale: 0.92, seed: 2.1 },
  { fx: 0.79, scale: 1.05, seed: 4.2 },
  { fx: 0.92, scale: 0.96, seed: 5.6 },
];
const BACK = [
  { fx: 0.06, seed: 1.2 },
  { fx: 0.21, seed: 3.3 },
  { fx: 0.37, seed: 5.1 },
  { fx: 0.53, seed: 0.7 },
  { fx: 0.7, seed: 2.9 },
  { fx: 0.88, seed: 4.4 },
];
const SPIRAL = Array.from({ length: 34 }, (_, k) => {
  const a = k * 2.39996;
  const rr = Math.sqrt((k + 1) / 34);
  return { x: Math.cos(a) * rr, y: Math.sin(a) * rr };
});

const G = {};
let glow = null;
const skyGrads = [];
let fieldGrad = null;
let startMs = -1;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const U = Math.max(0.55, Math.min(1.3, Math.min(w / 1280, h / 720)));
  G.U = U;
  G.W = w;
  G.H = h;
  G.horizon = Math.round(h * 0.62);

  glow = document.createElement('canvas');
  glow.width = 160;
  glow.height = 160;
  const gg = glow.getContext('2d');
  const rg = gg.createRadialGradient(80, 80, 6, 80, 80, 80);
  rg.addColorStop(0, 'rgba(255, 238, 190, 0.95)');
  rg.addColorStop(0.4, 'rgba(255, 200, 120, 0.34)');
  rg.addColorStop(1, 'rgba(255, 200, 120, 0)');
  gg.fillStyle = rg;
  gg.fillRect(0, 0, 160, 160);

  skyGrads.length = 0;
  for (const key of SKIES) {
    const g = ctx.createLinearGradient(0, 0, 0, G.horizon + 10 * U);
    g.addColorStop(0, key.stops[0]);
    g.addColorStop(0.45, key.stops[1]);
    g.addColorStop(0.8, key.stops[2]);
    g.addColorStop(1, key.stops[3]);
    skyGrads.push(g);
  }
  fieldGrad = ctx.createLinearGradient(0, G.horizon, 0, h);
  fieldGrad.addColorStop(0, '#7d9343');
  fieldGrad.addColorStop(0.5, '#5d7731');
  fieldGrad.addColorStop(1, '#41592a');
}

function petals(n, r0, r1, color, seed, extraRot) {
  ctx.fillStyle = color;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed + extraRot;
    const mid = (r0 + r1) / 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * mid, Math.sin(a) * mid, (r1 - r0) / 2 + r0 * 0.55, r1 * 0.16, a, 0, TAU);
    ctx.fill();
  }
}

function drawHead(x, y, r, tiltRad, seed, sunA, sunSide, turn, up) {
  const swung = Math.abs(turn);
  const sx = 1 - 0.4 * swung; // swung aside: face foreshortened to ~60% of its width
  const sy = 1 - 0.3 * up; // tipped up: face foreshortened to ~70% of its height
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tiltRad);
  ctx.scale(sx, sy);
  petals(16, r * 0.3, r * 1.02, '#c99128', seed, 0.26);
  petals(14, r * 0.28, r * 0.94, '#f0b23a', seed, 0);
  // Face disc pushed toward the far side of the swing, raised under the high sun.
  ctx.translate(turn * r * 0.28, -up * r * 0.13);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.44, 0, TAU);
  ctx.fillStyle = '#6a4a26';
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 30, 12, 0.8)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.stroke();
  ctx.fillStyle = 'rgba(52, 34, 16, 0.9)';
  for (const q of SPIRAL) {
    ctx.beginPath();
    ctx.arc(q.x * r * 0.36, q.y * r * 0.36, Math.max(1, r * 0.05), 0, TAU);
    ctx.fill();
  }
  if (sunSide) {
    // petals lit along their sunward edge of the ring
    const la = sunA - tiltRad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, la - 0.6, la + 0.6);
    ctx.strokeStyle = 'rgba(255, 232, 170, 0.85)';
    ctx.lineWidth = 5.5 * G.U;
    ctx.stroke();
  }
  ctx.restore();
}

function render(nowMs) {
  if (startMs < 0) startMs = nowMs;
  const t = ((nowMs - startMs) / 1000) % LOOP;
  const p = dayProgress(t);
  const nightFrac = clamp((p - 1) / 0.67);
  const dayP = clamp(p);
  const e = Math.sin(Math.PI * Math.min(1, dayP * 1.28));
  const tilt = p <= 1 ? -HEAD_TILT * Math.cos(p * Math.PI) : HEAD_TILT - 2 * HEAD_TILT * smooth(nightFrac);
  const tiltRad = (tilt * Math.PI) / 180;
  // Facing pose on the same stage bands as the compass readout, so the label and the heads
  // agree: swung east (left) at dawn, tipped overhead through midday, west (right) at dusk,
  // re-aiming east overnight. up rises with the sun so noon faces are seen a little from below.
  const turn = p <= 1 ? (p < 0.16 ? -1 : p < 0.62 ? -1 + 2 * smooth((p - 0.16) / 0.46) : 1) : 1 - 2 * smooth(nightFrac);
  const up = e;
  const az = p <= 1 ? 90 + 180 * p : 270 - 180 * smooth(nightFrac);
  const U = G.U;
  const W = G.W;
  const H = G.H;
  const nf = p > 1.02 && p < 1.6 ? Math.sin(((p - 1.02) / 0.58) * Math.PI) : 0;

  // Sky: blend each pair of neighbouring keyframes.
  let k = 0;
  while (k < SKIES.length - 2 && p > SKIES[k + 1].at) k++;
  const span = SKIES[k + 1].at - SKIES[k].at || 1;
  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrads[k];
  ctx.fillRect(0, 0, W, G.horizon + 12 * U);
  ctx.globalAlpha = clamp((p - SKIES[k].at) / span);
  ctx.fillStyle = skyGrads[k + 1];
  ctx.fillRect(0, 0, W, G.horizon + 12 * U);
  ctx.globalAlpha = 1;

  // Sun on its arc, east left to west right, held clear of the copy panel.
  if (e > 0.02) {
    const sunX = (0.2 + 0.7 * dayP) * W;
    const sunY = H * 0.72 - e * H * 0.55;
    const s = (170 + (1 - e) * 150) * U;
    ctx.globalAlpha = 0.5 + 0.35 * (1 - e);
    ctx.drawImage(glow, sunX - s / 2, sunY - s / 2, s, s);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ff9e4a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 24 * U, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = clamp((e - 0.5) / 0.5);
    ctx.fillStyle = '#fff6d2';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 24 * U, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Field rows: hedge line, sod, converging furrows.
  ctx.fillStyle = 'rgba(51, 80, 42, 0.9)';
  ctx.fillRect(0, G.horizon - 12 * U, W, 20 * U);
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(0, G.horizon + 8 * U, W, H - G.horizon);
  ctx.strokeStyle = 'rgba(40, 56, 24, 0.4)';
  ctx.lineWidth = 2.5 * U;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(W * 0.5 + i * 260 * U, H + 10);
    ctx.lineTo(W * 0.5 + i * 34 * U, G.horizon + 10 * U);
    ctx.stroke();
  }

  const sunX = (0.2 + 0.7 * dayP) * W;
  const sunY = H * 0.72 - e * H * 0.55;

  // Back row, hazier and smaller.
  ctx.globalAlpha = 0.85;
  for (const f of BACK) {
    const bx = f.fx * W;
    const hy = H * 0.585;
    const r = 26 * U;
    const sway = Math.sin(nowMs * 0.0006 + f.seed) * 3 * U;
    ctx.strokeStyle = '#5c7f3a';
    ctx.lineWidth = 3.4 * U;
    ctx.beginPath();
    ctx.moveTo(bx + sway, H * 0.63);
    ctx.quadraticCurveTo(bx + sway * 2, hy + r, bx + Math.sin(tiltRad) * 8 * U, hy + r * 0.5);
    ctx.stroke();
    drawHead(bx + Math.sin(tiltRad) * 8 * U, hy - up * 4 * U, r, tiltRad * 0.9, f.seed, Math.atan2(sunY - hy, sunX - bx), false, turn, up);
  }
  ctx.globalAlpha = 1;

  // Front row: bowed stems, leaves, heads turned toward the light.
  for (const f of FRONT) {
    const r = 62 * U * f.scale;
    const hy = H * 0.545;
    const bx = f.fx * W + Math.sin(nowMs * 0.0006 + f.seed) * 4 * U;
    const hx = f.fx * W + Math.sin(tiltRad) * 26 * U;
    const cpx = (bx + hx) / 2 + Math.sin(tiltRad) * 40 * U;
    const cpy = (H * 1.02 + hy) / 2;
    ctx.strokeStyle = '#4d702f';
    ctx.lineWidth = 7 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, H * 1.02);
    ctx.quadraticCurveTo(cpx, cpy, hx, hy + r * 0.55);
    ctx.stroke();
    ctx.fillStyle = '#567f33';
    for (let li = 0; li < 2; li++) {
      const qf = li === 0 ? 0.5 : 0.72;
      const qx = (1 - qf) * (1 - qf) * bx + 2 * (1 - qf) * qf * cpx + qf * qf * hx;
      const qy = (1 - qf) * (1 - qf) * H * 1.02 + 2 * (1 - qf) * qf * cpy + qf * qf * (hy + r * 0.55);
      const side = li === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(qx + side * 22 * U, qy, 30 * U * f.scale, 10 * U * f.scale, side * (0.65 + tiltRad * 0.3), 0, TAU);
      ctx.fill();
    }
    drawHead(hx, hy - up * 6 * U, r, tiltRad, f.seed, Math.atan2(sunY - hy, sunX - hx), true, turn, up);
  }

  // Compass inset: view due south, so the cardinals sit N-down, E-left, S-up, W-right.
  const dw = 192 * U;
  const dh = 224 * U;
  const dx = W - 46 * U - dw;
  const dy = 46 * U;
  const cx = dx + dw / 2;
  const cy = dy + 124 * U;
  const RR = 62 * U;
  ctx.fillStyle = 'rgba(22, 30, 20, 0.72)';
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(dx, dy, dw, dh, 12 * U);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const stageText = p < 0.16 ? 'DAWN · FACING EAST' : p < 0.62 ? 'MIDDAY · OVERHEAD' : p <= 1.02 ? 'DUSK · FACING WEST' : 'NIGHT · RE-AIMING EAST';
  ctx.font = '600 ' + Math.max(9, Math.round(11 * U)) + 'px "Inter Var"';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(stageText, cx, dy + 24 * U);
  ctx.font = '500 ' + Math.max(8, Math.round(9 * U)) + 'px "Inter Var"';
  ctx.fillStyle = '#cdbd93';
  ctx.fillText('SUN BEARING · VIEW SOUTH', cx, dy + 42 * U);
  ctx.beginPath();
  ctx.arc(cx, cy, RR, 0, TAU);
  ctx.strokeStyle = 'rgba(245, 235, 210, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const cardinals = [
    ['N', 0],
    ['E', 90],
    ['S', 180],
    ['W', 270],
  ];
  ctx.font = '700 ' + Math.max(8, Math.round(11 * U)) + 'px "Inter Var"';
  ctx.fillStyle = '#f2e7c8';
  for (const [letter, cardAz] of cardinals) {
    const a = ((cardAz - 180) * Math.PI) / 180;
    ctx.fillText(letter, cx + Math.sin(a) * (RR - 20 * U), cy - Math.cos(a) * (RR - 20 * U) + 4 * U);
  }
  ctx.strokeStyle = 'rgba(245, 235, 210, 0.4)';
  ctx.lineWidth = 1;
  for (let a = 0; a < 360; a += 30) {
    if (a % 90 === 0) continue;
    const th = ((a - 180) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(th) * (RR - 4 * U), cy - Math.cos(th) * (RR - 4 * U));
    ctx.lineTo(cx + Math.sin(th) * (RR - 10 * U), cy - Math.cos(th) * (RR - 10 * U));
    ctx.stroke();
  }
  const th = ((az - 180) * Math.PI) / 180;
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(th) * 20 * U, cy + Math.cos(th) * 20 * U);
  ctx.lineTo(cx + Math.sin(th) * (RR - 26 * U), cy - Math.cos(th) * (RR - 26 * U));
  ctx.stroke();
  ctx.fillStyle = '#f2e7c8';
  ctx.beginPath();
  ctx.arc(cx, cy, 4 * U, 0, TAU);
  ctx.fill();
  ctx.font = '600 ' + Math.max(9, Math.round(13 * U)) + 'px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(String(Math.round(az)).padStart(3, '0') + '°', cx, dy + dh - 12 * U);

  // Warm grade near the low sun, and the night wash over the whole scene.
  ctx.globalAlpha = 0.1 * Math.max(0, 1 - e) * (1 - nf);
  ctx.fillStyle = '#ff9646';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.5 * nf;
  ctx.fillStyle = 'rgb(14, 22, 44)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
Promise.all([document.fonts.load('600 12px "Inter Var"'), document.fonts.load('600 30px "Mona Sans Var"')])
  .catch(() => {})
  .then(() => requestAnimationFrame(frame));
