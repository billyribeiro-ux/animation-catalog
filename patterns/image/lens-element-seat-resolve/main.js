/**
 * Lens element seat resolve. An optics bench assembles a photographic objective over a test
 * photo. Every mark on the page is a pure function of scroll progress: four loose glass
 * elements lift out of the bench rack one by one, travel level above the barrel mouth and
 * drop into their seats, and each landing drives its correction of the projection on the
 * test screen — chromatic fringes collapse first, spherical blur pulls in next, the field
 * squares last.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // scroll track length, in viewport heights
const FLIGHT = [      // scroll window in which each element lifts, travels and drops
  [0.020, 0.220],
  [0.240, 0.420],
  [0.460, 0.660],
  [0.740, 0.920],
];
const RISE = 0.4; // share of a flight window spent rising off the rack
const RUN = 0.2; // share spent traversing level above the barrel
const CORRECTIONS = [ // fault each landing clears: key progress, span, share of the fault
  { key: 0.24, span: 0.13, share: 0.45, fault: 'chroma' },
  { key: 0.44, span: 0.2, share: 0.55, fault: 'chroma' },
  { key: 0.66, span: 0.17, share: 1.0, fault: 'blur' },
  { key: 0.92, span: 0.07, share: 1.0, fault: 'bow' },
];
const FRINGE = 0.058; // chromatic magnification at full fault, share of the frame width
const BLUR_PX = 5.5; // blur radius at full fault
const BOW_PX = 13; // field bow at the frame edge at full fault
// ---------------------------------------------------------------------------------------------

const ss = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, u) => a + (b - a) * u;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('.copy');
const stateEls = [0, 1, 2, 3].map((i) => document.querySelector('[data-st="' + i + '"]'));
const measureEl = document.querySelector('[data-measure]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STATE_COLOR = { SEATED: '#8fd8cf', 'IN FLIGHT': '#e8c476', 'ON BENCH': '#8a949c' };

// Offscreen plates: the test photo, and the warped / channel-split projection.
function plate(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
const photoC = plate(320, 240);
const warpC = plate(352, 264);
const warp2C = plate(352, 264);
const chRC = plate(352, 264);
const chGC = plate(352, 264);
const chBC = plate(352, 264);

(function paintPhoto() {
  const c = photoC.getContext('2d');
  const w = 320;
  const h = 240;
  let g = c.createLinearGradient(0, 0, 0, 152);
  g.addColorStop(0, '#070d24');
  g.addColorStop(0.55, '#1c2c55');
  g.addColorStop(0.85, '#4a3a5e');
  g.addColorStop(1, '#8a5a44');
  c.fillStyle = g;
  c.fillRect(0, 0, w, 152);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  c.fillStyle = '#fff4e0';
  for (let i = 0; i < 46; i++) {
    c.globalAlpha = 0.22 + rnd() * 0.5;
    c.fillRect(rnd() * w, rnd() * 118, 1.4, 1.4);
  }
  c.globalAlpha = 1;
  g = c.createRadialGradient(224, 74, 6, 224, 74, 78);
  g.addColorStop(0, 'rgba(244, 234, 210, 0.55)');
  g.addColorStop(1, 'rgba(244, 234, 210, 0)');
  c.fillStyle = g;
  c.fillRect(140, 0, 170, 150);
  c.fillStyle = '#f2e9d2';
  c.beginPath();
  c.arc(224, 74, 24, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(201, 188, 158, 0.5)';
  [[216, 66, 5], [232, 80, 4], [226, 62, 2.5]].forEach(([x, y, r]) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  });
  c.fillStyle = 'rgba(186, 158, 178, 0.16)';
  [[90, 60, 120, 12], [240, 98, 140, 10], [150, 34, 90, 8]].forEach(([x, y, rx, ry]) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  });
  c.fillStyle = '#1b2438';
  c.beginPath();
  c.moveTo(0, 152);
  c.lineTo(0, 118);
  c.lineTo(48, 96);
  c.lineTo(110, 124);
  c.lineTo(170, 92);
  c.lineTo(238, 120);
  c.lineTo(290, 100);
  c.lineTo(320, 118);
  c.lineTo(320, 152);
  c.closePath();
  c.fill();
  c.fillStyle = '#111726';
  c.beginPath();
  c.moveTo(0, 152);
  c.lineTo(0, 132);
  c.lineTo(60, 112);
  c.lineTo(128, 138);
  c.lineTo(196, 116);
  c.lineTo(262, 138);
  c.lineTo(320, 126);
  c.lineTo(320, 152);
  c.closePath();
  c.fill();
  g = c.createLinearGradient(0, 152, 0, 240);
  g.addColorStop(0, '#243349');
  g.addColorStop(0.5, '#142033');
  g.addColorStop(1, '#0a1220');
  c.fillStyle = g;
  c.fillRect(0, 152, w, 88);
  c.fillStyle = '#f0e2b4';
  for (let i = 0; i < 16; i++) {
    const y = 154 + i * 5.4;
    const wd = Math.max(3, 26 - i * 1.2 + rnd() * 8);
    c.globalAlpha = Math.max(0.06, 0.5 - i * 0.026);
    c.fillRect(224 - wd / 2 + (rnd() - 0.5) * 10, y, wd, 2.2);
  }
  c.globalAlpha = 1;
  c.strokeStyle = 'rgba(160, 190, 220, 0.14)';
  c.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const y = 160 + i * 11;
    c.beginPath();
    c.moveTo(20 + rnd() * 60, y);
    c.lineTo(120 + rnd() * 180, y);
    c.stroke();
  }
})();

const G = {};
let W = 1;
let H = 1;
let narrow = false;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  narrow = W < 700;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cb = copy.getBoundingClientRect();
  if (narrow) {
    G.ax0 = 10;
    G.ay0 = Math.min(H * 0.44, cb.bottom + 10);
    G.aw = W - 20;
    G.ah = Math.max(120, H - G.ay0 - 8);
  } else {
    G.ax0 = Math.min(W - 250, cb.right + 26);
    G.ay0 = 0;
    G.aw = W - G.ax0 - 16;
    G.ah = H;
  }
  const X = (f) => G.ax0 + f * G.aw;
  const Y = (f) => G.ay0 + f * G.ah;
  G.beamY = Y(0.7);
  G.railY = Y(0.952);
  G.railH = Math.max(10, 0.02 * G.ah);
  G.railX0 = G.ax0 + 8;
  G.railX1 = W - 2;
  G.pw = 0.14 * G.aw;
  G.px0 = X(0);
  G.px1 = G.px0 + G.pw;
  G.pTop = G.beamY - 0.115 * G.ah;
  G.pBot = G.railY - 2;
  G.rk0 = G.px1 + 0.025 * G.aw;
  G.rkW = 0.17 * G.aw;
  G.rkTop = G.railY - 0.055 * G.ah;
  G.rkBot = G.railY;
  G.ew = Math.max(9, 0.021 * G.aw);
  G.eh = Math.max(30, 0.086 * G.ah);
  G.parkCy = G.rkBot - 0.014 * G.ah - G.eh / 2;
  G.slotPitch = G.rkW / 4;
  G.flyY = Y(0.3);
  G.bw = 0.155 * G.aw;
  G.bx0 = G.rk0 + G.rkW + 0.025 * G.aw;
  G.bx1 = G.bx0 + G.bw;
  G.cx = (G.bx0 + G.bx1) / 2;
  G.mTop = G.beamY - 0.29 * G.ah;
  G.bBot = G.railY - 0.008 * G.ah;
  G.boreX0 = G.bx0 + 0.12 * G.bw;
  G.boreX1 = G.bx1 - 0.12 * G.bw;
  G.boreY0 = G.mTop + 0.016 * G.ah;
  G.boreY1 = G.bBot - 0.035 * G.ah;
  G.seatH = Math.max(24, 0.078 * G.ah);
  G.seatY = [0, 1, 2, 3].map(
    (i) => G.boreY1 - 0.045 * G.ah - G.seatH / 2 - i * 0.095 * G.ah
  );
  G.sx0 = G.bx1 + 0.045 * G.aw;
  G.sx1 = W - 14;
  G.sy0 = Y(0.36);
  G.sy1 = Y(0.93);
  const pad = Math.max(8, 0.024 * G.aw);
  let iw = G.sx1 - G.sx0 - 2 * pad;
  let ih = iw * 0.75;
  const maxH = G.sy1 - G.sy0 - 2 * pad - 0.02 * G.ah;
  if (ih > maxH) {
    ih = maxH;
    iw = ih / 0.75;
  }
  G.pr = {
    x: (G.sx0 + G.sx1) / 2 - iw / 2,
    y: (G.sy0 + G.sy1) / 2 - ih / 2 + 0.01 * G.ah,
    w: iw,
    h: ih,
  };
}

function faults(p) {
  const f = { chroma: 1, blur: 1, bow: 1 };
  CORRECTIONS.forEach((c) => {
    f[c.fault] -= ss((p - c.key) / c.span) * c.share;
  });
  return f;
}

// Returns the airborne pose for element i, or null when it is parked or seated.
function flightPose(i, p) {
  const span = FLIGHT[i];
  if (p < span[0] || p >= span[1]) return null;
  const f = (p - span[0]) / (span[1] - span[0]);
  const px = G.rk0 + G.slotPitch * (i + 0.5);
  if (f < RISE) return { x: px, y: lerp(G.parkCy, G.flyY, ss(f / RISE)), phase: 0 };
  if (f < RISE + RUN) {
    return { x: lerp(px, G.cx, ss((f - RISE) / RUN)), y: G.flyY, phase: 1 };
  }
  return {
    x: G.cx,
    y: lerp(G.flyY, G.seatY[i], ss((f - RISE - RUN) / (1 - RISE - RUN))),
    phase: 2,
  };
}

function elementShape(cx, cy, w, h, type, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const top = cy - h / 2;
  const bot = cy + h / 2;
  const p = new Path2D();
  if (type === 0) {
    p.moveTo(cx, top);
    p.quadraticCurveTo(cx - w * 1.05, cy, cx, bot);
    p.quadraticCurveTo(cx + w * 1.05, cy, cx, top);
  } else if (type === 1) {
    p.moveTo(cx, top);
    p.quadraticCurveTo(cx - w * 1.25, cy, cx, bot);
    p.quadraticCurveTo(cx + w * 0.35, cy, cx, top);
  } else if (type === 2) {
    p.moveTo(cx, top);
    p.quadraticCurveTo(cx - w * 1.15, cy, cx, bot);
    p.quadraticCurveTo(cx + w * 0.25, cy, cx, top);
  } else {
    const lx = cx - w * 0.1;
    p.moveTo(lx, top);
    p.lineTo(lx, bot);
    p.quadraticCurveTo(cx + w * 1.6, cy, lx, top);
  }
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#d6f2ec');
  g.addColorStop(0.5, '#8ccabb');
  g.addColorStop(1, '#41756c');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.strokeStyle = 'rgba(235, 255, 250, 0.7)';
  ctx.lineWidth = 1.1;
  ctx.stroke(p);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.32, cy - h * 0.22);
  ctx.quadraticCurveTo(cx - w * 0.62, cy, cx - w * 0.3, cy + h * 0.2);
  ctx.stroke();
  ctx.restore();
}

function cone(x1, y1, h1, x2, y2, h2, fill) {
  ctx.beginPath();
  ctx.moveTo(x1, y1 - h1);
  ctx.lineTo(x2, y2 - h2);
  ctx.lineTo(x2, y2 + h2);
  ctx.lineTo(x1, y1 + h1);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBeam() {
  const y = G.beamY;
  const from = G.px1 + 0.018 * G.aw;
  cone(from, y, 7, G.bx0, y, 12, 'rgba(163, 230, 220, 0.10)');
  ctx.strokeStyle = 'rgba(200, 255, 248, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(G.bx0, y);
  ctx.stroke();
  ctx.fillStyle = 'rgba(163, 230, 220, 0.08)';
  ctx.fillRect(G.boreX0, y - 10, G.boreX1 - G.boreX0, 20);
  cone(G.bx1, y, 12, G.sx0, G.pr.y + G.pr.h / 2, G.pr.h / 2 + 6, 'rgba(163, 230, 220, 0.07)');
}

function drawRail() {
  const g = ctx.createLinearGradient(0, G.railY, 0, G.railY + G.railH);
  g.addColorStop(0, '#3a444d');
  g.addColorStop(0.4, '#242c33');
  g.addColorStop(1, '#12161a');
  ctx.fillStyle = g;
  ctx.fillRect(G.railX0, G.railY, G.railX1 - G.railX0, G.railH);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(G.railX0, G.railY + 1, G.railX1 - G.railX0, 1);
  ctx.fillStyle = '#1c2228';
  ctx.fillRect(G.railX0, G.railY, 6, G.railH);
  for (let x = G.railX0 + 60; x < G.railX1 - 20; x += 96) {
    ctx.fillStyle = '#0d1114';
    ctx.beginPath();
    ctx.arc(x, G.railY + G.railH / 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(x - 0.8, G.railY + G.railH / 2 - 0.8, 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjector() {
  const g = ctx.createLinearGradient(G.px0, 0, G.px1, 0);
  g.addColorStop(0, '#262e36');
  g.addColorStop(1, '#161b21');
  rr(G.px0, G.pTop, G.pw, G.pBot - G.pTop, 6);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1c232a';
  ctx.fillRect(G.px1 - 3, G.beamY - 11, 0.02 * G.aw + 8, 22);
  ctx.fillStyle = '#8a6a34';
  ctx.fillRect(G.px1 + 0.02 * G.aw + 2, G.beamY - 13, 5, 26);
  const glow = ctx.createRadialGradient(
    G.px0 + G.pw * 0.42,
    G.pTop - 6,
    2,
    G.px0 + G.pw * 0.42,
    G.pTop - 6,
    30
  );
  glow.addColorStop(0, 'rgba(255, 219, 143, 0.5)');
  glow.addColorStop(1, 'rgba(255, 219, 143, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(G.px0 + G.pw * 0.42 - 32, G.pTop - 38, 64, 64);
  ctx.fillStyle = '#ffd98f';
  ctx.fillRect(G.px0 + G.pw * 0.42 - 13, G.pTop - 15, 26, 17);
  ctx.strokeStyle = 'rgba(70, 50, 20, 0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(G.px0 + G.pw * 0.42 - 13, G.pTop - 15, 26, 17);
  ctx.fillStyle = '#1a2026';
  ctx.fillRect(G.px0 + 10, G.pBot, 8, G.railY - G.pBot);
  ctx.fillRect(G.px1 - 18, G.pBot, 8, G.railY - G.pBot);
}

function drawRack() {
  rr(G.rk0, G.rkTop, G.rkW, G.rkBot - G.rkTop, 4);
  ctx.fillStyle = '#20262d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#7a5c22';
  ctx.fillRect(G.rk0, G.rkTop, G.rkW, 2);
  for (let i = 0; i < 4; i++) {
    const sx = G.rk0 + G.slotPitch * (i + 0.5);
    ctx.fillStyle = '#0e1216';
    ctx.fillRect(sx - 4.5, G.rkTop + 3, 9, G.rkBot - G.rkTop - 9);
  }
  ctx.fillStyle = '#1a2026';
  ctx.fillRect(G.rk0 + 8, G.rkBot, 8, G.railY - G.rkBot);
  ctx.fillRect(G.rk0 + G.rkW - 16, G.rkBot, 8, G.railY - G.rkBot);
}

function drawBarrel(p) {
  const g = ctx.createLinearGradient(G.bx0, 0, G.bx1, 0);
  g.addColorStop(0, '#6e521f');
  g.addColorStop(0.28, '#c9a24a');
  g.addColorStop(0.55, '#9a7830');
  g.addColorStop(1, '#5d451a');
  ctx.fillStyle = '#1a2026';
  ctx.fillRect(G.bx0 + 8, G.bBot, 10, G.railY - G.bBot);
  ctx.fillRect(G.bx1 - 18, G.bBot, 10, G.railY - G.bBot);
  rr(G.bx0, G.mTop, G.bw, G.bBot - G.mTop, 7);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(56, 40, 12, 0.55)';
  ctx.fillRect(G.bx0 + 2, G.mTop + 10, G.bw - 4, 5);
  ctx.fillRect(G.bx0 + 2, G.bBot - 22, G.bw - 4, 6);
  const bi = ctx.createLinearGradient(0, G.boreY0, 0, G.boreY1);
  bi.addColorStop(0, '#0c0f0e');
  bi.addColorStop(1, '#161b19');
  ctx.fillStyle = bi;
  ctx.fillRect(G.boreX0, G.boreY0, G.boreX1 - G.boreX0, G.boreY1 - G.boreY0);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.strokeRect(G.boreX0, G.boreY0, G.boreX1 - G.boreX0, G.boreY1 - G.boreY0);
  ctx.beginPath();
  ctx.ellipse(G.cx, G.mTop + 2, (G.boreX1 - G.boreX0) / 2 + 4, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#060807';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 205, 138, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const ry = G.seatY[i] + G.seatH / 2 - 3;
    ctx.beginPath();
    ctx.ellipse(G.cx, ry, 22, 4, 0, 0, Math.PI * 2);
    if (p >= FLIGHT[i][1]) {
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(240, 214, 150, 0.55)';
    } else {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(240, 214, 150, 0.3)';
    }
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (!narrow) {
    ctx.fillStyle = 'rgba(46, 32, 8, 0.85)';
    ctx.font = '600 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('50 mm · f/1.8', G.cx, G.bBot - 8);
    ctx.textAlign = 'left';
  }
}

function drawElements(p) {
  for (let i = 0; i < 4; i++) {
    const span = FLIGHT[i];
    const pose = flightPose(i, p);
    if (pose) {
      if (pose.phase === 2) {
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = 'rgba(143, 216, 207, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pose.x, pose.y + G.seatH / 2 + 4);
        ctx.lineTo(pose.x, G.seatY[i] - G.seatH / 2 - 4);
        ctx.stroke();
        ctx.restore();
      }
      elementShape(pose.x, pose.y, G.ew + 3, G.seatH, i, 1);
    } else if (p >= span[1]) {
      elementShape(G.cx, G.seatY[i], G.ew + 3, G.seatH, i, 1);
    } else {
      elementShape(G.rk0 + G.slotPitch * (i + 0.5), G.parkCy, G.ew, G.eh, i, 0.92);
    }
  }
}

function tintChannel(c, color) {
  const t = c.getContext('2d');
  t.globalCompositeOperation = 'source-over';
  t.clearRect(0, 0, 352, 264);
  t.drawImage(warpC, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = color;
  t.fillRect(0, 0, 352, 264);
  t.globalCompositeOperation = 'source-over';
}

function renderProjection(p) {
  const f = faults(p);
  const X0 = 16;
  const Y0 = 12;
  const PW = 320;
  const PH = 240;
  const wc = warpC.getContext('2d');
  wc.clearRect(0, 0, 352, 264);
  if (f.bow < 0.02) {
    wc.drawImage(photoC, X0, Y0, PW, PH);
  } else {
    const N = 26;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const dx = f.bow * BOW_PX * 4 * (u - 0.5) * Math.abs(u - 0.5);
      const sx = (i * PW) / N;
      wc.drawImage(photoC, sx, 0, PW / N + 1, PH, X0 + sx + dx, Y0, PW / N + 1, PH);
    }
    const w2 = warp2C.getContext('2d');
    w2.clearRect(0, 0, 352, 264);
    const M = 20;
    for (let i = 0; i < M; i++) {
      const v = (i + 0.5) / M;
      const dy = f.bow * 0.7 * BOW_PX * 4 * (v - 0.5) * Math.abs(v - 0.5);
      const sy = Y0 + (i * PH) / M;
      w2.drawImage(warpC, X0, sy, PW, PH / M + 1, X0, sy + dy, PW, PH / M + 1);
    }
    wc.clearRect(0, 0, 352, 264);
    wc.drawImage(warp2C, 0, 0);
  }
  tintChannel(chRC, '#ff2a1a');
  tintChannel(chGC, '#21ff5e');
  tintChannel(chBC, '#2a6bff');
  const pr = G.pr;
  const sc = pr.w / PW;
  const cx = pr.x + pr.w / 2;
  const cy = pr.y + pr.h / 2;
  const kR = 1 + FRINGE * f.chroma;
  const kB = 1 - FRINGE * f.chroma;
  const dw = 352 * sc;
  const dh = 264 * sc;
  const ox = pr.x - 16 * sc;
  const oy = pr.y - 12 * sc;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = f.blur > 0.01 ? 'blur(' + (f.blur * BLUR_PX).toFixed(2) + 'px)' : 'none';
  const draw = (c, k) => ctx.drawImage(c, cx - (cx - ox) * k, cy - (cy - oy) * k, dw * k, dh * k);
  draw(chBC, kB);
  draw(chGC, 1);
  draw(chRC, kR);
  ctx.restore();
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-over';
}

function drawScreen(p) {
  const legTop = G.sy1;
  ctx.fillStyle = '#1a2027';
  ctx.fillRect(G.sx0 + (G.sx1 - G.sx0) * 0.18, legTop, 8, G.railY - legTop);
  ctx.fillRect(G.sx1 - (G.sx1 - G.sx0) * 0.18 - 8, legTop, 8, G.railY - legTop);
  rr(G.sx0, G.sy0, G.sx1 - G.sx0, G.sy1 - G.sy0, 6);
  ctx.fillStyle = '#26221a';
  ctx.fill();
  const g = ctx.createLinearGradient(0, G.sy0, 0, G.sy1);
  g.addColorStop(0, '#6d767d');
  g.addColorStop(1, '#565f66');
  ctx.fillStyle = g;
  ctx.fillRect(G.sx0 + 5, G.sy0 + 5, G.sx1 - G.sx0 - 10, G.sy1 - G.sy0 - 10);
  const pr = G.pr;
  ctx.strokeStyle = '#2c343a';
  ctx.lineWidth = 2;
  const m = 14;
  const marks = [
    [pr.x, pr.y, 1, 1],
    [pr.x + pr.w, pr.y, -1, 1],
    [pr.x, pr.y + pr.h, 1, -1],
    [pr.x + pr.w, pr.y + pr.h, -1, -1],
  ];
  marks.forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x - sx * 4, y - sy * 4);
    ctx.lineTo(x - sx * m, y - sy * 4);
    ctx.moveTo(x - sx * 4, y - sy * 4);
    ctx.lineTo(x - sx * 4, y - sy * m);
    ctx.stroke();
  });
  renderProjection(p);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(G.sx0 + 5, G.sy0 + 5, G.sx1 - G.sx0 - 10, G.sy1 - G.sy0 - 10);
}

function drawSeatFlashes(p) {
  FLIGHT.forEach((span, i) => {
    const d = p - span[1];
    if (d > 0 && d < 0.05) {
      const a = (1 - d / 0.05) * 0.5;
      ctx.strokeStyle = 'rgba(214, 242, 236, ' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(G.cx, G.seatY[i] + G.seatH / 2 - 3, 20 + d * 260, 4 + d * 50, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function drawLabels() {
  if (narrow) return;
  ctx.font = '500 11px Inter, sans-serif';
  try {
    ctx.letterSpacing = '0.16em';
  } catch (e) {
    /* older engines ignore it */
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(154, 168, 178, 0.9)';
  ctx.strokeStyle = 'rgba(154, 168, 178, 0.45)';
  ctx.lineWidth = 1;
  const put = (text, x, y, tickTo) => {
    ctx.fillText(text, x, y);
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, tickTo);
    ctx.stroke();
  };
  put('SOURCE', G.px0 + G.pw / 2, G.pTop - 18, G.pTop - 4);
  put('ELEMENT RACK', G.rk0 + G.rkW / 2, G.parkCy - G.eh / 2 - 14, G.parkCy - G.eh / 2 - 3);
  put('BARREL', G.cx, G.mTop - 20, G.mTop - 6);
  put('PROJECTION', (G.sx0 + G.sx1) / 2, G.sy0 - 18, G.sy0 - 4);
  try {
    ctx.letterSpacing = '0em';
  } catch (e) {}
  ctx.textAlign = 'left';
}

function updateReadouts(p) {
  let seated = 0;
  FLIGHT.forEach((span, i) => {
    const st = p >= span[1] ? 'SEATED' : p >= span[0] ? 'IN FLIGHT' : 'ON BENCH';
    if (st === 'SEATED') seated++;
    const el = stateEls[i];
    if (el.textContent !== st) {
      el.textContent = st;
      el.style.color = STATE_COLOR[st];
    }
  });
  const f = faults(p);
  const txt =
    'SEATED ' + seated + '/4 · FRINGES ' + Math.round(f.chroma * 100) + '% · BLUR ' +
    Math.round(f.blur * 100) + '% · CURVE ' + Math.round(f.bow * 100) + '%';
  if (measureEl.textContent !== txt) measureEl.textContent = txt;
}

function render(p) {
  p = clamp(p, 0, 1);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0e1216');
  bg.addColorStop(1, '#090c10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawBeam();
  drawRail();
  drawProjector();
  drawRack();
  drawBarrel(p);
  drawElements(p);
  drawScreen(p);
  drawSeatFlashes(p);
  drawLabels();
  updateReadouts(p);
}

function progress() {
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  return clamp((window.scrollY || doc.scrollTop || 0) / max, 0, 1);
}

function frame() {
  render(progress());
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
