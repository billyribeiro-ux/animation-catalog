/**
 * The sounding.
 *
 * A humpback silhouette driven entirely by a keyframed timeline: the spine is a sampled
 * curve whose depth, bend and undulation are interpolated between keyframes, so the whale
 * rises, arcs its back through the surface with a bow wave and spout, throws the fluke up,
 * lands a splash burst with a foam ring, then glides away below with a bubble trail.
 * Above-water body parts are the same silhouette clipped to the sky, so the crossing reads
 * like a real fluke-up dive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 10.5;        // seconds per dive
const WHALE_LEN = 300;     // px at unit scale
const WHALE_W = 46;        // max body width, px
const SPINE_N = 26;        // spine samples
const GRAVITY = 1000;      // px/s2 on splash droplets
const SPOUT_T0 = 2.05;     // blow window start
const SPOUT_T1 = 2.55;     // blow window end
const SPLASH_T = 4.85;     // fluke breaks the surface
// keyframes: [time, depth (px below surface, negative = above), bend, bend center, undulation]
const KEYS = [
  [0.0, 120, 0, 0.5, 6],
  [1.5, 16, 4, 0.5, 5],
  [2.0, -26, 46, 0.58, 3],
  [3.1, -8, 30, 0.4, 3],
  [4.3, 34, 66, 0.13, 2],
  [5.0, 112, 10, 0.2, 4],
  [5.8, 172, 0, 0.4, 7],
  [8.6, 205, 0, 0.4, 8],
  [10.5, 120, 0, 0.5, 6],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const statusEl = document.querySelector('[data-status]');
const depthEl = document.querySelector('[data-depth]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STATUS = [
  [1.6, 'rising'],
  [3.2, 'blowing'],
  [4.75, 'fluke up'],
  [5.6, 'diving'],
  [Infinity, 'sounding'],
];

let W = 1;
let H = 1;
let SURF = 0;
let unit = 1;
let bg = null;
let overlayGrad = null;
const spineX = new Float32Array(SPINE_N);
const spineY = new Float32Array(SPINE_N);
const spineNX = new Float32Array(SPINE_N);
const spineNY = new Float32Array(SPINE_N);
const spineW = new Float32Array(SPINE_N);
const drops = [];
const bubbles = [];
const puffs = [];
const rings = [];
const foam = [];
let simT = 0;
let cycle = 0;
let last = performance.now();
let splashCycle = -1;
let bubbleAt = 0;
let readoutAt = -1;

function keyState(tt) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= tt) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const u = Math.min(1, Math.max(0, (tt - a[0]) / (b[0] - a[0])));
  const e = u * u * (3 - 2 * u);
  return [
    a[1] + (b[1] - a[1]) * e,
    a[2] + (b[2] - a[2]) * e,
    a[3] + (b[3] - a[3]) * e,
    a[4] + (b[4] - a[4]) * e,
  ];
}

function buildSpine(tt) {
  const st = keyState(tt);
  const depth = st[0] * unit;
  const bend = st[1];
  const center = st[2];
  const undu = st[3] * unit;
  const x0 = W * 0.58 - (WHALE_LEN * unit) / 2;
  for (let i = 0; i < SPINE_N; i++) {
    const s = i / (SPINE_N - 1);
    const lift = bend * Math.exp(-(((s - center) / 0.3) ** 2));
    spineX[i] = x0 + s * WHALE_LEN * unit;
    spineY[i] = SURF + depth + Math.sin(tt * 1.8 - s * 5) * undu - lift * unit;
    const j = Math.min(SPINE_N - 1, i + 1);
    const k = Math.max(0, i - 1);
    const tx = spineX[j] - spineX[k];
    const ty = spineY[j] - spineY[k];
    const tl = Math.hypot(tx, ty) || 1;
    spineNX[i] = -ty / tl;
    spineNY[i] = tx / tl;
    const shape = 0.3 + 0.7 * Math.sin(Math.PI * (s ** 0.85));
    spineW[i] = Math.max(2, WHALE_W * unit * 0.5 * shape);
  }
}

function whalePath() {
  ctx.beginPath();
  for (let i = 0; i < SPINE_N; i++) {
    const x = spineX[i] - spineNX[i] * spineW[i];
    const y = spineY[i] - spineNY[i] * spineW[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  const n = SPINE_N - 1;
  ctx.quadraticCurveTo(spineX[n] + (spineX[n] - spineX[n - 1]) * 0.8, spineY[n] + (spineY[n] - spineY[n - 1]) * 0.8, spineX[n] + spineNX[n] * spineW[n], spineY[n] + spineNY[n] * spineW[n]);
  for (let i = n; i >= 0; i--) {
    ctx.lineTo(spineX[i] + spineNX[i] * spineW[i], spineY[i] + spineNY[i] * spineW[i]);
  }
  // fluke
  const bx = spineX[0];
  const by = spineY[0];
  const tx = (spineX[1] - spineX[0]);
  const ty = (spineY[1] - spineY[0]);
  const tl = Math.hypot(tx, ty) || 1;
  const fx = -tx / tl;
  const fy = -ty / tl;
  const S = 30 * unit;
  const SW = 15 * unit;
  const t1x = bx + spineNX[0] * S + fx * SW;
  const t1y = by + spineNY[0] * S + fy * SW;
  const t2x = bx - spineNX[0] * S + fx * SW;
  const t2y = by - spineNY[0] * S + fy * SW;
  const ncx = bx + fx * SW * 0.45;
  const ncy = by + fy * SW * 0.45;
  ctx.quadraticCurveTo(t2x, t2y, ncx, ncy);
  ctx.quadraticCurveTo(t1x, t1y, spineX[0] - spineNX[0] * spineW[0], spineY[0] - spineNY[0] * spineW[0]);
  ctx.closePath();
}

function spawnDrop(x, y, vx, vy) {
  let d = null;
  for (const c of drops) {
    if (!c.on) {
      d = c;
      break;
    }
  }
  if (!d && drops.length < 140) {
    d = { on: false };
    drops.push(d);
  }
  if (d) {
    d.on = true;
    d.x = x;
    d.y = y;
    d.vx = vx;
    d.vy = vy;
    d.age = 0;
  }
}

function spawnBubble(x, y) {
  let b = null;
  for (const c of bubbles) {
    if (!c.on) {
      b = c;
      break;
    }
  }
  if (!b && bubbles.length < 36) {
    b = { on: false };
    bubbles.push(b);
  }
  if (b) {
    b.on = true;
    b.x = x;
    b.y = y;
    b.r = 1.5 + Math.random() * 2;
    b.vy = -(26 + Math.random() * 34);
    b.wob = Math.random() * 6.28;
  }
}

function spawnRing(x, y, maxR, dur) {
  let r = null;
  for (const c of rings) {
    if (!c.on) {
      r = c;
      break;
    }
  }
  if (!r && rings.length < 10) {
    r = { on: false };
    rings.push(r);
  }
  if (r) {
    r.on = true;
    r.x = x;
    r.y = y;
    r.age = 0;
    r.dur = dur;
    r.maxR = maxR;
  }
}

function burstSplash(x) {
  for (let i = 0; i < 70; i++) {
    spawnDrop(x + (Math.random() - 0.5) * 60, SURF - 4, (Math.random() - 0.5) * 380, -(90 + Math.random() * 330));
  }
  spawnRing(x, SURF + 2, 70, 1.1);
  spawnRing(x, SURF + 2, 44, 0.8);
  for (let i = 0; i < 26; i++) {
    let f = null;
    for (const c of foam) {
      if (!c.on) {
        f = c;
        break;
      }
    }
    if (!f && foam.length < 26) {
      f = { on: false };
      foam.push(f);
    }
    if (f) {
      f.on = true;
      f.x = x + (Math.random() - 0.5) * 110;
      f.y = SURF + 2 + (Math.random() - 0.5) * 8;
      f.age = 0;
      f.dur = 0.9 + Math.random() * 0.7;
    }
  }
}

function step(h, tt) {
  // blow
  if (tt > SPOUT_T0 && tt < SPOUT_T1) {
    const st = keyState(tt);
    const lift = st[1] * Math.exp(-(((0.9 - st[2]) / 0.3) ** 2));
    const bx = W * 0.58 - (WHALE_LEN * unit) / 2 + 0.9 * WHALE_LEN * unit;
    const by = SURF + st[0] * unit - lift * unit;
    let p = null;
    for (const c of puffs) {
      if (!c.on) {
        p = c;
        break;
      }
    }
    if (!p && puffs.length < 30) {
      p = { on: false };
      puffs.push(p);
    }
    if (p) {
      p.on = true;
      p.x = bx;
      p.y = by - spineW[0];
      p.vx = 16 + Math.random() * 26;
      p.vy = -(140 + Math.random() * 110);
      p.age = 0;
    }
  }
  // splash on fluke entry, once per cycle
  if (splashCycle !== cycle && tt >= SPLASH_T) {
    splashCycle = cycle;
    const lift = keyState(tt)[1];
    const bx = W * 0.58 - (WHALE_LEN * unit) / 2;
    burstSplash(bx + 20 * unit);
  }
  for (const d of drops) {
    if (!d.on) continue;
    d.age += h;
    d.vy += GRAVITY * h;
    d.x += d.vx * h;
    d.y += d.vy * h;
    if (d.y > SURF + 8 || d.age > 1.4) d.on = false;
  }
  for (const p of puffs) {
    if (!p.on) continue;
    p.age += h;
    p.vy += 420 * h;
    p.x += p.vx * h;
    p.y += p.vy * h;
    if (p.age > 0.9) p.on = false;
  }
  for (const r of rings) {
    if (!r.on) continue;
    r.age += h;
    if (r.age >= r.dur) r.on = false;
  }
  for (const f of foam) {
    if (!f.on) continue;
    f.age += h;
    if (f.age >= f.dur) f.on = false;
  }
  if (tt > 5.6 && tt < 9.2) {
    bubbleAt -= h;
    if (bubbleAt <= 0) {
      bubbleAt = 0.12;
      const st = keyState(tt);
      const bx = W * 0.58 - (WHALE_LEN * unit) / 2 + 0.3 * WHALE_LEN * unit;
      spawnBubble(bx + (Math.random() - 0.5) * 30, SURF + (st[0] - 6) * unit);
    }
  }
  for (const b of bubbles) {
    if (!b.on) continue;
    b.y += b.vy * h;
    b.x += Math.sin(simT * 4 + b.wob) * 10 * h;
    if (b.y < SURF + 3) {
      b.on = false;
      spawnRing(b.x, SURF + 2, 8, 0.5);
    }
  }
}

function render(t) {
  ctx.drawImage(bg, 0, 0, W, H);
  const tt = t % CYCLE;
  buildSpine(tt);
  // underwater silhouette, dimmed by the water overlay drawn next; kept dark
  // and opaque enough to read as a mass through the sunlit surface band
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = '#071a21';
  whalePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = overlayGrad;
  ctx.fillRect(0, SURF, W, H - SURF);
  // surface shimmer
  ctx.strokeStyle = 'rgba(214, 232, 226, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, SURF);
  ctx.lineTo(W, SURF);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226, 242, 236, 0.15)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = ((i * 211 + t * 26) % (W + 80)) - 40;
    ctx.beginPath();
    ctx.moveTo(x, SURF + 1);
    ctx.lineTo(x + 36, SURF + 1);
    ctx.stroke();
  }
  // above-water silhouette, clipped to the sky
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, SURF);
  ctx.clip();
  ctx.fillStyle = '#0b161d';
  whalePath();
  ctx.fill();
  ctx.restore();
  // bow wave when the back is through the surface
  let minY = Infinity;
  let minX = 0;
  for (let i = 4; i < SPINE_N - 3; i++) {
    const topY = spineY[i] - spineNY[i] * spineW[i];
    if (topY < minY) {
      minY = topY;
      minX = spineX[i];
    }
  }
  if (minY < SURF - 4) {
    ctx.strokeStyle = 'rgba(240, 248, 244, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(minX, SURF + 1, 34 * unit, 6 * unit, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // spout
  ctx.fillStyle = 'rgba(238, 246, 244, 0.85)';
  for (const p of puffs) {
    if (!p.on) continue;
    ctx.globalAlpha = Math.max(0, 1 - p.age / 0.9) * 0.7;
    ctx.fillRect(p.x, p.y, 2.5, 3.5);
  }
  ctx.globalAlpha = 1;
  // splash droplets, rings and foam
  for (const d of drops) {
    if (!d.on) continue;
    ctx.globalAlpha = Math.max(0, 1 - d.age / 1.4) * 0.9;
    ctx.fillStyle = 'rgba(226, 238, 236, 0.9)';
    ctx.fillRect(d.x, d.y, 2.5, 3.5);
  }
  ctx.globalAlpha = 1;
  for (const r of rings) {
    if (!r.on) continue;
    const p = r.age / r.dur;
    const e = 1 - (1 - p) ** 2;
    ctx.strokeStyle = `rgba(240, 248, 244, ${(1 - p) * 0.5})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.maxR * e, r.maxR * e * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(238, 246, 242, 0.6)';
  for (const f of foam) {
    if (!f.on) continue;
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.dur) * 0.4;
    ctx.fillRect(f.x, f.y, 4, 2.5);
  }
  ctx.globalAlpha = 1;
  // bubbles
  ctx.strokeStyle = 'rgba(214, 236, 232, 0.45)';
  ctx.lineWidth = 1;
  for (const b of bubbles) {
    if (!b.on) continue;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // readout
  if (t * 1000 - readoutAt > 250) {
    readoutAt = t * 1000;
    let name = 'rising';
    for (const [limit, label] of STATUS) {
      if (tt < limit) {
        name = label;
        break;
      }
    }
    const st = keyState(tt);
    const depth = Math.max(0, Math.round(st[0] * 0.55));
    statusEl.textContent = `dive ${String(cycle + 1).padStart(2, '0')} · ${name}`;
    depthEl.textContent = `depth ${depth} m`;
  }
}

function renderBackdrop(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR);
  c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, SURF);
  sky.addColorStop(0, '#0d171e');
  sky.addColorStop(0.6, '#1d3038');
  sky.addColorStop(0.97, '#7e968e');
  sky.addColorStop(1, '#a9bcb2');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, SURF);
  const sun = g.createRadialGradient(w * 0.3, SURF - 20, 0, w * 0.3, SURF - 20, h * 0.42);
  sun.addColorStop(0, 'rgba(226, 236, 224, 0.4)');
  sun.addColorStop(1, 'rgba(226, 236, 224, 0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, SURF);
  // distant ice shelf
  g.fillStyle = 'rgba(196, 212, 204, 0.55)';
  g.beginPath();
  g.moveTo(w * 0.55, SURF);
  g.lineTo(w * 0.62, SURF - 14);
  g.lineTo(w * 0.7, SURF - 5);
  g.lineTo(w * 0.78, SURF - 18);
  g.lineTo(w * 0.88, SURF - 4);
  g.lineTo(w * 0.96, SURF - 10);
  g.lineTo(w, SURF - 2);
  g.lineTo(w, SURF);
  g.closePath();
  g.fill();
  const sea = g.createLinearGradient(0, SURF, 0, h);
  sea.addColorStop(0, '#274b52');
  sea.addColorStop(1, '#081a22');
  g.fillStyle = sea;
  g.fillRect(0, SURF, w, h - SURF);
  g.strokeStyle = 'rgba(214, 232, 226, 0.1)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const x = ((i * 173) % w);
    const y = SURF + 8 + ((i * 53) % Math.max(1, h - SURF - 20));
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 20 + (i % 3) * 16, y);
    g.stroke();
  }
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  SURF = Math.round(H * 0.56);
  bg = renderBackdrop(W, H);
  overlayGrad = ctx.createLinearGradient(0, SURF, 0, H);
  overlayGrad.addColorStop(0, 'rgba(18, 48, 56, 0.42)');
  overlayGrad.addColorStop(1, 'rgba(6, 20, 26, 0.6)');
}

function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  const tPrev = simT % CYCLE;
  simT += dt;
  if (simT % CYCLE < tPrev) cycle++;
  let acc = dt;
  while (acc > 1e-4) {
    const h = Math.min(1 / 30, acc);
    step(h, simT % CYCLE);
    acc -= h;
  }
  render(simT);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
