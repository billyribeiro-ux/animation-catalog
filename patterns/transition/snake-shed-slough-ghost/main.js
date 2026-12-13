/**
 * Slough-shed transition. One wall clock runs the whole shed: on click the old page's coat
 * lifts off as one translucent sheet and slides down the page, inverting as it goes — a
 * rolled lip along its free edge with the old scales faintly showing on its inside, creases
 * across its gathered face, a soft shadow on the fresh scales beneath, and the snout end
 * leading — while the fresh scaled view is uncovered behind it. It gathers into the clear
 * column between the lede and the polaroid, hangs there a beat, then drops to the foot,
 * crumples and comes to rest lying along the bottom of the new page, where it stays.
 * Everything is drawn on one canvas as a pure function of the shed clock, so the resting
 * skin holds its pose for good.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PEEL_AT = 0.25;    // seconds after the click when the coat starts to lift at the snout
const PEEL_MID = 1.0;    // seconds when the sheet has fully gathered in the clear and holds
const SETTLE_AT = 1.6;   // seconds when the empty skin drops to the foot and crumples
const SETTLE_TIME = 0.4; // seconds for the skin to settle into its resting crumple
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const canvas = document.querySelector('[data-slough]');
const ctx = canvas.getContext('2d');
const shedBtn = document.querySelector('.shed-btn');
const regrowBtn = document.querySelector('.regrow-btn');

let W = 1;
let H = 1;
let dpr = 1;
const readSize = () => {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
};
readSize();
window.addEventListener('resize', readSize);

const REST_T = SETTLE_AT + SETTLE_TIME;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, u) => a + (b - a) * u;
const easeOut = (u) => u * (2 - u);
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);
const smooth = (u) => u * u * (3 - 2 * u);

// The skin's three key poses: the coat lying flat on the old page, the gathered inside-out
// sheet at the end of the peel, and the emptied skin resting crumpled at the foot of the new
// page. yT/yB: top and bottom of the sheet; cx: centre; wT/wB: width at top and at the
// crumpled end; lip: thickness of the rolled free edge; hx/hy/rot/hr: the snout head;
// bunch: how far the skin has crumpled into its resting lie.
function poses() {
  return [
    { yT: 0.010 * H, yB: 0.985 * H, cx: 0.500 * W, wT: 1.30 * W, wB: 1.24 * W, bunch: 0.12, alpha: 0.22, lip: 18, hx: 0.520 * W, hy: 0.988 * H, rot: 4, hr: 20 },
    { yT: 0.576 * H, yB: 0.910 * H, cx: 0.574 * W, wT: 0.266 * W, wB: 0.200 * W, bunch: 0.55, alpha: 0.60, lip: 27, hx: 0.594 * W, hy: 0.938 * H, rot: 14, hr: 25 },
    { yT: 0.868 * H, yB: 0.968 * H, cx: 0.465 * W, wT: 0.46 * W, wB: 0.44 * W, bunch: 1.00, alpha: 0.55, lip: 16, hx: 0.664 * W, hy: 0.925 * H, rot: 84, hr: 24 }
  ];
}

const mix = (a, b, u) => {
  const o = {};
  for (const k in a) o[k] = lerp(a[k], b[k], u);
  return o;
};

// The drop to the foot descends first and only then slides left and widens, so the skin
// never sweeps across the lede, the button or the polaroid on its way down.
function settleMix(a, b, v) {
  const uLate = easeOutCubic(clamp01((v - 0.45) / 0.55));
  const o = {};
  for (const k in a) o[k] = lerp(a[k], b[k], k === 'cx' || k === 'wT' || k === 'wB' ? uLate : v);
  return o;
}

function poseAt(t) {
  const P = poses();
  if (t <= PEEL_AT) return P[0];
  if (t <= PEEL_MID) return mix(P[0], P[1], easeOut(clamp01((t - PEEL_AT) / (PEEL_MID - PEEL_AT))));
  if (t <= SETTLE_AT) return P[1];
  return settleMix(P[1], P[2], easeOutCubic(clamp01((t - SETTLE_AT) / SETTLE_TIME)));
}

// Fixed wobble tables keep every frame — and every capture — deterministic.
const WAV_L = [-12, 7, -9, 11, -6, 9, -11, -4];
const WAV_R = [9, -8, 12, -5, 10, -9, 7, 5];
const BUMPS = [2, 9, 3, 15, 5, 11, 1];
const TOP_W = [0, 3, -2, 4, 1];
const ROWS = 7;

function geometry(s) {
  const wobble = 0.45 + 0.55 * s.bunch;
  const rows = [];
  for (let i = 0; i <= ROWS; i++) {
    const v = i / ROWS;
    const y = lerp(s.yT, s.yB, v);
    const half = lerp(s.wT, s.wB, smooth(v)) / 2;
    const amp = wobble * (0.35 + 0.65 * v);
    rows.push([s.cx - half + WAV_L[i] * amp, y, s.cx + half + WAV_R[i] * amp, y]);
  }
  const top = [];
  for (let i = 0; i <= 4; i++) {
    const v = i / 4;
    top.push([lerp(rows[0][0] + 12, rows[0][2] - 12, v), s.yT + TOP_W[i]]);
  }
  const bot = [];
  for (let i = 0; i <= 6; i++) {
    const v = i / 6;
    bot.push([lerp(rows[ROWS][0] + 16, rows[ROWS][2] - 16, v), s.yB + 3 + BUMPS[i] * s.bunch]);
  }
  return { rows, top, bot };
}

// x of a sheet edge partway down, reusing the row interpolation
function sideX(rows, v, side) {
  const i = Math.min(ROWS - 1, Math.floor(v * ROWS));
  const f = v * ROWS - i;
  const a = side < 0 ? rows[i][0] : rows[i][2];
  const b = side < 0 ? rows[i + 1][0] : rows[i + 1][2];
  return lerp(a, b, f);
}

function yAlong(pts, x) {
  for (let i = 0; i < pts.length - 1; i++) {
    if (x >= pts[i][0] && x <= pts[i + 1][0]) {
      const f = (x - pts[i][0]) / Math.max(1e-3, pts[i + 1][0] - pts[i][0]);
      return lerp(pts[i][1], pts[i + 1][1], f);
    }
  }
  return pts[pts.length - 1][1];
}

// an open curve running smoothly through the given points
function curveThrough(pts) {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    p.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  p.lineTo(last[0], last[1]);
  return p;
}

function outlinePath(s) {
  const { rows, top, bot } = geometry(s);
  const pts = [];
  for (const pt of top) pts.push(pt);
  for (let i = 1; i <= ROWS; i++) pts.push([rows[i][2], rows[i][3]]);
  for (let i = bot.length - 1; i >= 1; i--) pts.push(bot[i]);
  for (let i = ROWS - 1; i >= 0; i--) pts.push([rows[i][0], rows[i][3]]);
  const p = curveThrough(pts);
  p.closePath();
  return { path: p, rows, top, bot };
}

function strokeCrease(xl, yl, xr, yr, sag, k, A) {
  const p = new Path2D();
  p.moveTo(xl, yl);
  p.quadraticCurveTo((xl + xr) / 2, (yl + yr) / 2 + sag, xr, yr);
  ctx.lineCap = 'round';
  for (const [w, a] of [[13, 0.22], [6, 0.34], [2.2, 0.55]]) {
    ctx.strokeStyle = `rgba(96, 88, 60, ${a * A * k})`;
    ctx.lineWidth = w;
    ctx.stroke(p);
  }
  ctx.save();
  ctx.translate(0, 5);
  ctx.strokeStyle = `rgba(255, 252, 241, ${0.32 * A * k})`;
  ctx.lineWidth = 3;
  ctx.stroke(p);
  ctx.restore();
}

function drawSkin(s) {
  const { path, rows, top, bot } = outlinePath(s);
  const A = s.alpha;

  // the soft shadow the lifted skin throws on the fresh scales beneath it
  ctx.save();
  ctx.filter = 'blur(11px)';
  ctx.translate(lerp(15, 8, s.bunch), lerp(26, 11, s.bunch));
  ctx.fillStyle = 'rgba(5, 26, 15, 0.44)';
  ctx.fill(path);
  ctx.restore();
  // a tighter contact shadow just under the crumpled edge
  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.translate(6, lerp(15, 8, s.bunch));
  ctx.fillStyle = 'rgba(5, 26, 15, 0.22)';
  ctx.fill(path);
  ctx.restore();

  // the translucent skin itself: paler and airier at its top, denser where it has crumpled
  const g = ctx.createLinearGradient(0, s.yT, 0, s.yB);
  g.addColorStop(0, `rgba(246, 241, 226, ${0.62 * A})`);
  g.addColorStop(0.55, `rgba(238, 231, 206, ${0.7 * A})`);
  g.addColorStop(1, `rgba(224, 216, 189, ${0.82 * A})`);
  ctx.fillStyle = g;
  ctx.fill(path);

  // the old page's scale pattern ghosting through the sheet
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = `rgba(148, 138, 104, ${0.18 * A})`;
  ctx.lineWidth = 1.4;
  let row = 0;
  for (let y = s.yT + 8; y < s.yB; y += 15, row++) {
    const off = row % 2 ? 10 : 0;
    for (let x = s.cx - s.wT / 2 - 20 + off; x < s.cx + s.wT / 2 + 20; x += 21) {
      ctx.beginPath();
      ctx.arc(x, y, 6.5, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();
    }
  }
  ctx.restore();

  // creases running across the lifted skin — deeper as it crumples
  const creases = [
    { f: 0.28, sag: 16 },
    { f: 0.5, sag: 24 },
    { f: 0.72, sag: 12 }
  ];
  if (s.bunch > 0.6) creases.push({ f: 0.88, sag: 10, k: (s.bunch - 0.6) / 0.4 });
  for (const c of creases) {
    const y = lerp(s.yT, s.yB, c.f);
    strokeCrease(
      sideX(rows, c.f, -1) + 4, y,
      sideX(rows, c.f, 1) - 4, y + 2,
      c.sag * (0.5 + 0.6 * s.bunch), c.k || 1, A
    );
  }

  // the gathered shade near the crumpled end
  const gg = ctx.createLinearGradient(0, lerp(s.yT, s.yB, 0.6), 0, s.yB + 6);
  gg.addColorStop(0, 'rgba(120, 110, 80, 0)');
  gg.addColorStop(1, `rgba(120, 110, 80, ${0.14 * A})`);
  ctx.fillStyle = gg;
  ctx.fill(path);

  // a fold of skin lying over itself once it rests crumpled
  const foldK = clamp01((s.bunch - 0.55) / 0.45);
  if (foldK > 0) {
    const bw = s.wB / 2;
    const fy = s.yT;
    const fp = curveThrough([
      [s.cx - bw * 0.7, fy + 24],
      [s.cx - bw * 0.3, fy + 10],
      [s.cx + bw * 0.1, fy + 22],
      [s.cx - bw * 0.15, fy + 40],
      [s.cx - bw * 0.58, fy + 44],
      [s.cx - bw * 0.82, fy + 36],
      [s.cx - bw * 0.7, fy + 24]
    ]);
    ctx.fillStyle = `rgba(238, 231, 206, ${0.42 * A * foldK})`;
    ctx.fill(fp);
    ctx.strokeStyle = `rgba(96, 88, 60, ${0.22 * A * foldK})`;
    ctx.lineWidth = 1.6;
    ctx.stroke(fp);
  }

  // the rolled, inside-out lip along the free edge
  const lipY = bot.map(([x, y]) => [x, y - s.lip * 0.3]);
  const lp = curveThrough(lipY);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, a] of [[s.lip + 9, 0.5], [s.lip, 0.68]]) {
    ctx.strokeStyle = `rgba(234, 227, 203, ${a * A})`;
    ctx.lineWidth = w;
    ctx.stroke(lp);
  }
  ctx.save();
  ctx.translate(0, -s.lip * 0.28);
  ctx.strokeStyle = `rgba(255, 253, 245, ${0.6 * A})`;
  ctx.lineWidth = 3.5;
  ctx.stroke(lp);
  ctx.restore();
  ctx.save();
  ctx.translate(0, s.lip * 0.3);
  ctx.strokeStyle = `rgba(96, 88, 60, ${0.34 * A})`;
  ctx.lineWidth = 4.5;
  ctx.stroke(lp);
  ctx.restore();
  ctx.strokeStyle = `rgba(110, 102, 74, ${0.48 * A})`;
  ctx.lineWidth = 1.4;
  ctx.stroke(lp);
  // the old scale pattern faintly visible on the inside of the rolled lip
  ctx.strokeStyle = `rgba(148, 138, 104, ${0.5 * A})`;
  ctx.lineWidth = 1.6;
  for (let i = 0; i <= 11; i++) {
    const x = lerp(bot[0][0] + 6, bot[bot.length - 1][0] - 6, i / 11);
    ctx.beginPath();
    ctx.arc(x, yAlong(lipY, x) - 1, 5, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
  }

  // a slightly rolled hem along the trailing edge where the skin hangs
  const tp = curveThrough(top);
  ctx.strokeStyle = `rgba(241, 235, 213, ${0.4 * A})`;
  ctx.lineWidth = 7;
  ctx.stroke(tp);
  ctx.strokeStyle = `rgba(110, 102, 74, ${0.32 * A})`;
  ctx.lineWidth = 1.3;
  ctx.stroke(tp);

  // the snout end of the skin, a rounded head, riding at the leading end
  const ha = (s.rot * Math.PI) / 180;
  ctx.save();
  ctx.filter = 'blur(7px)';
  ctx.translate(s.hx + 5, s.hy + 8);
  ctx.rotate(ha);
  ctx.beginPath();
  ctx.ellipse(0, 0, s.hr * 0.95, s.hr * 1.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(5, 26, 15, 0.38)';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(s.hx, s.hy);
  ctx.rotate(ha);
  ctx.beginPath();
  ctx.ellipse(0, 0, s.hr * 0.85, s.hr * 1.22, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(240, 234, 211, ${0.74 * A})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(110, 102, 74, ${0.56 * A})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // the doubled layer of the turned skin inside the head
  ctx.beginPath();
  ctx.ellipse(0, s.hr * 0.18, s.hr * 0.58, s.hr * 0.85, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(224, 216, 189, ${0.5 * A})`;
  ctx.fill();
  // eye spots
  ctx.fillStyle = `rgba(72, 66, 46, ${0.55 * A})`;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sx * s.hr * 0.5, s.hr * 0.12, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // shade at the snout tip
  ctx.strokeStyle = `rgba(96, 88, 60, ${0.4 * A})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, s.hr * 0.55, s.hr * 0.62, Math.PI * 0.25, Math.PI * 0.75);
  ctx.stroke();
  ctx.restore();
}

const clock = { start: -1 };

function apply(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  drawSkin(poseAt(Math.min(t, REST_T)));
  // the old page fades as its coat lifts clear of it
  viewA.style.opacity = (1 - clamp01((t - PEEL_AT) / 0.4)).toFixed(3);
}

function frame(now) {
  if (clock.start >= 0) apply((now - clock.start) / 1000);
  requestAnimationFrame(frame);
}

function reset() {
  clock.start = -1;
  viewA.style.opacity = '1';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
}
reset();
requestAnimationFrame(frame);

shedBtn.addEventListener('click', () => {
  if (clock.start < 0) clock.start = performance.now();
});
regrowBtn.addEventListener('click', reset);
