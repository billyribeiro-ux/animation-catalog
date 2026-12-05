/**
 * Diamond kite in gusting wind.
 *
 * The kite's position and pitch are pure functions of a layered gust curve, the tail is a
 * pinned verlet rope with ribbon bows, and the flying line is a quadratic from a hand on the
 * ground to the kite bridle whose sag comes from the slack in the line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRING_LEN = 620; // px of line paid out from the reel
const TAIL_LINKS = 30; // segments in the tail rope
const LINK_LEN = 14; // px per tail segment
const BOW_EVERY = 2; // a ribbon bow every n links
const GRAVITY = 1300; // px/s^2 on the tail
const WIND_FORCE = 780; // px/s^2 horizontal push on the tail at full gust
const DAMP = 0.88; // verlet velocity kept each frame
const HOME = { x: 0.62, y: 0.27 }; // kite home, fraction of the viewport
const WANDER = { x: 0.26, y: 0.12 }; // swoop amplitude, fraction of the viewport
const KITE_W = 86;
const KITE_H = 124;
const CLOUD_COUNT = 4;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const windReadout = document.querySelector('[data-wind]');
const gustReadout = document.querySelector('[data-gust]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const INK = '#24404f';
const KITE_A = '#e8452c';
const KITE_B = '#f2b632';

let W = 1;
let H = 1;
let sky = null;
let sun = null;
const clouds = [];
const tail = [];

function makeRadial(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#7fbde4');
  sky.addColorStop(0.62, '#cfe9f6');
  sky.addColorStop(1, '#eef7fb');
  sun = makeRadial(360, [
    [0, 'rgba(255, 248, 220, 0.95)'],
    [0.3, 'rgba(255, 240, 200, 0.4)'],
    [1, 'rgba(255, 240, 200, 0)'],
  ]);
  while (clouds.length < CLOUD_COUNT) {
    clouds.push({
      x: Math.random() * W,
      y: (0.14 + Math.random() * 0.36) * H,
      s: 0.6 + Math.random() * 0.9,
      v: 6 + Math.random() * 10,
    });
  }
  while (tail.length <= TAIL_LINKS) {
    const y = H * (HOME.y + 0.12) + tail.length * LINK_LEN;
    tail.push({ x: W * HOME.x, y, px: W * HOME.x, py: y });
  }
}

function gust(t) {
  return Math.max(0, 0.52 + 0.3 * Math.sin(t * 0.9) + 0.22 * Math.sin(t * 2.13 + 1.3) + 0.14 * Math.sin(t * 3.71 + 0.6));
}

function kiteState(t) {
  const g = gust(t);
  return {
    x: W * (HOME.x + (Math.sin(t * 0.33) * 0.5 + Math.sin(t * 0.91 + 2.1) * 0.3) * WANDER.x + g * 0.06),
    y: H * (HOME.y + (Math.sin(t * 0.51 + 1.2) * 0.45 + Math.sin(t * 1.4) * 0.22) * WANDER.y - g * 0.07),
    g,
  };
}

function stepTail(dt, t, ax, ay) {
  const g = gust(t);
  const dt2 = dt * dt;
  tail[0].x = ax;
  tail[0].y = ay;
  tail[0].px = ax;
  tail[0].py = ay;
  for (let i = 1; i < tail.length; i++) {
    const p = tail[i];
    const ripple = Math.sin(t * 5.2 + i * 0.42) * 0.35 + Math.sin(t * 2.3 + i * 0.13) * 0.65;
    const vx = (p.x - p.px) * DAMP;
    const vy = (p.y - p.py) * DAMP;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + g * WIND_FORCE * ripple * dt2;
    p.y += vy + GRAVITY * dt2;
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < tail.length; i++) {
      const a = tail[i - 1];
      const b = tail[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const diff = (dist - LINK_LEN) / dist;
      b.x -= dx * diff;
      b.y -= dy * diff;
    }
  }
}

function puff(x, y, s) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.moveTo(x + 46 * s, y);
  ctx.ellipse(x, y, 46 * s, 19 * s, 0, 0, Math.PI * 2);
  ctx.moveTo(x - 30 * s + 26 * s, y + 7 * s);
  ctx.ellipse(x - 30 * s, y + 7 * s, 26 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.moveTo(x + 32 * s + 30 * s, y + 6 * s);
  ctx.ellipse(x + 32 * s, y + 6 * s, 30 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.moveTo(x + 4 * s + 27 * s, y - 13 * s);
  ctx.ellipse(x + 4 * s, y - 13 * s, 27 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFigure(hx, hy, t) {
  const px = W * 0.062;
  const py = H * 0.9;
  ctx.fillStyle = '#4a7a5c';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.quadraticCurveTo(W * 0.06, H * 0.9, W * 0.3, H * 0.915);
  ctx.quadraticCurveTo(W * 0.46, H * 0.94, W * 0.6, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px - 9, py + 26);
  ctx.moveTo(px, py);
  ctx.lineTo(px + 11, py + 26);
  ctx.moveTo(px, py);
  ctx.lineTo(px + 2, py - 34);
  ctx.moveTo(px + 1, py - 27);
  ctx.lineTo(hx, hy);
  ctx.moveTo(px + 1, py - 25);
  ctx.lineTo(px + 20, py - 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + 3, py - 44, 8, 0, Math.PI * 2);
  ctx.fill();
  // the reel in the lowered hand
  ctx.save();
  ctx.translate(px + 22, py - 4);
  ctx.rotate(Math.sin(t * 1.1) * 0.2);
  ctx.fillStyle = '#7c4a2d';
  ctx.fillRect(-4, -11, 8, 22);
  ctx.fillStyle = '#a3653c';
  ctx.fillRect(-9, -7, 18, 14);
  ctx.restore();
}

function drawString(hx, hy, kx, ky, t, g) {
  const dist = Math.hypot(kx - hx, ky - hy);
  const slack = Math.max(0, STRING_LEN - dist);
  const sag = Math.min(170, 14 + slack * 0.55) + Math.sin(t * 0.8) * 8 + g * 10;
  ctx.strokeStyle = 'rgba(30, 61, 78, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo((hx + kx) / 2, (hy + ky) / 2 + sag, kx, ky);
  ctx.stroke();
}

function drawTail(t) {
  ctx.strokeStyle = '#cf4a2e';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(tail[0].x, tail[0].y);
  for (let i = 1; i < tail.length; i++) ctx.lineTo(tail[i].x, tail[i].y);
  ctx.stroke();
  for (let i = 2; i < tail.length; i += BOW_EVERY) {
    const p = tail[i];
    const q = tail[i - 1];
    const ang = Math.atan2(p.y - q.y, p.x - q.x);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = i % 4 === 0 ? KITE_B : KITE_A;
    ctx.fillRect(-2.5, -9, 5, 18);
    ctx.fillStyle = 'rgba(90, 30, 15, 0.7)';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawKite(kx, ky, pitch) {
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(pitch);
  ctx.beginPath();
  ctx.moveTo(0, -KITE_H / 2);
  ctx.lineTo(KITE_W / 2, 0);
  ctx.lineTo(0, KITE_H / 2);
  ctx.lineTo(-KITE_W / 2, 0);
  ctx.closePath();
  ctx.fillStyle = KITE_A;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -KITE_H / 2);
  ctx.lineTo(KITE_W / 2, 0);
  ctx.lineTo(0, KITE_H / 2);
  ctx.closePath();
  ctx.fillStyle = KITE_B;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -KITE_H / 2);
  ctx.lineTo(-KITE_W / 2, 0);
  ctx.lineTo(0, KITE_H / 2);
  ctx.closePath();
  ctx.fillStyle = KITE_B;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-KITE_W * 0.2, -KITE_H * 0.34);
  ctx.lineTo(-KITE_W * 0.1, -KITE_H * 0.16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110, 40, 18, 0.6)';
  ctx.beginPath();
  ctx.moveTo(0, -KITE_H / 2);
  ctx.lineTo(0, KITE_H / 2);
  ctx.moveTo(-KITE_W / 2, 0);
  ctx.lineTo(KITE_W / 2, 0);
  ctx.stroke();
  ctx.strokeStyle = '#8f2a18';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -KITE_H / 2);
  ctx.lineTo(KITE_W / 2, 0);
  ctx.lineTo(0, KITE_H / 2);
  ctx.lineTo(-KITE_W / 2, 0);
  ctx.closePath();
  ctx.stroke();
  // bridle ring ahead of the nose
  ctx.strokeStyle = 'rgba(30, 61, 78, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -KITE_H / 2);
  ctx.lineTo(0, -KITE_H * 0.62);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, -KITE_H * 0.64, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBirds(t) {
  ctx.strokeStyle = 'rgba(36, 64, 79, 0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) {
    const bx = ((t * 26 + i * 620) % (W + 240)) - 120;
    const by = H * (0.16 + i * 0.06) + Math.sin(t * 0.7 + i) * 14;
    const flap = Math.sin(t * 7 + i * 2.3) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by - flap);
    ctx.quadraticCurveTo(bx - 2, by + 1, bx, by);
    ctx.quadraticCurveTo(bx + 2, by + 1, bx + 8, by - flap);
    ctx.stroke();
  }
}

let last = 0;
function render(t, dt) {
  const kite = kiteState(t);
  const pitch = -0.14 + Math.sin(t * 1.55) * 0.17 + kite.g * 0.34;
  const half = KITE_H / 2;
  const attachX = kite.x - Math.sin(pitch) * half;
  const attachY = kite.y + Math.cos(pitch) * half;
  stepTail(dt, t, attachX, attachY);

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(sun, W * 0.17 - 180, H * 0.14 - 180, 360, 360);
  for (const c of clouds) {
    c.x += c.v * dt;
    if (c.x - 120 * c.s > W) c.x = -160;
    puff(c.x, c.y, c.s);
  }
  drawBirds(t);

  const hx = W * 0.115;
  const hy = H * 0.79;
  drawString(hx, hy, kite.x, kite.y, t, kite.g);
  drawTail(t);
  drawKite(kite.x, kite.y, pitch);
  drawFigure(hx, hy, t);

  windReadout.textContent = (6 + kite.g * 13).toFixed(1) + ' kt';
  gustReadout.textContent = kite.g.toFixed(2);
}

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, last ? t - last : 0.016);
  last = t;
  render(t, dt);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0.001, 0.016);
requestAnimationFrame(frame);
