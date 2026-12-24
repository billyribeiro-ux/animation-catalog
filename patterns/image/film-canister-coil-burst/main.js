/**
 * Film canister coil burst. A click pops the chrome lid off a 35mm canister on a green desk
 * blotter; the sprung roll pays out along a fixed spiral path - leader curve from the mouth,
 * then an oval Archimedean coil. The tip overshoots its rest arc and recoils with a damped
 * wobble, the outer rings sway and the tip flicks up off the blotter while in motion, and
 * each frame of the strip flips face-up shortly after the strip lays past it. Everything on
 * the canvas is a pure function of the time since the click, so the burst plays the same
 * every run and rests when it is done.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POP_AT = 0.07; // seconds after the click when the lid leaves
const LID_LAND = 0.46; // seconds when the lid lands on the desk
const BURST_AT = 0.12; // seconds when the strip tip leaves the canister
const OVERSHOOT_T = 0.7; // seconds when the tip reaches its farthest point
const SETTLE_AT = 1.0; // seconds when recoil, sway and lift are done
const OVERSHOOT = 0.075; // how far past its rest arc the tip overshoots
const PITCH = 74; // px between spiral rings
const STRIP_W = 40; // px width of the film strip
const FRAME_COUNT = 36; // exposures on the roll
const FLIP_DELAY = 130; // px of strip laid past a frame before it flips
const FLIP_SPAN = 90; // px of payout over which a frame flips face-up
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hit = document.querySelector('[data-hit]');
const stateOut = document.querySelector('[data-state]');
const framesOut = document.querySelector('[data-frames]');
const tOut = document.querySelector('[data-t]');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// --- Layout and the fixed spiral path ---------------------------------------------------------
let W = 1;
let H = 1;
const can = { x: 0, y: 0, r: 96 };
const lidLand = { x: 0, y: 0 };
const spiral = { cx: 0, cy: 0, a0: 40, b0: 34, g: PITCH / TAU, turns: 2, theta0: 0, thetaMax: 0 };
let path = []; // { x, y, tx, ty, nx, ny, s } along the whole strip line
let stations = []; // frame stations { s, k, tone1, tone2 }
let sprockets = []; // arc lengths along the strip
let sLead = 0;
let sRest = 1;
let sTotal = 1;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = W;
  canvas.height = H;
  can.x = W * 0.235;
  can.y = H * 0.7;
  can.r = Math.max(58, Math.min(100, H * 0.14));
  lidLand.x = W * 0.125;
  lidLand.y = H * 0.855;
  spiral.cx = W * 0.72;
  spiral.cy = H * 0.55;
  spiral.g = PITCH / TAU;
  const copyRight = Math.min(600, W * 0.47) + 60;
  const rxMax = Math.max(
    spiral.a0 + 60,
    Math.min(spiral.cx - copyRight, W - 56 - spiral.cx, 0.42 * W)
  );
  const ryMax = Math.max(spiral.b0 + 60, Math.min(spiral.cy - 60, H - 62 - spiral.cy, 0.42 * H));
  spiral.turns = Math.max(
    1.2,
    Math.min((rxMax - spiral.a0) / (spiral.g * TAU), (ryMax - spiral.b0) / (spiral.g * TAU))
  );
  buildPath();
}

function buildPath() {
  path = [];
  stations = [];
  sprockets = [];
  const g = spiral.g;
  const dir = Math.atan2(can.y - spiral.cy, can.x - spiral.cx); // inner coil end faces the canister
  spiral.theta0 = dir;
  spiral.thetaMax = spiral.theta0 + spiral.turns * TAU + 2.4; // extra arc for the overshoot
  const ax = spiral.cx + spiral.a0 * Math.cos(dir);
  const ay = spiral.cy + spiral.b0 * Math.sin(dir);
  const mx = can.x - Math.cos(dir) * (can.r + 2);
  const my = can.y - Math.sin(dir) * (can.r + 2);
  const cxq = (mx + ax) / 2 - Math.sin(dir) * 70;
  const cyq = (my + ay) / 2 + Math.cos(dir) * 70;
  let s = 0;
  let px = mx;
  let py = my;
  path.push({ x: mx, y: my, s: 0 });
  for (let i = 1; i <= 26; i++) {
    const k = i / 26;
    const u = 1 - k;
    const x = u * u * mx + 2 * u * k * cxq + k * k * ax;
    const y = u * u * my + 2 * u * k * cyq + k * k * ay;
    s += Math.hypot(x - px, y - py);
    px = x;
    py = y;
    path.push({ x, y, s });
  }
  sLead = s;
  sRest = 0;
  for (let th = spiral.theta0; th <= spiral.thetaMax; ) {
    const rel = th - spiral.theta0;
    const x = spiral.cx + (spiral.a0 + g * rel) * Math.cos(th);
    const y = spiral.cy + (spiral.b0 + g * rel) * Math.sin(th);
    s += Math.hypot(x - px, y - py);
    px = x;
    py = y;
    path.push({ x, y, s });
    if (!sRest && rel >= spiral.turns * TAU) sRest = s;
    th += Math.min(0.05, 11 / (spiral.a0 + g * rel + 30));
  }
  if (!sRest) sRest = s;
  sTotal = s;
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const tx = b.x - a.x;
    const ty = b.y - a.y;
    const L = Math.hypot(tx, ty) || 1;
    path[i].tx = tx / L;
    path[i].ty = ty / L;
    path[i].nx = -path[i].ty;
    path[i].ny = path[i].tx;
  }
  const firstS = sLead + 60;
  const lastS = sRest - 50;
  const step = (lastS - firstS) / (FRAME_COUNT - 1);
  const tones1 = ['#9b8a68', '#7c6f52', '#b7a582'];
  const tones2 = ['#4e463a', '#5f5344', '#3c352c'];
  for (let i = 0; i < FRAME_COUNT; i++) {
    stations.push({
      s: firstS + i * step,
      k: i + 1,
      tone1: tones1[i % 3],
      tone2: tones2[(i + 1) % 3],
    });
  }
  for (let q = 18; q < sTotal - 10; q += 14) sprockets.push(q);
}

function idxAt(sArc) {
  let lo = 0;
  let hi = path.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (path[mid].s < sArc) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function pointAt(sArc) {
  const i = Math.max(1, idxAt(Math.max(0, Math.min(sTotal, sArc))));
  const p0 = path[i - 1];
  const p1 = path[i];
  const seg = p1.s - p0.s || 1;
  const k = clamp01((sArc - p0.s) / seg);
  return {
    x: p0.x + (p1.x - p0.x) * k,
    y: p0.y + (p1.y - p0.y) * k,
    tx: p0.tx + (p1.tx - p0.tx) * k,
    ty: p0.ty + (p1.ty - p0.ty) * k,
    nx: p0.nx + (p1.nx - p0.nx) * k,
    ny: p0.ny + (p1.ny - p0.ny) * k,
  };
}

// --- Burst kinematics -------------------------------------------------------------------------
function payout(t) {
  if (t <= BURST_AT) return 0;
  if (t >= SETTLE_AT) return 1;
  if (t < OVERSHOOT_T) {
    return 1 + OVERSHOOT * easeOutCubic((t - BURST_AT) / (OVERSHOOT_T - BURST_AT));
  }
  const k = (t - OVERSHOOT_T) / (SETTLE_AT - OVERSHOOT_T);
  return 1 + OVERSHOOT * (1 - easeInOut(k)) * (1 + 0.18 * Math.sin(k * TAU * 1.5) * (1 - k));
}

// --- Scene ------------------------------------------------------------------------------------
function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function drawDesk() {
  ctx.fillStyle = '#463726';
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const y = hash(i * 3.7) * H;
    ctx.strokeStyle = 'rgba(22, 13, 6, 1)';
    ctx.globalAlpha = 0.05 + hash(i * 9.1) * 0.06;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + 6, W * 0.6, y - 8, W, y + 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  roundRectPath(16, 16, W - 32, H - 32, 26);
  ctx.fillStyle = '#1f4534';
  ctx.fill();
  const sheen = ctx.createRadialGradient(
    W * 0.42,
    H * 0.4,
    60,
    W * 0.5,
    H * 0.55,
    Math.max(W, H) * 0.75
  );
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = 'rgba(240, 235, 210, 0.32)';
  ctx.lineWidth = 1.5;
  roundRectPath(34, 34, W - 68, H - 68, 18);
  ctx.stroke();
  ctx.setLineDash([]);
}

// The laid strip: shadow ribbon, brown-black base, edge rails, sprocket holes, then frames.
function drawStrip(t) {
  if (t < BURST_AT) return;
  const sTip = sRest * payout(t);
  if (sTip < 40) return;
  const env = Math.sin(Math.PI * clamp01((t - BURST_AT) / (SETTLE_AT - BURST_AT)));
  const sway = 11 * env;
  const lift = 30 * env;
  const w = STRIP_W / 2;
  const L = [];
  const R = [];
  const SH = [];
  const tipIdx = idxAt(sTip);
  const addPoint = (p, isTip) => {
    let lat = 0;
    let lf = isTip ? 1 : 0;
    const tailS = sTip - 320;
    if (sway > 0 && p.s > tailS) lat = sway * Math.sin(p.s / 30) * clamp01((p.s - tailS) / 320);
    if (lift > 0 && p.s > sTip - 260) lf = Math.max(lf, clamp01((p.s - (sTip - 260)) / 260));
    const ox = p.nx * lat - 4 * lf;
    const oy = p.ny * lat - 9 * lf;
    const sh = 7 + 15 * lf;
    L.push([p.x + p.nx * w + ox, p.y + p.ny * w + oy]);
    R.push([p.x - p.nx * w + ox, p.y - p.ny * w + oy]);
    SH.push([p.x + p.nx * w + ox + 0.5 * sh, p.y + p.ny * w + oy + 0.85 * sh]);
    SH.push([p.x - p.nx * w + ox + 0.5 * sh, p.y - p.ny * w + oy + 0.85 * sh]);
  };
  for (let i = 0; i <= tipIdx; i++) addPoint(path[i], false);
  if (tipIdx < path.length - 1) addPoint(pointAt(sTip), true);

  // shadow ribbon under the strip, separating where the tip is lifted
  ctx.fillStyle = 'rgba(6, 14, 9, 0.32)';
  ctx.beginPath();
  ctx.moveTo(SH[0][0], SH[0][1]);
  for (let i = 1; i < SH.length / 2; i++) ctx.lineTo(SH[i][0], SH[i][1]);
  for (let i = SH.length - 1; i >= SH.length / 2; i--) ctx.lineTo(SH[i][0], SH[i][1]);
  ctx.closePath();
  ctx.fill();

  // the strip itself
  ctx.fillStyle = '#2b1f16';
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < L.length; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fill();

  // edge rails
  ctx.strokeStyle = 'rgba(92, 66, 44, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < L.length; i++) ctx.lineTo(L[i][0], L[i][1]);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(R[0][0], R[0][1]);
  for (let i = 1; i < R.length; i++) ctx.lineTo(R[i][0], R[i][1]);
  ctx.stroke();

  // sprocket holes
  ctx.fillStyle = '#17392b';
  for (const q of sprockets) {
    if (q > sTip - 10) break;
    const p = pointAt(q);
    ctx.beginPath();
    ctx.arc(p.x + p.nx * (w - 6), p.y + p.ny * (w - 6), 2.2, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x - p.nx * (w - 6), p.y - p.ny * (w - 6), 2.2, 0, TAU);
    ctx.fill();
  }

  // exposures flip face-up shortly after the strip lays past them
  for (const st of stations) {
    if (st.s > sTip - 6) break;
    const f = clamp01((sTip - st.s - FLIP_DELAY) / FLIP_SPAN);
    const p = pointAt(st.s);
    const ang = Math.atan2(p.ty, p.tx);
    const fw = 46;
    const fh = 30;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#31231a';
    roundRectPath(-fw / 2, -fh / 2, fw, fh, 3);
    ctx.fill();
    if (f > 0.02) {
      ctx.globalAlpha = f;
      const sc = 0.85 + 0.15 * f;
      ctx.scale(sc, sc);
      ctx.fillStyle = '#d8a55f';
      roundRectPath(-fw / 2 + 3, -fh / 2 + 3, fw - 6, fh - 6, 2);
      ctx.fill();
      const hh = -fh / 2 + 3 + (fh - 6) * (0.42 + 0.18 * hash(st.k * 1.7));
      ctx.fillStyle = st.tone1;
      ctx.fillRect(-fw / 2 + 3, hh, fw - 6, fh / 2 - 3 - hh + fh / 2 - 3);
      ctx.fillStyle = st.tone2;
      ctx.beginPath();
      ctx.ellipse(
        -fw / 2 + 10 + 16 * hash(st.k * 3.1),
        hh - 2 - 4 * hash(st.k * 5.3),
        4 + 4 * hash(st.k * 7.7),
        3 + 2.5 * hash(st.k * 9.1),
        0,
        0,
        TAU
      );
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // motion smear on a fast tip
  const speed = Math.abs(payout(t) - payout(t - 0.05)) * sRest * 20;
  if (speed > 650) {
    for (let k = 1; k <= 3; k++) {
      const p = pointAt(Math.max(0, sTip - k * 38));
      ctx.globalAlpha = 0.22 / k;
      ctx.fillStyle = '#4a382a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, w * (1 - k * 0.22), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawCanister(t) {
  const hop = t > POP_AT && t < POP_AT + 0.16 ? Math.sin(Math.PI * ((t - POP_AT) / 0.16)) * 5 : 0;
  const x = can.x;
  const y = can.y - hop;
  ctx.fillStyle = 'rgba(6, 14, 9, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x + 14, y + 18, can.r * 1.12, can.r * 1.02, 0, 0, TAU);
  ctx.fill();
  const rim = ctx.createRadialGradient(x - can.r * 0.4, y - can.r * 0.5, can.r * 0.2, x, y, can.r);
  rim.addColorStop(0, '#a6abb0');
  rim.addColorStop(0.55, '#7e848a');
  rim.addColorStop(1, '#4d5257');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(x, y, can.r, 0, TAU);
  ctx.fill();
  const throat = ctx.createRadialGradient(x, y, 4, x, y, can.r * 0.84);
  throat.addColorStop(0, '#2c1e12');
  throat.addColorStop(1, '#0e0a06');
  ctx.fillStyle = throat;
  ctx.beginPath();
  ctx.arc(x, y, can.r * 0.84, 0, TAU);
  ctx.fill();
}

function drawLid(t) {
  let x;
  let y;
  let rot;
  let rad;
  let lift = 0;
  if (t < POP_AT) {
    x = can.x;
    y = can.y;
    rot = 0;
    rad = can.r * 1.08;
  } else {
    const k = clamp01((t - POP_AT) / (LID_LAND - POP_AT));
    const e = easeOutCubic(k);
    const mx = (can.x + lidLand.x) / 2;
    const my = (can.y + lidLand.y) / 2;
    const cxq = mx - 90;
    const cyq = my - 130;
    const u = 1 - e;
    x = u * u * can.x + 2 * u * e * cxq + e * e * lidLand.x;
    y = u * u * can.y + 2 * u * e * cyq + e * e * lidLand.y;
    lift = Math.sin(Math.PI * Math.min(1, k * 1.05));
    rot = -1.15 * e;
    rad = can.r * 1.02;
    if (t >= LID_LAND) {
      const b = Math.sin(Math.PI * clamp01((t - LID_LAND) / 0.16));
      rad *= 1 - 0.05 * b;
    }
  }
  const ground = 1 - lift * 0.8;
  ctx.fillStyle = `rgba(6, 14, 9, ${(0.34 * ground).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(
    x + 10 + 16 * ground,
    y + 8 + 20 * ground,
    rad * (0.95 + 0.25 * (1 - ground)),
    rad * 0.9 * (0.95 + 0.25 * (1 - ground)),
    0,
    0,
    TAU
  );
  ctx.fill();
  ctx.save();
  ctx.translate(x, y - lift * 46);
  ctx.rotate(rot);
  ctx.scale(1 + lift * 0.4, 1 + lift * 0.4);
  ctx.fillStyle = '#6f757b';
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4b5054';
  ctx.lineWidth = 2;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (rad - 6), Math.sin(a) * (rad - 6));
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    ctx.stroke();
  }
  const face = ctx.createRadialGradient(-rad * 0.35, -rad * 0.4, rad * 0.1, 0, 0, rad);
  face.addColorStop(0, '#eef1f3');
  face.addColorStop(0.6, '#c3c9ce');
  face.addColorStop(1, '#878d93');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(0, 0, rad - 6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 76, 82, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.6, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.18, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.82, -2.4, -1.2);
  ctx.stroke();
  ctx.restore();
}

function draw(t) {
  drawDesk();
  drawStrip(t);
  drawCanister(t);
  drawLid(t);
}

// --- Readouts, derived from what is drawn -----------------------------------------------------
function chips(t) {
  const tt = Math.max(0, t);
  stateOut.textContent = t < POP_AT ? 'Sealed' : t < BURST_AT ? 'Lid off' : t < SETTLE_AT ? 'Burst' : 'At rest';
  const sTip = sRest * payout(tt);
  let down = 0;
  for (const st of stations) {
    if ((sTip - st.s - FLIP_DELAY) / FLIP_SPAN >= 0.5) down += 1;
  }
  framesOut.textContent = `${String(down).padStart(2, '0')}/${FRAME_COUNT}`;
  tOut.textContent = `T+${tt.toFixed(2)}S`;
}

// --- Drive ------------------------------------------------------------------------------------
let t0 = -1;
let raf = 0;
function frame(now) {
  const t = (now - t0) / 1000;
  draw(t);
  chips(t);
  if (t < SETTLE_AT + 0.08) raf = requestAnimationFrame(frame);
  else raf = 0;
}

hit.addEventListener('click', () => {
  t0 = performance.now();
  hit.classList.add('popped');
  if (!raf) raf = requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  layout();
  draw(t0 < 0 ? -1 : (performance.now() - t0) / 1000);
});

layout();
draw(-1);
chips(-1);
