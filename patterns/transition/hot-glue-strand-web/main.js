/**
 * Hot glue strand web transition. A glue gun hangs from a workshop cord. On click it lifts,
 * wanders the frame laying one translucent strand per pass — each strand sagging slack with
 * lensing highlights — until the web is full; then the strands part to the edges and the new
 * page shows through. Every state is a pure function of t, seconds since the click
 * (t = 0 is the page with its first strands, captured before the press).
 */

// --- Tunables ---------------------------------------------------------------------------------
const SAG = 0.1;          // strand slack, as a share of its span
const SETTLE_SAG = 0.25;  // seconds for a fresh strand to sag slack
const BUILD_END = 1.04;   // last strand laid
const PART_AT = 1.5;      // when the strands start parting to the edges
const PART_STEP = 0.012;  // stagger between strands parting
const PART_T = 0.34;      // seconds a strand takes to part
const SWAP_AT = 1.55;     // the page beneath swaps while the web parts
const SWAP_T = 0.3;
const HOME_AT = 1.55;     // gun flies back to its cord rest
const HOME_END = 1.95;
const REST = [0.88, 0.52];
const CORD_TOP = [0.97, 0.02];
const REST_H = 2.68;      // rest heading: nozzle hangs left, a touch down
const GUN_SCALE = 1.15;
const NOSE = 92;          // px from gun centre to nozzle tip
// anchors the web is strung between, as fractions of the viewport
const AF = [
  [0.06, 0.10], [0.30, 0.04], [0.55, 0.06], [0.80, 0.08],
  [0.94, 0.16], [0.96, 0.45], [0.92, 0.80],
  [0.70, 0.94], [0.40, 0.96], [0.12, 0.92],
  [0.04, 0.68], [0.05, 0.36],
];
const PRE = [[1, 7], [2, 9]];                       // strands already laid at load
const LEGS = [[3, 4], [4, 6], [6, 7], [7, 9], [9, 11], [11, 3], [3, 0], [0, 5]];
const LEG_T = [0.15, 0.25, 0.35, 0.45, 0.55, 0.66, 0.79, 0.9];
const LEG_D = [0.1, 0.1, 0.1, 0.1, 0.11, 0.13, 0.11, 0.14];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-web]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const plateA = document.querySelector('[data-plateA]');
const plateB = document.querySelector('[data-plateB]');
const panelA = document.querySelector('[data-panelA]');
const panelB = document.querySelector('[data-panelB]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let vw = 1;
let vh = 1;
const X = (f) => f * vw;
const Y = (f) => f * vh;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};
const angLerp = (a, b, u) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * u;
};

function measure() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// the gun's whole route as timed segments; the wet ones drag a trailing strand
const SEG = [{ a: REST, b: AF[3], t0: 0.05, t1: 0.18, wet: false }];
LEGS.forEach(([a, b], k) => SEG.push({ a: AF[a], b: AF[b], t0: LEG_T[k], t1: LEG_T[k] + LEG_D[k], wet: true }));
SEG.push({ a: AF[5], b: [0.955, 0.465], t0: 1.04, t1: 1.55, wet: false });
SEG.push({ a: AF[5], b: REST, t0: HOME_AT, t1: HOME_END, wet: false });

const dir = (s) => Math.atan2(Y(s.b[1]) - Y(s.a[1]), X(s.b[0]) - X(s.a[0]));

function gunAt(t) {
  if (t <= SEG[0].t0) return { x: X(REST[0]), y: Y(REST[1]), h: REST_H, wet: false };
  for (let k = 0; k < SEG.length; k++) {
    const s = SEG[k];
    if (t < s.t1) {
      const u = smooth((t - s.t0) / (s.t1 - s.t0));
      const h = dir(s);
      const prev = k === 0 ? REST_H : dir(SEG[k - 1]);
      const hh = u < 0.3 ? angLerp(prev, h, u / 0.3) : h;
      const out = { x: lerp(X(s.a[0]), X(s.b[0]), u), y: lerp(Y(s.a[1]), Y(s.b[1]), u), h: hh, wet: false };
      if (s.wet && u < 1) {
        const nx = out.x + Math.cos(hh) * NOSE;
        const ny = out.y + Math.sin(hh) * NOSE;
        const d = Math.hypot(nx - X(s.a[0]), ny - Y(s.a[1]));
        out.wet = true;
        out.trail = { x0: X(s.a[0]), y0: Y(s.a[1]), x1: nx, y1: ny, sag: d * 0.045, alpha: 0.95 };
      }
      return out;
    }
  }
  return { x: X(REST[0]), y: Y(REST[1]), h: REST_H, wet: false };
}

const laidAt = (i) => (i < PRE.length ? -1 : LEG_T[i - PRE.length] + LEG_D[i - PRE.length]);

function strandGeom(i, t) {
  const src = i < PRE.length ? PRE[i] : LEGS[i - PRE.length];
  let x0 = X(AF[src[0]][0]);
  let y0 = Y(AF[src[0]][1]);
  let x1 = X(AF[src[1]][0]);
  let y1 = Y(AF[src[1]][1]);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const la = laidAt(i);
  let sag = len * SAG;
  if (la >= 0) sag = lerp(len * 0.04, sag, clamp01((t - la) / SETTLE_SAG));
  let alpha = 0.95;
  let bow = 0;
  const pt = smooth((t - (PART_AT + i * PART_STEP)) / PART_T);
  if (pt > 0) {
    // five strands gather into a staggered loop of glue at each edge; the middle stays clear
    const k = i % 5;
    const left = i < 5;
    const xr = left ? 12 + k * 6 : vw - (12 + k * 6);
    x0 = lerp(x0, xr, pt);
    x1 = lerp(x1, xr, pt);
    // each gathered strand runs most of the height: one that lay along the top or bottom of
    // the frame would keep both ends at one height and shrink to a tick
    y0 = lerp(y0, 28 + k * 26, pt);
    y1 = lerp(y1, vh - 28 - ((i * 2) % 5) * 26, pt);
    bow = lerp(0, (11 + k * 5) * (left ? 1 : -1), pt);
    sag = lerp(sag, 12 + k * 5, pt);
    alpha = lerp(alpha, 0.9, pt);
  }
  return { x0, y0, x1, y1, sag, bow, alpha };
}

function drawStrand(g) {
  const mx = (g.x0 + g.x1) / 2 + (g.bow || 0);
  const my = (g.y0 + g.y1) / 2 + g.sag;
  ctx.beginPath();
  ctx.moveTo(g.x0, g.y0);
  ctx.quadraticCurveTo(mx, my, g.x1, g.y1);
  ctx.lineWidth = 7;
  ctx.strokeStyle = `rgba(96, 52, 10, ${0.55 * g.alpha})`;
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = `rgba(214, 140, 44, ${0.9 * g.alpha})`;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `rgba(255, 244, 220, ${g.alpha})`;
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = `rgba(255, 252, 244, ${0.95 * g.alpha})`;
  for (const u of [0.18, 0.42, 0.64, 0.85]) {
    const iu = 1 - u;
    const qx = iu * iu * g.x0 + 2 * iu * u * mx + u * u * g.x1;
    const qy = iu * iu * g.y0 + 2 * iu * u * my + u * u * g.y1;
    const dx = 2 * iu * (mx - g.x0) + 2 * u * (g.x1 - mx);
    const dy = 2 * iu * (my - g.y0) + 2 * u * (g.y1 - my);
    const dl = Math.hypot(dx, dy) || 1;
    ctx.beginPath();
    ctx.moveTo(qx - (dx / dl) * 7, qy - (dy / dl) * 7);
    ctx.lineTo(qx + (dx / dl) * 7, qy + (dy / dl) * 7);
    ctx.stroke();
  }
}

function drawGun(g) {
  const S = GUN_SCALE;
  const rx = g.x - Math.cos(g.h) * 44 * S;
  const ry = g.y - Math.sin(g.h) * 44 * S;
  const cx = X(CORD_TOP[0]);
  const cy = Y(CORD_TOP[1]);
  const d = Math.hypot(rx - cx, ry - cy);
  const mx = (rx + cx) / 2;
  const my = (ry + cy) / 2 + 24 + d * 0.08;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.quadraticCurveTo(mx, my, rx, ry);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(52, 38, 22, 0.9)';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.quadraticCurveTo(mx, my, rx, ry);
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(255, 232, 200, 0.35)';
  ctx.stroke();
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.h);
  ctx.scale(S, S);
  ctx.beginPath();
  ctx.roundRect(-64, -5, 26, 10, 4);
  ctx.fillStyle = '#d9cfae';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(60, 44, 24, 0.8)';
  ctx.stroke();
  ctx.save();
  ctx.translate(-26, 12);
  ctx.rotate(0.35);
  ctx.beginPath();
  ctx.roundRect(-8, 0, 17, 34, 7);
  ctx.fillStyle = '#241a10';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(-44, -15, 88, 30, 10);
  ctx.fillStyle = '#37291c';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#191008';
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-38, -10, 74, 5, 2.5);
  ctx.fillStyle = 'rgba(255, 226, 180, 0.28)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 15);
  ctx.quadraticCurveTo(16, 15, 14, 27);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#c99e56';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(44, -7);
  ctx.lineTo(74, -3.5);
  ctx.lineTo(74, 3.5);
  ctx.lineTo(44, 7);
  ctx.closePath();
  ctx.fillStyle = '#b7a684';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#191008';
  ctx.stroke();
  if (g.wet) {
    ctx.beginPath();
    ctx.arc(78, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 186, 92, 0.95)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(78, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 186, 92, 0.25)';
    ctx.fill();
  }
  ctx.restore();
}

let lastChip = '';

function draw(t) {
  ctx.clearRect(0, 0, vw, vh);
  const g = gunAt(t);
  const total = PRE.length + LEGS.length;
  let laid = 0;
  for (let i = 0; i < total; i++) {
    const la = laidAt(i);
    if (la >= 0 && t < la) continue;
    laid++;
    drawStrand(strandGeom(i, t));
  }
  if (g.trail) drawStrand(g.trail);
  drawGun(g);
  const txt = `${laid} LAID · ${g.trail ? 1 : 0} WET`;
  if (txt !== lastChip) {
    chipEl.textContent = txt;
    lastChip = txt;
  }
  plateA.style.opacity = (1 - smooth((t - SWAP_AT) / SWAP_T)).toFixed(3);
  plateB.style.opacity = smooth((t - SWAP_AT) / SWAP_T).toFixed(3);
  const aOp = 1 - smooth((t - 1.52) / 0.26);
  panelA.style.opacity = aOp.toFixed(3);
  panelA.style.visibility = aOp < 0.02 ? 'hidden' : 'visible';
  const bOp = smooth((t - 1.64) / 0.26);
  panelB.style.opacity = bOp.toFixed(3);
  panelB.style.visibility = bOp < 0.02 ? 'hidden' : 'visible';
}

let clickAt = null;

function frame() {
  const raw = clickAt ? (performance.now() - clickAt) / 1000 : 0;
  draw(raw > 2.5 ? 2.5 : Math.max(0, raw));
  requestAnimationFrame(frame);
}

document.querySelector('[data-run]').addEventListener('click', () => {
  clickAt = performance.now();
});
document.querySelector('[data-reset]').addEventListener('click', () => {
  clickAt = null;
});
window.addEventListener('resize', measure);

measure();
requestAnimationFrame(frame);
