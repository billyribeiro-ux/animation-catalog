/**
 * Tesla valve dye flow — a fluidics bench scrubbed by scroll.
 *
 * An acrylic valvular conduit (a Tesla valve: a main duct with a ladder of backward-leaning
 * loop bypasses) stands on a bench, fed by a dye reservoir. Scroll progress is the only
 * clock: the first half of the scroll pumps crimson dye downstream past the loops, the
 * second half reverses the drive — each loop then fills and pools and the conduit chokes.
 * Every frame is a pure function of progress, so the page settles the instant scrolling
 * stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 400; // scroll track height, in viewport heights
const FILL_SPAN = [0.0, 0.42]; // scroll window over which the forward dye fills the duct
const FILL_REACH = 0.93; // how far downstream the forward dye reaches (fraction of duct)
const RETREAT = [0.5, 0.62]; // scroll window over which the forward dye pulls back
const REVERSE = [0.6, 0.96]; // scroll window over which the reversed dye advances upstream
const REV_SPAN = 0.58; // fraction of the duct the reversed dye holds at full choke
const FILAMENT = 0.16; // share of a loop's length a forward pass dyes
const POOLS = [
  [0.82, 0.98],
  [0.7, 0.86],
  [0.58, 0.74],
]; // per-loop pooling windows, inlet-first
// ---------------------------------------------------------------------------------------------

const DW = 1280;
const DH = 720;
const DUCT = { x0: 272, x1: 1150, y: 500 };
const DUCT_LEN = DUCT.x1 - DUCT.x0;
const TANK = { x: 208, y: 545, w: 104, h: 90 };
const BENCH_Y = 640;
const LOOP_AS = [500, 730, 960];
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PALE = '#dfe5e8';
const INNER = '#13151a';
const CRIMSON = '#d7264d';

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeEl = document.querySelector('[data-mode]');
const reachEl = document.querySelector('[data-reach]');
const loopsEl = document.querySelector('[data-loops]');
const resEl = document.querySelector('[data-res]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const view = { w: 1, h: 1, u: 1, ox: 0, oy: 0 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => clamp01((p - a) / (b - a || 1));

// --- Geometry: sample each run of tube into a polyline with cumulative lengths -----------------
function catmullSample(ctrl, n) {
  const pts = [];
  const m = ctrl.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * m;
    const k = Math.min(Math.floor(t), m - 1);
    const u = t - k;
    const p0 = ctrl[Math.max(0, k - 1)];
    const p1 = ctrl[k];
    const p2 = ctrl[k + 1];
    const p3 = ctrl[Math.min(m, k + 2)];
    const x =
      0.5 *
      (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u * u + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u * u * u);
    const y =
      0.5 *
      (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u * u + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u * u * u);
    pts.push([x, y]);
  }
  return pts;
}

function withCum(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, cum, len: cum[cum.length - 1] };
}

function buildLoop(a) {
  const ctrl = [
    [a, 468],
    [a, 410],
    [a - 8, 372],
    [a - 56, 350],
    [a - 102, 374],
    [a - 116, 420],
    [a - 84, 452],
    [a - 16, 462],
    [a + 96, 468],
  ];
  const fwd = withCum(catmullSample(ctrl, 72));
  const rev = withCum(catmullSample([...ctrl].reverse(), 72));
  let low = fwd.pts[0];
  for (const p of fwd.pts) if (p[1] > low[1]) low = p;
  return { a, fwd, rev, low };
}

const LOOPS = LOOP_AS.map(buildLoop);
const DUCT_RUN = withCum([[DUCT.x0, DUCT.y], [DUCT.x1, DUCT.y]]);
const DUCT_REV = withCum([[DUCT.x1, DUCT.y], [DUCT.x0, DUCT.y]]);
const RISER = withCum([[DUCT.x0, 630], [DUCT.x0, DUCT.y]]);
const AFrac = LOOP_AS.map((a) => (a - DUCT.x0) / DUCT_LEN);

function pathThrough(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
}

function pointAt(run, s) {
  const { pts, cum } = run;
  const lim = Math.min(s, run.len);
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] >= lim) {
      const u = (lim - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
    }
  }
  return pts[pts.length - 1];
}

function strokePartial(run, s) {
  if (s <= 0.5) return;
  const { pts, cum } = run;
  const lim = Math.min(s, run.len);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] >= lim) {
      const u = (lim - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u);
      break;
    }
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();
}

function tube(run, wall, inner, cap) {
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALE;
  ctx.lineWidth = wall;
  pathThrough(run.pts);
  ctx.stroke();
  ctx.strokeStyle = INNER;
  ctx.lineWidth = inner;
  pathThrough(run.pts);
  ctx.stroke();
}

function dye(run, s, w) {
  if (s <= 1) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const layers = [
    [w, 'rgba(143, 20, 40, 0.6)'],
    [w * 0.78, CRIMSON],
    [w * 0.4, 'rgba(236, 110, 130, 0.6)'],
  ];
  for (const [lw, color] of layers) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    strokePartial(run, s);
  }
  if (s > 6 && s < run.len - 6) {
    const [fx, fy] = pointAt(run, s);
    ctx.fillStyle = '#ff8296';
    ctx.beginPath();
    ctx.arc(fx, fy, Math.max(3, w * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Flow state, all derived from scroll progress ----------------------------------------------
function flowState(p) {
  const fwd =
    p < 0.5
      ? 0.02 + (FILL_REACH - 0.02) * ramp(p, FILL_SPAN[0], FILL_SPAN[1])
      : 0.02 + (FILL_REACH - 0.02) * (1 - ramp(p, RETREAT[0], RETREAT[1]));
  const rev = ramp(p, REVERSE[0], REVERSE[1]) * REV_SPAN;
  const fil = LOOPS.map((loop, i) => FILAMENT * clamp01((fwd - AFrac[i]) / 0.05));
  const pool = POOLS.map((w) => ramp(p, w[0], w[1]));
  return { fwd, rev, fil, pool };
}

function draw(p) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#0e0f12';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(DPR * view.u, 0, 0, DPR * view.u, DPR * view.ox, DPR * view.oy);
  const { fwd, rev, fil, pool } = flowState(p);

  // bench and legs
  ctx.fillStyle = '#14161b';
  ctx.fillRect(80, BENCH_Y, 1120, DH - BENCH_Y + 200);
  ctx.fillStyle = 'rgba(160, 170, 180, 0.25)';
  ctx.fillRect(80, BENCH_Y, 1120, 2);
  ctx.fillStyle = 'rgba(207, 214, 218, 0.8)';
  ctx.fillRect(330, 535, 14, BENCH_Y - 535);
  ctx.fillRect(1064, 535, 14, BENCH_Y - 535);
  ctx.fillStyle = 'rgba(10, 11, 14, 0.5)';
  ctx.fillRect(330, BENCH_Y - 4, 14, 4);
  ctx.fillRect(1064, BENCH_Y - 4, 14, 4);

  // tubes: loops first, then the feed riser and duct, so the merges read as plumbing
  for (const loop of LOOPS) tube(loop.fwd, 46, 34, 'round');
  tube(RISER, 30, 22, 'round');
  tube(DUCT_RUN, 70, 58, 'butt');

  // dye reservoir tank on the bench, feeding the riser
  ctx.fillStyle = INNER;
  ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h);
  const lvl = TANK.y + TANK.h * 0.34;
  ctx.fillStyle = 'rgba(215, 38, 77, 0.6)';
  ctx.fillRect(TANK.x + 4, lvl, TANK.w - 8, TANK.y + TANK.h - lvl - 4);
  ctx.fillStyle = '#e75c74';
  ctx.fillRect(TANK.x + 4, lvl, TANK.w - 8, 2);
  ctx.strokeStyle = PALE;
  ctx.lineWidth = 5;
  ctx.strokeRect(TANK.x, TANK.y, TANK.w, TANK.h);
  // junction tees
  ctx.fillStyle = PALE;
  for (const loop of LOOPS) {
    for (const jx of [loop.a, loop.a + 96]) {
      ctx.beginPath();
      ctx.arc(jx, DUCT.y - 32, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // dye: up from the reservoir through the riser, then along the conduit
  dye(RISER, (0.3 + 0.7 * ramp(p, 0, 0.07)) * RISER.len, 16);
  dye(DUCT_RUN, fwd * DUCT_LEN, 48);
  dye(DUCT_REV, rev * DUCT_LEN, 48);
  for (let i = 0; i < LOOPS.length; i++) {
    const loop = LOOPS[i];
    dye(loop.fwd, fil[i] * loop.fwd.len, 26);
    dye(loop.rev, pool[i] * loop.rev.len, 26);
    if (pool[i] > 0.55) {
      // the pool that settles in the bottom of a choked loop
      ctx.fillStyle = 'rgba(194, 39, 71, 0.9)';
      ctx.beginPath();
      ctx.arc(loop.low[0], loop.low[1] - 4, 8 + (pool[i] - 0.55) * 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // flow chevrons in the still-clear reaches of the duct
  const revOn = p >= 0.5;
  ctx.strokeStyle = 'rgba(223, 229, 232, 0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let x = DUCT.x0 + 74; x <= 1122; x += 86) {
    const fx = (x - DUCT.x0) / DUCT_LEN;
    if (fx <= fwd + 0.015 || fx >= 1 - rev + 0.015) continue;
    const d = revOn ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(x - 7 * d, DUCT.y - 9);
    ctx.lineTo(x + 4 * d, DUCT.y);
    ctx.lineTo(x - 7 * d, DUCT.y + 9);
    ctx.stroke();
  }

  // equipment labels
  ctx.font = `500 12px ${MONO}`;
  ctx.fillStyle = 'rgba(154, 161, 171, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('INLET', DUCT.x0, 668);
  ctx.fillText('OUTLET', 1122, 556);
  LOOPS.forEach((loop, i) => ctx.fillText(`LOOP ${i + 1}`, loop.a + 56, 312));
  ctx.textAlign = 'right';
  ctx.fillText('DYE FEED', TANK.x - 8, 592);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(148, 156, 166, 0.45)';
  ctx.fillText('BENCH 04', 1236, 700);
  ctx.textAlign = 'left';
}

function updateChips(p) {
  const { fwd, rev, fil, pool } = flowState(p);
  modeEl.textContent = p < 0.5 ? 'FORWARD' : p < 0.62 ? 'REVERSING' : 'REVERSE';
  const reach = p < 0.56 ? fwd : rev;
  reachEl.textContent = `${String(Math.round(reach * 100)).padStart(2, '0')}%`;
  const primed = fil.filter((v) => v > 0.02).length;
  const pooled = pool.filter((v) => v > 0.97).length;
  loopsEl.textContent = p < 0.56 ? `${primed}/3 PRIMED` : `${pooled}/3 POOLED`;
  resEl.style.width = `${Math.round(14 + 86 * ramp(p, 0.5, 0.62))}%`;
}

// --- Layout and loop ---------------------------------------------------------------------------
function layout() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(240, window.innerHeight);
  const u = Math.min(w / DW, h / DH);
  view.w = w;
  view.h = h;
  view.u = u;
  view.ox = (w - DW * u) / 2;
  view.oy = (h - DH * u) / 2;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
}

window.addEventListener('resize', layout);
layout();

let drawn = -1;
function frame() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = clamp01(window.scrollY / max);
  if (p !== drawn) {
    drawn = p;
    draw(p);
    updateChips(p);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
