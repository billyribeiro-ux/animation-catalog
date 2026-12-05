/**
 * Garland push: a string of fairy lights sags on a verlet-simulated wire pinned at both
 * ends. Walk the pointer through it and the wire swings aside, each bulb flaring as it is
 * brushed, then everything settles back toward its catenary while a faint breeze keeps the
 * string alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 42; // rope points along the wire
const ANCHOR_Y = 0.2; // pin height, share of viewport height
const SAG = 1.16; // rest length as a multiple of the span; above 1 the wire sags
const BULBS = 15; // bulbs hung along the wire
const PUSH_R = 120; // px around the pointer where the wire is shoved
const PUSH = 2600; // shove strength, px/s^2 at the wire
const GRAVITY = 1150; // px/s^2
const WIND = 60; // ambient breeze force, px/s^2
const GLINT = 1.1; // seconds a bulb keeps flaring after a brush
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.market');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let restLen = 10;
let hangLen = 16;

// One warm bulb-glow sprite, drawn once.
const glow = document.createElement('canvas');
glow.width = glow.height = 96;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grad.addColorStop(0, 'rgba(255, 214, 150, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 180, 90, 0.3)');
  grad.addColorStop(1, 'rgba(255, 170, 80, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
}

const PALETTE = ['#ffd9a0', '#ffb45e', '#ff9d6b', '#ffe9c0'];
const rope = [];
const bulbs = [];
const bokeh = [];

function build() {
  rope.length = 0;
  const y = height * ANCHOR_Y;
  for (let i = 0; i <= SEGMENTS; i++) {
    const x = -20 + ((width + 40) * i) / SEGMENTS;
    rope.push({ x, y, px: x, py: y, pin: i === 0 || i === SEGMENTS });
  }
  restLen = ((width + 40) * SAG) / SEGMENTS;
  bulbs.length = 0;
  hangLen = 16 * Math.max(0.8, Math.min(1.2, width / 1280));
  for (let k = 0; k < BULBS; k++) {
    const idx = Math.round((k * (SEGMENTS - 1)) / (BULBS - 1));
    const a = rope[idx];
    bulbs.push({ idx, x: a.x, y: a.y + hangLen, px: a.x, py: a.y + hangLen, glint: 0, tone: k % PALETTE.length, phase: k * 1.7 });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!rope.length) {
    for (let i = 0; i < 34; i++) {
      bokeh.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 2 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        tw: 0.6 + Math.random() * 1.4,
      });
    }
    build();
  } else {
    build();
  }
}
new ResizeObserver(resize).observe(stage);
resize();

const pointer = { x: width / 2, y: height * 0.55 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

function substep(h, t) {
  for (const p of rope) {
    if (p.pin) continue;
    let ax = WIND * Math.sin(t * 0.8 + p.x * 0.004 + p.y * 0.01);
    const dx = p.x - pointer.x;
    const dy = p.y - pointer.y;
    const d = Math.hypot(dx, dy);
    if (d < PUSH_R && d > 0.5) {
      const f = (1 - d / PUSH_R) * PUSH;
      ax += (dx / d) * f;
      p.y += ((dy / d) * f) * h * h * 0.4;
    }
    const vx = (p.x - p.px) * 0.996;
    const vy = (p.y - p.py) * 0.996;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + ax * h * h;
    p.y += vy + GRAVITY * h * h;
  }
  for (const b of bulbs) {
    const vx = (b.x - b.px) * 0.994;
    const vy = (b.y - b.py) * 0.994;
    b.px = b.x;
    b.py = b.y;
    b.x += vx;
    b.y += vy + GRAVITY * h * h;
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < SEGMENTS; i++) {
      const a = rope[i];
      const b = rope[i + 1];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-4;
      const diff = (d - restLen) / d;
      if (a.pin && b.pin) continue;
      if (a.pin) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else if (b.pin) {
        a.x += dx * diff;
        a.y += dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }
    for (const b of bulbs) {
      const a = rope[b.idx];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-4;
      const diff = (d - hangLen) / d;
      b.x -= dx * diff * 0.85;
      b.y -= dy * diff * 0.85;
    }
  }
  rope[0].x = -20;
  rope[0].y = height * ANCHOR_Y;
  rope[SEGMENTS].x = width + 20;
  rope[SEGMENTS].y = height * ANCHOR_Y;
}

let last = performance.now();
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(1 / 30, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  substep(dt / 2, t);
  substep(dt / 2, t + dt / 2);
  for (const b of bulbs) {
    const speed = Math.hypot(b.x - b.px, b.y - b.py) / dt;
    b.glint = Math.max(0, Math.min(2.4, b.glint + Math.min(1, speed / 420) * 2.2 - (dt * 2.4) / GLINT));
  }

  ctx.fillStyle = '#0b1512';
  ctx.fillRect(0, 0, width, height);
  // Distant market bokeh.
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bokeh) {
    const a = 0.03 + 0.05 * (0.5 + 0.5 * Math.sin(t * b.tw + b.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffca7a';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // The wire.
  ctx.strokeStyle = '#22332a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rope[0].x, rope[0].y);
  for (let i = 1; i <= SEGMENTS; i++) ctx.lineTo(rope[i].x, rope[i].y);
  ctx.stroke();

  // Bulbs: hanger stub, flare, glass.
  for (const b of bulbs) {
    const a = rope[b.idx];
    ctx.strokeStyle = '#1a2620';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y - 6);
    ctx.stroke();
    ctx.fillStyle = '#2a2118';
    ctx.fillRect(b.x - 2.5, b.y - 8, 5, 7);
    const flare = Math.min(1, b.glint);
    const size = 44 + flare * 130 + 10 * Math.sin(t * 1.3 + b.phase);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.22 + flare * 0.7;
    ctx.drawImage(glow, b.x - size / 2, b.y - size / 2, size, size);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE[b.tone];
    ctx.beginPath();
    ctx.arc(b.x, b.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.25 + flare * 0.6).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(b.x - 1.8, b.y - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
