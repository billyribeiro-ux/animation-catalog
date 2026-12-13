/**
 * Lotto draw machine. Every mark on the canvas is a pure function of one clock t in seconds:
 * numbered balls churn on the air jet inside the glass globe, drift to the vent, rise the
 * clear chute one at a time and nest on the red rail, while the slip stamps each number as
 * its ball lands. At the end of the loop the six winners fly back into the globe, so no
 * frame is ever empty.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHURN_TIME = 1.9;      // seconds the globe churns before the first ball lifts
const DRAW_GAP = 0.32;       // seconds between two lifts
const RISE_TIME = 0.4;       // seconds from the vent to a socket on the rail
const SUCK_TIME = 0.5;       // seconds a ball spends drifting to the vent before its lift
const HOLD_TIME = 1.5;       // seconds the completed board holds before the return
const RETURN_TIME = 0.3;     // seconds a ball takes to fly back into the globe
const RETURN_STAGGER = 0.05; // seconds between two returns
const GLOBE_BALLS = 26;      // balls living in the globe
const DRAW = [7, 19, 3, 22, 11, 15]; // the six numbers, in draw order
const BALL_COLORS = ['#e9e3d5', '#d23c2e', '#3a6fc4', '#e6a71e', '#2f8f5b', '#7c4fb2'];
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const LAUNCH = DRAW.map((_, k) => CHURN_TIME + k * DRAW_GAP);
const LAND = LAUNCH.map((l) => l + RISE_TIME);
const RETURN_AT = LAND[DRAW.length - 1] + HOLD_TIME;
const LOOP = RETURN_AT + (DRAW.length - 1) * RETURN_STAGGER + RETURN_TIME;
const HOME = DRAW.map((n) => n - 1); // globe slot (ball index) of each drawn number

let W = 1;
let H = 1;
let U = 1;
let geo = null;
let bokeh = [];

const fract = (x) => x - Math.floor(x);
const rnd = (i, k) => fract(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (x) => 1 - (1 - x) ** 3;
const easeInCubic = (x) => x ** 3;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.6, Math.min(1.35, Math.min(W / 1280, H / 720)));
  const gx = W * 0.715;
  const gy = H * 0.665;
  const R = Math.min(W * 0.15, H * 0.235);
  const railY = H * 0.155;
  const railH = 26 * U;
  const ballR = 17 * U;
  geo = {
    gx,
    gy,
    R,
    railY,
    railH,
    ballR,
    railX: gx - 172 * U,
    railW: 344 * U,
    chuteW: 46 * U,
    socketX: (k) => gx + (k - 2.5) * 46 * U,
    socketY: railY + railH + ballR * 0.45,
    ventY: gy - R + ballR + 2,
    slipX: W * 0.055,
    slipY: H * 0.6,
    slipW: 384 * U,
    slipH: 212 * U,
  };
  bokeh = [];
  for (let i = 0; i < 12; i++) {
    bokeh.push([rnd(i, 21) * W, rnd(i, 22) * H * 0.7, (4 + rnd(i, 23) * 26) * U, 0.02 + rnd(i, 24) * 0.03]);
  }
}

function churnPos(i, t) {
  const { gx, gy, R } = geo;
  const sp = 0.8 + rnd(i, 1) * 1.3;
  const ph = rnd(i, 2) * TAU;
  const rad = R * (0.3 + 0.52 * rnd(i, 5)) + Math.sin(t * (1.1 + rnd(i, 6)) + i) * 9 * U;
  const a = t * sp + ph;
  return [
    gx + Math.cos(a) * rad,
    gy + Math.sin(a) * rad * 0.9 - Math.sin(t * 2.1 + i * 1.7) * 11 * U,
  ];
}

// Where matchball k is at time t: churning, sucked to the vent, rising the chute, nested on
// the rail, or flying back into the globe for the next loop.
function drawnBallPos(k, t) {
  const { gx, socketY, ventY } = geo;
  const sx = geo.socketX(k);
  const L = LAUNCH[k];
  const retAt = RETURN_AT + k * RETURN_STAGGER;
  if (t < L - SUCK_TIME || t >= retAt + RETURN_TIME) return churnPos(HOME[k], t);
  if (t < L) {
    const p = easeInCubic(clamp01((t - (L - SUCK_TIME)) / SUCK_TIME));
    const [cx, cy] = churnPos(HOME[k], t);
    return [lerp(cx, gx, p), lerp(cy, ventY, p)];
  }
  if (t < L + RISE_TIME) {
    const p = clamp01((t - L) / RISE_TIME);
    if (p < 0.72) {
      const q = easeOutCubic(p / 0.72);
      return [gx, lerp(ventY, socketY, q)];
    }
    const q = (p - 0.72) / 0.28;
    return [lerp(gx, sx, easeOutCubic(q)), socketY - Math.sin(q * Math.PI) * 9 * U];
  }
  if (t < retAt) return [sx, socketY];
  const p = clamp01((t - retAt) / RETURN_TIME);
  const [cx, cy] = churnPos(HOME[k], t);
  return [lerp(sx, cx, easeInCubic(p)), lerp(socketY, cy, easeInCubic(p))];
}

function drawBall(x, y, r, color, num, gold) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.35)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.6, 0, TAU);
  ctx.fillStyle = '#f6f2e8';
  ctx.fill();
  ctx.fillStyle = '#20242c';
  ctx.font = `700 ${Math.round(r * 0.78)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), x, y + r * 0.04);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.4, y - r * 0.45, r * 0.22, r * 0.14, -0.7, 0, TAU);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fill();
  if (gold) {
    ctx.beginPath();
    ctx.arc(x, y, r + 2.5 * U, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 196, 86, 0.85)';
    ctx.lineWidth = 2 * U;
    ctx.stroke();
  }
}

function drawMachine(t) {
  const { gx, gy, R, railY, railH, railX, railW, chuteW, ballR, socketY, ventY } = geo;

  // pedestal
  const pw = R * 1.12;
  const pTop = gy + R * 0.86;
  const pBot = Math.min(H - 6, gy + R + 64 * U);
  ctx.beginPath();
  ctx.moveTo(gx - pw * 0.6, pTop);
  ctx.lineTo(gx + pw * 0.6, pTop);
  ctx.lineTo(gx + pw * 0.78, pBot);
  ctx.lineTo(gx - pw * 0.78, pBot);
  ctx.closePath();
  const ped = ctx.createLinearGradient(0, pTop, 0, pBot);
  ped.addColorStop(0, '#2c3543');
  ped.addColorStop(1, '#141a24');
  ctx.fillStyle = ped;
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 200, 240, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(5, 8, 14, 0.5)';
  for (let s = 0; s < 4; s++) {
    const sy = pTop + 14 * U + s * 12 * U;
    if (sy < pBot - 8 * U) {
      ctx.beginPath();
      ctx.roundRect(gx - pw * 0.42, sy, pw * 0.84, 5 * U, 2 * U);
      ctx.fill();
    }
  }
  for (let j = -1; j <= 1; j++) {
    ctx.beginPath();
    ctx.arc(gx + j * 26 * U, pTop - 2 * U, 3 * U, 0, TAU);
    ctx.fillStyle = 'rgba(130, 220, 255, 0.85)';
    ctx.fill();
  }

  // clear chute from the globe's vent up to the rail
  const chuteTop = railY + railH;
  const chuteBot = gy - R + 10 * U;
  ctx.fillStyle = 'rgba(190, 215, 245, 0.1)';
  ctx.fillRect(gx - chuteW / 2, chuteTop, chuteW, chuteBot - chuteTop);
  ctx.strokeStyle = 'rgba(215, 235, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx - chuteW / 2, chuteTop, chuteW, chuteBot - chuteTop);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(gx - chuteW / 2 + 7 * U, chuteTop + 4);
  ctx.lineTo(gx - chuteW / 2 + 7 * U, chuteBot - 4);
  ctx.stroke();

  // red rail with six cradles
  const rail = ctx.createLinearGradient(0, railY, 0, railY + railH);
  rail.addColorStop(0, '#e01838');
  rail.addColorStop(1, '#8d0c22');
  ctx.beginPath();
  ctx.roundRect(railX, railY, railW, railH, 6 * U);
  ctx.fillStyle = rail;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = `600 ${Math.round(10 * U)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MATCHBALL RAIL', railX + 12 * U, railY + railH * 0.52);
  for (let k = 0; k < 6; k++) {
    ctx.beginPath();
    ctx.arc(geo.socketX(k), railY + railH, ballR * 0.92, 0, Math.PI);
    ctx.fillStyle = '#4c0a16';
    ctx.fill();
  }

  // globe interior, air-jet swirls, resident balls
  ctx.beginPath();
  ctx.arc(gx, gy, R, 0, TAU);
  ctx.fillStyle = 'rgba(140, 170, 220, 0.08)';
  ctx.fill();
  ctx.lineWidth = 2 * U;
  for (let s = 0; s < 3; s++) {
    ctx.beginPath();
    ctx.arc(gx, gy, R * (0.4 + 0.17 * s), t * (1.2 - 0.25 * s) + s * 2.1, t * (1.2 - 0.25 * s) + s * 2.1 + 2.1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.stroke();
  }
  // every number 1..26 exactly once: a drawn ball rides drawnBallPos (globe, chute, rail and
  // back), so its number leaves the globe while the ball is out on the rail; the rest churn.
  for (let i = 0; i < GLOBE_BALLS; i++) {
    const k = DRAW.indexOf(i + 1);
    if (k >= 0) {
      const [x, y] = drawnBallPos(k, t);
      drawBall(x, y, ballR * 1.02, BALL_COLORS[k % BALL_COLORS.length], i + 1, true);
    } else {
      const [x, y] = churnPos(i, t);
      drawBall(x, y, ballR * (0.8 + 0.24 * rnd(i, 9)), BALL_COLORS[i % BALL_COLORS.length], i + 1, false);
    }
  }

  // glass front: rim, glare crescents, vent collar
  ctx.beginPath();
  ctx.arc(gx, gy, R, 0, TAU);
  ctx.strokeStyle = 'rgba(210, 230, 255, 0.42)';
  ctx.lineWidth = 3 * U;
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(gx, gy, R - 8 * U, Math.PI * 1.06, Math.PI * 1.52);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 7 * U;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, gy, R - 8 * U, Math.PI * 0.12, Math.PI * 0.4);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 5 * U;
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.ellipse(gx, gy - R, chuteW * 0.62, 7 * U, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(215, 235, 255, 0.5)';
  ctx.lineWidth = 2 * U;
  ctx.stroke();
}

function drawSlip(t) {
  const { slipX: x, slipY: y, slipW: w, slipH: h } = geo;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.035);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 9 * U, -h / 2 + 13 * U, w, h, 9 * U);
  ctx.fill();
  ctx.fillStyle = '#efe9da';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 8 * U);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 50, 30, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1d2740';
  ctx.fillRect(-w / 2, -h / 2, w, 44 * U);
  ctx.fillStyle = '#f0e9d8';
  ctx.font = `600 ${Math.round(15 * U)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MATCHBALL · DRAW 2,341', -w / 2 + 16 * U, -h / 2 + 23 * U);

  const bw = 48 * U;
  const bh = 58 * U;
  const gap = 8 * U;
  const bx0 = -(6 * bw + 5 * gap) / 2;
  const by = -h / 2 + 56 * U;
  for (let k = 0; k < 6; k++) {
    const bx = bx0 + k * (bw + gap);
    ctx.fillStyle = '#fbf8f0';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#c6bda6';
    ctx.strokeRect(bx, by, bw, bh);
    let a = 0;
    let s = 1.6;
    if (t >= LAND[k]) {
      const p = clamp01((t - LAND[k]) / 0.16);
      a = p;
      s = lerp(1.6, 1, easeOutCubic(p));
      const retAt = RETURN_AT + k * RETURN_STAGGER;
      if (t >= retAt) a *= Math.max(0, 1 - (t - retAt) / 0.2);
    }
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(bx + bw / 2, by + bh / 2);
      ctx.scale(s, s);
      ctx.rotate(-0.06);
      ctx.fillStyle = '#b3121f';
      ctx.font = `700 ${Math.round(30 * U)}px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(DRAW[k]), 0, 1);
      ctx.restore();
    }
  }

  ctx.fillStyle = '#6f6552';
  ctx.font = `500 ${Math.round(11 * U)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('KEEP THIS SLIP · ODDS 1 IN 13,983,816', -w / 2 + 16 * U, h / 2 - 22 * U);
  let bxx = w / 2 - 16 * U;
  ctx.fillStyle = '#241d12';
  for (let i = 0; i < 22; i++) {
    const bw2 = (1 + rnd(i, 31) * 2.6) * U;
    bxx -= bw2 + 2 * U;
    ctx.fillRect(bxx, h / 2 - 40 * U, bw2, 14 * U);
  }
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a0f1a');
  bg.addColorStop(1, '#131c2e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const spot = ctx.createRadialGradient(geo.gx, geo.railY, 10, geo.gx, geo.gy, H * 0.9);
  spot.addColorStop(0, 'rgba(150, 180, 230, 0.14)');
  spot.addColorStop(1, 'rgba(150, 180, 230, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, a] of bokeh) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = `rgba(190, 210, 240, ${a})`;
    ctx.fill();
  }
  drawMachine(t);
  drawSlip(t);
}

new ResizeObserver(layout).observe(hero);
layout();
const t0 = performance.now();
function frame(now) {
  draw(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}
draw(0);
requestAnimationFrame(frame);
