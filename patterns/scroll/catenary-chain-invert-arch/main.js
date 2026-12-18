/**
 * Catenary → arch. Scroll loads a chain hung between two stone posts; its sag prints in
 * ink on a pinned vellum sheet; at the turn the sheet flips and the same curve rises as
 * a brick arch, signed at the springing. Every frame is a pure function of scroll
 * progress, so the page settles the instant the scroll stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;     // scroll track length, in viewport heights
const SAG_START = 0.14;   // chain sag at rest, fraction of stage height
const SAG_MAX = 0.26;     // chain sag under full load
const SAG_END = 0.34;     // scroll progress where the sag settles
const PRINT_START = 0.06; // the pen touches the vellum
const PRINT_END = 0.42;   // the ink curve is complete
const BLEED_END = 0.54;   // bleed fully pooled at the low point
const FLIP_START = 0.58;  // the sheet flip begins
const FLIP_MID = 0.66;    // sheet edge-on
const FLIP_END = 0.74;    // arch side showing
const BUILD_END = 0.96;   // keystone seated
const SIGN_START = 0.88;  // the signature starts signing
const LINKS = 46;         // links in the chain
const VOISSOIRS = 13;     // stones in the arch ring
// ---------------------------------------------------------------------------------------------

const PAPER = '#eae0cc';
const DESK = '#e0d2b4';
const SHEET = '#f7f0de';
const INK = '#241b10';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a || 1), 0, 1);
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t);

function makeRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Terracotta per voussoir, fixed once so every frame tints the same stone alike.
const stoneRand = makeRand(11);
const STONE_TINTS = Array.from({ length: VOISSOIRS }, () => {
  const t = stoneRand();
  return t < 0.33 ? '#b5552e' : t < 0.72 ? '#c26a3d' : '#a04a27';
});
// Loose links of the pile, positions fixed once.
const heapRand = makeRand(23);
const HEAP_LINKS = [];
while (HEAP_LINKS.length < 42) {
  const dx = heapRand() * 2 - 1;
  const dy = heapRand() * 0.92;
  if (dx * dx + (dy * 1.25) * (dy * 1.25) <= 1) HEAP_LINKS.push([dx, dy, heapRand() * Math.PI, 0.75 + heapRand() * 0.5]);
}

// Catenary constant from half span and sag (bisection; the sag shrinks as a grows).
function catenaryA(halfSpan, sag) {
  let lo = 2;
  let hi = Math.max(40, halfSpan * 60);
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (mid * (Math.cosh(halfSpan / mid) - 1) > sag) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// The settled chain's sag-to-half-span ratio. The ink print and the raised arch are both
// scaled copies of that one settled curve, so the plate prints the chain it traces.
function chainSagRatio() {
  const postW = 0.042 * W;
  const halfSpan = (0.8 * W - postW) / 2;
  return (SAG_MAX * H) / halfSpan;
}

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const labelEl = document.querySelector('[data-chip-label]');
const pctEl = document.querySelector('[data-pct]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1280;
let H = 720;
let U = 1;

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.6, 1.3);
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawSheetFront(hwd, hhd, p) {
  ctx.fillStyle = 'rgba(36,27,16,0.82)';
  ctx.font = `600 ${12.5 * U}px 'Inter', sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PLATE I — CATENARIA', -hwd + 22 * U, -hhd + 52 * U);

  const aw = hwd * 0.8;
  const springY = -hhd * 0.05;
  const sag = aw * chainSagRatio(); // a scaled copy of the settled chain, same sag ratio
  const a = catenaryA(aw, sag);
  const r = seg(p, PRINT_START, PRINT_END);
  if (r > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-aw, springY - 40 * U, 2 * aw * r, sag + 80 * U);
    ctx.clip();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4 * U;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const x = -aw + (2 * aw * i) / 90;
      const y = springY + a * (Math.cosh(aw / a) - Math.cosh(x / a));
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    // the pen nib, only while the line is being drawn
    if (r < 1) {
      const px = -aw + 2 * aw * r;
      const py = springY + a * (Math.cosh(aw / a) - Math.cosh(px / a));
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(px, py, 4 * U, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // ink bleed pooling at the lowest point
  const bb = seg(p, PRINT_END, BLEED_END);
  if (bb > 0) {
    const py = springY + sag;
    const g = ctx.createRadialGradient(0, py, 1, 0, py, 44 * U);
    g.addColorStop(0, `rgba(36,27,16,${0.88 * bb})`);
    g.addColorStop(0.55, `rgba(36,27,16,${0.35 * bb})`);
    g.addColorStop(1, 'rgba(36,27,16,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, py, 46 * U, 15 * U, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // a note under the right branch of the printed curve, its leader landing on the curve's
  // lowest point, where the ink pools
  const nb = seg(p, PRINT_END - 0.06, PRINT_END + 0.04);
  if (nb > 0) {
    ctx.globalAlpha = nb;
    ctx.fillStyle = 'rgba(36,27,16,0.78)';
    ctx.font = `italic 400 ${14 * U}px 'Lora', serif`;
    ctx.textAlign = 'right';
    const lx = hwd - 34 * U;
    const ly = hhd - 16 * U;
    const note = 'its lowest point, pooled in ink';
    ctx.fillText(note, lx, ly);
    ctx.strokeStyle = 'rgba(36,27,16,0.55)';
    ctx.lineWidth = 1.1;
    // the leader leaves the note's top-left corner, above the letters, and its end lands on
    // the curve's lowest point, in the pooled ink
    const nw = ctx.measureText(note).width;
    line(lx - nw - 6 * U, ly - 16 * U, 0, springY + sag);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function drawSheetBack(hwd, hhd, p) {
  ctx.fillStyle = 'rgba(36,27,16,0.82)';
  ctx.font = `600 ${12.5 * U}px 'Inter', sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PLATE II — ARCUS', -hwd + 22 * U, -hhd + 52 * U);

  const aw = hwd * 0.8;
  const springY = hhd * 0.3;
  const sag = aw * chainSagRatio(); // the printed line, raised again: same curve, mirrored
  const a = catenaryA(aw, sag);
  const yIn = (x) => springY - sag + a * (Math.cosh(x / a) - 1);
  const outerT = hhd * 0.135;
  const buildP = seg(p, FLIP_END, BUILD_END);

  // springing line, hatched ground under both ends
  ctx.strokeStyle = 'rgba(36,27,16,0.5)';
  ctx.lineWidth = 1.2;
  line(-aw - 26 * U, springY + 9 * U, aw + 26 * U, springY + 9 * U);
  ctx.strokeStyle = 'rgba(36,27,16,0.28)';
  for (let x = -aw - 24 * U; x < -aw + 40 * U; x += 9 * U) line(x, springY + 10 * U, x - 10 * U, springY + 22 * U);
  for (let x = aw - 40 * U; x < aw + 24 * U; x += 9 * U) line(x, springY + 10 * U, x - 10 * U, springY + 22 * U);

  const stones = [];
  for (let i = 0; i < VOISSOIRS; i++) {
    const xl = -aw + (2 * aw * i) / VOISSOIRS;
    const xr = -aw + (2 * aw * (i + 1)) / VOISSOIRS;
    stones.push([xl, xr, (xl + xr) / 2]);
  }
  // built bottom-up: the stones nearest a springing seat first, the keystone last
  const order = stones.map((s, i) => i).sort((i, j) => Math.abs(stones[j][2]) - Math.abs(stones[i][2]));
  const rankOf = new Array(VOISSOIRS);
  order.forEach((idx, r) => {
    rankOf[idx] = r;
  });
  const vis = buildP * VOISSOIRS;
  const keyIdx = VOISSOIRS >> 1;
  const S = 7;
  for (let i = 0; i < VOISSOIRS; i++) {
    if (rankOf[i] >= vis) continue;
    const seat = clamp(vis - rankOf[i], 0, 1);
    const xl = stones[i][0];
    const xr = stones[i][1];
    const t = i === keyIdx ? outerT * 1.28 : outerT;
    ctx.save();
    ctx.translate(0, (1 - easeOut(seat)) * 14 * U);
    ctx.globalAlpha = seat;
    ctx.beginPath();
    for (let k = 0; k <= S; k++) {
      const x = lerp(xl, xr, k / S);
      const y = yIn(x);
      if (i === 0 && k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let k = S; k >= 0; k--) {
      const x = lerp(xl, xr, k / S);
      const d = Math.sinh(x / a);
      const nl = Math.hypot(d, 1);
      ctx.lineTo(x + (t * d) / nl, yIn(x) - t / nl);
    }
    ctx.closePath();
    ctx.fillStyle = i === keyIdx ? '#93401f' : STONE_TINTS[i];
    ctx.fill();
    ctx.strokeStyle = '#ece1c8';
    ctx.lineWidth = 2.4 * U;
    ctx.stroke();
    ctx.restore();
  }
  // imposts
  ctx.fillStyle = '#d9caa6';
  ctx.strokeStyle = 'rgba(36,27,16,0.6)';
  ctx.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(s * aw - 12 * U, springY - 2 * U, 24 * U, 12 * U, 2 * U);
    ctx.fill();
    ctx.stroke();
  }
  // the architect signs at the right springing
  const sg = seg(p, SIGN_START, 1);
  if (sg > 0) {
    ctx.globalAlpha = sg * 0.92;
    ctx.fillStyle = INK;
    ctx.font = `italic 400 ${15 * U}px 'Lora', serif`;
    ctx.textAlign = 'right';
    ctx.fillText('W. Marchant, architect', aw + 8 * U, springY + hhd * 0.26);
    ctx.globalAlpha = sg * 0.6;
    ctx.font = `italic 400 ${11.5 * U}px 'Lora', serif`;
    ctx.fillText('fecit MDCCLXXXIX', aw + 8 * U, springY + hhd * 0.38);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function drawPost(x, topY, baseY, w) {
  ctx.fillStyle = '#938876';
  ctx.fillRect(x - w / 2, topY + 10 * U, w, baseY - topY - 10 * U);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - w / 2, topY + 10 * U, w, baseY - topY - 10 * U);
  ctx.clip();
  ctx.strokeStyle = 'rgba(70,60,44,0.35)';
  ctx.lineWidth = 1;
  for (let yy = topY + 18 * U; yy < baseY + 40 * U; yy += 9 * U) line(x - w / 2, yy, x + w / 2, yy - w * 0.9);
  ctx.restore();
  ctx.strokeStyle = 'rgba(52,42,28,0.7)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x - w / 2, topY + 10 * U, w, baseY - topY - 10 * U);
  ctx.fillStyle = '#8a7f6c';
  ctx.fillRect(x - w * 0.72, baseY - 12 * U, w * 1.44, 12 * U);
  ctx.fillStyle = '#9c9180';
  ctx.fillRect(x - w * 0.62, topY, w * 1.24, 10 * U);
  ctx.strokeStyle = 'rgba(52,42,28,0.7)';
  ctx.strokeRect(x - w * 0.62, topY, w * 1.24, 10 * U);
}

function drawChain(pts) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cum.push(total);
  }
  const segLen = total / LINKS;
  let j = 0;
  for (let k = 0; k < LINKS; k++) {
    const target = segLen * (k + 0.5);
    while (j + 2 < pts.length - 1 && cum[j + 1] < target) j++;
    const span = cum[j + 1] - cum[j] || 1;
    const t = (target - cum[j]) / span;
    const x = lerp(pts[j][0], pts[j + 1][0], t);
    const y = lerp(pts[j][1], pts[j + 1][1], t);
    const ang = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]);
    const len = segLen * 1.08;
    const wid = k % 2 ? segLen * 0.5 : segLen * 0.64;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = '#394049';
    ctx.beginPath();
    ctx.roundRect(-len / 2, -wid / 2, len, wid, wid / 2);
    ctx.fill();
    ctx.strokeStyle = '#1e232a';
    ctx.lineWidth = 1.6 * U;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(203,212,224,0.5)';
    ctx.lineWidth = 1.4 * U;
    ctx.beginPath();
    ctx.roundRect(-len / 2 + 3 * U, -wid / 2 + 2.4 * U, len - 6 * U, Math.max(1.4, wid * 0.28), wid * 0.15);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPostsAndChain(p, lift) {
  const postW = 0.042 * W;
  const topY = 0.54 * H;
  const baseY = 0.88 * H;
  drawPost(0.1 * W, topY, baseY, postW);
  drawPost(0.9 * W, topY, baseY, postW);
  const xa = 0.1 * W + postW / 2;
  const xb = 0.9 * W - postW / 2;
  const ay = topY + 6 * U;
  const hs = (xb - xa) / 2;
  const cxc = (xa + xb) / 2;
  const sag = lerp(SAG_START, SAG_MAX, smooth(seg(p, 0, SAG_END))) * H;
  const a = catenaryA(hs, sag);
  const offY = -0.36 * H * lift * lift;
  ctx.save();
  ctx.globalAlpha = 1 - lift;
  // shackles on the posts
  ctx.strokeStyle = '#272c33';
  ctx.lineWidth = 3.6 * U;
  ctx.beginPath();
  ctx.arc(xa, ay, 7 * U, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(xb, ay, 7 * U, 0, Math.PI * 2);
  ctx.stroke();
  const N = 170;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const x = xa + ((xb - xa) * i) / N;
    pts.push([x, ay + offY + a * (Math.cosh(hs / a) - Math.cosh((x - cxc) / a))]);
  }
  drawChain(pts);
  ctx.restore();
}

function chipFor(p) {
  if (p < 0.06) return 'Plate I · Pinned';
  if (p < 0.44) return 'Plate I · Tracing';
  if (p < 0.58) return 'Plate I · Ink pooling';
  if (p < 0.74) return 'Turning the sheet';
  if (p < 0.995) return 'Plate II · Raising the arch';
  return 'Plate II · Arch raised';
}

function draw(p) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const deskY = 0.88 * H;
  ctx.fillStyle = DESK;
  ctx.fillRect(0, deskY, W, H - deskY);
  ctx.fillStyle = 'rgba(64,50,28,0.55)';
  ctx.fillRect(0, deskY, W, 1.4);
  ctx.strokeStyle = 'rgba(64,50,28,0.16)';
  ctx.lineWidth = 1;
  for (let x = 12; x < W; x += 26 * U) line(x, deskY + 7 * U, x + 14 * U, deskY + 21 * U);

  const cx = 0.5 * W;
  const cy = 0.73 * H;
  const sw = 0.58 * W;
  const sh = 0.41 * H;
  // shadow under the sheet
  ctx.fillStyle = 'rgba(70,52,24,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + sh / 2 + 10 * U, sw * 0.5, 10 * U, 0, 0, Math.PI * 2);
  ctx.fill();

  const f1 = seg(p, FLIP_START, FLIP_MID);
  const f2 = seg(p, FLIP_MID, FLIP_END);
  const sx = f1 > 0 && f1 < 1 ? 1 - f1 : f2 > 0 ? (f2 < 1 ? Math.max(0.03, f2) : 1) : 1;
  const back = p >= FLIP_MID;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.016);
  ctx.scale(Math.max(0.03, sx), 1);
  ctx.fillStyle = SHEET;
  ctx.beginPath();
  ctx.roundRect(-sw / 2, -sh / 2, sw, sh, 3 * U);
  ctx.fill();
  ctx.strokeStyle = 'rgba(96,74,42,0.4)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-sw / 2, -sh / 2, sw, sh, 3 * U);
  ctx.stroke();
  // faint pencil guides
  ctx.strokeStyle = 'rgba(70,56,32,0.14)';
  ctx.lineWidth = 1;
  line(-sw / 2 + 14 * U, -sh / 2 + 62 * U, sw / 2 - 14 * U, -sh / 2 + 62 * U);
  line(-sw / 2 + 14 * U, sh / 2 - 30 * U, sw / 2 - 14 * U, sh / 2 - 30 * U);
  if (back) drawSheetBack(sw / 2, sh / 2, p);
  else drawSheetFront(sw / 2, sh / 2, p);
  // brass pins
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#b08d4a';
    ctx.beginPath();
    ctx.arc(s * (sw / 2 - 18 * U), -sh / 2 + 16 * U, 5 * U, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,20,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    ctx.beginPath();
    ctx.arc(s * (sw / 2 - 19.4 * U), -sh / 2 + 14.6 * U, 1.6 * U, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // the chain lifts away as the sheet turns
  const lift = seg(p, 0.52, 0.7);
  if (lift < 1) drawPostsAndChain(p, lift);
}

// --- Scroll wiring ----------------------------------------------------------------------------
function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}

let last = -1;
function onScroll() {
  const p = progress();
  if (p === last) return;
  last = p;
  draw(p);
  labelEl.textContent = chipFor(p);
  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => {
  resize();
  last = -1;
  onScroll();
});
resize();
onScroll();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
  last = -1;
  onScroll();
});
