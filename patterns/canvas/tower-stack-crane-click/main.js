/**
 * Tower stack. A crane trolley swings a block across the top of the screen; a click drops it.
 * Overhang beyond the tower footprint is trimmed off and tumbles away as debris, perfect
 * drops regrow the block, the camera climbs with the tower, and the stack wobbles on a damped
 * spring that every landing kicks.
 */
// --- Tunables ---------------------------------------------------------------------------------
const BLOCK_H = 34; // px per block
const START_W = 250; // px width of the base block
const MAX_W = 250; // width cap a perfect drop regrows toward
const GRAVITY = 3000; // px/s²
const SWING_SPEED = 1.15; // rad/s of the trolley swing
const SWING_AMP = 0.18; // fraction of the viewport width, swung around the tower top
const CABLE = 130; // px of cable under the trolley
const PERFECT_SLACK = 6; // px tolerance for a perfect drop
const MIN_W = 14; // below this the tower topped out
const GROUND_Y = 660; // world y of the ground line
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scoreEl = document.querySelector('[data-score]');
const heightEl = document.querySelector('[data-height]');
const perfectEl = document.querySelector('[data-perfect]');
const overEl = document.querySelector('[data-over]');
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1280;
let H = 720;
let sky = null;
const stars = [];
const skyline = [];
for (let i = 0; i < 80; i++) stars.push([Math.random(), Math.random() * 0.55, Math.random() * 6.28]);
{
  let x = -0.05;
  while (x < 1.1) {
    const bw = 0.02 + Math.random() * 0.05;
    skyline.push([x, bw, 0.05 + Math.random() * 0.16]);
    x += bw + 0.004 + Math.random() * 0.02;
  }
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b2440');
  sky.addColorStop(0.55, '#5d3a55');
  sky.addColorStop(1, '#c97b52');
}
window.addEventListener('resize', layout);
layout();

let now = 0;
let lastMs = 0;
let blocks = [];
let topY = 0; // world y where the next block lands
let curW = START_W;
let falling = null;
let hang = false;
let nextAt = 0.6;
let debris = [];
let fx = []; // rings and floaters
let wobbleA = 0;
let wobbleV = 0;
let score = 0;
let perfects = 0;
let over = false;

function reset() {
  blocks = [{ x: W / 2, w: START_W, hue: 195, y: GROUND_Y - BLOCK_H }];
  topY = GROUND_Y - BLOCK_H;
  curW = START_W;
  falling = null;
  hang = false;
  nextAt = now + 0.5;
  debris = [];
  fx = [];
  wobbleA = 0;
  wobbleV = 0;
  score = 0;
  perfects = 0;
  over = false;
  overEl.classList.remove('show');
  hud();
}
function hud() {
  scoreEl.textContent = String(score);
  heightEl.textContent = Math.max(0, Math.round((GROUND_Y - topY - BLOCK_H) / 40)) + ' m';
  perfectEl.textContent = String(perfects);
}
function swingX(t) {
  const top = blocks[blocks.length - 1];
  return top.x + Math.sin(t * SWING_SPEED) * W * SWING_AMP;
}
function drop() {
  if (over) {
    reset();
    return;
  }
  if (!hang || falling) return;
  falling = {
    x: swingX(now),
    y: 96 + CABLE + BLOCK_H / 2 + camY(),
    w: curW,
    hue: (blocks.length * 9 + 195) % 360,
    vx: SWING_SPEED * W * SWING_AMP * Math.cos(now * SWING_SPEED) * 0.1,
    vy: 60,
  };
  hang = false;
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  drop();
});

function camY() {
  return Math.max(0, topY - H * 0.42);
}

function land(f) {
  const top = blocks[blocks.length - 1];
  const l = f.x - f.w / 2;
  const r = f.x + f.w / 2;
  const tl = top.x - top.w / 2;
  const tr = top.x + top.w / 2;
  const ol = Math.max(l, tl);
  const or = Math.min(r, tr);
  if (or - ol < 4) {
    if (f.y - camY() > H + 140) {
      falling = null;
      nextAt = now + 0.4;
      fx.push({ x: f.x, y: topY - camY(), at: now, text: 'missed' });
    }
    return false;
  }
  const dx = f.x - top.x;
  let w = or - ol;
  if (Math.abs(dx) < PERFECT_SLACK) {
    w = Math.min(MAX_W, w + 14);
    perfects++;
    fx.push({ x: (ol + or) / 2, y: topY - camY(), at: now, text: 'perfect', ring: true });
  } else if (l < tl - 1) {
    debris.push({ x: (l + tl) / 2, y: topY - BLOCK_H / 2, w: tl - l, hue: f.hue, vx: -50, vy: -80, vr: -2.6, rot: 0 });
  } else if (r > tr + 1) {
    debris.push({ x: (r + tr) / 2, y: topY - BLOCK_H / 2, w: r - tr, hue: f.hue, vx: 50, vy: -80, vr: 2.6, rot: 0 });
  }
  blocks.push({ x: (ol + or) / 2, w, hue: f.hue, y: topY - BLOCK_H });
  curW = w;
  score++;
  wobbleV += Math.max(-4, Math.min(4, dx * 0.06)) + 1.3;
  topY -= BLOCK_H;
  falling = null;
  if (w < MIN_W) {
    over = true;
    overEl.classList.add('show');
  } else {
    nextAt = now + 0.45;
  }
  hud();
  return true;
}

function update(dt) {
  if (!hang && !falling && !over && now >= nextAt) hang = true;
  if (falling) {
    const steps = Math.max(1, Math.ceil(dt / 0.033));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      falling.vy += GRAVITY * h;
      falling.y += falling.vy * h;
      falling.x += falling.vx * h;
      if (falling.y + BLOCK_H / 2 >= topY) break;
    }
    if (falling.y + BLOCK_H / 2 >= topY) land(falling);
  }
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i];
    d.vy += GRAVITY * dt;
    d.y += d.vy * dt;
    d.x += d.vx * dt;
    d.rot += d.vr * dt;
  }
  let w = 0;
  for (let i = 0; i < debris.length; i++) {
    if (debris[i].y - camY() < H + 160) debris[w++] = debris[i];
  }
  debris.length = w;
  w = 0;
  for (let i = 0; i < fx.length; i++) {
    if (now - fx[i].at < 1.1) fx[w++] = fx[i];
  }
  fx.length = w;
  const acc = -42 * wobbleA - 5 * wobbleV;
  wobbleV += acc * dt;
  wobbleA += wobbleV * dt;
}

function drawBlock(x, y, w, hue, alpha) {
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, BLOCK_H, 5);
  ctx.fillStyle = 'hsl(' + hue + ', 48%, 55%)';
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, 7, [5, 5, 2, 2]);
  ctx.fillStyle = 'hsl(' + hue + ', 52%, 68%)';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(15, 10, 25, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, BLOCK_H, 5);
  ctx.stroke();
}

function render() {
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // stars
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(now * 1.4 + s[2]));
    ctx.fillStyle = '#f4e9d8';
    ctx.fillRect(s[0] * W, s[1] * H * (1 - camY() * 0.0004), 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon
  ctx.beginPath();
  ctx.arc(W * 0.84, 110, 34, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244, 235, 216, 0.9)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W * 0.84, 110, 52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244, 235, 216, 0.08)';
  ctx.fill();
  // skyline (slow parallax)
  const horizon = GROUND_Y - camY() * 0.35;
  ctx.fillStyle = '#241d31';
  for (const b of skyline) {
    ctx.fillRect(b[0] * W, horizon - b[2] * H, b[1] * W, b[2] * H + 4);
  }
  const cam = camY();
  // ground
  const gy = GROUND_Y - cam;
  if (gy < H + 4) {
    ctx.fillStyle = '#191324';
    ctx.fillRect(0, gy, W, H - gy + 4);
    ctx.fillStyle = 'rgba(255, 180, 110, 0.5)';
    ctx.fillRect(0, gy, W, 2);
  }
  // tower with wobble shear
  const n = blocks.length;
  for (let i = 0; i < n; i++) {
    const b = blocks[i];
    const ox = wobbleA * Math.pow((i + 1) / n, 1.6) * 90;
    drawBlock(b.x + ox, b.y - cam, b.w, b.hue, 1);
  }
  // debris
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i];
    ctx.save();
    ctx.translate(d.x, d.y - cam);
    ctx.rotate(d.rot);
    drawBlock(0, -BLOCK_H / 2, d.w, d.hue, 1);
    ctx.restore();
  }
  // hanging block + crane
  const hx = swingX(now);
  if (hang) {
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx, 46);
    ctx.lineTo(hx, 96 + CABLE);
    ctx.stroke();
    drawBlock(hx, 96 + CABLE, curW, (blocks.length * 9 + 195) % 360, 0.96);
  }
  ctx.fillStyle = '#15101f';
  ctx.beginPath();
  ctx.roundRect(hx - 34, 30, 68, 16, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.35)';
  ctx.stroke();
  if (falling) {
    drawBlock(falling.x, falling.y - cam - BLOCK_H / 2, falling.w, falling.hue, 1);
  }
  // rings and floaters
  for (let i = 0; i < fx.length; i++) {
    const f = fx[i];
    const age = now - f.at;
    const fade = 1 - age / 1.1;
    if (f.ring) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, 14 + age * 130, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 214, 130,' + (0.7 * fade).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.globalAlpha = fade;
    ctx.font = '600 20px "Mona Sans Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = f.text === 'perfect' ? '#ffd682' : 'rgba(244, 241, 234, 0.8)';
    ctx.fillText(f.text, f.x, f.y - 26 - age * 30);
    ctx.globalAlpha = 1;
  }
}

function frame(ms) {
  const dt = lastMs ? Math.min(0.1, Math.max(0.001, (ms - lastMs) / 1000)) : 0.016;
  lastMs = ms;
  now = ms / 1000;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
