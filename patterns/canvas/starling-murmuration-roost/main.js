/**
 * Starling murmuration at dusk.
 *
 * 1,250 boids linked by a spatial hash grid swirl into tight, pulsing balls over silhouetted
 * trees, pour down into roost slots in the canopy, then burst back up — one nine-second dusk
 * cycle. Physics runs in fixed sub-steps off the wall clock, so the shared gate's slow frames
 * stretch nothing; a third of the birds always stays aloft so the sky is never empty.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 1250;                    // birds in the flock
const KEEP_AIR = 0.3;                  // share of birds that never settle
const NEIGHBOR_R = 30;                 // px, flocking neighbour radius
const CELL = 30;                       // px, spatial hash cell size
const MAX_SPEED = [255, 330, 200, 255]; // per phase: swirl, drop, roost, launch
const MIN_SPEED = 70;                  // px/s, birds never hover in place
const CYCLE = 11;                      // seconds: swirl, drop, roost, launch
const DROP_AT = 6.0;                   // swirl ends, the flock turns for the trees
const ROOST_AT = 7.0;                  // droppers start settling in the canopy
const LAUNCH_AT = 8.0;                 // the burst back into the sky
const H_STEP = 1 / 30;                 // physics sub-step
const DT_CAP = 0.42;                   // longest wall-clock gap simulated per frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const phaseEl = document.querySelector('[data-phase]');
const aloftEl = document.querySelector('[data-aloft]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PHASE_NAMES = ['swirling', 'dropping to roost', 'roosting', 'taking flight'];

let W = 1;
let H = 1;
let bg = null;
let head = null;
let nxt = null;
let gw = 1;
let gh = 1;
const tips = []; // canopy roost points, filled while the trees are drawn

const px = new Float32Array(COUNT);
const py = new Float32Array(COUNT);
const vx = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const dep = new Float32Array(COUNT);    // depth: draw size, line weight
const wphase = new Float32Array(COUNT); // wing-beat phase
const slotX = new Float32Array(COUNT);  // roost point in the canopy
const slotY = new Float32Array(COUNT);
const landed = new Uint8Array(COUNT);
const keepAir = new Uint8Array(COUNT);

let curPhase = 0;
let prevPhase = -1;
let simT = 0;
let readoutAt = -1;

function makeRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function branch(g, rand, x, y, angle, len, width, depth) {
  const x2 = x + Math.cos(angle) * len;
  const y2 = y + Math.sin(angle) * len;
  g.lineWidth = Math.max(1, width);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x2, y2);
  g.stroke();
  if (depth === 0) {
    tips.push(x2, y2);
    return;
  }
  const n = rand() < 0.3 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const dir = n === 2 ? (i === 0 ? -1 : 1) : i - 1;
    const spread = 0.38 + rand() * 0.5;
    branch(g, rand, x2, y2, angle + dir * spread * (0.7 + rand() * 0.6), len * (0.62 + rand() * 0.16), width * 0.62, depth - 1);
  }
}

function renderBackdrop(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR);
  c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const groundY = Math.round(h * 0.9);
  const sky = g.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#191427');
  sky.addColorStop(0.45, '#3a2338');
  sky.addColorStop(0.78, '#7c3f2f');
  sky.addColorStop(1, '#c8763a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, groundY);
  const sun = g.createRadialGradient(w * 0.62, groundY - 6, 0, w * 0.62, groundY - 6, h * 0.5);
  sun.addColorStop(0, 'rgba(255, 196, 120, 0.45)');
  sun.addColorStop(1, 'rgba(255, 196, 120, 0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, groundY);
  const crand = makeRand(23);
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const cy2 = groundY * (0.08 + crand() * 0.55);
    const cx2 = crand() * w;
    const cw = 90 + crand() * 280;
    g.globalAlpha = 0.1 + crand() * 0.08;
    g.strokeStyle = '#1a1020';
    g.lineWidth = 2.5 + crand() * 7;
    g.beginPath();
    g.moveTo(cx2 - cw / 2, cy2);
    g.quadraticCurveTo(cx2, cy2 - 5, cx2 + cw / 2, cy2);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = '#120d09';
  g.fillRect(0, groundY, w, h - groundY);
  tips.length = 0;
  const rand = makeRand(11);
  const n = Math.max(5, Math.round(w / 210));
  g.strokeStyle = '#0e0a07';
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 + (rand() - 0.5) * 0.5) * (w / n);
    branch(g, rand, x, groundY + 4, -Math.PI / 2, h * (0.2 + rand() * 0.14), h * 0.018, 4);
  }
  g.strokeStyle = 'rgba(20, 14, 9, 0.9)';
  g.lineWidth = 1.2;
  for (let i = 0; i < Math.round(w / 14); i++) {
    const x = crand() * w;
    const gh2 = 4 + crand() * 9;
    g.beginPath();
    g.moveTo(x, groundY + 2);
    g.quadraticCurveTo(x + (crand() - 0.5) * 5, groundY - gh2 * 0.6, x + (crand() - 0.5) * 8, groundY - gh2);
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
  gw = Math.max(1, Math.ceil(W / CELL) + 2);
  gh = Math.max(1, Math.ceil(H / CELL) + 2);
  head = new Int32Array(gw * gh);
  nxt = new Int32Array(COUNT);
  bg = renderBackdrop(W, H);
  for (let i = 0; i < COUNT; i++) {
    if (tips.length >= 2) {
      const k = (i * 2) % tips.length;
      slotX[i] = tips[k] + (Math.random() - 0.5) * 16;
      slotY[i] = tips[k + 1] + (Math.random() - 0.5) * 12;
    } else {
      slotX[i] = W / 2;
      slotY[i] = H * 0.86;
    }
    keepAir[i] = i % 10 < 3 ? 1 : 0;
    dep[i] = 0.55 + Math.random() * 0.95;
    wphase[i] = Math.random() * Math.PI * 2;
    px[i] = W * (0.28 + Math.random() * 0.44);
    py[i] = H * (0.16 + Math.random() * 0.38);
    const a = Math.random() * Math.PI * 2;
    vx[i] = Math.cos(a) * 90;
    vy[i] = Math.sin(a) * 90;
    landed[i] = 0;
  }
}

function step(h, t) {
  const tt = t % CYCLE;
  curPhase = tt < DROP_AT ? 0 : tt < ROOST_AT ? 1 : tt < LAUNCH_AT ? 2 : 3;
  if (prevPhase === 2 && curPhase === 3) {
    for (let i = 0; i < COUNT; i++) {
      landed[i] = 0;
      vx[i] += (Math.random() - 0.5) * 240;
      vy[i] -= 260 + Math.random() * 180;
    }
  }
  prevPhase = curPhase;
  let gx, gy, tight, goalW;
  if (curPhase === 0 || curPhase === 3) {
    gx = W * (0.58 + 0.15 * Math.sin(t * 0.21));
    gy = H * (0.3 + 0.06 * Math.sin(t * 0.34 + 1.7));
    tight = 0.9 + 0.6 * Math.sin(t * 0.85);
    goalW = 1.0;
  } else if (curPhase === 1) {
    gx = W * 0.55;
    gy = H * 0.26;
    tight = 1.2;
    goalW = 0.7;
  } else {
    gx = W * 0.55;
    gy = H * 0.24;
    tight = 0.9;
    goalW = 1.0;
  }
  head.fill(-1);
  for (let i = 0; i < COUNT; i++) {
    const cxl = Math.min(gw - 1, Math.max(0, Math.floor(px[i] / CELL) + 1));
    const cyl = Math.min(gh - 1, Math.max(0, Math.floor(py[i] / CELL) + 1));
    const cell = cyl * gw + cxl;
    nxt[i] = head[cell];
    head[cell] = i;
  }
  const r2 = NEIGHBOR_R * NEIGHBOR_R;
  const sepR = 13;
  const sep2 = sepR * sepR;
  const vmax = MAX_SPEED[curPhase];
  for (let i = 0; i < COUNT; i++) {
    if (landed[i]) continue;
    const x = px[i];
    const y = py[i];
    let cnt = 0;
    let sx = 0;
    let sy = 0;
    let svx = 0;
    let svy = 0;
    let fx = 0;
    let fy = 0;
    const bx0 = Math.max(0, Math.floor(x / CELL));
    const bx1 = Math.min(gw - 1, bx0 + 2);
    const by0 = Math.max(0, Math.floor(y / CELL));
    const by1 = Math.min(gh - 1, by0 + 2);
    for (let cy2 = by0; cy2 <= by1; cy2++) {
      const row = cy2 * gw;
      for (let cx2 = bx0; cx2 <= bx1; cx2++) {
        for (let j = head[row + cx2]; j >= 0; j = nxt[j]) {
          if (j === i) continue;
          const dx = px[j] - x;
          const dy = py[j] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 > r2 || d2 < 0.001) continue;
          cnt++;
          sx += px[j];
          sy += py[j];
          svx += vx[j];
          svy += vy[j];
          if (d2 < sep2) {
            const d = Math.sqrt(d2);
            const push = (1 - d / sepR) / d;
            fx -= dx * push;
            fy -= dy * push;
          }
        }
      }
    }
    const wp = wphase[i];
    let ax = Math.sin(t * 1.3 + wp) * 40;
    let ay = Math.cos(t * 1.1 + wp * 1.7) * 34;
    if (cnt > 0) {
      const inv = 1 / cnt;
      ax += (sx * inv - x) * (1.7 * tight) + (svx * inv - vx[i]) * 2.1 + fx * 26;
      ay += (sy * inv - y) * (1.7 * tight) + (svy * inv - vy[i]) * 2.1 + fy * 26;
    }
    let tx = gx;
    let ty = gy;
    if ((curPhase === 1 || curPhase === 2) && !keepAir[i]) {
      tx = slotX[i];
      ty = slotY[i];
    }
    ax += (tx - x) * goalW * 1.6;
    ay += (ty - y) * goalW * 1.6;
    const m = 40;
    if (x < m) ax += (m - x) * 6;
    if (x > W - m) ax -= (x - (W - m)) * 6;
    if (y < m) ay += (m - y) * 6;
    if (y > H * 0.84) ay -= (y - H * 0.84) * 8;
    vx[i] += ax * h;
    vy[i] += ay * h;
    const spd = Math.hypot(vx[i], vy[i]) || 1;
    const cap = Math.min(vmax, Math.max(MIN_SPEED, spd));
    vx[i] = (vx[i] / spd) * cap;
    vy[i] = (vy[i] / spd) * cap;
    px[i] += vx[i] * h;
    py[i] += vy[i] * h;
    if ((curPhase === 1 || curPhase === 2) && !keepAir[i]) {
      const dx = tx - px[i];
      const dy = ty - py[i];
      if (dx * dx + dy * dy < 260) {
        landed[i] = 1;
        px[i] = tx;
        py[i] = ty;
      }
    }
  }
}

function strokeBird(i, flapT) {
  const x = px[i];
  const y = py[i];
  const spd = Math.hypot(vx[i], vy[i]) || 1;
  const dxn = vx[i] / spd;
  const dyn = vy[i] / spd;
  const z = dep[i];
  const len = (4.5 + 3.2 * z) * (0.72 + 0.28 * Math.sin(flapT + wphase[i]));
  ctx.moveTo(x - dxn * len * 0.7, y - dyn * len * 0.7);
  ctx.lineTo(x + dxn * len * 0.45, y + dyn * len * 0.45);
}

function wingTick(i, flapT) {
  const x = px[i];
  const y = py[i];
  const spd = Math.hypot(vx[i], vy[i]) || 1;
  const dxn = vx[i] / spd;
  const dyn = vy[i] / spd;
  const wl = 2.6 * dep[i] * (0.4 + 0.6 * Math.abs(Math.sin(flapT * 1.2 + wphase[i])));
  ctx.moveTo(x - dyn * wl, y + dxn * wl);
  ctx.lineTo(x + dyn * wl, y - dxn * wl);
}

function render(t, now) {
  ctx.drawImage(bg, 0, 0, W, H);
  const flapT = t * 9;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.8)';
  ctx.beginPath();
  for (let i = 0; i < COUNT; i++) {
    if (landed[i] || dep[i] >= 0.98) continue;
    strokeBird(i, flapT);
  }
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(10, 6, 4, 0.98)';
  ctx.beginPath();
  for (let i = 0; i < COUNT; i++) {
    if (landed[i] || dep[i] < 0.98) continue;
    strokeBird(i, flapT);
    if (dep[i] > 1.25) wingTick(i, flapT);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(16, 10, 7, 0.95)';
  for (let i = 0; i < COUNT; i++) {
    if (!landed[i]) continue;
    ctx.fillRect(px[i] - 1.1, py[i] - 1.1, 2.2, 2.2);
  }
  if (now - readoutAt > 240) {
    readoutAt = now;
    let air = 0;
    for (let i = 0; i < COUNT; i++) if (!landed[i]) air++;
    phaseEl.textContent = PHASE_NAMES[curPhase];
    aloftEl.textContent = `${air.toLocaleString('en-US')} aloft`;
  }
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(DT_CAP, (now - last) / 1000);
  last = now;
  let acc = dt;
  while (acc > 1e-4) {
    const h = Math.min(H_STEP, acc);
    simT += h;
    step(h, simT);
    acc -= h;
  }
  render(simT, now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
