/**
 * Marble run. A pinned canvas draws a routed track: a start gate, a switchback valley,
 * a vertical loop and a run-out into the goal cup. Scroll checkpoints release marbles
 * from the gate; each one then runs the wire as a bead — it accelerates along the track
 * tangent under gravity and can never leave the rail — and the cup counts arrivals.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MARBLES = 7; // marbles in the feeder
const GRAVITY = 4200; // px/s^2 applied along the track tangent
const DRAG = 0.05; // per-second velocity damping
const MIN_SPEED = 150; // floor under the speed so no marble stalls on an uphill
const START_V = 260; // exit speed at the gate, px/s
const TRAIN_GAP = 70; // px of track between simultaneously released marbles
const RELEASE_START = 0.03; // scroll progress of the first release
const RELEASE_SPAN = 0.5; // scroll fraction across which all gates open
const STEP = 1 / 240; // physics substep, seconds
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const arrivedOut = document.querySelector('[data-arrived]');
const lapOut = document.querySelector('[data-lap]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

const TRACK_UV = [
  [0.055, 0.2], [0.105, 0.2], [0.14, 0.26],
  [0.2, 0.4], [0.26, 0.33], [0.32, 0.44],
  [0.4, 0.56], [0.46, 0.48], [0.52, 0.6],
  [0.555, 0.66], [0.575, 0.52], [0.6, 0.42], [0.63, 0.385], [0.66, 0.42], [0.685, 0.52], [0.705, 0.66],
  [0.76, 0.71], [0.82, 0.61], [0.87, 0.67],
  [0.905, 0.71], [0.935, 0.71],
];
const PALETTE = ['#c4552a', '#d9a441', '#3e6fa3', '#5c7f4e', '#8a4f9e', '#2f8a8a', '#b03a5b'];

let pts = [];
let cum = [];
let total = 1;

const marbles = PALETTE.map((color, i) => ({
  color,
  i,
  s: 0,
  v: 0,
  seg: 0,
  released: false,
  arrived: false,
  startedAt: 0,
  runTime: 0,
  trail: [],
}));
let arrivedN = 0;

function sample() {
  pts = [];
  const per = 16;
  const P = (i) => TRACK_UV[Math.max(0, Math.min(TRACK_UV.length - 1, i))];
  for (let i = 0; i < TRACK_UV.length - 1; i++) {
    const p0 = P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = P(i + 2);
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3) * W;
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3) * H;
      pts.push([x, y]);
    }
  }
  const last = TRACK_UV[TRACK_UV.length - 1];
  pts.push([last[0] * W, last[1] * H]);
  cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  total = cum[cum.length - 1];
}

function pointAt(s, seg) {
  let i = seg;
  while (i < cum.length - 2 && cum[i + 1] < s) i++;
  const span = cum[i + 1] - cum[i] || 1;
  const t = Math.min(1, Math.max(0, (s - cum[i]) / span));
  const a = pts[i];
  const b = pts[i + 1];
  return {
    x: a[0] + (b[0] - a[0]) * t,
    y: a[1] + (b[1] - a[1]) * t,
    tx: (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]),
    ty: (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]),
    seg: i,
  };
}

function cupPos(k) {
  return {
    x: W * 0.935 - 34 + (k % 4) * 22,
    y: H * 0.82 - 14 - Math.floor(k / 4) * 21,
  };
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sample();
}

function physics(dt) {
  for (const m of marbles) {
    if (!m.released || m.arrived) continue;
    const at = pointAt(m.s, m.seg);
    m.seg = at.seg;
    m.v += GRAVITY * at.ty * dt;
    m.v *= Math.max(0, 1 - DRAG * dt);
    if (m.v < MIN_SPEED) m.v = MIN_SPEED;
    m.s += m.v * dt;
    if (m.s >= total) {
      m.arrived = true;
      m.runTime = (performance.now() - m.startedAt) / 1000;
      arrivedN++;
      arrivedOut.textContent = `${arrivedN} / ${MARBLES}`;
      lapOut.textContent = `${m.runTime.toFixed(1)} s`;
    }
  }
}

function drawMarble(x, y, color, r = 9) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(28,36,64,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,252,244,0.8)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  // track: dark rail with a light groove
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = '#223055';
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = '#f8f4ea';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  // feeder chute and gate posts
  const g = pts[0];
  ctx.strokeStyle = 'rgba(28,36,64,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(g[0] - 12, g[1] - 8);
  ctx.lineTo(g[0] + 12, g[1] - 8);
  ctx.moveTo(g[0] - 12, g[1] - 8);
  ctx.lineTo(g[0] - 12, g[1] - H * 0.2);
  ctx.moveTo(g[0] + 12, g[1] - 8);
  ctx.lineTo(g[0] + 12, g[1] - H * 0.2);
  ctx.stroke();
  // section labels
  ctx.font = "600 11px 'Inter Var', sans-serif";
  ctx.fillStyle = 'rgba(28,36,64,0.45)';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillText('THE GATE', g[0] + 54, g[1] - 14);
  ctx.fillText('SWITCHBACK', W * 0.26, H * 0.3);
  ctx.fillText('THE LOOP', W * 0.6, H * 0.335);
  ctx.fillText('RUN-OUT', W * 0.79, H * 0.79);
  // goal cup and counter
  const cupX = W * 0.935;
  const cupY = H * 0.82;
  ctx.strokeStyle = '#223055';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cupX - 52, cupY - 76, 104, 76, [6, 6, 14, 14]);
  ctx.stroke();
  ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = '#1c2440';
  ctx.fillText(`IN THE CUP ${String(arrivedN).padStart(2, '0')}/${String(MARBLES).padStart(2, '0')}`, cupX, cupY + 30);
  // queued marbles ride down the feeder chute
  for (const m of marbles) {
    if (!m.released) drawMarble(g[0], g[1] - 24 - m.i * ((H * 0.2 - 30) / MARBLES), m.color);
  }
  // marbles on the wire, with a short trail
  for (const m of marbles) {
    if (!m.released || m.arrived) continue;
    const at = pointAt(m.s, m.seg);
    m.trail.push([at.x, at.y]);
    if (m.trail.length > 9) m.trail.shift();
    for (let i = 0; i < m.trail.length; i++) {
      const t = m.trail[i];
      ctx.globalAlpha = (i / m.trail.length) * 0.25;
      ctx.beginPath();
      ctx.arc(t[0], t[1], 7, 0, Math.PI * 2);
      ctx.fillStyle = m.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawMarble(at.x, at.y, m.color);
  }
  // arrivals rest in the cup
  let k = 0;
  for (const m of marbles) {
    if (!m.arrived) continue;
    const pos = cupPos(k++);
    drawMarble(pos.x, pos.y, m.color, 8);
  }
}

layout();

let last = performance.now();
let acc = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.12) dt = 0.12;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 420) {
    physics(STEP);
    acc -= STEP;
    n++;
  }
  if (n === 420) acc = 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  const th = (i) => RELEASE_START + (i / (MARBLES - 1)) * RELEASE_SPAN;
  for (const m of marbles) {
    if (!m.released && p >= th(m.i)) {
      m.released = true;
      // marbles freed by one jump leave as a train, spaced along the wire
      m.s = m.i * TRAIN_GAP;
      m.v = START_V;
      m.startedAt = now;
    }
  }
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
