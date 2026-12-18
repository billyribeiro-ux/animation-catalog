/**
 * Parking garage seen straight down its spiral ramp.
 *
 * The garage is one Archimedean spiral band drawn on a canvas: the ticket takes its day stamp
 * at the mouth, the car descends along the ramp with its headlight sweeping the concentric
 * walls, stencilled levels and parked cars pass by, and at ground level the core floods with
 * daylight as the exit barrier swings aside. Everything is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TURNS = 3.2; // spiral turns from mouth to core
const R_OUT = 0.96; // ramp mouth radius, fraction of the disc radius
const R_IN = 0.2; // ramp end radius at the core
const BAND = 0.115; // ramp width, fraction of the disc radius
const ZOOM_TOP = 1.04; // scene zoom at the top of the descent
const ZOOM_END = 0.9; // scene zoom at ground level
const CAR_U0 = 0.02; // car's ramp parameter at scroll 0
const CAR_U1 = 0.975; // car's ramp parameter at ground level
const BARRIER_AT = 0.8; // scroll fraction where the exit barrier starts to swing
const BARRIER_SPAN = 0.14; // scroll span of the swing
const DROP_M = 11.6; // metres of descent shown in the depth readout
const LEVELS = ['P4', 'P3', 'P2', 'P1'];
const STENCIL_U = [0.045, 0.3, 0.555, 0.81]; // ramp positions of the painted level marks
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const BG = '#101216';
const FLOOR_C = '#282d34';
const FLOOR_E = '#1c2026';
const RAMP = '#31373f';
const EDGE = 'rgba(198, 208, 216, 0.42)';
const SANS = '"Inter Var", system-ui, sans-serif';

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.panel');
const stageEls = Array.from(document.querySelectorAll('[data-stage]'));
const lvlEls = Array.from(document.querySelectorAll('[data-lvl]'));
const depthEl = document.querySelector('[data-depth]');
const railEl = document.querySelector('[data-rail]');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let W = 2;
let H = 2;
let U = 1;
let cx = 1;
let cy = 1;
let R = 1;
let progress = 0;
let needsDraw = true;
let world = null;
let cars = [];
let cols = [];

const noiseImg = new Image();
let noiseReady = false;
noiseImg.onload = () => {
  noiseReady = true;
  needsDraw = true;
};
noiseImg.src = '/assets/noise.png';

function spiralPoint(u) {
  const ang = -Math.PI / 2 + u * TURNS * TAU;
  const r = R * (R_OUT - u * (R_OUT - R_IN));
  return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, ang, r };
}

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.max(0.6, Math.min(W / 1280, H / 720));
  const box = panel.getBoundingClientRect();
  const x0 = 40;
  const x1 = Math.max(x0 + 240, box.left - 36);
  cx = (x0 + x1) / 2;
  cy = H * 0.5;
  R = Math.min((x1 - x0) / 2, (H - 90) / 2) * 0.94;
  const N = 260;
  const uMin = -0.055;
  const span = 1 - uMin;
  const pts = [];
  const tans = [];
  for (let i = 0; i <= N; i++) pts.push(spiralPoint(uMin + (i / N) * span));
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(N, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    tans.push([dx / l, dy / l]);
  }
  world = { pts, tans, N, uMin, span };
  // Parked cars, in the floor gap just inside three of the ramp whorls.
  cars = [];
  const whorls = [0, 1, 2];
  const angleSets = [
    [0.45, 1.5, 2.6, 3.7, 4.35],
    [0.9, 2.0, 3.1, 4.2, 5.3],
    [0.3, 1.4, 2.5, 3.6, 5.6],
  ];
  const paints = ['#3a4149', '#4a4f57', '#564a3e', '#39424a', '#52483c', '#444d44'];
  let paintIdx = 0;
  whorls.forEach((L, k) => {
    angleSets[k].forEach((theta) => {
      const frac = (((theta + Math.PI / 2) % TAU) + TAU) % TAU / TAU;
      const u = (L + frac) / TURNS;
      const r = R * (R_OUT - u * (R_OUT - R_IN)) - (BAND / 2 + 0.055) * R;
      cars.push({
        x: cx + Math.cos(theta) * r,
        y: cy + Math.sin(theta) * r,
        a: theta + Math.PI / 2,
        col: paints[paintIdx++ % paints.length],
      });
    });
  });
  // Columns on a loose grid.
  cols = [];
  for (let k = 0; k < 12; k++) {
    const ang = k * (TAU / 12) + 0.26;
    const r = (k % 2 === 0 ? 0.88 : 0.62) * R;
    cols.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
  }
  needsDraw = true;
}

function pointIndex(u) {
  const i = Math.round(((u - world.uMin) / world.span) * world.N);
  return Math.max(0, Math.min(world.N, i));
}

function carU(p) {
  const e = clamp01(p / 0.97);
  const s = e * e * (3 - 2 * e);
  return CAR_U0 + (CAR_U1 - CAR_U0) * s;
}

function pathSpiral() {
  const { pts } = world;
  ctx.beginPath();
  pts.forEach((q, i) => {
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
}

function edgePath(side) {
  const { pts, tans } = world;
  const off = ((BAND * R) / 2) * side;
  ctx.beginPath();
  pts.forEach((q, i) => {
    const x = q.x - tans[i][1] * off;
    const y = q.y + tans[i][0] * off;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawStencils() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  STENCIL_U.forEach((uS, k) => {
    const q = world.pts[pointIndex(uS)];
    const tn = world.tans[pointIndex(uS)];
    let a = Math.atan2(tn[1], tn[0]);
    a = Math.atan2(Math.sin(a), Math.cos(a));
    if (a > Math.PI / 2) a -= Math.PI;
    if (a < -Math.PI / 2) a += Math.PI;
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(226, 229, 226, 0.5)';
    ctx.font = `700 ${Math.round(R * 0.15)}px ${SANS}`;
    ctx.fillText(LEVELS[k], 0, 0);
    ctx.restore();
  });
}

function drawChevrons() {
  ctx.strokeStyle = 'rgba(226, 229, 226, 0.3)';
  ctx.lineWidth = Math.max(1.5, 2 * U);
  ctx.lineCap = 'round';
  for (let u = 0.07; u < 0.97; u += 0.047) {
    let near = false;
    for (const su of STENCIL_U) if (Math.abs(u - su) < 0.06) near = true;
    if (near) continue;
    const i = pointIndex(u);
    const q = world.pts[i];
    const tn = world.tans[i];
    const nx = -tn[1];
    const ny = tn[0];
    ctx.beginPath();
    ctx.moveTo(q.x - tn[0] * 6 * U + nx * 6 * U, q.y - tn[1] * 6 * U + ny * 6 * U);
    ctx.lineTo(q.x + tn[0] * 5 * U, q.y + tn[1] * 5 * U);
    ctx.lineTo(q.x - tn[0] * 6 * U - nx * 6 * U, q.y - tn[1] * 6 * U - ny * 6 * U);
    ctx.stroke();
  }
}

function drawCars() {
  const L = R * 0.085;
  const Wd = R * 0.037;
  cars.forEach((c) => {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.a);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, Wd * 0.14, L * 0.55, Wd * 0.75, 0, 0, TAU);
    ctx.fill();
    rr(-L / 2, -Wd / 2, L, Wd, Wd * 0.3);
    ctx.fillStyle = c.col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 15, 18, 0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(226, 232, 238, 0.16)';
    ctx.fillRect(-L * 0.3, -Wd * 0.3, L * 0.45, Wd * 0.6);
    ctx.restore();
  });
}

function drawColumns() {
  cols.forEach((c) => {
    ctx.beginPath();
    ctx.arc(c.x, c.y, R * 0.016, 0, TAU);
    ctx.fillStyle = '#14171b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 220, 230, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(c.x, c.y, R * 0.016, -2.4, -0.6);
    ctx.stroke();
  });
}

function drawHeadlight(p) {
  const i = pointIndex(carU(p));
  const q = world.pts[i];
  const tn = world.tans[i];
  const L = R * 0.078;
  const noseX = q.x + tn[0] * L * 0.55;
  const noseY = q.y + tn[1] * L * 0.55;
  const a0 = Math.atan2(tn[1], tn[0]);
  const len = R * 0.52;
  const spread = 0.22;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(noseX, noseY, R * 0.01, noseX, noseY, len);
  g.addColorStop(0, 'rgba(255, 228, 170, 0.34)');
  g.addColorStop(1, 'rgba(255, 228, 170, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(noseX, noseY);
  ctx.arc(noseX, noseY, len, a0 - spread, a0 + spread);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(noseX, noseY);
  ctx.arc(noseX, noseY, len, a0 - spread, a0 + spread);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 232, 190, 0.85)';
  ctx.lineWidth = 1.8;
  edgePath(1);
  ctx.stroke();
  edgePath(-1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 226, 170, 0.12)';
  ctx.lineWidth = BAND * R;
  pathSpiral();
  ctx.stroke();
  ctx.restore();
}

function drawCore(p) {
  const coreR = (R_IN - BAND / 2) * R;
  const t3 = smooth(0.68, 0.85, p);
  ctx.fillStyle = '#15181c';
  ctx.beginPath();
  ctx.arc(cx, cy, coreR + 2, 0, TAU);
  ctx.fill();
  if (t3 > 0) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 1.15);
    g.addColorStop(0, `rgba(244, 228, 190, ${(0.9 * t3).toFixed(3)})`);
    g.addColorStop(0.7, `rgba(244, 228, 190, ${(0.5 * t3).toFixed(3)})`);
    g.addColorStop(1, 'rgba(244, 228, 190, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 1.15, 0, TAU);
    ctx.fill();
  }
  if (t3 > 0.4) {
    ctx.fillStyle = `rgba(40, 42, 46, ${t3.toFixed(3)})`;
    ctx.font = `700 ${Math.round(coreR * 0.5)}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', cx, cy);
  }
}

function drawBarrier(p) {
  const lift = smooth(BARRIER_AT, BARRIER_AT + BARRIER_SPAN, p);
  const ep = world.pts[world.N];
  const tn = world.tans[world.N];
  let nx = -tn[1];
  let ny = tn[0];
  if ((cx - ep.x) * nx + (cy - ep.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const half = (BAND * R) / 2;
  const px = ep.x + nx * half;
  const py = ep.y + ny * half;
  const baseA = Math.atan2(-ny, -nx);
  const armL = BAND * R * 1.12;
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(px, py, R * 0.016, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 226, 232, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(baseA + lift * 1.75);
  const seg = armL / 6;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#181b1f' : '#e8b93c';
    ctx.fillRect(i * seg + 2, -R * 0.011, seg - 3, R * 0.022);
  }
  ctx.strokeStyle = 'rgba(230, 230, 230, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(2, -R * 0.011, armL - 4, R * 0.022);
  ctx.restore();
  ctx.fillStyle = lift > 0.5 ? '#59d97c' : '#e05545';
  ctx.beginPath();
  ctx.arc(px, py, R * 0.007, 0, TAU);
  ctx.fill();
}

function drawCar(p) {
  const i = pointIndex(carU(p));
  const q = world.pts[i];
  const tn = world.tans[i];
  const hd = Math.atan2(tn[1], tn[0]);
  const L = R * 0.078;
  const Wd = R * 0.04;
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(hd);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(-L * 0.05, Wd * 0.18, L * 0.62, Wd * 0.72, 0, 0, TAU);
  ctx.fill();
  rr(-L / 2, -Wd / 2, L, Wd, Wd * 0.32);
  ctx.fillStyle = '#cdd2d6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 24, 28, 0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#2a2f36';
  rr(-L * 0.16, -Wd * 0.34, L * 0.42, Wd * 0.68, Wd * 0.2);
  ctx.fill();
  ctx.fillStyle = '#ffedc2';
  ctx.beginPath();
  ctx.arc(L * 0.44, -Wd * 0.26, Wd * 0.13, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(L * 0.44, Wd * 0.26, Wd * 0.13, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#b23a2a';
  ctx.fillRect(-L / 2, -Wd * 0.34, Wd * 0.12, Wd * 0.24);
  ctx.fillRect(-L / 2, Wd * 0.1, Wd * 0.12, Wd * 0.24);
  ctx.restore();
}

let lastLvl = '';
let lastDepth = '';

function updateDom(p) {
  const bands = [
    [-0.2, 0.34],
    [0.34, 0.7],
    [0.7, 1.2],
  ];
  const f = 0.05;
  stageEls.forEach((el, i) => {
    const ain = i === 0 ? 1 : smooth(bands[i][0], bands[i][0] + f, p);
    const aout = i === stageEls.length - 1 ? 1 : 1 - smooth(bands[i][1] - f, bands[i][1], p);
    const al = Math.min(ain, aout);
    el.style.opacity = al.toFixed(3);
    el.style.visibility = al > 0.02 ? 'visible' : 'hidden';
    el.style.transform = `translateY(${(((1 - ain) * 16 + (1 - aout) * -12)).toFixed(1)}px)`;
  });
  const lvl = p >= 0.985 ? 'STREET' : LEVELS[Math.min(3, Math.floor(p * 4))];
  if (lvl !== lastLvl) {
    lastLvl = lvl;
    lvlEls.forEach((el) => (el.textContent = lvl));
  }
  const depth = `${(p * DROP_M).toFixed(1)} m`;
  if (depth !== lastDepth) {
    lastDepth = depth;
    depthEl.textContent = depth;
  }
  railEl.style.transform = `scaleX(${p.toFixed(4)})`;
}

function render(p) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  const zoom = ZOOM_TOP + (ZOOM_END - ZOOM_TOP) * p;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  // The concrete disc.
  const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.03);
  g.addColorStop(0, FLOOR_C);
  g.addColorStop(1, FLOOR_E);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.02, 0, TAU);
  ctx.fill();
  if (noiseReady) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.02, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = 0.16;
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(noiseImg, cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
  }
  // The spiral ramp band and its two wall edges.
  ctx.strokeStyle = RAMP;
  ctx.lineWidth = BAND * R;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  pathSpiral();
  ctx.stroke();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.4;
  edgePath(1);
  ctx.stroke();
  edgePath(-1);
  ctx.stroke();
  drawStencils();
  drawChevrons();
  drawColumns();
  drawCars();
  drawHeadlight(p);
  drawCore(p);
  drawBarrier(p);
  drawCar(p);
  ctx.restore();
  // Vignette and grain.
  const v = ctx.createRadialGradient(cx, cy, R * 0.7 * zoom, cx, cy, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(16, 18, 22, 0)');
  v.addColorStop(1, 'rgba(10, 12, 15, 0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  if (noiseReady) {
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(noiseImg, 0, 0, W, H);
    ctx.restore();
  }
  updateDom(p);
}

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
  needsDraw = true;
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => (needsDraw = true));

layout();
onScroll();
render(progress);

(function frame() {
  if (needsDraw) {
    needsDraw = false;
    render(progress);
  }
  requestAnimationFrame(frame);
})();
