/**
 * Cutaway canal lock. A barge crosses a hill from the high upstream canal; the mitre
 * gates swing shut behind it, the sluice paddles lift and the chamber drains past wet
 * mark bands, then the lower gates part and the barge glides away downhill. Stone, soil
 * and labels are pre-rendered to an offscreen layer; water, gates, jets, barge and marks
 * are drawn each frame as a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_S = 9.6; // seconds for the full entry, drain and release cycle
const ENTRY_T = 1.7; // seconds the barge takes to glide into the chamber
const SHUT_T = 0.7; // seconds the upstream gates take to swing shut
const DRAIN_T = 2.8; // seconds the chamber takes to fall the full height
const RELEASE_T = 2.1; // seconds the barge takes to glide away downstream
const WAVE_AMP = 2.2; // px of ripple on the water surfaces
const MARK_COUNT = 4; // wet bands left on the chamber walls
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", "Inter", sans-serif';

const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');

let W = 1;
let H = 1;
const G = {};
let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeInOut = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p));
const easeOut = (p) => 1 - (1 - clamp(p)) ** 3;
const lerp = (a, b, p) => a + (b - a) * p;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg.width = canvas.width;
  bg.height = canvas.height;
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  G.US = H * 0.4; // upstream water surface
  G.UB = H * 0.52; // upstream bed
  G.CF = H * 0.8; // chamber floor
  G.DS = H * 0.7; // downstream water surface
  G.DB = H * 0.8; // downstream bed
  G.G1 = W * 0.415; // upstream gate plane
  G.G2 = W * 0.645; // downstream gate plane
  G.GY = H * 0.335; // gate hinge height
  drawStatic();
}

function soilPath(g) {
  g.beginPath();
  g.moveTo(0, G.US);
  g.lineTo(W * 0.052, G.US);
  g.lineTo(W * 0.066, G.UB);
  g.lineTo(G.G1, G.UB);
  g.lineTo(G.G1, G.CF);
  g.lineTo(G.G2, G.CF);
  g.lineTo(G.G2, G.DS);
  g.lineTo(W * 0.725, G.DS);
  g.lineTo(W * 0.74, G.DS - H * 0.012);
  g.lineTo(W, G.DS - H * 0.012);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
}

function drawStatic() {
  const g = bctx;
  const sky = g.createLinearGradient(0, 0, 0, H * 0.55);
  sky.addColorStop(0, '#d9e9d5');
  sky.addColorStop(1, '#f7f3e0');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  g.fillStyle = 'rgba(190, 210, 170, 0.55)';
  g.beginPath();
  g.moveTo(0, H * 0.385);
  g.quadraticCurveTo(W * 0.3, H * 0.35, W * 0.62, H * 0.375);
  g.quadraticCurveTo(W * 0.85, H * 0.39, W, H * 0.365);
  g.lineTo(W, H * 0.42);
  g.lineTo(0, H * 0.42);
  g.closePath();
  g.fill();

  soilPath(g);
  g.fillStyle = '#a5825e';
  g.fill();
  g.save();
  soilPath(g);
  g.clip();
  g.fillStyle = 'rgba(140, 105, 72, 0.55)';
  for (let i = 0; i < 110; i++) {
    const x = rand() * W;
    const y = H * 0.42 + rand() * (H * 0.56);
    g.beginPath();
    g.arc(x, y, 1 + rand() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(90, 62, 40, 0.4)';
  for (let i = 0; i < 26; i++) {
    const x = rand() * W;
    const y = H * 0.55 + rand() * (H * 0.42);
    g.beginPath();
    g.ellipse(x, y, 4 + rand() * 9, 2 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  g.strokeStyle = '#7ba05b';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, G.US);
  g.lineTo(W * 0.05, G.US);
  g.moveTo(W * 0.728, G.DS - H * 0.012);
  g.lineTo(W, G.DS - H * 0.012);
  g.stroke();
  g.strokeStyle = '#6a9050';
  g.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x = 8 + i * (W * 0.05 / 15);
    g.beginPath();
    g.moveTo(x, G.US - 1);
    g.quadraticCurveTo(x + 3, G.US - 9, x + 6, G.US - 1);
    g.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const x = W * 0.735 + i * ((W * 0.25) / 23);
    g.beginPath();
    g.moveTo(x, G.DS - H * 0.014);
    g.quadraticCurveTo(x + 3, G.DS - H * 0.014 - 9, x + 6, G.DS - H * 0.014);
    g.stroke();
  }

  const stone = (x, y, w, h) => {
    g.fillStyle = '#98988f';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(110, 110, 102, 0.9)';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.beginPath();
    for (let i = 1; i < 4; i++) {
      g.moveTo(x + 2, y + (h / 4) * i);
      g.lineTo(x + w - 2, y + (h / 4) * i);
    }
    g.stroke();
  };
  stone(W * 0.064, G.UB, G.G1 - W * 0.064, H * 0.03);
  stone(G.G1, G.CF, G.G2 - G.G1, H * 0.034);
  stone(G.G2, G.DB, W - G.G2, H * 0.03);
  stone(G.G1 - W * 0.013, G.GY, W * 0.026, G.UB - G.GY);
  stone(G.G2 - W * 0.013, G.GY, W * 0.026, G.DS - G.GY);

  g.strokeStyle = '#6b5236';
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const x = W * (0.71 + i * 0.07);
    g.beginPath();
    g.moveTo(x, G.DS - H * 0.012);
    g.lineTo(x, G.DS - H * 0.012 - 20);
    g.stroke();
  }
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(W * 0.71, G.DS - H * 0.012 - 14);
  g.lineTo(W * 0.92, G.DS - H * 0.012 - 14);
  g.stroke();

  g.strokeStyle = '#8a6a4a';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(W * 0.038, G.US);
  g.quadraticCurveTo(W * 0.034, G.US - 26, W * 0.044, G.US - 44);
  g.stroke();
  g.fillStyle = '#8fae6e';
  for (let i = 0; i < 5; i++) {
    const a = -0.4 + i * 0.45;
    g.beginPath();
    g.ellipse(W * 0.044 + Math.sin(a) * 22, G.US - 44 + Math.abs(Math.cos(a)) * 12, 17, 6, a * 0.3, 0, Math.PI * 2);
    g.fill();
  }
}

/* --- phases --------------------------------------------------------------------------------- */

const DRAIN_START = 1.7 + SHUT_T + 0.5;
const DRAIN_END = DRAIN_START + DRAIN_T;

function level(t) {
  if (t < DRAIN_START) return G.US;
  if (t < DRAIN_END) return lerp(G.US, G.DS, easeInOut((t - DRAIN_START) / DRAIN_T));
  return G.DS;
}

function upGateF(t) {
  if (t < 1.7) return 1;
  if (t < 1.7 + SHUT_T) return 1 - easeInOut((t - 1.7) / SHUT_T);
  return 0;
}

function downGateF(t) {
  if (t < DRAIN_END + 0.2) return 0;
  if (t < DRAIN_END + 0.9) return easeInOut((t - DRAIN_END - 0.2) / 0.7);
  if (t < LOOP_S - 0.5) return 1;
  if (t < LOOP_S - 0.1) return 1 - easeInOut((t - (LOOP_S - 0.5)) / 0.4);
  return 0;
}

function sluiceF(t) {
  if (t < 1.7 + SHUT_T) return 0;
  if (t < DRAIN_START) return easeInOut((t - 1.7 - SHUT_T) / 0.5);
  if (t < DRAIN_END) return 1;
  if (t < DRAIN_END + 0.4) return 1 - easeInOut((t - DRAIN_END) / 0.4);
  return 0;
}

function bargeX(t) {
  if (t < ENTRY_T) return lerp(-W * 0.16, W * 0.525, easeOut(t / ENTRY_T));
  if (t < DRAIN_END + 0.9) return W * 0.525;
  if (t < DRAIN_END + 0.9 + RELEASE_T) return lerp(W * 0.525, W * 1.34, easeInOut((t - DRAIN_END - 0.9) / RELEASE_T));
  return W * 1.34;
}

/* --- drawing -------------------------------------------------------------------------------- */

function waterBody(x0, x1, surf, bed, t, chop, phase) {
  if (x1 - x0 < 4) return;
  ctx.beginPath();
  ctx.moveTo(x0, bed);
  ctx.lineTo(x0, surf);
  for (let x = x0; x <= x1; x += 14) {
    ctx.lineTo(x, surf + Math.sin(x * 0.05 + t * 2.3 + phase) * WAVE_AMP * (1 + chop * 1.8));
  }
  ctx.lineTo(x1, surf);
  ctx.lineTo(x1, bed);
  ctx.closePath();
  ctx.fillStyle = 'rgba(94, 147, 193, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 244, 251, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 14) {
    const y = surf + Math.sin(x * 0.05 + t * 2.3 + phase) * WAVE_AMP * (1 + chop * 1.8);
    if (x === x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function leaf(hx, hy, ex, ey, wd) {
  const len = Math.hypot(ex - hx, ey - hy);
  const ang = Math.atan2(ey - hy, ex - hx);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, -wd / 2, len, wd);
  ctx.strokeStyle = '#4a2e16';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(0, -wd / 2, len, wd);
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    ctx.moveTo((len / 4) * i, -wd / 2);
    ctx.lineTo((len / 4) * i, wd / 2);
  }
  ctx.stroke();
  ctx.fillStyle = '#3a3f45';
  ctx.fillRect(len * 0.22, -wd / 2 - 2, len * 0.5, wd + 4);
  ctx.fillStyle = '#2a2e33';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGates(t) {
  const f1 = upGateF(t);
  const f2 = downGateF(t);
  const wd = H * 0.014;
  if (f1 > 0.02) {
    const openA = { x: G.G1 - W * 0.052, y: G.GY + 8 };
    const openB = { x: G.G1 + W * 0.052, y: G.GY + 8 };
    leaf(G.G1 - 9, G.GY, lerp(G.G1 - 14, openA.x, f1), lerp(G.CF - 4, openA.y, f1), wd);
    leaf(G.G1 + 9, G.GY, lerp(G.G1 - 6, openB.x, f1), lerp(G.CF - 4, openB.y, f1), wd);
  }
  if (f2 > 0.02) {
    const openA = { x: G.G2 - W * 0.052, y: G.GY + 8 };
    const openB = { x: G.G2 + W * 0.052, y: G.GY + 8 };
    leaf(G.G2 - 9, G.GY, lerp(G.G2 - 6, openA.x, f2), lerp(G.CF - 4, openA.y, f2), wd);
    leaf(G.G2 + 9, G.GY, lerp(G.G2 - 14, openB.x, f2), lerp(G.CF - 4, openB.y, f2), wd);
  }
}

function drawJets(t, lv) {
  const f = sluiceF(t);
  if (f <= 0.02) return;
  for (let i = 0; i < 2; i++) {
    const portY = G.CF - H * 0.055 + i * H * 0.028;
    ctx.fillStyle = '#101b22';
    ctx.fillRect(G.G1 - 13, portY - 8, 13, 15);
    ctx.fillStyle = '#4a2e16';
    ctx.fillRect(G.G1 - 13, portY - 8 - f * 10, 13, 15);
    const sway = Math.sin(t * 6 + i * 2) * 5;
    const ix = G.G1 + W * 0.05;
    const iy = lv + 5;
    ctx.strokeStyle = 'rgba(200, 228, 246, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(G.G1 - 6, portY + f * 8);
    ctx.quadraticCurveTo(G.G1 + W * 0.02 + sway, portY + (iy - portY) * 0.35, ix, iy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const age = ((t * 2.2) + i * 0.37 + k * 0.33) % 1;
      ctx.globalAlpha = (1 - age) * 0.8;
      ctx.fillStyle = '#e8f2fa';
      ctx.beginPath();
      ctx.arc(ix + Math.sin(k * 2.1 + i) * 9 * age, iy - Math.sin(age * Math.PI) * 13 + age * 5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = (1 - ((t * 1.4 + i * 0.5) % 1)) * 0.3;
    ctx.strokeStyle = '#dcecfa';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ix, iy + 3, 8 + ((t * 1.4 + i * 0.5) % 1) * 26, 3 + ((t * 1.4 + i * 0.5) % 1) * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawMarks(t, lv) {
  for (let i = 0; i < MARK_COUNT; i++) {
    const y = H * (0.455 + i * 0.075);
    const a = clamp((y - lv) / (H * 0.02));
    if (a <= 0) continue;
    ctx.fillStyle = `rgba(46, 74, 60, ${a * 0.85})`;
    ctx.fillRect(G.G1 - W * 0.013, y - 2.5, W * 0.026, 5);
    ctx.fillRect(G.G2 - W * 0.013, y - 2.5, W * 0.026, 5);
    ctx.fillStyle = `rgba(46, 74, 60, ${a * 0.35})`;
    ctx.fillRect(G.G1 - W * 0.01, y + 3, 2, 14);
    ctx.fillRect(G.G2 + W * 0.004, y + 3, 2, 14);
  }
  const d = clamp((lv - G.US) / (G.DS - G.US));
  if (d > 0.05) {
    ctx.fillStyle = `rgba(52, 80, 70, ${d * 0.5})`;
    ctx.fillRect(G.G1 + 3, G.CF - 5, G.G2 - G.G1 - 6, 5);
  }
}

function drawBarge(t, lv) {
  const x = bargeX(t);
  const vx = (bargeX(t + 0.06) - x) / 0.06;
  const y = lv + 2 + Math.sin(t * 1.7) * 1.6;

  if (Math.abs(vx) > 40) {
    ctx.strokeStyle = 'rgba(240, 248, 252, 0.55)';
    ctx.lineWidth = 2;
    const dir = Math.sign(vx);
    ctx.beginPath();
    ctx.moveTo(x - dir * 95, y + 3);
    ctx.lineTo(x - dir * (95 + 26), y + 10);
    ctx.moveTo(x - dir * 95, y + 3);
    ctx.lineTo(x - dir * (95 + 20), y - 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#33503f';
  ctx.beginPath();
  ctx.moveTo(x - 93, y - 12);
  ctx.lineTo(x + 76, y - 12);
  ctx.quadraticCurveTo(x + 94, y - 10, x + 95, y - 2);
  ctx.lineTo(x + 68, y + 5);
  ctx.lineTo(x - 80, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4a2e';
  ctx.fillRect(x - 78, y - 1, 148, 5);
  ctx.strokeStyle = '#d8cba8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 93, y - 12);
  ctx.lineTo(x + 76, y - 12);
  ctx.stroke();
  ctx.fillStyle = '#d8cba8';
  ctx.font = `600 ${Math.round(Math.max(9, H * 0.014))}px ${SANS}`;
  ctx.letterSpacing = '2px';
  ctx.fillText('MINA', x - 60, y - 1);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = '#4a6a52';
  ctx.fillRect(x - 55, y - 46, 62, 34);
  ctx.strokeStyle = '#2e4235';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 55, y - 46, 62, 34);
  ctx.fillStyle = '#2e4235';
  ctx.fillRect(x - 60, y - 50, 72, 6);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ffd98c';
    ctx.fillRect(x - 46 + i * 18, y - 38, 12, 12);
    ctx.strokeStyle = '#2e4235';
    ctx.strokeRect(x - 46 + i * 18, y - 38, 12, 12);
  }
  ctx.fillStyle = '#3a2b22';
  ctx.fillRect(x + 14, y - 62, 9, 14);

  if (Math.abs(vx) > 30) {
    for (let k = 0; k < 3; k++) {
      const age = ((t * 0.55) + k * 0.45) % 1.3;
      ctx.globalAlpha = (1 - age / 1.3) * 0.4;
      ctx.fillStyle = '#b9c2bd';
      ctx.beginPath();
      ctx.arc(x + 18 + age * 26, y - 66 - age * 40, 3.5 + age * 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawSkyLife(t) {
  ctx.fillStyle = 'rgba(255, 250, 230, 0.5)';
  ctx.beginPath();
  ctx.arc(W * 0.86, H * 0.12, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e2';
  ctx.beginPath();
  ctx.arc(W * 0.86, H * 0.12, 21, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 2; i++) {
    const x = ((t * 7) + i * 560) % (W + 280) - 140;
    const y = H * (0.09 + i * 0.06);
    ctx.fillStyle = 'rgba(252, 249, 240, 0.95)';
    ctx.beginPath();
    ctx.ellipse(x, y, 46, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30, y - 7, 30, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 32, y - 5, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b7480';
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const x = ((t * 16) + i * 430) % (W + 150) - 75;
    const y = H * (0.15 + i * 0.05);
    const flap = Math.sin(t * 6 + i * 2) * 3;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - flap);
    ctx.quadraticCurveTo(x - 4, y + 3, x, y);
    ctx.quadraticCurveTo(x + 4, y + 3, x + 8, y - flap);
    ctx.stroke();
  }
}

function drawLabels(t) {
  ctx.font = `600 ${Math.round(Math.max(12, H * 0.017))}px ${SANS}`;
  ctx.letterSpacing = '2.5px';
  ctx.fillStyle = 'rgba(70, 88, 62, 0.95)';
  const tag = (text, x, y, tx, ty) => {
    ctx.fillText(text, x, y);
    ctx.strokeStyle = 'rgba(70, 88, 62, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + (x > tx ? 14 : -14), y - 4);
    ctx.stroke();
  };
  tag('MITRE GATES', G.G1 + W * 0.055, H * 0.28, G.G1 + 9, G.GY + 4);
  tag('SLUICE PADDLES', G.G1 + W * 0.09, H * 0.65, G.G1 + 8, G.CF - H * 0.05);
  tag('WET MARKS', G.G2 + W * 0.055, H * 0.575, G.G2 + W * 0.016, H * 0.605);
  ctx.letterSpacing = '0px';
}

function render(t) {
  const time = t % LOOP_S;
  const lv = level(time);
  const chop = sluiceF(time);

  ctx.drawImage(bg, 0, 0, W, H);
  waterBody(W * 0.066, G.G1 - 2, G.US, G.UB, time, 0, 0);
  waterBody(G.G1 + 2, G.G2 - 2, lv, G.CF, time, chop, 1.6);
  waterBody(G.G2 + 2, W, G.DS, G.DB, time, 0, 3.1);
  drawMarks(time, lv);
  drawGates(time);
  drawJets(time, lv);
  drawBarge(time, lv);
  drawSkyLife(time);
  drawLabels(time);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
