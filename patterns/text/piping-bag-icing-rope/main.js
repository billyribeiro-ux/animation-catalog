/**
 * Piping-bag lettering. A piping bag travels the centre lines of the word CAKE, extruding a
 * thick buttercream rope whose star-tip ridges are concentric strokes laid along the same
 * path. Fresh rope is glossy and sags for a beat before it sets; when the word is done the
 * sugar crusts over — the gloss mattes away and a fine bloom of specks settles — and the bag
 * is parked at rest on the board. The scene is a pure function of the clock, which latches
 * when the page's fonts are ready, so the gate's captures land on the planned stages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const T0 = 0.35;          // seconds after the clock latch when the bag starts piping
const SPEED = 1060;       // design px of rope extruded per second
const GAP = 0.07;         // seconds between strokes while the bag hops to the next line
const SAG = 11;           // design px the freshest rope droops before it sets
const FRESH_WINDOW = 0.6; // seconds a rope point stays soft and sags
const CRUST_TIME = 0.42;  // seconds the gloss takes to matte over once the word is done
const PARK_TIME = 0.25;   // seconds the bag takes to settle at rest after the last stroke
const PARK_ANG = -2.6;    // resting angle of the bag, lying on the board
const LEAN = 0.55;        // how far the bag tilts toward the travel direction
const ROPE_R = 43;        // rope radius in design px
const ROPE_LAYERS = [     // star-tip ridges: concentric strokes, rim first
  [86, '#c8788f'],
  [70, '#f2b3c1'],
  [54, '#f9cdd6'],
  [38, '#e79fb1'],
  [24, '#ffe1e8'],
  [10, '#fff2f4'],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 5;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Letter centre lines, authored in a design box; rope outer bounds land in DB below.
function lineStroke(x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(2, Math.round(len / 10));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
  return pts;
}
function arcStroke(cx, cy, rx, ry, a0deg, a1deg) {
  const a0 = (a0deg * Math.PI) / 180;
  const a1 = (a1deg * Math.PI) / 180;
  const n = Math.min(240, Math.max(10, Math.round((Math.abs(a1 - a0) * rx) / 5)));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

const STROKES = [
  arcStroke(145, 170, 118, 140, -50, -310), // C
  lineStroke(365, 300, 450, 20),            // A left leg
  lineStroke(450, 20, 535, 300),            // A right leg
  lineStroke(395, 210, 505, 210),           // A crossbar
  lineStroke(620, 20, 620, 300),            // K stem
  lineStroke(622, 172, 730, 22),            // K upper arm
  lineStroke(622, 172, 734, 298),           // K lower arm
  lineStroke(808, 20, 808, 300),            // E stem
  lineStroke(806, 20, 960, 20),             // E top bar
  lineStroke(806, 168, 936, 168),           // E middle bar
  lineStroke(806, 300, 960, 300),           // E bottom bar
];

const sched = STROKES.map((pts) => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, cum, len: cum[cum.length - 1], startT: 0 };
});
{
  let clock = T0;
  for (const st of sched) {
    st.startT = clock;
    clock += st.len / SPEED + GAP;
  }
}
const LAST = sched[sched.length - 1];
const TOTAL_LEN = sched.reduce((sum, st) => sum + st.len, 0);
const PIPING_END = LAST.startT + LAST.len / SPEED;

const DB = { x0: 27, x1: 1003, y0: -23, y1: 343 }; // design bounds incl. the rope radius

// Sugar specks that crust onto the set rope, placed along the strokes.
const SPECKS = [];
for (const st of sched) {
  for (let d = 22; d < st.len - 12; d += 34) {
    const p = pointAtDesign(st, d);
    const q = pointAtDesign(st, Math.min(st.len, d + 5));
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    const off = (rnd() - 0.5) * 30;
    SPECKS.push({
      x: p[0] + (-dy / l) * off,
      y: p[1] + (dx / l) * off,
      at: st.startT + d / SPEED + 0.15,
    });
  }
}

function pointAtDesign(st, d) {
  const len = Math.max(0, Math.min(st.len, d));
  const cum = st.cum;
  const pts = st.pts;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < len) i++;
  const seg = cum[i] - cum[i - 1] || 1;
  const f = (len - cum[i - 1]) / seg;
  return [
    pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
    pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f,
  ];
}

function strokeAng(st, d) {
  // the nozzle stays aimed down at the rope; the bag leans toward the travel direction
  const p1 = pointAtDesign(st, Math.max(0, d - 8));
  const p2 = pointAtDesign(st, Math.min(st.len, d + 8));
  const tx = p2[0] - p1[0];
  const ty = p2[1] - p1[1];
  const l = Math.hypot(tx, ty) || 1;
  return (LEAN * tx) / l;
}

const ease = (p) => {
  const c = Math.max(0, Math.min(1, p));
  return c * c * (3 - 2 * c);
};

let W = 1;
let H = 1;
let u = 1;
let s = 0.5;
let ox = 0;
let oy = 0;
let boardTop = 0;
let parkX = 0;
let parkY = 0;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.3, Math.min(W / 1280, H / 720));
  s = Math.max(0.18, Math.min((W - 300) / (DB.x1 - DB.x0), (H * 0.31) / (DB.y1 - DB.y0)));
  ox = (W - (DB.x1 - DB.x0) * s) / 2 - DB.x0 * s;
  boardTop = H * 0.57;
  oy = boardTop + (H - boardTop - (DB.y1 - DB.y0) * s) / 2 - DB.y0 * s;
  parkX = Math.min(W - 140, ox + DB.x1 * s + 240 * s);
  parkY = boardTop + 120 * u;
}

const cutOf = (st, t) => Math.max(0, Math.min(st.len, (t - st.startT) * SPEED));

function ropePath(st, t, cut, dy) {
  ctx.beginPath();
  const pts = st.pts;
  const cum = st.cum;
  let started = false;
  for (let i = 0; i < pts.length; i++) {
    if (cum[i] > cut) break;
    const age = t - (st.startT + cum[i] / SPEED);
    if (age < 0) break;
    const fresh = Math.max(0, 1 - age / FRESH_WINDOW);
    const sag = SAG * fresh * fresh;
    const X = ox + pts[i][0] * s;
    const Y = oy + (pts[i][1] + sag) * s + dy;
    if (!started) {
      ctx.moveTo(X, Y);
      started = true;
    } else {
      ctx.lineTo(X, Y);
    }
  }
}

function writtenLen(t) {
  let sum = 0;
  for (const st of sched) sum += cutOf(st, t);
  return sum;
}

function drawRope(t) {
  const crust = Math.max(0, Math.min(1, (t - PIPING_END) / CRUST_TIME));
  const gloss = 1 - crust;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // contact shadow under the whole rope
  ctx.strokeStyle = 'rgba(64, 34, 12, 0.2)';
  ctx.lineWidth = 92 * s;
  for (const st of sched) {
    ropePath(st, t, cutOf(st, t), 14 * s);
    ctx.stroke();
  }
  // star-tip ridges
  for (const [wid, col] of ROPE_LAYERS) {
    ctx.strokeStyle = col;
    ctx.lineWidth = wid * s;
    for (const st of sched) {
      ropePath(st, t, cutOf(st, t), 0);
      ctx.stroke();
    }
  }
  // wet gloss on the fresh rope
  if (gloss > 0.03) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.28 * gloss).toFixed(3)})`;
    ctx.lineWidth = 7 * s;
    for (const st of sched) {
      ropePath(st, t, cutOf(st, t), -3 * s);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.5 * gloss).toFixed(3)})`;
    for (const st of sched) {
      for (let d = 50; d < st.len - 6; d += 95) {
        if (st.startT + d / SPEED > t) break;
        const p = pointAtDesign(st, d);
        ctx.beginPath();
        ctx.arc(ox + p[0] * s, oy + (p[1] - 7) * s, 3.2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // sugar bloom crusting over the set rope
  if (crust > 0.02) {
    ctx.fillStyle = `rgba(255, 247, 236, ${(0.6 * crust).toFixed(3)})`;
    for (const sp of SPECKS) {
      if (sp.at > t) continue;
      ctx.beginPath();
      ctx.arc(ox + sp.x * s, oy + sp.y * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function bagPose(t) {
  if (t >= PIPING_END) {
    const e = ease((t - PIPING_END) / PARK_TIME);
    const end = pointAtDesign(LAST, LAST.len);
    const X = ox + end[0] * s;
    const Y = oy + end[1] * s;
    return {
      x: X + (parkX - X) * e,
      y: Y + (parkY - Y) * e,
      ang: LEAN + (PARK_ANG - LEAN) * e,
      wf: 1,
      sq: 0,
    };
  }
  for (let i = 0; i < sched.length; i++) {
    const st = sched[i];
    const dur = st.len / SPEED;
    const strokeEnd = st.startT + dur;
    if (t < st.startT) break;
    if (t <= strokeEnd) {
      const d = Math.min(st.len, (t - st.startT) * SPEED);
      const p = pointAtDesign(st, d);
      const sq = 0.5 + 0.5 * Math.sin(t * 9);
      return {
        x: ox + p[0] * s,
        y: oy + p[1] * s,
        ang: strokeAng(st, d),
        wf: 1 - 0.07 * sq,
        sq,
      };
    }
    if (i < sched.length - 1 && t < strokeEnd + GAP) {
      const p = (t - strokeEnd) / GAP;
      const e = p * p * (3 - 2 * p);
      const from = pointAtDesign(st, st.len);
      const to = sched[i + 1].pts[0];
      const a0 = strokeAng(st, st.len);
      const a1 = strokeAng(sched[i + 1], 0);
      const lift = Math.sin(Math.PI * p) * 30 * s;
      return {
        x: ox + (from[0] + (to[0] - from[0]) * e) * s,
        y: oy + (from[1] + (to[1] - from[1]) * e) * s - lift,
        ang: a0 + (a1 - a0) * e,
        wf: 1,
        sq: 0,
      };
    }
  }
  // waiting at the head of the first stroke
  const p0 = sched[0].pts[0];
  return { x: ox + p0[0] * s, y: oy + p0[1] * s, ang: strokeAng(sched[0], 0), wf: 1, sq: 0 };
}

function drawBag(x, y, ang, wf, sq) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(u, u);
  // brass star tip (local +y points along the rope; the bag stacks toward -y)
  ctx.beginPath();
  ctx.moveTo(-6, -1);
  ctx.lineTo(-8.5, -15);
  ctx.lineTo(8.5, -15);
  ctx.lineTo(6, -1);
  ctx.closePath();
  ctx.fillStyle = '#c9a24e';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#8a6a2c';
  ctx.stroke();
  ctx.fillStyle = '#b08a3e';
  for (let i = 0; i < 4; i++) {
    const tx = -6 + i * 4;
    ctx.beginPath();
    ctx.moveTo(tx, -1);
    ctx.lineTo(tx + 2, 2.6);
    ctx.lineTo(tx + 4, -1);
    ctx.closePath();
    ctx.fill();
  }
  // coupler ring
  ctx.fillStyle = '#b08a3e';
  ctx.beginPath();
  ctx.roundRect(-11, -26, 22, 12, 3);
  ctx.fill();
  // bag body
  const grad = ctx.createLinearGradient(-54, 0, 54, 0);
  grad.addColorStop(0, '#f7efdf');
  grad.addColorStop(0.55, '#ecdcbd');
  grad.addColorStop(1, '#cfb591');
  ctx.beginPath();
  ctx.moveTo(-11, -26);
  ctx.bezierCurveTo(-34, -54, -56 * wf, -98, -54 * wf, -148);
  ctx.lineTo(54 * wf, -148);
  ctx.bezierCurveTo(56 * wf, -98, 34, -54, 11, -26);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#b7a17c';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // sheen, kept inside the body so its ends never show past the seam
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-11, -26);
  ctx.bezierCurveTo(-34, -54, -56 * wf, -98, -54 * wf, -148);
  ctx.lineTo(54 * wf, -148);
  ctx.bezierCurveTo(56 * wf, -98, 34, -54, 11, -26);
  ctx.closePath();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-20, -50);
  ctx.bezierCurveTo(-34, -78, -38 * wf, -110, -36 * wf, -134);
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.3 + 0.25 * sq).toFixed(3)})`;
  ctx.lineWidth = 5 * (0.6 + 0.4 * sq);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
  ctx.lineCap = 'round';
  // folded cuff
  ctx.beginPath();
  ctx.roundRect(-58 * wf, -174, 116 * wf, 27, 7);
  ctx.fillStyle = '#e3d4b3';
  ctx.fill();
  ctx.strokeStyle = '#b7a17c';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122, 96, 58, 0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    const fx = -58 * wf + (116 * wf * i) / 4;
    ctx.beginPath();
    ctx.moveTo(fx, -172);
    ctx.lineTo(fx + 2, -149);
    ctx.stroke();
  }
  ctx.restore();
}

function render(now) {
  const t = t0 === null ? 0 : Math.max(0, (now - t0) / 1000);
  ctx.clearRect(0, 0, W, H);

  // wall
  ctx.fillStyle = '#f2e7d3';
  ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H * 0.35, H * 0.2, W / 2, H * 0.55, W * 0.75);
  vg.addColorStop(0, 'rgba(94, 62, 30, 0)');
  vg.addColorStop(1, 'rgba(94, 62, 30, 0.1)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // wooden board
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(0, boardTop, W, H - boardTop);
  ctx.fillStyle = '#b98a58';
  ctx.fillRect(0, boardTop, W, 2);
  ctx.fillStyle = '#6b4426';
  ctx.fillRect(0, boardTop + 2, W, 8);
  ctx.strokeStyle = 'rgba(58, 32, 12, 0.12)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const gy = boardTop + (H - boardTop) * (0.24 + 0.21 * k);
    ctx.beginPath();
    for (let x = 0; x <= W; x += 48) {
      const y = gy + Math.sin(x * 0.012 + k * 5) * 4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  drawRope(t);

  // bag
  const pose = bagPose(t);
  if (t < PIPING_END) {
    ctx.fillStyle = 'rgba(64, 34, 12, 0.16)';
    ctx.beginPath();
    ctx.ellipse(pose.x, pose.y + 8 * s, 26 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(64, 34, 12, 0.15)';
    ctx.beginPath();
    ctx.ellipse(parkX - 50 * s, parkY + 118 * s, 92 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawBag(pose.x, pose.y, pose.ang, pose.wf, pose.sq);

  if (chip) {
    const pct = Math.round((100 * writtenLen(t)) / TOTAL_LEN);
    const state = t < PIPING_END ? 'SOFT' : t < PIPING_END + CRUST_TIME ? 'CRUSTING' : 'SET';
    chip.textContent = `PIPED ${String(pct).padStart(3, '0')}% · ${state}`;
  }
}

// The clock latches when the fonts are ready and a frame has painted, matching the gate.
let t0 = null;
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    requestAnimationFrame(() => {
      t0 = performance.now();
    });
  });
} else {
  t0 = performance.now();
}

window.addEventListener('resize', layout);
layout();
render(performance.now());
function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
