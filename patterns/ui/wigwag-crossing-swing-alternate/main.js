/**
 * Wigwag crossing wake-up, drawn on canvas as a pure function of the loop clock.
 * Two pendulum lamps swing counter to each other while their red lenses trade a
 * strobe; mirrored pools bloom on the wet tarmac and the bell arm rocks between.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WAKE_AT = 1.35; // seconds into the loop when the crossing wakes
const IGNITE_RAMP = 0.8; // seconds for both lenses to glow up together
const ALTERNATE_AT = 2.45; // seconds in when the lenses begin trading the flash
const STROBE_PERIOD = 1.9; // seconds for one trade of the flash
const SWING_PERIOD = 2.8; // seconds for one pendulum period
const SWING_DEG = 48; // full deflection of a lamp pendulum
const AMP_RAMP = 1.25; // seconds for the swing to build from still to full
const BELL_PERIOD = 0.68; // seconds for one rock of the bell arm
const LOOP = 9; // seconds for the whole night loop
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let u = 1;
let mastX = 0;
let horizon = 0;
let bracketY = 0;
let hang = 0;
let discR = 0;
let poolY = 0;
let bg = null;
let glow = null;
let pool = null;
let streak = null;

function smooth01(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.6, Math.min(W / 1280, H / 720));
  mastX = Math.round(W * 0.64);
  horizon = Math.round(H * 0.72);
  bracketY = Math.round(H * 0.46);
  hang = 64 * u;
  discR = 40 * u;
  poolY = Math.round(H * 0.875);
  buildBackground();
  buildSprites();
}

function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  let s = 11;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0a0d1a');
  sky.addColorStop(0.55, '#141a2e');
  sky.addColorStop(0.85, '#3a2c38');
  sky.addColorStop(1, '#7c4a34');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizon);

  for (let i = 0; i < 110; i++) {
    g.globalAlpha = 0.12 + rnd() * 0.4;
    g.fillStyle = '#cfd6e8';
    g.fillRect(rnd() * W, rnd() * horizon * 0.72, 1.4, 1.4);
  }
  g.globalAlpha = 1;

  const mx = W * 0.88;
  const my = H * 0.12;
  const mg = g.createRadialGradient(mx, my, 2, mx, my, 95 * u);
  mg.addColorStop(0, 'rgba(226, 224, 210, 0.5)');
  mg.addColorStop(1, 'rgba(226, 224, 210, 0)');
  g.fillStyle = mg;
  g.fillRect(mx - 100 * u, my - 100 * u, 200 * u, 200 * u);
  g.beginPath();
  g.arc(mx, my, 20 * u, 0, Math.PI * 2);
  g.fillStyle = '#dcd8c4';
  g.fill();
  g.beginPath();
  g.arc(mx + 7 * u, my - 5 * u, 17 * u, 0, Math.PI * 2);
  g.fillStyle = '#0e1222';
  g.fill();

  g.fillStyle = '#06070d';
  g.beginPath();
  g.moveTo(0, horizon);
  let x = 0;
  while (x < W) {
    const w2 = 40 + rnd() * 90;
    g.lineTo(x + w2 * 0.5, horizon - (12 + rnd() * 42));
    g.lineTo(x + w2, horizon - 4 - rnd() * 10);
    x += w2;
  }
  g.lineTo(W, horizon);
  g.closePath();
  g.fill();

  const road = g.createLinearGradient(0, horizon, 0, H);
  road.addColorStop(0, '#181a20');
  road.addColorStop(1, '#0c0d12');
  g.fillStyle = road;
  g.fillRect(0, horizon, W, H - horizon);
  for (let i = 0; i < 46; i++) {
    const sh = 30 + rnd() * Math.max(30, H - horizon - 60);
    g.globalAlpha = 0.05 + rnd() * 0.07;
    g.fillStyle = rnd() > 0.5 ? '#8a5a40' : '#2c3550';
    g.fillRect(rnd() * W, horizon + rnd() * Math.max(10, H - horizon - sh), 6 + rnd() * 26, sh);
  }
  g.globalAlpha = 1;

  const railY1 = horizon + 8;
  const railY2 = horizon + 26;
  g.fillStyle = '#05060a';
  for (let tx = 0; tx < W; tx += 30) g.fillRect(tx, railY1, 12, railY2 - railY1);
  g.fillStyle = 'rgba(196, 204, 214, 0.5)';
  g.fillRect(0, railY1, W, 2.5);
  g.fillRect(0, railY2, W, 2.5);

  g.fillStyle = '#0a0b12';
  for (let fx = 30; fx < W; fx += 110) {
    if (Math.abs(fx - mastX) < 90) continue;
    g.fillRect(fx, horizon - 26, 5, 26);
  }

  const mw = 15 * u;
  g.fillStyle = '#191d26';
  g.fillRect(mastX - mw / 2, H * 0.085, mw, H * 0.92 - H * 0.085);
  g.fillStyle = 'rgba(200, 208, 224, 0.28)';
  g.fillRect(mastX - mw / 2, H * 0.085, 2.5, H * 0.92 - H * 0.085);

  const armLen = 118 * u;
  g.fillStyle = '#20242e';
  g.fillRect(mastX - armLen, bracketY - 5 * u, armLen * 2, 10 * u);

  g.save();
  g.translate(mastX, H * 0.165);
  for (const a of [-32, 32]) {
    g.save();
    g.rotate((a * Math.PI) / 180);
    g.fillStyle = '#b9bfc8';
    g.fillRect(-95 * u, -11 * u, 190 * u, 22 * u);
    g.fillStyle = 'rgba(10, 12, 18, 0.45)';
    g.fillRect(-95 * u, 3 * u, 190 * u, 8 * u);
    g.restore();
  }
  g.restore();

  g.fillStyle = '#14171f';
  g.fillRect(mastX - 26 * u, horizon + 34, 52 * u, 10 * u);
}

function buildSprites() {
  glow = document.createElement('canvas');
  glow.width = glow.height = 200;
  let g = glow.getContext('2d');
  let r = g.createRadialGradient(100, 100, 4, 100, 100, 100);
  r.addColorStop(0, 'rgba(255, 240, 220, 0.95)');
  r.addColorStop(0.25, 'rgba(255, 92, 64, 0.85)');
  r.addColorStop(0.6, 'rgba(255, 58, 38, 0.28)');
  r.addColorStop(1, 'rgba(255, 58, 38, 0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 200, 200);

  pool = document.createElement('canvas');
  pool.width = 210;
  pool.height = 90;
  g = pool.getContext('2d');
  r = g.createRadialGradient(105, 45, 5, 105, 45, 105);
  r.addColorStop(0, 'rgba(255, 84, 56, 0.75)');
  r.addColorStop(0.5, 'rgba(255, 60, 40, 0.3)');
  r.addColorStop(1, 'rgba(255, 60, 40, 0)');
  g.fillStyle = r;
  g.beginPath();
  g.ellipse(105, 45, 103, 42, 0, 0, Math.PI * 2);
  g.fill();

  streak = document.createElement('canvas');
  streak.width = 40;
  streak.height = 170;
  g = streak.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 170);
  v.addColorStop(0, 'rgba(255, 76, 50, 0.5)');
  v.addColorStop(1, 'rgba(255, 76, 50, 0)');
  g.fillStyle = v;
  g.fillRect(8, 0, 24, 170);
}

function discDraw(cx, cy, alpha, b) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.fillStyle = '#252933';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, discR * 0.84, 0, Math.PI * 2);
  ctx.fillStyle = '#c9c5b6';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, discR * 0.6, 0, Math.PI * 2);
  ctx.fillStyle = '#252933';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, discR * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = '#5c1710';
  ctx.fill();
  const lit = Math.min(1, b);
  if (lit > 0.02) {
    ctx.globalAlpha = alpha * lit;
    ctx.beginPath();
    ctx.arc(cx, cy, discR * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = '#ff5a3a';
    ctx.fill();
    ctx.drawImage(glow, cx - 85 * u, cy - 85 * u, 170 * u, 170 * u);
    ctx.globalAlpha = alpha * lit * 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, discR * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9d9';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLamp(px, ang, b, ghostDeg) {
  const lx = px + Math.sin(ang) * hang;
  const ly = bracketY + Math.cos(ang) * hang;
  if (ghostDeg > 0.5) {
    for (const s of [-1, 1]) {
      const ga = ang + (s * ghostDeg * Math.PI) / 180;
      discDraw(px + Math.sin(ga) * hang, bracketY + Math.cos(ga) * hang, 0.15, 0);
    }
  }
  ctx.strokeStyle = '#2b303c';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(px, bracketY);
  ctx.lineTo(px + Math.sin(ang) * (hang - discR * 0.88), bracketY + Math.cos(ang) * (hang - discR * 0.88));
  ctx.stroke();
  discDraw(lx, ly, 1, b);
}

function drawPool(x, b) {
  if (b <= 0.02) return;
  ctx.globalAlpha = Math.min(1, b) * 0.9;
  ctx.drawImage(pool, x - 105 * u, poolY - 45 * u, 210 * u, 90 * u);
  ctx.globalAlpha = Math.min(1, b) * 0.5;
  ctx.drawImage(streak, x - 20 * u, horizon + 36, 40 * u, 170 * u);
  ctx.globalAlpha = 1;
}

function drawBell(bellDeg, amp) {
  const py = H * 0.565;
  const armLen = 44 * u;
  const a = (bellDeg * Math.PI) / 180;
  ctx.strokeStyle = '#2a2f3a';
  ctx.lineWidth = 5 * u;
  if (amp > 0.12) {
    ctx.globalAlpha = 0.22;
    for (const off of [-0.09, 0.09]) {
      ctx.beginPath();
      ctx.moveTo(mastX, py);
      ctx.lineTo(mastX + Math.sin(a + off) * armLen, py + Math.cos(a + off) * armLen);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const bx = mastX + Math.sin(a) * armLen;
  const by = py + Math.cos(a) * armLen;
  ctx.beginPath();
  ctx.moveTo(mastX, py);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bx, by, 15 * u, Math.PI, 0);
  ctx.lineTo(bx + 15 * u, by + 5 * u);
  ctx.lineTo(bx - 15 * u, by + 5 * u);
  ctx.closePath();
  ctx.fillStyle = '#a8863c';
  ctx.fill();
  ctx.fillStyle = 'rgba(30, 24, 10, 0.4)';
  ctx.fillRect(bx - 15 * u, by + 1 * u, 30 * u, 3.5 * u);
  ctx.beginPath();
  ctx.arc(bx, by + 7.5 * u, 3 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3020';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mastX, py, 5.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#20242e';
  ctx.fill();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const wind = 1 - smooth01((t - 8.2) / 0.75);
  const ignite = smooth01((t - WAKE_AT) / IGNITE_RAMP);
  let bL;
  let bR;
  if (t < ALTERNATE_AT) {
    bL = bR = ignite * 0.85;
  } else {
    const alt = Math.sin(((t - ALTERNATE_AT) / STROBE_PERIOD) * Math.PI * 2);
    bL = ignite * Math.pow(Math.max(0, alt), 0.7);
    bR = ignite * Math.pow(Math.max(0, -alt), 0.7);
  }
  bL *= wind;
  bR *= wind;
  const amp = smooth01((t - WAKE_AT) / AMP_RAMP) * wind;
  const swing = Math.sin(((t - WAKE_AT) / SWING_PERIOD) * Math.PI * 2);
  const angL = ((SWING_DEG * amp * swing) * Math.PI) / 180;
  const angR = -angL;
  const bell = amp * 30 * Math.sin(((t - WAKE_AT) / BELL_PERIOD) * Math.PI * 2);
  const ghost = 6 * Math.abs(Math.cos(((t - WAKE_AT) / SWING_PERIOD) * Math.PI * 2)) * amp;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  drawPool(mastX - 118 * u + Math.sin(angL) * hang, bL);
  drawPool(mastX + 118 * u + Math.sin(angR) * hang, bR);
  drawLamp(mastX - 118 * u, angL, bL, ghost);
  drawLamp(mastX + 118 * u, angR, bR, ghost);
  drawBell(bell, amp);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
