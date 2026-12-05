/**
 * An orb web that spins itself. Every thread is a pure function of the build clock: anchor
 * and frame threads, then radials spoke by spoke, a coarse auxiliary spiral inward, the fine
 * capture spiral outward, and finally the hub. After the build the web lives: breezes arrive
 * on a deterministic schedule, every sampled point sways tangentially, and dew glints
 * twinkle on the capture spiral. The whole sequence loops with a fade.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPOKES = 24;          // radials
const FRAME_END = 2.2;      // seconds: frame threads done
const RADIAL_END = 6.0;     // seconds: radials done
const AUX_START = 5.6;      // auxiliary spiral window
const AUX_END = 8.2;
const CAP_START = 7.9;      // capture spiral window
const CAP_END = 12.3;
const HUB_START = 12.0;     // hub tightening window
const HUB_END = 13.0;
const LIVE_END = 26.4;      // seconds of living web before the loop fade
const FADE_T = 1.2;         // seconds of fade before a fresh web
const GUST_EVERY = 2.8;     // seconds between breezes
const GUST_AMPLITUDE = 10;  // px of sway at the rim at unit scale
const DEW_COUNT = 110;      // dew glints on the capture spiral
const CAP_TURNS = 15;       // capture spiral turns
const WARMUP = 8.0;         // seconds of build already spun when the page opens
// ---------------------------------------------------------------------------------------------

const LOOP = LIVE_END + FADE_T;
const AUX_P = 96;
const CAP_P = CAP_TURNS * 24;
const hubFrac = { x: 0.66, y: 0.5 };

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const silkReadout = document.querySelector('[data-silk]');
const phaseReadout = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;
let hubX = 0;
let hubY = 0;
let R = 1;

const hash01 = (n) => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

const spokes = [];
for (let i = 0; i < SPOKES; i++) {
  const ang = (i / SPOKES) * Math.PI * 2 + (hash01(i * 5 + 2) - 0.5) * 0.1;
  let len = 0.86 + hash01(i * 9 + 4) * 0.16;
  if (Math.cos(ang) < -0.15) len *= 0.78;
  spokes.push({ ang, len });
}
const anchorAng = [-1.62, -0.68, -0.06, 0.6, 1.64].map((a, i) => a + (hash01(i * 11 + 7) - 0.5) * 0.1);

const dew = [];
for (let i = 0; i < DEW_COUNT; i++) {
  dew.push({
    s: hash01(i * 13 + 5),
    ph: hash01(i * 17 + 3) * 6.28,
    sp: 0.7 + hash01(i * 19 + 9) * 1.6,
    bright: i < 10,
  });
}

function gustEnv(t) {
  let e = 0;
  const k0 = Math.floor(t / GUST_EVERY);
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    const gk = k * GUST_EVERY + hash01(k * 3 + 1) * 1.4;
    if (t >= gk) e += (0.4 + hash01(k * 7 + 3) * 0.6) * Math.exp(-(t - gk) / 0.85);
  }
  return Math.min(1, e);
}

// Tangential sway for a point at normalized radius r and angle ang.
function dispAt(r, ang, t) {
  const sway = GUST_AMPLITUDE * unit * gustEnv(t) * (0.2 + 0.8 * r) + 1.2 * unit;
  return sway * Math.sin(t * 6.5 + r * R * 0.05 + ang * 2) * r;
}

function ptAt(rNorm, ang, disp, out) {
  const rr = rNorm * R;
  out.x = hubX + Math.cos(ang) * rr - Math.sin(ang) * disp;
  out.y = hubY + Math.sin(ang) * rr + Math.cos(ang) * disp;
}

function progress(tc, start, dur) {
  return Math.max(0, Math.min(1, (tc - start) / dur));
}

function drawFrameThreads(tc, t, a) {
  for (let k = 0; k < anchorAng.length; k++) {
    const p = progress(tc, 0.15 + k * 0.38, 0.55);
    if (p <= 0) continue;
    const ang = anchorAng[k];
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let reach = 1e9;
    if (dx > 1e-4) reach = Math.min(reach, (W + 40 - hubX) / dx);
    if (dx < -1e-4) reach = Math.min(reach, (-40 - hubX) / dx);
    if (dy > 1e-4) reach = Math.min(reach, (H + 40 - hubY) / dy);
    if (dy < -1e-4) reach = Math.min(reach, (-40 - hubY) / dy);
    const e = Math.min(1, progress(tc, 0.15 + k * 0.38, 0.6));
    const ex = hubX + dx * reach * e;
    const ey = hubY + dy * reach * e;
    const sag = 10 * unit * (1 - Math.abs(dy)) * e;
    ctx.globalAlpha = a * (0.3 + 0.14 * Math.sin(ang - t * 0.22));
    ctx.strokeStyle = '#e2ece5';
    ctx.lineWidth = 1.4 * unit;
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.quadraticCurveTo((hubX + ex) / 2 - dy * sag, (hubY + ey) / 2 + dx * sag, ex, ey);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSpokes(tc, t, a) {
  const p = { x: 0, y: 0 };
  for (let i = 0; i < SPOKES; i++) {
    const sp = spokes[i];
    const e = progress(tc, 1.6 + i * (4.4 * 0.92) / SPOKES, 0.55);
    if (e <= 0) continue;
    const reach = sp.len * R * (0.2 + 0.8 * (1 - (1 - e) * (1 - e)));
    const steps = Math.max(2, Math.ceil(reach / 14));
    const sheen = Math.max(0.16, 0.26 + 0.16 * Math.sin(sp.ang - t * 0.22));
    ctx.globalAlpha = a * sheen;
    ctx.strokeStyle = '#e2ece5';
    ctx.lineWidth = 1.3 * unit;
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const rr = (s / steps) * reach;
      const rNorm = rr / R;
      ptAt(rNorm, sp.ang, dispAt(rNorm, sp.ang, t), p);
      if (s === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSpiral(tc, t, a, start, end, r0, r1, turns, points, alpha, width) {
  const q = progress(tc, start, end - start);
  if (q <= 0) return q;
  const p = { x: 0, y: 0 };
  ctx.globalAlpha = a * alpha;
  ctx.strokeStyle = '#d8e4dd';
  ctx.lineWidth = width * unit;
  ctx.beginPath();
  const show = Math.floor(q * points);
  for (let j = 0; j <= show; j++) {
    const s = j / points;
    const rad = (r0 + (r1 - r0) * s) * (1 + 0.015 * Math.sin(j * 2.7));
    const ang = s * turns * Math.PI * 2 - Math.PI / 2;
    ptAt(rad, ang, dispAt(rad, ang, t), p);
    if (j === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  return q;
}

function drawDew(tc, t, a) {
  const q = progress(tc, CAP_START, CAP_END - CAP_START);
  if (q <= 0) return;
  const p = { x: 0, y: 0 };
  ctx.fillStyle = '#dfeaff';
  for (const d of dew) {
    if (d.s > q) continue;
    const fadeIn = Math.min(1, (q - d.s) / 0.03);
    const tw = 0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(t * d.sp + d.ph), 3);
    const alpha = fadeIn * tw * a;
    if (alpha < 0.04) continue;
    const rad = 0.32 + (0.94 - 0.32) * d.s;
    const ang = d.s * CAP_TURNS * Math.PI * 2 - Math.PI / 2;
    ptAt(rad, ang, dispAt(rad, ang, t), p);
    ctx.globalAlpha = alpha * 0.8;
    ctx.fillRect(p.x - 1.3 * unit, p.y - 1.3 * unit, 2.6 * unit, 2.6 * unit);
    if (d.bright && tw > 0.75) {
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = '#eef4ff';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(p.x - 5 * unit, p.y);
      ctx.lineTo(p.x + 5 * unit, p.y);
      ctx.moveTo(p.x, p.y - 5 * unit);
      ctx.lineTo(p.x, p.y + 5 * unit);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

const foliage = document.createElement('canvas');
function paintFoliage() {
  foliage.width = Math.round(W * DPR);
  foliage.height = Math.round(H * DPR);
  const f = foliage.getContext('2d');
  f.setTransform(DPR, 0, 0, DPR, 0, 0);
  const blobs = [
    [-0.05, -0.08, 0.34], [1.04, -0.1, 0.3], [-0.06, 1.05, 0.28], [1.02, 1.06, 0.34],
  ];
  for (const [fx, fy, fr] of blobs) {
    const g = f.createRadialGradient(fx * W, fy * H, 0, fx * W, fy * H, fr * Math.max(W, H));
    g.addColorStop(0, 'rgba(16, 26, 18, 0.85)');
    g.addColorStop(1, 'rgba(16, 26, 18, 0)');
    f.fillStyle = g;
    f.fillRect(0, 0, W, H);
  }
}

function draw(tc, t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(foliage, 0, 0, W, H);
  const glowS = R * 2.7;
  ctx.globalAlpha = Math.min(1, tc / 0.5);
  ctx.drawImage(webGlow, hubX - glowS / 2, hubY - glowS / 2, glowS, glowS);
  ctx.globalAlpha = 1;
  const fadeOut = tc > LIVE_END ? Math.max(0, 1 - (tc - LIVE_END) / FADE_T) : 1;
  const a = Math.min(1, tc / 0.5) * fadeOut;

  drawFrameThreads(tc, t, a);
  drawSpokes(tc, t, a);
  const qa = drawSpiral(tc, t, a, AUX_START, AUX_END, 0.82, 0.34, 4.5, AUX_P, 0.32, 1.2);
  const qc = drawSpiral(tc, t, a, CAP_START, CAP_END, 0.32, 0.94, CAP_TURNS, CAP_P, 0.6, 1.5);
  const qh = progress(tc, HUB_START, HUB_END - HUB_START);
  if (qh > 0) {
    const p = { x: 0, y: 0 };
    ctx.globalAlpha = a * 0.6 * qh;
    ctx.strokeStyle = '#e2ece5';
    ctx.lineWidth = 1.4 * unit;
    ctx.beginPath();
    for (let j = 0; j <= 14; j++) {
      const s = j / 14;
      const rr = (4 + 10 * s) * unit * qh;
      const ang = s * Math.PI * 2.6;
      ptAt(rr / R, ang, dispAt(rr / R, ang, t), p);
      if (j === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  drawDew(tc, t, a);

  // Spider: a small mark resting at the hub once the build is done.
  if (tc > HUB_END) {
    const sa = a * Math.min(1, (tc - HUB_END) / 0.6);
    const s = 18 * unit;
    ctx.globalAlpha = 0.35 * sa;
    ctx.drawImage(hubGlow, hubX - s / 2, hubY - s / 2, s, s);
    ctx.globalAlpha = sa * 0.9;
    ctx.fillStyle = '#141a14';
    ctx.beginPath();
    ctx.arc(hubX + Math.sin(t * 0.8) * 3 * unit, hubY + Math.cos(t * 0.6) * 3 * unit, 2.6 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const silkPx = spokes.reduce((sum, sp) => sum + sp.len * R, 0)
    + Math.PI * 2 * 0.63 * R * CAP_TURNS * qc
    + Math.PI * 2 * 0.58 * R * 4.5 * qa;
  silkReadout.textContent = (silkPx * 0.0022).toFixed(1);
  let phase = 'frame threads';
  if (tc >= HUB_END) phase = 'under load';
  else if (tc >= CAP_START) phase = 'capture spiral';
  else if (tc >= AUX_START) phase = 'auxiliary spiral';
  else if (tc >= 1.6) phase = 'radials';
  phaseReadout.textContent = phase;
}

const hubGlow = document.createElement('canvas');
hubGlow.width = 48;
hubGlow.height = 48;
{
  const g2 = hubGlow.getContext('2d');
  const grad = g2.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, 'rgba(223, 234, 255, 0.5)');
  grad.addColorStop(1, 'rgba(223, 234, 255, 0)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 48, 48);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  hubX = hubFrac.x * W;
  hubY = hubFrac.y * H;
  R = Math.min(W * 0.5, H * 0.62);
  paintFoliage();
  paintWebGlow();
}

const webGlow = document.createElement('canvas');
function paintWebGlow() {
  webGlow.width = 256;
  webGlow.height = 256;
  const g2 = webGlow.getContext('2d');
  g2.clearRect(0, 0, 256, 256);
  const grad = g2.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(178, 204, 188, 0.14)');
  grad.addColorStop(0.55, 'rgba(178, 204, 188, 0.05)');
  grad.addColorStop(1, 'rgba(178, 204, 188, 0)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 256, 256);
}

new ResizeObserver(layout).observe(hero);
layout();

let last = performance.now();
let simT = WARMUP;
draw(simT, simT);
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  draw(simT % LOOP, simT);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
