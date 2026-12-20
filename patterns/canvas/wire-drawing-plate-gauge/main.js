/**
 * Wire drawing bench. Annealed copper is pulled through a five-hole drawplate one pass at a
 * time: each pass steps the gauge down, the pay-off spool gives up stock, and the drawn wire
 * winds bright onto the block. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_PASS = 1.4; // seconds of idle bench before the first pull (capture 1 lands inside)
const PASS_TIME = 0.9;  // seconds per pass: rethread down the plate, then pull
const PASSES = 5;       // holes in the plate, largest first
const PULL = 90;        // pixels of wire drawn through per pass
const HANG = 90;        // pixels of rod threaded past the plate before the first pull
const MM_PX = 20;       // pixels of line width per millimetre of wire diameter
const TAIL = 0.35;      // seconds for the last tail to settle after the final pass
const HOLD = 3.8;       // seconds the finished bench holds before it fades and replays
const FADE = 0.5;       // seconds of the replay fade
const GAUGES = [        // [mm, AWG]: the stock, then one row per pass
  [2.05, '12'], [1.63, '14'], [1.29, '16'], [1.02, '18'], [0.81, '20'], [0.64, '22'],
];
// ----------------------------------------------------------------------------------------------

const END = FIRST_PASS + PASSES * PASS_TIME + TAIL;
const LOOP = END + HOLD + FADE;

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipPass = document.querySelector('[data-pass]');
const chipMM = document.querySelector('[data-mm]');
const chipAWG = document.querySelector('[data-awg]');
const steps = [...document.querySelectorAll('[data-step]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1, H = 1, u = 1, t0 = -1, drawnShown = -1;
const G = {};

const COPPERS = ['#a55f38', '#b56a3c', '#c4763f', '#d68a4a', '#e39450', '#ef9f56'];
const LABEL = 'rgba(34, 28, 20, 0.6)';

const wpx = (i) => Math.max(3, GAUGES[i][0] * MM_PX * u);

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.42, Math.min(1.15, Math.min(W / 1280, H / 720)));
  const box = copy.getBoundingClientRect();
  const narrow = W < 880;
  G.mx = narrow ? 18 : Math.min(box.right + 46, W * 0.4);
  G.mx1 = W - 24;
  G.my = narrow ? Math.min(box.bottom + 22, H * 0.38) : 24;
  G.my1 = H - 20;
  const mh = Math.max(140, G.my1 - G.my);

  G.bedY = G.my1 - Math.max(16, 34 * u);
  G.spoolR = Math.max(24, 60 * u);
  G.sx = G.mx + Math.max(28, 46 * u) + G.spoolR;
  G.sy = G.my + Math.max(32, 112 * u);
  G.gx = G.sx + G.spoolR + Math.max(12, 24 * u);
  G.plateX = G.gx + Math.max(34, 78 * u);
  G.plateW = Math.max(14, 46 * u);
  G.plateH = Math.min(Math.max(110, 396 * u), mh * 0.68);
  G.plateTop = G.my + (mh - G.plateH) * 0.4;
  G.holeStep = G.plateH / (PASSES + 1.6);
  G.holes = [];
  for (let i = 0; i < PASSES; i++) G.holes.push(G.plateTop + G.holeStep * (i + 1.3));
  G.r = Math.min(Math.max(50, 148 * u), mh * 0.36, (G.mx1 - G.plateX - G.plateW) * 0.4);
  G.cx = G.mx1 - G.r - Math.max(14, 28 * u);
  G.cy = G.my + mh * 0.44;
  G.plateGrad = ctx.createLinearGradient(0, G.plateTop, 0, G.plateTop + G.plateH);
  G.plateGrad.addColorStop(0, '#9aa0a8');
  G.plateGrad.addColorStop(0.5, '#7e848d');
  G.plateGrad.addColorStop(1, '#5f646d');
  G.drumGrad = ctx.createRadialGradient(G.cx - G.r * 0.35, G.cy - G.r * 0.4, G.r * 0.1, G.cx, G.cy, G.r);
  G.drumGrad.addColorStop(0, '#3d424a');
  G.drumGrad.addColorStop(1, '#24272d');
}

function state(t) {
  if (t < FIRST_PASS) {
    return { pulled: 0, up: 0, hole: 0, hy: G.holes[0], drawing: false, dp: 0 };
  }
  const s = Math.min(PASSES, (t - FIRST_PASS) / PASS_TIME);
  const up = Math.min(PASSES, Math.floor(s + 1e-9));
  const k = Math.min(PASSES - 1, up);
  const local = s - k;
  const rethread = k > 0 ? Math.min(1, local / 0.18) : 1;
  const h0 = G.holes[k > 0 ? k - 1 : 0];
  const hy = h0 + (G.holes[k] - h0) * rethread;
  const dp = Math.max(0, Math.min(1, (local - 0.18) / (PASS_TIME - 0.18)));
  return { pulled: s, up, hole: k, hy, dp, drawing: s < PASSES && dp > 0 && dp < 1 };
}

function contact(hy) {
  const ex = G.plateX + G.plateW;
  const dx = ex - G.cx;
  const dy = hy - G.cy;
  const len = Math.max(1, Math.hypot(dx, dy));
  return {
    x: G.cx + (dx / len) * G.r,
    y: G.cy + (dy / len) * G.r,
    dist: Math.max(1, len - G.r),
    ang: Math.atan2(dy, dx),
  };
}

function drawBed() {
  const y = G.bedY;
  const h = Math.max(9, 15 * u);
  ctx.fillStyle = '#33363c';
  ctx.fillRect(G.mx + 6, y, G.mx1 - G.mx - 12, h);
  ctx.fillStyle = '#4a4e55';
  ctx.fillRect(G.mx + 6, y, G.mx1 - G.mx - 12, Math.max(1.5, 2.5 * u));
  ctx.fillStyle = '#26292e';
  const fw = Math.max(14, 26 * u);
  ctx.fillRect(G.mx + 30 * u, y + h, fw, Math.max(4, 8 * u));
  ctx.fillRect(G.mx1 - 30 * u - fw, y + h, fw, Math.max(4, 8 * u));
}

function drawSpool(st) {
  const r = G.spoolR;
  ctx.fillStyle = '#3a3e45';
  ctx.fillRect(G.sx - Math.max(4, 6 * u), G.sy, Math.max(8, 12 * u), G.bedY - G.sy);
  ctx.fillRect(G.sx - Math.max(12, 22 * u), G.bedY - Math.max(5, 9 * u), Math.max(24, 44 * u), Math.max(5, 9 * u));
  const span = Math.PI * 2 * (1 - st.pulled / PASSES);
  const thL = Math.atan2(st.hy - G.sy, G.gx - G.sx);
  if (span > 0.03) {
    ctx.strokeStyle = COPPERS[0];
    ctx.lineWidth = Math.max(5, 17 * u);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(G.sx, G.sy, r - Math.max(4, 9 * u), thL - span, thL);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(G.sx, G.sy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#4a4e55';
  ctx.lineWidth = Math.max(3, 7 * u);
  ctx.stroke();
  const rot = -(st.pulled * PULL) / r;
  ctx.strokeStyle = '#565b63';
  ctx.lineWidth = Math.max(1.5, 3.5 * u);
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(G.sx + Math.cos(a) * Math.max(4, 7 * u), G.sy + Math.sin(a) * Math.max(4, 7 * u));
    ctx.lineTo(G.sx + Math.cos(a) * (r - Math.max(5, 10 * u)), G.sy + Math.sin(a) * (r - Math.max(5, 10 * u)));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(G.sx, G.sy, Math.max(5, 9 * u), 0, Math.PI * 2);
  ctx.fillStyle = '#26292e';
  ctx.fill();
}

function drawGuide(st) {
  const top = G.holes[0] - Math.max(18, 34 * u);
  const bot = G.holes[PASSES - 1] + Math.max(18, 34 * u);
  ctx.fillStyle = '#4a4e55';
  ctx.fillRect(G.gx - Math.max(10, 20 * u), top, Math.max(4, 8 * u), bot - top);
  ctx.fillRect(G.gx - Math.max(12, 24 * u), top - Math.max(3, 6 * u), Math.max(8, 16 * u), Math.max(3, 6 * u));
  ctx.fillRect(G.gx - Math.max(12, 24 * u), bot, Math.max(8, 16 * u), Math.max(3, 6 * u));
  const hy = st.hy;
  const cw = Math.max(18, 38 * u);
  const ch = Math.max(20, 44 * u);
  ctx.beginPath();
  ctx.roundRect(G.gx - cw * 0.72, hy - ch / 2, cw, ch, Math.max(2, 5 * u));
  ctx.fillStyle = '#5a5f68';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 28, 20, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#33363c';
  ctx.fillRect(G.gx - cw * 0.72 - Math.max(3, 7 * u), hy - Math.max(1.5, 3.5 * u), Math.max(3, 7 * u), Math.max(3, 7 * u));
}

function drawPlate(st) {
  const x = G.plateX;
  const w = G.plateW;
  const y = G.plateTop;
  const h = G.plateH;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(2, 6 * u));
  ctx.fillStyle = G.plateGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 28, 20, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#4a4e55';
  const bs = Math.max(3, 7 * u);
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 13 * u, bs, 0, Math.PI * 2);
  ctx.arc(x + w / 2, y + h - 13 * u, bs, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < PASSES; i++) {
    const hy = G.holes[i];
    const ch = wpx(i) + Math.max(3, 6 * u);
    const mw = ch * 0.95;
    ctx.fillStyle = '#23211d';
    ctx.beginPath();
    ctx.moveTo(x + 3, hy - ch * 0.35);
    ctx.lineTo(x + 3, hy + ch * 0.35);
    ctx.lineTo(x - mw, hy + ch * 0.8);
    ctx.lineTo(x - mw, hy - ch * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x - 2, hy - ch / 2, w + 4, ch, 2);
    ctx.fill();
  }
}

function drawDrum(st) {
  const r = G.r;
  ctx.fillStyle = '#33363c';
  ctx.fillRect(G.cx - Math.max(7, 14 * u), G.cy, Math.max(14, 28 * u), Math.max(20, G.bedY - G.cy));
  ctx.fillRect(G.cx - Math.max(17, 34 * u), G.bedY - Math.max(5, 9 * u), Math.max(34, 68 * u), Math.max(5, 9 * u));
  ctx.beginPath();
  ctx.arc(G.cx, G.cy, r, 0, Math.PI * 2);
  ctx.fillStyle = G.drumGrad;
  ctx.fill();
  ctx.strokeStyle = '#4a4e55';
  ctx.lineWidth = Math.max(4, 9 * u);
  ctx.stroke();
  const ang = -(st.pulled * PULL) / r;
  ctx.strokeStyle = '#4d525b';
  ctx.lineWidth = Math.max(3, 7 * u);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = ang + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(G.cx + Math.cos(a) * r * 0.16, G.cy + Math.sin(a) * r * 0.16);
    ctx.lineTo(G.cx + Math.cos(a) * (r - Math.max(6, 14 * u)), G.cy + Math.sin(a) * (r - Math.max(6, 14 * u)));
    ctx.stroke();
  }
  const bandT = st.pulled * 8 * u;
  if (bandT > 1) {
    ctx.lineCap = 'butt';
    ctx.strokeStyle = COPPERS[4];
    ctx.lineWidth = bandT;
    ctx.beginPath();
    ctx.arc(G.cx, G.cy, r - bandT / 2 - Math.max(2, 4 * u), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COPPERS[5];
    ctx.lineWidth = Math.max(1.5, 3.5 * u);
    ctx.beginPath();
    ctx.arc(G.cx, G.cy, r - Math.max(2, 4 * u) - bandT + Math.max(1, 2 * u), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 214, 160, 0.55)';
    ctx.lineWidth = Math.max(1.2, 2.5 * u);
    for (let i = 0; i < 3; i++) {
      const a0 = ang * 0.6 + i * 2.1;
      ctx.beginPath();
      ctx.arc(G.cx, G.cy, r - bandT / 2 - Math.max(2, 4 * u), a0, a0 + 0.5);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(G.cx, G.cy, Math.max(7, 16 * u), 0, Math.PI * 2);
  ctx.fillStyle = '#26292e';
  ctx.fill();
  ctx.strokeStyle = '#5a5f68';
  ctx.lineWidth = Math.max(1.2, 2.5 * u);
  ctx.stroke();
  ctx.fillStyle = '#ef9f56';
  ctx.beginPath();
  ctx.arc(G.cx + Math.cos(ang) * (r - Math.max(5, 10 * u)), G.cy + Math.sin(ang) * (r - Math.max(5, 10 * u)), Math.max(2.5, 5 * u), 0, Math.PI * 2);
  ctx.fill();
}

function drawWire(st, t) {
  const upW = wpx(st.up);
  const dn = Math.min(PASSES, st.up + 1);
  const dnW = wpx(dn);
  const hy = st.hy;
  const ex = G.plateX + G.plateW;
  const C = contact(hy);
  const wireLen = HANG * u + st.pulled * PULL * u;
  ctx.lineCap = 'round';
  // pay-off spool to guide eyelet, then to the plate mouth
  const thL = Math.atan2(hy - G.sy, G.gx - G.sx);
  const p0x = G.sx + Math.cos(thL) * (G.spoolR - Math.max(3, 9 * u));
  const p0y = G.sy + Math.sin(thL) * (G.spoolR - Math.max(3, 9 * u));
  ctx.strokeStyle = COPPERS[st.up];
  ctx.lineWidth = upW;
  ctx.beginPath();
  ctx.moveTo(p0x, p0y);
  ctx.quadraticCurveTo((p0x + G.gx) * 0.5 + 12 * u, (p0y + hy) * 0.55, G.gx, hy);
  ctx.lineTo(G.plateX + 2, hy);
  ctx.stroke();
  // through the active hole
  ctx.beginPath();
  ctx.moveTo(G.plateX - 2, hy);
  ctx.lineTo(ex - 4, hy);
  ctx.stroke();
  const dx = (C.x - ex) / C.dist;
  const dy = (C.y - hy) / C.dist;
  // reduction neck at the hole exit
  if (st.up < dn) {
    ctx.fillStyle = COPPERS[dn];
    ctx.beginPath();
    ctx.moveTo(ex - 10, hy - upW / 2);
    ctx.lineTo(ex - 10, hy + upW / 2);
    ctx.lineTo(ex + 8, hy + dnW / 2);
    ctx.lineTo(ex + 8, hy - dnW / 2);
    ctx.closePath();
    ctx.fill();
  }
  // drawn wire out to the block, winding on when it reaches the rim
  ctx.strokeStyle = COPPERS[dn];
  ctx.lineWidth = dnW;
  if (wireLen <= C.dist) {
    ctx.beginPath();
    ctx.moveTo(ex + (st.up < dn ? 8 : -4), hy);
    ctx.lineTo(ex + dx * wireLen, hy + dy * wireLen);
    ctx.stroke();
    if (st.hole === 0 && st.drawing) {
      ctx.save();
      ctx.translate(ex + dx * wireLen, hy + dy * wireLen);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.fillStyle = '#2c2f35';
      ctx.fillRect(-6, -upW * 0.75, 9, 4);
      ctx.fillRect(-6, upW * 0.75 - 4, 9, 4);
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(ex + (st.up < dn ? 8 : -4), hy);
    ctx.lineTo(C.x, C.y);
    ctx.stroke();
    const extra = Math.min(1.5, Math.max(0.05, (wireLen - C.dist) / G.r));
    ctx.beginPath();
    ctx.arc(G.cx, G.cy, G.r - dnW / 2 - Math.max(2, 4 * u), C.ang, C.ang + extra, false);
    ctx.stroke();
  }
  // bright drawn-metal highlight along the top of the run
  ctx.strokeStyle = 'rgba(255, 214, 160, 0.5)';
  ctx.lineWidth = Math.max(1.2, upW * 0.22);
  ctx.beginPath();
  ctx.moveTo(p0x, p0y - upW * 0.24);
  ctx.quadraticCurveTo((p0x + G.gx) * 0.5 + 12 * u, (p0y + hy) * 0.55 - upW * 0.24, G.gx, hy - upW * 0.24);
  ctx.lineTo(G.plateX + 2, hy - upW * 0.24);
  ctx.stroke();
}

function drawTicks(st, t) {
  if (!st.drawing) return;
  ctx.strokeStyle = 'rgba(34, 28, 20, 0.38)';
  ctx.lineWidth = Math.max(1.2, 2.5 * u);
  ctx.lineCap = 'butt';
  const C = contact(st.hy);
  const ex = G.plateX + G.plateW;
  const dx = (C.x - ex) / C.dist;
  const dy = (C.y - st.hy) / C.dist;
  for (let i = 0; i < 3; i++) {
    const p = ((t * 0.9 + i * 0.33) % 1) * Math.max(10, C.dist - 26 * u);
    const x = ex + dx * (p + 12 * u);
    const y = st.hy + dy * (p + 12 * u);
    ctx.beginPath();
    ctx.moveTo(x - dy * 7 * u, y + dx * 7 * u);
    ctx.lineTo(x + dy * 7 * u, y - dx * 7 * u);
    ctx.stroke();
  }
  for (let i = 0; i < 2; i++) {
    const p = (t * 0.7 + i * 0.5) % 1;
    const x = G.gx + (G.plateX - G.gx) * p;
    ctx.beginPath();
    ctx.moveTo(x, st.hy - 8 * u);
    ctx.lineTo(x, st.hy + 8 * u);
    ctx.stroke();
  }
}

function drawLabels() {
  ctx.font = `500 ${Math.round(11 * u)}px "Inter Var"`;
  ctx.letterSpacing = `${Math.round(1.8 * u)}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.5, 4 * u);
  ctx.strokeStyle = 'rgba(243, 237, 222, 0.88)';
  const put = (s, x, y) => {
    ctx.strokeText(s, x, y);
    ctx.fillStyle = LABEL;
    ctx.fillText(s, x, y);
  };
  put('PAY-OFF SPOOL', G.sx, G.sy - G.spoolR - Math.max(7, 14 * u));
  put('DRAW PLATE', G.plateX + G.plateW / 2, G.plateTop + G.plateH + Math.max(14, 26 * u));
  put('DRAW BLOCK', G.cx, G.cy + G.r + Math.max(14, 26 * u));
  put('FEED GUIDE', G.gx, G.holes[PASSES - 1] + Math.max(22, 42 * u));
  ctx.letterSpacing = '0px';
}

function render(t) {
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f3edde';
  ctx.fillRect(0, 0, W, H);
  const fade = t > LOOP - FADE ? Math.max(0, (LOOP - t) / FADE) : 1;
  if (fade < 1) ctx.globalAlpha = fade;
  const st = state(t);
  drawBed();
  drawSpool(st);
  drawGuide(st);
  drawPlate(st);
  drawDrum(st);
  drawWire(st, t);
  drawTicks(st, t);
  drawLabels();
  ctx.globalAlpha = 1;
  if (st.up !== drawnShown) {
    drawnShown = st.up;
    chipPass.textContent = String(drawnShown);
    chipMM.textContent = GAUGES[drawnShown][0].toFixed(2);
    chipAWG.textContent = GAUGES[drawnShown][1];
    steps.forEach((li, i) => li.classList.toggle('on', i === drawnShown));
  }
}

function frame(now) {
  if (t0 < 0) t0 = now;
  const t = Math.max(0, (now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0);
Promise.all([
  document.fonts.load('500 12px "Inter Var"'),
  document.fonts.load('400 16px "Inter Var"'),
  document.fonts.load('600 82px "Mona Sans Var"'),
]).catch(() => {}).then(() => {
  t0 = -1;
  requestAnimationFrame(frame);
});
