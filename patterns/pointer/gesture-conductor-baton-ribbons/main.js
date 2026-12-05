/**
 * Conductor's baton: the pointer is a baton tip trailed by three ribbons. Each ribbon follows
 * the same stroke with its own lag, and a sinusoid woven along the path flutters at a tempo
 * that rises with gesture speed, so a slow hand sways and a fast hand snaps. A readout maps
 * the same speed to beats per minute.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIBBONS = [
  { color: '#e8b64c', delay: 0.1, width: 5.5 }, // colour, lag behind the tip, line width
  { color: '#cf7a72', delay: 0.26, width: 4.2 },
  { color: '#f2e8d8', delay: 0.45, width: 3 },
];
const TRAIL_LIFE = 1.8; // seconds a point stays in a ribbon
const WAVE_BASE_HZ = 1.1; // flutter frequency of a resting hand
const WAVE_FAST_HZ = 3.4; // extra flutter frequency at full gesture speed
const AMP_BASE = 4; // px of flutter for a resting hand
const AMP_FAST = 22; // px of flutter at full speed
const SPEED_REF = 1200; // pointer speed in px/s treated as full tempo
const FOLLOW = 10; // baton smoothing rate (1/s)
const BPM_FLOOR = 52;
const BPM_CEIL = 208;
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bpmEl = document.querySelector('[data-bpm]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// One soft glow sprite, drawn once and blitted for the pearl tip and ribbon heads.
const glow = document.createElement('canvas');
glow.width = glow.height = 128;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 244, 214, 0.9)');
  grad.addColorStop(0.35, 'rgba(255, 210, 130, 0.28)');
  grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const pointer = { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

const history = []; // { x, y, t } samples of the smoothed tip
const baton = { x: pointer.x, y: pointer.y, angle: -0.6 };
let speedSm = 0;
let shownBpm = 0;
let last = performance.now();

function sampleAt(t) {
  for (let i = history.length - 1; i >= 0; i--) {
    const p = history[i];
    if (p.t <= t) {
      const next = history[i + 1];
      if (!next) return { x: p.x, y: p.y };
      const f = Math.min(1, (t - p.t) / Math.max(1e-4, next.t - p.t));
      return { x: p.x + (next.x - p.x) * f, y: p.y + (next.y - p.y) * f };
    }
  }
  return history.length ? { x: history[0].x, y: history[0].y } : { x: baton.x, y: baton.y };
}

function drawRibbon(cfg, ri, t, hz, amp) {
  const lag = t - cfg.delay;
  const start = lag - TRAIL_LIFE;
  const rawPts = [];
  for (const p of history) {
    if (p.t >= start && p.t <= lag) rawPts.push(p);
  }
  rawPts.push(sampleAt(lag));
  const step = Math.max(1, Math.floor(rawPts.length / 42));
  const pts = [];
  for (let i = 0; i < rawPts.length; i += step) pts.push(rawPts[i]);
  if (pts[pts.length - 1] !== rawPts[rawPts.length - 1]) pts.push(rawPts[rawPts.length - 1]);
  const n = pts.length;
  if (n < 3) return;

  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const fade = 1 - i / (n - 1); // the loose tail flutters most
    const off = Math.sin(t * hz * Math.PI * 2 + i * 0.5 - ri * 2.3) * amp * fade * fade;
    pts[i].px = pts[i].x + (-dy / len) * off;
    pts[i].py = pts[i].y + (dx / len) * off;
  }

  ctx.strokeStyle = cfg.color;
  ctx.lineCap = 'round';
  for (let i = 1; i < n; i++) {
    const f = i / (n - 1);
    ctx.globalAlpha = 0.16 + 0.84 * f * f;
    ctx.lineWidth = cfg.width * (0.32 + 0.68 * f);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1].px, pts[i - 1].py);
    ctx.lineTo(pts[i].px, pts[i].py);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.5;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glow, pts[n - 1].px - 22, pts[n - 1].py - 22, 44, 44);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function drawBaton() {
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.55;
  ctx.drawImage(glow, baton.x - 60, baton.y - 60, 120, 120);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const tx = Math.cos(baton.angle);
  const ty = Math.sin(baton.angle);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d8d1c2';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(baton.x + tx * 8, baton.y + ty * 8);
  ctx.lineTo(baton.x - tx * 52, baton.y - ty * 52);
  ctx.stroke();
  ctx.strokeStyle = '#6e5138';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(baton.x - tx * 30, baton.y - ty * 30);
  ctx.lineTo(baton.x - tx * 58, baton.y - ty * 58);
  ctx.stroke();
  ctx.fillStyle = '#f8f1e0';
  ctx.beginPath();
  ctx.arc(baton.x, baton.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  const k = 1 - Math.exp(-dt * FOLLOW);
  const nx = baton.x + (pointer.x - baton.x) * k;
  const ny = baton.y + (pointer.y - baton.y) * k;
  const v = Math.hypot(nx - baton.x, ny - baton.y) / dt;
  speedSm += (v - speedSm) * (1 - Math.exp(-dt * 2.6));
  if (v > 30) {
    const target = Math.atan2(ny - baton.y, nx - baton.x);
    let d = target - baton.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    baton.angle += d * (1 - Math.exp(-dt * 8));
  }
  baton.x = nx;
  baton.y = ny;
  history.push({ x: nx, y: ny, t });
  while (history.length > 220 || (history.length && history[0].t < t - TRAIL_LIFE - 0.6)) {
    history.shift();
  }

  const energy = Math.min(1, speedSm / SPEED_REF);
  const hz = WAVE_BASE_HZ + WAVE_FAST_HZ * energy;
  const amp = AMP_BASE + AMP_FAST * energy;
  const bpm = Math.round(BPM_FLOOR + (BPM_CEIL - BPM_FLOOR) * energy);
  if (bpm !== shownBpm) {
    shownBpm = bpm;
    bpmEl.textContent = String(bpm);
  }

  ctx.fillStyle = '#120a10';
  ctx.fillRect(0, 0, width, height);
  RIBBONS.forEach((cfg, ri) => drawRibbon(cfg, ri, t, hz, amp));
  drawBaton();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
