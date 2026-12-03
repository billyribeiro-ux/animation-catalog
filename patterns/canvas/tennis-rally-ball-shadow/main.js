/**
 * Topspin rally in profile. Every shot is a chained waypoint parabola with heavy topspin
 * gravity so the ball dips late, bounces once per side, and the shadow tracks its height.
 * The whole rally is precomputed, so each frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const G_TOP = 2600; // px/s^2 topspin dip
const G_LOB = 1250; // px/s^2 for the slow lob
const EXCHANGES = 6; // shots in the rally before the passing shot
const HOLD = 1.1; // seconds the winner flash holds before the loop restarts
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scoreEl = document.querySelector('[data-score]');
const flashEl = document.querySelector('[data-flash]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, courtY = 0, BALL_R = 9;
let statics = null;
const PX = [], PY = [], SPIN = [];
const hitIdx = [];
let N = 0, LOOP = 1, winStart = 0;
let lastText = '', flashOn = false;

function arc(x0, y0, x1, y1, T, g) {
  const steps = Math.max(2, Math.round(T * 60));
  const vx = (x1 - x0) / T;
  const vy = ((y1 - y0) + 0.5 * g * T * T) / T;
  const dt = T / steps;
  for (let k = 1; k <= steps; k++) {
    const t = k * dt;
    PX.push(x0 + vx * t);
    PY.push(y0 + vy * t - 0.5 * g * t * t);
    SPIN.push((SPIN.length ? SPIN[SPIN.length - 1] : 0) + (vx / BALL_R) * dt);
  }
}

function build() {
  PX.length = PY.length = SPIN.length = 0;
  hitIdx.length = 0;
  const pL = W * 0.16, pR = W * 0.84, contact = courtY - 104;
  let x = pL, y = contact, side = 1;
  for (let i = 0; i < EXCHANGES; i++) {
    const lob = i % 3 === 1;
    const bX = side > 0 ? W * (0.575 + 0.02 * (i % 2)) : W * (0.425 - 0.02 * (i % 2));
    arc(x, y, bX, courtY, lob ? 0.6 : 0.46, lob ? G_LOB : G_TOP);
    const tx = side > 0 ? pR : pL;
    hitIdx.push(PX.length);
    arc(bX, courtY, tx, contact, lob ? 0.5 : 0.38, lob ? G_LOB : G_TOP * 0.92);
    x = tx;
    y = contact;
    side = -side;
  }
  const winX = side > 0 ? W * 1.08 : -W * 0.08;
  arc(x, y, winX, courtY - 6, 0.52, G_TOP * 0.85);
  winStart = hitIdx[hitIdx.length - 1] + 12;
  const rest = SPIN.length ? SPIN[SPIN.length - 1] : 0;
  for (let k = 0; k < HOLD * 60; k++) {
    PX.push(winX);
    PY.push(courtY - 6);
    SPIN.push(rest);
  }
  N = PX.length;
  LOOP = N / 60;
}

function paintStatics() {
  statics = document.createElement('canvas');
  statics.width = canvas.width;
  statics.height = canvas.height;
  const c = statics.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = c.createLinearGradient(0, 0, 0, courtY);
  sky.addColorStop(0, '#f6f1e3');
  sky.addColorStop(1, '#eadfc8');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, courtY);
  c.fillStyle = 'rgba(120,90,60,0.08)';
  c.fillRect(0, courtY * 0.32, W, courtY * 0.05);
  const clay = c.createLinearGradient(0, courtY, 0, H);
  clay.addColorStop(0, '#c56f45');
  clay.addColorStop(1, '#a35230');
  c.fillStyle = clay;
  c.fillRect(0, courtY, W, H - courtY);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  c.fillStyle = 'rgba(255,230,200,0.12)';
  for (let i = 0; i < 420; i++) {
    c.fillRect(rnd() * W, courtY + rnd() * (H - courtY), 2, 2);
  }
  c.fillStyle = 'rgba(255,252,244,0.85)';
  c.fillRect(0, courtY + 8, W, 4);
  c.fillStyle = 'rgba(255,252,244,0.5)';
  c.fillRect(0, courtY + (H - courtY) * 0.42, W, 3);
  // the net
  const nx = W * 0.5;
  c.strokeStyle = '#2c2317';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(nx, courtY + 2);
  c.lineTo(nx, courtY - 48);
  c.stroke();
  c.strokeStyle = 'rgba(44,35,23,0.35)';
  c.lineWidth = 1;
  for (let x = nx - 60; x <= nx + 60; x += 4) {
    const sag = Math.max(0, 10 - Math.abs(x - nx) * 0.16);
    c.beginPath();
    c.moveTo(x, courtY - 46 + sag);
    c.lineTo(x, courtY);
    c.stroke();
  }
  c.strokeStyle = '#f6f2e6';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(nx - 62, courtY - 44);
  c.quadraticCurveTo(nx, courtY - 52, nx + 62, courtY - 44);
  c.stroke();
  c.fillStyle = '#2c2317';
  c.fillRect(nx - 3, courtY - 46, 6, 46);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  courtY = H * 0.74;
  BALL_R = Math.max(7, Math.min(10, H * 0.014));
  build();
  paintStatics();
}

function swingPhase(playerRight, idx) {
  let last = -999, next = 1e9;
  for (let i = playerRight ? 0 : 1; i < hitIdx.length; i += 2) {
    const h = hitIdx[i];
    if (h <= idx && h > last) last = h;
    if (h > idx && h < next) next = h;
  }
  if (idx <= last + 18) return Math.max(0, Math.min(1, (idx - last) / 18));
  return Math.max(-1, Math.min(0, -((next - idx) / 16)));
}

function figure(px, facing, swing) {
  const base = courtY;
  ctx.strokeStyle = '#23304a';
  ctx.fillStyle = '#23304a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(px - 6, base - 40);
  ctx.lineTo(px - 10, base);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + 6, base - 40);
  ctx.lineTo(px + 11, base);
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(px, base - 38);
  ctx.lineTo(px + facing * 3, base - 74);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + facing * 4, base - 86, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(px + facing * 2, base - 70);
  ctx.lineTo(px - facing * 14, base - 52);
  ctx.stroke();
  const a = swing < 0 ? -2.4 + (swing + 1) * 1.0 : -1.4 + swing * 2.2;
  const sx = px + facing * 3, sy = base - 72;
  const hx = sx + Math.cos(a) * 26 * facing, hy = sy + Math.sin(a) * 26;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  const rx = sx + Math.cos(a) * 40 * facing, ry = sy + Math.sin(a) * 40;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(Math.atan2(ry - sy, rx - sx));
  ctx.strokeStyle = '#8c2f1b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(8, 0, 13, 9.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,47,27,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(8, 0, 13, 9.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function render(nowSec) {
  const t = nowSec % LOOP;
  const fidx = Math.min(N - 1.001, t * 60);
  const i0 = fidx | 0, fr = fidx - i0;
  const bx = PX[i0] + (PX[i0 + 1] - PX[i0]) * fr;
  const by = PY[i0] + (PY[i0 + 1] - PY[i0]) * fr;
  const ang = SPIN[i0] + (SPIN[i0 + 1] - SPIN[i0]) * fr;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(statics, 0, 0, W, H);

  figure(W * 0.16, 1, swingPhase(false, i0));
  figure(W * 0.84, -1, swingPhase(true, i0));

  const hFrac = Math.max(0, Math.min(1, (courtY - by) / 260));
  ctx.fillStyle = 'rgba(60,25,10,' + (0.3 - hFrac * 0.22).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(bx, courtY + 7, 20 - hFrac * 11, 5.5 - hFrac * 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tr0 = Math.max(0, i0 - 40);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let chunk = 0; chunk < 3; chunk++) {
    const a = tr0 + chunk * 13, b = tr0 + (chunk + 1) * 13;
    if (a >= i0) break;
    ctx.strokeStyle = 'rgba(196,214,60,' + (0.06 + chunk * 0.09).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(PX[a], PY[a]);
    for (let k = a + 1; k <= Math.min(b, i0); k++) ctx.lineTo(PX[k], PY[k]);
    ctx.stroke();
  }

  ctx.fillStyle = '#d6e34f';
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,250,220,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R * 0.62, ang, ang + 2.1);
  ctx.stroke();

  let rally = 0;
  for (let i = 0; i < hitIdx.length; i++) if (i0 >= hitIdx[i]) rally = i + 1;
  const loopNo = Math.floor(nowSec / LOOP);
  const text = 'SET 2–1 · GAMES 4–3 · RALLY ' + (loopNo * EXCHANGES + rally);
  if (text !== lastText) {
    scoreEl.textContent = text;
    lastText = text;
  }
  const inFlash = i0 >= winStart && i0 <= winStart + 66;
  if (inFlash !== flashOn) {
    flashEl.classList.toggle('on', inFlash);
    flashOn = inFlash;
  }
}

layout();
render(0);
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
