/**
 * Weld-rod lettering.
 *
 * The word WELD is bent from steel rod, single-stroke letterforms standing in a jig on the
 * bench. A torch runs one weld pass along the stroke skeletons: while it travels, the arc
 * flickers, a wall of warm light strobes the bay and spatter throws off and lands as scale
 * flecks; behind the torch the bead cools from white-hot through orange to raw steel. Before
 * PRE_HOLD the torch is parked by the jig; after WELD_END the finished word rests, torch
 * parked at the far end, no sparks alive. Every position is a pure function of a clock that
 * is made in seconds once, at the frame callback's first division.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'WELD';
const PRE_HOLD = 1.6;       // seconds of setup before the arc strikes
const WELD_END = 3.9;       // seconds at which the bead is complete
const SPARK_RATE = 95;      // sparks per second while the arc is live
const SPARK_LIFE = 0.3;     // seconds a spark flies
const SPARK_GRAVITY = 1500; // px/s^2
const ROD_W = 18;           // rod diameter, px
const BEAD_W = 23;          // bead diameter, px
const GAP = 0.16;           // letter gap in glyph units
const WORD_X0 = 0.12;       // word left as a share of width
const WORD_X1 = 0.88;       // word right as a share of width
const WORD_TOP = 0.377;     // letter tops as a share of height
const WORD_BOTTOM = 0.74;   // letter feet, on the bench top
const SEED = 9;             // spatter seed
// ---------------------------------------------------------------------------------------------

const GLYPHS = {
  W: {
    w: 1.0,
    clamps: [[0.26, 1], [0.74, 1]],
    strokes: [[[0, 0], [0.26, 1], [0.5, 0.42], [0.74, 1], [1, 0]]],
  },
  E: {
    w: 0.62,
    clamps: [[0.06, 1], [0.96, 1]],
    strokes: [[[0.96, 0], [0.06, 0], [0.06, 1], [0.96, 1]], [[0.06, 0.5], [0.8, 0.5]]],
  },
  L: {
    w: 0.55,
    clamps: [[0.08, 1]],
    strokes: [[[0.08, 0], [0.08, 1], [0.98, 1]]],
  },
  D: {
    w: 0.72,
    clamps: [[0.08, 1]],
    strokes: [
      [[0.08, 0], [0.08, 1]],
      [[0.08, 0], [0.4, 0], [0.72, 0.12], [0.9, 0.36], [0.9, 0.64], [0.72, 0.88], [0.4, 1], [0.08, 1]],
    ],
  },
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0;
let H = 0;
let benchY = 0;
let strokes = [];
let TOTAL = 0;
let fixtures = [];
let sparks = [];
let flecks = [];
let spawnAcc = 0;
let clock0 = null;
let lastT = null;

function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(SEED);

// Flatten the letter skeletons into px polylines: weldable strokes plus short air-travel
// connectors between them, each with a cumulative length table for point and tangent lookup.
function buildScene() {
  strokes = [];
  fixtures = [];
  TOTAL = 0;
  sparks = [];
  spawnAcc = 0;
  const glyphs = WORD.split('');
  const units = glyphs.reduce((sum, ch) => sum + GLYPHS[ch].w, 0) + GAP * (glyphs.length - 1);
  const unit = ((WORD_X1 - WORD_X0) * W) / units;
  const top = WORD_TOP * H;
  const hh = (WORD_BOTTOM - WORD_TOP) * H;
  let x = WORD_X0 * W;
  let last = null;
  const pushStroke = (pts, weldable) => {
    const seg = [];
    let len = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const ay = pts[i][1];
      const bx = pts[i + 1][0];
      const by = pts[i + 1][1];
      const d = Math.hypot(bx - ax, by - ay);
      if (d < 0.0001) continue;
      const n = Math.max(1, Math.ceil(d / 6));
      const from = seg.length === 0 ? 0 : 1;
      for (let k = from; k <= n; k++) {
        seg.push([ax + (bx - ax) * (k / n), ay + (by - ay) * (k / n)]);
      }
      len += d;
    }
    if (seg.length < 2) return;
    const cum = [0];
    for (let i = 1; i < seg.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(seg[i][0] - seg[i - 1][0], seg[i][1] - seg[i - 1][1]));
    }
    strokes.push({ pts: seg, cum, len, cum0: TOTAL, weldable });
    TOTAL += len;
  };
  glyphs.forEach((ch) => {
    const g = GLYPHS[ch];
    const bw = g.w * unit;
    g.clamps.forEach(([u, v]) => fixtures.push([x + u * bw, top + v * hh]));
    g.strokes.forEach((st) => {
      const pts = st.map(([u, v]) => [x + u * bw, top + v * hh]);
      if (last) pushStroke([last, pts[0]], false);
      pushStroke(pts, true);
      last = pts[pts.length - 1];
    });
    x += bw + GAP * unit;
  });
}

function strokeAt(d) {
  const s = Math.max(0, Math.min(TOTAL, d));
  let pick = strokes[strokes.length - 1];
  for (const st of strokes) {
    if (s < st.cum0 + st.len) {
      pick = st;
      break;
    }
  }
  return { st: pick, local: Math.max(0, Math.min(pick.len, s - pick.cum0)) };
}

function pointAt(d) {
  const { st, local } = strokeAt(d);
  let i = 1;
  while (i < st.cum.length - 1 && st.cum[i] < local) i++;
  const segLen = Math.max(0.0001, st.cum[i] - st.cum[i - 1]);
  const u = (local - st.cum[i - 1]) / segLen;
  const a = st.pts[i - 1];
  const b = st.pts[i];
  return {
    x: a[0] + (b[0] - a[0]) * u,
    y: a[1] + (b[1] - a[1]) * u,
    ang: Math.atan2(b[1] - a[1], b[0] - a[0]),
    weldable: st.weldable,
  };
}

function weldLen(t) {
  const u = Math.max(0, Math.min(1, (t - PRE_HOLD) / (WELD_END - PRE_HOLD)));
  return u * TOTAL;
}

const weldTimeAt = (d) => PRE_HOLD + (d / TOTAL) * (WELD_END - PRE_HOLD);

const hexRgb = (h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const HOT = hexRgb('#ffd98f');
const WARM = hexRgb('#ff9e55');
const COOL1 = hexRgb('#d08a5e');
const RAW = hexRgb('#9aa1ab');
const mix = (a, b, u) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * u)}, ${Math.round(a[1] + (b[1] - a[1]) * u)}, ${Math.round(
    a[2] + (b[2] - a[2]) * u
  )})`;
function beadColor(age) {
  if (age < 0.15) return mix(HOT, WARM, age / 0.15);
  if (age < 0.8) return mix(WARM, COOL1, (age - 0.15) / 0.65);
  return mix(COOL1, RAW, Math.min(1, (age - 0.8) / 1.4));
}

function pathOf(st) {
  ctx.beginPath();
  ctx.moveTo(st.pts[0][0], st.pts[0][1]);
  for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i][0], st.pts[i][1]);
}

function drawRods() {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const st of strokes) {
    if (!st.weldable) continue;
    pathOf(st);
    ctx.strokeStyle = '#252a32';
    ctx.lineWidth = ROD_W + 5;
    ctx.stroke();
    ctx.strokeStyle = '#49515d';
    ctx.lineWidth = ROD_W;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawBead(t, s) {
  if (s <= 0) return;
  ctx.lineCap = 'round';
  for (const st of strokes) {
    if (!st.weldable) continue;
    if (st.cum0 >= s) break;
    const end = Math.min(s, st.cum0 + st.len);
    for (let i = 1; i < st.pts.length; i++) {
      const mid = st.cum0 + st.cum[i];
      if (mid > end + 0.001) break;
      const age = t - weldTimeAt(mid);
      ctx.globalAlpha = i % 2 === 0 ? 1 : 0.82;
      ctx.strokeStyle = beadColor(age);
      ctx.lineWidth = BEAD_W;
      ctx.beginPath();
      ctx.moveTo(st.pts[i - 1][0], st.pts[i - 1][1]);
      ctx.lineTo(st.pts[i][0], st.pts[i][1]);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawClamps() {
  for (const [fx, fy] of fixtures) {
    ctx.fillStyle = '#2c313a';
    ctx.fillRect(fx - 7, fy - 38, 14, 32);
    ctx.fillStyle = '#4a515c';
    ctx.beginPath();
    ctx.arc(fx, fy - 38, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20242b';
    ctx.fillRect(fx - 15, fy + 7, 30, 5);
  }
}

function updateSparks(t, dt) {
  const s = weldLen(t);
  const at = pointAt(s);
  const welding = t >= PRE_HOLD && t < WELD_END && s < TOTAL && at.weldable;
  if (welding) {
    spawnAcc += SPARK_RATE * dt;
    const tx = Math.cos(at.ang);
    const ty = Math.sin(at.ang);
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      const along = (random() * 2 - 1) * 130;
      const side = (random() * 2 - 1) * 110;
      const up = 60 + random() * 160;
      sparks.push({
        x: at.x,
        y: at.y,
        vx: tx * along - ty * side,
        vy: ty * along + tx * side - up,
        life: SPARK_LIFE,
      });
    }
  } else {
    spawnAcc = 0;
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy += SPARK_GRAVITY * dt;
    sp.life -= dt;
    if (sp.y >= benchY + 4 && sp.vy > 0) {
      if (flecks.length < 260) {
        flecks.push({ x: sp.x, y: benchY + 5 + random() * 12, r: 1.4 + random() * 1.6 });
      }
      sparks.splice(i, 1);
    } else if (sp.life <= 0) {
      sparks.splice(i, 1);
    }
  }
}

function drawSparks() {
  ctx.lineCap = 'round';
  for (const sp of sparks) {
    const u = Math.max(0, sp.life / SPARK_LIFE);
    ctx.strokeStyle = u > 0.5 ? 'rgba(255,243,196,0.95)' : 'rgba(255,138,58,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(sp.x - sp.vx * 0.016, sp.y - sp.vy * 0.016);
    ctx.stroke();
  }
}

function drawFlecks() {
  ctx.fillStyle = '#3a332b';
  for (const f of flecks) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTorch(t, at) {
  let px;
  let py;
  let ang;
  if (t < PRE_HOLD) {
    px = W * 0.3;
    py = benchY + 42;
    ang = -0.06;
  } else if (t >= WELD_END) {
    px = W * 0.66;
    py = benchY + 42;
    ang = Math.PI + 0.06;
  } else {
    px = at.x;
    py = at.y;
    ang = at.ang;
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.fillStyle = '#1f232a';
  ctx.fillRect(-88, -9, 54, 18);
  ctx.fillStyle = '#2f353d';
  ctx.fillRect(-40, -6.5, 40, 13);
  ctx.fillStyle = '#cfd5dd';
  ctx.fillRect(-13, -4.5, 15, 9);
  ctx.fillStyle = '#8f96a0';
  ctx.fillRect(2, -3, 6, 6);
  ctx.restore();
}

function drawArc(at, flick) {
  const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, 62);
  g.addColorStop(0, `rgba(255,255,255,${(0.95 * flick).toFixed(3)})`);
  g.addColorStop(0.35, `rgba(178,224,255,${(0.42 * flick).toFixed(3)})`);
  g.addColorStop(1, 'rgba(178,224,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(at.x, at.y, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${flick.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(at.x, at.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPilot(t) {
  const px = W * 0.3 + 12;
  const py = benchY + 42;
  const a = 0.3 + 0.18 * Math.sin(t * 41);
  const g = ctx.createRadialGradient(px, py, 0, px, py, 14);
  g.addColorStop(0, `rgba(255,190,120,${a.toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py, 14, 0, Math.PI * 2);
  ctx.fill();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);

  // Wall
  const wall = ctx.createLinearGradient(0, 0, 0, benchY);
  wall.addColorStop(0, '#1a1e24');
  wall.addColorStop(1, '#252b34');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, benchY);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 85; x < W; x += 170) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, benchY);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 0.3 * H);
  ctx.lineTo(W, 0.3 * H);
  ctx.stroke();

  const s = weldLen(t);
  const at = pointAt(s);
  const welding = t >= PRE_HOLD && t < WELD_END && s < TOTAL && at.weldable;
  const flick = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 93) * Math.sin(t * 57 + 2.1));

  if (welding) {
    const glow = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, 430);
    glow.addColorStop(0, `rgba(255,196,128,${(0.2 * flick).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255,196,128,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  // Bench and jig
  ctx.fillStyle = '#5c4f42';
  ctx.fillRect(0, benchY, W, 22);
  ctx.fillStyle = '#332d26';
  ctx.fillRect(0, benchY + 22, W, H - benchY - 22);
  ctx.fillStyle = 'rgba(255,228,190,0.28)';
  ctx.fillRect(0, benchY, W, 2);
  ctx.fillStyle = '#2a251f';
  for (let x = 24; x < W; x += 46) {
    ctx.beginPath();
    ctx.arc(x, benchY + 9, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 18, benchY + 17, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const pool = ctx.createRadialGradient(W * 0.5, benchY, 0, W * 0.5, benchY, 620);
  pool.addColorStop(0, 'rgba(255,216,170,0.13)');
  pool.addColorStop(1, 'rgba(255,216,170,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  drawFlecks();
  drawRods();
  drawBead(t, s);
  drawClamps();
  drawSparks();
  drawTorch(t, at);
  if (welding) drawArc(at, flick);
  else if (t < PRE_HOLD) drawPilot(t);
  if (welding) {
    ctx.fillStyle = `rgba(255,241,214,${(0.1 * flick).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function sizing() {
  const box = stage.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(240, Math.round(box.height));
  benchY = Math.round(WORD_BOTTOM * H);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildScene();
  flecks = [];
}

function frame(nowMs) {
  if (clock0 === null) clock0 = nowMs;
  const t = (nowMs - clock0) / 1000; // the clock is made here, in seconds, once
  const dt = lastT === null ? 0.016 : Math.min(0.05, Math.max(0, t - lastT));
  lastT = t;
  updateSparks(t, dt);
  render(t);
  requestAnimationFrame(frame);
}

sizing();
window.addEventListener('resize', sizing);
render(0);
requestAnimationFrame(frame);
