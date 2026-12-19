/**
 * A wired doorbell chime, drawn on canvas as a pure function of the loop clock.
 * The brass push lights, a solenoid plunger strikes the long tuned bar, the short
 * bar answers a beat later, and both bars keep humming with vibration trails.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_AT = 0.45; // seconds in when the push lights and the first plunger arms
const DING_AT = 0.68; // seconds in when plunger one strikes the long bar
const DONG_AT = 1.5; // seconds in when plunger two strikes the short bar
const STRIKE_HOLD = 0.25; // seconds the plunger stays against the bar
const RISE = 0.18; // seconds of plunger travel forward
const FALL = 0.2; // seconds of plunger travel back
const DECAY = 2.2; // seconds of vibration time constant
const PUSH_HOLD = 1.9; // seconds the push light holds before fading
const LOOP = 6; // seconds before someone rings again
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let u = 1;
let plate = { x: 0, y: 0, w: 0, h: 0 };
let bar1 = { x: 0, y: 0, w: 0, h: 0 };
let bar2 = { x: 0, y: 0, w: 0, h: 0 };
let push = { cx: 0, cy: 0, r: 0 };
let bg = null;
let warm = null;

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
  plate.x = W * 0.51;
  plate.y = H * 0.09;
  plate.w = W * 0.415;
  plate.h = H * 0.71;
  bar1 = { x: plate.x + 40 * u, y: plate.y + plate.h * 0.26, w: plate.w - 150 * u, h: 24 * u };
  bar2 = { x: plate.x + 40 * u, y: plate.y + plate.h * 0.56, w: plate.w - 210 * u, h: 24 * u };
  push.cx = plate.x - 58 * u;
  push.cy = plate.y + plate.h + 42 * u;
  push.r = 26 * u;
  buildBackground();
  buildSprites();
}

function buildSprites() {
  warm = document.createElement('canvas');
  warm.width = warm.height = 220;
  const g = warm.getContext('2d');
  const r = g.createRadialGradient(110, 110, 6, 110, 110, 110);
  r.addColorStop(0, 'rgba(255, 214, 150, 0.9)');
  r.addColorStop(0.4, 'rgba(255, 176, 96, 0.4)');
  r.addColorStop(1, 'rgba(255, 176, 96, 0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 220, 220);
}

function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  let s = 23;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#c2b199');
  wall.addColorStop(1, '#a08b72');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 420; i++) {
    g.globalAlpha = 0.02 + rnd() * 0.03;
    g.fillStyle = rnd() > 0.5 ? '#7a6650' : '#d8c8b0';
    g.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  g.globalAlpha = 1;
  const win = g.createRadialGradient(W * 0.1, H * 0.05, 40, W * 0.1, H * 0.05, H * 1.1);
  win.addColorStop(0, 'rgba(255, 242, 214, 0.16)');
  win.addColorStop(1, 'rgba(255, 242, 214, 0)');
  g.fillStyle = win;
  g.fillRect(0, 0, W, H);

  const rail = H * 0.87;
  g.fillStyle = 'rgba(90, 70, 46, 0.28)';
  g.fillRect(0, rail, W, H - rail);
  g.fillStyle = '#8a7458';
  g.fillRect(0, rail - 3, W, 3);

  // wire conduit from plate down to the push
  g.strokeStyle = '#2e3138';
  g.lineWidth = 5 * u;
  g.beginPath();
  g.moveTo(plate.x + 34 * u, plate.y + plate.h);
  g.quadraticCurveTo(plate.x + 10 * u, plate.y + plate.h + 26 * u, push.cx + push.r * 0.5, push.cy - push.r);
  g.stroke();

  // plate shadow and oak plate
  g.fillStyle = 'rgba(58, 42, 26, 0.3)';
  g.beginPath();
  g.roundRect(plate.x + 12 * u, plate.y + 16 * u, plate.w, plate.h, 18 * u);
  g.fill();
  const oak = g.createLinearGradient(plate.x, 0, plate.x + plate.w, 0);
  oak.addColorStop(0, '#856542');
  oak.addColorStop(0.5, '#7c5c3c');
  oak.addColorStop(1, '#6f5136');
  g.fillStyle = oak;
  g.beginPath();
  g.roundRect(plate.x, plate.y, plate.w, plate.h, 18 * u);
  g.fill();
  g.strokeStyle = '#553d26';
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = 'rgba(255, 230, 190, 0.14)';
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(plate.x + 5 * u, plate.y + 5 * u, plate.w - 10 * u, plate.h - 10 * u, 14 * u);
  g.stroke();
  for (let i = 0; i < 24; i++) {
    const gx = plate.x + 18 * u + rnd() * (plate.w - 36 * u);
    g.globalAlpha = 0.05 + rnd() * 0.1;
    g.strokeStyle = '#342414';
    g.lineWidth = 1 + rnd() * 1.6;
    g.beginPath();
    g.moveTo(gx, plate.y + 10 * u);
    g.bezierCurveTo(gx + 8 * u, plate.y + plate.h * 0.35, gx - 8 * u, plate.y + plate.h * 0.65, gx + 4 * u, plate.y + plate.h - 10 * u);
    g.stroke();
  }
  g.globalAlpha = 1;
  for (const [sx, sy] of [[plate.x + 22 * u, plate.y + 22 * u], [plate.x + plate.w - 22 * u, plate.y + 22 * u], [plate.x + 22 * u, plate.y + plate.h - 22 * u], [plate.x + plate.w - 22 * u, plate.y + plate.h - 22 * u]]) {
    g.beginPath();
    g.arc(sx, sy, 6 * u, 0, Math.PI * 2);
    g.fillStyle = '#c9b277';
    g.fill();
    g.strokeStyle = '#6e5836';
    g.lineWidth = 1.5;
    g.stroke();
    g.beginPath();
    g.moveTo(sx - 3.5 * u, sy);
    g.lineTo(sx + 3.5 * u, sy);
    g.stroke();
  }

  for (const bar of [bar1, bar2]) {
    g.fillStyle = '#33261a';
    g.fillRect(bar.x - 6 * u, bar.y + bar.h - 2 * u, 14 * u, 12 * u);
    g.fillRect(bar.x + bar.w - 8 * u, bar.y + bar.h - 2 * u, 14 * u, 12 * u);
    const sx = bar.x + bar.w;
    const cy = bar.y + bar.h + 34 * u;
    g.fillStyle = '#3a2d22';
    g.beginPath();
    g.roundRect(sx - 15 * u, cy, 30 * u, 38 * u, 4 * u);
    g.fill();
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#94502a' : '#c9703c';
      g.fillRect(sx - 13 * u, cy + 3 * u + i * 5.6 * u, 26 * u, 3.4 * u);
    }
    g.fillStyle = '#1f1710';
    g.fillRect(sx - 2 * u, cy, 4 * u, 38 * u);
  }

  // brass push rose and ivory button (the lit overlay is drawn per frame)
  g.fillStyle = 'rgba(58, 42, 26, 0.3)';
  g.beginPath();
  g.arc(push.cx + 4 * u, push.cy + 6 * u, push.r, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(push.cx, push.cy, push.r, 0, Math.PI * 2);
  g.fillStyle = '#3a3f46';
  g.fill();
  g.beginPath();
  g.arc(push.cx, push.cy, push.r * 0.78, 0, Math.PI * 2);
  g.fillStyle = '#c9b277';
  g.fill();
  g.beginPath();
  g.arc(push.cx, push.cy, push.r * 0.5, 0, Math.PI * 2);
  g.fillStyle = '#efe8d8';
  g.fill();
}

function plungerPose(t, at) {
  if (t < at - RISE) return 0;
  if (t < at) return (t - (at - RISE)) / RISE;
  if (t < at + STRIKE_HOLD) return 1;
  if (t < at + STRIKE_HOLD + FALL) return 1 - (t - at - STRIKE_HOLD) / FALL;
  return 0;
}

function drawPlunger(bar, pose) {
  const sx = bar.x + bar.w;
  const coilTop = bar.y + bar.h + 34 * u;
  const tip = bar.y + bar.h + 12 * u - pose * 11 * u;
  ctx.fillStyle = '#d8b26a';
  ctx.fillRect(sx - 3.5 * u, tip, 7 * u, Math.max(2, coilTop - tip));
  ctx.fillStyle = 'rgba(90, 60, 20, 0.5)';
  ctx.fillRect(sx + 1.5 * u, tip, 2 * u, Math.max(2, coilTop - tip));
}

function drawRings(bar, at, t, amp) {
  if (amp <= 0.03 || t < at) return;
  const sx = bar.x + bar.w;
  const cy = bar.y + bar.h / 2;
  const elapsed = t - at;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(plate.x, plate.y, plate.w, plate.h, 18 * u);
  ctx.clip();
  for (let k = 0; k < 3; k++) {
    const r = 16 * u + elapsed * 260 * u - k * 34 * u;
    if (r < 10 * u || r > 190 * u) continue;
    ctx.globalAlpha = amp * 0.85 * (1 - r / (190 * u));
    ctx.strokeStyle = '#ffe8c4';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.arc(sx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawBar(bar, amp, flash) {
  const blur = amp * 16 * u;
  const layers = [[0, 1]];
  if (blur > 0.5) layers.push([-blur * 0.5, 0.4], [blur * 0.5, 0.4], [-blur * 0.85, 0.25], [blur * 0.85, 0.25], [-blur * 1.25, 0.12], [blur * 1.25, 0.12]);
  for (const [dy, a] of layers) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.roundRect(bar.x, bar.y + dy, bar.w, bar.h, bar.h / 2);
    ctx.fillStyle = '#d9b26a';
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 84, 30, 0.4)';
    ctx.fillRect(bar.x + 10 * u, bar.y + dy + bar.h * 0.62, bar.w - 20 * u, bar.h * 0.22);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 240, 200, 0.5)';
  ctx.fillRect(bar.x + 8 * u, bar.y + 3 * u, bar.w - 16 * u, 3 * u);
  if (flash > 0.02) {
    const sx = bar.x + bar.w;
    const fy = bar.y + bar.h;
    ctx.globalAlpha = flash * 0.9;
    ctx.strokeStyle = '#ffe9c8';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.arc(sx, fy, (8 + 30 * (1 - flash)) * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, fy, 4.5 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#fff4dd';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawPush(on) {
  const { cx, cy, r } = push;
  if (on > 0.01) {
    ctx.globalAlpha = on * 0.7;
    ctx.drawImage(warm, cx - 150 * u, cy - 150 * u, 300 * u, 300 * u);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 176, 96, ${0.85 * on})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 190, 110, ${0.9 * on})`;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const a1 = t > DING_AT ? Math.exp(-(t - DING_AT) / DECAY) : 0;
  const a2 = t > DONG_AT ? Math.exp(-(t - DONG_AT) / DECAY) : 0;
  const amp1 = a1 < 0.02 ? 0 : a1;
  const amp2 = a2 < 0.02 ? 0 : a2;
  const p1 = plungerPose(t, DING_AT);
  const p2 = plungerPose(t, DONG_AT);
  const flash1 = t >= DING_AT ? Math.max(0, 1 - (t - DING_AT) / 0.25) : 0;
  const flash2 = t >= DONG_AT ? Math.max(0, 1 - (t - DONG_AT) / 0.25) : 0;
  const on = smooth01((t - PRESS_AT) / 0.2) * (1 - smooth01((t - PUSH_HOLD) / 0.7));

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  drawRings(bar1, DING_AT, t, amp1);
  drawRings(bar2, DONG_AT, t, amp2);
  drawBar(bar1, amp1, flash1);
  drawBar(bar2, amp2, flash2);
  drawPlunger(bar1, p1);
  drawPlunger(bar2, p2);
  drawPush(on);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
