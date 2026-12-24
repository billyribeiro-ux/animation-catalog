/**
 * Prince Rupert's drop — a materials-lab bench drawn in canvas 2D.
 *
 * A tadpole-shaped glass drop is clamped over a catch tray. A tap ram swings in on a fixed
 * period, strikes the head and bounces off — the temper holds. A click sends a pair of
 * pliers to the tail: the stored temper lets go, a chartreuse crack front races tail to
 * head, and at the head the drop bursts into powder that falls and heaps in the tray.
 * Everything is simulated in a fixed 1280x720 design space and scaled to the viewport.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RACE_START = 0.26; // seconds after the pinch before the front leaves the tail
const RACE_TIME = 1.25; // seconds the crack front takes to run tail to head
const PINCH_IN = 0.22; // seconds for the pliers to slide in and close
const BURST_GRAINS = 2400; // powder grains the drop bursts into
const GRAVITY = 1800; // design px per second squared
const TAP_PERIOD = 1.2; // seconds between hammer taps
const HEAP_GAIN = 2.1; // px of heap height added by one landed grain
const RESET_AFTER = 4.0; // seconds after the burst a click resets the bench
// ---------------------------------------------------------------------------------------------

const BURST_AT = RACE_START + RACE_TIME;
const DW = 1280;
const DH = 720;
const HEAD = { x: 858, y: 200, r: 158 };
const TRAY = { x0: 560, x1: 1230, lipTop: 596, floor: 664 };
const BENCH_Y = 668;
const HAM = { px: 534, py: 92, len: 206, rest: -0.45, hit: 0.507 };
const GRAIN_COLORS = ['#c7d3c9', '#93a69b', '#d9ecad', '#57645c', '#e6f4c9'];
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateChip = document.querySelector('[data-chip-state] b');
const tapsChip = document.querySelector('[data-chip-taps] b');
const grainsChip = document.querySelector('[data-chip-grains] b');
const pinchButton = document.querySelector('[data-pinch]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const view = { w: 1, h: 1, u: 1, ox: 0, oy: 0, wall: null, pool: null, glass: null, core: null };

// Seeded, so the fracture pattern is identical on every run.
let seed = 20260407;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

// --- The drop's spine: head junction (t=0) to tail tip (t=1) ----------------------------------
const SPINE_N = 72;
const SPINE = [];
{
  const ctrl = [
    [858, 318, 118],
    [854, 392, 84],
    [846, 456, 54],
    [840, 510, 34],
    [838, 552, 22],
    [838, 586, 11],
  ];
  for (let i = 0; i <= SPINE_N; i++) {
    const t = i / SPINE_N;
    const k = Math.min(Math.floor(t * (ctrl.length - 1)), ctrl.length - 2);
    const u = t * (ctrl.length - 1) - k;
    const s = u * u * (3 - 2 * u);
    const a = ctrl[k];
    const b = ctrl[k + 1];
    SPINE.push({
      x: a[0] + (b[0] - a[0]) * s,
      y: a[1] + (b[1] - a[1]) * s,
      r: a[2] + (b[2] - a[2]) * s,
      px: 0,
      py: 0,
    });
  }
  for (let i = 0; i <= SPINE_N; i++) {
    const a = SPINE[Math.max(0, i - 1)];
    const b = SPINE[Math.min(SPINE_N, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    SPINE[i].px = -dy / d;
    SPINE[i].py = dx / d;
  }
}
const spineAt = (t) => SPINE[Math.round(Math.min(1, Math.max(0, t)) * SPINE_N)];

// Glass outline: the head bulb plus the tapered tail polygon, filled as one union.
const dropPath = new Path2D();
dropPath.arc(HEAD.x, HEAD.y, HEAD.r, 0, Math.PI * 2);
dropPath.moveTo(SPINE[0].x + SPINE[0].px * SPINE[0].r, SPINE[0].y + SPINE[0].py * SPINE[0].r);
for (let i = 1; i <= SPINE_N; i++) {
  const sp = SPINE[i];
  dropPath.lineTo(sp.x + sp.px * sp.r, sp.y + sp.py * sp.r);
}
for (let i = SPINE_N; i >= 0; i--) {
  const sp = SPINE[i];
  dropPath.lineTo(sp.x - sp.px * sp.r, sp.y - sp.py * sp.r);
}
dropPath.closePath();

const EDGE_L = [];
const EDGE_R = [];
const GLOSS = [];
for (let i = 0; i <= SPINE_N; i++) {
  const sp = SPINE[i];
  EDGE_L.push([sp.x + sp.px * (sp.r + 1), sp.y + sp.py * (sp.r + 1)]);
  EDGE_R.push([sp.x - sp.px * (sp.r + 1), sp.y - sp.py * (sp.r + 1)]);
  GLOSS.push([sp.x + sp.px * sp.r * 0.4, sp.y + sp.py * sp.r * 0.4]);
}

// --- Fracture pattern: cracks radiating from the tail tip, plus flakes and branches ------------
const CRACKS = [];
{
  for (let k = 0; k < 11; k++) {
    const phase = rng() * Math.PI * 2;
    const freq = 6 + rng() * 4;
    const amp = 0.34 + rng() * 0.12;
    const pts = [];
    const STEPS = 44;
    for (let j = 0; j <= STEPS; j++) {
      const q = j / STEPS; // 0 at the tip, 1 at the head junction
      const sp = spineAt(1 - q);
      const lat = Math.sin(q * freq + phase) * sp.r * amp * Math.min(1, q * 2.2);
      pts.push({ x: sp.x + sp.px * lat, y: sp.y + sp.py * lat });
    }
    let tot = 0;
    const cum = [0];
    for (let j = 1; j < pts.length; j++) {
      tot += Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
      cum.push(tot);
    }
    for (let j = 0; j < cum.length; j++) cum[j] /= tot;
    const branches = [];
    if (k % 3 === 1) {
      for (const q0 of [0.34, 0.62]) {
        const j0 = Math.round(q0 * STEPS);
        const side = k % 2 === 0 ? 1 : -1;
        const bpts = [{ x: pts[j0].x, y: pts[j0].y }];
        for (let b = 1; b <= 4; b++) {
          const sp = spineAt(1 - Math.min(0.97, q0 + b * 0.03));
          const off = side * (7 + b * 7);
          bpts.push({ x: sp.x + sp.px * off + (rng() * 2 - 1) * 3, y: sp.y + sp.py * off + (rng() * 2 - 1) * 3 });
        }
        branches.push({ pts: bpts, at: cum[j0] });
      }
    }
    CRACKS.push({ pts, cum, branches });
  }
}
const SHARDS = [];
for (let i = 0; i < 30; i++) {
  SHARDS.push({
    t: 0.22 + rng() * 0.72,
    side: rng() > 0.5 ? 1 : -1,
    size: 4 + rng() * 5,
    rot: rng() * Math.PI,
    vr: (rng() * 2 - 1) * 3,
  });
}
const BINS = 170;
const BIN_W = (TRAY.x1 - 12 - (TRAY.x0 + 12)) / BINS;
const heap = new Float32Array(BINS);
const heapJitter = [];
for (let i = 0; i < BINS; i++) heapJitter.push((rng() * 2 - 1) * 2.2);
const SPARKS = [];
for (let i = 0; i < 42; i++) SPARKS.push(Math.floor(rng() * BINS));
const binAt = (x) => Math.max(0, Math.min(BINS - 1, Math.floor((x - (TRAY.x0 + 12)) / BIN_W)));

// --- Pre-rendered chartreuse glow sprite (never a gradient inside the frame loop) -------------
const glowSprite = document.createElement('canvas');
glowSprite.width = glowSprite.height = 96;
{
  const g = glowSprite.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 2, 48, 48, 46);
  rg.addColorStop(0, 'rgba(214, 255, 79, 0.9)');
  rg.addColorStop(0.4, 'rgba(214, 255, 79, 0.28)');
  rg.addColorStop(1, 'rgba(214, 255, 79, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
}
const blitGlow = (x, y, size, alpha) => {
  ctx.globalAlpha = alpha;
  ctx.drawImage(glowSprite, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = 1;
};

// --- State -------------------------------------------------------------------------------------
let tAll = 0; // ambient clock, seconds
let tRun = null; // seconds since the pinch; null while the drop is intact
let spawned = false;
let taps = 0;
let lastTapPhase = -1;
let tapFlash = -1; // seconds since the last hammer contact
let burstFlash = -1; // seconds since the burst
let grains = [];
let chunks = [];
let landed = 0;

function reset() {
  tRun = null;
  spawned = false;
  grains = [];
  chunks = [];
  landed = 0;
  heap.fill(0);
  tapFlash = -1;
  burstFlash = -1;
}

function spawnBurst() {
  const groups = GRAIN_COLORS.map(() => []);
  for (let i = 0; i < BURST_GRAINS; i++) {
    let t = 0.5;
    for (let tries = 0; tries < 8; tries++) {
      const cand = rng();
      if (rng() <= spineAt(cand).r / 118) {
        t = cand;
        break;
      }
    }
    const sp = spineAt(t);
    const off = (rng() * 2 - 1) * sp.r * 0.85;
    const x = sp.x + sp.px * off;
    const y = sp.y + sp.py * off;
    const dx = x - HEAD.x;
    const dy = y - HEAD.y;
    const dl = Math.hypot(dx, dy) || 1;
    const kick = 90 + rng() * 330;
    const roll = Math.floor(rng() * 10);
    const ci = roll < 3 ? 0 : roll < 6 ? 1 : roll < 7 ? 2 : roll < 9 ? 3 : 4;
    groups[ci].push({
      x,
      y,
      vx: (dx / dl) * kick * 0.8 + (rng() * 2 - 1) * 60,
      vy: (dy / dl) * kick * 0.35 + 380 + rng() * 240,
      s: 1.4 + rng() * 1.8,
      alive: true,
    });
  }
  grains = groups;
  chunks = [];
  for (let i = 0; i < 12; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = rng() * 110;
    chunks.push({
      x: HEAD.x + Math.cos(ang) * rad,
      y: HEAD.y + Math.sin(ang) * rad,
      vx: Math.cos(ang) * (240 + rng() * 320),
      vy: Math.sin(ang) * 120 + 360 + rng() * 220,
      r: rng() * Math.PI,
      rv: (rng() * 2 - 1) * 9,
      s: 5 + rng() * 5,
      alive: true,
    });
  }
  burstFlash = 0;
}

function hammerAngle() {
  if (tRun !== null) return HAM.rest; // the ram stands down once the tail is pinched
  const c = tAll % TAP_PERIOD;
  if (c < 0.1) {
    const u = c / 0.1;
    return HAM.rest + (HAM.hit - HAM.rest) * u * u;
  }
  if (c < 0.45) return HAM.hit;
  const tau = c - 0.45;
  return HAM.rest + (HAM.hit - HAM.rest) * Math.exp(-3.2 * tau) * Math.cos(9 * tau);
}

function update(dt) {
  tAll += dt;
  if (tRun === null) {
    const c = tAll % TAP_PERIOD;
    if (lastTapPhase >= 0 && lastTapPhase < 0.1 && c >= 0.1) {
      taps++;
      tapFlash = 0;
    }
    lastTapPhase = c;
  }
  if (tRun !== null) {
    tRun += dt;
    if (!spawned && tRun >= BURST_AT) {
      spawned = true;
      spawnBurst();
    }
  }
  if (tapFlash >= 0) {
    tapFlash += dt;
    if (tapFlash > 0.34) tapFlash = -1;
  }
  if (burstFlash >= 0) {
    burstFlash += dt;
    if (burstFlash > 0.55) burstFlash = -1;
  }

  // Fixed sub-steps, so a slow gate frame still lands every grain on time.
  const sub = Math.max(1, Math.min(4, Math.ceil(dt / 0.018)));
  const h = dt / sub;
  for (let step = 0; step < sub; step++) {
    for (const group of grains) {
      for (const g of group) {
        if (!g.alive) continue;
        g.vy += GRAVITY * h;
        g.x += g.vx * h;
        g.y += g.vy * h;
        if (g.x < TRAY.x0 + 14) {
          g.x = TRAY.x0 + 14;
          g.vx = Math.abs(g.vx) * 0.35;
        } else if (g.x > TRAY.x1 - 14) {
          g.x = TRAY.x1 - 14;
          g.vx = -Math.abs(g.vx) * 0.35;
        }
        const bin = binAt(g.x);
        if (g.y >= TRAY.floor - heap[bin]) {
          heap[bin] = Math.min(150, heap[bin] + HEAP_GAIN);
          g.alive = false;
          landed++;
        }
      }
    }
    for (const c of chunks) {
      if (!c.alive) continue;
      c.vy += GRAVITY * h;
      c.x += c.vx * h;
      c.y += c.vy * h;
      c.r += c.rv * h;
      const bin = binAt(c.x);
      if (c.y >= TRAY.floor - heap[bin] - 4) {
        heap[bin] = Math.min(150, heap[bin] + HEAP_GAIN * 3);
        c.alive = false;
      }
    }
  }

  let state = 'TEMPER LOCKED';
  if (tRun !== null) state = tRun < PINCH_IN ? 'PINCHING' : tRun < BURST_AT ? 'FRACTURING' : 'POWDER';
  stateChip.textContent = state;
  tapsChip.textContent = String(taps).padStart(2, '0');
  grainsChip.textContent = tRun !== null && tRun >= BURST_AT ? String(landed) : '—';
}

// --- Drawing -----------------------------------------------------------------------------------
function drawBench() {
  ctx.fillStyle = '#14171c';
  ctx.fillRect(-300, BENCH_Y, DW + 600, DH - BENCH_Y + 300);
  ctx.fillStyle = '#3b434d';
  ctx.fillRect(-300, BENCH_Y, DW + 600, 2);
}

function drawTray() {
  // interior shadow
  ctx.fillStyle = '#0e1116';
  ctx.fillRect(TRAY.x0 + 12, TRAY.lipTop, TRAY.x1 - TRAY.x0 - 24, TRAY.floor - TRAY.lipTop);
  // walls and floor
  ctx.fillStyle = '#454c56';
  ctx.fillRect(TRAY.x0, TRAY.lipTop, 12, BENCH_Y - TRAY.lipTop + 8);
  ctx.fillRect(TRAY.x1 - 12, TRAY.lipTop, 12, BENCH_Y - TRAY.lipTop + 8);
  ctx.fillRect(TRAY.x0, TRAY.floor, TRAY.x1 - TRAY.x0, 12);
  // lip highlights
  ctx.fillStyle = '#8b939e';
  ctx.fillRect(TRAY.x0, TRAY.lipTop, 12, 4);
  ctx.fillRect(TRAY.x1 - 12, TRAY.lipTop, 12, 4);
  ctx.fillRect(TRAY.x0, TRAY.floor, TRAY.x1 - TRAY.x0, 3);
}

function drawHeap() {
  let i0 = -1;
  let i1 = -1;
  for (let i = 0; i < BINS; i++) {
    if (heap[i] > 1) {
      if (i0 < 0) i0 = i;
      i1 = i;
    }
  }
  if (i0 < 0) return;
  const bx = (i) => TRAY.x0 + 12 + (i + 0.5) * BIN_W;
  const hy = (i) => {
    const a = heap[Math.max(0, i - 1)];
    const b = heap[i];
    const c = heap[Math.min(BINS - 1, i + 1)];
    return Math.max(1, (a + b * 2 + c) / 4 + heapJitter[i]);
  };
  ctx.beginPath();
  ctx.moveTo(bx(i0), TRAY.floor);
  for (let i = i0; i <= i1; i++) ctx.lineTo(bx(i), TRAY.floor - hy(i));
  ctx.lineTo(bx(i1), TRAY.floor);
  ctx.closePath();
  ctx.fillStyle = '#4d5a50';
  ctx.fill();
  ctx.beginPath();
  for (let i = i0; i <= i1; i++) {
    const y = TRAY.floor - hy(i);
    if (i === i0) ctx.moveTo(bx(i), y);
    else ctx.lineTo(bx(i), y);
  }
  ctx.strokeStyle = 'rgba(205, 228, 186, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(214, 255, 79, 0.55)';
  for (const bin of SPARKS) {
    if (heap[bin] > 5) ctx.fillRect(bx(bin) - 1, TRAY.floor - hy(bin) - 3, 2, 2);
  }
}

function drawGantry() {
  // mounting post and pivot
  ctx.fillStyle = '#2b313a';
  ctx.fillRect(520, 56, 16, BENCH_Y - 56);
  ctx.fillStyle = '#3e454f';
  ctx.fillRect(514, 56, 28, 6);
  ctx.fillRect(536, HAM.py - 6, 24, 12);
  const th = hammerAngle();
  const ex = HAM.px + Math.cos(th) * HAM.len;
  const ey = HAM.py + Math.sin(th) * HAM.len;
  ctx.strokeStyle = '#565d68';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(HAM.px, HAM.py);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  // hammer block with a chartreuse face
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(th);
  ctx.fillStyle = '#6a727c';
  ctx.fillRect(-16, 0, 32, 46);
  ctx.fillStyle = '#d6ff4f';
  ctx.fillRect(-16, 39, 32, 7);
  ctx.restore();
  ctx.fillStyle = '#4a5058';
  ctx.beginPath();
  ctx.arc(HAM.px, HAM.py, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b939e';
  ctx.beginPath();
  ctx.arc(HAM.px, HAM.py, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawClamp() {
  ctx.fillStyle = '#3a414b';
  ctx.fillRect(852, -60, 12, 106);
}

function drawCollar() {
  ctx.fillStyle = '#313842';
  ctx.beginPath();
  ctx.roundRect(806, 44, 104, 42, 9);
  ctx.fill();
  ctx.strokeStyle = '#5d6672';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#767f8b';
  for (const bx of [826, 890]) {
    ctx.beginPath();
    ctx.arc(bx, 65, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#232932';
  ctx.fillRect(812, 82, 92, 8);
}

function drawGlass() {
  ctx.save();
  ctx.fillStyle = view.glass;
  ctx.fill(dropPath);
  ctx.clip(dropPath);
  ctx.fillStyle = view.core;
  ctx.fillRect(640, 10, 440, 620);
  // stored temper, faintly visible as internal stress bands
  const breathe = 0.8 + 0.2 * Math.sin(tAll * 1.1);
  ctx.strokeStyle = `rgba(214, 255, 79, ${0.08 * breathe})`;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, 66, -2.2, -0.6);
  ctx.stroke();
  ctx.strokeStyle = `rgba(214, 255, 79, ${0.055 * breathe})`;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, 104, -2.4, -0.4);
  ctx.stroke();
  ctx.strokeStyle = `rgba(214, 255, 79, ${0.1 * breathe})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = Math.floor(SPINE_N * 0.1); i <= Math.floor(SPINE_N * 0.8); i++) {
    const sp = SPINE[i];
    if (i === Math.floor(SPINE_N * 0.1)) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  }
  ctx.stroke();
  ctx.restore();

  // glossy highlights and rim light
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.7)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, 118, -2.35, -1.55);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, 128, -1.38, -1.14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214, 232, 244, 0.22)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, 134, 0.7, 1.35);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.18)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, 148, -2.05, -1.0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214, 255, 79, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, HEAD.r - 1.5, 2.0, 3.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226, 238, 250, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, HEAD.r - 1.5, -1.2, -0.4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 230, 242, 0.3)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  EDGE_L.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214, 255, 79, 0.32)';
  ctx.beginPath();
  EDGE_R.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(235, 244, 252, 0.35)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  GLOSS.forEach((p, i) => {
    if (i < Math.floor(SPINE_N * 0.12) || i > Math.floor(SPINE_N * 0.78)) return;
    if (i === Math.floor(SPINE_N * 0.12)) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.stroke();
}

function drawCracks() {
  const f = tRun === null ? 0 : Math.min(1, Math.max(0, (tRun - RACE_START) / RACE_TIME));
  if (f <= 0) return;
  const t0 = 1 - f;

  // glass behind the front has let go: darken it
  ctx.save();
  ctx.clip(dropPath);
  ctx.beginPath();
  const from = Math.round(t0 * SPINE_N);
  for (let i = from; i <= SPINE_N; i++) {
    const sp = SPINE[i];
    const x = sp.x + sp.px * sp.r * 1.05;
    const y = sp.y + sp.py * sp.r * 1.05;
    if (i === from) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = SPINE_N; i >= from; i--) {
    const sp = SPINE[i];
    ctx.lineTo(sp.x - sp.px * sp.r * 1.05, sp.y - sp.py * sp.r * 1.05);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(7, 9, 7, 0.62)';
  ctx.fill();

  // flakes lifting behind the front
  for (const sh of SHARDS) {
    if (sh.t < t0) continue;
    const sp = spineAt(sh.t);
    const disp = (sh.t - t0) * 14;
    const x = sp.x + sp.px * sh.side * (sp.r * 0.5 + disp);
    const y = sp.y + sp.py * sh.side * (sp.r * 0.5 + disp);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sh.rot + f * sh.vr);
    ctx.beginPath();
    ctx.moveTo(-sh.size * 0.5, -sh.size * 0.4);
    ctx.lineTo(sh.size * 0.6, -sh.size * 0.2);
    ctx.lineTo(0, sh.size * 0.6);
    ctx.closePath();
    ctx.fillStyle = '#141b16';
    ctx.fill();
    ctx.strokeStyle = 'rgba(214, 255, 79, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // the cracks themselves
  for (const cr of CRACKS) {
    ctx.beginPath();
    ctx.moveTo(cr.pts[0].x, cr.pts[0].y);
    let drawn = 1;
    for (let i = 1; i < cr.pts.length; i++) {
      if (cr.cum[i] <= f) {
        ctx.lineTo(cr.pts[i].x, cr.pts[i].y);
        drawn = i + 1;
      } else {
        const u = (f - cr.cum[i - 1]) / (cr.cum[i] - cr.cum[i - 1] || 1);
        if (u > 0) {
          ctx.lineTo(cr.pts[i - 1].x + (cr.pts[i].x - cr.pts[i - 1].x) * u, cr.pts[i - 1].y + (cr.pts[i].y - cr.pts[i - 1].y) * u);
          drawn = i + 1;
        }
        break;
      }
    }
    if (drawn > 1) {
      ctx.strokeStyle = 'rgba(214, 255, 79, 0.35)';
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(234, 255, 180, 0.95)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    for (const br of cr.branches) {
      if (f < br.at) continue;
      ctx.beginPath();
      br.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(234, 255, 180, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.restore();

  // the front itself, glowing where the glass is letting go
  const sp = spineAt(t0);
  blitGlow(sp.x, sp.y, 140, 0.85);
  ctx.fillStyle = '#f4ffd6';
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawHammerFlash() {
  if (tapFlash < 0) return;
  const u = tapFlash / 0.34;
  const cx = HAM.px + Math.cos(HAM.hit) * HAM.len;
  const cy = HAM.py + Math.sin(HAM.hit) * HAM.len;
  blitGlow(cx, cy, 76, (1 - u) * 0.8);
  ctx.strokeStyle = `rgba(214, 255, 79, ${(1 - u) * 0.8})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 9 + u * 130, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBurstFlash() {
  if (burstFlash < 0) return;
  const u = burstFlash / 0.55;
  blitGlow(HEAD.x, HEAD.y, 240 + u * 520, (1 - u) * 0.9);
  ctx.strokeStyle = `rgba(242, 255, 208, ${(1 - u) * 0.9})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(HEAD.x, HEAD.y, 24 + u * 560, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPliers() {
  if (tRun === null) return;
  let slide = 0; // 0 = at the tip, 1 = fully withdrawn to the right
  let gap = 26;
  if (tRun < PINCH_IN) {
    const e = 1 - (1 - tRun / PINCH_IN) ** 3;
    slide = 1 - e;
    gap = 26 - 22 * Math.max(0, (e - 0.55) / 0.45);
  } else if (tRun < BURST_AT + 0.25) {
    gap = 4;
  } else if (tRun < BURST_AT + 0.75) {
    gap = 4;
    slide = (tRun - BURST_AT - 0.25) / 0.5;
  } else {
    return;
  }
  const tip = spineAt(1);
  const jx = tip.x + slide * 130;
  const jy = tip.y;
  // jaws
  ctx.strokeStyle = '#d6ff4f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(jx - 30, jy - 26 - gap);
  ctx.quadraticCurveTo(jx + 2, jy - 20 - gap * 0.5, jx + 4, jy - 6 - gap * 0.25);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(jx - 30, jy + 26 + gap);
  ctx.quadraticCurveTo(jx + 2, jy + 20 + gap * 0.5, jx + 4, jy + 6 + gap * 0.25);
  ctx.stroke();
  // handles to a pivot at the upper right
  ctx.strokeStyle = '#6f7681';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(jx + 2, jy - 12 - gap * 0.3);
  ctx.lineTo(jx + 96, jy - 62);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(jx + 2, jy + 12 + gap * 0.3);
  ctx.lineTo(jx + 96, jy - 52);
  ctx.stroke();
  ctx.fillStyle = '#d6ff4f';
  ctx.beginPath();
  ctx.arc(jx + 96, jy - 57, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGrains() {
  for (let ci = 0; ci < grains.length; ci++) {
    const group = grains[ci];
    if (!group.length) continue;
    ctx.fillStyle = GRAIN_COLORS[ci];
    for (const g of group) {
      if (!g.alive) continue;
      ctx.fillRect(g.x - g.s / 2, g.y - g.s / 2, g.s, g.s);
    }
  }
  ctx.fillStyle = '#39423b';
  for (const c of chunks) {
    if (!c.alive) continue;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.r);
    ctx.beginPath();
    ctx.moveTo(-c.s * 0.5, -c.s * 0.4);
    ctx.lineTo(c.s * 0.6, -c.s * 0.2);
    ctx.lineTo(0, c.s * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(214, 255, 79, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawLabels() {
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(148, 156, 166, 0.75)';
  ctx.textAlign = 'center';
  ctx.fillText('CATCH TRAY', 895, 700);
  ctx.fillText('TAP RAM', 528, 700);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(140, 150, 160, 0.55)';
  ctx.fillText('SPECIMEN 07 · SODIUM GLASS · QUENCHED', 1244, 58);
  ctx.textAlign = 'left';
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#0b0d10';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(DPR * view.u, 0, 0, DPR * view.u, DPR * view.ox, DPR * view.oy);
  ctx.fillStyle = view.wall;
  ctx.fillRect(-400, -400, DW + 800, DH + 800);
  ctx.fillStyle = view.pool;
  ctx.fillRect(-400, -400, DW + 800, DH + 800);
  drawBench();
  drawTray();
  drawHeap();
  drawGantry();
  drawClamp();
  const dropGone = tRun !== null && tRun >= BURST_AT;
  if (!dropGone) {
    drawGlass();
    drawCracks();
  }
  drawCollar();
  drawHammerFlash();
  drawPliers();
  drawGrains();
  drawBurstFlash();
  drawLabels();
}

// --- Layout and loop ---------------------------------------------------------------------------
function layout() {
  const w = Math.max(320, hero.clientWidth);
  const h = Math.max(240, hero.clientHeight);
  const u = Math.min(w / DW, h / DH);
  view.w = w;
  view.h = h;
  view.u = u;
  view.ox = (w - DW * u) / 2;
  view.oy = (h - DH * u) / 2;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  view.wall = ctx.createLinearGradient(0, -120, 0, DH + 120);
  view.wall.addColorStop(0, '#0b0d10');
  view.wall.addColorStop(1, '#13161c');
  view.pool = ctx.createRadialGradient(858, 250, 40, 858, 250, 520);
  view.pool.addColorStop(0, 'rgba(150, 162, 176, 0.12)');
  view.pool.addColorStop(1, 'rgba(150, 162, 176, 0)');
  view.glass = ctx.createLinearGradient(700, 42, 1016, 360);
  view.glass.addColorStop(0, '#4e5b68');
  view.glass.addColorStop(0.42, '#2b3540');
  view.glass.addColorStop(1, '#171c24');
  view.core = ctx.createRadialGradient(900, 262, 30, 900, 262, 210);
  view.core.addColorStop(0, 'rgba(8, 12, 16, 0.5)');
  view.core.addColorStop(1, 'rgba(8, 12, 16, 0)');
}

const onPinch = () => {
  if (tRun === null) tRun = 0;
  else if (tRun > BURST_AT + RESET_AFTER) reset();
};
pinchButton.addEventListener('click', onPinch);
canvas.addEventListener('click', onPinch);

new ResizeObserver(layout).observe(hero);
layout();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
