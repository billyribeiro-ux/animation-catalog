/**
 * Engine-order telegraph — a brass bridge instrument drawn on one canvas.
 *
 * A horizontal drag throws the handle round a detented order dial; every detent it crosses
 * clunks (a gimbal-rock impulse and a spark on the tick), the engine-room repeater needle
 * chases the handle on a lag, the shaft rpm eases toward the ordered power, and the wake
 * band below reverses its churn as the rpm changes sign. Slam the drag and the dial rocks
 * visibly on its gimbals inside the fixed binnacle ring.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORDERS = [
  { label: 'FULL ASTERN', rpm: -100 },
  { label: 'HALF ASTERN', rpm: -62 },
  { label: 'SLOW ASTERN', rpm: -32 },
  { label: 'STOP', rpm: 0 },
  { label: 'SLOW AHEAD', rpm: 32 },
  { label: 'HALF AHEAD', rpm: 62 },
  { label: 'FULL AHEAD', rpm: 100 },
];
const ARC = 280; // total degrees of the order arc, centred on STOP
const START_INDEX = 6; // the handle opens at FULL AHEAD
const SENS = 0.95; // degrees of dial per pixel of horizontal drag
const LIMIT = ARC / 2 + 3; // hard stop pins just past the end orders
const REPEAT_TAU = 0.5; // seconds the repeater lags behind the handle
const RPM_TAU = 0.6; // seconds the shaft takes to answer the order
const ROCK_GAIN = 1.15; // multiplier on the gimbal rock from slams and detents
const ROCK_K = 90; // gimbal spring stiffness
const ROCK_C = 7.5; // gimbal damping
const STREAKS = 130;
const FOAM = 46;
// ---------------------------------------------------------------------------------------------

ORDERS.forEach((o, i) => {
  o.angle = -ARC / 2 + (i * ARC) / (ORDERS.length - 1);
});
const DEG = Math.PI / 180;
const STEP = ARC / (ORDERS.length - 1);

const canvas = document.querySelector('.scene');
const ctx = canvas.getContext('2d');
const pad = document.querySelector('.telegraph');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let seed = 19471123;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let W = 2;
let H = 2;
let S = 1;
let cx = 0;
let cy = 0;
let R = 0;
let binnacleR = 0;
let rx = 0;
let ry = 0;
let rR = 0;
let wy = 0;
let wallGrad = null;
let vigGrad = null;
let waterGrad = null;
let faceGrad = null;
let bezelGrad = null;
let hubGrad = null;
let knobGrad = null;
let pedestalGrad = null;

let streaks = [];
let foam = [];
let puffs = [];

let raw = ORDERS[START_INDEX].angle;
let disp = raw;
let rep = raw;
let rpm = ORDERS[START_INDEX].rpm;
let rock = 0;
let rockV = 0;
let nearest = START_INDEX;
let dragging = false;
let downX = 0;
let downRaw = 0;
let lastX = 0;
let lastMoveT = 0;
let vel = 0;
let snap = null;
let clunk = { t: -10, idx: -1 };
let stampT = -10;

const T0 = performance.now();
const nowS = () => (performance.now() - T0) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// --- pointer ----------------------------------------------------------------------------------

pad.addEventListener(
  'pointerdown',
  (e) => {
    dragging = true;
    snap = null;
    downX = lastX = e.clientX;
    downRaw = raw;
    lastMoveT = nowS();
    vel = 0;
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
  },
  { passive: false }
);

pad.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const t = nowS();
  const dx = downX - e.clientX; // dragging left runs the dial toward astern
  let next = downRaw - dx * SENS;
  if (next > LIMIT) next = LIMIT + (next - LIMIT) * 0.15;
  if (next < -LIMIT) next = -LIMIT + (next + LIMIT) * 0.15;
  const dt = Math.max(0.004, t - lastMoveT);
  vel = (lastX - e.clientX) / dt; // px/s, positive when dragging left
  raw = next;
  lastX = e.clientX;
  lastMoveT = t;
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  const idx = clamp(Math.round((raw + ARC / 2) / STEP), 0, ORDERS.length - 1);
  snap = { from: raw, to: idx * STEP - ARC / 2, t0: nowS() };
};
pad.addEventListener('pointerup', release);
pad.addEventListener('pointercancel', release);

// --- physics ----------------------------------------------------------------------------------

function physics(dt) {
  disp = raw;
  const idx = clamp(Math.round((disp + ARC / 2) / STEP), 0, ORDERS.length - 1);
  if (idx !== nearest) {
    const k = Math.min(1.6, Math.abs(vel) / 500 + 0.45) * ROCK_GAIN;
    rockV += (idx > nearest ? 1 : -1) * 0.85 * k;
    clunk = { t: nowS(), idx };
    stampT = clunk.t;
    nearest = idx;
  }
  rep += (disp - rep) * (1 - Math.exp(-dt / REPEAT_TAU));
  rpm += (ORDERS[nearest].rpm - rpm) * (1 - Math.exp(-dt / RPM_TAU));
  rockV += (-ROCK_K * rock - ROCK_C * rockV) * dt;
  rock = clamp(rock + rockV * dt, -0.09, 0.09);
}

// --- layout -----------------------------------------------------------------------------------

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.max(0.62, Math.min(1.3, Math.min(W / 1280, H / 720)));
  cx = W * 0.435;
  cy = H * 0.55;
  R = Math.min(W * 0.15, H * 0.265);
  binnacleR = R + 52 * S;
  rx = W * 0.8;
  ry = H * 0.21;
  rR = Math.min(W * 0.075, H * 0.125);
  wy = H * 0.78;

  wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, '#242b25');
  wallGrad.addColorStop(1, '#181e1a');
  vigGrad = ctx.createRadialGradient(W * 0.45, H * 0.42, Math.min(W, H) * 0.2, W * 0.45, H * 0.42, Math.max(W, H) * 0.78);
  vigGrad.addColorStop(0, 'rgba(8, 10, 8, 0)');
  vigGrad.addColorStop(1, 'rgba(8, 10, 8, 0.6)');
  waterGrad = ctx.createLinearGradient(0, wy, 0, H);
  waterGrad.addColorStop(0, '#152329');
  waterGrad.addColorStop(1, '#0a1317');
  faceGrad = ctx.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.15, 0, 0, R);
  faceGrad.addColorStop(0, '#efe3c0');
  faceGrad.addColorStop(1, '#c6b489');
  bezelGrad = ctx.createRadialGradient(0, 0, R - 12 * S, 0, 0, R + 42 * S);
  bezelGrad.addColorStop(0, '#a9854c');
  bezelGrad.addColorStop(0.55, '#d8b471');
  bezelGrad.addColorStop(1, '#4d3a1e');
  hubGrad = ctx.createRadialGradient(-8 * S, -8 * S, 2 * S, 0, 0, 30 * S);
  hubGrad.addColorStop(0, '#e8cd96');
  hubGrad.addColorStop(1, '#6d5327');
  knobGrad = ctx.createRadialGradient(-6 * S, -7 * S, 2 * S, 0, 0, 17 * S);
  knobGrad.addColorStop(0, '#4a4a52');
  knobGrad.addColorStop(1, '#0e0e12');
  pedestalGrad = ctx.createLinearGradient(cx - 60 * S, 0, cx + 60 * S, 0);
  pedestalGrad.addColorStop(0, '#3a2f1c');
  pedestalGrad.addColorStop(0.5, '#6d5631');
  pedestalGrad.addColorStop(1, '#332918');

  streaks = Array.from({ length: STREAKS }, () => ({
    row: rnd(),
    x0: rnd() * 1.3,
    len: 0.05 + rnd() * 0.11,
    sp: rnd(),
    a: 0.5 + rnd() * 0.5,
  }));
  foam = Array.from({ length: FOAM }, () => ({
    s1: 1.5 + rnd() * 2.2,
    p1: rnd() * Math.PI * 2,
    s2: rnd(),
    p2: rnd(),
    row: rnd(),
    a: 0.4 + rnd() * 0.6,
  }));
  puffs = Array.from({ length: 30 }, () => ({
    ox: rnd(),
    row: rnd(),
    r: 5 + rnd() * 15,
    a: 0.35 + rnd() * 0.65,
    ph: rnd() * Math.PI * 2,
  }));
}

// --- drawing ----------------------------------------------------------------------------------

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  // faint vertical planks on the chart-room wall
  const plank = 90 * S;
  for (let x = plank; x < W; x += plank) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(x, 0, 1.5 * S, wy);
    if (Math.round(x / plank) % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.014)';
      ctx.fillRect(x, 0, plank, wy);
    }
  }
  ctx.fillStyle = vigGrad;
  ctx.fillRect(0, 0, W, H);

  drawWake(t);
  drawPedestal();
  drawTelegraph(t);
  drawRepeater(t);
  drawPlaques(t);
}

function drawWake(t) {
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, wy, W, H - wy);
  const rpmN = clamp(rpm / 100, -1, 1);
  const ahead = Math.max(0, rpmN);
  const astern = Math.max(0, -rpmN);
  const dir = rpmN < -0.02 ? 1 : -1; // ahead: streaks run aft; astern: they run back
  const bandH = H - wy;

  ctx.lineCap = 'round';
  for (const st of streaks) {
    const speed = (0.05 + st.sp * 0.16) * (0.12 + Math.abs(rpmN) * 1.1);
    let x = (st.x0 + t * speed * dir) % 1.3;
    if (x < 0) x += 1.3;
    const px = (x - 0.15) * W;
    const py = wy + st.row * bandH;
    // long calm streaks ahead; shorter and broken once the shaft turns astern
    const len = st.len * W * (0.35 + 0.65 * (ahead + 0.15)) * (1 - astern * 0.55);
    ctx.globalAlpha = Math.min(0.62, 0.09 + Math.abs(rpmN) * 0.52 * st.a);
    ctx.strokeStyle = '#cfe8e2';
    ctx.lineWidth = (1 + st.row * 1.6) * S;
    if (astern > 0.15) {
      const seg = len * 0.38;
      const gap = len * 0.3;
      line(px, py, px + seg, py);
      line(px + seg + gap, py, px + seg * 2 + gap, py);
    } else {
      line(px, py, px + len, py);
    }
  }
  ctx.globalAlpha = 1;

  // screw wash: white churn piled against the stern while the shaft runs astern
  const wash = Math.pow(astern, 0.75);
  if (wash > 0.03) {
    ctx.fillStyle = '#eef7f2';
    for (const p of puffs) {
      const px = W * (0.07 + p.ox * 0.2) + Math.sin(t * 0.9 + p.ph) * 5 * S;
      const py = wy - 4 * S + p.row * bandH * 0.3 + Math.cos(t * 0.7 + p.ph) * 3 * S;
      ctx.globalAlpha = Math.min(0.6, wash * p.a * 0.55);
      ctx.beginPath();
      ctx.arc(px, py, p.r * S * (0.55 + wash * 0.75), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // foam flecks swirling at the pedestal's base, harder as the churn builds
  const baseY = wy + bandH * 0.42;
  ctx.fillStyle = '#e8f4ef';
  for (const ph of foam) {
    const a = Math.abs(rpmN);
    let drift = (t * (12 + ph.s2 * 26) * a * dir + ph.p2 * 220) % 220;
    if (drift < 0) drift += 220;
    const px = cx + (drift - 110) * S * 0.85;
    const py = baseY + Math.sin(t * ph.s1 + ph.p1) * 8 * S + ph.row * 44 * S;
    ctx.globalAlpha = Math.min(0.55, a * ph.a);
    ctx.fillRect(px, py, 2.4 * S, 2 * S);
  }
  ctx.globalAlpha = 1;

  // brass rail along the waterline
  ctx.fillStyle = '#57431f';
  ctx.fillRect(0, wy - 7 * S, W, 7 * S);
  ctx.fillStyle = 'rgba(232, 205, 150, 0.4)';
  ctx.fillRect(0, wy - 7 * S, W, 1.6 * S);
}

function drawPedestal() {
  const top = cy + R * 0.55;
  const bot = Math.min(H, wy + 90 * S);
  ctx.fillStyle = pedestalGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 60 * S, top);
  ctx.lineTo(cx + 60 * S, top);
  ctx.lineTo(cx + 46 * S, bot);
  ctx.lineTo(cx - 46 * S, bot);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(cx - 62 * S, bot - 12 * S, 124 * S, 12 * S);
  ctx.fillStyle = 'rgba(216, 180, 113, 0.25)';
  ctx.fillRect(cx - 62 * S, bot - 12 * S, 124 * S, 2 * S);
}

function drawTelegraph(t) {
  // fixed binnacle ring the gimbals sit in
  ctx.beginPath();
  ctx.arc(cx, cy, binnacleR + 13 * S, 0, Math.PI * 2);
  ctx.strokeStyle = '#262019';
  ctx.lineWidth = 26 * S;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, binnacleR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(214, 178, 110, 0.2)';
  ctx.lineWidth = 2 * S;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * binnacleR, cy, 7 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#c9a55e';
    ctx.fill();
  }

  // rocking assembly: bezel, face, orders, handle
  ctx.save();
  ctx.translate(cx, cy + rock * 26 * S);
  ctx.rotate(rock);

  ctx.beginPath();
  ctx.arc(0, 0, R + 20 * S, 0, Math.PI * 2);
  ctx.strokeStyle = bezelGrad;
  ctx.lineWidth = 40 * S;
  ctx.stroke();

  // bezel screws
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (R + 20 * S), Math.sin(a) * (R + 20 * S), 2.6 * S, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60, 45, 22, 0.85)';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // order wedges
  ORDERS.forEach((o, i) => {
    const a0 = (o.angle - STEP / 2 + 2.4) * DEG - Math.PI / 2;
    const a1 = (o.angle + STEP / 2 - 2.4) * DEG - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R * 0.94, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i < 3 ? '#7e2620' : i === 3 ? '#f4ecd6' : '#232e38';
    ctx.fill();
    ctx.strokeStyle = 'rgba(58, 48, 26, 0.55)';
    ctx.lineWidth = 1.2 * S;
    ctx.stroke();
  });

  // boundary ticks
  for (let i = 0; i < ORDERS.length - 1; i++) {
    const a = (ORDERS[i].angle + STEP / 2) * DEG - Math.PI / 2;
    ctx.strokeStyle = '#8a683a';
    ctx.lineWidth = 2 * S;
    line(Math.cos(a) * R * 0.94, Math.sin(a) * R * 0.94, Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82);
  }

  // engraved order labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = `${1.2 * S}px`;
  ORDERS.forEach((o, i) => {
    ctx.save();
    ctx.rotate(o.angle * DEG);
    ctx.font = `600 ${10.5 * S}px Inter, sans-serif`;
    ctx.fillStyle = i === 3 ? '#1c1710' : '#f2e8cd';
    ctx.fillText(o.label, 0, -R * 0.7);
    ctx.restore();
  });
  ctx.letterSpacing = '0px';

  // detent lamps on the bezel, bright when the clunk lands
  ORDERS.forEach((o, i) => {
    const a = o.angle * DEG - Math.PI / 2;
    const hot = t - clunk.t < 0.3 && clunk.idx === i;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (R + 10 * S), Math.sin(a) * (R + 10 * S), (hot ? 5 : 2.8) * S, 0, Math.PI * 2);
    ctx.fillStyle = hot ? '#ffe9ad' : '#f2e8cd';
    ctx.fill();
    if (hot) {
      ctx.globalAlpha = (1 - (t - clunk.t) / 0.3) * 0.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (R + 10 * S), Math.sin(a) * (R + 10 * S), 12 * S, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3d0';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  });

  // stop pins at both ends of the arc
  for (const end of [-1, 1]) {
    const a = (end * (ARC / 2 + 8)) * DEG - Math.PI / 2;
    ctx.strokeStyle = '#d8b471';
    ctx.lineWidth = 3.4 * S;
    line(Math.cos(a) * (R + 2 * S), Math.sin(a) * (R + 2 * S), Math.cos(a) * (R + 32 * S), Math.sin(a) * (R + 32 * S));
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (R + 34 * S), Math.sin(a) * (R + 34 * S), 4.5 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#e8cd96';
    ctx.fill();
  }

  // name plate engraved across the lower face
  ctx.font = `500 ${8.5 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = 'rgba(58, 48, 26, 0.7)';
  ctx.fillText('KILBRANNAN · No 2', 0, R * 0.4);

  // hub
  ctx.beginPath();
  ctx.arc(0, 0, 30 * S, 0, Math.PI * 2);
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 34, 15, 0.8)';
  ctx.lineWidth = 1.6 * S;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(46, 34, 15, 0.7)';
  ctx.lineWidth = 3.4 * S;
  line(-16 * S, 4 * S, 16 * S, 4 * S);

  // the handle
  const ha = disp * DEG - Math.PI / 2;
  const ax = Math.cos(ha);
  const ay = Math.sin(ha);
  ctx.strokeStyle = '#8a683a';
  ctx.lineWidth = 9 * S;
  ctx.lineCap = 'round';
  line(ax * 26 * S, ay * 26 * S, ax * R * 0.62, ay * R * 0.62);
  ctx.strokeStyle = '#d8b471';
  ctx.lineWidth = 4 * S;
  line(ax * 27 * S, ay * 27 * S, ax * R * 0.6, ay * R * 0.6);
  ctx.strokeStyle = '#f4ecd6';
  ctx.lineWidth = 3 * S;
  line(ax * R * 0.65, ay * R * 0.65, ax * R * 0.86, ay * R * 0.86);
  ctx.save();
  ctx.translate(ax * R * 0.62, ay * R * 0.62);
  ctx.beginPath();
  ctx.arc(0, 0, 9 * S, 0, Math.PI * 2);
  ctx.fillStyle = '#e8cd96';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 17 * S, 0, Math.PI * 2);
  ctx.fillStyle = knobGrad;
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawRepeater(t) {
  // mount plate
  ctx.fillStyle = '#241d12';
  roundRect(rx - rR - 26 * S, ry - rR - 30 * S, (rR + 26 * S) * 2, (rR + 30 * S) * 2 + 44 * S, 10 * S);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 180, 113, 0.4)';
  ctx.lineWidth = 1.6 * S;
  ctx.stroke();

  ctx.save();
  ctx.translate(rx, ry);
  ctx.beginPath();
  ctx.arc(0, 0, rR + 8 * S, 0, Math.PI * 2);
  ctx.strokeStyle = '#a9854c';
  ctx.lineWidth = 8 * S;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, rR, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();
  ORDERS.forEach((o, i) => {
    const a0 = (o.angle - STEP / 2 + 3) * DEG - Math.PI / 2;
    const a1 = (o.angle + STEP / 2 - 3) * DEG - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rR * 0.92, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i < 3 ? '#7e2620' : i === 3 ? '#f4ecd6' : '#232e38';
    ctx.fill();
  });
  // echoed needle, chasing the handle on a lag
  const na = rep * DEG - Math.PI / 2;
  ctx.strokeStyle = '#b3271e';
  ctx.lineWidth = 3.4 * S;
  ctx.lineCap = 'round';
  line(Math.cos(na) * -rR * 0.18, Math.sin(na) * -rR * 0.18, Math.cos(na) * rR * 0.8, Math.sin(na) * rR * 0.8);
  ctx.beginPath();
  ctx.arc(0, 0, 6 * S, 0, Math.PI * 2);
  ctx.fillStyle = '#2c2418';
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = `${1.4 * S}px`;
  ctx.font = `500 ${9.5 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#c9a55e';
  ctx.fillText('ENGINE ROOM', rx, ry - rR - 14 * S);
  ctx.fillText('REPEATER', rx, ry + rR + 16 * S);
  ctx.letterSpacing = '0px';

  // answered lamp
  const matched = Math.abs(rep - ORDERS[nearest].angle) < 5;
  const ly = ry + rR + 44 * S;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.globalAlpha = matched ? 0.3 : 0.14 + 0.16 * pulse;
  ctx.beginPath();
  ctx.arc(rx, ly, 22 * S, 0, Math.PI * 2);
  ctx.fillStyle = matched ? '#59d977' : '#e8a33d';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(rx, ly, 10 * S, 0, Math.PI * 2);
  ctx.fillStyle = matched ? '#59d977' : '#e8a33d';
  ctx.fill();
  ctx.font = `500 ${9.5 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.letterSpacing = `${1.4 * S}px`;
  ctx.fillStyle = matched ? '#9fe8b8' : '#d9b06c';
  ctx.fillText(matched ? 'ANSWERED' : 'ANSWERING', rx, ly + 30 * S);
  ctx.letterSpacing = '0px';
}

function drawPlaques(t) {
  const px = W * 0.655;
  const pw = W * 0.29;

  // telegraph order plate
  const oy = H * 0.42;
  const oh = H * 0.1;
  ctx.fillStyle = '#241d12';
  roundRect(px, oy, pw, oh, 10 * S);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 180, 113, 0.45)';
  ctx.lineWidth = 1.6 * S;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = `${1.6 * S}px`;
  ctx.font = `500 ${9.5 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#a8946a';
  ctx.fillText('TELEGRAPH ORDER', px + 18 * S, oy + 24 * S);
  ctx.letterSpacing = '0px';
  const order = ORDERS[nearest];
  const stamp = Math.max(0, 1 - (t - stampT) / 0.18);
  ctx.save();
  ctx.translate(px + 18 * S, oy + oh - 16 * S);
  ctx.scale(1 + stamp * 0.06, 1 + stamp * 0.06);
  ctx.font = `700 ${22 * S}px "Mona Sans", Inter, sans-serif`;
  ctx.fillStyle = '#f2e8cd';
  ctx.fillText(order.label, 0, 0);
  ctx.restore();
  const dotCol = order.rpm > 1 ? '#59d977' : order.rpm < -1 ? '#d95f4a' : '#d8d2c0';
  ctx.beginPath();
  ctx.arc(px + pw - 24 * S, oy + oh - 22 * S, 5.5 * S, 0, Math.PI * 2);
  ctx.fillStyle = dotCol;
  ctx.fill();

  // shaft plate
  const sy = H * 0.545;
  ctx.fillStyle = '#241d12';
  roundRect(px, sy, pw, oh, 10 * S);
  ctx.fill();
  ctx.stroke();
  ctx.letterSpacing = `${1.6 * S}px`;
  ctx.font = `500 ${9.5 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#a8946a';
  ctx.fillText('SHAFT', px + 18 * S, sy + 24 * S);
  ctx.letterSpacing = '0px';
  const r = Math.round(rpm);
  const sign = r > 1 ? '+' : r < -1 ? '−' : '±';
  ctx.font = `600 ${24 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#e9e2cf';
  ctx.fillText(`${sign}${String(Math.abs(r)).padStart(3, '0')} RPM`, px + 18 * S, sy + oh - 14 * S);
  const word = r > 1 ? 'AHEAD' : r < -1 ? 'ASTERN' : 'STOPPED';
  ctx.textAlign = 'right';
  ctx.font = `500 ${10.5 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.letterSpacing = `${1.4 * S}px`;
  ctx.fillStyle = r > 1 ? '#9fe8b8' : r < -1 ? '#e89a86' : '#c9c3b2';
  ctx.fillText(word, px + pw - 20 * S, sy + oh - 16 * S);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

// --- main loop --------------------------------------------------------------------------------

layout();
window.addEventListener('resize', layout);

let physLast = nowS();
render(physLast);

(function frame() {
  const t = nowS();
  if (snap) {
    const k = (t - snap.t0) / 0.32;
    if (k >= 1) {
      raw = snap.to;
      snap = null;
    } else {
      const e = 1 - Math.pow(1 - k, 3);
      raw = snap.from + (snap.to - snap.from) * e;
    }
  }
  let acc = clamp(t - physLast, 0, 0.4);
  while (acc > 0.0005) {
    const dt = Math.min(0.016, acc);
    physics(dt);
    acc -= dt;
  }
  physLast = t;
  render(t);
  requestAnimationFrame(frame);
})();
