/**
 * Antikythera front face. A bronze instrument with a zodiac bezel, a sun pointer and a moon
 * pointer geared at the sidereal ratio (13.37 : 1), a Metonic spiral sub-dial creeping once
 * per nineteen years, and a lunar-phase window driven by the sun–moon differential. Four
 * toothed gears mesh below the pointer hub and counter-rotate at exact tooth ratios; mesh
 * phases are solved so a tooth of one wheel always lands in a gap of its neighbour. The dial
 * face is engraved once per resize into an offscreen; every frame is blits, transforms and
 * text — a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SUN_YEAR = 14;      // seconds per solar revolution = one year on the readout
const LUNA_RATIO = 13.37; // sidereal months per year: the moon pointer laps the sun
const RING = { cx: 0.64, cy: 0.5, r: 0.36 }; // dial center/radius as viewport fractions
const GEARS = [
  { x: -20, y: 35, r: 88, N: 50 }, // the great year wheel, one turn per year
  { x: 0, y: 0, r: 64, N: 36 },    // positions filled in from the mesh directions below
  { x: 0, y: 0, r: 44, N: 24 },
  { x: 0, y: 0, r: 26, N: 15 },
];
const MESH_DIR = [-120, -15, 60]; // degrees from gear k to gear k+1
const SUBDIAL = { x: -150, y: 118, r: 62 }; // Metonic spiral, offset from dial center
const WINDOW = { x: 130, y: -88, r: 30 };  // lunar phase window, offset from dial center
const ZODIAC = ['ARIES', 'TAURUS', 'GEMINI', 'CANCER', 'LEO', 'VIRGO', 'LIBRA', 'SCORPIO', 'SAGITTARIUS', 'CAPRICORNUS', 'AQUARIUS', 'PISCES'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TAU = Math.PI * 2;
const OMEGA = TAU / SUN_YEAR;
const mod = (x, m) => ((x % m) + m) % m;

let W = 1;
let H = 1;
let U = 1;
let cx = 0;
let cy = 0;
let R = 10;
let faceC = null;
let spiral = null;
let gearPaths = [];
let gearGrads = [];

function roman(n) {
  n = Math.max(1, Math.floor(n));
  const tab = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of tab) {
    while (n >= v) {
      s += r;
      n -= v;
    }
  }
  return s;
}

// Lay the gear chain out along the mesh directions, then solve mesh phases so that a tooth
// of one wheel always lands in a gap of its neighbour across the line of centers:
// thetaNext = phase - (Nprev/N) * thetaPrev, with
// phase = phi + PI + PI/N + (Nprev/N) * phi.
function buildGears() {
  for (let i = 1; i < GEARS.length; i++) {
    const prev = GEARS[i - 1];
    const a = (MESH_DIR[i - 1] * Math.PI) / 180;
    GEARS[i].x = prev.x + Math.cos(a) * (prev.r + GEARS[i].r);
    GEARS[i].y = prev.y + Math.sin(a) * (prev.r + GEARS[i].r);
  }
  for (let i = 0; i < GEARS.length; i++) {
    const g = GEARS[i];
    if (i > 0) {
      const prev = GEARS[i - 1];
      const phi = Math.atan2(g.y - prev.y, g.x - prev.x);
      g.phase = phi + Math.PI + Math.PI / g.N + (prev.N / g.N) * phi;
    } else {
      g.phase = 0;
    }
    // Toothed rim as a Path2D in local coordinates.
    const path = new Path2D();
    const pitch = TAU / g.N;
    const m = g.r * 0.075;
    const ri = g.r - m * 0.6;
    const ro = g.r + m;
    const tw = pitch * 0.4;
    const bw = pitch * 0.62;
    for (let k = 0; k < g.N; k++) {
      const A = k * pitch;
      const pts = [
        [ri, A - bw / 2],
        [ro, A - tw / 2],
        [ro, A + tw / 2],
        [ri, A + bw / 2],
        [ri, A + pitch - bw / 2],
      ];
      for (let j = 0; j < pts.length; j++) {
        const px = Math.cos(pts[j][1]) * pts[j][0];
        const py = Math.sin(pts[j][1]) * pts[j][0];
        if (k === 0 && j === 0) path.moveTo(px, py);
        else path.lineTo(px, py);
      }
    }
    path.closePath();
    gearPaths.push(path);
    const grad = ctx.createRadialGradient(-g.r * 0.35, -g.r * 0.35, g.r * 0.15, 0, 0, g.r * 1.15);
    grad.addColorStop(0, '#a8853e');
    grad.addColorStop(0.55, '#7c6027');
    grad.addColorStop(1, '#4a3a18');
    gearGrads.push(grad);
  }
}

// Engrave the static face once: wall, plate, bezel, graduations, zodiac names, patina, screws.
function renderFace() {
  faceC = document.createElement('canvas');
  faceC.width = Math.round(W * DPR);
  faceC.height = Math.round(H * DPR);
  const p = faceC.getContext('2d');
  p.setTransform(DPR, 0, 0, DPR, 0, 0);

  p.fillStyle = '#16130e';
  p.fillRect(0, 0, W, H);
  const vig = p.createRadialGradient(cx, cy, R * 0.4, cx, cy, Math.max(W, H) * 0.85);
  vig.addColorStop(0, 'rgba(40, 32, 18, 0.35)');
  vig.addColorStop(1, 'rgba(6, 5, 3, 0.6)');
  p.fillStyle = vig;
  p.fillRect(0, 0, W, H);

  p.save();
  p.shadowColor = 'rgba(0, 0, 0, 0.6)';
  p.shadowBlur = 30 * U;
  p.shadowOffsetY = 14 * U;
  p.fillStyle = '#241d10';
  p.beginPath();
  p.arc(cx, cy, R * 1.13, 0, TAU);
  p.fill();
  p.restore();

  const face = p.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R * 1.1);
  face.addColorStop(0, '#3d3018');
  face.addColorStop(0.8, '#2c2212');
  face.addColorStop(1, '#1f180c');
  p.fillStyle = face;
  p.beginPath();
  p.arc(cx, cy, R * 1.08, 0, TAU);
  p.fill();

  p.strokeStyle = 'rgba(205, 185, 138, 0.28)';
  p.lineWidth = 1;
  p.beginPath();
  p.arc(cx, cy, R * 0.965, 0, TAU);
  p.stroke();
  p.beginPath();
  p.arc(cx, cy, R * 1.085, 0, TAU);
  p.stroke();
  p.strokeStyle = 'rgba(180, 155, 100, 0.4)';
  for (let d = 0; d < 360; d += 2) {
    const a = (d * Math.PI) / 180 - Math.PI / 2;
    const r0 = R * 0.985;
    const r1 = R * (d % 30 === 0 ? 1.06 : d % 10 === 0 ? 1.035 : 1.015);
    p.lineWidth = d % 10 === 0 ? 1.6 : 1;
    p.beginPath();
    p.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    p.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    p.stroke();
  }
  p.textAlign = 'center';
  p.textBaseline = 'middle';
  p.font = `500 ${Math.round(10.5 * U)}px "Inter Var"`;
  p.fillStyle = '#a08c5e';
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 * Math.PI) / 180 - Math.PI / 2;
    p.save();
    p.translate(cx, cy);
    p.rotate(a + Math.PI / 2);
    p.letterSpacing = `${(1.5 * U).toFixed(1)}px`;
    p.fillText(ZODIAC[i], 0, -R * 0.895);
    p.restore();
  }
  p.letterSpacing = '0px';

  p.strokeStyle = 'rgba(160, 140, 94, 0.22)';
  for (const rf of [0.32, 0.55, 0.78]) {
    p.beginPath();
    p.arc(cx, cy, R * rf, 0, TAU);
    p.stroke();
  }

  let seed = 21;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 900; i++) {
    const a = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * R * 1.1;
    p.fillStyle = rnd() > 0.5
      ? `rgba(24, 34, 20, ${0.04 + rnd() * 0.08})`
      : `rgba(90, 70, 30, ${0.04 + rnd() * 0.08})`;
    p.beginPath();
    p.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.5 + rnd() * 2.4, 0, TAU);
    p.fill();
  }

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    const sx = cx + Math.cos(a) * R * 1.055;
    const sy = cy + Math.sin(a) * R * 1.055;
    p.fillStyle = '#c9a75c';
    p.beginPath();
    p.arc(sx, sy, 5.5 * U, 0, TAU);
    p.fill();
    p.strokeStyle = '#5a4519';
    p.lineWidth = 1.6;
    p.beginPath();
    p.moveTo(sx - 3.6 * U, sy);
    p.lineTo(sx + 3.6 * U, sy);
    p.stroke();
  }
}

function buildSpiral() {
  spiral = new Path2D();
  const turns = 4.5;
  const rMin = 7 * U;
  const rMax = SUBDIAL.r * 0.84 * U;
  const steps = Math.ceil(turns * TAU * 8);
  for (let i = 0; i <= steps; i++) {
    const th = (i / steps) * turns * TAU;
    const rr = rMin + (rMax - rMin) * (i / steps);
    if (i === 0) spiral.moveTo(Math.cos(th) * rr, Math.sin(th) * rr);
    else spiral.lineTo(Math.cos(th) * rr, Math.sin(th) * rr);
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));
  cx = W * RING.cx;
  cy = H * RING.cy;
  R = Math.min(W, H) * RING.r;
  gearPaths = [];
  gearGrads = [];
  buildGears();
  buildSpiral();
  renderFace();
}

function drawGear(i, theta) {
  const g = GEARS[i];
  ctx.save();
  ctx.translate(cx + g.x * U, cy + g.y * U);
  ctx.rotate(theta);
  ctx.fillStyle = gearGrads[i];
  ctx.fill(gearPaths[i]);
  ctx.strokeStyle = 'rgba(30, 22, 8, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke(gearPaths[i]);
  ctx.strokeStyle = 'rgba(38, 28, 10, 0.9)';
  ctx.lineWidth = g.r * 0.15;
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * g.r * 0.26, Math.sin(a) * g.r * 0.26);
    ctx.lineTo(Math.cos(a) * g.r * 0.78, Math.sin(a) * g.r * 0.78);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#2c2210';
  ctx.beginPath();
  ctx.arc(0, 0, g.r * 0.24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d9b96c';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * g.r * 0.15, Math.sin(a) * g.r * 0.15, 2 * U, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawPointer(a, len, color, kind) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 6 * U;
  ctx.shadowOffsetY = 3 * U;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(len, 0);
  ctx.lineTo(len * 0.18, 6.5 * U);
  ctx.lineTo(-len * 0.14, 9 * U);
  ctx.lineTo(-len * 0.14, -9 * U);
  ctx.lineTo(len * 0.18, -6.5 * U);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (kind === 'sun') {
    ctx.strokeStyle = '#5a4519';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(len * 0.82, 0, 9 * U, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#5a4519';
    ctx.beginPath();
    ctx.arc(len * 0.82, 0, 2.4 * U, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath();
    ctx.arc(len * 0.82, 0, 8 * U, 0, TAU);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(len * 0.82 + 3 * U, 0, 6.5 * U, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function render(now) {
  const t = now / 1000;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(faceC, 0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8a744e';
  ctx.font = `500 ${Math.round(11 * U)}px "Inter Var"`;
  ctx.letterSpacing = `${(3 * U).toFixed(1)}px`;
  ctx.fillText('MECHANISM · FRONT FACE', cx, Math.max(22, cy - R * 1.24));
  ctx.letterSpacing = '0px';

  // Meshing gear train: thetas chain through the solved mesh phases.
  const thetas = [];
  for (let i = 0; i < GEARS.length; i++) {
    if (i === 0) {
      thetas[0] = OMEGA * t;
    } else {
      const prev = GEARS[i - 1];
      const phi = Math.atan2(GEARS[i].y - prev.y, GEARS[i].x - prev.x);
      thetas[i] = GEARS[i].phase - (prev.N / GEARS[i].N) * thetas[i - 1];
    }
    drawGear(i, thetas[i]);
  }

  // Metonic spiral sub-dial.
  const sx = cx + SUBDIAL.x * U;
  const sy = cy + SUBDIAL.y * U;
  const sr = SUBDIAL.r * U;
  ctx.fillStyle = '#211a0e';
  ctx.beginPath();
  ctx.arc(sx, sy, sr + 6 * U, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(205, 185, 138, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(sx, sy, sr + 6 * U, 0, TAU);
  ctx.stroke();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = 'rgba(160, 140, 94, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke(spiral);
  const mTheta = (OMEGA * t) / 19 + 1.2;
  ctx.strokeStyle = '#d9b96c';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(mTheta) * sr * 0.8, Math.sin(mTheta) * sr * 0.8);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#a08c5e';
  ctx.font = `600 ${Math.round(8.5 * U)}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.fillText('METON · 19 YEARS', 0, sr - 8 * U);
  ctx.restore();

  // Lunar phase window: lit shape bounded by a semicircle and a cosine terminator.
  const wx = cx + WINDOW.x * U;
  const wy = cy + WINDOW.y * U;
  const wr = WINDOW.r * U;
  ctx.fillStyle = '#1c1a28';
  ctx.beginPath();
  ctx.arc(wx, wy, wr, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(230, 228, 240, 0.8)';
  for (let k = 0; k < 5; k++) {
    const a = k * 2.3 + 0.6;
    const rr = wr * (0.45 + (0.04 * ((k * 37) % 10)));
    ctx.fillRect(wx + Math.cos(a) * rr - 1, wy + Math.sin(a) * rr - 1, 2, 2);
  }
  const phase = mod((LUNA_RATIO - 1) * (t / SUN_YEAR) + 0.15, 1);
  const kk = Math.cos(TAU * phase);
  const mirror = phase > 0.5 ? -1 : 1;
  ctx.fillStyle = '#e8e4d8';
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const a = -Math.PI / 2 + (i / 20) * Math.PI;
    const px = wx + Math.cos(a) * wr;
    const py = wy + Math.sin(a) * wr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = 20; i >= 0; i--) {
    const a = -Math.PI / 2 + (i / 20) * Math.PI;
    ctx.lineTo(wx + mirror * kk * Math.cos(a) * wr, wy + Math.sin(a) * wr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c9a75c';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.arc(wx, wy, wr + 2 * U, 0, TAU);
  ctx.stroke();

  // Sun and moon pointers over the train.
  drawPointer(OMEGA * t + 3.6, R * 0.84, '#d9b96c', 'sun');
  drawPointer(LUNA_RATIO * OMEGA * t + 0.7, R * 0.6, '#cfd6de', 'moon');

  // Pointer hub.
  ctx.fillStyle = '#6b5423';
  ctx.beginPath();
  ctx.arc(cx, cy, 30 * U, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2c2210';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1f180c';
  ctx.beginPath();
  ctx.arc(cx, cy, 10 * U, 0, TAU);
  ctx.fill();

  // Readout.
  const year = Math.floor(t / SUN_YEAR) + 1;
  const day = Math.floor(mod(t / SUN_YEAR, 1) * 365) + 1;
  const luna = Math.floor(mod((t * LUNA_RATIO) / SUN_YEAR, 13)) + 1;
  ctx.fillStyle = '#cdb98a';
  ctx.font = `500 ${Math.round(13 * U)}px "Inter Var"`;
  ctx.letterSpacing = `${(3 * U).toFixed(1)}px`;
  ctx.fillText(`ANNVS ${roman(Math.min(year, 3999))} · DIES ${roman(day)} · LUNA ${roman(luna)}`, cx, Math.min(H - 14, cy + R * 1.28));
  ctx.letterSpacing = '0px';
}

async function init() {
  await Promise.all([
    document.fonts.load('500 14px "Inter Var"'),
    document.fonts.load('600 12px "Inter Var"'),
    document.fonts.load('300 40px "Mona Sans Var"'),
  ]);
  layout();
  render(performance.now());
  requestAnimationFrame(frame);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
init();
