/**
 * Butterfly garden.
 *
 * Five butterflies fly broken, wandering paths between swaying flowers — a steering pursuit
 * of the flower head plus a fast flutter oscillation on the visual heading — land to feed
 * with slow open-wing basking, then move on. Wings are mirrored bezier shapes whose span is
 * driven by a flap oscillator, faster in flight and slow while feeding.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 5;             // butterflies working the border
const FLOWERS = 6;           // flowers in the border
const FLAP_FLY = 13;         // wing beats per second in flight
const FLAP_FEED = 2.4;       // beats per second while feeding
const FEED_T = [2.2, 3.6];   // seconds at a flower, range
const STEER = 2.2;           // how hard the flight pursues its target
const SPEED = 115;           // px/s cruise speed
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PALETTES = [
  ['#d96a2f', '#f0a75a'],
  ['#7a5aa8', '#b39ae0'],
  ['#f2c14b', '#f8e3a1'],
  ['#4d8f8b', '#8cc5c0'],
  ['#d1495b', '#eda6b0'],
];
const FLOWER_COLORS = ['#d96f8e', '#e8a34d', '#b48be0', '#e8e4da', '#d95f4c', '#9c6fd0'];

let W = 1;
let H = 1;
let bg = null;
const flowers = [];
const flies = [];
const motes = [];
let simT = 0;
let last = performance.now();

function makeRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function renderBackdrop(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR);
  c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f8f4e7');
  sky.addColorStop(0.55, '#eef0da');
  sky.addColorStop(1, '#dde6c2');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * 0.78, h * 0.16, 0, w * 0.78, h * 0.16, h * 0.36);
  sun.addColorStop(0, 'rgba(255, 246, 214, 0.6)');
  sun.addColorStop(1, 'rgba(255, 246, 214, 0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  const rand = makeRand(17);
  g.fillStyle = 'rgba(178, 196, 132, 0.5)';
  g.beginPath();
  g.moveTo(0, h * 0.66);
  g.quadraticCurveTo(w * 0.3, h * 0.6, w * 0.55, h * 0.66);
  g.quadraticCurveTo(w * 0.8, h * 0.71, w, h * 0.64);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(151, 173, 104, 0.55)';
  g.beginPath();
  g.moveTo(0, h * 0.74);
  g.quadraticCurveTo(w * 0.4, h * 0.68, w * 0.72, h * 0.74);
  g.quadraticCurveTo(w * 0.9, h * 0.78, w, h * 0.73);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  for (let i = 0; i < 750; i++) {
    const x = rand() * w;
    const y = h * (0.7 + rand() * 0.3);
    g.fillStyle = rand() < 0.5 ? 'rgba(96, 120, 58, 0.3)' : 'rgba(224, 234, 178, 0.4)';
    g.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = 'rgba(214, 226, 168, 0.7)';
    g.beginPath();
    g.arc(rand() * w, h * (0.72 + rand() * 0.16), 1.6 + rand() * 2.4, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg = renderBackdrop(W, H);
  const rand = makeRand(29);
  flowers.length = 0;
  for (let i = 0; i < FLOWERS; i++) {
    flowers.push({
      bx: W * (0.12 + (i + rand() * 0.6) * (0.76 / FLOWERS)),
      h: H * (0.34 + rand() * 0.16),
      r: 13 + rand() * 7,
      pal: FLOWER_COLORS[i % FLOWER_COLORS.length],
      phase: rand() * Math.PI * 2,
    });
  }
  flies.length = 0;
  for (let i = 0; i < COUNT; i++) {
    const f = flowers[i % FLOWERS];
    const head = flowerHead(f, 0);
    flies.push({
      x: W * (0.2 + rand() * 0.6),
      y: H * (0.25 + rand() * 0.3),
      vx: 0,
      vy: 0,
      target: i % FLOWERS,
      state: 0,
      timer: 0,
      flap: rand() * Math.PI * 2,
      wp: rand() * Math.PI * 2,
      half: 13 + rand() * 5,
      pal: PALETTES[i % PALETTES.length],
      hx: head[0],
      hy: head[1],
    });
  }
  motes.length = 0;
  for (let i = 0; i < 26; i++) {
    motes.push({ x: rand() * W, y: rand() * H, spd: 8 + rand() * 14, ph: rand() * Math.PI * 2 });
  }
}

function flowerHead(f, t) {
  const sway = Math.sin(t * 0.9 + f.phase) * 5;
  return [f.bx + sway * 1.4, H * 0.985 - f.h + Math.abs(sway) * 0.15];
}

function step(h, t) {
  for (const f of flowers) {
    const head = flowerHead(f, t);
    f.hx = head[0];
    f.hy = head[1];
  }
  for (const b of flies) {
    if (b.state === 0) {
      const fl = flowers[b.target];
      const tx = fl.hx;
      const ty = fl.hy - fl.r * 0.9 - 5;
      const dx = tx - b.x;
      const dy = ty - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const dvx = (dx / d) * SPEED;
      const dvy = (dy / d) * SPEED;
      const k = Math.min(1, STEER * h);
      b.vx += (dvx - b.vx) * k;
      b.vy += (dvy - b.vy) * k;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.flap += FLAP_FLY * h;
      if (d < 12) {
        b.state = 1;
        b.timer = FEED_T[0] + Math.random() * (FEED_T[1] - FEED_T[0]);
        b.vx = 0;
        b.vy = 0;
      }
    } else {
      const fl = flowers[b.target];
      b.x = fl.hx;
      b.y = fl.hy - fl.r * 0.9 - 5;
      b.flap += FLAP_FEED * h;
      b.timer -= h;
      if (b.timer <= 0) {
        let next = (b.target + 1 + Math.floor(Math.random() * (FLOWERS - 1))) % FLOWERS;
        b.target = next;
        b.state = 0;
        const head = flowerHead(flowers[next], t);
        b.hx = head[0];
        b.hy = head[1];
      }
    }
  }
  for (const m of motes) {
    m.y -= m.spd * h;
    m.x += Math.sin(t * 0.7 + m.ph) * 8 * h;
    if (m.y < -10) {
      m.y = H + 10;
      m.x = Math.random() * W;
    }
  }
}

function drawFlower(f, t) {
  const sway = Math.sin(t * 0.9 + f.phase) * 5;
  const hx = f.bx + sway * 1.4;
  const hy = H * 0.985 - f.h;
  ctx.strokeStyle = '#5d7040';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(f.bx, H * 0.99);
  ctx.quadraticCurveTo(f.bx + sway * 0.6, H * 0.99 - f.h * 0.55, hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#6a7d48';
  for (const m of [-1, 1]) {
    ctx.save();
    ctx.translate(f.bx + sway * (m === 1 ? 0.4 : 0.25), H * 0.99 - f.h * (m === 1 ? 0.42 : 0.6));
    ctx.rotate(m * 1.1);
    ctx.beginPath();
    ctx.ellipse(7, 0, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = f.pal;
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k + f.phase;
    ctx.beginPath();
    ctx.arc(hx + Math.cos(a) * f.r * 0.66, hy + Math.sin(a) * f.r * 0.66, f.r * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e9c65e';
  ctx.beginPath();
  ctx.arc(hx, hy, f.r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6a24';
  ctx.beginPath();
  ctx.arc(hx, hy, f.r * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

function drawButterfly(b, t) {
  const spd = Math.hypot(b.vx, b.vy);
  let rot;
  if (b.state === 0 && spd > 18) {
    rot = Math.atan2(b.vy, b.vx) + Math.PI / 2 + Math.sin(t * 10 + b.wp) * 0.5;
  } else {
    rot = Math.sin(t * 0.8 + b.wp) * 0.12;
  }
  const ws = 0.3 + 0.7 * Math.abs(Math.sin(b.flap));
  const s = b.half;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(rot);
  ctx.fillStyle = b.pal[1];
  for (const m of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(m * 1.5, s * 0.15);
    ctx.quadraticCurveTo(m * s * 0.95 * ws, s * 0.6, m * s * 0.55 * ws, s * 0.95);
    ctx.quadraticCurveTo(m * s * 0.2, s * 0.75, m * 1.5, s * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = b.pal[0];
  for (const m of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(m * 1.5, -s * 0.2);
    ctx.quadraticCurveTo(m * s * 1.05 * ws, -s * 0.85, m * s * 0.8 * ws, -s * 0.1);
    ctx.quadraticCurveTo(m * s * 0.4 * ws, s * 0.1, m * 1.5, s * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  for (const m of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(m * s * 0.55 * ws, -s * 0.35, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#33261a';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.16, s * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -s * 0.68, s * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#33261a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1, -s * 0.75);
  ctx.quadraticCurveTo(-s * 0.3, -s * 1.05, -s * 0.45, -s * 1.2);
  ctx.moveTo(1, -s * 0.75);
  ctx.quadraticCurveTo(s * 0.3, -s * 1.05, s * 0.45, -s * 1.2);
  ctx.stroke();
  if (b.state === 1) {
    const fl = flowers[b.target];
    ctx.strokeStyle = 'rgba(51, 38, 26, 0.7)';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.4);
    ctx.lineTo(0, fl.hy - b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function render(t) {
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 251, 232, 0.35)';
  for (const m of motes) ctx.fillRect(m.x, m.y, 2, 2);
  for (const f of flowers) drawFlower(f, t);
  for (const b of flies) drawButterfly(b, t);
}

function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  let acc = dt;
  while (acc > 1e-4) {
    const h = Math.min(1 / 30, acc);
    simT += h;
    step(h, simT);
    acc -= h;
  }
  render(simT);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
