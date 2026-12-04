/**
 * Scratch foil reveal. A silver foil panel is painted once to an offscreen layer and sits
 * over the drop poster. Pressing and dragging stamps a soft eraser into that layer with
 * destination-out, throws up silver flakes with gravity, and a sheen band keeps travelling
 * across whatever foil remains.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH = 42; // eraser radius in px
const FLAKES_PER_STAMP = 3;
const MAX_FLAKES = 240;
const FLAKE_GRAVITY = 1100; // px/s²
const SHEEN_SPEED = 0.14; // sheen sweeps per second
// ---------------------------------------------------------------------------------------------

const ticket = document.querySelector('[data-ticket]');
const canvas = document.querySelector('[data-foil]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let foil = null; // persistent foil layer, erased in place
let fctx = null;
let brush = null; // soft eraser sprite
let sheenGrad = null;
const BAND = 140; // sheen band width, px
let flakes = [];
let down = false;
let last = null;
let lastNow = performance.now();

function paintFoil() {
  foil = document.createElement('canvas');
  foil.width = Math.max(2, Math.round(W * DPR));
  foil.height = Math.max(2, Math.round(H * DPR));
  fctx = foil.getContext('2d');
  const fc = fctx;
  fc.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = fc.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#c9ccd3');
  g.addColorStop(0.22, '#eef0f4');
  g.addColorStop(0.4, '#a9adb6');
  g.addColorStop(0.62, '#d7dae0');
  g.addColorStop(0.8, '#9ba0aa');
  g.addColorStop(1, '#c4c8cf');
  fc.fillStyle = g;
  fc.fillRect(0, 0, W, H);
  fc.globalAlpha = 0.16;
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * W + Math.sin(i * 12.9898) * 14;
    fc.fillStyle = i % 2 ? '#f6f7f9' : '#8e939d';
    fc.fillRect(x, -H * 0.2, 3 + (i % 3), H * 1.5);
  }
  fc.globalAlpha = 1;
  const noise = new Image();
  noise.onload = () => {
    fc.globalAlpha = 0.18;
    fc.drawImage(noise, 0, 0, W, H);
    fc.globalAlpha = 1;
  };
  noise.src = '/assets/noise.png';
  fc.textAlign = 'center';
  fc.fillStyle = '#565b66';
  fc.font = `700 ${Math.max(13, Math.round(W * 0.03))}px "Mona Sans Var"`;
  fc.fillText('SCRATCH TO REVEAL', W / 2, H / 2 + 4);
  fc.font = `500 ${Math.max(10, Math.round(W * 0.017))}px "Inter Var"`;
  fc.fillText('thumb only · no coins', W / 2, H / 2 + 26);
  fc.setLineDash([7, 6]);
  fc.strokeStyle = 'rgba(86, 91, 102, 0.7)';
  fc.lineWidth = 1.5;
  fc.strokeRect(11.5, 11.5, W - 23, H - 23);
  fc.setLineDash([]);
  // small sparkles
  fc.fillStyle = '#f6f7f9';
  for (const [sx, sy, sr] of [[W * 0.2, H * 0.3, 7], [W * 0.78, H * 0.26, 5], [W * 0.68, H * 0.72, 6], [W * 0.3, H * 0.74, 4], [W * 0.88, H * 0.5, 5]]) {
    fc.beginPath();
    fc.moveTo(sx, sy - sr);
    fc.lineTo(sx + sr * 0.35, sy - sr * 0.35);
    fc.lineTo(sx + sr, sy);
    fc.lineTo(sx + sr * 0.35, sy + sr * 0.35);
    fc.lineTo(sx, sy + sr);
    fc.lineTo(sx - sr * 0.35, sy + sr * 0.35);
    fc.lineTo(sx - sr, sy);
    fc.lineTo(sx - sr * 0.35, sy - sr * 0.35);
    fc.closePath();
    fc.fill();
  }
}

function buildBrush() {
  const s = Math.max(8, Math.round(BRUSH * 2 * DPR));
  brush = document.createElement('canvas');
  brush.width = s;
  brush.height = s;
  const bc = brush.getContext('2d');
  const g = bc.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(0, 0, 0, 1)');
  g.addColorStop(0.6, 'rgba(0, 0, 0, 0.85)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  bc.fillStyle = g;
  bc.fillRect(0, 0, s, s);
}

function buildSheen() {
  sheenGrad = ctx.createLinearGradient(0, 0, BAND, 0);
  sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
  sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
}

function spawnFlakes(x, y) {
  for (let i = 0; i < FLAKES_PER_STAMP && flakes.length < MAX_FLAKES; i++) {
    flakes.push({
      x: x + (Math.random() - 0.5) * BRUSH,
      y: y + (Math.random() - 0.5) * BRUSH,
      vx: (Math.random() - 0.5) * 180,
      vy: -Math.random() * 190,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 12,
      life: 1 + Math.random() * 0.5,
      size: 3 + Math.random() * 4,
      tint: Math.random() < 0.5 ? '#dfe2e8' : '#a8adb6',
    });
  }
}

function stamp(x, y) {
  const s = brush.width;
  fctx.save();
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.globalCompositeOperation = 'destination-out';
  fctx.drawImage(brush, x * DPR - s / 2, y * DPR - s / 2);
  fctx.restore();
  fctx.globalCompositeOperation = 'source-over';
  spawnFlakes(x, y);
}

function scratch(x, y) {
  if (!down) return;
  if (last) {
    const dx = x - last.x;
    const dy = y - last.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / (BRUSH * 0.6)));
    for (let i = 1; i <= steps; i++) stamp(last.x + (dx * i) / steps, last.y + (dy * i) / steps);
  } else {
    stamp(x, y);
  }
  last = { x, y };
}

canvas.addEventListener('pointerdown', (event) => {
  down = true;
  last = null;
  canvas.setPointerCapture(event.pointerId);
  scratch(event.offsetX, event.offsetY);
});
canvas.addEventListener('pointermove', (event) => scratch(event.offsetX, event.offsetY));
const lift = () => {
  down = false;
  last = null;
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);

function layout() {
  W = Math.max(1, ticket.clientWidth);
  H = Math.max(1, ticket.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  paintFoil();
  buildBrush();
  buildSheen();
  flakes = [];
}

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(foil, 0, 0);
  // sheen across the remaining foil
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const sx = (((t * SHEEN_SPEED) % 1.3) - 0.15) * (W + 320);
  ctx.translate(sx, -H * 0.4);
  ctx.rotate(0.55);
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, BAND, H * 2.4);
  ctx.restore();
  // flakes
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i];
    f.vy += FLAKE_GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.rot += f.vr * dt;
    f.life -= dt;
    if (f.life <= 0 || f.y > H + 24) {
      flakes.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.tint;
    ctx.fillRect(-f.size / 2, -f.size * 0.35, f.size, f.size * 0.7);
    ctx.restore();
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(ticket);
layout();
requestAnimationFrame(frame);
document.fonts.ready.then(paintFoil);
