/**
 * Jack-in-the-box. A circular drag on the crank winds an old music box: notes pop out with
 * every turn, the box rocks to the tune, and at two and a half turns the lid bursts off in
 * a spray of rays while a spring jack unfolds to full height, recoils, and shakes its
 * bells. Left alone, the box cranks itself on a clock so the burst is always on stage.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.4; // seconds for the whole crank-burst-fold cycle
const CRANK_T = 2.15; // the self-crank takes this long to reach the burst
const TURNS = 2.5; // crank turns that set the lid off
const LID_T = 0.5; // seconds the lid takes to fly off
const LID_FALL = 0.42; // then it falls to the floor beside the box
const RAYS_END = 0.6; // the burst rays live this long
const RISE0 = 0.15; // the jack starts rising
const RISE1 = 0.95; // reaches the overshoot
const RECOIL_T = 1.12; // spring recoil bottom
const SETTLE_T = 1.38; // settled at full height
const OVERSHOOT = 1.04;
const RECOIL_H = 0.965;
const SHAKE0 = 1.2; // bell shake begins
const SHAKE_END = 1.72;
const FOLD0 = 3.2; // the jack folds back down
const FOLD1 = 3.95;
const LID_BACK0 = 3.72; // the lid returns
const CLOSED_T = 4.18; // closed again, cycle ends
const NOTE_GAP = 0.42; // seconds between popped notes
const NOTE_LIFE = 1.35;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('.copy');

let W = 1;
let H = 1;
let unit = 1;
let boxW = 0;
let boxH = 0;
let floorY = 0;
let boxCx = 0;
let boxLeft = 0;
let boxTop = 0;
let axle = { x: 0, y: 0 };
let autoT0 = null;

let mode = 'auto'; // auto | manual | burst
let mAngle = 0;
let mLastA = 0;
let mLastMark = 0;
let burstT0 = 0;
const notes = []; // manual-crank notes { t0, x0, y0 }

const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeIn = (x) => x * x * x;
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.5, Math.min(1.25, Math.min(W / 1280, H / 720)));
  boxW = 360 * unit;
  boxH = 300 * unit;
  floorY = Math.round(H * 0.88);
  const cbox = copy.getBoundingClientRect();
  boxCx = Math.max(cbox.right + 34 + boxW / 2 + 104 * unit, W * 0.63);
  boxCx = Math.min(boxCx, W - boxW / 2 - 30 * unit);
  boxLeft = boxCx - boxW / 2;
  boxTop = floorY - boxH;
  axle = { x: boxLeft + boxW + 14 * unit, y: boxTop + boxH * 0.52 };
}

function jackH(bt) {
  if (bt <= RISE0) return 0;
  if (bt < RISE1) return easeOut((bt - RISE0) / (RISE1 - RISE0)) * OVERSHOOT;
  if (bt < RECOIL_T) return OVERSHOOT + (RECOIL_H - OVERSHOOT) * easeInOut((bt - RISE1) / (RECOIL_T - RISE1));
  if (bt < SETTLE_T) return RECOIL_H + (1 - RECOIL_H) * easeOut((bt - RECOIL_T) / (SETTLE_T - RECOIL_T));
  if (bt < FOLD0) return 1;
  if (bt < FOLD1) return Math.max(0, 1 - easeIn((bt - FOLD0) / (FOLD1 - FOLD0)));
  return 0;
}

function lidPose(bt) {
  const u = unit;
  const air = { dx: -84 * u, dy: -136 * u, rot: -1.32 };
  const rest = { dx: -(boxW / 2 + 8 * u), dy: boxH - 154 * u, rot: -1.4 };
  if (bt <= 0) return { dx: 0, dy: 0, rot: 0 };
  if (bt < LID_T) {
    const p = easeOut(bt / LID_T);
    const arc = Math.sin(p * Math.PI) * 44 * u;
    return { dx: air.dx * p, dy: air.dy * p - arc, rot: air.rot * p };
  }
  if (bt < LID_T + LID_FALL) {
    const p = easeIn((bt - LID_T) / LID_FALL);
    const bounce = p > 0.85 ? Math.sin(((p - 0.85) / 0.15) * Math.PI) * 10 * u : 0;
    return {
      dx: air.dx + (rest.dx - air.dx) * p,
      dy: air.dy + (rest.dy - air.dy) * p - bounce,
      rot: air.rot + (rest.rot - air.rot) * p,
    };
  }
  if (bt < LID_BACK0) return rest;
  if (bt < CLOSED_T) {
    const p = easeInOut((bt - LID_BACK0) / (CLOSED_T - LID_BACK0));
    return { dx: rest.dx * (1 - p), dy: rest.dy * (1 - p), rot: rest.rot * (1 - p) };
  }
  return { dx: 0, dy: 0, rot: 0 };
}

function drawNote(x, y, age) {
  const a = age < NOTE_LIFE * 0.7 ? 1 : Math.max(0, (NOTE_LIFE - age) / (NOTE_LIFE * 0.3));
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(-0.3);
  ctx.fillStyle = '#ecc572';
  ctx.strokeStyle = '#3a2a12';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5 * unit, 5.5 * unit, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6.8 * unit, -1.5 * unit);
  ctx.lineTo(6.8 * unit, -22 * unit);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6.8 * unit, -22 * unit);
  ctx.quadraticCurveTo(14 * unit, -18 * unit, 11 * unit, -9 * unit);
  ctx.quadraticCurveTo(10.5 * unit, -14 * unit, 6.8 * unit, -15 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBox(lean) {
  ctx.save();
  ctx.translate(boxCx, floorY);
  ctx.rotate(lean);
  ctx.translate(-boxCx, -floorY);
  // body
  ctx.fillStyle = '#4b2a6e';
  ctx.beginPath();
  ctx.roundRect(boxLeft, boxTop, boxW, boxH, 16 * unit);
  ctx.fill();
  ctx.fillStyle = '#3a2057';
  ctx.beginPath();
  ctx.roundRect(boxLeft, boxTop + boxH - 34 * unit, boxW, 34 * unit, 16 * unit);
  ctx.fill();
  // harlequin strip
  const stripY = boxTop + 52 * unit;
  const stripH = 64 * unit;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(boxLeft + 18 * unit, stripY, boxW - 36 * unit, stripH, 8 * unit);
  ctx.clip();
  const n = 6;
  const dw = (boxW - 36 * unit) / n;
  const dcols = ['#3f7d4e', '#e2b04c', '#5b3a8c'];
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = dcols[i % 3];
    const x0 = boxLeft + 18 * unit + i * dw;
    ctx.beginPath();
    ctx.moveTo(x0, stripY);
    ctx.lineTo(x0 + dw / 2, stripY + stripH / 2);
    ctx.lineTo(x0, stripY + stripH);
    ctx.lineTo(x0 - dw / 2, stripY + stripH / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#d9a94e';
  ctx.lineWidth = 2.2 * unit;
  ctx.beginPath();
  ctx.roundRect(boxLeft + 18 * unit, stripY, boxW - 36 * unit, stripH, 8 * unit);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217, 169, 78, 0.75)';
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.roundRect(boxLeft + 7 * unit, boxTop + 7 * unit, boxW - 14 * unit, boxH - 14 * unit, 11 * unit);
  ctx.stroke();
  // crank plate
  ctx.fillStyle = '#3a2057';
  ctx.beginPath();
  ctx.arc(axle.x, axle.y, 13 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9a94e';
  ctx.lineWidth = 2 * unit;
  ctx.stroke();
  ctx.restore();
}

function drawCrank(crankAngle) {
  const kx = axle.x + Math.cos(crankAngle) * 30 * unit;
  const ky = axle.y + Math.sin(crankAngle) * 30 * unit;
  ctx.strokeStyle = '#d9a94e';
  ctx.lineWidth = 6.5 * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(axle.x, axle.y);
  ctx.lineTo(kx, ky);
  ctx.stroke();
  ctx.fillStyle = '#e2b04c';
  ctx.beginPath();
  ctx.arc(kx, ky, 10 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5c22';
  ctx.lineWidth = 2 * unit;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(kx - 3 * unit, ky - 3 * unit, 3 * unit, 0, Math.PI * 2);
  ctx.fill();
}

function drawGauge(progress, alpha) {
  const gx = axle.x + 54 * unit;
  const gy = boxTop - 34 * unit;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(226, 176, 76, 0.28)';
  ctx.lineWidth = 5 * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(gx, gy, 24 * unit, Math.PI * 0.75, Math.PI * 2.2);
  ctx.stroke();
  if (progress > 0.003) {
    ctx.strokeStyle = '#e2b04c';
    ctx.beginPath();
    ctx.arc(gx, gy, 24 * unit, Math.PI * 0.75, Math.PI * 0.75 + 1.45 * Math.PI * Math.min(1, progress));
    ctx.stroke();
  }
  ctx.fillStyle = '#e2b04c';
  ctx.beginPath();
  ctx.arc(gx, gy, 3.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLid(p, tremble) {
  ctx.save();
  ctx.translate(boxCx + p.dx, boxTop - 15 * unit + p.dy);
  ctx.rotate(p.rot + (tremble || 0));
  const w2 = boxW * 0.47;
  const h2 = 15 * unit;
  ctx.fillStyle = '#4b2a6e';
  ctx.beginPath();
  ctx.roundRect(-w2, -h2, w2 * 2, h2 * 2, 9 * unit);
  ctx.fill();
  ctx.strokeStyle = '#d9a94e';
  ctx.lineWidth = 2.2 * unit;
  ctx.stroke();
  ctx.fillStyle = '#e2b04c';
  ctx.beginPath();
  ctx.arc(0, -h2 - 5 * unit, 6.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5c22';
  ctx.lineWidth = 1.5 * unit;
  ctx.stroke();
  ctx.restore();
}

function drawRays(bt) {
  if (bt <= 0 || bt > RAYS_END) return;
  const p = bt / RAYS_END;
  const cy2 = boxTop - 6 * unit;
  if (bt < 0.14) {
    ctx.fillStyle = `rgba(255, 243, 214, ${0.4 * (1 - bt / 0.14)})`;
    ctx.beginPath();
    ctx.arc(boxCx, cy2, (30 + 40 * (bt / 0.14)) * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI + (i / 9) * Math.PI;
    const len = (30 + 64 * easeOut(p)) * unit * (0.75 + 0.25 * (((i * 37) % 10) / 10));
    const w0 = 5.5 * unit * (1 - p * 0.5);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const x1 = boxCx + ca * 14 * unit;
    const y1 = cy2 + sa * 14 * unit;
    const x2 = boxCx + ca * (14 * unit + len);
    const y2 = cy2 + sa * (14 * unit + len);
    ctx.fillStyle = `rgba(240, 199, 120, ${0.95 * (1 - p)})`;
    ctx.beginPath();
    ctx.moveTo(x1 - sa * w0, y1 + ca * w0);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x1 + sa * w0, y1 - ca * w0);
    ctx.closePath();
    ctx.fill();
  }
}

function drawJack(bt, h, nowSec) {
  const bells = [];
  if (h <= 0.002) return bells;
  const springH = 92 * unit * h;
  const baseY = boxTop - springH;
  const torsoH = 100 * unit;
  const torsoW = 96 * unit;
  const torsoTop = baseY - torsoH;
  // spring coil
  ctx.strokeStyle = '#caa14b';
  ctx.lineWidth = 5.5 * unit;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  const loops = 7;
  for (let i = 0; i <= loops * 2; i++) {
    const yy = boxTop - (springH / (loops * 2)) * i;
    const xx = boxCx + (i % 2 === 0 ? -34 : 34) * unit;
    if (i === 0) ctx.moveTo(xx, yy);
    else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  // torso: motley halves with a gold seam and buttons
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(boxCx - torsoW / 2, torsoTop, torsoW, torsoH, 14 * unit);
  ctx.clip();
  ctx.fillStyle = '#3f7d4e';
  ctx.fillRect(boxCx - torsoW / 2, torsoTop, torsoW / 2, torsoH);
  ctx.fillStyle = '#5b3a8c';
  ctx.fillRect(boxCx, torsoTop, torsoW / 2, torsoH);
  ctx.fillStyle = '#e2b04c';
  ctx.fillRect(boxCx - 2 * unit, torsoTop, 4 * unit, torsoH);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(boxCx, torsoTop + (24 + i * 30) * unit, 6 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#2c1638';
  ctx.lineWidth = 2.5 * unit;
  ctx.beginPath();
  ctx.roundRect(boxCx - torsoW / 2, torsoTop, torsoW, torsoH, 14 * unit);
  ctx.stroke();
  // ruff
  const hh = Math.min(1, h);
  ctx.fillStyle = '#f6efe2';
  ctx.strokeStyle = 'rgba(60, 40, 20, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + 0.7 * (i / 4));
    const rx = boxCx - Math.cos(a) * 44 * unit;
    const ry = torsoTop + 4 * unit;
    ctx.beginPath();
    ctx.arc(rx, ry, 12.5 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // arms with bell hands
  for (const s of [-1, 1]) {
    const sx2 = boxCx + s * torsoW * 0.45;
    const sy2 = torsoTop + 22 * unit;
    const tipX = boxCx + s * (52 + 66 * hh) * unit;
    const tipY = torsoTop - (6 + 46 * hh) * unit;
    ctx.strokeStyle = s < 0 ? '#3f7d4e' : '#5b3a8c';
    ctx.lineWidth = 9 * unit;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx2, sy2);
    ctx.quadraticCurveTo(boxCx + s * (torsoW / 2 + 30) * unit, torsoTop - 8 * unit, tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#e2b04c';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 9 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5c22';
    ctx.lineWidth = 1.6 * unit;
    ctx.stroke();
    bells.push({ x: tipX, y: tipY, r: 9 * unit });
  }
  // head
  const headR = 27 * unit;
  const headCy = torsoTop - 32 * unit;
  ctx.fillStyle = '#f4d8b6';
  ctx.beginPath();
  ctx.arc(boxCx, headCy, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 43, 29, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#4a2b1d';
  ctx.beginPath();
  ctx.arc(boxCx - 10 * unit, headCy - 6 * unit, 3.4 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(boxCx + 10 * unit, headCy - 6 * unit, 3.4 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2b1d';
  ctx.lineWidth = 2.2 * unit;
  ctx.beginPath();
  ctx.moveTo(boxCx - 15 * unit, headCy - 13 * unit);
  ctx.lineTo(boxCx - 5 * unit, headCy - 11 * unit);
  ctx.moveTo(boxCx + 15 * unit, headCy - 13 * unit);
  ctx.lineTo(boxCx + 5 * unit, headCy - 11 * unit);
  ctx.stroke();
  ctx.fillStyle = '#d96a4a';
  ctx.beginPath();
  ctx.arc(boxCx, headCy + 4 * unit, 5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b2a33';
  ctx.beginPath();
  ctx.arc(boxCx, headCy + 14 * unit, 7 * unit, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = 'rgba(217, 106, 74, 0.28)';
  ctx.beginPath();
  ctx.arc(boxCx - 17 * unit, headCy + 6 * unit, 5.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(boxCx + 17 * unit, headCy + 6 * unit, 5.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  // jester hat: three floppy points with bells
  const hatBase = headCy - headR * 0.55;
  ctx.fillStyle = '#5b3a8c';
  ctx.beginPath();
  ctx.roundRect(boxCx - headR * 0.95, hatBase - 9 * unit, headR * 1.9, 12 * unit, 5 * unit);
  ctx.fill();
  const pts = [
    { dx: -32, dy: -24, tip: [-52, -42], col: '#3f7d4e' },
    { dx: 32, dy: -24, tip: [52, -38], col: '#5b3a8c' },
    { dx: 0, dy: -28, tip: [2, -54], col: '#e2b04c' },
  ];
  for (const pt of pts) {
    ctx.fillStyle = pt.col;
    ctx.beginPath();
    ctx.moveTo(boxCx + pt.dx * unit, hatBase - 4 * unit);
    ctx.quadraticCurveTo(
      boxCx + (pt.dx * 0.4 + pt.tip[0] * 0.35) * unit,
      hatBase + pt.dy * 0.7 * unit - 6 * unit,
      boxCx + pt.tip[0] * unit,
      hatBase + pt.tip[1] * unit
    );
    ctx.quadraticCurveTo(
      boxCx + (pt.dx * 0.75 + pt.tip[0] * 0.15) * unit,
      hatBase + pt.dy * 0.35 * unit,
      boxCx + pt.dx * 0.45 * unit,
      hatBase - 2 * unit
    );
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e2b04c';
    ctx.beginPath();
    ctx.arc(boxCx + pt.tip[0] * unit, hatBase + pt.tip[1] * unit, 6.5 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5c22';
    ctx.lineWidth = 1.5 * unit;
    ctx.stroke();
    bells.push({ x: boxCx + pt.tip[0] * unit, y: hatBase + pt.tip[1] * unit, r: 6.5 * unit });
  }
  // bells glint while the jack holds its pose
  if (bt >= SETTLE_T && bt < FOLD0) {
    const gl = 0.35 + 0.3 * Math.sin(nowSec * 4);
    ctx.fillStyle = `rgba(255, 244, 214, ${gl})`;
    for (const b of bells) {
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return bells;
}

function drawBellRings(bells, bt) {
  if (bt < SHAKE0 || bt > SHAKE_END || !bells.length) return;
  const q = (bt - SHAKE0) / (SHAKE_END - SHAKE0);
  ctx.strokeStyle = `rgba(240, 199, 120, ${0.6 * (1 - q)})`;
  ctx.lineWidth = 2 * unit;
  for (const b of bells) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r + (6 + 26 * q) * unit, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function render(now) {
  const nowSec = now / 1000;
  let crankAngle = 0;
  let bt = -1;
  let tc = 0;
  if (mode === 'auto') {
    tc = autoT0 ? ((now - autoT0) / 1000) % LOOP : 0;
    if (tc < CRANK_T) crankAngle = TURNS * Math.PI * 2 * (tc / CRANK_T);
    else bt = tc - CRANK_T;
  } else if (mode === 'manual') {
    crankAngle = mAngle;
    if (mAngle >= TURNS * Math.PI * 2) {
      mode = 'burst';
      burstT0 = now;
      bt = 0;
      crankAngle = TURNS * Math.PI * 2;
    }
  } else {
    bt = (now - burstT0) / 1000;
    crankAngle = TURNS * Math.PI * 2;
    if (bt >= CLOSED_T + 0.12) {
      mode = 'auto';
      autoT0 = now;
      bt = -1;
    }
  }
  const h = bt >= 0 ? jackH(bt) : 0;
  let lean = 0;
  if (bt < 0) {
    lean = 0.04 * Math.sin(crankAngle * 1.35) * Math.min(1, (mode === 'manual' ? 1 : tc) / 0.4);
  }
  if (bt >= SHAKE0 && bt < SHAKE_END) {
    lean += 0.05 * Math.sin((bt - SHAKE0) * 30) * (1 - (bt - SHAKE0) / (SHAKE_END - SHAKE0));
  }
  const tremble = bt < 0 && crankAngle > (TURNS - 0.22) * Math.PI * 2 ? 0.02 * Math.sin(now / 24) : 0;

  // backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2c1638');
  bg.addColorStop(1, '#1b0c28');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const sp = ctx.createRadialGradient(boxCx, boxTop + 40 * unit, 40 * unit, boxCx, boxTop + 40 * unit, 560 * unit);
  sp.addColorStop(0, 'rgba(255, 208, 140, 0.16)');
  sp.addColorStop(1, 'rgba(255, 208, 140, 0)');
  ctx.fillStyle = sp;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#180a24';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = 'rgba(255, 230, 190, 0.06)';
  ctx.fillRect(0, floorY, W, 2);

  // shadows under the box and the fallen lid
  ctx.fillStyle = 'rgba(10, 4, 18, 0.5)';
  ctx.beginPath();
  ctx.ellipse(boxCx, floorY + 6 * unit, boxW * 0.62, 18 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  if (bt > LID_T) {
    ctx.beginPath();
    ctx.ellipse(boxCx - (boxW / 2 + 20 * unit), floorY + 4 * unit, 30 * unit, 9 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // the box and everything mounted on it lean and shake together
  ctx.save();
  ctx.translate(boxCx, floorY);
  ctx.rotate(lean);
  ctx.translate(-boxCx, -floorY);
  drawBox(0);
  drawRays(bt);
  drawLid(lidPose(bt), tremble);
  drawCrank(crankAngle);
  const gaugeA = bt < 0 ? 1 : Math.max(0, 1 - bt / 1.2);
  drawGauge(crankAngle / (TURNS * Math.PI * 2), gaugeA);
  const bells = drawJack(bt, h, nowSec);
  drawBellRings(bells, bt);
  ctx.restore();

  // popped notes float free of the box
  if (bt < 0) {
    if (mode === 'auto') {
      for (let k = 0; ; k++) {
        const tk = 0.25 + k * NOTE_GAP;
        if (tk > CRANK_T - 0.1) break;
        const age = tc - tk;
        if (age < 0) continue;
        const x0 = boxCx + 26 * unit + ((k % 3) - 1) * 14 * unit;
        drawNote(x0 + Math.sin(age * 4.2 + k) * 9 * unit, boxTop - 10 * unit - age * 74 * unit, age);
      }
    }
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      const age = (now - n.t0) / 1000;
      if (age > NOTE_LIFE) {
        notes.splice(i, 1);
        continue;
      }
      drawNote(n.x0 + Math.sin(age * 4.2) * 9 * unit, n.y0 - age * 74 * unit, age);
    }
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

function axleAngle(e) {
  return Math.atan2(e.clientY - axle.y, e.clientX - axle.x);
}

window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.copy')) return;
  if (mode !== 'auto') return;
  mode = 'manual';
  const tc = autoT0 ? ((performance.now() - autoT0) / 1000) % LOOP : 0;
  mAngle = tc < CRANK_T ? TURNS * Math.PI * 2 * (tc / CRANK_T) : 0;
  mLastMark = mAngle;
  mLastA = axleAngle(e);
});

window.addEventListener('pointermove', (e) => {
  if (mode !== 'manual') return;
  const a = axleAngle(e);
  let d = a - mLastA;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  mAngle = Math.max(0, mAngle + d);
  mLastA = a;
  while (mAngle - mLastMark > 2.4) {
    mLastMark += 2.4;
    notes.push({
      t0: performance.now(),
      x0: boxCx + 26 * unit + ((notes.length % 3) - 1) * 14 * unit,
      y0: boxTop - 10 * unit,
    });
  }
});

window.addEventListener('pointerup', () => {
  if (mode !== 'manual') return;
  mode = 'auto';
  autoT0 = performance.now() - (mAngle / (TURNS * Math.PI * 2)) * CRANK_T * 1000;
  mAngle = 0;
});

window.addEventListener('resize', layout);

layout();
render(0);
requestAnimationFrame(frame);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    autoT0 = performance.now();
  });
}
