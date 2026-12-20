/**
 * Patterned ground — sorted circles and sorted stripes, drawn as a six-winter timelapse.
 *
 * Every frame is a pure function of the clock. Stones start lone across the fine soil; each
 * freeze grows a lens of ice under every unsettled stone and heaves it outward, each thaw
 * melts the lens and lets the stone slip a little farther, and winter by winter the scatter
 * closes into rings around bare silt centres — hexagonal cells that share their stone
 * margins side by side. Where the ground falls away the same cells are stretched downhill,
 * so the rings read as stripes. A snow wash closes the loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLES = 6;          // winters in the timelapse
const FREEZE = 1.56;       // seconds of freeze per winter: lenses grow, stones heave outward
const THAW = 1.04;         // seconds of thaw per winter: lenses melt, stones slip
const HOLD = 3.7;          // seconds the sorted ground rests before the loop turns over
const FADE = 0.9;          // seconds of the snow wash that closes the loop
const PITCH = 208;         // design px between neighbouring ring centres
const STONE_DENSITY = 1.9; // stones per 1000 design px^2
const HEAVE_SWELL = 0.18;  // how much a stone swells at full frost heave
const SEED = 20261219;     // deterministic scatter
// ---------------------------------------------------------------------------------------------

const CYCLE = FREEZE + THAW;
const ACTIVE = CYCLES * CYCLE;
const LOOP = ACTIVE + HOLD + FADE;

const TONES = ['#626d77', '#7a848d', '#99a3ab'];
const LENS_OUT = 'rgba(226, 240, 246, 0.42)';
const LENS_CORE = 'rgba(244, 250, 253, 0.95)';
const SHADOW = 'rgba(66, 53, 33, 0.2)';
const MOSS_RGB = '150, 165, 116';
const MOSS_ALPHA = [0.1, 0.22, 0.36, 0.5];

const TAU = Math.PI * 2;
const smoothstep = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const easeInOutSine = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sorting progress across the winters: the freeze carries 60% of a year's outward push and
// the thaw the rest, so stones are mid-journey at almost any captured moment.
function rawAt(t) {
  const k = Math.min(CYCLES - 1, Math.floor(t / CYCLE));
  const l = (t - k * CYCLE) / CYCLE;
  const fz = FREEZE / CYCLE;
  let f;
  if (l < fz) {
    const p = l / fz;
    f = 0.6 * p * p;
  } else {
    const th = clamp01((l - fz) / (1 - fz));
    f = 0.6 + 0.4 * (1 - (1 - th) * (1 - th));
  }
  return (k + f) / CYCLES;
}

// Frost heave inside one winter: lenses build through the freeze, hold at full heave, then
// melt away over the first part of the thaw.
function heaveAt(t) {
  const k = Math.min(CYCLES - 1, Math.floor(t / CYCLE));
  const l = (t - k * CYCLE) / CYCLE;
  const fz = FREEZE / CYCLE;
  if (l < fz) {
    const p = l / fz;
    return p < 0.72 ? smoothstep(p / 0.72) : 1;
  }
  const th = (l - fz) / (1 - fz);
  return th < 0.45 ? 1 - smoothstep(th / 0.45) : 0;
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elWinter = document.querySelector('[data-winter]');
const elPhase = document.querySelector('[data-phase]');
const elSorted = document.querySelector('[data-sorted]');

let w = 1;
let h = 1;
let dpr = 1;
let u = 1;
let bg = null;
let cells = [];
let stones = [];
let cellSum = null;
let cellCnt = null;
let cellDx = null;
let cellDy = null;

// The ground is a field of pointy-top hexagonal cells. The display warp stretches every
// cell downhill below the transition line; that stretch is what turns rings into stripes.
function ytAt(x) {
  return h * 0.4 + h * 0.045 * Math.sin((x / w) * 4.6 + 1.3);
}

const W = { x: 0, y: 0 };
const vgX = new Float64Array(6);
const vgY = new Float64Array(6);
const paX = new Float64Array(6);
const paY = new Float64Array(6);
const pbX = new Float64Array(6);
const pbY = new Float64Array(6);
const pcX = new Float64Array(6);
const pcY = new Float64Array(6);
const fract = (v) => v - Math.floor(v);
function warp(x, y, g) {
  const yt = ytAt(x);
  const s = smoothstep(clamp01((y - yt) / (h * 0.45)));
  const sy = 1 + 1.35 * s * g;
  const sx = 1 - 0.34 * s * g;
  W.y = yt + (y - yt) * sy;
  W.x = w * 0.5 + (x - w * 0.5) * sx;
}

// Radius of a pointy-top hexagon at angle theta from its centre.
function hexRadius(theta, apothem) {
  const step = Math.PI / 3;
  const d = theta - Math.round(theta / step) * step;
  return apothem / Math.cos(d);
}

function build() {
  const rnd = mulberry32(SEED);
  const pitch = PITCH * u;
  const sHex = pitch / Math.sqrt(3);
  const apothem = pitch / 2;
  const pitchY = 1.5 * sHex;
  cells = [];
  const cols = Math.ceil((w * 1.7) / pitch) + 1;
  for (let r = 0; ; r++) {
    const gy = -pitchY * 0.4 + r * pitchY;
    if (gy > h * 0.74) break;
    for (let c = 0; c < cols; c++) {
      const gx = -w * 0.35 + c * pitch + (r % 2 ? pitch / 2 : 0);
      cells.push({ x: gx, y: gy });
    }
  }
  const nCells = cells.length;
  cellSum = new Float32Array(nCells);
  cellCnt = new Float32Array(nCells);
  cellDx = new Float32Array(nCells);
  cellDy = new Float32Array(nCells);

  stones = [];
  const n = Math.max(420, Math.round((STONE_DENSITY * w * h) / 1000));
  for (let i = 0; i < n; i++) {
    const sx = -w * 0.36 + rnd() * w * 1.72;
    const sy = -h * 0.08 + rnd() * h * 0.84;
    let best = 0;
    let bd = Infinity;
    for (let ci = 0; ci < nCells; ci++) {
      const dx = sx - cells[ci].x;
      const dy = (sy - cells[ci].y) * 1.15;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = ci;
      }
    }
    const cell = cells[best];
    const theta = Math.atan2(sy - cell.y, sx - cell.x) + (rnd() - 0.5) * 0.16;
    const r0 = hexRadius(theta, apothem) * (0.96 + rnd() * 0.1);
    const size = 3.6 * u * (0.75 + rnd() * 0.55);
    const tone = rnd() < 0.42 ? 0 : rnd() < 0.6 ? 1 : 2;
    const verts = new Float32Array(10);
    for (let v = 0; v < 5; v++) {
      const a = (v * TAU) / 5 + (rnd() - 0.5) * 0.5;
      const rr = size * (0.85 + rnd() * 0.45);
      verts[v * 2] = Math.cos(a) * rr;
      verts[v * 2 + 1] = Math.sin(a) * rr;
    }
    stones.push({
      sx,
      sy,
      tx: cell.x + Math.cos(theta) * r0,
      ty: cell.y + Math.sin(theta) * r0,
      size,
      tone,
      cell: best,
      lag: Math.pow(rnd(), 1.4) * 0.38,
      rot: (rnd() - 0.5) * 0.5,
      verts,
    });
  }
  paintBg();
}

// Static ground: soil gradient, terracetted contours, speckle and a soft vignette, painted
// once so the frame loop only blits it.
function paintBg() {
  bg = document.createElement('canvas');
  bg.width = Math.max(1, Math.round(w * dpr));
  bg.height = Math.max(1, Math.round(h * dpr));
  const b = bg.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  const grad = b.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#ddd2b4');
  grad.addColorStop(0.45, '#d2c3a1');
  grad.addColorStop(1, '#bcab89');
  b.fillStyle = grad;
  b.fillRect(0, 0, w, h);
  const rnd = mulberry32(SEED ^ 0x9e37);
  b.globalAlpha = 0.05;
  for (let i = 0; i < 10; i++) {
    b.fillStyle = i % 2 ? '#8a7a58' : '#efe6cc';
    b.beginPath();
    b.ellipse(rnd() * w, rnd() * h, (90 + rnd() * 190) * u, (45 + rnd() * 95) * u, rnd() * 3, 0, TAU);
    b.fill();
  }
  b.globalAlpha = 1;
  b.strokeStyle = 'rgba(118, 100, 70, 0.28)';
  b.lineWidth = Math.max(1, 1.1 * u);
  b.beginPath();
  for (let ygc = 30 * u; ygc < h + 30; ygc += 62 * u) {
    for (let x = -20; x <= w + 20; x += 44) {
      const y = ygc + 7 * u * Math.sin(x * 0.006 + ygc * 0.05) + 3.5 * u * Math.sin(x * 0.0161 + ygc * 0.11);
      if (x === -20) b.moveTo(x, y);
      else b.lineTo(x, y);
    }
  }
  b.stroke();
  for (let i = 0; i < 520; i++) {
    b.fillStyle = rnd() < 0.5 ? 'rgba(94, 78, 52, 0.16)' : 'rgba(246, 238, 216, 0.2)';
    b.beginPath();
    b.arc(rnd() * w, rnd() * h, (0.6 + rnd() * 1.1) * u, 0, TAU);
    b.fill();
  }
  const vg = b.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(60, 48, 28, 0)');
  vg.addColorStop(1, 'rgba(60, 48, 28, 0.2)');
  b.fillStyle = vg;
  b.fillRect(0, 0, w, h);
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  u = Math.max(0.55, Math.min(1.5, Math.min(w / 1280, h / 720)));
  build();
}

let lastWinter = '';
let lastPhase = '';
let lastSorted = '';

function render(now) {
  const t = (now / 1000) % LOOP;
  const at = Math.min(t, ACTIVE);
  const raw = rawAt(at);
  const E = Math.pow(raw, 1.35); // most gathering lands in the later winters
  const g = 0.3 + 0.7 * E; // how far the slope has stretched its cells into stripes
  const heave = t < ACTIVE ? heaveAt(at) : 0;

  let winter;
  let phase;
  if (t >= ACTIVE) {
    winter = CYCLES;
    phase = 'SUMMER +11 °C · AT REST';
  } else {
    const k = Math.min(CYCLES - 1, Math.floor(at / CYCLE));
    const l = (at - k * CYCLE) / CYCLE;
    winter = k + 1;
    phase = l < FREEZE / CYCLE ? `FREEZE \u2212${15 + 2 * k} °C` : `THAW +${3 + k} °C`;
  }
  const winterText = `${String(winter).padStart(2, '0')}/0${CYCLES}`;
  if (winterText !== lastWinter) {
    elWinter.textContent = winterText;
    lastWinter = winterText;
  }
  if (phase !== lastPhase) {
    elPhase.textContent = phase;
    lastPhase = phase;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(bg, 0, 0, w, h);

  for (let ci = 0; ci < cells.length; ci++) {
    warp(cells[ci].x, cells[ci].y, g);
    cellDx[ci] = W.x;
    cellDy[ci] = W.y;
    cellSum[ci] = 0;
    cellCnt[ci] = 0;
  }

  const shadowP = new Path2D();
  const lensOutP = new Path2D();
  const lensCoreP = new Path2D();
  const toneP = [new Path2D(), new Path2D(), new Path2D()];
  let eiSum = 0;

  for (let i = 0; i < stones.length; i++) {
    const st = stones[i];
    const pr = (E - st.lag) / (1 - st.lag);
    const ei = pr <= 0 ? 0 : pr >= 1 ? 1 : easeInOutSine(pr);
    eiSum += ei;
    cellSum[st.cell] += ei;
    cellCnt[st.cell] += 1;
    const gx = st.sx + (st.tx - st.sx) * ei;
    const gy = st.sy + (st.ty - st.sy) * ei;
    warp(gx, gy, g);
    const he = heave * (0.3 + 0.7 * (1 - ei));
    const scl = 1 + he * HEAVE_SWELL;
    const cdx = W.x - cellDx[st.cell];
    const cdy = W.y - cellDy[st.cell];
    const cl = Math.hypot(cdx, cdy);
    const nx = cl > 0.001 ? cdx / cl : 0;
    const ny = cl > 0.001 ? cdy / cl : 0;
    const px = W.x + nx * he * 3.4 * u;
    const py = W.y + ny * he * 3.4 * u - he * 1.6 * u;
    if (px < -60 || px > w + 60 || py < -70 || py > h + 50) continue;

    const shR = st.size * 1.15 * scl;
    const shx = px + 1.8 * u + he * 2.4 * u;
    const shy = py + 2.4 * u + he * 2.8 * u;
    shadowP.moveTo(shx + shR, shy);
    shadowP.ellipse(shx, shy, shR, shR * 0.62, st.rot * 0.4, 0, TAU);

    if (he > 0.14) {
      const lr = st.size * (1.7 + 1.7 * he);
      const lx = px + 0.8 * u;
      const ly = py + 3.5 * u + 1.5 * u * he;
      lensOutP.moveTo(lx + lr, ly);
      lensOutP.ellipse(lx, ly, lr, 2.5 * u, st.rot, 0, TAU);
      lensCoreP.moveTo(lx + lr * 0.5, ly);
      lensCoreP.ellipse(lx, ly, lr * 0.5, 1.35 * u, st.rot, 0, TAU);
    }

    const p = toneP[st.tone];
    for (let v = 0; v < 5; v++) {
      const vx = px + st.verts[v * 2] * scl;
      const vy = py + st.verts[v * 2 + 1] * scl;
      if (v === 0) p.moveTo(vx, vy);
      else p.lineTo(vx, vy);
    }
    p.closePath();
  }

  // Bare silt centres: each cell's fine patch deepens as its stones leave the middle. The
  // patch is a rounded, slightly irregular hexagon so the closed cells read as ground, not
  // as tiling.
  const sHex = (PITCH * u) / Math.sqrt(3);
  const mossR = sHex * 0.74;
  const mossP = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  for (let ci = 0; ci < cells.length; ci++) {
    if (!cellCnt[ci]) continue;
    const cp = cellSum[ci] / cellCnt[ci];
    if (cp <= 0.03) continue;
    if (cellDx[ci] < -170 || cellDx[ci] > w + 170 || cellDy[ci] < -170 || cellDy[ci] > h + 170) continue;
    const bucket = Math.min(3, Math.floor(cp * 4));
    const rotJ = (fract(Math.sin(ci * 127.1) * 43758.5453) - 0.5) * 0.14;
    const sclJ = 0.86 + fract(Math.sin(ci * 311.7) * 12543.853) * 0.2;
    const cg = cells[ci];
    for (let k2 = 0; k2 < 6; k2++) {
      const a = Math.PI / 2 + (k2 * Math.PI) / 3 + rotJ;
      vgX[k2] = cg.x + Math.cos(a) * mossR * sclJ;
      vgY[k2] = cg.y + Math.sin(a) * mossR * sclJ;
    }
    for (let k2 = 0; k2 < 6; k2++) {
      const pv = (k2 + 5) % 6;
      const nx = (k2 + 1) % 6;
      warp(vgX[k2] + (vgX[pv] - vgX[k2]) * 0.3, vgY[k2] + (vgY[pv] - vgY[k2]) * 0.3, g);
      paX[k2] = W.x;
      paY[k2] = W.y;
      warp(vgX[k2] + (vgX[nx] - vgX[k2]) * 0.3, vgY[k2] + (vgY[nx] - vgY[k2]) * 0.3, g);
      pbX[k2] = W.x;
      pbY[k2] = W.y;
      warp(vgX[k2], vgY[k2], g);
      pcX[k2] = W.x;
      pcY[k2] = W.y;
    }
    const p = mossP[bucket];
    p.moveTo(paX[0], paY[0]);
    for (let k2 = 0; k2 < 6; k2++) {
      const nk = (k2 + 1) % 6;
      p.quadraticCurveTo(pcX[k2], pcY[k2], pbX[k2], pbY[k2]);
      p.lineTo(paX[nk], paY[nk]);
    }
    p.closePath();
  }

  for (let b2 = 0; b2 < 4; b2++) {
    ctx.fillStyle = `rgba(${MOSS_RGB}, ${MOSS_ALPHA[b2]})`;
    ctx.fill(mossP[b2]);
  }
  ctx.fillStyle = LENS_OUT;
  ctx.fill(lensOutP);
  ctx.fillStyle = LENS_CORE;
  ctx.fill(lensCoreP);
  ctx.fillStyle = SHADOW;
  ctx.fill(shadowP);
  for (let ti = 0; ti < 3; ti++) {
    ctx.fillStyle = TONES[ti];
    ctx.fill(toneP[ti]);
  }

  const pct = Math.min(100, Math.round((eiSum / stones.length) * 100));
  const sortedText = `${String(pct).padStart(2, '0')}%`;
  if (sortedText !== lastSorted) {
    elSorted.textContent = sortedText;
    lastSorted = sortedText;
  }

  if (t > ACTIVE + HOLD) {
    const a = smoothstep(clamp01((t - ACTIVE - HOLD) / FADE)) * 0.96;
    ctx.fillStyle = `rgba(233, 240, 244, ${a.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
if (reduced) render(ACTIVE * 1000 + 400);
else requestAnimationFrame(frame);
