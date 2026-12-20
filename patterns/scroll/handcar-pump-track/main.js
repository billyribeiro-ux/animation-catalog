/**
 * Handcar run. The camera holds on a railway handcar while scroll drives the world past it:
 * the pump lever see-saws with the crew leaning into the stroke, wheels spin with singing
 * spark marks, speed streaks and dust fly, telegraph poles and mileposts count the miles, and
 * the run ends coasting to a stop past the Mile 2 board with one crew mopping his brow.
 * Every frame is a pure function of scroll progress; the milepost chip is derived from the
 * same travel value the drawing uses, so they always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620;          // scroll track length, in viewports
const TRAVEL_PX = 2600;        // world travel in pixels across the full scroll
const MILES = 2;               // miles covered across the same span
const PUMP_START = 0.06;       // scroll progress the pumping starts
const PUMP_FULL = 0.22;        // scroll progress the stroke reaches full swing
const PUMP_END = 0.72;         // scroll progress the pumping fades out from
const PUMP_DONE = 0.90;        // scroll progress the lever rests level again
const PUMP_SWINGS = 0.85;      // lever see-saw cycles over the pumping span
const PUMP_TILT = 0.30;        // radians of the lever at the full stroke
const MOP_AT = [0.90, 0.97];   // the rear crew lifts his cloth to his brow over this span
const POLES = [300, 720, 1140, 1560, 1980, 2400, 2820, 3240];
const MILEPOSTS = [
  { mile: 0, wx: 505 },
  { mile: 1, wx: 1805 },
  { mile: 2, wx: 3105 },
];
// -----------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const RAIL_Y = 598;
const CAR = {
  deckX0: 566, deckX1: 1034, deckY: 448, deckH: 18,
  wheelR: 27, wheelY: 571, pivot: { x: 800, y: 368 }, barHalf: 172,
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// a cheap deterministic hash for scatter dots
const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipMile = document.querySelector('[data-mile]');
const chipStatus = document.querySelector('[data-status]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const view = { s: 1, tx: 0, ty: 0, w: 1, h: 1 };

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = Math.max(0.2, Math.min(w / DESIGN_W, h / DESIGN_H));
  view.s = s;
  view.tx = (w - DESIGN_W * s) / 2;
  view.ty = (h - DESIGN_H * s) / 2;
  view.w = w;
  view.h = h;
}

function progress() {
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || doc.scrollTop || 0) / max);
}

function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, 480);
  g.addColorStop(0, '#dfe4da');
  g.addColorStop(1, '#f4e0bd');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, DESIGN_W, 620);
  const sun = ctx.createRadialGradient(1060, 150, 10, 1060, 150, 280);
  sun.addColorStop(0, 'rgba(255, 240, 200, 0.55)');
  sun.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(760, 0, 520, 460);
}

function drawHills(worldX) {
  const band = (base, a1, a2, col, off) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 620);
    for (let x = 0; x <= DESIGN_W; x += 32) {
      const wx = x + off;
      ctx.lineTo(x, base - a1 * Math.sin(wx * 0.0052 + 1.4) - a2 * Math.sin(wx * 0.0117 + 4.1));
    }
    ctx.lineTo(DESIGN_W, 620);
    ctx.closePath();
    ctx.fill();
  };
  band(516, 40, 18, '#c8b795', worldX * 0.18);
  band(556, 30, 14, '#9c946e', worldX * 0.4);
}

function drawPoles(worldX) {
  const tops = [];
  for (const wx of POLES) {
    const x = wx - worldX;
    if (x < -80 || x > DESIGN_W + 80) {
      tops.push(null);
      continue;
    }
    ctx.fillStyle = '#6b5a48';
    ctx.fillRect(x - 5, 240, 10, RAIL_Y - 240);
    ctx.fillRect(x - 34, 246, 68, 8);
    ctx.fillStyle = '#4a3e30';
    ctx.beginPath();
    ctx.arc(x - 26, 244, 4, 0, Math.PI * 2);
    ctx.arc(x + 26, 244, 4, 0, Math.PI * 2);
    ctx.fill();
    tops.push({ x, y: 250 });
  }
  ctx.strokeStyle = 'rgba(63, 58, 51, 0.6)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i];
    const b = tops[i + 1];
    if (!a || !b) continue;
    for (const dy of [0, 9]) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + dy);
      ctx.quadraticCurveTo((a.x + b.x) / 2, a.y + dy + 26, b.x, b.y + dy);
      ctx.stroke();
    }
  }
}

function drawGround(worldX, S) {
  // ballast band and soil
  ctx.fillStyle = '#a08d76';
  ctx.fillRect(0, RAIL_Y + 8, DESIGN_W, 52);
  ctx.fillStyle = '#7c6a54';
  ctx.fillRect(0, RAIL_Y + 60, DESIGN_W, DESIGN_H - RAIL_Y - 60);
  // ballast speckles, tied to world positions so they stream past
  for (let k = 0; k < 70; k++) {
    const sx = k * 26 - (worldX % (70 * 26));
    const x = sx + (worldX % 26);
    if (x < -6 || x > DESIGN_W + 6) continue;
    const y = RAIL_Y + 14 + hash(k) * 42;
    ctx.fillStyle = hash(k + 99) > 0.5 ? '#8a7862' : '#b5a48c';
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + hash(k + 7) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // sleepers streaming past
  const gap = 34;
  const first = Math.floor(worldX / gap);
  for (let k = first; k < first + Math.ceil(DESIGN_W / gap) + 2; k++) {
    const x = k * gap - worldX;
    if (x < -20 || x > DESIGN_W + 20) continue;
    ctx.fillStyle = '#4a3e30';
    ctx.fillRect(x - 8, RAIL_Y + 8, 16, 14);
  }
  // the rail, with a head that shines harder at speed
  ctx.fillStyle = '#4d4945';
  ctx.fillRect(0, RAIL_Y, DESIGN_W, 10);
  ctx.fillStyle = `rgba(255, 240, 214, ${0.32 + 0.4 * S})`;
  ctx.fillRect(0, RAIL_Y - 3, DESIGN_W, 3);
  if (S > 0.02) {
    ctx.fillStyle = `rgba(255, 246, 224, ${0.5 * S})`;
    for (let k = 0; k < 16; k++) {
      const x = k * 90 - (worldX % (16 * 90));
      ctx.fillRect(x, RAIL_Y - 3, 34, 2);
    }
  }
}

function drawMileposts(worldX) {
  for (const post of MILEPOSTS) {
    const x = post.wx - worldX;
    if (x < -60 || x > DESIGN_W + 60) continue;
    // grass tufts
    ctx.strokeStyle = '#6f7a4c';
    ctx.lineWidth = 2;
    for (const [dx, dy] of [[-10, 0], [-4, -3], [4, -2], [10, 0]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, RAIL_Y + 10);
      ctx.lineTo(x + dx * 1.6, RAIL_Y - 12 + dy);
      ctx.stroke();
    }
    ctx.fillStyle = '#efe7d4';
    ctx.fillRect(x - 5, RAIL_Y - 22, 10, 24);
    ctx.beginPath();
    ctx.roundRect(x - 17, RAIL_Y - 90, 34, 68, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(90, 74, 50, 0.35)';
    ctx.fillRect(x - 17, RAIL_Y - 30, 34, 8);
    ctx.fillStyle = '#33302b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 10px Inter, sans-serif';
    ctx.fillText('MILE', x, RAIL_Y - 72);
    ctx.font = '700 30px Inter, sans-serif';
    ctx.fillText(String(post.mile), x, RAIL_Y - 40);
  }
}

const STREAKS = [
  [560, 596, 150], [470, 632, 120], [360, 604, 180], [300, 650, 90],
  [220, 612, 160], [150, 640, 110], [520, 560, 70], [430, 586, 130], [500, 545, 95],
];

function drawSpeed(S) {
  if (S <= 0.02) return;
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(150, 124, 92, ${0.5 * S})`;
  ctx.lineWidth = 4;
  for (const [x, y, len] of STREAKS) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len, y);
    ctx.stroke();
  }
  // dust puffs behind the wheels
  ctx.fillStyle = `rgba(170, 146, 112, ${0.4 * S})`;
  for (const [px, py, r] of [[648, 592, 14], [620, 600, 10], [596, 588, 8]]) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWheel(x, ang, S) {
  ctx.save();
  ctx.translate(x, CAR.wheelY);
  ctx.fillStyle = '#3a3733';
  ctx.beginPath();
  ctx.arc(0, 0, CAR.wheelR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57534d';
  ctx.beginPath();
  ctx.arc(0, 0, CAR.wheelR - 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(ang);
  ctx.strokeStyle = '#8f8b83';
  ctx.lineWidth = 3;
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (CAR.wheelR - 7), Math.sin(a) * (CAR.wheelR - 7));
    ctx.stroke();
  }
  ctx.fillStyle = '#77726a';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (S > 0.02) {
    ctx.strokeStyle = `rgba(220, 210, 190, ${0.35 * S})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, CAR.wheelY, CAR.wheelR - 2, 0.4, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, CAR.wheelY, CAR.wheelR - 2, 3.5, 5.6);
    ctx.stroke();
    // the wheels sing: spark marks at the flange
    ctx.strokeStyle = `rgba(255, 240, 207, ${0.85 * S})`;
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const a = -0.9 - k * 0.5;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 30, CAR.wheelY + Math.sin(a) * 30);
      ctx.lineTo(x + Math.cos(a) * 40, CAR.wheelY + Math.sin(a) * 40);
      ctx.stroke();
    }
  }
}

function drawHandcar(theta, S, worldX) {
  const { deckX0, deckX1, deckY, deckH, wheelR, wheelY, pivot, barHalf } = CAR;
  // side sill, end posts and axle posts
  ctx.fillStyle = '#4d5a45';
  ctx.beginPath();
  ctx.roundRect(620, 490, 400, 18, 3);
  ctx.fill();
  ctx.fillRect(624, 466, 12, 26);
  ctx.fillRect(1004, 466, 12, 26);
  ctx.fillRect(684, 508, 12, 44);
  ctx.fillRect(924, 508, 12, 44);
  drawWheel(690, worldX / wheelR, S);
  drawWheel(930, worldX / wheelR, S);
  ctx.fillStyle = '#3e3a34';
  ctx.beginPath();
  ctx.roundRect(676, 548, 28, 20, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(916, 548, 28, 20, 4);
  ctx.fill();
  // deck planks
  ctx.fillStyle = '#a98a5e';
  ctx.beginPath();
  ctx.roundRect(deckX0, deckY, deckX1 - deckX0, deckH, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(70, 50, 26, 0.4)';
  for (let x = deckX0 + 30; x < deckX1; x += 30) ctx.fillRect(x, deckY + 2, 2, deckH - 4);
  ctx.fillStyle = 'rgba(255, 240, 210, 0.25)';
  ctx.fillRect(deckX0, deckY, deckX1 - deckX0, 3);
  // fulcrum
  ctx.strokeStyle = '#4d5a45';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(788, deckY);
  ctx.lineTo(pivot.x, pivot.y + 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(812, deckY);
  ctx.lineTo(pivot.x, pivot.y + 4);
  ctx.stroke();
  // the pump bar and its grips
  const ex = Math.cos(theta) * barHalf;
  const ey = Math.sin(theta) * barHalf;
  const eL = [pivot.x - ex, pivot.y + ey];
  const eR = [pivot.x + ex, pivot.y - ey];
  ctx.strokeStyle = '#c49a5c';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(eL[0], eL[1]);
  ctx.lineTo(eR[0], eR[1]);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(eL[0], eL[1]);
  ctx.lineTo(eR[0], eR[1]);
  ctx.stroke();
  for (const e of [eL, eR]) {
    ctx.fillStyle = '#6e4a28';
    ctx.beginPath();
    ctx.roundRect(e[0] - 6, e[1] - 20, 12, 40, 5);
    ctx.fill();
  }
  return { eL, eR };
}

function drawArm(sx, sy, hx, hy, facing, width) {
  const mx = (sx + hx) / 2 + facing * 10;
  const my = (sy + hy) / 2 + 10;
  ctx.strokeStyle = '#e8dfc8';
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx, my, hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#d9a184';
  ctx.beginPath();
  ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrew(cfg) {
  const { cx, facing, grip, leanPx, mop, cap } = cfg;
  const footB = [cx - facing * 15, 448];
  const footF = [cx + facing * 19, 448];
  const hip = [cx + facing * leanPx * 0.5, 372];
  const sh = [cx + facing * leanPx, 302];
  const headC = [cx + facing * leanPx * 1.2, 272 + mop * 7];
  // hand target: on the grip, or lifted to the brow to mop
  const brow = [headC[0] + facing * 12, headC[1] - 12];
  const ease = mop * mop * (3 - 2 * mop);
  const hand = [lerp(grip[0], brow[0], ease), lerp(grip[1], brow[1], ease)];
  // legs
  ctx.strokeStyle = '#3c537a';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.lineTo(hip[0] - facing * 4, 410);
  ctx.lineTo(footB[0], 440);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.lineTo(hip[0] + facing * 9, 408);
  ctx.lineTo(footF[0], 440);
  ctx.stroke();
  // boots
  ctx.fillStyle = '#332d26';
  ctx.beginPath();
  ctx.roundRect(footB[0] - 10, 438, 22, 10, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(footF[0] - 10, 438, 22, 10, 3);
  ctx.fill();
  // far arm behind the torso
  drawArm(sh[0] - facing * 10, sh[1] + 8, hand[0] - facing * 9, hand[1] + 8, facing, 8);
  // torso in overalls
  ctx.strokeStyle = '#46618c';
  ctx.lineWidth = 32;
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1] - 4);
  ctx.lineTo(sh[0], sh[1]);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 42, 66, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sh[0] - facing * 8, sh[1] + 6);
  ctx.lineTo(hip[0] - facing * 2, hip[1] - 20);
  ctx.stroke();
  // head and cap
  ctx.fillStyle = '#d9a184';
  ctx.beginPath();
  ctx.arc(headC[0], headC[1], 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(headC[0], headC[1] - 3, 20, Math.PI, 2 * Math.PI);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(headC[0] + (facing > 0 ? 6 : -32), headC[1] - 9, 26, 7, 3);
  ctx.fill();
  // near arm
  drawArm(sh[0], sh[1], hand[0], hand[1], facing, 9);
  // the mopping cloth
  if (mop > 0.55) {
    const a = clamp01((mop - 0.55) / 0.45);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#b0503c';
    ctx.beginPath();
    ctx.moveTo(hand[0] + facing * 2, hand[1] + 2);
    ctx.quadraticCurveTo(hand[0] - facing * 4, hand[1] + 16, hand[0] - facing * 16, hand[1] + 14);
    ctx.quadraticCurveTo(hand[0] - facing * 6, hand[1] + 8, hand[0] + facing * 2, hand[1] + 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function draw(p) {
  const worldX = p * TRAVEL_PX;
  const amp = smooth(PUMP_START, PUMP_FULL, p) * (1 - smooth(PUMP_END, PUMP_DONE, p));
  const theta = amp * PUMP_TILT * Math.sin((p - PUMP_START) * PUMP_SWINGS * Math.PI * 2);
  const S = smooth(0.14, 0.30, p) * (1 - smooth(0.62, 0.80, p));
  const mopF = smooth(MOP_AT[0], MOP_AT[1], p);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#dfe4da';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(DPR * view.s, 0, 0, DPR * view.s, DPR * view.tx, DPR * view.ty);
  drawSky();
  drawHills(worldX);
  drawPoles(worldX);
  drawGround(worldX, S);
  drawMileposts(worldX);
  drawSpeed(S);
  const { eL, eR } = drawHandcar(theta, S, worldX);
  const lean = Math.sin(theta) * 55;
  drawCrew({ cx: 594, facing: 1, grip: eL, leanPx: lean, mop: 0, cap: '#3e4a5a' });
  drawCrew({ cx: 1006, facing: -1, grip: eR, leanPx: -lean, mop: mopF, cap: '#6e3a34' });
  return { amp, S };
}

let chipKey = '';
function updateChip(p, amp) {
  const mile = Math.max(0, Math.min(MILES, Math.round((p * TRAVEL_PX) / (TRAVEL_PX / MILES))));
  let status;
  if (amp > 0.05) status = 'Pumping the lever — wheels singing';
  else if (p < 0.12) status = 'Poised at the mile 0 board';
  else if (p > 0.93) status = 'At rest, just past the Mile 2 board';
  else status = 'Coasting to a stop';
  const key = `${mile}:${status}`;
  if (key === chipKey) return;
  chipKey = key;
  chipMile.textContent = String(mile);
  chipStatus.textContent = status;
}

new ResizeObserver(layout).observe(stage);
layout();
function frame() {
  const p = progress();
  const { amp } = draw(p);
  updateChip(p, amp);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
