/**
 * Procedural koi. Each fish is a spine of points: the head advances along a wandering,
 * wall-aware heading, and every following point keeps a fixed distance from the one ahead,
 * so the body trails naturally. A travelling sine offset applied perpendicular to each
 * segment turns the spine into a swimming undulation, and a width profile around the spine
 * gives the body its shape. Patches and fins are drawn clipped inside the body. Lily pads
 * are pre-rendered sprites floated above the fish, so the koi genuinely pass beneath them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 16; // spine points per fish
const FISH_SCALE = [0.78, 1, 0.9]; // depth scale per fish (drawn far to near)
const TURN_RATE = 1.1; // rad/s of idle wandering
const WALL_MARGIN = 120; // px from the edge where fish start steering back
const UNDULATION = 6.2; // wave speed along the body, rad/s
const WAVE_AMPLITUDE = 4.6; // px of lateral tail sweep at full body length
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const PROFILE = [0.5, 0.8, 0.94, 1, 0.98, 0.93, 0.85, 0.76, 0.66, 0.56, 0.46, 0.37, 0.28, 0.2, 0.14, 0.09, 0.05];

const FISH_DEFS = [
  {
    body: '#f2efe6', patches: [['#e8722e', 4, 0.85], ['#d94f27', 9, 0.6], ['#e8722e', 1, 0.5]],
    fins: 'rgba(238, 226, 204, 0.72)', head: '#e2ded2',
  },
  {
    body: '#e8842e', patches: [['#f5e9d4', 3, 0.5], ['#c8541e', 10, 0.7]],
    fins: 'rgba(244, 160, 84, 0.7)', head: '#d8761f',
  },
  {
    body: '#f0ece0', patches: [['#2e2a26', 6, 0.7], ['#e8722e', 2, 0.6], ['#d94f27', 12, 0.45]],
    fins: 'rgba(236, 228, 208, 0.72)', head: '#e4e0d4',
  },
];

const fish = FISH_DEFS.map((def, fi) => {
  const s = FISH_SCALE[fi];
  return {
    def,
    s,
    segLen: 12.5 * s,
    maxW: 15 * s,
    speed: (42 + fi * 9) * (0.8 + 0.2 * s),
    x: 0.3 + fi * 0.2,
    y: 0.34 + fi * 0.18,
    heading: fi * 1.3,
    ph: fi * 2.1,
    spine: null,
    pts: new Float32Array((SEGMENTS + 1) * 2),
    ang: new Float32Array(SEGMENTS + 1),
  };
});

const pads = [
  { x: 0.16, y: 0.3, r: 62, rot: 0.5, col: '#3f7d4b' },
  { x: 0.4, y: 0.14, r: 48, rot: 2.2, col: '#336b44' },
  { x: 0.62, y: 0.26, r: 70, rot: 4.1, col: '#4a8a55' },
  { x: 0.85, y: 0.42, r: 54, rot: 1.2, col: '#2e5f3e' },
  { x: 0.7, y: 0.72, r: 64, rot: 5.2, col: '#3f7d4b' },
  { x: 0.44, y: 0.86, r: 46, rot: 0.2, col: '#336b44' },
  { x: 0.16, y: 0.72, r: 58, rot: 3.4, col: '#4a8a55' },
  { x: 0.9, y: 0.14, r: 44, rot: 5.6, col: '#2e5f3e' },
];
const BLOSSOM_ON = 2;

let width = 1;
let height = 1;
let backdrop = null;
let caustic = null;
let padSprites = [];
let blossom = null;

function makeRadial(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Pond water and a few dark stones on the bottom.
  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const g = backdrop.getContext('2d');
  g.scale(DPR, DPR);
  const water = g.createLinearGradient(0, 0, 0, height);
  water.addColorStop(0, '#0e3d47');
  water.addColorStop(0.55, '#092d38');
  water.addColorStop(1, '#052029');
  g.fillStyle = water;
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < 9; i++) {
    const sx = ((i * 173) % 100) / 100 * width;
    const sy = (0.25 + ((i * 61) % 70) / 100) * height;
    g.fillStyle = 'rgba(4, 24, 30, 0.4)';
    g.beginPath();
    g.ellipse(sx, sy, 20 + (i % 4) * 12, 12 + (i % 3) * 8, i, 0, TAU);
    g.fill();
  }
  caustic = makeRadial(220, [
    [0, 'rgba(210, 245, 235, 0.16)'],
    [0.55, 'rgba(190, 235, 225, 0.05)'],
    [1, 'rgba(180, 230, 220, 0)'],
  ]);

  // Lily pads as sprites: wedge notch, radial shading, veins and a rim.
  const unit = Math.min(width / 1280, height / 720);
  padSprites = pads.map((p) => {
    const R = p.r * unit * 1.35;
    const size = Math.ceil(R * 2 + 8);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const q = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;
    const notch = 0.55;
    q.translate(cx, cy);
    q.rotate(p.rot);
    q.beginPath();
    q.moveTo(0, 0);
    q.arc(0, 0, R, notch / 2, notch / 2 + TAU - notch);
    q.closePath();
    q.fillStyle = p.col;
    q.fill();
    q.clip();
    const shade = q.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
    shade.addColorStop(0, 'rgba(255, 255, 240, 0.2)');
    shade.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(2, 20, 12, 0.42)');
    q.fillStyle = shade;
    q.fillRect(-R, -R, R * 2, R * 2);
    q.strokeStyle = 'rgba(240, 255, 240, 0.14)';
    q.lineWidth = 1.4;
    for (let v = 0; v < 9; v++) {
      const va = notch / 2 + (v / 8) * (TAU - notch);
      q.beginPath();
      q.moveTo(0, 0);
      q.lineTo(Math.cos(va) * R * 0.96, Math.sin(va) * R * 0.96);
      q.stroke();
    }
    q.strokeStyle = 'rgba(2, 18, 10, 0.5)';
    q.lineWidth = 3;
    q.beginPath();
    q.moveTo(0, 0);
    q.arc(0, 0, R - 1.5, notch / 2, notch / 2 + TAU - notch);
    q.closePath();
    q.stroke();
    return { sprite: c, r: R };
  });
  blossom = makeRadial(120, [
    [0, 'rgba(250, 214, 226, 0.95)'],
    [0.5, 'rgba(238, 160, 190, 0.4)'],
    [1, 'rgba(230, 140, 180, 0)'],
  ]);

  // Seed spines at scaled positions.
  for (const f of fish) {
    if (!f.spine) f.spine = new Float32Array((SEGMENTS + 1) * 2);
    const hx = f.x * width;
    const hy = f.y * height;
    for (let i = 0; i <= SEGMENTS; i++) {
      f.spine[i * 2] = hx - Math.cos(f.heading) * i * f.segLen;
      f.spine[i * 2 + 1] = hy - Math.sin(f.heading) * i * f.segLen;
    }
  }
}

function updateFish(f, t, dt) {
  const cx = width / 2;
  const cy = height / 2;
  // idle wander
  f.heading += (Math.sin(t * 0.6 + f.ph) * 0.6 + Math.sin(t * 1.37 + f.ph * 2.7) * 0.35) * TURN_RATE * dt;
  // steer back inside the walls
  const dx = f.spine[0] - cx;
  const dy = f.spine[0 + 1] - cy;
  const ox = Math.max(0, Math.abs(dx) - (width / 2 - WALL_MARGIN)) / WALL_MARGIN;
  const oy = Math.max(0, Math.abs(dy) - (height / 2 - WALL_MARGIN)) / WALL_MARGIN;
  if (ox > 0 || oy > 0) {
    const toCenter = Math.atan2(-dy, -dx);
    let d = toCenter - f.heading;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    f.heading += d * Math.min(1, 2.6 * dt) * Math.min(1, Math.max(ox, oy) * 2);
  }
  const sp = f.speed * (0.72 + 0.28 * Math.sin(t * 0.5 + f.ph + 2));
  f.spine[0] += Math.cos(f.heading) * sp * dt;
  f.spine[1] += Math.sin(f.heading) * sp * dt;
  for (let i = 1; i <= SEGMENTS; i++) {
    const px = f.spine[i * 2];
    const py = f.spine[i * 2 + 1];
    const qx = f.spine[(i - 1) * 2];
    const qy = f.spine[(i - 1) * 2 + 1];
    let vx = px - qx;
    let vy = py - qy;
    const d = Math.hypot(vx, vy) || 1;
    f.spine[i * 2] = qx + (vx / d) * f.segLen;
    f.spine[i * 2 + 1] = qy + (vy / d) * f.segLen;
  }
}

function drawFish(f, t) {
  const N = SEGMENTS;
  const wavePhase = t * UNDULATION + f.ph * 3;
  for (let i = 0; i <= N; i++) {
    const bx = f.spine[i * 2];
    const by = f.spine[i * 2 + 1];
    const prevX = i === 0 ? bx + Math.cos(f.heading) : f.spine[(i - 1) * 2];
    const prevY = i === 0 ? by + Math.sin(f.heading) : f.spine[(i - 1) * 2 + 1];
    const a = i === N ? f.ang[N - 1] : Math.atan2(prevY - by, prevX - bx);
    f.ang[i] = a;
    const amp = WAVE_AMPLITUDE * f.s * (i / N);
    const off = Math.sin(wavePhase - i * 0.62) * amp;
    f.pts[i * 2] = bx + Math.cos(a + Math.PI / 2) * off;
    f.pts[i * 2 + 1] = by + Math.sin(a + Math.PI / 2) * off;
  }
  const w = (i) => f.maxW * PROFILE[i];

  const body = () => {
    ctx.beginPath();
    ctx.moveTo(f.pts[0] + Math.cos(f.ang[0] + Math.PI / 2) * w(0), f.pts[1] + Math.sin(f.ang[0] + Math.PI / 2) * w(0));
    for (let i = 0; i <= N; i++) ctx.lineTo(f.pts[i * 2] + Math.cos(f.ang[i] + Math.PI / 2) * w(i), f.pts[i * 2 + 1] + Math.sin(f.ang[i] + Math.PI / 2) * w(i));
    for (let i = N; i >= 0; i--) ctx.lineTo(f.pts[i * 2] + Math.cos(f.ang[i] - Math.PI / 2) * w(i), f.pts[i * 2 + 1] + Math.sin(f.ang[i] - Math.PI / 2) * w(i));
    ctx.closePath();
  };

  // tail fin: a fan that swings with the tail wave
  const swing = Math.sin(wavePhase - N * 0.62) * 0.5;
  const tx = f.pts[N * 2];
  const ty = f.pts[N * 2 + 1];
  const ta = f.ang[N];
  const tailLen = f.segLen * 2.7;
  ctx.fillStyle = f.def.fins;
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(ta + Math.PI / 2) * w(N) * 2.4, ty + Math.sin(ta + Math.PI / 2) * w(N) * 2.4);
  ctx.lineTo(tx + Math.cos(ta + swing * 0.6) * tailLen, ty + Math.sin(ta + swing * 0.6) * tailLen);
  ctx.lineTo(tx + Math.cos(ta - Math.PI / 2) * w(N) * 2.4, ty + Math.sin(ta - Math.PI / 2) * w(N) * 2.4);
  ctx.closePath();
  ctx.fill();

  // pectoral fins near the head, rowing slowly
  const row = Math.sin(t * 5 + f.ph) * 0.22;
  for (const side of [1, -1]) {
    const bx = f.pts[2 * 2] + Math.cos(f.ang[2] + (side * Math.PI) / 2) * w(2) * 0.85;
    const by = f.pts[2 * 2 + 1] + Math.sin(f.ang[2] + (side * Math.PI) / 2) * w(2) * 0.85;
    const fa = f.ang[2] + side * 1.9 + row * side;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(fa + 0.5 * side) * f.maxW * 1.9, by + Math.sin(fa + 0.5 * side) * f.maxW * 1.9);
    ctx.lineTo(bx + Math.cos(fa) * f.maxW * 1.4, by + Math.sin(fa) * f.maxW * 1.4);
    ctx.closePath();
    ctx.fill();
  }

  // shadow, then body
  ctx.save();
  ctx.translate(4, 8);
  body();
  ctx.fillStyle = 'rgba(2, 12, 16, 0.3)';
  ctx.fill();
  ctx.restore();
  body();
  ctx.fillStyle = f.def.body;
  ctx.fill();

  // patches clipped inside the body
  ctx.save();
  body();
  ctx.clip();
  for (const [col, seg, share] of f.def.patches) {
    const i = Math.min(N, seg);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(f.pts[i * 2], f.pts[i * 2 + 1], w(i) * share + f.maxW * 0.25, 0, TAU);
    ctx.fill();
  }
  // head cap
  ctx.fillStyle = f.def.head;
  ctx.beginPath();
  ctx.arc(f.pts[0], f.pts[1], w(0) * 1.25, 0, TAU);
  ctx.fill();
  ctx.restore();

  // eyes
  ctx.fillStyle = 'rgba(20, 18, 16, 0.9)';
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.arc(f.pts[0] + Math.cos(f.ang[0] + (side * Math.PI) / 2) * w(0) * 0.52 + Math.cos(f.ang[0]) * 1.5, f.pts[1] + Math.sin(f.ang[0] + (side * Math.PI) / 2) * w(0) * 0.52 + Math.sin(f.ang[0]) * 1.5, Math.max(1.2, f.maxW * 0.09), 0, TAU);
    ctx.fill();
  }
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, frame.last === undefined ? 0.016 : (nowMs - frame.last) / 1000);
  frame.last = nowMs;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const unit = Math.min(width / 1280, height / 720);

  // slow caustic light
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 2; i++) {
    const bx = width * (0.4 + 0.3 * Math.sin(t * 0.11 + i * 2.4));
    const by = height * (0.4 + 0.26 * Math.cos(t * 0.09 + i * 1.7));
    const size = Math.max(width, height) * 0.5;
    ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 0.3 + i);
    ctx.drawImage(caustic, bx - size / 2, by - size / 2, size, size);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  for (const f of fish) updateFish(f, t, dt);
  for (const f of fish) drawFish(f, t);

  // lily pads float above the fish
  pads.forEach((p, pi) => {
    const { sprite, r } = padSprites[pi];
    const bob = Math.sin(t * 0.5 + pi * 1.7) * 2.5;
    const px = p.x * width;
    const py = p.y * height + bob;
    ctx.save();
    ctx.translate(px + 5, py + 9);
    ctx.rotate(p.rot + Math.sin(t * 0.2 + pi) * 0.04);
    ctx.fillStyle = 'rgba(2, 14, 18, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, 0, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.drawImage(sprite, px - sprite.width / 2, py - sprite.height / 2);
    if (pi === BLOSSOM_ON) {
      const bs = r * 1.1 * (1 + 0.03 * Math.sin(t * 1.2));
      ctx.globalAlpha = 0.95;
      ctx.drawImage(blossom, px + r * 0.4 - bs / 2, py - r * 0.3 - bs / 2, bs, bs);
      ctx.globalAlpha = 1;
    }
  });

  if (frame.readoutAt === undefined || t - frame.readoutAt > 0.25) {
    frame.readoutAt = t;
    tempEl.textContent = (18.2 + 0.4 * Math.sin(t * 0.13)).toFixed(1);
  }
  requestAnimationFrame(frame);
}

const tempEl = document.querySelector('[data-temp]');
const koiEl = document.querySelector('[data-koi]');

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
