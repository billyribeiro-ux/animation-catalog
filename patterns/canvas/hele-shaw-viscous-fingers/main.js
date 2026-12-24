/**
 * Saffman–Taylor viscous fingering in a Hele-Shaw cell, top view.
 *
 * The finger tree is grown ahead of time, by distance: every corridor is walked once from
 * the inlet with a steering rule toward its goal, and forks at a recorded distance into a
 * true Y — two corridors leaving one root. The widest lineage keeps the pace and runs
 * through to the far plate while the laggards split later and stay screened behind it, so
 * the six fingers of the middle run spread over most of the plate height and the settled
 * tree carries fifteen tips from rim to rim. At runtime each corridor is simply revealed
 * up to the distance its speed allows. Tips, counts and status all read from the same
 * corridor list.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START = 0.2;                   // seconds before the air valve opens
const ROOT_SPEED = 290;              // px/s of the trunk from the inlet
const STEP = 6;                      // px per growth step of the precomputed walk
const TURN_MAX = 0.075;              // rad a corridor may turn per step
const WANDER = 0.026;                // rad of steering wobble per step
const LEAD = 70;                     // px of lead kept ahead when steering at a goal
const WIDTH0 = 50;                   // px width of the trunk at the inlet
const TIPS_MAX = 15;                 // the settled tree holds this many fingertips
const RIM = 26;                      // px ink rim of the plates
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fingersEl = document.querySelector('[data-fingers]');
const pressureEl = document.querySelector('[data-pressure]');
const statusEl = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let nozzle = [0, 0];
let bg = null;
let tree = [];

// The tree plan, hand-grown: parent, fork time (or tip end), pace, steering goal, the
// vertical band the corridor keeps inside, and the corridor width at its root and tip.
// Corridors are listed parents-first; a fork makes a true Y (two corridors, one root).
const PLAN = [
  { id: 'trunk', p: null,   splitT: 1.35, sp: 290, g: [1250, 588], band: [516, 676], w0: 50, w1: 34, h0: 0 },
  { id: 'U1',    p: 'trunk', splitT: 1.90, sp: 440, g: [900, 60],   band: [40, 600],  w0: 30, w1: 22, h0: -0.55 },
  { id: 'L1',    p: 'trunk', splitT: 1.75, sp: 300, g: [1250, 592], band: [516, 676], w0: 34, w1: 25, h0: -0.02 },
  { id: 'U2a',   p: 'U1',    splitT: 3.05, sp: 400, g: [700, 40],   band: [40, 420],  w0: 22, w1: 16, h0: -0.92, maxX: 830 },
  { id: 'U2b',   p: 'U1',    splitT: 3.15, sp: 265, g: [1060, 235], band: [140, 420], w0: 18, w1: 13, h0: -0.38 },
  { id: 'L2a',   p: 'L1',    splitT: 2.05, sp: 280, g: [1150, 300], band: [260, 600], w0: 20, w1: 15, h0: -0.44 },
  { id: 'L2b',   p: 'L1',    splitT: 2.20, sp: 220, g: [1254, 565], band: [440, 645], w0: 25, w1: 18, h0: -0.09 },
  { id: 'L3a',   p: 'L2a',   splitT: 3.05, sp: 285, g: [1100, 290], band: [260, 580], w0: 15, w1: 11, h0: -0.50 },
  { id: 'L3c',   p: 'L2a',   splitT: 3.25, sp: 225, g: [1150, 565], band: [500, 660], w0: 13, w1: 10, h0: -0.04 },
  { id: 'R3',    p: 'L2b',  tip: ['FAR', 4.60], g: [1254, 560],  band: [440, 625], w0: 18, w1: 9,  h0: -0.06 },
  { id: 'L3d',   p: 'L2b',   splitT: 3.45, sp: 245, g: [1080, 710], band: [560, 690], w0: 14, w1: 11, h0: 0.30 },
  { id: 'U3a',   p: 'U2a',  tip: [1150, 4.40], g: [1230, 70],  band: [40, 160],  w0: 16, w1: 7,  h0: -0.12 },
  { id: 'U3b',   p: 'U2a',  tip: [1060, 4.25], g: [1150, 205], band: [40, 270],  w0: 14, w1: 7,  h0: -0.30 },
  { id: 'U3c',   p: 'U2b',   splitT: 4.00, sp: 280, g: [1060, 240], band: [150, 400], w0: 13, w1: 10, h0: -0.20 },
  { id: 'U3d',   p: 'U2b',  tip: [960, 4.30],  g: [1020, 360], band: [220, 405], w0: 11, w1: 7,  h0: -0.15 },
  { id: 'L4a',   p: 'L3a',   splitT: 3.75, sp: 260, g: [1100, 290], band: [260, 460], w0: 11, w1: 9,  h0: -0.45 },
  { id: 'L4b',   p: 'L3a',  tip: [1000, 4.30], g: [1060, 440], band: [350, 505], w0: 9,  w1: 6,  h0: -0.10 },
  { id: 'L4c',   p: 'L3c',   splitT: 3.90, sp: 240, g: [1150, 560], band: [480, 640], w0: 10, w1: 8,  h0: -0.03 },
  { id: 'L4d',   p: 'L3c',  tip: [970, 4.35],  g: [1030, 600], band: [540, 660], w0: 9,  w1: 6,  h0: 0.05 },
  { id: 'L4e',   p: 'L3d',   splitT: 4.20, sp: 220, g: [1080, 690], band: [600, 690], w0: 10, w1: 8,  h0: 0.20 },
  { id: 'L4f',   p: 'L3d',  tip: [990, 4.45],  g: [1050, 685], band: [620, 690], w0: 9,  w1: 6,  h0: 0.18 },
  { id: 'U4a',   p: 'U3c',  tip: [1180, 4.50], g: [1240, 170], band: [120, 250], w0: 10, w1: 6,  h0: -0.20 },
  { id: 'U4b',   p: 'U3c',  tip: [1150, 4.55], g: [1220, 320], band: [200, 380], w0: 9,  w1: 6,  h0: -0.10 },
  { id: 'L5a',   p: 'L4a',  tip: [1090, 4.45], g: [1150, 300], band: [260, 400], w0: 9,  w1: 6,  h0: -0.35 },
  { id: 'L5b',   p: 'L4a',  tip: [1140, 4.50], g: [1200, 430], band: [320, 480], w0: 9,  w1: 6,  h0: -0.05 },
  { id: 'L5c',   p: 'L4c',  tip: [1090, 4.50], g: [1150, 545], band: [480, 600], w0: 8,  w1: 6,  h0: -0.03 },
  { id: 'L5d',   p: 'L4c',  tip: [1140, 4.55], g: [1200, 610], band: [520, 650], w0: 8,  w1: 6,  h0: 0.08 },
  { id: 'L5e',   p: 'L4e',  tip: [1110, 4.62], g: [1170, 688], band: [640, 690], w0: 8,  w1: 6,  h0: 0.12 },
  { id: 'L5f',   p: 'L4e',  tip: [1080, 4.66], g: [1140, 690], band: [640, 690], w0: 8,  w1: 6,  h0: 0.15 },
];

// Grow one corridor by distance: step, steer toward the goal (never steeper than the
// turn limit allows), wobble a little, keep inside the band. Splitting corridors stop at
// their fork distance (or an x cap); tip corridors stop at their end x.
function walk(x0, y0, h0, spec, birth, sx, sy, idx) {
  const g = [spec.g[0] * sx, spec.g[1] * sy];
  const band = [Math.min(spec.band[0] * sy, y0), Math.max(spec.band[1] * sy, y0)];
  const endX = spec.tip ? (spec.tip[0] === 'FAR' ? W - RIM - 5 : spec.tip[0] * sx) : 0;
  const len = spec.tip ? Infinity : spec.sp * sx * (spec.splitT - birth);
  const maxX = spec.maxX ? spec.maxX * sx : Infinity;
  let x = x0;
  let y = y0;
  let h = h0;
  let d = 0;
  const pts = [[x, y, 0]];
  for (let i = 0; i < 3000; i++) {
    if (spec.tip ? x >= endX : (d >= len || x >= maxX)) break;
    const want = Math.atan2(g[1] - y, Math.max(LEAD, g[0] - x));
    let dh = want - h;
    if (dh > TURN_MAX) dh = TURN_MAX;
    else if (dh < -TURN_MAX) dh = -TURN_MAX;
    h += dh + Math.sin(d * 0.05 + idx * 1.7) * WANDER;
    if (h > 1.05) h = 1.05;
    else if (h < -1.05) h = -1.05;
    x += Math.cos(h) * STEP;
    y += Math.sin(h) * STEP;
    if (y < band[0]) y = band[0];
    if (y > band[1]) y = band[1];
    d += STEP;
    pts.push([x, y, d]);
  }
  return { pts, d, endX };
}

function buildTree() {
  const sx = W / 1280;
  const sy = H / 720;
  const byId = {};
  const list = [];
  for (let idx = 0; idx < PLAN.length; idx++) {
    const s = PLAN[idx];
    const parent = s.p ? byId[s.p] : null;
    const birth = parent ? parent.splitT : START;
    const x0 = parent ? parent.ex : 25;
    const y0 = parent ? parent.ey : nozzle[1];
    const w = walk(x0, y0, s.h0, s, birth, sx, sy, idx);
    const speed = s.tip ? w.d / ((s.tip[1] - birth) * Math.max(sx, 0.5)) : s.sp * sx;
    const c = {
      id: s.id,
      pts: w.pts,
      len: w.d,
      birth,
      speed,
      w0: s.w0,
      w1: s.w1,
      splitT: s.tip ? null : birth + w.d / (s.sp * sx),
      tip: !!s.tip,
      endX: w.endX,
      seated: !!s.tip && w.endX >= W - RIM - 9,
    };
    c.ex = w.pts[w.pts.length - 1][0];
    c.ey = w.pts[w.pts.length - 1][1];
    byId[s.id] = c;
    list.push(c);
  }
  return list;
}

function makeBg() {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const b = c.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  let seed = 11;
  const brnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // The paint layer between the plates.
  b.fillStyle = '#a8111f';
  b.fillRect(0, 0, W, H);
  const depth = b.createRadialGradient(W * 0.5, H * 0.5, W * 0.18, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  depth.addColorStop(0, 'rgba(60, 2, 8, 0)');
  depth.addColorStop(1, 'rgba(52, 2, 8, 0.5)');
  b.fillStyle = depth;
  b.fillRect(0, 0, W, H);
  for (let k = 0; k < 22; k++) {
    b.fillStyle = k % 2 ? 'rgba(70, 3, 9, 0.05)' : 'rgba(255, 122, 110, 0.04)';
    b.fillRect(0, brnd() * H, W, 26 + brnd() * 70);
  }
  // Two faint glass sheens across the plates.
  b.save();
  b.translate(W * 0.62, H * 0.3);
  b.rotate(-0.5);
  b.fillStyle = 'rgba(255, 255, 255, 0.035)';
  b.fillRect(-60, -H, 120, H * 2);
  b.restore();
  b.save();
  b.translate(W * 0.86, H * 0.74);
  b.rotate(-0.5);
  b.fillStyle = 'rgba(255, 255, 255, 0.03)';
  b.fillRect(-50, -H, 100, H * 2);
  b.restore();
  // The ink rim holding the plates together.
  b.fillStyle = '#13161b';
  b.fillRect(0, 0, W, RIM);
  b.fillRect(0, H - RIM, W, RIM);
  b.fillRect(0, 0, RIM, H);
  b.fillRect(W - RIM, 0, RIM, H);
  b.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  b.lineWidth = 1;
  b.strokeRect(RIM - 0.5, RIM - 0.5, W - 2 * RIM + 1, H - 2 * RIM + 1);
  // Bolts along the rim.
  const bolts = [
    [W * 0.14, RIM / 2], [W * 0.38, RIM / 2], [W * 0.62, RIM / 2], [W * 0.86, RIM / 2],
    [W * 0.14, H - RIM / 2], [W * 0.38, H - RIM / 2], [W * 0.62, H - RIM / 2], [W * 0.86, H - RIM / 2],
    [RIM / 2, H * 0.2], [RIM / 2, H * 0.5], [RIM / 2, H * 0.66],
    [W - RIM / 2, H * 0.2], [W - RIM / 2, H * 0.5], [W - RIM / 2, H * 0.66],
  ];
  for (const p of bolts) {
    b.beginPath();
    b.arc(p[0], p[1], 5, 0, Math.PI * 2);
    b.fillStyle = '#3d434b';
    b.fill();
    b.beginPath();
    b.arc(p[0] - 1.5, p[1] - 1.5, 1.8, 0, Math.PI * 2);
    b.fillStyle = 'rgba(255, 255, 255, 0.35)';
    b.fill();
  }
  // The air inlet through the left rim.
  b.beginPath();
  b.arc(RIM + 2, nozzle[1], 15, 0, Math.PI * 2);
  const steel = b.createRadialGradient(RIM - 2, nozzle[1] - 5, 2, RIM + 2, nozzle[1], 16);
  steel.addColorStop(0, '#79828e');
  steel.addColorStop(1, '#39414b');
  b.fillStyle = steel;
  b.fill();
  b.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  b.lineWidth = 2;
  b.stroke();
  b.beginPath();
  b.arc(RIM + 8, nozzle[1], 6, 0, Math.PI * 2);
  b.fillStyle = '#14171c';
  b.fill();
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  nozzle = [RIM + 2, H * 0.825];
  tree = buildTree();
  bg = makeBg();
}

// How far each corridor has been revealed by time t, and the polyline up to that distance.
function drawnLen(c, t) {
  return Math.max(0, Math.min(c.len, (t - c.birth) * c.speed));
}

function partialPts(c, L) {
  const pts = c.pts;
  if (L >= c.len) return pts;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p[2] <= L) {
      out.push(p);
    } else {
      const q = pts[i - 1];
      const f = (L - q[2]) / ((p[2] - q[2]) || 1);
      out.push([q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f, L]);
      break;
    }
  }
  return out;
}

function widthAt(c, d) {
  const f = d / (c.len || 1);
  return c.w0 + (c.w1 - c.w0) * Math.min(1, Math.max(0, f));
}

function isTipNow(c, t) {
  return c.tip || t < c.splitT;
}

// pass 0 draws the dark outline of every segment, pass 1 the white body on top, so the
// corridors read as one continuous channel and each fork reads as a true Y.
function strokeSegment(ax, ay, bx, by, w, pass) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  if (pass === 0) {
    ctx.strokeStyle = 'rgba(63, 6, 12, 0.9)';
    ctx.lineWidth = w + 2.5;
  } else {
    ctx.strokeStyle = '#f7f1e6';
    ctx.lineWidth = w;
  }
  ctx.stroke();
}

function render(nowMs) {
  const t = nowMs / 1000;

  ctx.drawImage(bg, 0, 0, W, H);

  // Air pulses through the inlet once the valve is open.
  if (t >= START) {
    const pulse = 0.22 + 0.13 * Math.sin(t * 7);
    ctx.beginPath();
    ctx.arc(RIM + 16, nozzle[1], 10 + 2 * Math.sin(t * 7), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 178, 92, ' + pulse.toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const grown = tree.filter((c) => t >= c.birth);
  const views = grown.map((c) => {
    const L = drawnLen(c, t);
    return { c, L, pts: L > 1 ? partialPts(c, L) : null };
  }).filter((v) => v.pts && v.pts.length > 1);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    for (const v of views) {
      const pts = v.pts;
      for (let i = 1; i < pts.length; i++) {
        const dm = (pts[i - 1][2] + pts[i][2]) / 2;
        strokeSegment(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], widthAt(v.c, dm), pass);
      }
    }
  }

  // The rounded tip of every finger that has not forked yet; young fingers carry a fat
  // bud that slims as they mature, and a finger that reached the far plate gets a seat nub.
  for (const v of views) {
    if (!isTipNow(v.c, t)) continue;
    const pts = v.pts;
    const end = pts[pts.length - 1];
    const wTip = widthAt(v.c, v.L);
    const bulge = 3.5 * Math.exp(-(t - v.c.birth) * 2.5);
    const r = Math.max(3, wTip * 0.55 + 1.5) + bulge;
    ctx.beginPath();
    ctx.arc(end[0], end[1], r, 0, Math.PI * 2);
    ctx.fillStyle = '#f7f1e6';
    ctx.fill();
    ctx.strokeStyle = 'rgba(63, 6, 12, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (v.c.seated && v.L >= v.c.len - 4) {
      ctx.beginPath();
      ctx.arc(end[0] + 4, end[1], r * 0.8, -0.6, 0.6);
      ctx.strokeStyle = 'rgba(40, 2, 6, 0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  const tips = grown.filter((c) => isTipNow(c, t)).length;
  fingersEl.textContent = String(Math.min(99, tips)).padStart(2, '0');
  pressureEl.textContent = (0.18 + 0.052 * Math.min(t, 9)).toFixed(2);
  let status = 'BRANCHING';
  if (t < START) status = 'VALVE CLOSED';
  else if (tips <= 1) status = 'INLET BUD';
  else if (grown.some((c) => c.seated && drawnLen(c, t) >= c.len - 4)) status = 'FAR PLATE REACHED';
  statusEl.textContent = status;
}

let lastT = null;
function frame(nowMs) {
  lastT = nowMs;
  render(nowMs);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
