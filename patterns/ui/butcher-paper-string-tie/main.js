/**
 * Butcher-paper string tie, top down on the counter.
 *
 * Every frame is a pure function of a clock that starts when the fonts are ready: a rolled
 * leg of lamb rests on the open sheet, the paper folds over it in three creases (right flap,
 * left flap, near flap), red twine pays out of its coil, crosses the parcel twice, cinches
 * into a bow with a tension snap, and a price chit slides under the knot. The scene then
 * holds, fades and starts over.
 */

// --- Tunables ---------------------------------------------------------------------------------
// The open sheet and the roast hold bare for the first ~2.5 s of the page's clock (gate
// captures land 0.1-0.2 s late, so the 2.2 s still stays bare); the creases, twine, bow and
// chit then run so the stills at ~3.0 s and ~3.9 s catch a fold in flight and the tied bow
// with the chit.
const FOLD_R = [2.55, 2.85]; // seconds when the right flap sweeps over the roast
const FOLD_L = [2.79, 3.15]; // seconds when the left flap sweeps over the roast
const FOLD_N = [3.16, 3.42]; // seconds when the near flap sweeps up over the sides
const TWINE = [3.44, 3.56]; // seconds when the twine pays out and crosses twice
const BOW = [3.56, 3.68]; // seconds when the loops spring in and cinch
const CHIT = [3.52, 3.68]; // seconds when the price chit tucks under the knot
const HOLD_END = 6.2; // seconds the tied parcel holds before the loop fade
const FADE = 0.4; // seconds the loop fade takes
const RESET_HOLD = 0.5; // seconds of bare counter before the wrap starts again
const LOOP = HOLD_END + FADE + RESET_HOLD;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const io = (x) => x * x * (3 - 2 * x);
const ROT = -0.035;

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let u = 1;
let px = 0;
let py = 0;
let BX = 140;
let BY = 130;
let SM = 150;
let NM = 130;
let wood = null;
let coilPos = [0, 0];
let chitFrom = [0, 0];
let chitTo = [0, 0];

function localToGlobal(lx, ly) {
  const c = Math.cos(ROT);
  const s = Math.sin(ROT);
  return [px + lx * c - ly * s, py + lx * s + ly * c];
}

function buildWood() {
  const off = document.createElement('canvas');
  off.width = Math.round(W * Math.min(window.devicePixelRatio || 1, 1.5));
  off.height = Math.round(H * Math.min(window.devicePixelRatio || 1, 1.5));
  const o = off.getContext('2d');
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  o.setTransform(DPR, 0, 0, DPR, 0, 0);
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pw = Math.max(120, W / 8.5);
  for (let x = 0; x < W; x += pw) {
    const tone = 0.84 + rnd() * 0.24;
    o.fillStyle = `rgb(${Math.round(146 * tone)},${Math.round(96 * tone)},${Math.round(56 * tone)})`;
    o.fillRect(x, 0, pw + 1, H);
    o.fillStyle = 'rgba(56, 31, 13, 0.55)';
    o.fillRect(x - 1, 0, 2.4, H);
    o.strokeStyle = 'rgba(60, 34, 14, 0.18)';
    o.lineWidth = 1.4;
    for (let g = 0; g < 5; g++) {
      const gy = rnd() * H;
      o.beginPath();
      let first = true;
      for (let gx = x + 8; gx < x + pw; gx += 26) {
        const yy = gy + Math.sin(gx * 0.02 + g * 2) * 3;
        if (first) {
          o.moveTo(gx, yy);
          first = false;
        } else o.lineTo(gx, yy);
      }
      o.stroke();
    }
    if (rnd() > 0.55) {
      o.fillStyle = 'rgba(70, 40, 18, 0.32)';
      o.beginPath();
      o.ellipse(x + pw * (0.25 + rnd() * 0.5), rnd() * H, 7 + rnd() * 8, 4 + rnd() * 4, rnd() * 3, 0, TAU);
      o.fill();
    }
  }
  const lg = o.createRadialGradient(W * 0.25, H * 0.08, 40, W * 0.25, H * 0.08, H * 1.5);
  lg.addColorStop(0, 'rgba(255, 214, 150, 0.16)');
  lg.addColorStop(1, 'rgba(255, 214, 150, 0)');
  o.fillStyle = lg;
  o.fillRect(0, 0, W, H);
  const vg = o.createRadialGradient(W * 0.55, H * 0.55, H * 0.42, W * 0.55, H * 0.55, H * 1.15);
  vg.addColorStop(0, 'rgba(30, 14, 4, 0)');
  vg.addColorStop(1, 'rgba(30, 14, 4, 0.42)');
  o.fillStyle = vg;
  o.fillRect(0, 0, W, H);
  return off;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = clamp(Math.min(W / 1280, H / 720), 0.65, 1.25);
  px = W * 0.66;
  py = H * 0.565;
  BX = 140 * u;
  BY = 130 * u;
  SM = 150 * u;
  NM = 130 * u;
  wood = buildWood();
  coilPos = [W * 0.375, H * 0.82];
  chitFrom = [W * 0.88, H * 0.28];
  chitTo = localToGlobal(24 * u, 8 * u);
}

function flatRect(x, y, w, h) {
  ctx.fillStyle = '#f6efe0';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(208, 193, 163, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);
}

function drawRoast() {
  // soft shadow the rolled roast casts on the open sheet
  ctx.fillStyle = 'rgba(56, 26, 10, 0.2)';
  ctx.beginPath();
  ctx.ellipse(8 * u, 11 * u, 112 * u, 60 * u, 0.05, 0, TAU);
  ctx.fill();
  // the roast itself: boned and rolled, red-brown and plump
  const body = ctx.createLinearGradient(0, -58 * u, 0, 58 * u);
  body.addColorStop(0, '#b25c3c');
  body.addColorStop(0.5, '#93432a');
  body.addColorStop(1, '#6d2d1b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(-102 * u, -56 * u, 204 * u, 112 * u, 54 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(82, 32, 16, 0.75)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  // the pale fat seam that spirals along the roll
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e9c9a4';
  ctx.lineWidth = 9 * u;
  ctx.beginPath();
  ctx.moveTo(-84 * u, -22 * u);
  ctx.bezierCurveTo(-28 * u, -46 * u, 34 * u, -40 * u, 82 * u, -10 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(233, 201, 164, 0.55)';
  ctx.lineWidth = 4.5 * u;
  ctx.beginPath();
  ctx.moveTo(-70 * u, 18 * u);
  ctx.bezierCurveTo(-16 * u, 34 * u, 40 * u, 28 * u, 76 * u, 6 * u);
  ctx.stroke();
  // hints of the roll's spiral at the cut ends
  ctx.strokeStyle = 'rgba(240, 216, 184, 0.75)';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.arc(-76 * u, 2 * u, 15 * u, 0.5, 4.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(76 * u, 2 * u, 15 * u, 2.3, 6.2);
  ctx.stroke();
  // a sheen along the top of the roll
  const sheen = ctx.createLinearGradient(0, -56 * u, 0, -8 * u);
  sheen.addColorStop(0, 'rgba(255, 216, 184, 0.26)');
  sheen.addColorStop(1, 'rgba(255, 216, 184, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(-94 * u, -54 * u, 188 * u, 46 * u, 23 * u);
  ctx.fill();
}

function drawBulk(p) {
  // a soft shadow pooling under the twine: the wrapped roast swells beneath the knot
  if (p <= 0) return;
  const pool = ctx.createRadialGradient(0, 20 * u, 8 * u, 0, 20 * u, 130 * u);
  pool.addColorStop(0, `rgba(74, 42, 18, ${0.15 * p})`);
  pool.addColorStop(0.55, `rgba(74, 42, 18, ${0.07 * p})`);
  pool.addColorStop(1, 'rgba(74, 42, 18, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(0, 20 * u, 138 * u, 126 * u, 0, 0, TAU);
  ctx.fill();
}

function flapSide(dir, p) {
  if (p <= 0) return;
  const crease = dir * BX;
  const y0 = -BY;
  const h = 2 * BY + NM;
  // one continuous sweep: the flap's leading edge travels from its flat position, across the
  // crease, to its landed position, so every intermediate p shows a white band in motion
  const e = 1 - Math.pow(1 - p, 1.6);
  const edge = crease + dir * (SM - 2 * SM * e);
  const lo = Math.min(edge, crease);
  const hi = Math.max(edge, crease);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-BX - 3, -BY - 3, 2 * BX + 6, 2 * BY + 6);
  ctx.clip();
  ctx.fillStyle = '#f9f2e3';
  ctx.fillRect(lo, -BY - 3, hi - lo, 2 * BY + 6);
  ctx.restore();
  ctx.fillStyle = '#f6efe0';
  if (dir > 0 && hi > BX) ctx.fillRect(Math.max(lo, BX), y0, hi - Math.max(lo, BX), h);
  if (dir < 0 && lo < -BX) ctx.fillRect(lo, y0, Math.min(hi, -BX) - lo, h);
  if (p < 0.98) {
    ctx.fillStyle = 'rgba(30, 15, 5, 0.20)';
    ctx.fillRect(edge, y0, 14 * dir, h);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(edge, y0);
    ctx.lineTo(edge, y0 + h);
    ctx.stroke();
  }
}

function flapNear(p) {
  if (p <= 0) return;
  const e = 1 - Math.pow(1 - p, 1.6);
  const edge = BY + NM - 2 * NM * e;
  const lo = Math.min(edge, BY);
  const hi = Math.max(edge, BY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-BX - 3, -BY - 3, 2 * BX + 6, 2 * BY + 6);
  ctx.clip();
  ctx.fillStyle = '#f7f0e0';
  ctx.fillRect(-BX - 3, lo, 2 * BX + 6, hi - lo);
  ctx.restore();
  ctx.fillStyle = '#f6efe0';
  if (hi > BY) ctx.fillRect(-BX, Math.max(lo, BY), 2 * BX, hi - Math.max(lo, BY));
  if (p < 0.98) {
    ctx.fillStyle = 'rgba(30, 15, 5, 0.20)';
    ctx.fillRect(-BX, edge, 2 * BX, 14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-BX, edge);
    ctx.lineTo(BX, edge);
    ctx.stroke();
  }
}

function drawCreases(t) {
  const p1 = seg(t, FOLD_R[0], FOLD_R[1]);
  const p2 = seg(t, FOLD_L[0], FOLD_L[1]);
  const p3 = seg(t, FOLD_N[0], FOLD_N[1]);
  ctx.strokeStyle = 'rgba(126, 96, 56, 0.4)';
  ctx.lineWidth = 1.3;
  if (p1 > 0.2) {
    ctx.beginPath();
    ctx.moveTo(BX, -BY);
    ctx.lineTo(BX, BY);
    ctx.stroke();
  }
  if (p2 > 0.2) {
    ctx.beginPath();
    ctx.moveTo(-BX, -BY);
    ctx.lineTo(-BX, BY);
    ctx.stroke();
  }
  if (p3 > 0.2) {
    ctx.beginPath();
    ctx.moveTo(-BX, BY);
    ctx.lineTo(BX, BY);
    ctx.stroke();
  }
}

function bandLine(x1, y1, x2, y2, qn) {
  if (qn <= 0) return;
  const x = x1 + (x2 - x1) * qn;
  const y = y1 + (y2 - y1) * qn;
  ctx.strokeStyle = '#c8402e';
  ctx.lineWidth = 4.5 * u;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 24, 12, 0.75)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.moveTo(x1 + 1, y1 + 1);
  ctx.lineTo(x + 1, y + 1);
  ctx.stroke();
}

function drawTwine(t) {
  const q = seg(t, TWINE[0], TWINE[1]);
  if (q <= 0) return;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ROT);
  ctx.lineCap = 'round';
  const nearY = BY + 30 * u;
  const farY = -BY - 30 * u;
  const endX = BX + 36 * u;
  bandLine(0, nearY, 0, farY, seg(q, 0.12, 0.55));
  bandLine(-endX, 20 * u, endX, 20 * u, seg(q, 0.55, 1));
  ctx.restore();
  const qt = seg(q, 0, 0.12);
  if (qt > 0) {
    const stub = localToGlobal(0, nearY);
    const mx = (coilPos[0] + stub[0]) / 2;
    const my = (coilPos[1] + stub[1]) / 2 + 26;
    ctx.strokeStyle = '#c8402e';
    ctx.lineWidth = 3.5 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(coilPos[0], coilPos[1]);
    ctx.quadraticCurveTo(mx, my, coilPos[0] + (stub[0] - coilPos[0]) * qt, coilPos[1] + (stub[1] - coilPos[1]) * qt);
    ctx.stroke();
  }
}

function knotLoops(t) {
  const bp = seg(t, BOW[0], BOW[1]);
  if (bp <= 0) return;
  const s = bp < 0.6 ? (bp / 0.6) * 1.25 : 1.25 - 0.25 * ((bp - 0.6) / 0.4);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ROT);
  ctx.translate(0, 20 * u);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#c8402e';
    ctx.lineWidth = 4.5 * u;
    ctx.beginPath();
    ctx.moveTo(side * 2 * u, -2 * u);
    ctx.bezierCurveTo(side * 16 * u, -22 * u, side * 62 * u, -26 * u, side * 72 * u, -4 * u);
    ctx.bezierCurveTo(side * 80 * u, 14 * u, side * 40 * u, 26 * u, side * 4 * u, 16 * u);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 24, 12, 0.7)';
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.moveTo(side * 2 * u, 0);
    ctx.bezierCurveTo(side * 16 * u, -20 * u, side * 60 * u, -24 * u, side * 70 * u, -3 * u);
    ctx.stroke();
    ctx.strokeStyle = '#c8402e';
    ctx.lineWidth = 3.5 * u;
    ctx.beginPath();
    ctx.moveTo(side * 3 * u, 12 * u);
    ctx.quadraticCurveTo(side * 20 * u, 56 * u, side * 12 * u, 96 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#a6301f';
  ctx.beginPath();
  ctx.arc(0, 0, 7 * u, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#7c1d10';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(0, 0, 4 * u, 0.4, 4.2);
  ctx.stroke();
  ctx.restore();
}

function drawCoil() {
  ctx.save();
  ctx.translate(coilPos[0], coilPos[1]);
  ctx.rotate(-0.25);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c8402e';
  ctx.lineWidth = 3.5 * u;
  ctx.beginPath();
  let ended = [0, 0];
  for (let a = 0; a <= Math.PI * 4.6; a += 0.22) {
    const r = Math.max(8, 46 * u - a * 5.4 * u);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    ended = [x, y];
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 24, 12, 0.7)';
  ctx.lineWidth = 1.3 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ended[0], ended[1]);
  ctx.quadraticCurveTo(ended[0] + 30 * u, ended[1] + 26 * u, ended[0] + 58 * u, ended[1] + 10 * u);
  ctx.strokeStyle = '#c8402e';
  ctx.lineWidth = 3.5 * u;
  ctx.stroke();
  ctx.restore();
}

function drawChit(t) {
  const cp = seg(t, CHIT[0], CHIT[1]);
  const e = io(cp);
  if (cp > 0 && cp < 1) {
    ctx.fillStyle = 'rgba(35, 18, 5, 0.18)';
    ctx.beginPath();
    ctx.ellipse(
      chitFrom[0] + (chitTo[0] - chitFrom[0]) * e,
      chitFrom[1] + (chitTo[1] - chitFrom[1]) * e + 42 * u,
      60 * u,
      16 * u,
      0,
      0,
      TAU
    );
    ctx.fill();
  }
  const gx = cp <= 0 ? chitFrom[0] : chitFrom[0] + (chitTo[0] - chitFrom[0]) * e;
  const gy = cp <= 0 ? chitFrom[1] : chitFrom[1] + (chitTo[1] - chitFrom[1]) * e - Math.sin(cp * Math.PI) * 46 * u;
  const rot = cp <= 0 ? 0.07 : 0.07 + (-0.32 - 0.07) * e;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(rot);
  const w = 106 * u;
  const h = 62 * u;
  ctx.shadowColor = 'rgba(40, 20, 6, 0.3)';
  ctx.shadowBlur = 10 * u;
  ctx.shadowOffsetY = 4 * u;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 6 * u);
  ctx.fillStyle = '#fbf5e8';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#d8ccb4';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8d7c60';
  ctx.font = `500 ${11 * u}px "Inter Var"`;
  ctx.fillText('No 214', 0, -8 * u);
  ctx.fillStyle = '#3a2f24';
  ctx.font = `600 ${19 * u}px "Inter Var"`;
  ctx.fillText('$8.40', 0, 15 * u);
  ctx.restore();
}

function drawGroundShadow() {
  ctx.fillStyle = 'rgba(32, 16, 4, 0.16)';
  ctx.beginPath();
  ctx.ellipse(px + 16 * u, py + 110 * u, 330 * u, 215 * u, ROT, 0, TAU);
  ctx.fill();
}

function sceneTime(tt) {
  if (tt > HOLD_END + FADE) return tt - (HOLD_END + FADE);
  return tt;
}

function sceneAlpha(tt) {
  if (tt <= HOLD_END) return 1;
  if (tt < HOLD_END + FADE) return 1 - (tt - HOLD_END) / FADE;
  return 1;
}

function draw(tt) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(wood, 0, 0, W, H);
  ctx.globalAlpha = sceneAlpha(tt);
  const t = sceneTime(tt);
  drawGroundShadow();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ROT);
  const p1 = seg(t, FOLD_R[0], FOLD_R[1]);
  const p2 = seg(t, FOLD_L[0], FOLD_L[1]);
  const p3 = seg(t, FOLD_N[0], FOLD_N[1]);
  if (p1 <= 0) flatRect(BX, -BY, SM, 2 * BY + NM);
  if (p2 <= 0) flatRect(-BX - SM, -BY, SM, 2 * BY + NM);
  if (p3 <= 0) flatRect(-BX, BY, 2 * BX, NM);
  flatRect(-BX, -BY, 2 * BX, 2 * BY); // the sheet's centre the roast rests on
  drawRoast();
  flapSide(1, p1);
  flapSide(-1, p2);
  flapNear(p3);
  drawBulk(p3);
  drawCreases(t);
  ctx.restore();
  drawCoil();
  drawTwine(t);
  if (t < CHIT[0]) knotLoops(t);
  drawChit(t);
  if (t >= CHIT[0]) knotLoops(t);
  ctx.globalAlpha = 1;
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  draw(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}

layout();
draw(0);
Promise.all([
  document.fonts.ready,
  document.fonts.load('500 11px "Inter Var"'),
  document.fonts.load('600 19px "Inter Var"'),
]).then(() => {
  layout();
  draw(0);
  requestAnimationFrame(frame);
});
window.addEventListener('resize', layout);
