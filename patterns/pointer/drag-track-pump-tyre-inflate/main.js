/**
 * Track pump inflates a tyre, live under the pointer.
 *
 * A red floor pump stands beside a flat bicycle tyre on a garage-grey wall. Dragging the
 * T-handle down runs a visible pulse — a travelling bulge — along the hose, stiffens the
 * casing (the squashed, sagging donut lerps into a taut circle), lifts the rim off the
 * concrete and climbs the brass gauge needle to 58 psi. Every drawn state is derived from
 * the same stroke progress p, so the gauge, the wheel and the hose can never disagree.
 */
import gsap from 'gsap';

// --- Tunables --------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const GROUND = 700;
const PUMP = {
  cx: 645,
  gripY: 126, // T-bar top at rest
  gripH: 34,
  gripW: 190,
  travel: 282, // px the handle moves over one full stroke
  barrelTop: 430,
  barrelW: 64,
  barrelBot: 660,
  baseX: 545,
  baseW: 200,
  baseH: 40,
  rodLen: 290,
};
const WHEEL = { cx: 985, rimR: 150, treadFull: 105 };
const STROKE_PX = 300; // pointer travel for a full stroke
const PSI_MAX = 58;
const HOSE_R = 7;
const VALVE_ANGLE = 205; // degrees, on the rim, facing the pump
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const hit = document.querySelector('[data-hit]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const RAD = Math.PI / 180;

const state = { p: 0, dragging: false, y0: 0, fonts: false };
let unit = 1;
let offX = 0;
let offY = 0;
let W = 2;
let H = 2;
let heroRect = null;
let room = null; // prerendered wall, floor, pegboard and tools
let releaseTween = null;
let barrelGrad = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hubY = (p) => GROUND - lerp(156, 243, p);
const psiOf = (p) => PSI_MAX * p;

// Tyre thickness outside the rim, flat tyre: bulged sides, squashed bottom, sagging top.
function treadFlat(th) {
  const s = Math.sin(th);
  const c = Math.cos(th);
  return 60 + 55 * (c * c) - 56 * Math.max(0, s) + 8 * Math.max(0, -s);
}
function treadAt(th, p) {
  return lerp(treadFlat(th), WHEEL.treadFull, p);
}

function prerenderRoom() {
  const off = document.createElement('canvas');
  off.width = Math.max(2, Math.round(W * DPR));
  off.height = Math.max(2, Math.round(H * DPR));
  const o = off.getContext('2d');
  o.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);
  const left = -offX / unit;
  const top = -offY / unit;
  const wide = W / unit;
  const tall = H / unit;

  const g = o.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#bcc1c4');
  g.addColorStop(1, '#a4a9ad');
  o.fillStyle = g;
  o.fillRect(left, top, wide, tall);
  // wall panel seams
  o.strokeStyle = 'rgba(70, 76, 80, 0.14)';
  o.lineWidth = 2;
  for (let x = 128; x < DESIGN_W + 260; x += 256) {
    o.beginPath();
    o.moveTo(x, top);
    o.lineTo(x, GROUND);
    o.stroke();
  }
  // concrete floor
  o.fillStyle = '#8f9296';
  o.fillRect(left, GROUND, wide, tall);
  o.strokeStyle = 'rgba(50, 54, 58, 0.5)';
  o.lineWidth = 2;
  o.beginPath();
  o.moveTo(left, GROUND);
  o.lineTo(left + wide, GROUND);
  o.stroke();
  o.strokeStyle = 'rgba(60, 64, 68, 0.18)';
  for (let x = 200; x < DESIGN_W + 260; x += 340) {
    o.beginPath();
    o.moveTo(x, GROUND);
    o.lineTo(x - 30, GROUND + 40);
    o.stroke();
  }

  // pegboard with a wrench and a rag
  o.fillStyle = '#9aa0a4';
  o.fillRect(1064, 56, 200, 140);
  o.strokeStyle = '#868c90';
  o.lineWidth = 3;
  o.strokeRect(1064, 56, 200, 140);
  o.fillStyle = '#858b8f';
  for (let y = 72; y <= 184; y += 16) {
    for (let x = 1080; x <= 1248; x += 16) {
      o.beginPath();
      o.arc(x, y, 1.7, 0, Math.PI * 2);
      o.fill();
    }
  }
  o.strokeStyle = '#565b60';
  o.lineCap = 'round';
  o.lineWidth = 3;
  o.beginPath();
  o.moveTo(1094, 66);
  o.lineTo(1094, 78);
  o.stroke();
  o.lineWidth = 11;
  o.beginPath();
  o.moveTo(1098, 96);
  o.lineTo(1126, 156);
  o.stroke();
  o.fillStyle = '#565b60';
  o.beginPath();
  o.arc(1094, 88, 15, 0, Math.PI * 2);
  o.fill();
  o.fillStyle = '#9aa0a4';
  o.beginPath();
  o.arc(1094, 88, 6.5, 0, Math.PI * 2);
  o.fill();
  o.fillStyle = '#7d838a';
  o.beginPath();
  o.moveTo(1180, 96);
  o.lineTo(1218, 96);
  o.lineTo(1212, 168);
  o.lineTo(1186, 162);
  o.closePath();
  o.fill();
  o.strokeStyle = '#6b7178';
  o.lineWidth = 2;
  o.beginPath();
  o.moveTo(1192, 100);
  o.lineTo(1190, 158);
  o.stroke();
  o.beginPath();
  o.moveTo(1204, 100);
  o.lineTo(1206, 160);
  o.stroke();
  return off;
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  unit = Math.max(0.3, Math.min(W / DESIGN_W, H / DESIGN_H));
  offX = (W - DESIGN_W * unit) / 2;
  offY = (H - DESIGN_H * unit) / 2;
  heroRect = hero.getBoundingClientRect();
  room = prerenderRoom();
  barrelGrad = ctx.createLinearGradient(PUMP.cx - PUMP.barrelW / 2, 0, PUMP.cx + PUMP.barrelW / 2, 0);
  barrelGrad.addColorStop(0, '#d0493c');
  barrelGrad.addColorStop(0.45, '#b5332a');
  barrelGrad.addColorStop(1, '#8f231d');

  // The drag target rides over the T-handle's rest position.
  hit.style.left = Math.round(540 * unit + offX) + 'px';
  hit.style.top = Math.round(102 * unit + offY) + 'px';
  hit.style.width = Math.round(210 * unit) + 'px';
  hit.style.height = Math.round(74 * unit) + 'px';
}

function cubic(pts, t) {
  const u = 1 - t;
  return [
    u * u * u * pts[0][0] + 3 * u * u * t * pts[1][0] + 3 * u * t * t * pts[2][0] + t * t * t * pts[3][0],
    u * u * u * pts[0][1] + 3 * u * u * t * pts[1][1] + 3 * u * t * t * pts[2][1] + t * t * t * pts[3][1],
  ];
}

function drawWheel(p) {
  const hy = hubY(p);
  const squash = (y) => Math.min(y, GROUND - 1);

  // tyre
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const th = (i / 48) * Math.PI * 2;
    const r = WHEEL.rimR + treadAt(th, p);
    const x = WHEEL.cx + Math.cos(th) * r;
    const y = squash(hy + Math.sin(th) * r);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#191b1e';
  ctx.fill();
  ctx.strokeStyle = '#0e1013';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // sidewall ring
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const th = (i / 48) * Math.PI * 2;
    const r = WHEEL.rimR + treadAt(th, p) * 0.45;
    const x = WHEEL.cx + Math.cos(th) * r;
    const y = squash(hy + Math.sin(th) * r);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // tread ticks
  ctx.strokeStyle = '#30363c';
  ctx.lineWidth = 2.5;
  for (let a = 0; a < 36; a++) {
    const th = (a / 36) * Math.PI * 2;
    const tr = treadAt(th, p);
    ctx.beginPath();
    ctx.moveTo(WHEEL.cx + Math.cos(th) * (WHEEL.rimR + tr - 9), squash(hy + Math.sin(th) * (WHEEL.rimR + tr - 9)));
    ctx.lineTo(WHEEL.cx + Math.cos(th) * (WHEEL.rimR + tr - 1), squash(hy + Math.sin(th) * (WHEEL.rimR + tr - 1)));
    ctx.stroke();
  }

  // rim
  ctx.beginPath();
  ctx.arc(WHEEL.cx, hy, 136, 0, Math.PI * 2);
  ctx.strokeStyle = '#c9ced4';
  ctx.lineWidth = 28;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WHEEL.cx, hy, 150, 0, Math.PI * 2);
  ctx.strokeStyle = '#9aa1a8';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WHEEL.cx, hy, 122, 0, Math.PI * 2);
  ctx.strokeStyle = '#aeb4bb';
  ctx.lineWidth = 2;
  ctx.stroke();

  // spokes
  ctx.strokeStyle = '#8f959c';
  ctx.lineWidth = 3;
  for (let a = 0; a < 12; a++) {
    const th = (a * 30 + 15) * RAD;
    ctx.beginPath();
    ctx.moveTo(WHEEL.cx + Math.cos(th) * 20, hy + Math.sin(th) * 20);
    ctx.lineTo(WHEEL.cx + Math.cos(th) * 121, hy + Math.sin(th) * 121);
    ctx.stroke();
  }

  // hub
  ctx.beginPath();
  ctx.arc(WHEEL.cx, hy, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#43474d';
  ctx.fill();
  ctx.strokeStyle = '#2b2e33';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WHEEL.cx, hy, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#1f2226';
  ctx.fill();

  // valve
  const va = VALVE_ANGLE * RAD;
  ctx.strokeStyle = '#a9853c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(WHEEL.cx + Math.cos(va) * 146, hy + Math.sin(va) * 146);
  ctx.lineTo(WHEEL.cx + Math.cos(va) * 168, hy + Math.sin(va) * 168);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WHEEL.cx + Math.cos(va) * 168, hy + Math.sin(va) * 168, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6c2e';
  ctx.fill();

  return [WHEEL.cx + Math.cos(va) * 170, hy + Math.sin(va) * 170];
}

function drawHose(p, valve) {
  const hy = hubY(p);
  const pts = [
    [692, 664],
    [770, 710],
    [800, hy + 110],
    [valve[0], valve[1]],
  ];
  const u = clamp((p - 0.04) / 0.72, 0, 1.3);
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const [x, y] = cubic(pts, t);
    const g = Math.exp(-(((t - u) / 0.085) ** 2));
    ctx.fillStyle = g > 0.35 ? '#454e56' : '#23262a';
    ctx.beginPath();
    ctx.arc(x, y, HOSE_R + 7.5 * g, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPuffs(p, valve) {
  if (p <= 0.68) return;
  const k = (p - 0.68) / 0.32;
  ctx.save();
  ctx.globalAlpha = Math.min(1, 0.4 + 0.6 * k);
  ctx.fillStyle = '#e8eef0';
  ctx.strokeStyle = '#5b676c';
  ctx.lineWidth = 1.5;
  [
    [18, -6, 13],
    [30, -16, 10],
    [24, 10, 9],
  ].forEach(([dx, dy, r]) => {
    ctx.beginPath();
    ctx.arc(valve[0] + dx * (0.5 + 0.5 * k) + 6 * k, valve[1] + dy * (0.5 + 0.5 * k), 3 + (r - 3) * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawGauge(p) {
  const gx = 600;
  const gy = 672;
  ctx.beginPath();
  ctx.arc(gx, gy, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#a9853c';
  ctx.fill();
  ctx.strokeStyle = '#7d6226';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, gy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#f3ecd9';
  ctx.fill();

  ctx.strokeStyle = '#3a3630';
  ctx.fillStyle = '#3a3630';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= 60; v += 5) {
    const a = (150 + (v / 60) * 240) * RAD;
    const major = v % 15 === 0;
    const len = major ? 8 : 4.5;
    ctx.lineWidth = major ? 2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * (21 - len), gy + Math.sin(a) * (21 - len));
    ctx.lineTo(gx + Math.cos(a) * 21, gy + Math.sin(a) * 21);
    ctx.stroke();
    if (major && state.fonts) {
      ctx.font = '600 10px "Inter Var"';
      ctx.fillText(String(v), gx + Math.cos(a) * 15, gy + Math.sin(a) * 15);
    }
  }
  const ang = (150 + (psiOf(p) / 60) * 240) * RAD;
  ctx.strokeStyle = '#b3402f';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx - Math.cos(ang) * 5, gy - Math.sin(ang) * 5);
  ctx.lineTo(gx + Math.cos(ang) * 20, gy + Math.sin(ang) * 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3630';
  ctx.fill();
  if (state.fonts) {
    ctx.fillStyle = '#6b6353';
    ctx.font = '600 7.5px "Inter Var"';
    ctx.fillText('PSI', gx, gy + 11);
  }
}

function drawPump(p) {
  const gY = PUMP.gripY + PUMP.travel * p;
  const cx = PUMP.cx;

  // base plate (over the hose root)
  ctx.fillStyle = '#2b2e33';
  ctx.beginPath();
  ctx.roundRect(PUMP.baseX, GROUND - PUMP.baseH, PUMP.baseW, PUMP.baseH, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PUMP.baseX + 8, GROUND - PUMP.baseH + 4);
  ctx.lineTo(PUMP.baseX + PUMP.baseW - 8, GROUND - PUMP.baseH + 4);
  ctx.stroke();
  // brass fitting where the hose leaves the base
  ctx.beginPath();
  ctx.arc(695, 664, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#a9853c';
  ctx.fill();

  // piston rod: a rigid link from the handle into the barrel
  const rodTop = gY + PUMP.gripH + 10;
  if (rodTop < PUMP.barrelTop) {
    ctx.strokeStyle = '#8f959c';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cx, rodTop);
    ctx.lineTo(cx, PUMP.barrelTop);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 2.5, rodTop);
    ctx.lineTo(cx - 2.5, PUMP.barrelTop);
    ctx.stroke();
  }

  // barrel
  ctx.fillStyle = barrelGrad;
  ctx.beginPath();
  ctx.roundRect(cx - PUMP.barrelW / 2, PUMP.barrelTop, PUMP.barrelW, PUMP.barrelBot - PUMP.barrelTop, 8);
  ctx.fill();
  ctx.fillStyle = '#1d1f23';
  ctx.beginPath();
  ctx.roundRect(cx - PUMP.barrelW / 2 - 2, PUMP.barrelTop, PUMP.barrelW + 4, 18, 5);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx - PUMP.barrelW / 2 - 2, PUMP.barrelBot - 18, PUMP.barrelW + 4, 18, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.roundRect(cx - 24, PUMP.barrelTop + 26, 7, 176, 3);
  ctx.fill();
  // decal
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(cx - 30, 496, 60, 22);
  if (state.fonts) {
    ctx.fillStyle = '#262014';
    ctx.font = '600 10px "Inter Var"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '1px';
    ctx.fillText('TRACK ONE', cx, 508);
    ctx.letterSpacing = '0px';
  }

  drawGauge(p);

  // handle: stem and T-bar, drawn last so it caps the barrel when pressed home
  ctx.fillStyle = '#2b2e33';
  ctx.fillRect(cx - 7, gY + PUMP.gripH, 14, 12);
  ctx.fillStyle = '#1d1f23';
  ctx.beginPath();
  ctx.roundRect(cx - PUMP.gripW / 2, gY, PUMP.gripW, PUMP.gripH, 15);
  ctx.fill();
  ctx.strokeStyle = '#0f1114';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 3;
  for (let i = -1.5; i <= 1.5; i++) {
    const x = cx + i * 30;
    ctx.beginPath();
    ctx.moveTo(x, gY + 6);
    ctx.lineTo(x, gY + PUMP.gripH - 6);
    ctx.stroke();
  }
}

function draw() {
  const p = clamp(state.p, 0, 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (room) ctx.drawImage(room, 0, 0);
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);

  // contact shadows and the chalk ring where the rim rests when flat
  ctx.fillStyle = `rgba(20, 22, 25, ${0.22 - 0.05 * p})`;
  ctx.beginPath();
  ctx.ellipse(WHEEL.cx, GROUND + 3, lerp(255, 150, p), 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 22, 25, 0.18)';
  ctx.beginPath();
  ctx.ellipse(PUMP.cx, GROUND + 3, 118, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = 'rgba(236, 232, 222, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.ellipse(WHEEL.cx, GROUND, 60, 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const valve = drawWheel(p);
  drawPuffs(p, valve);
  drawHose(p, valve);
  drawPump(p);
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

function designY(clientY) {
  return (clientY - heroRect.top - offY) / unit;
}

hit.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (releaseTween) releaseTween.kill();
  state.dragging = true;
  state.y0 = designY(e.clientY);
  try {
    hit.setPointerCapture(e.pointerId);
  } catch (err) {
    /* no capture needed */
  }
});
window.addEventListener('pointermove', (e) => {
  if (!state.dragging || !heroRect) return;
  state.p = clamp((designY(e.clientY) - state.y0) / STROKE_PX, 0, 1);
});
const release = () => {
  if (!state.dragging) return;
  state.dragging = false;
  releaseTween = gsap.to(state, { p: 0, duration: 0.8, ease: 'power2.out' });
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
window.addEventListener('resize', layout);
document.fonts.ready.then(() => {
  state.fonts = true;
});

layout();
requestAnimationFrame(frame);
