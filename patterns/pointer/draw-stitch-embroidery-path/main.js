/**
 * Cross-stitch path.
 *
 * The linen is painted once onto its own canvas: a warm base, a three-pixel woven thread
 * grid, slubs, grain and a soft vignette. Pointer travel is sampled and quantised to a
 * stitch grid; every new cell the path crosses gets a cross-stitch X in rust crewel wool
 * (every sixth one ecru), each leg rotating into place over half a second — shadow pass,
 * wool pass, sheen pass. Settled stitches are committed to a persistent seams layer; only
 * stitches still in flight, the working thread and the needle are redrawn per frame. A
 * short stitched rule under the headline is pre-placed so the technique reads before the
 * first stroke.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 24;           // px between stitch cells
const LEG = 9;             // half length of one stitch leg
const SETTLE = 0.5;        // seconds a stitch takes to turn into place
const EVERY = 6;           // every Nth stitch is ecru
const THREAD = ['#b4451f', '#8e300f']; // alternating wool shades
const ECPU = '#e2d0a8';    // the ecru accent
const SAMPLE = 9;          // px sampling along the pointer segment
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('.scene');
const cloth = document.querySelector('[data-cloth]');
const seams = document.querySelector('[data-seams]');
const fx = document.querySelector('[data-fx]');
const cctx = cloth.getContext('2d');
const skctx = seams.getContext('2d');
const xctx = fx.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let noiseReady = false;

const noise = new Image();
noise.src = '/assets/noise.png';
noise.addEventListener('load', () => {
  noiseReady = true;
  if (stitched.size === 0) renderLinen();
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function renderLinen() {
  cctx.globalCompositeOperation = 'source-over';
  cctx.clearRect(0, 0, w, h);
  const g = cctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#f0e7cf');
  g.addColorStop(1, '#e2d4b3');
  cctx.fillStyle = g;
  cctx.fillRect(0, 0, w, h);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < h; y += 3) {
    cctx.fillStyle = `rgba(255,252,240,${(0.05 + rnd() * 0.12).toFixed(3)})`;
    cctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 3) {
    cctx.fillStyle = `rgba(190,172,138,${(0.04 + rnd() * 0.09).toFixed(3)})`;
    cctx.fillRect(x, 0, 1, h);
  }
  for (let i = 0; i < 46; i++) {
    cctx.fillStyle = `rgba(164,144,106,${(0.08 + rnd() * 0.08).toFixed(3)})`;
    cctx.fillRect(rnd() * w, rnd() * h, 12 + rnd() * 44, 1 + rnd() * 1.4);
  }
  if (noiseReady) {
    cctx.globalAlpha = 0.07;
    cctx.drawImage(noise, 0, 0, w, h);
    cctx.globalAlpha = 1;
  }
  const vig = cctx.createRadialGradient(w * 0.42, h * 0.42, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(112,90,52,0)');
  vig.addColorStop(1, 'rgba(112,90,52,0.17)');
  cctx.fillStyle = vig;
  cctx.fillRect(0, 0, w, h);
}

// --- Stitches ---------------------------------------------------------------------------------
const stitched = new Set();
const flight = [];
const recent = []; // last stitch centres, for the working thread
let count = 0;

function placeStitch(i, j, dx, dy, born) {
  const key = i + ':' + j;
  if (stitched.has(key) || count > 1200) return;
  stitched.add(key);
  count++;
  const col = count % EVERY === 0 ? ECPU : THREAD[count % 2];
  const ang = Math.atan2(dy, dx);
  flight.push({
    cx: (i + 0.5) * CELL,
    cy: (j + 0.5) * CELL,
    born,
    col,
    flip: Math.abs(dx) >= Math.abs(dy) ? 1 : -1,
    tilt: Math.sin(ang) * 0.16,
  });
  recent.push({ x: (i + 0.5) * CELL, y: (j + 0.5) * CELL });
  if (recent.length > 4) recent.shift();
}

function leg(ctx, x1, y1, x2, y2, col, k) {
  if (k <= 0.02) return;
  const ex = x1 + (x2 - x1) * k;
  const ey = y1 + (y2 - y1) * k;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(76,48,22,0.3)';
  ctx.lineWidth = 4.6;
  seg(ctx, x1 + 1.3, y1 + 1.9, ex + 1.3, ey + 1.9);
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.2;
  seg(ctx, x1, y1, ex, ey);
  ctx.strokeStyle = 'rgba(255,238,214,0.38)';
  ctx.lineWidth = 1.1;
  seg(ctx, x1 - 0.7, y1 - 0.9, ex - 0.7, ey - 0.9);
}

function drawStitch(ctx, s, p) {
  const e1 = easeOut(clamp01(p / 0.55));
  const e2 = easeOut(clamp01((p - 0.45) / 0.55));
  const rot = (1 - easeOut(clamp01(p / 0.7))) * 0.8 * s.flip;
  const hl = LEG;
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.tilt + rot);
  if (s.flip === 1) {
    leg(ctx, -hl, -hl, hl, hl, s.col, e1);
    leg(ctx, hl, -hl, -hl, hl, s.col, e2);
  } else {
    leg(ctx, hl, -hl, -hl, hl, s.col, e1);
    leg(ctx, -hl, -hl, hl, hl, s.col, e2);
  }
  ctx.restore();
}

// --- Pointer ----------------------------------------------------------------------------------
let last = null;
let tx = 0;
let ty = 0;
let nx = 0;
let ny = 0;
let seen = false;

window.addEventListener('pointermove', (e) => {
  const r = scene.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  tx = x;
  ty = y;
  seen = true;
  if (!last) {
    last = { x, y };
    return;
  }
  const d = Math.hypot(x - last.x, y - last.y);
  const steps = Math.max(1, Math.ceil(d / SAMPLE));
  const tNow = performance.now() / 1000;
  let pi = Math.floor(last.x / CELL);
  let pj = Math.floor(last.y / CELL);
  for (let k = 1; k <= steps; k++) {
    const f = k / steps;
    const sx = last.x + (x - last.x) * f;
    const sy = last.y + (y - last.y) * f;
    const ci = Math.floor(sx / CELL);
    const cj = Math.floor(sy / CELL);
    if (ci !== pi || cj !== pj) {
      placeStitch(ci, cj, sx - last.x, sy - last.y, tNow);
      pi = ci;
      pj = cj;
    }
  }
  last = { x, y };
});

function drawThreadAndNeedle(t) {
  if (!seen) return;
  nx += (tx - nx) * 0.35;
  ny += (ty - ny) * 0.35;
  // working thread from the last stitches to the needle
  if (recent.length) {
    const pts = recent.slice();
    const tail = pts[pts.length - 1];
    if (Math.hypot(nx - tail.x, ny - tail.y) > 8) {
      pts.push({ x: nx, y: ny });
      xctx.strokeStyle = 'rgba(146,49,16,0.8)';
      xctx.lineWidth = 1.5;
      xctx.lineJoin = 'round';
      xctx.beginPath();
      xctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        xctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      xctx.lineTo(nx, ny);
      xctx.stroke();
      xctx.strokeStyle = 'rgba(255,205,170,0.32)';
      xctx.lineWidth = 0.6;
      xctx.stroke();
    }
  }
  // the needle, angled up-right with a slight bob
  xctx.save();
  xctx.translate(nx, ny);
  xctx.rotate(-0.55 + Math.sin(t * 2) * 0.05);
  xctx.lineCap = 'round';
  xctx.strokeStyle = 'rgba(70,55,35,0.28)';
  xctx.lineWidth = 3.4;
  seg(xctx, -7 + 1.5, -7 + 2, 11 + 1.5, 11 + 2);
  xctx.strokeStyle = '#dcd8ca';
  xctx.lineWidth = 2.2;
  seg(xctx, -7, -7, 11, 11);
  xctx.strokeStyle = '#b3ada0';
  xctx.lineWidth = 2.2;
  seg(xctx, 11, 11, 13.5, 13.5);
  xctx.strokeStyle = 'rgba(110,104,88,0.9)';
  xctx.lineWidth = 1.1;
  xctx.beginPath();
  xctx.arc(-7, -7, 2.1, 0, Math.PI * 2);
  xctx.stroke();
  xctx.restore();
}

function resize() {
  w = Math.max(1, scene.clientWidth);
  h = Math.max(1, scene.clientHeight);
  for (const c of [cloth, seams, fx]) {
    c.width = Math.round(w * DPR);
    c.height = Math.round(h * DPR);
  }
  cctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  skctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  xctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  stitched.clear();
  flight.length = 0;
  recent.length = 0;
  count = 0;
  last = null;
  renderLinen();
  // a stitched rule under the headline, laid in while the page opens
  const t0 = performance.now() / 1000;
  const j0 = Math.floor((h * 0.33) / CELL);
  const i0 = Math.floor((w * 0.052) / CELL);
  for (let k = 0; k < 6; k++) placeStitch(i0 + k, j0, 1, 0, t0 + 0.15 + k * 0.09);
}
new ResizeObserver(resize).observe(scene);
resize();

let prev = performance.now();
function frame(now) {
  const t = now / 1000;
  // commit stitches that finished turning into the persistent seams layer
  for (let i = flight.length - 1; i >= 0; i--) {
    const s = flight[i];
    if ((t - s.born) / SETTLE >= 1) {
      drawStitch(skctx, s, 1);
      flight.splice(i, 1);
    }
  }
  // live layer: stitches in flight, thread, needle
  xctx.clearRect(0, 0, w, h);
  for (const s of flight) {
    const p = clamp01((t - s.born) / SETTLE);
    if (p > 0) drawStitch(xctx, s, p);
  }
  drawThreadAndNeedle(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
