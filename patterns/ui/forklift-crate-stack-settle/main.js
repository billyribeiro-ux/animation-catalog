/**
 * Bay 04 dock cam: a forklift builds a pick tower three crates high.
 *
 * The whole scene is a pure function of the page clock. A phase table drives the
 * forklift's body position and fork height, damped rings drive the settling wobble
 * each landing sends through the stack, and the console readouts are derived from
 * the same clock so they always agree with the drawing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAND = [1.32, 2.9, 4.38]; // seconds on the page clock when each crate lands
const OMEGA = 7.0;              // wobble frequency of the settling stack, rad/s
const DECAY = 1.7;              // how fast each jostle dies out
const RING = [                  // one jostle per landing: tilt in rad, slide in px
  { amp: 0.05, xamp: 6 },
  { amp: 0.07, xamp: 8 },
  { amp: 0.1, xamp: 11 },
];
const NEIGHBOUR = [1, 0.55, 0.3]; // how much of a jostle reaches the crates below
const HOLD_UNTIL = 9.3;         // seconds the settled tower holds before the fade
const LOOP = 9.8;               // total loop length; the tail fades to black
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const FLOOR_Y = 612;            // ground line everything stands on
const TOWER_X = 1005;           // tower pallet centre
const CRATE_W = 170;
const CRATE_H = 118;
const LEVEL_Y = [576, 458, 340]; // base height of each tower level
const STAGE_X = [590, 790];      // where crates 2 and 3 wait on the floor
const LIFT_AT = [2.24, 3.76];    // when a staged crate leaves the floor
const FORK_REACH = 132;          // carried crate centre ahead of the body

// Forklift pose keyframes: body x and fork tine height, seconds and design px.
const PHASES = [
  { t0: 0.0, t1: 1.05, bx: [180, 873], fy: [480, 480] },  // inbound with crate 1 high
  { t0: 1.05, t1: 1.32, bx: [873, 873], fy: [480, 576] }, // lower crate 1 onto the pallet
  { t0: 1.32, t1: 1.46, bx: [873, 873], fy: [576, 576] }, // hold while the stack settles
  { t0: 1.46, t1: 1.92, bx: [873, 310], fy: [576, 470] }, // reverse out, forks high
  { t0: 1.92, t1: 2.06, bx: [310, 310], fy: [470, 612] }, // drop the forks to floor level
  { t0: 2.06, t1: 2.24, bx: [310, 458], fy: [612, 612] }, // slide under crate 2
  { t0: 2.24, t1: 2.46, bx: [458, 458], fy: [612, 428] }, // lift
  { t0: 2.46, t1: 2.72, bx: [458, 873], fy: [428, 428] }, // carry to the tower
  { t0: 2.72, t1: 2.9, bx: [873, 873], fy: [428, 458] },  // place crate 2
  { t0: 2.9, t1: 3.02, bx: [873, 873], fy: [458, 458] },  // hold
  { t0: 3.02, t1: 3.44, bx: [873, 500], fy: [458, 470] }, // reverse out, forks high
  { t0: 3.44, t1: 3.58, bx: [500, 500], fy: [470, 612] }, // drop to floor level
  { t0: 3.58, t1: 3.76, bx: [500, 658], fy: [612, 612] }, // slide under crate 3
  { t0: 3.76, t1: 4.0, bx: [658, 658], fy: [612, 320] },  // lift to the top
  { t0: 4.0, t1: 4.2, bx: [658, 873], fy: [320, 320] },   // carry
  { t0: 4.2, t1: 4.38, bx: [873, 873], fy: [320, 340] },  // place crate 3
  { t0: 4.38, t1: 4.5, bx: [873, 873], fy: [340, 340] },  // hold
  { t0: 4.5, t1: 5.3, bx: [873, 620], fy: [340, 606] },   // reverse to the park spot
  { t0: 5.3, t1: 9.3, bx: [620, 620], fy: [606, 606] },   // parked; tower holds
];

const STATES = [
  [1.05, 'INBOUND · CRATE 1'],
  [1.32, 'PLACING · CRATE 1'],
  [2.06, 'STACK SETTLING'],
  [2.24, 'PICKING · CRATE 2'],
  [2.72, 'CARRYING · CRATE 2'],
  [2.9, 'PLACING · CRATE 2'],
  [3.44, 'STACK SETTLING'],
  [3.76, 'PICKING · CRATE 3'],
  [4.2, 'CARRYING · CRATE 3'],
  [4.38, 'PLACING · CRATE 3'],
  [6.2, 'TOWER SETTLING · 3 HIGH'],
  [Infinity, 'TOWER SETTLED · 3 HIGH'],
];

const CRATE_FACE = [
  ['#cfa971', '#b8905a'],
  ['#c9a26a', '#b18a55'],
  ['#d2ac74', '#bb935d'],
];
const DECK_BOARDS = ['#b18a55', '#a97e4e', '#b8925c', '#a2784a'];
const CODES = ['C-411', 'C-412', 'C-413'];
const INK = '#4a3418';

const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2);

// Forklift pose and signed travel (for the wheel spin) at time t.
function pose(tt) {
  let bx = PHASES[0].bx[0];
  let fy = PHASES[0].fy[0];
  let travel = 0;
  for (const p of PHASES) {
    if (tt <= p.t0) break;
    const k = Math.min(1, (tt - p.t0) / (p.t1 - p.t0));
    const e = easeInOut(k);
    const nx = p.bx[0] + (p.bx[1] - p.bx[0]) * e;
    const ny = p.fy[0] + (p.fy[1] - p.fy[0]) * e;
    travel += nx - bx;
    bx = nx;
    fy = ny;
    if (tt <= p.t1) break;
  }
  return { bx, fy, travel };
}

// Settling jostle: a pulse that leans out and rings down without ever sitting at
// zero, so a capture anywhere in the first second still shows the stack mid-jostle.
// Crate `level` feels its own landing and, weaker, later ones.
function stackOffset(level, t) {
  let ang = 0;
  let dx = 0;
  for (let k = level; k < RING.length; k++) {
    const dt = t - LAND[k];
    if (dt <= 0) continue;
    const s = NEIGHBOUR[k - level];
    const env = Math.exp(-DECAY * dt);
    ang += s * RING[k].amp * env * (0.6 - 0.4 * Math.cos(OMEGA * dt));
    dx += s * RING[k].xamp * env * (0.6 - 0.4 * Math.cos(OMEGA * dt + 1.1));
  }
  return { ang, dx };
}

function crateMode(i, t) {
  if (i === 0) return t < LAND[0] ? 'fork' : 'stack';
  if (i === 1) return t < 2.06 ? 'stage' : t < LAND[1] ? 'fork' : 'stack';
  return t < 3.58 ? 'stage' : t < LAND[2] ? 'fork' : 'stack';
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = {
  stack: document.querySelector('[data-stack]'),
  sway: document.querySelector('[data-sway]'),
  staging: document.querySelector('[data-staging]'),
  state: document.querySelector('[data-state]'),
};

let view = { w: 1, h: 1, dpr: 1, scale: 1, ox: 0, oy: 0 };

function resize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const scale = Math.min(w / DESIGN_W, h / DESIGN_H);
  view = { w, h, dpr, scale, ox: (w - DESIGN_W * scale) / 2, oy: (h - DESIGN_H * scale) / 2 };
}
resize();
window.addEventListener('resize', resize);

function render(t) {
  const { w, h, dpr, scale, ox, oy } = view;
  const p = pose(t);

  // Backdrop in device space so the frame edge never shows a seam.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#10151b');
  bg.addColorStop(1, '#141a21');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  drawWall();
  drawFloor();
  drawCamPanel(t);
  const swayTop = drawYard(t);
  drawForklift(p, t);
  drawDust(t);
  updateHud(t, swayTop);

  // Loop tail: fade to black, then the cycle starts over.
  if (t > HOLD_UNTIL) {
    const k = Math.min(1, (t - HOLD_UNTIL) / (LOOP - HOLD_UNTIL));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = k * k;
    ctx.fillStyle = '#10151b';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}

function drawWall() {
  const grad = ctx.createLinearGradient(0, 0, 0, 560);
  grad.addColorStop(0, '#121720');
  grad.addColorStop(1, '#1a212c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, DESIGN_W, 560);

  // Panel seams, kept right of the copy column.
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(560, 0);
  ctx.lineTo(560, 560);
  ctx.moveTo(790, 0);
  ctx.lineTo(790, 560);
  ctx.stroke();

  // Painted bay number on the wall, above the staging crates.
  ctx.fillStyle = 'rgba(233,240,246,0.055)';
  ctx.font = '800 96px "Mona Sans", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('BAY 04', 800, 300);

  // Hanging strip lights and their warm pools.
  for (const cx of [400, 940]) {
    const pool = ctx.createRadialGradient(cx, 320, 20, cx, 320, 360);
    pool.addColorStop(0, 'rgba(255,196,120,0.075)');
    pool.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(cx - 360, 0, 720, 560);
    ctx.fillStyle = '#0a0d11';
    ctx.beginPath();
    ctx.roundRect(cx - 74, 12, 148, 13, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,208,140,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, 27, 60, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloor() {
  const grad = ctx.createLinearGradient(0, 560, 0, 720);
  grad.addColorStop(0, '#2a323c');
  grad.addColorStop(0.5, '#20262e');
  grad.addColorStop(1, '#181d24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 560, DESIGN_W, 160);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 560, DESIGN_W, 2);

  for (const cx of [400, 940]) {
    ctx.fillStyle = 'rgba(255,200,130,0.05)';
    ctx.beginPath();
    ctx.ellipse(cx, 590, 250, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Travel lane.
  ctx.strokeStyle = 'rgba(232,185,60,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 18]);
  ctx.beginPath();
  ctx.moveTo(24, 634);
  ctx.lineTo(858, 634);
  ctx.stroke();
  ctx.setLineDash([]);

  // Keep-clear box around the tower.
  ctx.strokeStyle = 'rgba(232,185,60,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(882, 617, 256, 30);
  ctx.save();
  ctx.beginPath();
  ctx.rect(882, 617, 256, 30);
  ctx.clip();
  ctx.strokeStyle = 'rgba(232,185,60,0.28)';
  ctx.lineWidth = 5;
  for (let x = -30; x < 300; x += 22) {
    ctx.beginPath();
    ctx.moveTo(882 + x, 650);
    ctx.lineTo(882 + x + 34, 614);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCamPanel(t) {
  ctx.fillStyle = 'rgba(9,12,16,0.74)';
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(1016, 20, 234, 32, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9aa6b2';
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DOCK CAM 01 · BAY 04', 1032, 37);
  ctx.fillStyle = `rgba(255,83,64,${0.45 + 0.5 * (0.5 + 0.5 * Math.sin(t * 6))})`;
  ctx.beginPath();
  ctx.arc(1232, 36, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
}

function shadow(x, y, rx, ry, a) {
  ctx.fillStyle = `rgba(6,8,11,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Shadows, the two staged crates, the pallet and the placed tower. Returns the
// tilt of the highest placed crate for the sway readout.
function drawYard(t) {
  shadow(TOWER_X, 618, 132, 10, 0.3);
  for (let i = 0; i < 2; i++) {
    if (crateMode(i + 1, t) === 'stage') shadow(STAGE_X[i], 618, 104, 9, 0.28);
  }

  for (let i = 0; i < 2; i++) {
    if (crateMode(i + 1, t) === 'stage') drawCrate(STAGE_X[i], FLOOR_Y, 0, 0, 1, i + 1);
  }

  drawPallet(TOWER_X, LEVEL_Y[0]);

  let sway = 0;
  for (let level = 0; level < 3; level++) {
    if (t < LAND[level]) break;
    const off = stackOffset(level, t);
    const squash = 0.03 * Math.exp(-13 * (t - LAND[level]));
    drawCrate(TOWER_X, LEVEL_Y[level], off.ang, off.dx, 1 - squash, level);
    sway = off.ang;
  }
  return sway;
}

function drawPallet(cx, top) {
  const left = cx - 95;
  ctx.fillStyle = '#7c5a33';
  for (const sx of [-78, 0, 78]) ctx.fillRect(cx + sx - 8, top + 9, 16, 19);
  ctx.fillStyle = '#a97e4e';
  ctx.fillRect(left + 4, top + 28, 88, 8);
  ctx.fillRect(left + 98, top + 28, 88, 8);
  DECK_BOARDS.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(left + 4 + i * 47, top, 43, 9);
  });
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(left + 4, top + 9, 182, 3);
}

function drawCrate(x, baseY, ang, dx, scaleY, idx) {
  ctx.save();
  ctx.translate(x + dx, baseY);
  ctx.rotate(ang);
  ctx.scale(1 + (1 - scaleY) * 0.6, scaleY);
  const w = CRATE_W;
  const h = CRATE_H;
  const l = -w / 2;
  const tp = -h;

  const face = ctx.createLinearGradient(0, tp, 0, 0);
  face.addColorStop(0, CRATE_FACE[idx][0]);
  face.addColorStop(1, CRATE_FACE[idx][1]);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(l, tp, w, h, 4);
  ctx.fill();

  // Slat grooves.
  ctx.strokeStyle = 'rgba(58,40,18,0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(l + 10, tp + 42);
  ctx.lineTo(l + w - 10, tp + 42);
  ctx.moveTo(l + 10, tp + 82);
  ctx.lineTo(l + w - 10, tp + 82);
  ctx.stroke();

  // Frame boards.
  ctx.strokeStyle = '#6e522c';
  ctx.lineWidth = 7;
  ctx.strokeRect(l + 3.5, tp + 3.5, w - 7, h - 7);
  ctx.fillStyle = 'rgba(255,236,200,0.4)';
  ctx.fillRect(l + 8, tp + 7, w - 16, 2.5);

  // Corner brackets.
  ctx.fillStyle = '#3a3f45';
  for (const [cx2, cy2] of [[l + 3, tp + 3], [l + w - 15, tp + 3], [l + 3, -15], [l + w - 15, -15]]) {
    ctx.fillRect(cx2, cy2, 12, 12);
  }

  // Stencil code and this-side-up chevrons.
  ctx.fillStyle = INK;
  ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(CODES[idx], l + 22, -26);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    ctx.moveTo(l + w - 52 + k * 13, -30);
    ctx.lineTo(l + w - 45 + k * 13, -38);
    ctx.lineTo(l + w - 38 + k * 13, -30);
    ctx.stroke();
  }

  if (idx === 1) {
    ctx.fillStyle = '#e9e4d8';
    ctx.fillRect(l + w - 74, tp + 14, 48, 32);
    ctx.fillStyle = '#8a8577';
    ctx.fillRect(l + w - 68, tp + 20, 36, 3);
    ctx.fillRect(l + w - 68, tp + 27, 28, 3);
    ctx.fillRect(l + w - 68, tp + 34, 33, 3);
  } else if (idx === 2) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.save();
    ctx.translate(l + w - 50, tp + 30);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.restore();
    ctx.fillStyle = INK;
    ctx.fillRect(l + w - 53, tp + 27, 6, 6);
  }
  ctx.restore();
}

function wheel(cx, cy, r, angle) {
  ctx.fillStyle = '#171a1e';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2f35';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#c9531b';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a3512';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, 0);
  ctx.lineTo(r * 0.55, 0);
  ctx.stroke();
  ctx.restore();
}

function drawForklift(p, t) {
  const fy = p.fy - FLOOR_Y; // tine top relative to the floor line
  shadow(p.bx, FLOOR_Y + 6, 120, 10, 0.32);
  ctx.save();
  ctx.translate(p.bx, FLOOR_Y);

  wheel(-42, -30, 30, p.travel / 30);
  wheel(40, -26, 26, p.travel / 26);

  // Chassis, counterweight and skirt.
  ctx.fillStyle = '#c2530f';
  ctx.beginPath();
  ctx.roundRect(-80, -122, 24, 60, 5);
  ctx.fill();
  ctx.fillStyle = '#f4611c';
  ctx.beginPath();
  ctx.roundRect(-58, -128, 116, 66, 7);
  ctx.fill();
  ctx.fillStyle = '#a8430f';
  ctx.fillRect(-58, -72, 116, 10);
  ctx.strokeStyle = '#c94d12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const gx of [36, 44, 52]) {
    ctx.moveTo(gx, -118);
    ctx.lineTo(gx, -76);
  }
  ctx.stroke();
  ctx.fillStyle = '#2e343b';
  ctx.beginPath();
  ctx.roundRect(-22, -54, 32, 6, 3);
  ctx.fill();

  // Cab posts and roof.
  ctx.fillStyle = '#232a33';
  ctx.beginPath();
  ctx.roundRect(-66, -198, 7, 74, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-8, -198, 7, 74, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-74, -208, 80, 14, 5);
  ctx.fill();

  // Driver: torso, hi-vis band, arm, head with a hard hat.
  ctx.fillStyle = '#262e38';
  ctx.beginPath();
  ctx.roundRect(-48, -170, 30, 54, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(215,224,74,0.9)';
  ctx.fillRect(-48, -152, 30, 9);
  ctx.strokeStyle = '#262e38';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, -156);
  ctx.lineTo(-2, -140);
  ctx.stroke();
  ctx.fillStyle = '#b98a6b';
  ctx.beginPath();
  ctx.arc(-30, -172, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b93c';
  ctx.beginPath();
  ctx.arc(-30, -174, 12, Math.PI, 2 * Math.PI);
  ctx.fill();
  ctx.fillRect(-44, -176, 28, 4);

  // Beacon.
  const pulse = 0.35 + 0.3 * Math.sin(t * 9);
  ctx.fillStyle = `rgba(255,176,32,${0.2 + 0.35 * pulse})`;
  ctx.beginPath();
  ctx.arc(-38, -214, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb020';
  ctx.beginPath();
  ctx.arc(-38, -208, 7, Math.PI, 2 * Math.PI);
  ctx.fill();

  // Mast outer rails and crossbars.
  ctx.fillStyle = '#3a4149';
  ctx.fillRect(58, -225, 9, 219);
  ctx.fillRect(78, -225, 9, 219);
  ctx.fillStyle = '#4d565f';
  ctx.fillRect(58, -225, 2.5, 219);
  ctx.fillRect(78, -225, 2.5, 219);
  ctx.fillStyle = '#2e343b';
  ctx.fillRect(58, -172, 29, 6);
  ctx.fillRect(58, -104, 29, 6);

  // Telescoping inner rail.
  const railA = fy + 8;
  const railTop = Math.min(railA, -140);
  const railBot = Math.max(railA, -140);
  ctx.fillStyle = '#59626c';
  ctx.fillRect(64, railTop, 10, railBot - railTop);
  ctx.fillStyle = '#6a737d';
  ctx.fillRect(67, railTop, 2, railBot - railTop);

  // Lift chain (only while the carriage hangs below the mast head).
  ctx.strokeStyle = '#22272e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, -223);
  ctx.lineTo(84, Math.max(fy + 6, -223));
  ctx.stroke();

  // Hydraulic ram.
  ctx.strokeStyle = '#454d56';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(40, -108);
  ctx.lineTo(66, Math.max(fy + 34, -222));
  ctx.stroke();
  ctx.strokeStyle = '#6a737d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, -108);
  ctx.lineTo(66, Math.max(fy + 34, -222));
  ctx.stroke();

  // Carriage and tines.
  ctx.fillStyle = '#2e343b';
  ctx.fillRect(76, fy + 6, 16, 34);
  ctx.fillStyle = '#242a31';
  ctx.fillRect(90, fy, 88, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(90, fy, 88, 1.5);

  ctx.restore();
}

// Tan dust kicked up where each crate lands.
function drawDust(t) {
  for (let k = 0; k < LAND.length; k++) {
    const dt = t - LAND[k];
    if (dt <= 0 || dt >= 1.15) continue;
    const e = 1 - (1 - dt / 1.15) ** 2;
    for (let j = 0; j < 8; j++) {
      const dir = j % 2 === 0 ? -1 : 1;
      const spread = 30 + e * (40 + (j % 3) * 14);
      const x = TOWER_X + dir * spread * (0.72 + (j % 4) * 0.16);
      const y = LEVEL_Y[k] - 4 - e * (12 + (j % 3) * 10);
      const r = (4 + (j % 3) * 2.6) * (0.7 + e * 1.1);
      ctx.fillStyle = `rgba(207,196,174,${0.32 * (1 - dt / 1.15)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function stateLabel(t) {
  for (const [until, label] of STATES) if (t < until) return label;
  return STATES[STATES.length - 1][1];
}

function updateHud(t, swayRad) {
  const landed = LAND.filter((x) => t >= x).length;
  hud.stack.textContent = `${landed} / 3`;
  hud.sway.textContent = `${((Math.abs(swayRad) * 180) / Math.PI).toFixed(1)}°`;
  hud.staging.textContent = String((t < LIFT_AT[0] ? 1 : 0) + (t < LIFT_AT[1] ? 1 : 0));
  hud.state.textContent = stateLabel(t);
}

let clock0 = null;
function frame(now) {
  if (clock0 === null) clock0 = now;
  const t = ((now - clock0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
