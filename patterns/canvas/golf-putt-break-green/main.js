/**
 * The break, seen from above. Three putts share one cup: each follows a Catmull-Rom path
 * whose middle controls sit downhill of the start line, so the ball dies toward the high
 * side, feeds down the slope and drops. Roll speed decays like a real putt, the dotted
 * trail stays behind, and every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEG_T = 3.6; // seconds per putt (aim + roll + rest)
const AIM_T = 0.65; // seconds the aim line shows before the stroke
const ROLL_T = 2.3; // seconds of roll
const CUP = [0.585, 0.46]; // cup position as a fraction of the stage
const PUTTS = [
  { start: [0.185, 0.7], bend: [0.16, -0.1], label: '4.3 M · BREAKS RIGHT' },
  { start: [0.8, 0.66], bend: [-0.22, -0.06], label: '3.1 M · BIG LEFT BREAK' },
  { start: [0.3, 0.2], bend: [-0.08, 0.18], label: '5.2 M · DOWNHILL SLIDER' },
];
// ---------------------------------------------------------------------------------------------

const LOOP = PUTTS.length * SEG_T;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, statics = null;
const paths = []; // per putt: SX[], SY[], SC[] cumulative length, total
let ballR = 7, cupPt = [0, 0];
let lastText = '', lastKey = '';
const DASH = [6, 7];

function catmull(pts, out) {
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = 32;
    for (let k = i === 0 ? 0 : 1; k <= n; k++) {
      const u = k / n, u2 = u * u, u3 = u2 * u;
      out.push(
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3)
      );
    }
  }
}

function buildPutts() {
  paths.length = 0;
  for (const putt of PUTTS) {
    const s = [putt.start[0] * W, putt.start[1] * H];
    const e = [CUP[0] * W, CUP[1] * H];
    const dx = e[0] - s[0], dy = e[1] - s[1];
    const len = Math.hypot(dx, dy);
    const dir = [dx / len, dy / len];
    const perp = [-dir[1], dir[0]];
    const m1 = [s[0] + dir[0] * len * 0.38 + perp[0] * putt.bend[0] * len, s[1] + dir[1] * len * 0.38 + perp[1] * putt.bend[1] * len];
    const m2 = [s[0] + dir[0] * len * 0.75 + perp[0] * putt.bend[0] * len * 0.35, s[1] + dir[1] * len * 0.75 + perp[1] * putt.bend[1] * len * 0.35];
    const raw = [];
    catmull([s, m1, m2, e], raw);
    const SX = [], SY = [], SC = [0];
    let total = 0;
    for (let k = 0; k < raw.length; k += 2) {
      const x = raw[k], y = raw[k + 1];
      if (k > 0) total += Math.hypot(x - SX[SX.length - 1], y - SY[SY.length - 1]);
      SX.push(x);
      SY.push(y);
      SC.push(total);
    }
    paths.push({ SX, SY, SC, total, start: s });
  }
  cupPt = [CUP[0] * W, CUP[1] * H];
}

function pathAt(p, frac) {
  const target = Math.max(0, Math.min(1, frac)) * p.total;
  const sc = p.SC;
  let k = 1;
  while (k < sc.length - 1 && sc[k] < target) k++;
  const span = sc[k] - sc[k - 1] || 1;
  const f = (target - sc[k - 1]) / span;
  return [
    p.SX[k - 1] + (p.SX[k] - p.SX[k - 1]) * f,
    p.SY[k - 1] + (p.SY[k] - p.SY[k - 1]) * f,
  ];
}

function paintStatics() {
  statics = document.createElement('canvas');
  statics.width = canvas.width;
  statics.height = canvas.height;
  const c = statics.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#efe9db';
  c.fillRect(0, 0, W, H);
  const gcx = W * 0.5, gcy = H * 0.52;
  // fringe
  c.fillStyle = '#8ca06e';
  c.beginPath();
  c.ellipse(gcx, gcy, W * 0.415, H * 0.4, 0, 0, Math.PI * 2);
  c.fill();
  // the green itself
  const gr = c.createLinearGradient(W * 0.2, H * 0.15, W * 0.8, H * 0.9);
  gr.addColorStop(0, '#b4c08f');
  gr.addColorStop(1, '#94a374');
  c.fillStyle = gr;
  c.beginPath();
  c.ellipse(gcx, gcy, W * 0.4, H * 0.385, 0, 0, Math.PI * 2);
  c.fill();
  // slope shading toward the low corner
  const slope = c.createLinearGradient(W * 0.25, H * 0.2, W * 0.78, H * 0.85);
  slope.addColorStop(0, 'rgba(24,44,20,0)');
  slope.addColorStop(1, 'rgba(24,44,20,0.17)');
  c.fillStyle = slope;
  c.beginPath();
  c.ellipse(gcx, gcy, W * 0.4, H * 0.385, 0, 0, Math.PI * 2);
  c.fill();
  // fall-line chevrons pointing downhill
  c.strokeStyle = 'rgba(30,44,22,0.2)';
  c.lineWidth = 2;
  c.lineCap = 'round';
  const dn = Math.hypot(0.53, 0.65);
  const dxn = 0.53 / dn, dyn = 0.65 / dn;
  for (let i = 0; i < 6; i++) {
    const ax = W * (0.32 + i * 0.075), ay = H * (0.3 + i * 0.1);
    const s = 9;
    c.beginPath();
    c.moveTo(ax - dxn * s * 0.7 - dyn * s * 0.6, ay - dyn * s * 0.7 + dxn * s * 0.6);
    c.lineTo(ax + dxn * s * 0.4, ay + dyn * s * 0.4);
    c.lineTo(ax - dxn * s * 0.7 + dyn * s * 0.6, ay - dyn * s * 0.7 - dxn * s * 0.6);
    c.stroke();
  }
  // cup, flagstick and its shadow
  c.strokeStyle = 'rgba(30,42,24,0.14)';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(cupPt[0], cupPt[1]);
  c.lineTo(cupPt[0] + 70, cupPt[1] + 74);
  c.stroke();
  c.fillStyle = 'rgba(14,22,10,0.5)';
  c.beginPath();
  c.ellipse(cupPt[0] + 2, cupPt[1] + 2, 9, 6.5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#161d10';
  c.beginPath();
  c.ellipse(cupPt[0], cupPt[1], 8, 5.5, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(250,248,238,0.9)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(cupPt[0], cupPt[1], 8, 5.5, 0, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#3a2c20';
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(cupPt[0], cupPt[1] - 4);
  c.lineTo(cupPt[0] - 9, cupPt[1] - 104);
  c.stroke();
  c.fillStyle = '#d95f2b';
  c.beginPath();
  c.moveTo(cupPt[0] - 9, cupPt[1] - 104);
  c.lineTo(cupPt[0] + 22, cupPt[1] - 95);
  c.lineTo(cupPt[0] - 9, cupPt[1] - 86);
  c.closePath();
  c.fill();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ballR = Math.max(7, Math.min(9, H * 0.012));
  buildPutts();
  paintStatics();
}

function render(nowSec) {
  const t = nowSec % LOOP;
  const seg = Math.min(PUTTS.length - 1, Math.floor(t / SEG_T));
  const tt = t - seg * SEG_T;
  const p = paths[seg];

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(statics, 0, 0, W, H);

  const inAim = tt < AIM_T;
  const aimFade = inAim ? Math.min(1, tt / 0.2, Math.max(0, (AIM_T - tt) / 0.15)) : 0;

  // aim line and ball ring during the read
  if (aimFade > 0) {
    const dirPt = pathAt(p, 0.2);
    ctx.save();
    ctx.globalAlpha = aimFade;
    ctx.strokeStyle = 'rgba(35,42,26,0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash(DASH);
    ctx.beginPath();
    ctx.moveTo(p.start[0], p.start[1]);
    ctx.lineTo(dirPt[0], dirPt[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(p.start[0], p.start[1], 13 + 3 * Math.sin(nowSec * 6), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const rolling = tt >= AIM_T && tt < AIM_T + ROLL_T;
  const rp = rolling ? (tt - AIM_T) / ROLL_T : 0;
  const frac = rolling ? 1 - Math.pow(1 - rp, 1.35) : 0;
  const rest = tt >= AIM_T + ROLL_T;

  // dotted trail
  let trailAlpha = 0;
  if (rolling) trailAlpha = 0.4;
  else if (rest) trailAlpha = Math.max(0, 1 - (tt - AIM_T - ROLL_T) / 0.5);
  if (trailAlpha > 0) {
    const upto = rolling ? frac * (p.SX.length - 1) : p.SX.length - 1;
    ctx.strokeStyle = 'rgba(38,42,26,' + (trailAlpha * 0.7).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.SX[0], p.SY[0]);
    for (let k = 1; k <= upto; k++) ctx.lineTo(p.SX[k], p.SY[k]);
    ctx.stroke();
    ctx.fillStyle = 'rgba(38,42,26,' + trailAlpha.toFixed(3) + ')';
    for (let k = 0; k <= upto; k += 4) {
      ctx.beginPath();
      ctx.arc(p.SX[k], p.SY[k], 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // the ball
  const ballAlpha = inAim ? aimFade : rolling || rest ? Math.max(0, 1 - Math.max(0, (tt - AIM_T - ROLL_T) / 0.3)) : 0;
  if (ballAlpha > 0 && rolling) {
    let pos = pathAt(p, frac);
    let scale = 1;
    if (rp > 0.9) {
      const dp = (rp - 0.9) / 0.1;
      pos = [
        pos[0] + (cupPt[0] - pos[0]) * dp + Math.sin(dp * 9) * 3 * (1 - dp),
        pos[1] + (cupPt[1] - pos[1]) * dp + Math.cos(dp * 9) * 2 * (1 - dp),
      ];
      scale = 1 - 0.72 * dp;
    }
    ctx.save();
    ctx.globalAlpha = ballAlpha;
    ctx.fillStyle = 'rgba(24,32,16,0.3)';
    ctx.beginPath();
    ctx.ellipse(pos[0] + 2, pos[1] + 3, ballR * scale, ballR * 0.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f5ec';
    ctx.beginPath();
    ctx.arc(pos[0], pos[1], ballR * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,130,100,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(pos[0], pos[1], ballR * 0.62 * scale, 0.6 + frac * 5, 2.6 + frac * 5);
    ctx.stroke();
    ctx.restore();
  }

  // cup pulse as the ball drops
  if (rest) {
    const q = Math.min(1, (tt - AIM_T - ROLL_T) / 0.45);
    if (q < 1) {
      ctx.strokeStyle = 'rgba(35,42,26,' + (0.4 * (1 - q)).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cupPt[0], cupPt[1], 8 + q * 26, 5.5 + q * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const loopNo = Math.floor(nowSec / LOOP);
  const key = seg + ':' + loopNo;
  if (key !== lastKey) {
    const dropped = loopNo * PUTTS.length + seg + 1;
    readoutEl.innerHTML = 'PUTT ' + (seg + 1) + ' OF ' + PUTTS.length + ' · <b>' + PUTTS[seg].label + '</b> · DROPPED ' + dropped;
    lastKey = key;
  }
}

layout();
render(0);
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
