/**
 * Train window parallax. Every layer outside the window streams past at its own depth
 * speed — clouds slowest, sleepers fastest — and the whole view sways with the carriage.
 * Layers are pure functions of the clock: hills roll by phase-shifted sines and discrete
 * props (clouds, trees, poles, sleepers) wrap on their own spacing, so the scene is fully
 * composed on the first frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_CLOUD = 9;
const SPEED_FAR = 26;
const SPEED_HILL = 64;
const SPEED_TREE = 150;
const SPEED_POLE = 310;
const SPEED_SLEEPER = 470;
const SWAY = 3.2;         // px of carriage bob
const WINDOW_RADIUS = 34;
// ---------------------------------------------------------------------------------------------

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let wx = 0;
let wy = 0;
let ww = 0;
let wh = 0;
let skyGrad = null;
let sunGlow = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  wx = Math.max(W * 0.36, 400);
  ww = W - wx - 60;
  wy = H * 0.1;
  wh = H * 0.72;
  skyGrad = ctx.createLinearGradient(0, wy, 0, wy + wh);
  skyGrad.addColorStop(0, '#f7ddba');
  skyGrad.addColorStop(0.45, '#ecd3c4');
  skyGrad.addColorStop(1, '#c2d4e2');
  sunGlow = document.createElement('canvas');
  sunGlow.width = 256;
  sunGlow.height = 256;
  const sctx = sunGlow.getContext('2d');
  const g = sctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  g.addColorStop(0, 'rgba(255, 240, 205, 0.85)');
  g.addColorStop(0.4, 'rgba(255, 236, 190, 0.3)');
  g.addColorStop(1, 'rgba(255, 236, 190, 0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 256, 256);
}

// Call fn(k, x) for every instance of a prop whose spacing puts it near the window.
function spaced(t, speed, spacing, fn) {
  const k0 = Math.ceil((t * speed - 260) / spacing);
  const k1 = Math.floor((t * speed + ww + 260) / spacing);
  for (let k = k0; k <= k1; k++) fn(k, wx + k * spacing - t * speed);
}

const drawCloud = (k, x) => {
  const cy = wy + wh * (0.14 + hash(k * 3.1) * 0.18);
  const cw = 60 + hash(k * 7.9) * 70;
  ctx.fillStyle = 'rgba(250, 244, 235, 0.8)';
  ctx.beginPath();
  ctx.ellipse(x, cy, cw, cw * 0.3, 0, 0, Math.PI * 2);
  ctx.ellipse(x + cw * 0.5, cy + cw * 0.1, cw * 0.55, cw * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
};

const hillY = (xLocal, t) => {
  const u = xLocal + t * SPEED_HILL;
  return wy + wh * 0.64 - (Math.sin(u * 0.006 + 2.1) * 0.5 + 0.5) * wh * 0.12;
};

const drawHillTree = (k, x) => {
  const y = hillY(x - wx, tNow);
  const h = 10 + hash(k * 1.7) * 12;
  ctx.fillStyle = '#49663f';
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x - h * 0.42, y + 2);
  ctx.lineTo(x + h * 0.42, y + 2);
  ctx.closePath();
  ctx.fill();
};

const drawTreeDome = (k, x) => {
  const tb = wy + wh * 0.76;
  const r = 14 + hash(k * 5.7) * 14;
  ctx.fillStyle = '#31503f';
  ctx.beginPath();
  ctx.arc(x, tb + 2, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
};

const drawPole = (k, x) => {
  const wireY = wy + wh * 0.3;
  ctx.fillStyle = '#2c231c';
  ctx.fillRect(x - 2.5, wireY, 5, wy + wh * 0.78 - wireY);
  ctx.fillRect(x - 22, wireY + 6, 44, 4);
  const nx = x + 380;
  ctx.strokeStyle = '#2c231c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 22, wireY + 9);
  ctx.quadraticCurveTo((x + nx) / 2, wireY + 26, nx - 22, wireY + 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 18, wireY + 4, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 18, wireY + 4, 2.5, 0, Math.PI * 2);
  ctx.fill();
};

const drawSleeper = (k, x) => {
  const by = wy + wh * 0.86;
  ctx.fillStyle = 'rgba(56, 47, 38, 0.9)';
  ctx.fillRect(x, by + 8, 4, wh * 0.1);
};

let tNow = 0;

function render(nowMs) {
  const t = nowMs / 1000;
  tNow = t;

  // Carriage interior: dark wood planks with brass trims.
  ctx.fillStyle = '#2e241b';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(13, 10, 7, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 48; x < W; x += 96) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(190, 158, 106, 0.5)';
  ctx.fillRect(0, 30, W, 1.5);
  ctx.fillRect(0, H - 30, W, 1.5);

  // The scene, clipped to the window and swaying with the carriage.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, WINDOW_RADIUS);
  ctx.clip();
  ctx.translate(0, Math.sin(t * 1.05) * SWAY + Math.sin(t * 2.6) * SWAY * 0.4);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

  const sunX = wx + ww * 0.74;
  const sunY = wy + wh * 0.26;
  ctx.drawImage(sunGlow, sunX - 80, sunY - 80, 160, 160);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 20, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 240, 205, 0.95)';
  ctx.fill();

  spaced(t, SPEED_CLOUD, 300, drawCloud);

  // Far ridge
  ctx.fillStyle = '#96a5ba';
  ctx.beginPath();
  ctx.moveTo(wx - 4, wy + wh + 4);
  for (let x = 0; x <= ww + 24; x += 24) {
    const u = x + t * SPEED_FAR;
    const y = wy + wh * 0.52 - (Math.sin(u * 0.004 + 1.2) * 0.5 + 0.5) * wh * 0.17 - Math.sin(u * 0.0013 + 0.4) * wh * 0.05;
    ctx.lineTo(wx + x, y);
  }
  ctx.lineTo(wx + ww + 4, wy + wh + 4);
  ctx.closePath();
  ctx.fill();

  // Mid hills
  ctx.fillStyle = '#5e7a56';
  ctx.beginPath();
  ctx.moveTo(wx - 4, wy + wh + 4);
  for (let x = 0; x <= ww + 24; x += 24) ctx.lineTo(wx + x, hillY(x, t));
  ctx.lineTo(wx + ww + 4, wy + wh + 4);
  ctx.closePath();
  ctx.fill();
  spaced(t, SPEED_HILL, 130, drawHillTree);

  // Near treeline
  const tb = wy + wh * 0.76;
  ctx.fillStyle = '#31503f';
  ctx.fillRect(wx - 4, tb, ww + 8, wy + wh - tb + 8);
  spaced(t, SPEED_TREE, 54, drawTreeDome);

  // Telegraph poles with sagging wires
  spaced(t, SPEED_POLE, 380, drawPole);

  // Ballast, sleepers, rails
  const by = wy + wh * 0.86;
  ctx.fillStyle = '#5a4f45';
  ctx.fillRect(wx - 4, by, ww + 8, wy + wh - by + 8);
  spaced(t, SPEED_SLEEPER, 26, drawSleeper);
  ctx.fillStyle = '#241f1a';
  ctx.fillRect(wx - 4, by + 2, ww + 8, 5);
  ctx.fillStyle = 'rgba(216, 201, 180, 0.75)';
  ctx.fillRect(wx - 4, by + 2, ww + 8, 1.5);

  // Two faint glass streaks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.18, wy - 10);
  ctx.lineTo(wx + ww * 0.3, wy - 10);
  ctx.lineTo(wx + ww * 0.1, wy + wh + 10);
  ctx.lineTo(wx - ww * 0.02, wy + wh + 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.62, wy - 10);
  ctx.lineTo(wx + ww * 0.68, wy - 10);
  ctx.lineTo(wx + ww * 0.5, wy + wh + 10);
  ctx.lineTo(wx + ww * 0.44, wy + wh + 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Wooden frame, brass bead, corner screws
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#191009';
  ctx.beginPath();
  ctx.roundRect(wx - 7, wy - 7, ww + 14, wh + 14, WINDOW_RADIUS + 7);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(190, 158, 106, 0.75)';
  ctx.beginPath();
  ctx.roundRect(wx + 1, wy + 1, ww - 2, wh - 2, WINDOW_RADIUS - 3);
  ctx.stroke();
  ctx.fillStyle = '#0e0a07';
  const screws = [[wx + 18, wy + 18], [wx + ww - 18, wy + 18], [wx + 18, wy + wh - 18], [wx + ww - 18, wy + wh - 18]];
  for (let i = 0; i < screws.length; i++) {
    ctx.beginPath();
    ctx.arc(screws[i][0], screws[i][1], 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass coach plate under the window
  const px = wx + ww / 2 - 175;
  const py = wy + wh + 26;
  ctx.beginPath();
  ctx.roundRect(px, py, 350, 34, 6);
  ctx.fillStyle = '#241a12';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 158, 106, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#cdb68c';
  ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COACH 4 · CASCADE & COAST LINE · SEAT 22A', px + 175, py + 17);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
