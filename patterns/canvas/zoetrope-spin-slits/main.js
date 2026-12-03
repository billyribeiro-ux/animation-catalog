/**
 * Zoetrope. A drum of twelve slit panels spins on a brass stand; the paper strip inside
 * carries twelve phases of a bouncing ball. While the drum crawls, the eye sees flicker and
 * smear (drawn as jitter and ghost overlays in the viewing card); past the lock rate each
 * slit works as a shutter and the phases weld into one continuous bounce, shown live in the
 * "as the eye sees it" card. The spin script is integrated into an angle table once at
 * startup, so every frame is a pure lookup with no accumulated state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N = 12;        // slit panels and strip phases around the drum
const SLIT = 0.34;   // slit width as a fraction of one panel pitch
const LOCK = 1.05;   // revolutions per second where the shutter locks
const UPS = 2.4;     // seconds of spin-up
const HOLDS = 4.4;   // seconds locked
const DOWNS = 1.7;   // seconds of spin-down
const RESTS = 0.9;   // seconds at rest before the next spin-up
const WALL_A = '#5d2a21'; // oxblood panel shades
const WALL_B = '#55261e';
const PAPER_STRIP = '#ece2c6';
const INKFIG = '#241d12';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const CYCLE = UPS + HOLDS + DOWNS + RESTS;
const TAU = Math.PI * 2;
const PITCH = TAU / N;
const DT = 1 / 60;

const ss = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (x, m) => ((x % m) + m) % m;

// Revolutions per second of the scripted spin cycle.
function revs(t) {
  if (t < UPS) return 0.1 + (LOCK - 0.1) * ss(t / UPS);
  if (t < UPS + HOLDS) return LOCK * (1 + 0.02 * Math.sin(t * 2.3));
  if (t < UPS + HOLDS + DOWNS) return lerp(LOCK, 0.12, ss((t - UPS - HOLDS) / DOWNS));
  return 0.05;
}

// Integrate once into an angle table so frames are pure lookups.
const STEPS = Math.ceil(CYCLE / DT);
const ANG = new Float32Array(STEPS + 1);
for (let i = 0; i < STEPS; i++) ANG[i + 1] = ANG[i] + revs(i * DT) * TAU * DT;

function angleAt(t) {
  const tc = mod(t, CYCLE);
  const i = Math.min(STEPS - 1, Math.floor(tc / DT));
  const f = (tc - i * DT) / DT;
  return ANG[i] + (ANG[i + 1] - ANG[i]) * f;
}

let W = 1;
let H = 1;
let U = 1;
let cx = 0;
let cy = 0;
let R = 10;
let drumH = 10;
let vb = { x: 0, y: 0, w: 1, h: 1 };
let bgC = null;
let bandGrad = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  cx = W * 0.615;
  cy = H * 0.585;
  R = Math.min(W * 0.3, H * 0.335);
  drumH = R * 0.95;
  vb = { x: cx - R * 0.6, y: H * 0.085, w: R * 1.2, h: Math.min(H * 0.21, R * 0.62) };

  bandGrad = ctx.createLinearGradient(0, cy - drumH / 2, 0, cy + drumH / 2);
  bandGrad.addColorStop(0, 'rgba(16, 9, 4, 0.5)');
  bandGrad.addColorStop(0.18, 'rgba(16, 9, 4, 0)');
  bandGrad.addColorStop(0.82, 'rgba(16, 9, 4, 0)');
  bandGrad.addColorStop(1, 'rgba(16, 9, 4, 0.5)');

  // Static backdrop: warm wall, wainscot line, floor shadow.
  bgC = document.createElement('canvas');
  bgC.width = Math.round(W * DPR);
  bgC.height = Math.round(H * DPR);
  const b = bgC.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wall = b.createLinearGradient(0, 0, W * 0.3, H);
  wall.addColorStop(0, '#1a1610');
  wall.addColorStop(1, '#100d09');
  b.fillStyle = wall;
  b.fillRect(0, 0, W, H);
  b.strokeStyle = 'rgba(190, 160, 110, 0.05)';
  b.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    b.beginPath();
    b.moveTo(0, H * (0.06 * i));
    b.lineTo(W, H * (0.06 * i));
    b.stroke();
  }
  b.fillStyle = 'rgba(0, 0, 0, 0.5)';
  b.beginPath();
  b.ellipse(cx, cy + drumH / 2 + R * 0.52, R * 1.25, R * 0.16, 0, 0, TAU);
  b.fill();
  const vig = b.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.85);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(6, 4, 2, 0.6)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
}

// One phase of the bouncing-ball figure; used on the strip, in the slits and in the card.
function drawBall(p, x, baseY, r, alpha) {
  const h = 4 * p * (1 - p);
  const y = baseY - h * r * 7;
  const squash = Math.max(0, (0.14 - h) / 0.14);
  const rx = r * (1 + 0.55 * squash);
  const ry = r * (1 - 0.3 * squash);
  ctx.globalAlpha = alpha * 0.3 * (1 - 0.5 * h);
  ctx.fillStyle = '#3a2f1c';
  ctx.beginPath();
  ctx.ellipse(x, baseY, r * (1.7 - h * 0.9), r * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = INKFIG;
  ctx.beginPath();
  ctx.ellipse(x, y - ry, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStripCell(k, x0, x1, top, bot) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, top, x1 - x0, bot - top);
  ctx.clip();
  ctx.fillStyle = PAPER_STRIP;
  ctx.fillRect(x0, top, x1 - x0, bot - top);
  ctx.strokeStyle = 'rgba(70, 58, 36, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, top + 0.5, x1 - x0 - 1, bot - top - 1);
  ctx.fillStyle = 'rgba(60, 48, 28, 0.55)';
  ctx.fillRect(x0 + 2, bot - 5 * U, x1 - x0 - 4, 1.6);
  const r = Math.min((x1 - x0) * 0.2, (bot - top) * 0.115);
  drawBall(k / N, (x0 + x1) / 2, bot - 6 * U, r, 1);
  ctx.restore();
}

function render(now) {
  const t = now / 1000;
  const tc = mod(t, CYCLE);
  const a = angleAt(t);
  const rpm = revs(tc) * 60;
  const locked = revs(tc) > LOCK * 0.82;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bgC, 0, 0, W, H);

  // Stand: plinth, legs, spindle finial.
  const baseY = cy + drumH / 2 + R * 0.5;
  ctx.fillStyle = '#2e2314';
  ctx.beginPath();
  ctx.roundRect(cx - R * 0.62, baseY, R * 1.24, R * 0.1, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 176, 108, 0.5)';
  ctx.lineWidth = 8 * U;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * R * 0.5, baseY);
    ctx.quadraticCurveTo(cx + side * R * 0.42, cy + drumH / 2 + R * 0.2, cx + side * R * 0.16, cy + drumH / 2);
    ctx.stroke();
  }

  // Strip cells visible across the front of the drum.
  const top = cy - drumH / 2 + 6 * U;
  const bot = cy + drumH / 2 - 6 * U;
  for (let k = 0; k < N; k++) {
    const am = mod(-a + k * PITCH + Math.PI, TAU) - Math.PI;
    if (am < -Math.PI / 2 - PITCH / 2 || am > Math.PI / 2 + PITCH / 2) continue;
    const aLo = Math.max(-Math.PI / 2, am - PITCH / 2);
    const aHi = Math.min(Math.PI / 2, am + PITCH / 2);
    const x0 = cx + R * Math.sin(aLo);
    const x1 = cx + R * Math.sin(aHi);
    if (x1 - x0 < 1) continue;
    drawStripCell(k, x0, x1, top, bot);
  }
  ctx.fillStyle = bandGrad;
  ctx.fillRect(cx - R, top - 6 * U, R * 2, drumH - 12 * U + 12 * U);

  // Oxblood wall panels between the slits.
  const slitHalf = (SLIT * PITCH) / 2;
  for (let j = 0; j < N; j++) {
    const am = mod(-a + (j + 0.5) * PITCH + Math.PI, TAU) - Math.PI;
    if (Math.abs(am) > Math.PI / 2 + PITCH / 2) continue;
    const aLo = Math.max(-Math.PI / 2, am - PITCH / 2 + slitHalf);
    const aHi = Math.min(Math.PI / 2, am + PITCH / 2 - slitHalf);
    const x0 = cx + R * Math.sin(aLo);
    const x1 = cx + R * Math.sin(aHi);
    if (x1 - x0 < 1) continue;
    ctx.fillStyle = j % 2 ? WALL_A : WALL_B;
    ctx.fillRect(x0, cy - drumH / 2, x1 - x0, drumH);
    ctx.fillStyle = 'rgba(24, 10, 6, 0.35)';
    ctx.fillRect(x0 + (x1 - x0) * 0.3, cy - drumH / 2, 1.4, drumH);
    ctx.fillRect(x0 + (x1 - x0) * 0.7, cy - drumH / 2, 1.4, drumH);
    ctx.fillStyle = 'rgba(14, 7, 3, 0.85)';
    ctx.fillRect(x0 - 1.6 * U, cy - drumH / 2, 1.8 * U, drumH);
    ctx.fillRect(x1, cy - drumH / 2, 1.8 * U, drumH);
  }

  // Brass rims and spindle.
  for (const [yy, ry] of [[cy - drumH / 2, R * 0.13], [cy + drumH / 2, R * 0.15]]) {
    ctx.fillStyle = yy < cy ? '#8a6432' : '#7a5a2c';
    ctx.beginPath();
    ctx.ellipse(cx, yy, R, ry, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3a2a12';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (yy < cy) {
      ctx.fillStyle = '#160e07';
      ctx.beginPath();
      ctx.ellipse(cx, yy + ry * 0.16, R * 0.92, ry * 0.6, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#9c743a';
  ctx.lineWidth = 4 * U;
  ctx.beginPath();
  ctx.moveTo(cx, cy - drumH / 2 - R * 0.1);
  ctx.lineTo(cx, cy - drumH / 2 - R * 0.26);
  ctx.stroke();
  ctx.fillStyle = '#c39552';
  ctx.beginPath();
  ctx.arc(cx, cy - drumH / 2 - R * 0.3, 8 * U, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 210, 0.6)';
  ctx.beginPath();
  ctx.arc(cx - 2.4 * U, cy - drumH / 2 - R * 0.3 - 2.4 * U, 2.2 * U, 0, TAU);
  ctx.fill();

  // Viewing card: what a fixed eye makes of the spinning slits.
  const cardTop = vb.y + 8 * U;
  const cardBot = vb.y + vb.h - 8 * U;
  ctx.fillStyle = '#2a2018';
  ctx.beginPath();
  ctx.roundRect(vb.x - 9 * U, vb.y - 9 * U, vb.w + 18 * U, vb.h + 18 * U, 10 * U);
  ctx.fill();
  ctx.strokeStyle = 'rgba(195, 149, 82, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = PAPER_STRIP;
  ctx.beginPath();
  ctx.roundRect(vb.x, vb.y, vb.w, vb.h, 5 * U);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#6b5a3a';
  ctx.font = `600 ${Math.round(9.5 * U)}px "Inter Var"`;
  ctx.letterSpacing = `${(2.4 * U).toFixed(1)}px`;
  ctx.fillText('AS THE EYE SEES IT', vb.x + vb.w / 2, cardTop + 13 * U);
  ctx.letterSpacing = '0px';

  const idx = mod(Math.floor(a / PITCH), N);
  const flicker = locked ? 1 : 0.5 + 0.5 * Math.abs(Math.sin(t * 34));
  const jitter = locked ? 0 : Math.sin(t * 57) * 3 * U;
  const br = Math.min(vb.w * 0.095, (vb.h - 52 * U) / 8.5);
  const bx = vb.x + vb.w / 2 + jitter;
  const by = cardBot - 12 * U;
  ctx.fillStyle = 'rgba(60, 48, 28, 0.55)';
  ctx.fillRect(bx - vb.w * 0.3, by - 1.6, vb.w * 0.6, 1.6);
  if (!locked) {
    drawBall(mod(idx + 1, N) / N, bx, by, br, 0.16);
    drawBall(mod(idx + 2, N) / N, bx, by, br, 0.08);
  }
  drawBall(idx / N, bx, by, br, flicker);

  // Status lamp and RPM readout under the card.
  ctx.fillStyle = locked ? '#d9b06c' : '#3c352a';
  ctx.beginPath();
  ctx.arc(vb.x + vb.w / 2, vb.y + vb.h + 26 * U, 5 * U, 0, TAU);
  ctx.fill();
  if (locked) {
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 6);
    ctx.drawImage(glowSprite(), vb.x + vb.w / 2 - 20 * U, vb.y + vb.h + 6 * U, 40 * U, 40 * U);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#9b8a68';
  ctx.font = `500 ${Math.round(11 * U)}px "Inter Var"`;
  ctx.letterSpacing = `${(2 * U).toFixed(1)}px`;
  ctx.fillText(`${rpm.toFixed(0)} RPM · ${locked ? 'SHUTTER LOCKED' : 'HUNTING'}`, vb.x + vb.w / 2, vb.y + vb.h + 48 * U);
  ctx.letterSpacing = '0px';
}

let glowC = null;
function glowSprite() {
  if (glowC) return glowC;
  glowC = document.createElement('canvas');
  glowC.width = 128;
  glowC.height = 128;
  const g = glowC.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 200, 110, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 170, 70, 0.35)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return glowC;
}

async function init() {
  await Promise.all([
    document.fonts.load('600 16px "Inter Var"'),
    document.fonts.load('300 40px "Mona Sans Var"'),
  ]);
  layout();
  render(performance.now());
  requestAnimationFrame(frame);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
init();
