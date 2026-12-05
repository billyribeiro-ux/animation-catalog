/**
 * Forest fire as a cellular automaton. Each cell is dirt, tree, fire, ash or sapling; fire
 * spreads to neighbouring trees with a wind bias to the right, burns down its fuel, glows as
 * dying embers and returns to dirt, where saplings regrow faster near mature trees. The
 * grid is painted once per frame into an ImageData buffer at one pixel per cell and blitted
 * up with smoothing off, so eleven thousand cells cost one draw call. Smoke and embers ride
 * above the fire, and dry lightning restarts the cycle whenever it dies out.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 9;           // css px per cell
const STEP = 0.14;        // seconds per automaton step
const SPREAD = 0.42;      // base chance a burning cell ignites each neighbour per step
const WIND = 2.1;         // rightward spread bias
const FUEL_MIN = 5;       // steps a tree burns
const FUEL_MAX = 9;
const EMBER_STEPS = 30;   // steps ash keeps glowing
const SAPLING_DELAY = 110; // steps bare dirt waits before regrowing
const SAPLING_STEPS = 80;  // steps a sapling needs to mature
const STRIKE_AFTER = 2.2;  // seconds without fire before dry lightning
const WARMUP = 9;          // seconds of fire history when the page opens
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const canopyReadout = document.querySelector('[data-canopy]');
const burningReadout = document.querySelector('[data-burning]');
const cyclesReadout = document.querySelector('[data-cycles]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;
let GW = 0;
let GH = 0;
let state = null;
let aux = null;
let noise = null;
let off = null;
let offCtx = null;
let img = null;

const DIRT = 0;
const TREE = 1;
const FIRE = 2;
const ASH = 3;
const SAPLING = 4;

let simStep = 0;
let simTime = 0;
let quiet = 0;
let cycles = 0;
let acc = 0;
let domAcc = 0;
let burningCount = 0;
let canopyCount = 0;
let bolt = null;

const smoke = [];
for (let i = 0; i < 46; i++) smoke.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, r: 0, age: 0, life: 1, ph: 0 });
let smokeCursor = 0;
let smokeTimer = 0;
const embers = [];
for (let i = 0; i < 30; i++) embers.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, ph: 0 });
let emberCursor = 0;

const samples = new Int32Array(80);
let sampleCount = 0;

function allocate() {
  GW = Math.max(2, Math.ceil(W / CELL));
  GH = Math.max(2, Math.ceil(H / CELL));
  state = new Uint8Array(GW * GH);
  aux = new Uint8Array(GW * GH);
  noise = new Uint8Array(GW * GH);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.floor(Math.random() * 256);
  off = document.createElement('canvas');
  off.width = GW;
  off.height = GH;
  offCtx = off.getContext('2d');
  img = offCtx.createImageData(GW, GH);
}

function plantForest() {
  for (let i = 0; i < state.length; i++) {
    state[i] = noise[i] < 16 ? DIRT : TREE;
    aux[i] = 0;
  }
}

function ignite(i) {
  state[i] = FIRE;
  aux[i] = FUEL_MIN + Math.floor(Math.random() * (FUEL_MAX - FUEL_MIN));
}

function strike() {
  for (let tries = 0; tries < 80; tries++) {
    const i = Math.floor(Math.random() * state.length);
    if (state[i] === TREE) {
      ignite(i);
      cycles++;
      const x = (i % GW) * CELL + CELL / 2;
      const y = Math.floor(i / GW) * CELL;
      const pts = [];
      const steps = 6;
      for (let k = 0; k <= steps; k++) {
        const ky = (y / steps) * k;
        pts.push(x + (k === steps ? 0 : (Math.random() - 0.5) * 26), ky);
      }
      bolt = { pts, born: simTime, x, y };
      return;
    }
  }
}

function step() {
  simStep++;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x;
      const s = state[i];
      if (s === FIRE) {
        if (--aux[i] === 0) {
          state[i] = ASH;
          aux[i] = EMBER_STEPS;
          continue;
        }
        if (x + 1 < GW && state[i + 1] === TREE && Math.random() < SPREAD * WIND) ignite(i + 1);
        if (x > 0 && state[i - 1] === TREE && Math.random() < SPREAD / WIND) ignite(i - 1);
        if (y + 1 < GH && state[i + GW] === TREE && Math.random() < SPREAD * 0.8) ignite(i + GW);
        if (y > 0 && state[i - GW] === TREE && Math.random() < SPREAD * 0.55) ignite(i - GW);
        if (Math.random() < 0.004) {
          const sx = x + 2 + Math.floor(Math.random() * 4);
          const sy = y + ((Math.random() * 5) | 0) - 2;
          if (sx < GW && sy >= 0 && sy < GH && state[sy * GW + sx] === TREE) ignite(sy * GW + sx);
        }
      } else if (s === ASH) {
        if (--aux[i] === 0) {
          state[i] = DIRT;
          aux[i] = Math.min(255, SAPLING_DELAY * (0.5 + Math.random()));
        }
      } else if (s === DIRT) {
        if (aux[i] > 0) {
          aux[i]--;
        } else {
          let n = 0;
          if (x > 0 && state[i - 1] === TREE) n++;
          if (x + 1 < GW && state[i + 1] === TREE) n++;
          if (y > 0 && state[i - GW] === TREE) n++;
          if (y + 1 < GH && state[i + GW] === TREE) n++;
          if (n >= 3 || (n >= 1 && Math.random() < 0.06) || Math.random() < 0.0025) {
            state[i] = SAPLING;
            aux[i] = SAPLING_STEPS;
          }
        }
      } else if (s === SAPLING) {
        if (--aux[i] === 0) state[i] = TREE;
      }
    }
  }
}

function update(dt) {
  simTime += dt;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 24) {
    step();
    acc -= STEP;
    guard++;
  }
  if (burningCount === 0) {
    quiet += dt;
    if (quiet > STRIKE_AFTER) {
      strike();
      quiet = 0;
    }
  } else {
    quiet = 0;
  }
  smokeTimer -= dt;
  if (smokeTimer <= 0 && sampleCount > 0) {
    smokeTimer = 0.09;
    const i = samples[Math.floor(Math.random() * sampleCount)];
    const px = (i % GW) * CELL + CELL / 2;
    const py = Math.floor(i / GW) * CELL;
    const sp = smoke[smokeCursor++ % smoke.length];
    sp.on = true;
    sp.x = px;
    sp.y = py;
    sp.vx = 8 + Math.random() * 10;
    sp.vy = -(16 + Math.random() * 16);
    sp.r = 8 + Math.random() * 10;
    sp.age = 0;
    sp.life = 2.6 + Math.random() * 1.2;
    sp.ph = Math.random() * 6.28;
    if (Math.random() < 0.5) {
      const e = embers[emberCursor++ % embers.length];
      e.on = true;
      e.x = px;
      e.y = py;
      e.vx = (Math.random() - 0.3) * 16;
      e.vy = -(40 + Math.random() * 34);
      e.age = 0;
      e.life = 1.1 + Math.random() * 0.6;
      e.ph = Math.random() * 6.28;
    }
  }
  for (const sp of smoke) {
    if (!sp.on) continue;
    sp.age += dt;
    if (sp.age > sp.life) {
      sp.on = false;
      continue;
    }
    sp.x += (sp.vx + Math.sin(simTime * 1.7 + sp.ph) * 6) * dt;
    sp.y += sp.vy * dt;
    sp.vy -= 2 * dt;
  }
  for (const e of embers) {
    if (!e.on) continue;
    e.age += dt;
    if (e.age > e.life) {
      e.on = false;
      continue;
    }
    e.x += (e.vx + Math.sin(simTime * 3 + e.ph) * 10) * dt;
    e.y += e.vy * dt;
  }
  if (bolt && simTime - bolt.born > 0.9) bolt = null;
}

function makeGlow(size, r, g, b, inner) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${inner})`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${inner * 0.3})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, size, size);
  return c;
}
const puffSprite = makeGlow(64, 168, 172, 178, 0.5);
const boltGlow = makeGlow(64, 235, 242, 255, 0.8);

const GREENS = [[27, 57, 37], [35, 73, 47], [23, 48, 32]];

function paintGrid() {
  const d = img.data;
  burningCount = 0;
  canopyCount = 0;
  sampleCount = 0;
  const total = GW * GH;
  for (let i = 0; i < total; i++) {
    const n = noise[i];
    const s = state[i];
    let r;
    let g;
    let b;
    if (s === DIRT) {
      r = 28 + (n >> 4);
      g = 23 + (n >> 5);
      b = 16 + (n >> 5);
    } else if (s === TREE) {
      canopyCount++;
      const shade = GREENS[n % 3];
      const jitter = (n >> 4) - 8;
      r = shade[0] + jitter;
      g = shade[1] + jitter;
      b = shade[2] + jitter;
    } else if (s === SAPLING) {
      canopyCount++;
      const jitter = (n >> 4) - 8;
      r = 86 + jitter;
      g = 150 + jitter;
      b = 78 + jitter;
    } else if (s === FIRE) {
      burningCount++;
      if (sampleCount < samples.length) samples[sampleCount++] = i;
      const fl = 0.78 + 0.22 * Math.sin(simTime * 13 + n * 0.6);
      const f = aux[i] / FUEL_MAX;
      r = Math.min(255, 236 + 20 * f * fl);
      g = 118 + 92 * f * fl;
      b = 30 + 42 * f;
    } else {
      const fl = 0.7 + 0.3 * Math.sin(simTime * 6 + n * 0.9);
      const e = aux[i] / EMBER_STEPS;
      r = 30 + 62 * e * fl;
      g = 26 + 42 * e;
      b = 22 + 22 * e;
    }
    const p = i * 4;
    d[p] = r;
    d[p + 1] = g;
    d[p + 2] = b;
    d[p + 3] = 255;
  }
  offCtx.putImageData(img, 0, 0);
}

function draw() {
  paintGrid();
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, GW, GH, 0, 0, GW * CELL, GH * CELL);
  ctx.imageSmoothingEnabled = true;

  for (const sp of smoke) {
    if (!sp.on) continue;
    const a = 0.15 * Math.sin(Math.PI * Math.min(1, sp.age / sp.life));
    const s = (sp.r + sp.age * 16) * 2 * unit;
    ctx.globalAlpha = a;
    ctx.drawImage(puffSprite, sp.x - s / 2, sp.y - s / 2, s, s);
  }
  ctx.fillStyle = '#ffd9a0';
  for (const e of embers) {
    if (!e.on) continue;
    ctx.globalAlpha = (1 - e.age / e.life) * 0.85;
    ctx.fillRect(e.x, e.y, 2 * unit, 2 * unit);
  }
  if (bolt) {
    const age = simTime - bolt.born;
    ctx.globalAlpha = (1 - age / 0.9) * 0.9;
    ctx.strokeStyle = '#e8f1ff';
    ctx.lineWidth = 1.6 * unit;
    ctx.beginPath();
    for (let k = 0; k < bolt.pts.length; k += 2) {
      if (k === 0) ctx.moveTo(bolt.pts[k], bolt.pts[k + 1]);
      else ctx.lineTo(bolt.pts[k], bolt.pts[k + 1]);
    }
    ctx.stroke();
    const s = 40 * unit;
    ctx.globalAlpha = (1 - age / 0.9) * 0.8;
    ctx.drawImage(boltGlow, bolt.x - s / 2, bolt.y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;

  domAcc += 1 / 60;
  if (domAcc > 0.25) {
    domAcc = 0;
    canopyReadout.textContent = `${Math.round((canopyCount / (GW * GH)) * 100)}%`;
    burningReadout.textContent = String(burningCount);
    cyclesReadout.textContent = String(cycles);
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  allocate();
  plantForest();
  simStep = 0;
  cycles = 1;
  ignite(Math.floor(GH * 0.5) * GW + Math.floor(GW * 0.34));
  const warmSteps = Math.round(WARMUP / STEP);
  for (let k = 0; k < warmSteps; k++) {
    step();
    if (k === Math.floor(warmSteps / 2)) {
      ignite(Math.floor(GH * 0.4) * GW + Math.floor(GW * 0.62));
      cycles++;
    }
  }
  paintGrid();
}

new ResizeObserver(layout).observe(hero);
layout();
draw();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
