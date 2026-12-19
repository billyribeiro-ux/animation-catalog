/**
 * Landolt iodine clock. Two clear solutions pour onto a spinning stir bar, swirl clear
 * while the stopclock counts, then the whole beaker snaps blue-black in a single frame.
 * Every frame is a pure function of the clock t; the readouts are derived from the same t.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POUR_T = 1.6; // seconds the two solutions pour
const FLASH_AT = 4.2; // seconds of clear induction before the clock trips
const FLASH_T = 0.3; // seconds the colour snap takes
const BLUE_T = 1.3; // seconds the blue-black hold lasts
const DRAIN_T = 0.6; // seconds the reset drain takes
const SWIRL = 4.6; // rad/s of the visible vortex streaks
// -----------------------------------------------------------------------------------------------

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

const BLUE_END = FLASH_AT + FLASH_T + BLUE_T;
const LOOP = BLUE_END + DRAIN_T;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Design space 1280x720.
const CX = 955;
const BK = { L: 770, R: 1140, rim: 148, bot: 598 };
const IL = 777, IR = 1133, IB = 589, IT = 188;
const INNER_H = IB - IT;
const SLAB = { x0: 720, x1: 1190, y0: 596, y1: 668 };
const CARD = { x: 1143, y: 44, w: 124, h: 90 };
const STREAMS = [
  { tube: { x0: 818, y0: -12, x1: 860, y1: 138 }, ex: 860, badge: { x: 836, y: 78 }, name: 'A' },
  { tube: { x0: 1092, y0: -12, x1: 1050, y1: 138 }, ex: 1050, badge: { x: 1074, y: 78 }, name: 'B' },
];
const TICKS = [
  { mL: 300, y: 289 },
  { mL: 200, y: 389 },
  { mL: 100, y: 489 },
];

let view = { w: 1280, h: 720, s: 1, ox: 0, oy: 0 };
let fontsReady = false;
let t0 = -1;

let seed = 41;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const bubbles = [];
for (let i = 0; i < 24; i++) {
  bubbles.push({ s: i % 2, dx: rnd() * 36 - 18, r: 1.6 + rnd() * 1.9, ph: rnd() * 0.9, spd: 0.7 + rnd() * 0.5 });
}

const mixA = (a, b, t, al) => `rgba(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))},${al})`;

function level(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  if (t < POUR_T) return 0.3 + 0.45 * easeIO(t / POUR_T);
  if (t < BLUE_END) return 0.75;
  return 0.75 - 0.45 * easeIO((t - BLUE_END) / DRAIN_T);
}
const kSnap = (t) => { const k = clamp((t - FLASH_AT) / FLASH_T); return k * k; };
const pourK = (t) => (t < POUR_T ? clamp(t / 0.15) * clamp((POUR_T - t) / 0.12) : 0);

function layout() {
  const w = Math.max(320, hero.clientWidth);
  const h = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = Math.min(w / 1280, h / 720);
  view = { w, h, s, ox: (w - 1280 * s) / 2, oy: (h - 720 * s) / 2 };
}

function drawSlab(t, ke) {
  ctx.fillStyle = 'rgba(80,66,48,0.2)';
  ctx.beginPath();
  ctx.ellipse(955, 676, 260, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(SLAB.x0, SLAB.y0, SLAB.x1 - SLAB.x0, SLAB.y1 - SLAB.y0, 10);
  ctx.fillStyle = '#26262d';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(SLAB.x0, SLAB.y0, SLAB.x1 - SLAB.x0, 5);
  // LED
  const lampCol = ke > 0.5 ? 'rgba(134,169,255,1)' : `rgba(89,217,140,${Math.sin(t * 5.2) > -0.2 ? 1 : 0.3})`;
  ctx.fillStyle = lampCol;
  ctx.beginPath();
  ctx.arc(748, 614, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ke > 0.5 ? 'rgba(134,169,255,0.2)' : 'rgba(89,217,140,0.2)';
  ctx.beginPath();
  ctx.arc(748, 614, 9, 0, Math.PI * 2);
  ctx.fill();
  if (fontsReady) {
    ctx.font = '600 11px "Inter Var"';
    ctx.letterSpacing = '1.5px';
    ctx.fillStyle = '#565e6c';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MAG-STIR 2', 766, 615);
    ctx.letterSpacing = '0px';
  }
  // dial
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1140, 630, 22, 0, Math.PI * 2);
  ctx.stroke();
  const a = 4.2 * t;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(1140 + Math.cos(a) * 8, 630 + Math.sin(a) * 8);
  ctx.lineTo(1140 + Math.cos(a) * 19, 630 + Math.sin(a) * 19);
  ctx.stroke();
  if (fontsReady) {
    ctx.font = '600 9px "Inter Var"';
    ctx.fillStyle = '#767e8e';
    ctx.textAlign = 'center';
    ctx.fillText('240', 1140, 631);
  }
}

function drawBeakerBody(surf, ke) {
  // empty interior tint
  ctx.fillStyle = 'rgba(190,205,220,0.10)';
  ctx.fillRect(IL, BK.rim + 8, IR - IL, surf - BK.rim - 8);
  // liquid
  ctx.beginPath();
  ctx.moveTo(IL, surf);
  ctx.lineTo(IL, IB - 14);
  ctx.quadraticCurveTo(IL, IB, IL + 14, IB);
  ctx.lineTo(IR - 14, IB);
  ctx.quadraticCurveTo(IR, IB, IR, IB - 14);
  ctx.lineTo(IR, surf);
  ctx.closePath();
  ctx.fillStyle = mixA([223, 231, 238], [19, 26, 61], ke, 0.95);
  ctx.fill();
  // meniscus
  ctx.strokeStyle = ke > 0.5 ? 'rgba(190,206,244,0.75)' : 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(CX, surf, (IR - IL) / 2 - 1, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawVortex(t, surf, ke) {
  const lineCol = mixA([122, 140, 168], [178, 196, 236], ke, 0.55);
  // funnel walls
  ctx.strokeStyle = mixA([122, 140, 168], [178, 196, 236], ke, 0.35);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(CX - 58, surf);
  ctx.quadraticCurveTo(CX - 40, surf + 42, CX - 8, surf + 86);
  ctx.moveTo(CX + 58, surf);
  ctx.quadraticCurveTo(CX + 40, surf + 42, CX + 8, surf + 86);
  ctx.stroke();
  // rotating streaks
  ctx.lineCap = 'round';
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 2.5;
  for (const R of [62, 94, 126]) {
    const a0 = SWIRL * t + R * 1.3;
    ctx.beginPath();
    ctx.ellipse(CX, surf, R, 5 + R * 0.055, 0, a0, a0 + 2.1);
    ctx.stroke();
  }
  // dip
  ctx.fillStyle = mixA([150, 165, 190], [205, 220, 250], ke, 0.4);
  ctx.beginPath();
  ctx.ellipse(CX, surf + 1, 30, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBar(t, ke) {
  const th = 4.2 * t;
  for (const [a, al] of [[th, 0.85], [th + 0.55, 0.4]]) {
    ctx.save();
    ctx.translate(CX, IB - 16);
    ctx.rotate(a);
    ctx.globalAlpha = al;
    ctx.fillStyle = '#e8eef4';
    ctx.beginPath();
    ctx.roundRect(-32, -6, 64, 12, 6);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawBubbles(t, surf, pk) {
  const linger = t < POUR_T ? 1 : clamp(1 - (t - POUR_T) / 0.7);
  if (linger <= 0) return;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const b of bubbles) {
    const tau = ((t * b.spd + b.ph) % 0.9) / 0.9;
    const y = surf + 56 - tau * 56;
    const x = STREAMS[b.s].ex + b.dx + Math.sin(tau * 8 + b.ph * 9) * 7;
    const al = pk * (1 - tau) * linger;
    if (al <= 0.02) continue;
    ctx.globalAlpha = al;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStreams(t, surf, pk) {
  if (pk <= 0.02) return;
  for (const s of STREAMS) {
    ctx.globalAlpha = pk;
    ctx.strokeStyle = 'rgba(205,220,235,0.9)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.ex, 146);
    for (let q = 0; q <= 8; q++) {
      const y = 146 + ((surf - 146) * q) / 8;
      const x = s.ex + Math.sin(t * 9 + q * 1.4 + s.ex) * 2.2;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawGlass() {
  ctx.strokeStyle = 'rgba(54,64,80,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(BK.L, BK.rim, BK.R - BK.L, BK.bot - BK.rim, 16);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(CX, BK.rim, (BK.R - BK.L) / 2, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(BK.L + 12, BK.rim + 30);
  ctx.lineTo(BK.L + 12, BK.bot - 26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(BK.R - 14, BK.rim + 44);
  ctx.lineTo(BK.R - 14, BK.bot - 40);
  ctx.stroke();
}

function drawTicks(ke) {
  const col = ke > 0.5 ? 'rgba(188,203,235,0.85)' : 'rgba(70,82,102,0.8)';
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 1.5;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const tk of TICKS) {
    ctx.beginPath();
    ctx.moveTo(IR - 16, tk.y);
    ctx.lineTo(IR - 5, tk.y);
    ctx.stroke();
    if (fontsReady) {
      ctx.font = '600 11px "Inter Var"';
      ctx.fillText(String(tk.mL), IR - 22, tk.y);
    }
  }
  if (fontsReady) {
    ctx.font = '500 9px "Inter Var"';
    ctx.fillText('mL', IR - 22, TICKS[0].y - 14);
  }
}

function drawTubes() {
  for (const s of STREAMS) {
    const { x0, y0, x1, y1 } = s.tube;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 6;
    const ny = (dx / len) * 6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(120,140,160,0.4)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,246,250,0.6)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * 0.3, y0 + ny * 0.3);
    ctx.lineTo(x1 + nx * 0.3, y1 + ny * 0.3);
    ctx.stroke();
    // solution inside the tube
    ctx.strokeStyle = 'rgba(205,222,238,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0 + dx * 0.28, y0 + dy * 0.28);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    // badge
    ctx.beginPath();
    ctx.arc(s.badge.x, s.badge.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#f2ede3';
    ctx.fill();
    ctx.strokeStyle = 'rgba(54,64,80,0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (fontsReady) {
      ctx.fillStyle = '#2a2620';
      ctx.font = '700 12px "Inter Var"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.name, s.badge.x, s.badge.y + 1);
    }
  }
}

function drawCard(t, ke) {
  ctx.beginPath();
  ctx.roundRect(CARD.x, CARD.y, CARD.w, CARD.h, 10);
  ctx.fillStyle = '#10131c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (!fontsReady) return;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '2.5px';
  ctx.font = '600 10px "Inter Var"';
  ctx.fillStyle = '#8b94a6';
  ctx.fillText('STOPCLOCK', CARD.x + 14, CARD.y + 26);
  ctx.letterSpacing = '0px';
  const tt = ((t % LOOP) + LOOP) % LOOP;
  const mm = String(Math.floor(tt / 60)).padStart(2, '0');
  const ss = (tt % 60).toFixed(2).padStart(5, '0');
  ctx.font = '700 23px "Inter Var"';
  ctx.fillStyle = ke > 0.5 ? '#9db8ff' : '#eef2f8';
  ctx.fillText(`${mm}:${ss}`, CARD.x + 14, CARD.y + 62);
  const lamp = ke > 0.5 ? 'rgba(134,169,255,1)' : `rgba(89,217,140,${Math.sin(t * 5.2) > -0.2 ? 1 : 0.3})`;
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(CARD.x + CARD.w - 20, CARD.y + 23, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawStateRow(t, ke) {
  if (!fontsReady) return;
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '2px';
  ctx.font = '600 12px "Inter Var"';
  ctx.fillStyle = '#6d7688';
  ctx.textAlign = 'left';
  ctx.fillText('STIRRER · 240 RPM', SLAB.x0 + 6, 695);
  const state = t >= BLUE_END ? ['RESETTING', '#a3874f'] : ke > 0.5 ? ['BLUE-BLACK', '#5f7ce0'] : ['CLEAR', '#5c6a86'];
  ctx.fillStyle = state[1];
  ctx.textAlign = 'right';
  ctx.fillText(state[0], SLAB.x1 - 6, 695);
  ctx.letterSpacing = '0px';
}

function draw(t) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  const surf = IB - level(tt) * INNER_H;
  const ke = kSnap(tt);
  const pk = pourK(tt);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  drawSlab(tt, ke);
  drawBeakerBody(surf, ke);
  // flash veil, clipped to the liquid
  const veil = Math.sin(clamp((tt - FLASH_AT) / FLASH_T) * Math.PI) * 0.13;
  if (veil > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(IL, surf, IR - IL, IB - surf);
    ctx.clip();
    ctx.fillStyle = `rgba(255,255,255,${veil.toFixed(3)})`;
    ctx.fillRect(IL, surf, IR - IL, IB - surf);
    ctx.restore();
  }
  drawVortex(tt, surf, ke);
  drawBar(tt, ke);
  drawBubbles(tt, surf, pk);
  drawStreams(tt, surf, pk);
  drawGlass();
  drawTicks(ke);
  drawTubes();
  drawCard(tt, ke);
  drawStateRow(tt, ke);
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  const t = t0 < 0 ? 0 : (now - t0) / 1000;
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Promise.all([
  document.fonts.load('600 16px "Inter Var"'),
  document.fonts.load('700 24px "Inter Var"'),
  document.fonts.load('400 16px "Inter Var"'),
]).then(() => {
  fontsReady = true;
  t0 = performance.now();
}).catch(() => {
  fontsReady = true;
  t0 = performance.now();
});
