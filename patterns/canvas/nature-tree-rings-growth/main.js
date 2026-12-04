/**
 * Tree-ring growth plate. Rings are written one season at a time from the pith outward; each
 * ring boundary is a closed polyline whose radius is modulated by three harmonics, a small
 * eccentricity and a light-side bias, so the section reads organic rather than circular.
 * Completed rings accumulate on an offscreen canvas and the live frame only draws the ring
 * currently being laid down, plus a breathing bark outline once growth is finished.
 */

const TAU = Math.PI * 2;

// --- Tunables ---------------------------------------------------------------------------------
const RINGS = 46;        // seasons in the section
const GROW = 10.5;       // seconds from pith to bark
const HOLD = 1.6;        // seconds the finished plate rests before it fades
const FADE = 0.7;        // seconds of the fade back to blank paper
const WARMUP = 2.5;      // seconds of growth already done when the page opens
const PTS = 96;          // points sampled along one ring
const FIRST_YEAR = 1878; // label of the innermost ring
const SEED = 9;          // noise seed; a different seed grows a different tree
const PAPER = '#f7f1e2';
const EARLY = 'rgba(124, 96, 60, 0.26)';
const LATE = '#4a3924';
const TIGHT = '#35291a';
const SCAR = '#b04a20';
const INK = '#241c10';
// ---------------------------------------------------------------------------------------------

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry(SEED);
const SCAR_RING = 18 + Math.floor(rnd() * 12);
const rings = [];
for (let i = 0; i < RINGS; i++) {
  const f = i / (RINGS - 1);
  rings.push({
    r: 0.055 + 0.9 * Math.pow(f, 0.88),
    a1: 0.0035 + rnd() * 0.008,
    f1: 2 + Math.floor(rnd() * 2),
    p1: rnd() * TAU,
    a2: 0.0018 + rnd() * 0.0045,
    f2: 5 + Math.floor(rnd() * 4),
    p2: rnd() * TAU,
    ecc: 0.002 + rnd() * 0.005,
    eph: rnd() * TAU,
    south: 0.004 + rnd() * 0.009,
    w: 2.4 + rnd() * 5.2,
    kind: i === SCAR_RING ? 'scar' : rnd() < 0.14 ? 'tight' : 'normal',
  });
}

function ringRadius(ring, th) {
  return (
    ring.r +
    ring.a1 * Math.sin(ring.f1 * th + ring.p1) +
    ring.a2 * Math.sin(ring.f2 * th + ring.p2) +
    ring.ecc * Math.cos(th - ring.eph) +
    ring.south * Math.cos(th - 2.1)
  );
}

const plate = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ringOut = document.querySelector('[data-ring]');
const yearOut = document.querySelector('[data-year]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LOOP = GROW + HOLD + FADE;

let W = 1;
let H = 1;
let R = 1;
let CX = 0;
let CY = 0;
let off = null;
let offCtx = null;
let completed = 0;
let lastCycle = -1;
let lastLabel = '';

function strokeRing(g, ring, a0, a1, breathe) {
  const full = a1 - a0 > TAU - 0.01;
  g.beginPath();
  for (let k = 0; k <= PTS; k++) {
    const th = a0 + (a1 - a0) * (k / PTS);
    const rr = R * (ringRadius(ring, th) + (breathe ? 0.004 * Math.sin(th * 9 + breathe) : 0));
    const x = CX + Math.cos(th) * rr;
    const y = CY + Math.sin(th) * rr;
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  if (full) g.closePath();
  if (ring.kind === 'tight') {
    g.strokeStyle = TIGHT;
    g.lineWidth = 1.1;
    g.stroke();
    return;
  }
  if (ring.kind === 'scar') {
    g.strokeStyle = 'rgba(176, 74, 32, 0.3)';
    g.lineWidth = ring.w * 0.9;
    g.stroke();
    g.strokeStyle = SCAR;
    g.lineWidth = 1.8;
    g.stroke();
    return;
  }
  g.strokeStyle = EARLY;
  g.lineWidth = ring.w;
  g.stroke();
  g.strokeStyle = LATE;
  g.lineWidth = 1.2;
  g.stroke();
}

function pith(g) {
  g.beginPath();
  g.arc(CX, CY, 3.2, 0, TAU);
  g.fillStyle = INK;
  g.fill();
  g.beginPath();
  g.arc(CX, CY, 7.5, 0, TAU);
  g.strokeStyle = 'rgba(74, 57, 36, 0.5)';
  g.lineWidth = 1.4;
  g.stroke();
}

function layout() {
  W = Math.max(1, plate.clientWidth);
  H = Math.max(1, plate.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  offCtx = off.getContext('2d');
  offCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = Math.min(W, H) * 0.5 - 26;
  CX = W / 2;
  CY = H / 2;
  for (let i = 0; i < completed; i++) strokeRing(offCtx, rings[i], 0, TAU, 0);
}

function frame(nowMs) {
  const t = nowMs / 1000 + WARMUP;
  const cycle = Math.floor(t / LOOP);
  const local = t - cycle * LOOP;
  if (cycle !== lastCycle) {
    lastCycle = cycle;
    completed = 0;
    offCtx.clearRect(0, 0, W, H);
  }
  const p = Math.min(1, local / GROW);
  const active = Math.floor(p * RINGS);
  while (completed < active) {
    strokeRing(offCtx, rings[completed], 0, TAU, 0);
    completed++;
  }

  const fade = Math.min(1, Math.max(0, (LOOP - local) / FADE));
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = fade;
  ctx.drawImage(off, 0, 0, W, H);
  pith(ctx);
  if (p < 1) {
    const sweep = Math.max((p * RINGS - active) * TAU, 0.02);
    strokeRing(ctx, rings[active], 0, sweep, 0);
    const th = sweep;
    const rr = R * ringRadius(rings[active], th);
    ctx.beginPath();
    ctx.arc(CX + Math.cos(th) * rr, CY + Math.sin(th) * rr, 2.6, 0, TAU);
    ctx.fillStyle = SCAR;
    ctx.fill();
  } else {
    strokeRing(ctx, rings[RINGS - 1], 0, TAU, local * 1.4);
  }
  ctx.globalAlpha = 1;

  const label = `${String(Math.min(active + 1, RINGS)).padStart(2, '0')} / ${RINGS}`;
  if (label !== lastLabel) {
    lastLabel = label;
    ringOut.textContent = label;
    yearOut.textContent = String(FIRST_YEAR + Math.min(active, RINGS - 1));
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(plate);
layout();
requestAnimationFrame(frame);
