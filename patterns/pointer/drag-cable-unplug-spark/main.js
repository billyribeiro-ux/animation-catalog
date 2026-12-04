/**
 * Unplug-the-cable drag. The plug follows the pointer horizontally while a verlet rope with
 * coil-ribbed rendering stretches, sags and dangles; pulling the blades out of the socket
 * draws blue arcing sparks across the widening gap until the circuit dies, with a spark
 * burst at the moment of separation.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROPE_POINTS = 34;
const ROPE_SEG = 30; // px rest length of one rope segment
const GRAVITY = 1400; // px/s² on the rope
const UNPLUG_GAP = 150; // px of pull that kills the circuit
const ARC_START = 6; // px of separation where arcing begins
const ARC_END = 150; // px of separation where arcing stops
const MAX_PULL = 340; // px furthest the plug can be dragged
const BURST_TTL = 0.35; // seconds the separation spark burst lives
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const plugHit = document.querySelector('[data-plug-hit]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let socket = { x: 0, y: 0 };
let faceX = 0;
const plugRest = { x: 0, y: 0 };
const anchor = { x: 0, y: 0 };
let plugX = 0;
let plugDxT = 0;
let held = false;
let returning = false;
let dragX = 0;
let startDx = 0;
let powered = true;
let burstBorn = -10;
const pts = [];

const sprite = document.createElement('canvas');
sprite.width = 48;
sprite.height = 48;
{
  const s = sprite.getContext('2d');
  const g = s.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, 'rgba(220, 238, 255, 0.95)');
  g.addColorStop(0.4, 'rgba(150, 195, 255, 0.45)');
  g.addColorStop(1, 'rgba(150, 195, 255, 0)');
  s.fillStyle = g;
  s.fillRect(0, 0, 48, 48);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  socket = { x: W * 0.8, y: H * 0.52 };
  faceX = socket.x - 52;
  plugRest.x = faceX - 50;
  plugRest.y = socket.y;
  anchor.x = W * 0.06;
  anchor.y = H * 0.62;
  plugX = plugRest.x;
  plugDxT = 0;
  held = false;
  returning = false;
  powered = true;
  plugHit.style.left = `${plugRest.x - 65}px`;
  plugHit.style.top = `${plugRest.y - 60}px`;
  pts.length = 0;
  const tailX = plugX - 49;
  const tailY = plugRest.y + 6;
  for (let i = 0; i < ROPE_POINTS; i++) {
    const t = i / (ROPE_POINTS - 1);
    const x = anchor.x + (tailX - anchor.x) * t;
    const y = anchor.y + (tailY - anchor.y) * t + Math.sin(t * Math.PI) * 46;
    pts.push({ x, y, px: x, py: y });
  }
}

function stepCable(dt, now) {
  const tailX = plugX - 49;
  const tailY = plugRest.y + 6;
  const g = GRAVITY * dt * dt;
  for (let i = 0; i < ROPE_POINTS; i++) {
    const p = pts[i];
    const nx = p.x + (p.x - p.px) * 0.985;
    const ny = p.y + (p.y - p.py) * 0.985 + g + Math.sin(now * 1.7 + i * 0.55) * 0.05;
    p.px = p.x;
    p.py = p.y;
    p.x = nx;
    p.y = ny;
  }
  for (let iter = 0; iter < 3; iter++) {
    pts[0].x = anchor.x;
    pts[0].y = anchor.y;
    pts[ROPE_POINTS - 1].x = tailX;
    pts[ROPE_POINTS - 1].y = tailY;
    for (let i = 0; i < ROPE_POINTS - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const diff = (d - ROPE_SEG) / d;
      const ox = dx * diff * 0.5;
      const oy = dy * diff * 0.5;
      if (i !== 0) {
        a.x += ox;
        a.y += oy;
      }
      if (i + 1 !== ROPE_POINTS - 1) {
        b.x -= ox;
        b.y -= oy;
      }
    }
  }
  pts[0].x = anchor.x;
  pts[0].y = anchor.y;
  pts[ROPE_POINTS - 1].x = tailX;
  pts[ROPE_POINTS - 1].y = tailY;
}

function ropePath() {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < ROPE_POINTS - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  ctx.lineTo(pts[ROPE_POINTS - 1].x, pts[ROPE_POINTS - 1].y);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSocket(now, isPowered) {
  const px = socket.x - 52;
  const py = socket.y - 78;
  roundRect(px, py, 104, 156, 12);
  ctx.fillStyle = '#d7d2c4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 26, 20, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(px + 10, py + 10, 84, 136, 8);
  ctx.strokeStyle = 'rgba(28, 26, 20, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#17181b';
  ctx.fillRect(socket.x - 36, socket.y - 16, 34, 7);
  ctx.fillRect(socket.x - 36, socket.y + 9, 34, 7);
  ctx.fillStyle = '#9a937f';
  ctx.beginPath();
  ctx.arc(px + 15, py + 15, 2.5, 0, Math.PI * 2);
  ctx.arc(px + 89, py + 141, 2.5, 0, Math.PI * 2);
  ctx.fill();
  const lx = px + 22;
  const ly = py + 27;
  if (isPowered) {
    const a = 0.55 + 0.35 * Math.sin(now * 2.4);
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 14);
    g.addColorStop(0, `rgba(122, 224, 148, ${0.4 * a})`);
    g.addColorStop(1, 'rgba(122, 224, 148, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(122, 224, 148, ${0.4 + 0.5 * a})`;
  } else {
    ctx.fillStyle = '#54302a';
  }
  ctx.beginPath();
  ctx.arc(lx, ly, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlug() {
  const x = plugX;
  const y = plugRest.y;
  ctx.fillStyle = '#cdd2d8';
  ctx.fillRect(x + 40, y - 16, 26, 6);
  ctx.fillRect(x + 40, y + 10, 26, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(x + 40, y - 16, 26, 2);
  ctx.fillRect(x + 40, y + 10, 26, 2);
  ctx.fillStyle = '#15171a';
  roundRect(x - 56, y - 9, 14, 18, 4);
  ctx.fill();
  roundRect(x - 44, y - 26, 88, 52, 10);
  ctx.fillStyle = '#1d2024';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#e0742c';
  ctx.fillRect(x - 44, y - 4, 88, 8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const gx = x - 34 + i * 7;
    ctx.beginPath();
    ctx.moveTo(gx, y - 20);
    ctx.lineTo(gx, y + 20);
    ctx.stroke();
  }
}

function drawArc(x1, y1, x2, y2, amp) {
  const segs = 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    ctx.lineTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + (Math.random() - 0.5) * 2 * amp);
  }
  ctx.lineTo(x2, y2);
}

function sparks(now, s, isPowered) {
  const tipX = plugX + 66;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (s > ARC_START && s < ARC_END) {
    const strength = 1 - s / ARC_END;
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const y1 = plugRest.y + (Math.random() < 0.5 ? -13 : 13);
      const amp = 2.5 + s * 0.09 * strength + Math.random() * 3;
      drawArc(faceX + 2, y1, tipX, y1 + (Math.random() - 0.5) * 4, amp);
      ctx.strokeStyle = `rgba(150, 190, 255, ${0.3 * strength + 0.1})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(240, 248, 255, ${0.6 + 0.35 * Math.random()})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    const gx = (faceX + 2 + tipX) / 2;
    const gy = plugRest.y + (Math.random() < 0.5 ? -13 : 13);
    const gs = 46 + Math.random() * 34;
    ctx.globalAlpha = (0.3 + 0.4 * Math.random()) * strength;
    ctx.drawImage(sprite, gx - gs / 2, gy - gs / 2, gs, gs);
    ctx.globalAlpha = 1;
  }
  if (!isPowered && s >= ARC_END && s < ARC_END + 60 && Math.random() < 0.05) {
    const y1 = plugRest.y;
    drawArc(faceX + 2, y1, tipX, y1, 4);
    ctx.strokeStyle = 'rgba(190, 215, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  const bp = (now - burstBorn) / BURST_TTL;
  if (bp >= 0 && bp < 1) {
    for (let i = 0; i < 7; i++) {
      const y1 = plugRest.y + (Math.random() - 0.5) * 40;
      drawArc(faceX + 2, y1, tipX, y1 + (Math.random() - 0.5) * 30, 9);
      ctx.strokeStyle = `rgba(235, 245, 255, ${0.7 * (1 - bp)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const gs = 150;
    ctx.globalAlpha = 0.8 * (1 - bp);
    ctx.drawImage(sprite, (faceX + tipX) / 2 - gs / 2, plugRest.y - gs / 2, gs, gs);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawWall() {
  ctx.strokeStyle = 'rgba(236, 231, 219, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 90; x < W; x += 170) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
}

let lastMs = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  plugX += (plugRest.x + plugDxT - plugX) * (1 - Math.exp(-dt * 16));
  if (returning && !held) {
    plugDxT += (0 - plugDxT) * (1 - Math.exp(-dt * 10));
    if (Math.abs(plugDxT) < 2) {
      plugDxT = 0;
      returning = false;
    }
  }
  const s = Math.max(0, plugRest.x - plugX);
  const nowPowered = s < UNPLUG_GAP;
  if (powered && !nowPowered) burstBorn = now;
  powered = nowPowered;

  stepCable(dt, now);
  ctx.clearRect(0, 0, W, H);
  drawWall();
  drawSocket(now, powered);
  ropePath();
  ctx.strokeStyle = '#23262b';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ropePath();
  ctx.setLineDash([2.5, 9]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();
  ctx.setLineDash([]);
  drawPlug();
  sparks(now, s, powered);
  requestAnimationFrame(frame);
}

plugHit.addEventListener('pointerdown', (e) => {
  held = true;
  returning = false;
  dragX = e.clientX;
  startDx = plugDxT;
  e.preventDefault();
});

window.addEventListener('pointermove', (e) => {
  if (!held) return;
  plugDxT = Math.max(-MAX_PULL, Math.min(4, startDx + (e.clientX - dragX)));
});

window.addEventListener('pointerup', () => {
  if (!held) return;
  held = false;
  if (-plugDxT < UNPLUG_GAP) returning = true;
});

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
