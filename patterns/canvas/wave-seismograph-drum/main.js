/**
 * Seismograph drum. Ruled paper scrolls left under a needle fixed near the right edge;
 * the needle's height is the ground displacement at the exact moment that piece of paper
 * passed under it. Ground motion is a pure function of the clock — quiet micro-tremor
 * plus scheduled quake bursts that rise sharply and ring down — so the whole history
 * stays consistent at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 130; // px of paper per second
const NEEDLE = 0.8; // needle x as a share of the width
const RULE = 26; // px between the red rules
const GRID = 68; // px between the scrolling major grid lines
const QUIET = 6.5; // px of quiet micro-tremor
const GAP_MIN = 3.2; // quietest stretch between two quakes, s
const GAP_MAX = 6.5; // longest stretch between two quakes, s
const PREROLL = 14; // seconds of history before the page opens
const INK = '#231c14';
const RED = '#c24a2a';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
let seed = 31337;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const events = [];
let nextAt = PREROLL - 6; // bursts already in the visible history when the page opens
function pushBursts(upTo) {
  while (nextAt < upTo) {
    events.push({ t0: nextAt, dur: 2.1 + rand() * 1.8, amp: 16 + rand() * 30, w: 42 + rand() * 26 });
    nextAt += GAP_MIN + rand() * (GAP_MAX - GAP_MIN);
  }
}
pushBursts(PREROLL + 80);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clock = document.querySelector('[data-clock]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const ys = new Float32Array(2000);

let W = 1;
let H = 1;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function ground(ts) {
  let y =
    QUIET * 0.6 * Math.sin(ts * 1.9) +
    QUIET * 0.4 * Math.sin(ts * 3.7 + 1.2) +
    QUIET * 0.25 * Math.sin(ts * 6.3 + 2.1);
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const a = ts - e.t0;
    if (a < 0 || a > e.dur) continue;
    const rise = Math.min(1, a / 0.14);
    const env = rise * Math.exp(-a / (e.dur * 0.36));
    y += e.amp * env * (0.7 * Math.sin(a * e.w) + 0.3 * Math.sin(a * e.w * 2.3 + 0.7) + 0.3 * Math.sin(a * 97));
  }
  return y;
}

function frame(now) {
  const tSim = now / 1000 + PREROLL;
  pushBursts(tSim + 20);
  const needleX = W * NEEDLE;
  const centerY = H * 0.56;
  const limit = H * 0.155;

  // paper
  ctx.fillStyle = '#f2ecd9';
  ctx.fillRect(0, 0, W, H);

  // red rules
  ctx.strokeStyle = 'rgba(196, 90, 74, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = centerY % RULE; y < H; y += RULE) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // scrolling major grid lines, with second labels
  const off = (tSim * SPEED) % GRID;
  ctx.strokeStyle = 'rgba(60, 50, 40, 0.1)';
  ctx.beginPath();
  for (let x = -off; x < needleX + GRID; x += GRID) {
    if (x <= 0) continue;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  ctx.stroke();
  // minor ticks
  const minor = GRID / 5;
  const off2 = (tSim * SPEED) % minor;
  ctx.strokeStyle = 'rgba(60, 50, 40, 0.05)';
  ctx.beginPath();
  for (let x = -off2; x < needleX; x += minor) {
    if (x <= 0) continue;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  ctx.stroke();

  // the trace, written up to the needle; fresh paper stays blank to its right
  const step = 2;
  const n = Math.min(ys.length - 1, Math.floor(needleX / step));
  let tipY = centerY;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = i * step;
    const ts = tSim - (needleX - x) / SPEED;
    let y = centerY + ground(ts);
    if (y < centerY - limit) y = centerY - limit;
    if (y > centerY + limit) y = centerY + limit;
    ys[i] = y;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  tipY = ys[n];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // echo pen, faint, like a second stylus a few millimetres off
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const y = centerY + (ys[i] - centerY) * 0.55 + 6;
    if (i === 0) ctx.moveTo(0, y);
    else ctx.lineTo(i * step, y);
  }
  ctx.strokeStyle = 'rgba(35, 28, 20, 0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // the needle arm, hinged above the paper
  const pivotX = needleX + 30;
  const pivotY = H * 0.3;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(needleX + 3, tipY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 4.5, 0, TAU);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(needleX - 9, tipY);
  ctx.lineTo(needleX + 4, tipY - 4.5);
  ctx.lineTo(needleX + 4, tipY + 4.5);
  ctx.closePath();
  ctx.fillStyle = INK;
  ctx.fill();

  // second labels under the major lines
  ctx.font = "500 10px 'Inter Var', sans-serif";
  ctx.fillStyle = 'rgba(60, 50, 40, 0.45)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (let x = -off; x < needleX; x += GRID) {
    if (x < 8) continue;
    const ts = tSim - (needleX - x) / SPEED;
    const sec = Math.floor(((ts % 60) + 60) % 60);
    ctx.fillText(`${String(sec).padStart(2, '0')}s`, x + 3, H - 10);
  }

  if (clock) {
    const total = 13 * 3600 + 47 * 60 + Math.max(0, tSim);
    const hh = Math.floor(total / 3600) % 24;
    const mm = Math.floor(total / 60) % 60;
    const ss = Math.floor(total % 60);
    const dsec = Math.floor((total * 10) % 10);
    clock.innerHTML = `<b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${dsec} UTC</b>`;
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
document.fonts.load("500 10px 'Inter Var'");
requestAnimationFrame(frame);
