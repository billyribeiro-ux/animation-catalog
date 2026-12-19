/**
 * Shuffleboard sand glide. A click flicks a weighted puck down a waxed, sanded board:
 * it glides through the yellow powder sweeping a wake behind it, banks off the right
 * rail with a puff of sand and eases to rest with its nose on the ten, inside the
 * scoring triangle. The path is a sampled spline; sand is an offscreen layer the puck
 * erases as it travels, so the swept wake persists in every later frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAUNCH_AT = 0.08; // seconds after the click when the puck leaves the hand
const T_GLIDE = 0.95; // seconds from hand to rest
const HAND_BACK = 0.3; // seconds the hand takes to settle back after the flick
const PUFF_T = 0.45; // seconds the sand puff at the rail stays visible
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.court');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const playVal = document.querySelector('[data-play]');
const scoreVal = document.querySelector('[data-score]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let puckR = 10;
let path = [];
let cum = [0];
let totalLen = 1;
let bankU = 0.45;
let bankPt = { x: 0, y: 0 };
let start = { x: 0, y: 0 };
let rest = { x: 0, y: 0 };
let puffDirs = [];
let grain = [];
let sand = null;
let sctx = null;
let sweptU = 0;
let tossT = null;

const nowS = () => performance.now() / 1000;
const lerp = (a, b, k) => a + (b - a) * k;

function boardRect() {
  return { x0: 0.455 * W, x1: 0.875 * W, y0: 0.03 * H, y1: 0.97 * H };
}

function surfRect() {
  const b = boardRect();
  const rw = 0.02 * W;
  return { x0: b.x0 + rw, x1: b.x1 - rw, y0: b.y0 + rw * 0.8, y1: b.y1 - rw * 0.8 };
}

function quad(a, c, b) {
  const out = [];
  for (let k = 0; k <= 130; k++) {
    const t = k / 130;
    const u = 1 - t;
    out.push({
      x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
    });
  }
  return out;
}

function buildPath() {
  const s = surfRect();
  const cx = (s.x0 + s.x1) / 2;
  puckR = Math.max(8, 0.02 * W);
  start = { x: cx, y: 0.815 * H };
  bankPt = { x: s.x1 - puckR - 0.006 * W, y: 0.47 * H };
  rest = { x: cx, y: 0.122 * H };
  const q1 = quad(start, { x: cx + 0.15 * W, y: 0.6 * H }, bankPt);
  const q2 = quad(bankPt, { x: cx + 0.085 * W, y: 0.26 * H }, rest);
  path = q1.concat(q2.slice(1));
  cum = [0];
  for (let k = 1; k < path.length; k++) {
    const dx = path[k].x - path[k - 1].x;
    const dy = path[k].y - path[k - 1].y;
    cum.push(cum[k - 1] + Math.hypot(dx, dy));
  }
  totalLen = cum[cum.length - 1] || 1;
  bankU = cum[130] / totalLen;
}

function posAt(u) {
  const d = Math.max(0, Math.min(1, u)) * totalLen;
  let k = 1;
  while (k < cum.length - 1 && cum[k] < d) k++;
  const seg = cum[k] - cum[k - 1] || 1;
  const f = (d - cum[k - 1]) / seg;
  return {
    x: path[k - 1].x + (path[k].x - path[k - 1].x) * f,
    y: path[k - 1].y + (path[k].y - path[k - 1].y) * f,
  };
}

function glideU(te) {
  const s = Math.max(0, Math.min(1, (te - LAUNCH_AT) / T_GLIDE));
  return s * (0.85 + 0.15 * s);
}

function scatter() {
  sand = document.createElement('canvas');
  sand.width = canvas.width;
  sand.height = canvas.height;
  sctx = sand.getContext('2d');
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const s = surfRect();
  let seed = 23;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const colors = ['#ecd06f', '#f2dc8a', '#dcbd5e', '#e7ca6c'];
  for (let i = 0; i < 1900; i++) {
    const x = s.x0 + rnd() * (s.x1 - s.x0);
    const y = s.y0 + rnd() * (s.y1 - s.y0);
    sctx.globalAlpha = 0.35 + rnd() * 0.5;
    sctx.fillStyle = colors[(rnd() * 4) | 0];
    sctx.fillRect(x, y, 1.6 + rnd() * 1.6, 1.6 + rnd() * 1.6);
  }
  sctx.globalAlpha = 1;
}

function sweep(u0, u1) {
  if (!sctx || u1 <= u0) return;
  const steps = Math.max(1, Math.ceil((u1 - u0) * 260));
  const r = puckR * 1.15;
  for (let pass = 0; pass < 2; pass++) {
    if (pass === 0) {
      sctx.globalCompositeOperation = 'destination-out';
      sctx.fillStyle = 'rgba(0, 0, 0, 1)';
    } else {
      sctx.globalCompositeOperation = 'source-over';
      sctx.fillStyle = 'rgba(96, 58, 22, 0.10)';
    }
    for (let k = 0; k <= steps; k++) {
      const p = posAt(u0 + ((u1 - u0) * k) / steps);
      sctx.beginPath();
      sctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      sctx.fill();
    }
  }
  sctx.globalCompositeOperation = 'source-over';
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildPath();
  grain = [];
  let seed = 41;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const s = surfRect();
  for (let i = 0; i < 26; i++) {
    grain.push({ x: s.x0 + rnd() * (s.x1 - s.x0), w: rnd() * Math.PI * 2 });
  }
  puffDirs = [];
  for (let i = 0; i < 8; i++) {
    const a = rnd() * Math.PI * 2;
    puffDirs.push({ x: Math.cos(a), y: Math.sin(a) * 0.6, sp: 0.5 + rnd() });
  }
  scatter();
  sweptU = 0;
}

function drawInk() {
  const s = surfRect();
  const cx = (s.x0 + s.x1) / 2;
  const apexY = 0.085 * H;
  const baseY = 0.245 * H;
  const halfBase = s.x1 - 0.02 * W - cx;
  const hw = (y) => ((y - apexY) / (baseY - apexY)) * halfBase;
  ctx.strokeStyle = '#4a2c14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, apexY);
  ctx.lineTo(s.x1 - 0.02 * W, baseY);
  ctx.lineTo(s.x0 + 0.02 * W, baseY);
  ctx.closePath();
  ctx.stroke();
  for (const y of [0.135 * H, 0.19 * H]) {
    ctx.beginPath();
    ctx.moveTo(cx - hw(y), y);
    ctx.lineTo(cx + hw(y), y);
    ctx.stroke();
  }
  // foul line
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x0 + 4, 0.7 * H);
  ctx.lineTo(s.x1 - 4, 0.7 * H);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // zone numerals, right of the triangle
  ctx.fillStyle = 'rgba(74, 44, 20, 0.85)';
  ctx.font = `700 ${Math.round(0.021 * W)}px "Mona Sans Var", "Inter Var", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('10', s.x1 - 0.008 * W, 0.118 * H);
  ctx.fillText('8', s.x1 - 0.008 * W, 0.168 * H);
  ctx.fillText('7', s.x1 - 0.008 * W, 0.222 * H);
}

function drawBoard() {
  const b = boardRect();
  const s = surfRect();
  ctx.fillStyle = '#7a4a26';
  ctx.strokeStyle = '#4c2d17';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d9a15e';
  ctx.beginPath();
  ctx.roundRect(s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 170, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // grain
  ctx.strokeStyle = 'rgba(120, 70, 25, 0.10)';
  ctx.lineWidth = 1.5;
  for (const g of grain) {
    ctx.beginPath();
    ctx.moveTo(g.x, s.y0 + 4);
    ctx.bezierCurveTo(g.x + Math.sin(g.w) * 8, H * 0.35, g.x - Math.sin(g.w) * 8, H * 0.6, g.x, s.y1 - 4);
    ctx.stroke();
  }
  // wax sheen band
  const cx = (s.x0 + s.x1) / 2;
  ctx.fillStyle = 'rgba(255, 240, 200, 0.06)';
  ctx.fillRect(cx - 0.06 * W, s.y0, 0.12 * W, s.y1 - s.y0);
  // foot rail
  ctx.fillStyle = '#5e3717';
  ctx.fillRect(b.x0, b.y1 - 0.025 * H, b.x1 - b.x0, 0.025 * H);
  drawInk();
}

function drawPuck(x, y, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(40, 20, 8, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, puckR * 1.12, puckR * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, puckR, 0, Math.PI * 2);
  ctx.fillStyle = '#26221d';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, puckR * 0.2);
  ctx.strokeStyle = '#c9973f';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, puckR * 0.55, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.5)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, puckR * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#0f0d0b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - puckR * 0.35, y - puckR * 0.35, puckR * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 240, 210, 0.28)';
  ctx.fill();
  ctx.restore();
}

function capsule(x1, y1, x2, y2, w, fill, edge) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = edge;
  ctx.lineWidth = w + 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawHand(hx, hy, holding) {
  ctx.save();
  ctx.fillStyle = 'rgba(30, 15, 5, 0.28)';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 6, 0.038 * W, 0.03 * H, 0, 0, Math.PI * 2);
  ctx.fill();
  // fingers radiating around the puck; longer and open once the puck is away
  const reach = holding ? 0.026 * W : 0.038 * W;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI * (0.18 + k * 0.21);
    const bx = hx + Math.cos(a) * 0.01 * W;
    const by = hy + Math.sin(a) * 0.012 * H;
    capsule(bx, by, hx + Math.cos(a) * reach, hy + Math.sin(a) * reach * 0.9, 0.014 * W, '#e6ac74', '#5d3420');
  }
  capsule(hx + 0.006 * W, hy - 0.018 * H, hx + 0.024 * W, hy - 0.032 * H, 0.017 * W, '#e6ac74', '#5d3420');
  // palm over the puck
  ctx.fillStyle = '#e6ac74';
  ctx.strokeStyle = '#5d3420';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 0.028 * W, 0.026 * H, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(160, 96, 52, 0.45)';
  ctx.beginPath();
  ctx.ellipse(hx + 0.002 * W, hy + 0.008 * H, 0.019 * W, 0.011 * H, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(t) {
  const te = tossT === null ? -1 : t - tossT;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1b110a';
  ctx.fillRect(0, 0, W, H);

  // advance the swept wake to the puck's current position
  const launched = tossT !== null && te > LAUNCH_AT;
  const u = launched ? Math.min(1, glideU(te)) : 0;
  if (u > sweptU) {
    sweep(sweptU, u);
    sweptU = u;
  }

  drawBoard();
  ctx.drawImage(sand, 0, 0, W, H);

  // sand puff at the bank
  if (launched) {
    const sBank = bankU;
    const tBank = LAUNCH_AT + T_GLIDE * sBank;
    const tau = te - tBank;
    if (tau > 0 && tau < PUFF_T) {
      const k = tau / PUFF_T;
      for (const d of puffDirs) {
        const px = bankPt.x + d.x * k * 0.045 * W * d.sp;
        const py = bankPt.y + d.y * k * 0.045 * W * d.sp;
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.fillStyle = '#caa24a';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f7e6a0';
        ctx.beginPath();
        ctx.arc(px - 0.8, py - 0.8, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // puck with motion ghosts
  if (launched && u < 1) {
    for (const pair of [[0.024, 0.14], [0.012, 0.28]]) {
      const ub = u - pair[0];
      if (ub > 0) {
        const p = posAt(ub);
        drawPuck(p.x, p.y, pair[1]);
      }
    }
  }
  const puckPos = launched ? posAt(u) : start;
  drawPuck(puckPos.x, puckPos.y, 1);

  // the hand: pressing the puck before the flick, settled back after it
  const cx = (surfRect().x0 + surfRect().x1) / 2;
  const retreat = launched ? 1 - (1 - Math.min(1, (te - LAUNCH_AT) / HAND_BACK)) ** 2 : 0;
  const hy = lerp(start.y, 0.935 * H, retreat);
  drawHand(cx, hy, !launched);

  // soft vignette
  const vg = ctx.createRadialGradient(W * 0.55, H * 0.45, Math.min(W, H) * 0.3, W * 0.55, H * 0.45, Math.max(W, H) * 0.8);
  vg.addColorStop(0, 'rgba(12, 6, 2, 0)');
  vg.addColorStop(1, 'rgba(12, 6, 2, 0.5)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // readouts agree with the drawing at every instant
  const resting = launched && u >= 1;
  playVal.textContent = !launched ? 'AT THE LINE' : resting ? 'ON THE TEN' : 'IN PLAY';
  scoreVal.textContent = resting ? '10' : '0';
}

stage.addEventListener('pointerdown', () => {
  if (tossT !== null && tossT > 0 && nowS() - tossT < 0.45) return;
  tossT = nowS();
  scatter();
  sweptU = 0;
});

function frame() {
  render(nowS());
  requestAnimationFrame(frame);
}

layout();
render(nowS());
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(stage);
window.addEventListener('resize', layout);
