/**
 * Hammer throw. Circling the pointer around the thrower winds the chain hammer into an
 * ever faster orbit — the chain sags while slow and pulls taut as the blur takes over —
 * and releasing hurls it over the cage toward the distance flags, where it sticks in the
 * turf and a distance card plants beside it. Left alone, the page plays the whole
 * wind-blur-release arc on its own clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.0; // seconds for the self-playing throw
const WIND_END = 2.1; // the wind reaches full speed
const RELEASE_T = 3.3; // the hammer lets go
const FLIGHT_S = 1.05; // flight to the flags
const LAND_T = RELEASE_T + FLIGHT_S;
const FADE0 = 5.6; // the implement fades before the next wind
const OMEGA_MIN = 1.15; // starting spin, rad/s
const OMEGA_MAX = 6.78; // tuned so the release leaves at the high point of the orbit
const RAMP = 1.7; // wind-up ease power
const ORBIT_R = 105; // orbit radius in px at design size (420 px across at scene scale 2)
const THETA0 = Math.PI / 2; // the hammer hangs straight down at rest
const PLACARD_TEXT = '72.4 m';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('.copy');

let W = 1;
let H = 1;
let unit = 1;
let groundY = 1;
let throwerX = 1;
let pv = { x: 0, y: 0 };
let flagX = [0, 0, 0];
let landX = 0;
let cage = { x0: 0, x1: 0, top: 0 };
let autoT0 = null;

let mode = 'auto'; // auto | wind | flight | rest
let mTheta = THETA0;
let mOmega = OMEGA_MIN;
let mLastA = 0;
let mLastT = 0;
let flight = null; // { S, C, E, t0, dur, text }
let landed = null; // { E, text }
let restT0 = 0;
let leanSm = 0;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.5, Math.min(1.25, Math.min(W / 1280, H / 720))) * 2;
  groundY = Math.round(H * 0.88);
  const cbox = copy.getBoundingClientRect();
  throwerX = Math.max(cbox.right + (ORBIT_R + 46) * unit, W * 0.4);
  throwerX = Math.min(throwerX, W * 0.55);
  pv = { x: throwerX + 8 * unit, y: groundY - 126 * unit };
  flagX = [W * 0.8, W * 0.865, W * 0.93];
  landX = W * 0.815;
  cage = {
    x0: throwerX + 60 * unit,
    x1: Math.min(throwerX + 252 * unit, flagX[0] - 40 * unit),
    top: groundY - 170 * unit,
  };
  if (cage.x1 < cage.x0 + 60) cage.x1 = cage.x0 + 60;
}

function omegaAt(t) {
  if (t >= WIND_END) return OMEGA_MAX;
  const u = Math.max(0, t / WIND_END);
  return OMEGA_MIN + (OMEGA_MAX - OMEGA_MIN) * Math.pow(u, RAMP);
}

function thetaAt(t) {
  const tw = Math.min(Math.max(0, t), WIND_END);
  const rest = Math.max(0, t - WIND_END);
  return (
    THETA0 +
    OMEGA_MIN * tw +
    ((OMEGA_MAX - OMEGA_MIN) * WIND_END / (RAMP + 1)) * Math.pow(tw / WIND_END, RAMP + 1) +
    rest * OMEGA_MAX
  );
}

function bez(S, C, E, u) {
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const c = u * u;
  return { x: a * S.x + b * C.x + c * E.x, y: a * S.y + b * C.y + c * E.y };
}

function buildFlight(theta, ex, text) {
  const S = {
    x: pv.x + Math.cos(theta) * ORBIT_R * unit,
    y: pv.y + Math.sin(theta) * ORBIT_R * unit,
  };
  const E = { x: ex, y: groundY - 6 * unit };
  const C = { x: S.x * 0.35 + E.x * 0.65, y: 2 * (H * 0.24 - 0.25 * (S.y + E.y)) };
  return { S, C, E, text };
}

function autoClock(now) {
  return autoT0 ? Math.max(0, (now - autoT0) / 1000) : 0;
}

function pose(now) {
  if (mode === 'wind') return { kind: 'orbit', th: mTheta, om: mOmega, alpha: 1 };
  if (mode === 'flight') {
    const u = (now - flight.t0) / (flight.dur * 1000);
    if (u >= 1) {
      landed = { E: flight.E, text: flight.text };
      flight = null;
      mode = 'rest';
      restT0 = now;
    } else {
      return { kind: 'flight', fl: flight, u, alpha: 1 };
    }
  }
  if (mode === 'rest') {
    const u = (now - restT0) / 1000;
    if (u > 2.4) {
      mode = 'auto';
      autoT0 = now;
      landed = null;
    } else {
      return { kind: 'down', u, alpha: 1, E: landed.E, text: landed.text };
    }
  }
  const tc = autoClock(now) % LOOP;
  const warm = Math.min(1, tc / 0.22);
  if (tc < RELEASE_T) return { kind: 'orbit', th: thetaAt(tc), om: omegaAt(tc), alpha: warm };
  if (tc < LAND_T) {
    return {
      kind: 'flight',
      fl: buildFlight(thetaAt(RELEASE_T), landX, PLACARD_TEXT),
      u: (tc - RELEASE_T) / FLIGHT_S,
      alpha: 1,
    };
  }
  const alpha = tc > FADE0 ? Math.max(0, 1 - (tc - FADE0) / 0.32) : 1;
  const fl = buildFlight(thetaAt(RELEASE_T), landX, PLACARD_TEXT);
  return { kind: 'down', u: tc - LAND_T, alpha, E: fl.E, text: PLACARD_TEXT };
}

function headAt(th) {
  return {
    x: pv.x + Math.cos(th) * ORBIT_R * unit,
    y: pv.y + Math.sin(th) * ORBIT_R * unit,
  };
}

function drawChain(x1, y1, x2, y2, sag) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + sag;
  ctx.strokeStyle = 'rgba(52, 48, 40, 0.45)';
  ctx.lineWidth = 2.2 * unit;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
  ctx.fillStyle = '#3a362e';
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = (1 - u) * (1 - u);
    const b = 2 * u * (1 - u);
    const c = u * u;
    const x = a * x1 + b * mx + c * x2;
    const y = a * y1 + b * my + c * y2;
    ctx.beginPath();
    ctx.arc(x, y, (i % 3 === 0 ? 3.1 : 2.2) * unit, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHead(x, y, tang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tang + Math.PI / 2);
  ctx.strokeStyle = '#2f2c26';
  ctx.lineWidth = 5 * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -14 * unit);
  ctx.stroke();
  const r = 17 * unit;
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r);
  g.addColorStop(0, '#6a655c');
  g.addColorStop(1, '#2e2b26');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.5 * unit;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, -2.6, -1.4);
  ctx.stroke();
  ctx.restore();
}

function drawOrbit(th, om, alpha) {
  const blur = Math.min(1, Math.max(0, (om - 3) / 2.4));
  ctx.save();
  ctx.globalAlpha = alpha;
  // dashed guide ring while the wind builds
  ctx.setLineDash([5 * unit, 9 * unit]);
  ctx.strokeStyle = `rgba(70, 62, 48, ${0.1 + 0.1 * (1 - blur)})`;
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.arc(pv.x, pv.y, ORBIT_R * unit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // ghost heads of the blur
  for (let k = 1; k <= 3; k++) {
    const a = [0.2, 0.11, 0.05][k - 1] * blur;
    if (a <= 0.015) continue;
    const g = headAt(th - 0.13 * k);
    ctx.globalAlpha = alpha * a;
    ctx.fillStyle = '#3c3931';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 17 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
  // arc streak along the orbit
  if (blur > 0.02) {
    ctx.strokeStyle = `rgba(70, 64, 55, ${0.38 * blur})`;
    ctx.lineWidth = 5 * unit;
    ctx.beginPath();
    ctx.arc(pv.x, pv.y, ORBIT_R * unit, th - 1.15, th);
    ctx.stroke();
  }
  // speed lines outside the orbit
  ctx.strokeStyle = `rgba(62, 56, 46, ${0.14 + 0.4 * blur})`;
  ctx.lineWidth = 2.5 * unit;
  for (let k = 0; k < 5; k++) {
    const a2 = th - 0.2 - k * 0.14;
    const rr = (ORBIT_R + 8 + k * 5) * unit;
    const qx = pv.x + Math.cos(a2) * rr;
    const qy = pv.y + Math.sin(a2) * rr;
    const tl = (10 + k * 3) * unit;
    ctx.beginPath();
    ctx.moveTo(qx, qy);
    ctx.lineTo(qx + Math.sin(a2) * tl, qy - Math.cos(a2) * tl);
    ctx.stroke();
  }
  // chain with its sag, then grip and head
  const head = headAt(th);
  drawChain(pv.x, pv.y, head.x, head.y, 32 * unit * (1 - Math.min(1, om / 4.4)));
  ctx.fillStyle = '#2f2c26';
  ctx.beginPath();
  ctx.arc(pv.x, pv.y, 7 * unit, 0, Math.PI * 2);
  ctx.fill();
  drawHead(head.x, head.y, th + Math.PI / 2);
  ctx.restore();
}

function drawFlight(fl, uRaw, alpha) {
  const u = Math.min(1, uRaw);
  const ue = 1 - Math.pow(1 - u, 1.12);
  const p = bez(fl.S, fl.C, fl.E, ue);
  const p0 = bez(fl.S, fl.C, fl.E, Math.max(0, ue - 0.03));
  let dx = p.x - p0.x;
  let dy = p.y - p0.y;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl;
  dy /= dl;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  // speed streaks behind the head
  const cols = [
    [110, 0.4],
    [78, 0.3],
    [52, 0.22],
  ];
  for (const [len, a] of cols) {
    ctx.strokeStyle = `rgba(62, 56, 46, ${a})`;
    ctx.lineWidth = 3 * unit;
    ctx.beginPath();
    ctx.moveTo(p.x - dx * 20 * unit, p.y - dy * 20 * unit);
    ctx.lineTo(p.x - dx * len * unit, p.y - dy * len * unit - len * unit * 0.12);
    ctx.stroke();
  }
  // chain trailing behind with a growing droop
  for (let k = 1; k <= 9; k++) {
    const uk = Math.max(0, ue - k * 0.022);
    const q = bez(fl.S, fl.C, fl.E, uk);
    ctx.fillStyle = `rgba(58, 54, 46, ${Math.max(0.1, 0.75 - k * 0.07)})`;
    ctx.beginPath();
    ctx.arc(q.x, q.y + k * 1.5 * unit, (k % 3 === 0 ? 3 : 2.3) * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  // handle and head
  ctx.strokeStyle = '#2f2c26';
  ctx.lineWidth = 5 * unit;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x - dx * 16 * unit, p.y - dy * 16 * unit);
  ctx.stroke();
  drawHead(p.x, p.y, Math.atan2(dy, dx));
  ctx.restore();
}

function drawDown(E, u, alpha, text) {
  const hop = u < 0.18 ? -11 * unit * Math.sin((u / 0.18) * Math.PI) : 0;
  const hx = E.x;
  const hy = groundY - 4 * unit + hop;
  const wob = u < 0.7 ? 0.09 * Math.sin(u * 16) * (1 - u / 0.7) : 0;
  const ang = -2.25 + wob;
  ctx.save();
  ctx.globalAlpha = alpha;
  const gx = hx + Math.cos(ang) * 96 * unit;
  const gy = hy + Math.sin(ang) * 96 * unit;
  drawChain(hx, hy, gx, gy, 6 * unit);
  ctx.strokeStyle = '#2f2c26';
  ctx.lineWidth = 5 * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(ang) * 22 * unit, hy + Math.sin(ang) * 22 * unit);
  ctx.stroke();
  ctx.fillStyle = '#2f2c26';
  ctx.beginPath();
  ctx.arc(gx, gy, 6.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  drawHead(hx, hy, ang + Math.PI / 2);
  ctx.restore();
  // impact dust
  if (u < 0.4) {
    const q = u / 0.4;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = `rgba(240, 233, 210, ${0.5 * (1 - q)})`;
    ctx.lineWidth = 2.5 * unit;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(E.x + s * 18 * unit, groundY - 5 * unit, (5 + 12 * q) * unit, -1.0, -0.1);
      ctx.stroke();
    }
    ctx.restore();
  }
  // distance card plants beside the hammer
  if (u > 0.25) {
    const a = Math.min(1, (u - 0.25) / 0.3);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#4a4335';
    ctx.lineWidth = 2 * unit;
    ctx.beginPath();
    ctx.moveTo(E.x + 26 * unit, groundY);
    ctx.lineTo(E.x + 26 * unit, groundY - 32 * unit);
    ctx.stroke();
    ctx.fillStyle = '#f8f3e4';
    ctx.beginPath();
    ctx.roundRect(E.x + 4 * unit, groundY - 62 * unit, 78 * unit, 30 * unit, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(58, 54, 46, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#33302a';
    ctx.font = `700 ${14 * unit}px "Inter Var"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, E.x + 43 * unit, groundY - 46.5 * unit);
    ctx.restore();
  }
}

function drawFlag(x, label, now) {
  const topY = groundY - 84 * unit;
  ctx.strokeStyle = '#4a4335';
  ctx.lineWidth = 3 * unit;
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.lineTo(x, topY);
  ctx.stroke();
  const wob = Math.sin(now / 700 + x) * 3 * unit;
  ctx.fillStyle = '#c4502e';
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.quadraticCurveTo(x + 20 * unit, topY + 4 * unit + wob, x + 38 * unit, topY + 10 * unit + wob);
  ctx.lineTo(x + 30 * unit, topY + 16 * unit);
  ctx.quadraticCurveTo(x + 16 * unit, topY + 16 * unit, x, topY + 26 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8f3e4';
  ctx.beginPath();
  ctx.roundRect(x - 17 * unit, groundY + 8 * unit, 34 * unit, 17 * unit, 3);
  ctx.fill();
  ctx.fillStyle = '#3c372e';
  ctx.font = `700 ${11 * unit}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, groundY + 17 * unit);
}

function drawThrower(st, lean) {
  const sf = st.kind === 'orbit' ? Math.min(1, Math.max(0, (st.om - 1.2) / (OMEGA_MAX - 1.2))) : 0;
  const ink = '#33302a';
  ctx.save();
  ctx.translate(throwerX, groundY);
  ctx.rotate(lean);
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineWidth = 10 * unit;
  ctx.beginPath();
  ctx.moveTo(0, -76 * unit);
  ctx.quadraticCurveTo(-14 * unit, -40 * unit, -24 * unit, 0);
  ctx.moveTo(0, -76 * unit);
  ctx.quadraticCurveTo(16 * unit, -44 * unit, 28 * unit, 0);
  ctx.stroke();
  ctx.lineWidth = 17 * unit;
  ctx.beginPath();
  ctx.moveTo(0, -76 * unit);
  ctx.quadraticCurveTo(-4 * unit, -104 * unit, -8 * unit, -128 * unit);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(-10 * unit, -150 * unit, 13.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // arms from the (rotated) shoulders to the grip, or held in the follow-through
  const cosL = Math.cos(lean);
  const sinL = Math.sin(lean);
  const shx = throwerX + -8 * unit * cosL - -128 * unit * sinL;
  const shy = groundY + -8 * unit * sinL + -128 * unit * cosL;
  const toPivot = st.kind === 'orbit';
  const tx = toPivot ? pv.x : pv.x + 0.71 * 52 * unit;
  const ty = toPivot ? pv.y : pv.y - 0.7 * 52 * unit;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8.5 * unit;
  for (const off of [-6, 6]) {
    ctx.beginPath();
    ctx.moveTo(shx, shy);
    ctx.quadraticCurveTo((shx + tx) / 2, Math.min(shy, ty) - 14 * unit + off, tx, ty);
    ctx.stroke();
  }
  // the grip
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(toPivot ? pv.x : pv.x + 0.71 * 52 * unit, toPivot ? pv.y : pv.y - 0.7 * 52 * unit, 7 * unit, 0, Math.PI * 2);
  ctx.fill();
}

function drawScene(now, st, lean) {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#f7edd8');
  sky.addColorStop(1, '#eedcb4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, groundY);
  // late sun
  ctx.fillStyle = '#f6d79c';
  ctx.beginPath();
  ctx.arc(W * 0.845, H * 0.155, 36 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(196, 148, 74, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W * 0.845, H * 0.155, 46 * unit, 0, Math.PI * 2);
  ctx.stroke();
  // field
  const grass = ctx.createLinearGradient(0, groundY, 0, H);
  grass.addColorStop(0, '#93a25b');
  grass.addColorStop(1, '#67763d');
  ctx.fillStyle = grass;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = 'rgba(46, 43, 36, 0.5)';
  ctx.fillRect(0, groundY - 2, W, 2.5);
  // throw sector lines
  ctx.strokeStyle = 'rgba(250, 246, 232, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(throwerX + 70 * unit, groundY);
  ctx.lineTo(W + 30, groundY - 115 * unit);
  ctx.moveTo(throwerX + 70 * unit, groundY);
  ctx.lineTo(W + 30, groundY + 52 * unit);
  ctx.stroke();
  // distance flags
  drawFlag(flagX[0], '60 m', now);
  drawFlag(flagX[1], '70 m', now);
  drawFlag(flagX[2], '80 m', now);
  // the throw cage
  ctx.strokeStyle = 'rgba(58, 54, 46, 0.85)';
  ctx.lineWidth = 3.5 * unit;
  ctx.beginPath();
  ctx.moveTo(cage.x0, groundY);
  ctx.lineTo(cage.x0, cage.top);
  ctx.moveTo(cage.x1, groundY);
  ctx.lineTo(cage.x1, cage.top);
  const bars = 6;
  for (let i = 1; i < bars; i++) {
    const bx = cage.x0 + ((cage.x1 - cage.x0) * i) / bars;
    ctx.moveTo(bx, groundY);
    ctx.lineTo(bx, cage.top + 16 * unit);
  }
  ctx.moveTo(cage.x0, cage.top);
  ctx.lineTo(cage.x1, cage.top);
  ctx.moveTo(cage.x0, cage.top + 60 * unit);
  ctx.lineTo(cage.x1, cage.top + 60 * unit);
  ctx.stroke();
  drawThrower(st, lean);
  if (st.kind === 'orbit') drawOrbit(st.th, st.om, st.alpha);
  else if (st.kind === 'flight') drawFlight(st.fl, st.u, st.alpha);
  else drawDown(st.E, st.u, st.alpha, st.text);
}

function frame(now) {
  const st = pose(now);
  const omForLean = st.kind === 'orbit' ? st.om : 0;
  const leanTarget = -0.14 * Math.min(1, Math.max(0, (omForLean - 1.2) / (OMEGA_MAX - 1.2)));
  leanSm += (leanTarget - leanSm) * 0.12;
  drawScene(now, st, leanSm);
  requestAnimationFrame(frame);
}

function angOf(e) {
  return Math.atan2(e.clientY - pv.y, e.clientX - pv.x);
}

window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.copy')) return;
  if (mode !== 'auto') return;
  mode = 'wind';
  const tc = Math.min(autoClock(performance.now()) % LOOP, RELEASE_T);
  mTheta = thetaAt(tc);
  mOmega = omegaAt(tc);
  mLastA = angOf(e);
  mLastT = performance.now();
});

window.addEventListener('pointermove', (e) => {
  if (mode !== 'wind') return;
  const a = angOf(e);
  let d = a - mLastA;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  mTheta += d;
  const nowms = performance.now();
  const dt = Math.max(0.016, (nowms - mLastT) / 1000);
  mOmega = mOmega * 0.72 + Math.min(9, Math.abs(d) / dt) * 0.28;
  mLastA = a;
  mLastT = nowms;
});

function letGo() {
  if (mode !== 'wind') return;
  if (mOmega > 1.7) {
    const reach = Math.min(1, Math.max(0.1, (mOmega - 1.7) / (OMEGA_MAX - 1.7)));
    const ex = Math.min(W - 70 * unit, flagX[0] + reach * (flagX[2] + 70 * unit - flagX[0]));
    const dist = 56 + ((ex - flagX[0]) / (flagX[2] - flagX[0])) * 26;
    const fl = buildFlight(mTheta, ex, dist.toFixed(1) + ' m');
    flight = { ...fl, t0: performance.now(), dur: FLIGHT_S };
    mode = 'flight';
  } else {
    mode = 'auto';
    autoT0 = performance.now();
  }
  mOmega = OMEGA_MIN;
}

window.addEventListener('pointerup', letGo);
window.addEventListener('pointercancel', letGo);
window.addEventListener('resize', layout);

layout();
requestAnimationFrame(frame);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    autoT0 = performance.now();
  });
}
