/**
 * Millstones grinding the grist.
 *
 * Grain funnels from the hopper through the eye of the stones; the runner spins up on
 * grooved furrows, flour dusts out of the chute, and the sack under the spout fills and is
 * dressed with a tie and a stencil. Every frame is a pure function of the loop clock, so
 * the page warms up, loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.4;
const SPINUP = [1.0, 2.1]; // the runner comes up to speed
const OMEGA_MIN = 0.0;     // standing still before the water wheel bites
const OMEGA_MAX = 1.0;     // full working speed
const FEED_START = 0.45;   // grain begins to trickle from the hopper
const FEED_RAMP = 0.6;     // window in which the grain stream reaches the eye
const FLOUR_TRICKLE = 1.8; // flour first dusts out of the chute
const FLOUR_FULL = 2.3;    // the stream runs full
const SACK_FILL = [2.8, 3.5];
const DRESSED = [3.5, 3.7]; // the sack is tied and stencilled by this time
const FADE_AT = 6.7;        // fade out, then the cycle restarts
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth01 = (k) => {
  const q = clamp(k, 0, 1);
  return q * q * (3 - 2 * q);
};
const backOut = (k) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const q = clamp(k, 0, 1) - 1;
  return 1 + c3 * q * q * q + c1 * q * q;
};
const cyc = (v, p) => ((v % p) + p) % p;

const seed = [];
{
  let s = 41;
  for (let i = 0; i < 72; i++) {
    s = (s * 16807) % 2147483647;
    seed.push(s / 2147483647);
  }
}
const feedAt = (t) => smooth01((t - FEED_START) / FEED_RAMP);

function radialSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const puff = radialSprite(128, [
  [0, 'rgba(250,242,220,0.95)'],
  [0.45, 'rgba(246,236,215,0.42)'],
  [1, 'rgba(246,236,215,0)'],
]);
const warmPuff = radialSprite(128, [
  [0, 'rgba(248,234,204,0.9)'],
  [0.5, 'rgba(244,226,192,0.38)'],
  [1, 'rgba(244,226,192,0)'],
]);
const lamp = radialSprite(256, [
  [0, 'rgba(255,190,110,0.55)'],
  [0.5, 'rgba(255,170,90,0.16)'],
  [1, 'rgba(255,170,90,0)'],
]);

let W = 640;
let H = 400;
let DPR = 1;
let art = { x: 0, y: 0, w: 640, h: 400 };
let wallA = null;
let wallB = null;
let t0 = -1;

function layout() {
  const box = stage.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(220, Math.round(box.height));
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cbox = copy.getBoundingClientRect();
  const inset = Math.round(Math.min(48, W * 0.05));
  if (W >= 700) {
    art = {
      x: Math.ceil(cbox.right) + inset,
      y: inset,
      w: Math.max(120, W - Math.ceil(cbox.right) - inset * 2),
      h: Math.max(120, H - inset * 2),
    };
  } else {
    art = {
      x: inset,
      y: Math.ceil(cbox.bottom) + 10,
      w: Math.max(120, W - inset * 2),
      h: Math.max(90, H - Math.ceil(cbox.bottom) - Math.round(inset * 1.4)),
    };
  }
  wallA = ctx.createLinearGradient(0, 0, 0, H);
  wallA.addColorStop(0, '#1c140d');
  wallA.addColorStop(0.6, '#221910');
  wallA.addColorStop(1, '#281d12');
  wallB = ctx.createRadialGradient(W * 0.42, H * 0.4, Math.min(W, H) * 0.18, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  wallB.addColorStop(0, 'rgba(0,0,0,0)');
  wallB.addColorStop(1, 'rgba(8,5,2,0.6)');
}

function geometry() {
  const cx = art.x + 0.36 * art.w;
  const bedRx = Math.max(70, 0.37 * art.w);
  const bedRy = Math.max(22, 0.115 * art.h);
  const runRx = Math.max(60, 0.32 * art.w);
  const runRy = Math.max(14, 0.055 * art.h);
  const bedTopY = art.y + 0.62 * art.h;
  const bedSide = Math.max(26, 0.15 * art.h);
  const runTopY = bedTopY - Math.max(30, 0.145 * art.h);
  const sx = art.x + 0.8 * art.w; // spout x
  const sy = art.y + 0.52 * art.h; // spout mouth y
  const floorY = art.y + 0.9 * art.h;
  return { cx, bedRx, bedRy, runRx, runRy, bedTopY, bedSide, runTopY, sx, sy, floorY };
}

function omegaAt(t) {
  if (t < SPINUP[0]) return OMEGA_MIN;
  if (t < SPINUP[1]) return lerp(OMEGA_MIN, OMEGA_MAX, smooth01((t - SPINUP[0]) / (SPINUP[1] - SPINUP[0])));
  return OMEGA_MAX;
}

// closed-form integral of the speed ramp so the furrow angle is exact at any t
function wheelAngle(t) {
  const a0 = OMEGA_MIN * SPINUP[0];
  if (t <= SPINUP[0]) return OMEGA_MIN * t;
  const d = SPINUP[1] - SPINUP[0];
  if (t <= SPINUP[1]) {
    const k = (t - SPINUP[0]) / d;
    return a0 + OMEGA_MIN * (t - SPINUP[0]) + (OMEGA_MAX - OMEGA_MIN) * d * (k * k * k - 0.5 * k * k * k * k);
  }
  const a1 = a0 + OMEGA_MIN * d + (OMEGA_MAX - OMEGA_MIN) * d * 0.5;
  return a1 + OMEGA_MAX * (t - SPINUP[1]);
}

function flowAt(t) {
  if (t < FLOUR_TRICKLE) return 0;
  if (t < FLOUR_FULL) return smooth01((t - FLOUR_TRICKLE) / (FLOUR_FULL - FLOUR_TRICKLE));
  return 1;
}

function sackTopY(t, g) {
  const fillK = smooth01((t - SACK_FILL[0]) / (SACK_FILL[1] - SACK_FILL[0]));
  const hh = lerp(0.13 * art.h, 0.27 * art.h, fillK);
  return g.floorY - hh;
}

function drawChip(t, g, u, alpha) {
  const px = art.x + 0.7 * art.w;
  const py = art.y + 0.07 * art.h;
  const pw = 0.2 * art.w;
  const ph = 0.075 * art.h;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 6 * u);
  ctx.fillStyle = '#2a2118';
  ctx.fill();
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + 12 * u, py + ph / 2, Math.max(2, 3.4 * u), 0, Math.PI * 2);
  ctx.fillStyle = omegaAt(t) > 0.5 ? '#e8b563' : '#8a6f4a';
  ctx.fill();
  const rpm = Math.round(omegaAt(t) * 120);
  ctx.font = `600 ${Math.max(9, Math.round(13 * u))}px "Inter Var", "Inter", sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4e9d4';
  ctx.fillText(`RUNNER ${String(rpm).padStart(3, '0')} RPM`, px + 22 * u, py + ph * 0.66);
}

function drawHopper(g, u, alpha) {
  const hopTop = art.y + 0.05 * art.h;
  const throat = art.y + 0.22 * art.h;
  const halfW = 0.13 * art.w;
  ctx.globalAlpha = alpha;
  // grain heaped in the hopper
  ctx.beginPath();
  ctx.ellipse(g.cx, hopTop, halfW * 0.92, 0.032 * art.h, 0, Math.PI, 0);
  ctx.fillStyle = '#d9a441';
  ctx.fill();
  ctx.strokeStyle = '#9a7428';
  ctx.lineWidth = Math.max(1, 1.2 * u);
  ctx.stroke();
  // funnel walls
  ctx.beginPath();
  ctx.moveTo(g.cx - halfW, hopTop);
  ctx.lineTo(g.cx - 0.035 * art.w, throat);
  ctx.lineTo(g.cx - 0.012 * art.w, throat);
  ctx.lineTo(g.cx - halfW * 0.86, hopTop + 0.02 * art.h);
  ctx.closePath();
  ctx.fillStyle = '#4a3a29';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(g.cx + halfW, hopTop);
  ctx.lineTo(g.cx + 0.035 * art.w, throat);
  ctx.lineTo(g.cx + 0.012 * art.w, throat);
  ctx.lineTo(g.cx + halfW * 0.86, hopTop + 0.02 * art.h);
  ctx.closePath();
  ctx.fillStyle = '#5c4a34';
  ctx.fill();
  // throat tube down to the eye
  ctx.fillStyle = '#4a3a29';
  ctx.fillRect(g.cx - 0.02 * art.w, throat, 0.04 * art.w, g.runTopY - throat + 2);
  ctx.strokeStyle = '#2f2418';
  ctx.lineWidth = Math.max(1, 1.2 * u);
  ctx.strokeRect(g.cx - 0.02 * art.w, throat, 0.04 * art.w, g.runTopY - throat + 2);
}

function drawGrainStream(t, g, u, alpha) {
  const feed = feedAt(t);
  if (feed <= 0.02) return;
  const top = art.y + 0.23 * art.h;
  const eyeY = g.runTopY;
  for (let i = 0; i < 22; i++) {
    const age = cyc(t * 0.95 + i * 0.029, 0.6) / 0.6;
    // the stream grows downward from the throat while the feed opens
    const show = smooth01((feed - age) * 9);
    if (show <= 0.02) continue;
    const py = lerp(top, eyeY - 2, age);
    const px = g.cx + Math.sin(age * 14 + i * 2) * 4 * u;
    ctx.globalAlpha = alpha * show * (0.55 + 0.45 * Math.min(1, age * 6));
    ctx.beginPath();
    ctx.ellipse(px, py, Math.max(1.6, 3.2 * u), Math.max(1.3, 2.4 * u), 0.4, 0, Math.PI * 2);
    ctx.fillStyle = '#dfae4e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,88,32,0.8)';
    ctx.lineWidth = Math.max(0.5, 0.8 * u);
    ctx.stroke();
  }
  ctx.globalAlpha = alpha;
}

function drawStones(t, g, u, alpha) {
  const wa = wheelAngle(t);
  const omega = omegaAt(t);
  const squash = g.runRy / g.runRx;
  // timber platform
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#3a2f22';
  ctx.fillRect(g.cx - g.bedRx * 1.05, g.bedTopY + g.bedSide, g.bedRx * 2.1, g.floorY - g.bedTopY - g.bedSide);
  ctx.strokeStyle = 'rgba(20,14,8,0.6)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    const py = g.bedTopY + g.bedSide + (g.floorY - g.bedTopY - g.bedSide) * (i / 3);
    ctx.beginPath();
    ctx.moveTo(g.cx - g.bedRx * 1.05, py);
    ctx.lineTo(g.cx + g.bedRx * 1.05, py);
    ctx.stroke();
  }
  // bedstone side and top ring
  ctx.fillStyle = '#7c6c50';
  ctx.fillRect(g.cx - g.bedRx, g.bedTopY, g.bedRx * 2, g.bedSide);
  ctx.beginPath();
  ctx.ellipse(g.cx, g.bedTopY + g.bedSide, g.bedRx, g.bedRy * 0.9, 0, 0, Math.PI);
  ctx.fillStyle = '#6a5b42';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(g.cx, g.bedTopY, g.bedRx, g.bedRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#a08e6e';
  ctx.fill();
  // runner side
  ctx.fillStyle = '#8f7f60';
  ctx.fillRect(g.cx - g.runRx, g.runTopY, g.runRx * 2, g.bedTopY - g.runTopY + 2);
  ctx.beginPath();
  ctx.ellipse(g.cx, g.bedTopY + 1, g.runRx, g.runRy * 0.6, 0, 0, Math.PI);
  ctx.fillStyle = '#8f7f60';
  ctx.fill();
  ctx.strokeStyle = 'rgba(46,36,22,0.5)';
  for (let i = 0; i < 9; i++) {
    const px = g.cx - g.runRx + (i / 8) * g.runRx * 2;
    ctx.beginPath();
    ctx.moveTo(px, g.runTopY + g.runRy * 0.8);
    ctx.lineTo(px, g.bedTopY);
    ctx.stroke();
  }
  // runner top
  ctx.beginPath();
  ctx.ellipse(g.cx, g.runTopY, g.runRx, g.runRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b9a985';
  ctx.fill();
  ctx.strokeStyle = '#5c4d36';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.stroke();
  // furrows: curved, each with its own twist, so the pattern has no rotational symmetry
  // and any turn of the stone plainly moves it; drawn in ghost passes when fast
  const passes = omega > 0.45
    ? [[wa, 0.85], [wa - 0.3, 0.34], [wa - 0.58, 0.16]]
    : [[wa, 0.85]];
  ctx.lineCap = 'round';
  for (const [ang, al] of passes) {
    ctx.globalAlpha = alpha * al;
    ctx.strokeStyle = '#453723';
    ctx.lineWidth = Math.max(1, 2.2 * u);
    for (let i = 0; i < 18; i++) {
      const a = ang + (i * Math.PI * 2) / 18;
      const twist = 0.42 + (seed[20 + i] - 0.5) * 0.5;
      const r0 = 0.18 + (seed[38 + i] - 0.5) * 0.08;
      ctx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const k = s / 6;
        const r = lerp(r0, 0.95, k);
        const px = g.cx + Math.cos(a + twist * k) * g.runRx * r;
        const py = g.runTopY + Math.sin(a + twist * k) * g.runRx * r * squash;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  // the eye
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.runTopY, 0.035 * art.w, Math.max(4, g.runRy * 0.6), 0, 0, Math.PI * 2);
  ctx.fillStyle = '#241a10';
  ctx.fill();
  // the painted mark on the rim: one ochre notch that rides the stone, displaced as it turns
  const mark = (ang, al) => {
    ctx.globalAlpha = alpha * al;
    ctx.strokeStyle = '#e8b563';
    ctx.lineWidth = Math.max(2, 5.5 * u);
    ctx.beginPath();
    ctx.ellipse(g.cx, g.runTopY, g.runRx * 0.965, g.runRx * 0.965 * squash, 0, ang - 0.085, ang + 0.085);
    ctx.stroke();
  };
  mark(wa - 0.9, 0.95);
  if (omega > 0.45) mark(wa - 0.9 - 0.3, 0.3);
  // rim streaked while it runs: dashes riding round at rim speed, gone when the stone stands
  ctx.setLineDash([15 * u, 24 * u]);
  ctx.lineDashOffset = -wa * g.runRx;
  for (const [rr, al] of [[1.05, 0.5], [1.14, 0.3]]) {
    ctx.globalAlpha = alpha * al * omega;
    ctx.strokeStyle = '#f0e3c4';
    ctx.lineWidth = Math.max(1, 2.4 * u);
    ctx.beginPath();
    ctx.ellipse(g.cx, g.runTopY, g.runRx * rr, g.runRx * rr * squash, 0, 0.35, 2.75);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
}

function drawPlume(t, g, u, alpha) {
  const omega = omegaAt(t);
  const k = smooth01((omega - 0.3) / 0.55); // no flour until the mill works
  if (k <= 0.02) return;
  // a pale band of fresh flour along the gap between runner and bedstone, all round
  // the visible front rim
  ctx.globalAlpha = alpha * 0.85 * k;
  ctx.strokeStyle = '#f6ecd7';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, 5.5 * u);
  ctx.beginPath();
  ctx.ellipse(g.cx, g.bedTopY + 1, g.runRx, g.runRy * 0.62, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
  // a dusty lip riding just over it
  ctx.globalAlpha = alpha * 0.35 * k;
  ctx.lineWidth = Math.max(5, 10 * u);
  ctx.beginPath();
  ctx.ellipse(g.cx, g.bedTopY + 2 * u, g.runRx * 1.02, g.runRy * 0.75, 0, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // a rolling cloud of soft cream puffs, a clear step lighter than the stone,
  // spilling down the bedstone's front
  const n = 14;
  for (let i = 0; i < n; i++) {
    const ph = cyc(t * 0.3 + i * 0.071, 1);
    const ang = 0.14 + (i / (n - 1)) * (Math.PI - 0.28);
    const px = g.cx + Math.cos(ang) * g.runRx * 0.96 + Math.sin(ph * 6 + i * 1.7) * 6 * u;
    const py = g.bedTopY + Math.sin(ang) * g.runRy * 0.62 + 6 * u + ph * (g.bedSide + 16 * u);
    const size = (26 + 36 * ph) * u;
    ctx.globalAlpha = alpha * Math.sin(Math.PI * ph) * 0.62 * k;
    ctx.drawImage(puff, px - size / 2, py - size / 2, size, size);
  }
  // a couple of slow wisps curling off the rim ends
  for (const sgn of [-1, 1]) {
    const ph = cyc(t * 0.2 + (sgn + 1) * 0.5, 1);
    const px = g.cx + sgn * g.runRx * 0.92 + sgn * ph * 26 * u;
    const py = g.bedTopY + 2 * u - ph * 34 * u;
    const size = (28 + 36 * ph) * u;
    ctx.globalAlpha = alpha * Math.sin(Math.PI * ph) * 0.3 * k;
    ctx.drawImage(warmPuff, px - size / 2, py - size / 2, size, size);
  }
  ctx.lineCap = 'butt';
  ctx.globalAlpha = alpha;
}

function drawChute(t, g, u, alpha) {
  const flow = flowAt(t);
  const x0 = g.cx + g.bedRx * 0.7;
  const y0 = g.bedTopY + g.bedSide * 0.35;
  const x1 = g.sx;
  const y1 = g.sy;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = (-dy / len) * 8 * u;
  const ny = (dx / len) * 8 * u;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(x0 + nx, y0 + ny);
  ctx.lineTo(x1 + nx, y1 + ny);
  ctx.lineTo(x1 - nx, y1 - ny);
  ctx.lineTo(x0 - nx, y0 - ny);
  ctx.closePath();
  ctx.fillStyle = '#4a3a29';
  ctx.fill();
  ctx.strokeStyle = '#2f2418';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.stroke();
  // support post
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  ctx.strokeStyle = '#3a2d1d';
  ctx.lineWidth = Math.max(1, 4 * u);
  ctx.beginPath();
  ctx.moveTo(mx, my + 6 * u);
  ctx.lineTo(mx, g.floorY);
  ctx.stroke();
  // flour running down the chute
  if (flow > 0) {
    ctx.globalAlpha = alpha * flow;
    ctx.strokeStyle = '#f6ecd7';
    ctx.lineWidth = Math.max(2, 7 * u);
    ctx.setLineDash([12 * u, 14 * u]);
    ctx.lineDashOffset = -t * 60 * u;
    ctx.beginPath();
    ctx.moveTo(x0 + dx * 0.12, y0 + dy * 0.12);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawSack(t, g, u, alpha) {
  const fillK = smooth01((t - SACK_FILL[0]) / (SACK_FILL[1] - SACK_FILL[0]));
  const dressK = smooth01((t - DRESSED[0]) / (DRESSED[1] - DRESSED[0]));
  const w2 = 0.17 * art.w;
  const hh = lerp(0.13 * art.h, 0.27 * art.h, fillK);
  const base = g.floorY;
  const topY = base - hh;
  const cx2 = g.sx;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(cx2 - w2 * 0.36, topY);
  ctx.bezierCurveTo(cx2 - w2 * 0.55, topY + hh * 0.15, cx2 - w2 * 0.5, base - hh * 0.2, cx2 - w2 * 0.5, base);
  ctx.lineTo(cx2 + w2 * 0.5, base);
  ctx.bezierCurveTo(cx2 + w2 * 0.5, base - hh * 0.2, cx2 + w2 * 0.55, topY + hh * 0.15, cx2 + w2 * 0.36, topY);
  ctx.closePath();
  ctx.fillStyle = '#d9c49a';
  ctx.fill();
  ctx.strokeStyle = '#8a734c';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.stroke();
  // weave
  ctx.strokeStyle = 'rgba(122,100,64,0.28)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const wy = base - (hh * i) / 5;
    ctx.beginPath();
    ctx.moveTo(cx2 - w2 * 0.46, wy);
    ctx.lineTo(cx2 + w2 * 0.46, wy);
    ctx.stroke();
  }
  // slack creases while empty
  ctx.globalAlpha = alpha * (1 - fillK) * 0.6;
  ctx.strokeStyle = '#a5875a';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.beginPath();
  ctx.moveTo(cx2 - w2 * 0.3, base - hh * 0.45);
  ctx.quadraticCurveTo(cx2, base - hh * 0.55, cx2 + w2 * 0.3, base - hh * 0.45);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  // flour heaped at the mouth
  const flow = flowAt(t);
  if (flow > 0) {
    ctx.globalAlpha = alpha * flow * 0.9;
    ctx.beginPath();
    ctx.ellipse(cx2, topY + Math.max(2, 4 * u), w2 * 0.3, Math.max(3, 8 * u), 0, Math.PI, 0);
    ctx.fillStyle = '#f3e9d2';
    ctx.fill();
    ctx.globalAlpha = alpha;
  }
  // tie and ears when dressed
  if (dressK > 0) {
    const e = backOut(dressK);
    ctx.fillStyle = '#d9c49a';
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx2 + sgn * w2 * 0.22, topY);
      ctx.lineTo(cx2 + sgn * w2 * 0.4, topY - 24 * u * e);
      ctx.lineTo(cx2 + sgn * w2 * 0.1, topY - 10 * u * e);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a734c';
      ctx.lineWidth = Math.max(1, 1.4 * u);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.roundRect(cx2 - w2 * 0.36, topY - 8 * u * e, w2 * 0.72, Math.max(2, 9 * u * e), 4 * u);
    ctx.fillStyle = '#a5875a';
    ctx.fill();
    ctx.strokeStyle = '#6e5836';
    ctx.lineWidth = Math.max(1, 1.6 * u);
    ctx.stroke();
  }
  // stencil once dressed
  if (dressK > 0.5) {
    ctx.globalAlpha = alpha * ((dressK - 0.5) / 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4a3826';
    ctx.font = `700 ${Math.max(8, Math.round(12 * u))}px "Inter Var", "Inter", sans-serif`;
    ctx.fillText('STONE-GROUND', cx2, topY + hh * 0.45);
    ctx.font = `500 ${Math.max(7, Math.round(9 * u))}px "Inter Var", "Inter", sans-serif`;
    ctx.fillText('MILL FLOOR', cx2, topY + hh * 0.45 + 15 * u);
  }
  ctx.globalAlpha = alpha;
}

function drawFlour(t, g, u, alpha) {
  const flow = flowAt(t);
  if (flow <= 0) return;
  const my = sackTopY(t, g) + 6 * u;
  // the pour: a soft cream stream about 26 px wide at the chute's lower lip,
  // narrowing a little as it falls, with a lighter core and feathered edges,
  // from the lip down into the sack's open mouth
  const sway = Math.sin(t * 7) * 2 * u;
  const hw0 = 13 * u;
  const hw1 = 10 * u;
  const grad = ctx.createLinearGradient(g.sx - hw0, 0, g.sx + hw0, 0);
  grad.addColorStop(0, 'rgba(243,233,210,0)');
  grad.addColorStop(0.2, 'rgba(243,233,210,0.6)');
  grad.addColorStop(0.44, 'rgba(251,244,226,0.95)');
  grad.addColorStop(0.56, 'rgba(251,244,226,0.95)');
  grad.addColorStop(0.8, 'rgba(243,233,210,0.6)');
  grad.addColorStop(1, 'rgba(243,233,210,0)');
  ctx.globalAlpha = alpha * 0.92 * flow;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(g.sx - hw0, g.sy + 2 * u);
  ctx.quadraticCurveTo(g.sx - hw1 + sway, (g.sy + my) / 2, g.sx - hw1, my);
  ctx.lineTo(g.sx + hw1, my);
  ctx.quadraticCurveTo(g.sx + hw1 + sway, (g.sy + my) / 2, g.sx + hw0, g.sy + 2 * u);
  ctx.closePath();
  ctx.fill();
  // small dust puff where the stream lands, hugging the sack's mouth
  for (let i = 0; i < 6; i++) {
    const ph = cyc(t * 0.8 + i * 0.19, 1);
    const px = g.sx + (i % 2 ? -1 : 1) * (4 + 24 * ph) * u;
    const py = my - 2 * u - 12 * ph * u;
    const size = (12 + 24 * ph) * u;
    ctx.globalAlpha = alpha * Math.sin(Math.PI * ph) * 0.55 * flow;
    ctx.drawImage(puff, px - size / 2, py - size / 2, size, size);
  }
  // slow dust veils drifting from the sack
  for (let i = 0; i < 2; i++) {
    const ph = cyc(t * 0.22 + i * 0.5, 1);
    const px = g.sx + ph * 0.1 * art.w;
    const py = my - 0.05 * art.h - ph * 0.02 * art.h;
    const size = 0.1 * art.w;
    ctx.globalAlpha = alpha * (1 - ph) * 0.18 * flow;
    ctx.drawImage(puff, px - size / 2, py - size / 2, size, size);
  }
  ctx.globalAlpha = alpha;
}

function drawFloor(g, u, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  for (let i = 0; i < 3; i++) {
    const py = g.floorY + (i * 0.032 * art.h);
    ctx.beginPath();
    ctx.moveTo(art.x, py);
    ctx.lineTo(art.x + art.w, py);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 6; i++) {
    const px = art.x + (i / 6) * art.w + 20;
    ctx.beginPath();
    ctx.moveTo(px, g.floorY);
    ctx.lineTo(px, art.y + art.h);
    ctx.stroke();
  }
}

function render(nowMs) {
  const t = t0 < 0 ? 0 : ((nowMs - t0) / 1000) % LOOP;
  const alpha =
    Math.min(1, 0.85 + 0.15 * (t / 0.25)) *
    (t > FADE_AT ? Math.max(0, 1 - (t - FADE_AT) / (LOOP - FADE_AT)) : 1);
  const u = Math.max(0.45, art.h / 620);
  const g = geometry();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = wallA;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = wallB;
  ctx.fillRect(0, 0, W, H);
  // lamplight and dust motes
  ctx.globalAlpha = alpha;
  ctx.drawImage(lamp, art.x + 0.14 * art.w - 0.28 * art.h, art.y + 0.16 * art.h - 0.28 * art.h, 0.56 * art.h, 0.56 * art.h);
  for (let i = 0; i < 8; i++) {
    const px = art.x + (0.1 + 0.55 * seed[i]) * art.w + Math.sin(t * 0.6 + i * 2) * 8 * u;
    const py = art.y + (0.12 + 0.4 * seed[i + 8]) * art.h + Math.cos(t * 0.5 + i) * 6 * u;
    ctx.globalAlpha = alpha * (0.14 + 0.12 * Math.sin(t * 1.2 + i * 1.7));
    ctx.fillStyle = '#f0dfb8';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1, 1.6 * u), 0, Math.PI * 2);
    ctx.fill();
  }
  drawFloor(g, u, alpha);
  drawChip(t, g, u, alpha);
  drawHopper(g, u, alpha);
  drawStones(t, g, u, alpha);
  drawGrainStream(t, g, u, alpha);
  drawPlume(t, g, u, alpha);
  drawChute(t, g, u, alpha);
  drawSack(t, g, u, alpha);
  drawFlour(t, g, u, alpha);
  ctx.globalAlpha = 1;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  layout();
}).observe(stage);

layout();
const warm = Promise.all([
  document.fonts.load('600 16px "Inter Var"'),
  document.fonts.load('700 16px "Inter Var"'),
  document.fonts.load('500 16px "Inter Var"'),
  document.fonts.load('300 16px "Mona Sans Var"'),
]).catch(() => {});
warm.then(() => {
  layout();
  render(0);
  t0 = performance.now();
  requestAnimationFrame(frame);
});
