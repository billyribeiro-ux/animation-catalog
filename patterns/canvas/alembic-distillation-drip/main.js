/**
 * Copper alembic distillation. A low flame heats the pot, vapour beads climb the swan
 * neck, condense as beads studding the worm, and the first clear drips fall on a steady
 * cadence into a graduated receiver. Every frame is a pure function of the clock t.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEAT_T = 2.2; // seconds the flame takes to bring the pot to temperature
const BEAD0 = 0.8; // seconds before the first vapour bead leaves the head
const BEAD_GAP = 0.33; // seconds between vapour beads
const TRAVEL = 1.3; // seconds a bead takes to climb the swan neck
const WORM0 = 2.1; // seconds before the worm starts beading
const WORM_GAP = 0.045; // seconds between condensate beads studding the worm
const DROP0 = 2.65; // seconds before the first drip starts forming
const DROP_CYCLE = 0.8; // seconds between drips
const GROW_T = 0.5; // seconds a drip hangs and grows
const FALL_T = 0.55; // seconds a drip takes to fall
const ML_PER_DROP = 3; // millilitres collected per drip
const DRAIN_AT = 6.95; // seconds when the run ends and the receiver swaps
const LOOP = 7.4; // seconds per loop
// -----------------------------------------------------------------------------------------------

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

const DROPS = [0, 1, 2, 3].map((k) => DROP0 + k * DROP_CYCLE);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Design space 1280x720.
const POT = { x: 795, y: 458, rx: 150, ry: 106 };
const DOME = { x: 795, y: 344, rx: 96, ry: 34 };
const COIL = { x: 1035, y0: 372, gap: 38, rx: 52, ry: 15, loops: 5 };
const TICK_PX = 3.76; // px per mL in the receiver
const NECK = [
  { x: 806, y: 306 }, { x: 842, y: 266 }, { x: 905, y: 247 },
  { x: 972, y: 262 }, { x: 1014, y: 308 }, { x: 1033, y: 352 },
];

let view = { w: 1280, h: 720, s: 1, ox: 0, oy: 0 };
let fontsReady = false;
let t0 = -1;

let seed = 23;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// hammered-copper dents on the pot
const DENTS = [];
for (let i = 0; i < 26; i++) {
  const a = rnd() * Math.PI * 2;
  const r = Math.sqrt(rnd()) * 0.85;
  DENTS.push({
    x: POT.x + Math.cos(a) * POT.rx * r * 0.9,
    y: POT.y + Math.sin(a) * POT.ry * r * 0.9,
    rx: 6 + rnd() * 9, ry: 4 + rnd() * 6, rot: a,
    light: i % 4 === 0,
  });
}
// condensate slots along the worm, top to tail
const WORM_SLOTS = [];
for (let k = 0; k < 30; k++) {
  const loop = Math.floor(k / 6);
  const a = 0.5 + (k % 6) * 0.42;
  WORM_SLOTS.push({
    x: COIL.x + COIL.rx * 0.96 * Math.cos(a),
    y: COIL.y0 + loop * COIL.gap + COIL.ry * 0.9 * Math.sin(a),
    r: 5.2 + rnd() * 2.6,
    at: WORM0 + k * WORM_GAP,
  });
}
// samples of the worm tail (the spout), for the runner bead
const TAIL_PTS = [];
{
  const p0 = { x: COIL.x, y: COIL.y0 + (COIL.loops - 1) * COIL.gap + COIL.ry };
  const c1 = { x: 1012, y: 558 };
  const c2 = { x: 990, y: 572 };
  const p3 = { x: 976, y: 588 };
  for (let i = 0; i <= 36; i++) {
    const u = i / 36;
    const v = 1 - u;
    TAIL_PTS.push({
      x: v * v * v * p0.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * p3.x,
      y: v * v * v * p0.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * p3.y,
    });
  }
}

// Catmull-Rom through NECK, for the neck stroke and the vapour bead path
function crPoint(p0, p1, p2, p3, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
  };
}
const NECK_PTS = [];
for (let i = 0; i < 90; i++) {
  const tt = (i / 89) * (NECK.length - 1);
  const seg = Math.min(NECK.length - 2, Math.floor(tt));
  const u = tt - seg;
  NECK_PTS.push(crPoint(NECK[Math.max(0, seg - 1)], NECK[seg], NECK[seg + 1], NECK[Math.min(NECK.length - 1, seg + 2)], u));
}
const neckPath = new Path2D();
neckPath.moveTo(NECK_PTS[0].x, NECK_PTS[0].y);
for (const p of NECK_PTS) neckPath.lineTo(p.x, p.y);

const gradCopper = ctx.createLinearGradient(645, 0, 945, 0);
gradCopper.addColorStop(0, '#6b3d1c');
gradCopper.addColorStop(0.28, '#a8622c');
gradCopper.addColorStop(0.55, '#d68f49');
gradCopper.addColorStop(0.8, '#a55f28');
gradCopper.addColorStop(1, '#7a4520');
const gradFire = ctx.createRadialGradient(795, 630, 10, 795, 630, 155);
gradFire.addColorStop(0, 'rgba(255,130,45,0.4)');
gradFire.addColorStop(1, 'rgba(255,130,45,0)');
const gradPotGlow = ctx.createRadialGradient(795, 560, 10, 795, 560, 145);
gradPotGlow.addColorStop(0, 'rgba(255,120,40,0.3)');
gradPotGlow.addColorStop(1, 'rgba(255,120,40,0)');

function layout() {
  const w = Math.max(320, hero.clientWidth);
  const h = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = Math.min(w / 1280, h / 720);
  view = { w, h, s, ox: (w - 1280 * s) / 2, oy: (h - 720 * s) / 2 };
}

// --- run state, all derived from t ------------------------------------------------------------

// flame life: rises with the run, dies back as the first spirit comes off, breathes
// again before the loop wraps so the restart is seamless
function heatAt(t) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  let h = 0.7 + 0.3 * clamp(tt / HEAT_T);
  if (tt > 3.4) h *= 1 - 0.62 * easeIO(clamp((tt - 3.4) / 0.8));
  if (tt > 6.9) h = lerp(h, 0.7, easeIO(clamp((tt - 6.9) / 0.5)));
  return h;
}
const tempAt = (t) => Math.round(22 + 62 * clamp(t / HEAT_T));

function mLAt(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  let v = 0;
  for (const F of DROPS) if (t >= F + GROW_T + FALL_T) v += ML_PER_DROP;
  if (t >= DRAIN_AT) v *= 1 - easeIO((t - DRAIN_AT) / (LOOP - DRAIN_AT));
  return v;
}
const wormFade = (t) => 1 - clamp((t - (DRAIN_AT - 0.35)) / 0.5);
const beadFade = (t) => 1 - clamp((t - 6.6) / 0.7);

function collectMeters(t) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  let forming = -1;
  let falling = false;
  for (let k = 0; k < DROPS.length; k++) {
    const F = DROPS[k];
    if (tt >= F && tt < F + GROW_T + FALL_T) { forming = k; falling = tt >= F + GROW_T; }
  }
  return { forming, falling };
}

// --- drawing ----------------------------------------------------------------------------------

function drawPlinth(t) {
  ctx.beginPath();
  ctx.roundRect(640, 556, 310, 112, 6);
  ctx.fillStyle = '#3a2b22';
  ctx.fill();
  ctx.fillStyle = '#4c392b';
  ctx.fillRect(640, 556, 310, 9);
  ctx.strokeStyle = 'rgba(20,12,8,0.5)';
  ctx.lineWidth = 1.5;
  for (const y of [584, 612, 640]) {
    ctx.beginPath();
    ctx.moveTo(640, y);
    ctx.lineTo(950, y);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const x = 688 + i * 34 + ((i % 2) * 17);
    const y = y0ForRow(x);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 28);
    ctx.stroke();
  }
  function y0ForRow(x) { return x % 2 === 0 ? 556 : 584; }
  // firebox arch
  ctx.beginPath();
  ctx.roundRect(705, 596, 180, 64, [30, 30, 0, 0]);
  ctx.fillStyle = '#0d0906';
  ctx.fill();
  const heat = heatAt(t);
  ctx.save();
  ctx.globalAlpha = 0.5 + 0.5 * heat;
  ctx.fillStyle = gradFire;
  ctx.fillRect(640, 520, 320, 148);
  ctx.restore();
}

function drawFlames(t) {
  const heat = heatAt(t);
  ctx.save();
  ctx.globalAlpha = 0.75 + 0.25 * heat;
  ctx.fillStyle = gradPotGlow;
  ctx.fillRect(660, 470, 280, 130);
  ctx.restore();
  const tongues = [
    { x: 760, w: 34, h: 62, ph: 0 },
    { x: 795, w: 42, h: 78, ph: 1.7 },
    { x: 830, w: 34, h: 60, ph: 3.4 },
  ];
  const layers = [
    ['rgba(255,110,40,0.8)', 1],
    ['rgba(255,180,80,0.85)', 0.74],
    ['rgba(255,236,180,0.95)', 0.48],
  ];
  for (const tg of tongues) {
    const flick = 1 + Math.sin(t * 3.1 + tg.ph) * 0.12 + Math.sin(t * 7.3 + tg.ph * 2) * 0.06;
    const lean = Math.sin(t * 2.2 + tg.ph) * 8;
    for (const [col, L] of layers) {
      const H = tg.h * flick * heat * L;
      const w = tg.w * L;
      const tipX = tg.x + lean * L;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(tg.x - w / 2, 660);
      ctx.quadraticCurveTo(tg.x - w * 0.55, 660 - H * 0.45, tipX, 660 - H);
      ctx.quadraticCurveTo(tg.x + w * 0.55, 660 - H * 0.45, tg.x + w / 2, 660);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPot(tt) {
  ctx.beginPath();
  ctx.ellipse(POT.x, POT.y, POT.rx, POT.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = gradCopper;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,120,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const d of DENTS) {
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.rx, d.ry, d.rot, 0, Math.PI * 2);
    ctx.fillStyle = d.light ? 'rgba(255,205,150,0.10)' : 'rgba(58,30,12,0.16)';
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,220,170,0.13)';
  ctx.beginPath();
  ctx.roundRect(712, 385, 13, 150, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(742, 398, 7, 120, 4);
  ctx.fill();
  // dome, collar, knob
  ctx.beginPath();
  ctx.ellipse(DOME.x, DOME.y, DOME.rx, DOME.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = gradCopper;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,120,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(60,32,14,0.5)';
  ctx.fillRect(705, 350, 190, 13);
  ctx.beginPath();
  ctx.arc(795, 306, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#b8723a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,120,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // the copper cools a shade as the fire dies back
  const cool = (1 - heatAt(tt)) * 0.34;
  if (cool > 0.01) {
    ctx.fillStyle = `rgba(38,42,50,${cool.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(POT.x, POT.y, POT.rx, POT.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(DOME.x, DOME.y, DOME.rx, DOME.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNeck() {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a4f22';
  ctx.lineWidth = 20;
  ctx.stroke(neckPath);
  ctx.strokeStyle = '#b8723a';
  ctx.lineWidth = 15;
  ctx.stroke(neckPath);
  ctx.strokeStyle = 'rgba(240,190,120,0.5)';
  ctx.lineWidth = 5;
  ctx.stroke(neckPath);
}

function drawCoil() {
  ctx.lineCap = 'round';
  for (let i = 0; i < COIL.loops - 1; i++) {
    const y = COIL.y0 + i * COIL.gap;
    ctx.strokeStyle = '#8a4f22';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(COIL.x + COIL.rx - 2, y);
    ctx.lineTo(COIL.x + COIL.rx - 2, y + COIL.gap);
    ctx.stroke();
  }
  for (let i = 0; i < COIL.loops; i++) {
    const y = COIL.y0 + i * COIL.gap;
    ctx.strokeStyle = '#5a3213';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(COIL.x, y, COIL.rx, COIL.ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c07a3a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(COIL.x, y, COIL.rx, COIL.ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(250,200,140,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(COIL.x, y, COIL.rx * 0.8, COIL.ry * 0.8, 0, Math.PI * 0.35, Math.PI * 0.75);
    ctx.stroke();
  }
  // tail to the drip point
  ctx.strokeStyle = '#7a4520';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(COIL.x, COIL.y0 + (COIL.loops - 1) * COIL.gap + COIL.ry);
  ctx.bezierCurveTo(1012, 558, 990, 572, 976, 588);
  ctx.stroke();
  ctx.strokeStyle = '#b8723a';
  ctx.lineWidth = 8;
  ctx.stroke();
}

function drawReceiver(t) {
  const mL = mLAt(t);
  const surf = 694 - mL * TICK_PX;
  // spirit
  if (mL > 0.05) {
    ctx.fillStyle = 'rgba(205,232,246,0.56)';
    ctx.fillRect(954, surf, 44, 694 - surf);
    ctx.strokeStyle = 'rgba(236,248,255,0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(954, surf);
    ctx.lineTo(998, surf);
    ctx.stroke();
  }
  // graduations
  ctx.strokeStyle = 'rgba(150,178,196,0.85)';
  ctx.fillStyle = 'rgba(150,178,196,0.9)';
  ctx.lineWidth = 1.5;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const mLv of [5, 10, 15, 20]) {
    const y = 694 - mLv * TICK_PX;
    ctx.beginPath();
    ctx.moveTo(954, y);
    ctx.lineTo(962, y);
    ctx.stroke();
    if (fontsReady) {
      ctx.font = '500 10px "Inter Var"';
      ctx.fillText(String(mLv), 966, y + 0.5);
    }
  }
  // glass
  ctx.strokeStyle = 'rgba(185,205,222,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(948, 600, 56, 100, 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(976, 600, 28, 5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(940, 700);
  ctx.lineTo(1012, 700);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,235,245,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(958, 610);
  ctx.lineTo(958, 690);
  ctx.stroke();
  return surf;
}

function drawDrops(t, surf) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  for (let k = 0; k < DROPS.length; k++) {
    const F = DROPS[k];
    if (tt < F || tt > F + GROW_T + FALL_T + 0.35) continue;
    if (tt < F + GROW_T) {
      const r = 9 * clamp((tt - F) / GROW_T);
      const cy = 590 + r;
      ctx.fillStyle = 'rgba(210,236,248,0.95)';
      ctx.beginPath();
      ctx.arc(976, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(245,252,255,0.9)';
      ctx.beginPath();
      ctx.arc(976 - r * 0.3, cy - r * 0.3, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (tt < F + GROW_T + FALL_T) {
      const q = (tt - F - GROW_T) / FALL_T;
      const y = lerp(598, surf, q);
      ctx.fillStyle = 'rgba(210,236,248,0.95)';
      ctx.beginPath();
      ctx.ellipse(976, y, 7, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(245,252,255,0.85)';
      ctx.beginPath();
      ctx.arc(973.8, y - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const q = (tt - F - GROW_T - FALL_T) / 0.35;
      ctx.strokeStyle = `rgba(215,240,250,${(0.8 * (1 - q)).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(976, surf, 4 + 30 * q, (4 + 30 * q) * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawWormBeads(t) {
  const fade = wormFade(t);
  if (fade <= 0.02) return;
  const tt = ((t % LOOP) + LOOP) % LOOP;
  for (const s of WORM_SLOTS) {
    if (tt < s.at) continue;
    const r = s.r * (0.65 + 0.35 * Math.min(1, (tt - s.at) / 0.8));
    ctx.fillStyle = `rgba(217,238,247,${(0.98 * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(30,52,62,${(0.55 * fade).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${(0.9 * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x - r * 0.3, s.y - r * 0.3, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVapourBeads(t) {
  const fade = beadFade(t) * clamp((t - 2.0) / 0.4); // beads only once the shimmer yields
  if (fade <= 0.02) return;
  const tt = ((t % LOOP) + LOOP) % LOOP;
  const first = Math.max(0, Math.ceil((tt - TRAVEL - BEAD0) / BEAD_GAP));
  const last = Math.floor((tt - BEAD0) / BEAD_GAP);
  for (let i = first; i <= last; i++) {
    const age = tt - (BEAD0 + i * BEAD_GAP);
    if (age < 0 || age > TRAVEL) continue;
    const q = age / TRAVEL;
    const idx = Math.min(NECK_PTS.length - 1, Math.round(q * (NECK_PTS.length - 1)));
    const p = NECK_PTS[idx];
    const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
    const alpha = Math.min(1, age / 0.15) * (1 - smooth((q - 0.8) / 0.2)) * fade;
    if (alpha <= 0.02) continue;
    ctx.fillStyle = `rgba(196,228,242,${(0.9 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(240,250,255,${(0.9 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

// wavy vapour rising through the swan neck while the pot still heats
function drawShimmer(tt) {
  const A = clamp((2.35 - tt) / 0.35) * clamp((tt - 0.15) / 0.45);
  if (A <= 0.02) return;
  const n = NECK_PTS.length - 1;
  ctx.lineCap = 'round';
  for (let w = 0; w < 4; w++) {
    const speed = 0.22 + w * 0.05;
    const ph = w * 0.37 + 0.2;
    const head = (tt * speed + ph) % 1;
    const span = 0.2;
    const segs = 9;
    for (let i = 0; i < segs; i++) {
      const sA = head - (span * i) / segs;
      const sB = sA - span / segs;
      if (sB <= 0.02) continue;
      const pa = NECK_PTS[Math.round(sA * n)];
      const pb = NECK_PTS[Math.round(sB * n)];
      const u = 1 - i / segs;
      const wigA = Math.sin(sA * 26 - tt * 6.5 + ph * 9) * 3;
      const wigB = Math.sin(sB * 26 - tt * 6.5 + ph * 9) * 3;
      const al = A * 0.34 * u * clamp(sB / 0.1);
      if (al <= 0.01) continue;
      ctx.strokeStyle = `rgba(213,236,246,${al.toFixed(3)})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(pa.x + wigA, pa.y + wigA * 0.4);
      ctx.lineTo(pb.x + wigB, pb.y + wigB * 0.4);
      ctx.stroke();
    }
  }
}

// a condensate bead running down the worm's tail toward the drip point
function drawTailRunner(tt) {
  const fade = Math.min(wormFade(tt), clamp((tt - 2.2) / 0.25));
  if (fade <= 0.02) return;
  const q = ((((tt - 2.2) / 0.85) % 1) + 1) % 1;
  const p = TAIL_PTS[Math.round(q * (TAIL_PTS.length - 1))];
  const r = 4.6;
  ctx.fillStyle = `rgba(217,238,247,${(0.98 * fade).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(30,52,62,${(0.55 * fade).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${(0.9 * fade).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawLabels(tt) {
  // each stage lights the label of the part doing the work
  const win = (a, b, f) => clamp((tt - a) / f) * clamp((b - tt) / f);
  const mix = (c1, c2, u) => c1.map((v, i) => Math.round(lerp(v, c2[i], u)));
  const items = [
    { bx: 612, by: 186, bw: 132, bh: 30, text: 'swan neck', tx: 868, ty: 252,
      hi: win(0.15, 2.2, 0.3), accent: [255, 201, 138], lit: [255, 219, 166] },
    { bx: 1104, by: 430, bw: 148, bh: 30, text: 'condensing worm', tx: 1086, ty: 451,
      hi: win(2.2, 3.3, 0.3), accent: [159, 216, 232], lit: [214, 238, 248] },
    { bx: 1078, by: 628, bw: 158, bh: 30, text: 'receiver · 25 mL', tx: 1006, ty: 648,
      hi: win(3.3, 6.9, 0.3), accent: [176, 226, 240], lit: [224, 244, 252] },
  ];
  for (const it of items) {
    const h = it.hi;
    const border = mix([190, 150, 100], it.accent, h);
    ctx.save();
    ctx.globalAlpha = 1 - 0.32 * (1 - h);
    if (h > 0.03) {
      ctx.shadowColor = `rgba(${it.accent.join(',')},${(0.7 * h).toFixed(3)})`;
      ctx.shadowBlur = 13 * h;
    }
    ctx.beginPath();
    ctx.roundRect(it.bx, it.by, it.bw, it.bh, 8);
    ctx.fillStyle = 'rgba(16,13,10,0.85)';
    ctx.fill();
    ctx.strokeStyle = `rgba(${border.join(',')},${(0.4 + 0.6 * h).toFixed(3)})`;
    ctx.lineWidth = 1 + 1.2 * h;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(${border.join(',')},${(0.45 + 0.4 * h).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    // the leader leaves by the edge nearest its part, so it never crosses the label's own text
    ctx.moveTo(it.tx < it.bx ? it.bx : it.bx + it.bw, it.by + it.bh / 2);
    ctx.lineTo(it.tx, it.ty);
    ctx.stroke();
    const dot = mix([232, 214, 186], it.accent, h);
    ctx.fillStyle = `rgb(${dot.join(',')})`;
    ctx.beginPath();
    ctx.arc(it.tx, it.ty, 2.6 + 1.4 * h, 0, Math.PI * 2);
    ctx.fill();
    const txt = mix([232, 220, 200], it.lit, h);
    ctx.fillStyle = `rgb(${txt.join(',')})`;
    ctx.font = '500 12.5px "Inter Var"';
    ctx.letterSpacing = '0.5px';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.text, it.bx + 12, it.by + it.bh / 2 + 1);
    ctx.letterSpacing = '0px';
    ctx.restore();
  }
}

function drawChip(t) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  const mL = mLAt(t);
  let c;
  if (tt < 2.2) {
    c = { tag: 'LOW FLAME', col: '#ffb14e', big: `POT ${tempAt(tt)}°C`, sub: tt > 0.8 ? 'heating the charge · vapour rising' : 'heating the charge' };
  } else if (tt < 3.3) {
    const n = clamp(Math.floor((tt - WORM0) / WORM_GAP) + 1, 0, 30);
    c = { tag: 'CONDENSING', col: '#9fd8e8', big: `${String(n).padStart(2, '0')} BEADS ON WORM`, sub: 'vapour giving up its spirit' };
  } else if (tt < DRAIN_AT - 0.05) {
    const m = collectMeters(tt);
    let sub = 'charge spent';
    if (m.forming >= 0) sub = `drip ${m.forming + 1} ${m.falling ? 'falling' : 'forming'}`;
    c = { tag: 'FIRST SPIRIT', col: '#bfe8f4', big: `COLLECTED ${String(Math.round(mL)).padStart(2, '0')} mL`, sub };
  } else {
    c = { tag: 'RUN COMPLETE', col: '#d8b078', big: `${String(Math.round(mL)).padStart(2, '0')} mL DRAWN OFF`, sub: 'swapping the receiver' };
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(46, 596, 324, 100, 12);
  ctx.fillStyle = 'rgba(14,11,8,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,150,100,0.38)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '3px';
  ctx.font = '600 12px "Inter Var"';
  ctx.fillStyle = c.col;
  ctx.fillText(c.tag, 68, 626);
  ctx.letterSpacing = '0.5px';
  ctx.font = '700 27px "Inter Var"';
  ctx.fillStyle = '#f2e9db';
  ctx.fillText(c.big, 68, 658);
  ctx.letterSpacing = '0px';
  ctx.font = '400 12.5px "Inter Var"';
  ctx.fillStyle = '#a2967f';
  ctx.fillText(c.sub, 68, 682);
  ctx.restore();
}

function draw(t) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  const g = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.42, view.w / 2, view.h / 2, Math.hypot(view.w, view.h) * 0.62);
  g.addColorStop(0, 'rgba(6,4,2,0)');
  g.addColorStop(1, 'rgba(6,4,2,0.5)');
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#12100d';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  drawPlinth(tt);
  drawFlames(tt);
  drawPot(tt);
  drawNeck();
  drawShimmer(tt);
  drawCoil();
  const surf = drawReceiver(tt);
  drawDrops(tt, surf);
  drawWormBeads(tt);
  drawTailRunner(tt);
  drawVapourBeads(tt);
  if (fontsReady) {
    drawLabels(tt);
    drawChip(tt);
  }
  ctx.restore();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  const t = t0 < 0 ? 0 : (now - t0) / 1000;
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Promise.all([
  document.fonts.load('600 16px "Inter Var"'),
  document.fonts.load('700 28px "Inter Var"'),
  document.fonts.load('400 16px "Inter Var"'),
]).then(() => {
  fontsReady = true;
  t0 = performance.now();
}).catch(() => {
  fontsReady = true;
  t0 = performance.now();
});
