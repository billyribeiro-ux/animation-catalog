/**
 * Dragonfly pond.
 *
 * Three dragonflies run a small state machine over a misty pond: a shimmering hover with a
 * slow bob, a flat darting arc to a new air point or a reed-tip perch, and a low surface skim
 * that lays expanding ripple rings and spray along the waterline. Wings are ghosted strokes
 * redrawn at three angles for the hover blur; ripples are squashed expanding ellipses.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DF_COUNT = 3;         // dragonflies over the pond
const HOVER_T = [1.0, 2.0]; // seconds held in a hover, range
const PERCH_T = [1.2, 2.2]; // seconds on a reed tip, range
const DART_T = 0.45;        // seconds per darting arc
const SKIM_CHANCE = 0.28;   // chance a hover ends in a surface skim
const BOB = 8;              // px of the hover bob
const WING_HZ = 23;         // wing beats per second
const DRIP_T = [1.3, 2.2];  // seconds between ambient reed drips
const RIPPLE_MAX = 14;      // concurrent ripple rings
const SPRAY_MAX = 40;       // concurrent spray droplets
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readoutEl = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PALETTES = [
  ['#1f4d4a', '#3a7068'],
  ['#a4482f', '#c46a44'],
  ['#2c3e55', '#4a6280'],
];
const MODE_NAMES = { hover: 'hovering', dart: 'darting', perch: 'perched', skim: 'skimming the surface' };

let W = 1;
let H = 1;
let SURF = 0;
let bg = null;
const reeds = [];
const perches = [];
const dfs = [];
const ripples = [];
const spray = [];
let simT = 0;
let last = performance.now();
let readoutAt = -1;
let dripAt = 1.5;

function makeRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawReedShape(g, r) {
  g.beginPath();
  g.moveTo(r.x, SURF + 4);
  g.quadraticCurveTo(r.x + r.bend * 0.3, SURF - r.h * 0.5, r.x + r.bend, SURF - r.h);
  g.stroke();
  if (r.cattail) {
    g.save();
    g.translate(r.x + r.bend, SURF - r.h);
    g.rotate(r.bend * 0.004);
    g.fillStyle = '#4a3628';
    g.beginPath();
    g.ellipse(0, -8, 3.4, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#33524a';
    g.beginPath();
    g.moveTo(0, 2);
    g.lineTo(0, 10);
    g.stroke();
    g.restore();
  }
  g.beginPath();
  g.moveTo(r.x + r.bend * 0.35, SURF - r.h * 0.4);
  g.quadraticCurveTo(r.x + r.bend * 0.35 + 16, SURF - r.h * 0.4 - 8, r.x + r.bend * 0.35 + 30, SURF - r.h * 0.4 - 4);
  g.stroke();
}

function renderBackdrop(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR);
  c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, SURF);
  sky.addColorStop(0, '#eaf1e6');
  sky.addColorStop(1, '#d3e2cd');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, SURF);
  const haze = g.createRadialGradient(w * 0.24, SURF * 0.9, 0, w * 0.24, SURF * 0.9, h * 0.4);
  haze.addColorStop(0, 'rgba(252, 250, 234, 0.7)');
  haze.addColorStop(1, 'rgba(252, 250, 234, 0)');
  g.fillStyle = haze;
  g.fillRect(0, 0, w, SURF);
  const water = g.createLinearGradient(0, SURF, 0, h);
  water.addColorStop(0, '#adc6ae');
  water.addColorStop(1, '#7fa08c');
  g.fillStyle = water;
  g.fillRect(0, SURF, w, h - SURF);
  g.strokeStyle = 'rgba(214, 232, 220, 0.6)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, SURF);
  g.lineTo(w, SURF);
  g.stroke();
  const rand = makeRand(31);
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x = w * (0.05 + rand() * 0.9);
    const reed = { x, h: 80 + rand() * 130, bend: (rand() - 0.5) * 52, cattail: rand() < 0.45 };
    reeds.push(reed);
    if (reed.cattail) perches.push({ x: x + reed.bend, y: SURF - reed.h - 18 });
    g.strokeStyle = '#33524a';
    g.lineWidth = 2.2;
    // reflection first, squashed and faint below the waterline
    g.save();
    g.translate(0, SURF * 2);
    g.scale(1, -0.45);
    g.globalAlpha = 0.14;
    drawReedShape(g, reed);
    g.restore();
    g.globalAlpha = 1;
    drawReedShape(g, reed);
  }
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  SURF = Math.round(H * 0.7);
  reeds.length = 0;
  perches.length = 0;
  dfs.length = 0;
  bg = renderBackdrop(W, H);
  const starts = [
    [0.36, 0.4],
    [0.62, 0.3],
    [0.8, 0.48],
  ];
  for (let i = 0; i < DF_COUNT; i++) {
    dfs.push({
      mode: 'hover',
      x: W * starts[i][0],
      y: H * starts[i][1],
      x0: W * starts[i][0],
      y0: H * starts[i][1],
      timer: 1 + Math.random() * HOVER_T[1],
      t: 0,
      fromX: 0,
      fromY: 0,
      toX: 0,
      toY: 0,
      ctrlX: 0,
      ctrlY: 0,
      next: 'hover',
      perch: -1,
      dur: DART_T,
      heading: Math.PI,
      baseHead: Math.PI,
      bob: i * 2.1,
      pal: PALETTES[i % PALETTES.length],
      size: 1.3 + Math.random() * 0.4,
      rippleAt: 0,
    });
  }
  ripples.length = 0;
  spray.length = 0;
}

function freePerch(exceptD) {
  for (let i = 0; i < perches.length; i++) {
    let taken = false;
    for (const d of dfs) {
      if (d !== exceptD && d.perch === i && (d.mode === 'perch' || d.next === 'perch')) taken = true;
    }
    if (!taken) return i;
  }
  return -1;
}

function beginDart(d, tx, ty, next, perchIdx) {
  d.mode = 'dart';
  d.fromX = d.x;
  d.fromY = d.y;
  d.toX = tx;
  d.toY = ty;
  const mx = (d.x + tx) / 2;
  d.ctrlX = mx + (Math.random() - 0.5) * 70;
  d.ctrlY = Math.min(d.y, ty) - 20 - Math.random() * 50;
  d.t = 0;
  d.next = next;
  d.perch = perchIdx === undefined ? -1 : perchIdx;
  d.dur = DART_T * (0.8 + Math.hypot(tx - d.x, ty - d.y) / 600);
}

function chooseNext(d) {
  const r = Math.random();
  const skimBusy = dfs.some((o) => o.mode === 'skim');
  if (r < 0.4) {
    beginDart(d, W * (0.3 + Math.random() * 0.62), H * (0.16 + Math.random() * (SURF / H - 0.34)), 'hover');
  } else if (r < 0.42 + SKIM_CHANCE && !skimBusy) {
    d.mode = 'skim';
    d.fromX = d.x;
    d.fromY = d.y;
    d.toX = d.x < W * 0.5 ? W * 0.88 : W * 0.12;
    d.toY = SURF - 6;
    d.dur = Math.max(1.0, Math.abs(d.toX - d.x) / 380);
    d.t = 0;
    d.rippleAt = 0;
  } else {
    const idx = freePerch(d);
    if (idx >= 0) beginDart(d, perches[idx].x, perches[idx].y, 'perch', idx);
    else beginDart(d, W * (0.3 + Math.random() * 0.62), H * (0.16 + Math.random() * 0.3), 'hover');
  }
}

function spawnRipple(x, y) {
  let r = null;
  for (const c of ripples) {
    if (!c.on) {
      r = c;
      break;
    }
  }
  if (!r && ripples.length < RIPPLE_MAX) {
    r = { on: false };
    ripples.push(r);
  }
  if (r) {
    r.on = true;
    r.x = x;
    r.y = y;
    r.age = 0;
    r.dur = 1.1 + Math.random() * 0.5;
    r.maxR = 26 + Math.random() * 30;
  }
}

function spawnSpray(x, y) {
  let s = null;
  for (const c of spray) {
    if (!c.on) {
      s = c;
      break;
    }
  }
  if (!s && spray.length < SPRAY_MAX) {
    s = { on: false };
    spray.push(s);
  }
  if (s) {
    s.on = true;
    s.x = x;
    s.y = y;
    s.vx = (Math.random() - 0.5) * 90;
    s.vy = -(40 + Math.random() * 130);
    s.age = 0;
  }
}

function step(h, t) {
  dripAt -= h;
  if (dripAt <= 0) {
    dripAt = DRIP_T[0] + Math.random() * (DRIP_T[1] - DRIP_T[0]);
    spawnRipple(W * (0.12 + Math.random() * 0.76), SURF + 4);
  }
  for (const d of dfs) {
    if (d.mode === 'hover') {
      d.timer -= h;
      d.x = d.x0 + Math.sin(t * 1.1 + d.bob) * 16;
      d.y = d.y0 + Math.sin(t * 2.6 + d.bob * 2) * BOB;
      const want = d.baseHead + Math.sin(t * 0.6 + d.bob) * 0.2;
      d.heading += Math.max(-3, Math.min(3, want - d.heading)) * 3 * h;
      if (d.timer <= 0) {
        d.timer = HOVER_T[0] + Math.random() * (HOVER_T[1] - HOVER_T[0]);
        d.x0 = d.x;
        d.y0 = d.y;
        chooseNext(d);
      }
    } else if (d.mode === 'dart') {
      d.t += h / d.dur;
      const u = Math.min(1, d.t);
      const e = u * u * (3 - 2 * u);
      const a = 1 - e;
      d.x = a * a * d.fromX + 2 * a * e * d.ctrlX + e * e * d.toX;
      d.y = a * a * d.fromY + 2 * a * e * d.ctrlY + e * e * d.toY;
      const tx = 2 * a * (d.ctrlX - d.fromX) + 2 * e * (d.toX - d.ctrlX);
      const ty = 2 * a * (d.ctrlY - d.fromY) + 2 * e * (d.toY - d.ctrlY);
      d.heading = Math.atan2(ty, tx);
      if (d.t >= 1) {
        if (d.next === 'perch') {
          d.mode = 'perch';
          d.timer = PERCH_T[0] + Math.random() * (PERCH_T[1] - PERCH_T[0]);
          d.baseHead = d.toX < W * 0.5 ? 0 : Math.PI;
          d.heading = d.baseHead;
        } else {
          d.mode = 'hover';
          d.x0 = d.x;
          d.y0 = d.y;
          d.baseHead = d.heading;
          d.timer = HOVER_T[0] + Math.random() * (HOVER_T[1] - HOVER_T[0]);
        }
      }
    } else if (d.mode === 'perch') {
      d.timer -= h;
      const p = perches[d.perch];
      d.x = p.x;
      d.y = p.y + Math.sin(t * 3 + d.bob) * 1.5;
      if (d.timer <= 0) {
        const p2 = freePerch(d);
        if (p2 >= 0 && Math.random() < 0.5) beginDart(d, perches[p2].x, perches[p2].y, 'perch', p2);
        else beginDart(d, W * (0.3 + Math.random() * 0.6), H * (0.16 + Math.random() * 0.3), 'hover');
      }
    } else {
      d.t += h / d.dur;
      const u = Math.min(1, d.t);
      const e = u * u * (3 - 2 * u);
      d.x = d.fromX + (d.toX - d.fromX) * e;
      d.y = SURF - 6 - Math.abs(Math.sin(u * Math.PI * 3)) * 9;
      d.heading = d.toX > d.fromX ? 0 : Math.PI;
      d.rippleAt -= h;
      if (d.rippleAt <= 0) {
        d.rippleAt = 0.08;
        spawnRipple(d.x, SURF + 3);
        spawnSpray(d.x, SURF - 2);
        spawnSpray(d.x, SURF - 2);
      }
      if (d.t >= 1) {
        beginDart(d, (d.fromX + d.toX) / 2, H * (0.2 + Math.random() * 0.25), 'hover');
      }
    }
  }
  for (const r of ripples) {
    if (!r.on) continue;
    r.age += h;
    if (r.age >= r.dur) r.on = false;
  }
  for (const s of spray) {
    if (!s.on) continue;
    s.age += h;
    s.vy += 800 * h;
    s.x += s.vx * h;
    s.y += s.vy * h;
    if (s.age > 0.5 || s.y > SURF + 4) s.on = false;
  }
}

function drawDragonfly(d, t, now) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.heading);
  const s = d.size;
  // wings
  const flick = Math.sin(now * Math.PI * 2 * WING_HZ + d.bob * 5) * 0.55;
  const ghost = d.mode === 'perch' ? [0] : [-0.55, 0, 0.55];
  const ghostA = d.mode === 'perch' ? [0.55] : [0.2, 0.32, 0.2];
  for (let g = 0; g < ghost.length; g++) {
    const off = d.mode === 'perch' ? 0 : flick * ghost[g] * 0.5;
    for (const side of [-1, 1]) {
      for (const [len, baseAng] of [[17, 2.25], [13, 2.75]]) {
        const ang = side * (baseAng + off);
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        ctx.globalAlpha = ghostA[g];
        ctx.fillStyle = 'rgba(243, 238, 216, 0.9)';
        ctx.beginPath();
        ctx.ellipse(2 + dx * len * 0.5 * s, dy * len * 0.5 * s, len * 0.5 * s, 2.6 * s, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 140, 120, 0.5)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(2 + dx * len * s, dy * len * s);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  // abdomen, tapered
  ctx.fillStyle = d.pal[0];
  ctx.beginPath();
  ctx.moveTo(9 * s, -1.9 * s);
  ctx.lineTo(-23 * s, -1 * s);
  ctx.quadraticCurveTo(-26 * s, 0, -23 * s, 1 * s);
  ctx.lineTo(9 * s, 1.9 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 240, 225, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const x = 5 - k * 6;
    ctx.moveTo(x, -1.9 * s + k * 0.18 * s);
    ctx.lineTo(x, 1.9 * s - k * 0.18 * s);
  }
  ctx.stroke();
  // thorax and head
  ctx.fillStyle = d.pal[1];
  ctx.beginPath();
  ctx.ellipse(6 * s, 0, 4.2 * s, 3.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.pal[0];
  ctx.beginPath();
  ctx.arc(11.5 * s, 0, 3.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 30, 26, 0.9)';
  ctx.beginPath();
  ctx.arc(12.5 * s, -1.6 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.arc(12.5 * s, 1.6 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(t, now) {
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.strokeStyle = 'rgba(235, 245, 235, 0.2)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const x = ((i * 197 + t * 40) % (W + 80)) - 40;
    const y = SURF + 12 + (i % 3) * 26;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 34 + (i % 3) * 14, y);
    ctx.stroke();
  }
  for (const r of ripples) {
    if (!r.on) continue;
    const p = r.age / r.dur;
    const e = 1 - (1 - p) ** 2;
    ctx.strokeStyle = `rgba(222, 238, 226, ${(1 - p) * 0.55})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.maxR * e, r.maxR * e * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const d of dfs) drawDragonfly(d, t, now);
  ctx.fillStyle = 'rgba(232, 242, 238, 0.8)';
  for (const s of spray) {
    if (!s.on) continue;
    ctx.fillRect(s.x, s.y, 2, 2);
  }
  if (now * 1000 - readoutAt > 300) {
    readoutAt = now * 1000;
    readoutEl.textContent = MODE_NAMES[dfs[0].mode];
  }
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
  render(simT, now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
