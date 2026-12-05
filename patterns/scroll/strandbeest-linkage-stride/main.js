/**
 * Strandbeest stride: scroll cranks a Theo Jansen leg linkage through its gait.
 * The linkage is the eleven-bar chain solved here with circle intersections on the
 * canonical lengths; the foot traces a coupler curve with a long flat stroke and a
 * looped lift. Six chunky tube legs ride one spine with staggered phases, the body
 * advances a stride per crank turn, and footprints are stamped as a pure function
 * of progress. A margin card on the sand plots the foot's coupler curve.
 */

// --- Tunables ---------------------------------------------------------------------------------
const A = 38, B = 41.5, C = 39.3, D = 40.1, E = 55.8, F = 39.4, G = 36.7, H = 65.7,
      I = 49, J = 50, K = 61.9; // Jansen link lengths
const M2_OFFSET = [41, -6]; // second ground pivot, relative to the crank pivot
const STRIDES = 5.5; // crank revolutions across the full scroll
const TRAVEL = 620; // body travel in px across the scroll (one stride per turn)
const SCALE = 2.3; // px per link-length unit
const START_X = 620; // body position at scroll 0
const SAND_Y = 600; // sand line in the 1280x720 reference frame
const CRANK_Y = 365; // crank axis height
const REF_W = 1280;
const REF_H = 720;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

// legs: near trio drawn last, far trio behind; phases stagger the gait
const LEGS = [
  { dx: -210, phase: 0.5, far: true },
  { dx: -40, phase: 0.84, far: true },
  { dx: 130, phase: 0.17, far: true },
  { dx: -125, phase: 0, far: false },
  { dx: 45, phase: 0.34, far: false },
  { dx: 215, phase: 0.67, far: false },
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function circleInt(p1, r1, p2, r2) {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const d = Math.hypot(dx, dy);
  if (d < 1e-9 || d > r1 + r2 || d < Math.abs(r1 - r2)) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h2 = r1 * r1 - a * a;
  if (h2 < 0) return null;
  const h = Math.sqrt(h2);
  const mx = p1[0] + (a * dx) / d;
  const my = p1[1] + (a * dy) / d;
  return [[mx + (h * dy) / d, my - (h * dx) / d], [mx - (h * dy) / d, my + (h * dx) / d]];
}

const lower = (cands) => cands.reduce((best, q) => (q[1] > best[1] ? q : best));

// Solve one leg pose for a crank angle (screen coords, y down; the lower branch
// at every stage is the stable walking configuration).
function solve(theta) {
  const M1 = [0, 0];
  const M2 = M2_OFFSET;
  const S = [A * Math.cos(theta), A * Math.sin(theta)];
  const J1 = lower(circleInt(S, B, M2, C));
  const J2 = lower(circleInt(J1, D, M2, E));
  const T1 = lower(circleInt(J2, F, J1, G));
  const T2 = lower(circleInt(T1, K, M1, H));
  const foot = lower(circleInt(T1, I, T2, J));
  return { M1, M2, S, J1, J2, T1, T2, foot };
}

// One full coupler curve, plus the crank angle where the foot is lowest (the
// moment it lifts, and the moment a footprint is left behind).
const CYCLE = 720;
const LOOP = [];
let liftTheta = 0;
let lowest = -Infinity;
for (let s = 0; s < CYCLE; s++) {
  const theta = (s / CYCLE) * Math.PI * 2;
  const pose = solve(theta);
  LOOP.push(pose.foot);
  if (pose.foot[1] > lowest) {
    lowest = pose.foot[1];
    liftTheta = theta;
    LOOP.liftX = pose.foot[0];
  }
}
const minLoopX = Math.min(...LOOP.map((q) => q[0]));
const maxLoopX = Math.max(...LOOP.map((q) => q[0]));

let progress = -1;
let lastShown = -1;
let speckle = null;

function makeSpeckle() {
  speckle = document.createElement('canvas');
  speckle.width = REF_W;
  speckle.height = REF_H - 300;
  const sctx = speckle.getContext('2d');
  let seed = 13;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 700; i++) {
    sctx.fillStyle = rnd() > 0.5 ? 'rgba(90, 66, 34, 0.14)' : 'rgba(255, 244, 214, 0.2)';
    sctx.fillRect(rnd() * REF_W, rnd() * speckle.height, 2.6, 1.8);
  }
}

function bodyXAt(p) {
  return START_X + TRAVEL * p;
}

function drawPrints(p) {
  // a print lands each time a leg finishes its stance, as a pure function of progress
  const liftCycles = liftTheta / (Math.PI * 2);
  const maxK = Math.ceil(STRIDES + liftCycles);
  for (const leg of LEGS) {
    for (let k = 0; k <= maxK; k++) {
      const t = (liftCycles + k - leg.phase) / STRIDES;
      if (t <= 0 || t > p) continue;
      const x = bodyXAt(t) + leg.dx + LOOP.liftX * SCALE;
      const depth = leg.far ? 0.5 : 1;
      ctx.fillStyle = `rgba(96, 70, 38, ${0.34 * depth})`;
      ctx.beginPath();
      ctx.ellipse(x, SAND_Y + 3, 24, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(66, 46, 22, ${0.32 * depth})`;
      ctx.beginPath();
      ctx.ellipse(x, SAND_Y + 3, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLeg(leg, crank, bodyX) {
  const theta = crank + leg.phase * Math.PI * 2;
  const pose = solve(theta);
  const W2 = (q) => [bodyX + leg.dx + q[0] * SCALE, CRANK_Y + q[1] * SCALE];
  const M1 = W2([0, 0]);
  const M2 = W2(M2_OFFSET);
  const S = W2(pose.S);
  const J1 = W2(pose.J1);
  const J2 = W2(pose.J2);
  const T1 = W2(pose.T1);
  const T2 = W2(pose.T2);
  const foot = W2(pose.foot);
  const width = leg.far ? 4.5 : 7;

  const bar = (a, b, color, w) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  };
  const base = leg.far ? 'rgba(104, 97, 86, 0.45)' : '#3a352e';
  const accent = leg.far ? 'rgba(179, 70, 42, 0.55)' : '#b3462a';
  bar(M1, S, accent, width + 1);
  for (const [a, b] of [[S, J1], [M2, J1], [J1, J2], [M2, J2], [J2, T1], [J1, T1], [M1, T2], [T1, T2], [T1, foot], [T2, foot]]) {
    bar(a, b, base, width);
  }
  // tube sheen on the near legs
  if (!leg.far) {
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.28)';
    ctx.lineWidth = 2;
    for (const [a, b] of [[S, J1], [M2, J1], [J1, J2], [M2, J2], [J2, T1], [J1, T1], [M1, T2], [T1, T2], [T1, foot], [T2, foot]]) {
      bar(a, b, 'rgba(255, 250, 240, 0.25)', 2);
    }
    // crank disc and bolted joints
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(M1[0], M1[1], 11, 0, Math.PI * 2);
    ctx.stroke();
    for (const q of [M1, M2, S, J1, J2, T1, T2]) {
      ctx.fillStyle = '#3a352e';
      ctx.beginPath();
      ctx.arc(q[0], q[1], 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#efe8da';
      ctx.beginPath();
      ctx.arc(q[0], q[1], 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // planted feet press into the sand; lifted feet carry a small pad
  const planted = pose.foot[1] > lowest - 4.5;
  if (planted) {
    ctx.fillStyle = leg.far ? 'rgba(90, 66, 34, 0.22)' : 'rgba(90, 66, 34, 0.34)';
    ctx.beginPath();
    ctx.ellipse(foot[0], foot[1] + 4, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(foot[0], foot[1], leg.far ? 5 : 6.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawWalker(p) {
  const bodyX = bodyXAt(p);
  const crank = 2 * Math.PI * STRIDES * p;

  // far trio first, near trio last
  for (const leg of LEGS) drawLeg(leg, crank, bodyX);

  // spine beam
  ctx.fillStyle = '#332e28';
  ctx.fillRect(bodyX - 300, CRANK_Y - 54, 600, 22);
  ctx.fillStyle = 'rgba(240, 234, 220, 0.6)';
  ctx.fillRect(bodyX - 300, CRANK_Y - 54, 600, 4);
  // braces and crank bearings
  for (const dx of [-125, 45, 215]) {
    ctx.strokeStyle = '#46403a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(bodyX + dx, CRANK_Y - 32);
    ctx.lineTo(bodyX + dx - 28, CRANK_Y - 8);
    ctx.moveTo(bodyX + dx, CRANK_Y - 32);
    ctx.lineTo(bodyX + dx + 28, CRANK_Y - 8);
    ctx.stroke();
    ctx.fillStyle = '#332e28';
    ctx.beginPath();
    ctx.arc(bodyX + dx, CRANK_Y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#efe8da';
    ctx.beginPath();
    ctx.arc(bodyX + dx, CRANK_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // mast, spar and furled sail, stepped to the right end of the spine
  const mastX = bodyX + 180;
  ctx.strokeStyle = '#332e28';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(mastX, CRANK_Y - 54);
  ctx.lineTo(mastX, 168);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(mastX - 230, 186);
  ctx.lineTo(mastX + 250, 176);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(51, 46, 40, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mastX, 174);
  ctx.quadraticCurveTo(mastX + 90, 246, mastX + 246, 180);
  ctx.stroke();
  // pennant leaning on progress
  const pennant = -0.5 + 0.25 * Math.sin(p * 9);
  ctx.save();
  ctx.translate(mastX, 168);
  ctx.rotate(pennant);
  ctx.fillStyle = '#b3462a';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(40, 9);
  ctx.lineTo(0, 19);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawInset(p) {
  const x = 30;
  const y = 486;
  const w = 214;
  const h = 186;
  ctx.fillStyle = 'rgba(243, 239, 230, 0.92)';
  ctx.strokeStyle = '#33291c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6b6156';
  ctx.font = `500 10px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('FOOT COUPLER CURVE', x + 14, y + 22);

  const cx0 = x + w / 2 + 6;
  const cy0 = y + 104;
  const s = 0.42;
  ctx.strokeStyle = '#b3462a';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  LOOP.forEach((q, i) => {
    const px = cx0 + (q[0] - (minLoopX + maxLoopX) / 2) * s;
    const py = cy0 + (q[1] - lowest + 14) * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // the reference leg, live at the current crank angle
  const theta = 2 * Math.PI * STRIDES * p;
  const pose = solve(theta);
  const W2 = (q) => [cx0 - 46 + q[0] * s, cy0 - 48 + q[1] * s];
  ctx.strokeStyle = 'rgba(51, 41, 28, 0.75)';
  ctx.lineWidth = 1.3;
  const pairs = [
    [[0, 0], pose.S],
    [pose.S, pose.J1],
    [M2_OFFSET, pose.J1],
    [pose.J1, pose.J2],
    [M2_OFFSET, pose.J2],
    [pose.J2, pose.T1],
    [pose.J1, pose.T1],
    [[0, 0], pose.T2],
    [pose.T1, pose.T2],
    [pose.T1, pose.foot],
    [pose.T2, pose.foot],
  ];
  for (const [a, b] of pairs) {
    const pa = W2(a);
    const pb = W2(b);
    ctx.beginPath();
    ctx.moveTo(pa[0], pa[1]);
    ctx.lineTo(pb[0], pb[1]);
    ctx.stroke();
  }
  const crankDot = W2(pose.S);
  ctx.fillStyle = '#b3462a';
  ctx.beginPath();
  ctx.arc(crankDot[0], crankDot[1], 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241f19';
  ctx.beginPath();
  ctx.arc(W2(pose.foot)[0], W2(pose.foot)[1], 3, 0, Math.PI * 2);
  ctx.fill();

  const deg = Math.round((theta / (Math.PI * 2)) * 360) % 360;
  ctx.fillStyle = '#6b6156';
  ctx.fillText(`crank ${String(deg).padStart(3, '0')}° · 11 bars`, x + 14, y + h - 12);
}

function draw() {
  const p = Math.max(0, Math.min(1, progress));

  // sky and sea
  const sky = ctx.createLinearGradient(0, 0, 0, 322);
  sky.addColorStop(0, '#ccdce2');
  sky.addColorStop(1, '#eef0ea');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, REF_W, 322);
  ctx.fillStyle = '#aec6c2';
  ctx.fillRect(0, 306, REF_W, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillRect(0, 306, REF_W, 3);

  // sand
  const sand = ctx.createLinearGradient(0, 318, 0, REF_H);
  sand.addColorStop(0, '#e3d0a2');
  sand.addColorStop(1, '#cdb183');
  ctx.fillStyle = sand;
  ctx.fillRect(0, 320, REF_W, REF_H - 320);
  // dune ridge shadows
  ctx.strokeStyle = 'rgba(120, 92, 50, 0.18)';
  ctx.lineWidth = 3;
  for (const [dy, amp] of [[392, 26], [470, 40], [560, 60]]) {
    ctx.beginPath();
    for (let x = 0; x <= REF_W; x += 24) {
      const y = dy + Math.sin(x * 0.012 + dy) * amp * 0.18;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (speckle) ctx.drawImage(speckle, 0, 320);

  drawInset(p);
  drawPrints(p);
  drawWalker(p);
}

function frame() {
  if (progress >= 0) {
    draw();
    const shown = Math.round(progress * 100);
    if (shown !== lastShown) {
      lastShown = shown;
      readout.textContent = String(shown).padStart(3, '0');
      fill.style.transform = `scaleX(${progress})`;
    }
  }
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', () => {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  progress = range > 0 ? window.scrollY / range : 0;
}, { passive: true });

function resize() {
  const W = Math.max(1, window.innerWidth);
  const H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  const unit = Math.min(W / REF_W, H / REF_H);
  const ox = (W - REF_W * unit) / 2;
  const oy = (H - REF_H * unit) / 2;
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * ox, DPR * oy);
}

window.addEventListener('resize', resize);
makeSpeckle();
resize();
window.dispatchEvent(new Event('scroll'));
frame();
