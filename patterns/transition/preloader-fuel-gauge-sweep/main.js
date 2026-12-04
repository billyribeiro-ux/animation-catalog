/**
 * Fuel-gauge preloader. A glass dial covers the page: the needle sweeps from E to F while a
 * counter climbs to 100, hairline cracks vein out of the hub, then the glass shatters into
 * wedge shards that tumble away and uncover the site behind. One clock drives the whole
 * sequence and loops, so the preloader replays itself and every phase is seekable.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 1.5; // seconds of needle travel from E to F
const CRACK = 0.55; // seconds the cracks take to vein across the glass
const SHATTER = 1.15; // seconds of falling shards
const HOLD = 2.1; // seconds the revealed page stays on its own
const RESET = 0.65; // seconds the glass fades back in for the next loop
const SHARD_SPIN = 1.6; // max shard rotation, radians
const GRAVITY = 1500; // shard fall acceleration, px/s^2
const SEED = 9; // deterministic crack pattern
// ---------------------------------------------------------------------------------------------

const T_CRACK = SWEEP;
const T_SHATTER = T_CRACK + CRACK;
const T_REVEAL = T_SHATTER + SHATTER;
const T_LOOP = T_REVEAL + HOLD + RESET;

const canvas = document.querySelector('[data-glass]');
const ctx = canvas.getContext('2d');
const off = document.createElement('canvas');
const octx = off.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PAD = 80; // source sampling padding around a shard's box so rotation never runs dry

let W = 1;
let H = 1;
let spokes = [];
let shards = [];
let shatterBuilt = false;

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

function makeSpoke(cx, cy, base, maxR, step) {
  const pts = [[cx, cy]];
  const rads = [0];
  let a = base;
  let x = cx;
  let y = cy;
  while (rads[rads.length - 1] < maxR) {
    a += (rnd() - 0.5) * 0.7;
    const s = step * (0.75 + rnd() * 0.5);
    x += Math.cos(a) * s;
    y += Math.sin(a) * s;
    pts.push([x, y]);
    rads.push(Math.hypot(x - cx, y - cy));
  }
  // one short branch off a middle segment
  const bi = 3 + Math.floor(rnd() * 2);
  const prev = pts[bi - 1];
  const here = pts[bi];
  let ba = Math.atan2(here[1] - prev[1], here[0] - prev[0]) + (rnd() > 0.5 ? 0.9 : -0.9);
  let bx = here[0];
  let by = here[1];
  const branch = [];
  for (let i = 0; i < 3; i++) {
    ba += (rnd() - 0.5) * 0.5;
    bx += Math.cos(ba) * step * 0.6;
    by += Math.sin(ba) * step * 0.6;
    branch.push([bx, by]);
  }
  return { pts, rads, branch, branchAt: bi };
}

function pointAt(spoke, r) {
  const { pts, rads } = spoke;
  if (r <= 0) return pts[0];
  for (let i = 1; i < rads.length; i++) {
    if (rads[i] >= r) {
      const t = (r - rads[i - 1]) / ((rads[i] - rads[i - 1]) || 1);
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    }
  }
  return pts[pts.length - 1];
}

function pointsBetween(spoke, r0, r1) {
  const out = [pointAt(spoke, r0)];
  for (let i = 0; i < spoke.rads.length; i++) {
    if (spoke.rads[i] > r0 && spoke.rads[i] < r1) out.push(spoke.pts[i]);
  }
  out.push(pointAt(spoke, r1));
  return out;
}

function buildCracks() {
  seed = SEED;
  const cx = W * 0.5;
  const cy = H * 0.44;
  const maxR = Math.hypot(W, H) * 0.62;
  const step = maxR / 9;
  const n = 9;
  spokes = [];
  for (let i = 0; i < n; i++) {
    spokes.push(makeSpoke(cx, cy, (i / n) * Math.PI * 2 + rnd() * 0.4, maxR, step));
  }
  shards = [];
  const cut = maxR * 0.36;
  for (let i = 0; i < n; i++) {
    const A = spokes[i];
    const B = spokes[(i + 1) % n];
    for (const [lo, hi] of [
      [14, cut],
      [cut, maxR * 1.05],
    ]) {
      const pts = pointsBetween(A, lo, hi).concat(pointsBetween(B, lo, hi).reverse());
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let gx = 0;
      let gy = 0;
      for (const [x, y] of pts) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        gx += x;
        gy += y;
      }
      gx /= pts.length;
      gy /= pts.length;
      const radius = Math.max(gx - minX, maxX - gx, gy - minY, maxY - gy);
      shards.push({
        pts,
        cx: gx,
        cy: gy,
        bx: minX,
        by: minY,
        bw: maxX - minX,
        bh: maxY - minY,
        spin: (rnd() - 0.5) * 2 * SHARD_SPIN * (60 / (60 + radius)),
        drift: (rnd() - 0.5) * 90,
        fall: 0.7 + rnd() * 0.6,
        delay: (Math.hypot(gx - cx, gy - cy) / maxR) * 0.32,
      });
    }
  }
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  for (const c of [canvas, off]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildCracks();
  shatterBuilt = false;
}

function buildGlass(progress, crackP, nowSec) {
  const cx = W * 0.5;
  const cy = H * 0.44;
  const R = Math.min(W, H) * 0.3;
  const degOf = (v) => -125 + 250 * (v / 100);
  const radOfDeg = (deg) => ((deg - 90) * Math.PI) / 180;
  const radOf = (v) => radOfDeg(degOf(v));

  octx.clearRect(0, 0, W, H);
  octx.fillStyle = '#0e1013';
  octx.fillRect(0, 0, W, H);
  const sheen = octx.createLinearGradient(0, 0, W * 0.7, H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.07)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  octx.fillStyle = sheen;
  octx.fillRect(0, 0, W, H);
  octx.strokeStyle = 'rgba(255,255,255,0.09)';
  octx.lineWidth = 1;
  octx.strokeRect(10.5, 10.5, W - 21, H - 21);

  // chrome
  octx.textAlign = 'center';
  octx.textBaseline = 'alphabetic';
  octx.fillStyle = 'rgba(244,241,234,0.88)';
  octx.font = '600 13px "Mona Sans Var", sans-serif';
  octx.letterSpacing = '6px';
  octx.fillText('MERIDIAN GT', cx, 64);
  octx.letterSpacing = '3px';
  octx.fillStyle = 'rgba(244,241,234,0.4)';
  octx.font = '500 11px "Mona Sans Var", sans-serif';
  octx.fillText('SYSTEMS CHECK · FUEL', cx, 86);
  octx.letterSpacing = '0px';

  // bezel and arcs
  octx.lineWidth = 2;
  octx.strokeStyle = 'rgba(255,255,255,0.12)';
  octx.beginPath();
  octx.arc(cx, cy, R + 22, 0, Math.PI * 2);
  octx.stroke();
  octx.lineWidth = 6;
  octx.lineCap = 'butt';
  octx.strokeStyle = 'rgba(255,255,255,0.08)';
  octx.beginPath();
  octx.arc(cx, cy, R + 8, radOf(0), radOf(100));
  octx.stroke();
  octx.strokeStyle = 'rgba(224,80,58,0.85)';
  octx.beginPath();
  octx.arc(cx, cy, R + 8, radOf(0), radOf(12));
  octx.stroke();
  if (progress > 0.001) {
    octx.strokeStyle = '#ffb347';
    octx.beginPath();
    octx.arc(cx, cy, R + 8, radOf(0), radOf(progress * 100));
    octx.stroke();
  }

  // ticks and numerals
  for (let v = 0; v <= 100; v += 5) {
    const major = v % 25 === 0;
    const rad = radOf(v);
    const len = major ? 18 : 9;
    octx.strokeStyle = major ? 'rgba(244,241,234,0.85)' : 'rgba(244,241,234,0.32)';
    octx.lineWidth = major ? 2.5 : 1;
    octx.beginPath();
    octx.moveTo(cx + Math.cos(rad) * (R - 2), cy + Math.sin(rad) * (R - 2));
    octx.lineTo(cx + Math.cos(rad) * (R - 2 - len), cy + Math.sin(rad) * (R - 2 - len));
    octx.stroke();
    if (major) {
      octx.fillStyle = 'rgba(244,241,234,0.55)';
      octx.font = '500 13px "Mona Sans Var", sans-serif';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText(String(v), cx + Math.cos(rad) * (R - 44), cy + Math.sin(rad) * (R - 44));
    }
  }
  octx.font = '700 20px "Mona Sans Var", sans-serif';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillStyle = '#e0503a';
  octx.fillText('E', cx + Math.cos(radOf(0)) * (R + 42), cy + Math.sin(radOf(0)) * (R + 42));
  octx.fillStyle = '#f4f1ea';
  octx.fillText('F', cx + Math.cos(radOf(100)) * (R + 42), cy + Math.sin(radOf(100)) * (R + 42));

  // needle
  const tremble = progress >= 1 ? Math.sin(nowSec * 34) * 1.1 : 0;
  const nrad = radOfDeg(degOf(progress * 100) + tremble);
  octx.save();
  octx.shadowColor = 'rgba(255,179,71,0.7)';
  octx.shadowBlur = 14;
  octx.strokeStyle = '#ffb347';
  octx.lineWidth = 5;
  octx.lineCap = 'round';
  octx.beginPath();
  octx.moveTo(cx - Math.cos(nrad) * R * 0.14, cy - Math.sin(nrad) * R * 0.14);
  octx.lineTo(cx + Math.cos(nrad) * R * 0.76, cy + Math.sin(nrad) * R * 0.76);
  octx.stroke();
  octx.restore();
  octx.fillStyle = '#14161a';
  octx.beginPath();
  octx.arc(cx, cy, 16, 0, Math.PI * 2);
  octx.fill();
  octx.strokeStyle = '#ffb347';
  octx.lineWidth = 2;
  octx.stroke();
  octx.fillStyle = '#ffb347';
  octx.beginPath();
  octx.arc(cx, cy, 4, 0, Math.PI * 2);
  octx.fill();

  // readout
  octx.textAlign = 'center';
  octx.textBaseline = 'alphabetic';
  octx.letterSpacing = '5px';
  octx.font = '600 12px "Mona Sans Var", sans-serif';
  octx.fillStyle = 'rgba(244,241,234,0.45)';
  octx.fillText('FUELING', cx, cy + R + 66);
  octx.letterSpacing = '0px';
  octx.font = '700 48px "Mona Sans Var", sans-serif';
  octx.fillStyle = '#f4f1ea';
  const pct = String(Math.round(progress * 100)).padStart(3, '0');
  octx.fillText(pct, cx - 12, cy + R + 118);
  const pw = octx.measureText(pct).width;
  octx.font = '500 20px "Mona Sans Var", sans-serif';
  octx.fillStyle = '#ffb347';
  octx.fillText('%', cx - 12 + pw / 2 + 14, cy + R + 118);

  // cracks
  if (crackP > 0) {
    octx.lineCap = 'round';
    octx.lineJoin = 'round';
    const drawPolyline = (pts, frac, width, color, alpha) => {
      if (frac <= 0) return;
      const f = frac * (pts.length - 1);
      const full = Math.floor(f);
      octx.strokeStyle = color;
      octx.globalAlpha = alpha;
      octx.lineWidth = width;
      octx.beginPath();
      octx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= full; i++) octx.lineTo(pts[i][0], pts[i][1]);
      if (full < pts.length - 1) {
        const t = f - full;
        const [ax, ay] = pts[full];
        const [bx, by] = pts[full + 1];
        octx.lineTo(ax + (bx - ax) * t, ay + (by - ay) * t);
      }
      octx.stroke();
      octx.globalAlpha = 1;
    };
    spokes.forEach((spoke, i) => {
      const local = clamp01(crackP * 1.45 - i * 0.05);
      drawPolyline(spoke.pts, local, 3.5, '#04050a', 0.95);
      drawPolyline(spoke.pts, local, 1, 'rgba(215,222,232,0.5)', 1);
      if (local > spoke.branchAt / (spoke.pts.length - 1)) {
        drawPolyline(spoke.branch, 1, 2.5, '#04050a', 0.9);
        drawPolyline(spoke.branch, 1, 0.8, 'rgba(215,222,232,0.4)', 1);
      }
    });
  }
}

function drawShatter(st) {
  if (st < 0.12) {
    ctx.strokeStyle = `rgba(255,255,255,${(0.7 * (1 - st / 0.12)).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const spoke of spokes) {
      spoke.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    }
    ctx.stroke();
  }
  for (const sh of shards) {
    const u = clamp01((st - sh.delay) / 0.7);
    if (u >= 1) continue;
    const dx = sh.drift * u * u;
    const dy = 0.5 * GRAVITY * sh.fall * u * u;
    const rot = sh.spin * u;
    const alpha = u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(sh.cx + dx, sh.cy + dy);
    if (rot) ctx.rotate(rot);
    ctx.translate(-sh.cx, -sh.cy);
    ctx.beginPath();
    sh.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    let sx = sh.bx - PAD;
    let sy = sh.by - PAD;
    let sw = sh.bw + PAD * 2;
    let sH = sh.bh + PAD * 2;
    let ddx = sx;
    let ddy = sy;
    if (sx < 0) {
      ddx -= sx;
      sw += sx;
      sx = 0;
    }
    if (sy < 0) {
      ddy -= sy;
      sH += sy;
      sy = 0;
    }
    if (sx + sw > W) sw = W - sx;
    if (sy + sH > H) sH = H - sy;
    ctx.drawImage(
      off,
      sx * DPR,
      sy * DPR,
      Math.max(1, sw * DPR),
      Math.max(1, sH * DPR),
      ddx,
      ddy,
      Math.max(1, sw),
      Math.max(1, sH)
    );
    ctx.restore();
  }
}

function frame(nowMs) {
  const t = (nowMs / 1000) % T_LOOP;
  const nowSec = nowMs / 1000;
  ctx.clearRect(0, 0, W, H);
  if (t < T_CRACK) {
    buildGlass(easeInOut(clamp01(t / SWEEP)), 0, nowSec);
    ctx.drawImage(off, 0, 0, W, H);
    shatterBuilt = false;
  } else if (t < T_SHATTER) {
    buildGlass(1, clamp01((t - T_CRACK) / CRACK), nowSec);
    ctx.drawImage(off, 0, 0, W, H);
    shatterBuilt = false;
  } else if (t < T_REVEAL) {
    if (!shatterBuilt) {
      buildGlass(1, 1, nowSec);
      shatterBuilt = true;
    }
    drawShatter(t - T_SHATTER);
  } else if (t < T_REVEAL + HOLD) {
    // page fully revealed
  } else {
    buildGlass(0, 0, nowSec);
    ctx.save();
    ctx.globalAlpha = easeInOut(clamp01((t - T_REVEAL - HOLD) / RESET));
    ctx.drawImage(off, 0, 0, W, H);
    ctx.restore();
    shatterBuilt = false;
  }
  requestAnimationFrame(frame);
}

// Live telemetry keeps the revealed page moving while the glass is away.
const speedEl = document.querySelector('[data-speed]');
const gearEl = document.querySelector('[data-gear]');
const lapEl = document.querySelector('[data-lap]');
const oilEl = document.querySelector('[data-oil]');
let lap = 82.4;
setInterval(() => {
  lap += 0.14;
  speedEl.textContent = String(Math.round(204 + Math.sin(Date.now() / 800) * 26)).padStart(3, '0');
  gearEl.textContent = ['4', '5', '6', '7'][Math.floor((Date.now() / 2600) % 4)];
  const m = Math.floor(lap / 60);
  lapEl.textContent = `${m}:${String(Math.floor(lap % 60)).padStart(2, '0')}.${String(
    Math.floor((lap % 1) * 100)
  ).padStart(2, '0')}`;
  oilEl.textContent = String(Math.round(88 + Math.sin(Date.now() / 1500) * 3));
}, 140);

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
