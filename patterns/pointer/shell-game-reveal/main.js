/**
 * Shell game. Three glazed cups park on a felt table with a pea hidden under one.
 * Click a cup (the whole table is the hit area; the nearest cup answers) and it lifts
 * with a motion smear to reveal the pea or clean felt, holds, then drops and shuffles
 * three swaps before parking again for the next call.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_T = 1.0; // seconds a cup takes to lift clear of the felt
const HOLD_T = 3.4; // seconds the reveal holds before the cup drops
const RETURN_T = 0.55; // seconds the cup takes to settle back down
const SWAP_T = 0.75; // seconds one shuffle swap takes
const SWAPS = 3; // swaps in the replay shuffle
const PEA_AT_START = 1; // the pea starts under the middle cup
const LIFT_PX = 210; // how high a lifted cup travels
// ---------------------------------------------------------------------------------------------

const CUPS = [{ cx: 425 }, { cx: 640 }, { cx: 855 }];
const BASE_Y = 460; // felt line where a cup's foot rests
const CUP_H = 230;
const PEA_R = 15;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const staticCanvas = document.createElement('canvas');
const sctx = staticCanvas.getContext('2d');
const noise = new Image();
noise.src = '/assets/noise.png';
noise.onload = buildStatic;

let W = 1;
let H = 1;
let DPR = 1;
let clock0 = performance.now();
const now = () => (performance.now() - clock0) / 1000;

let phase = 'parked'; // parked | lifting | held | returning | shuffling
let tStart = 0;
let lifted = -1;
let liftVal = 0;
let peaAt = PEA_AT_START; // slot index the pea hides under
let slotOf = [0, 1, 2];
let shuffle = null;
let chipA = 0;
let chipText = '';
let prevFoot = [0, 0, 0];
let lastT = 0;

const easeLift = (p) => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p));
const easeSwap = (q) => (q < 0.5 ? 2 * q * q : 1 - ((-2 * q + 2) ** 2) / 2);

function press(x, y) {
  let pick = -1;
  let best = 1e9;
  CUPS.forEach((c, i) => {
    const d = Math.hypot(x - c.cx, y - (BASE_Y - CUP_H / 2));
    if (d < best) {
      best = d;
      pick = i;
    }
  });
  if (pick < 0) return;
  if ((phase === 'lifting' || phase === 'held') && pick === lifted) {
    phase = 'returning';
    tStart = now();
    return;
  }
  if (phase === 'lifting' || phase === 'held') return;
  lifted = pick;
  phase = 'lifting';
  tStart = now();
}

function startShuffle(t) {
  lifted = -1;
  liftVal = 0;
  chipA = 0;
  shuffle = { seq: [[0, 1], [1, 2], [0, 1]], k: -1, t0: t, cups: null, from: null, to: null };
  phase = 'shuffling';
}

function update(t, dt) {
  if (phase === 'lifting') {
    const p = Math.min(1, (t - tStart) / LIFT_T);
    liftVal = p;
    if (p >= 1) {
      const revealed = slotOf[lifted] === peaAt;
      chipText = revealed ? 'As called — one pea.' : 'Clean felt — nothing.';
      phase = 'held';
      tStart = t;
    }
  } else if (phase === 'held') {
    liftVal = 1;
    chipA = Math.min(1, chipA + dt / 0.3);
    if (t - tStart >= HOLD_T) {
      phase = 'returning';
      tStart = t;
    }
  } else if (phase === 'returning') {
    const p = Math.min(1, (t - tStart) / RETURN_T);
    liftVal = 1 - p;
    chipA = Math.max(0, chipA - dt / 0.2);
    if (p >= 1) startShuffle(t);
  } else if (phase === 'shuffling') {
    const s = shuffle;
    const k = Math.floor((t - s.start) / (SWAP_T + 0.12));
    if (k !== s.k) {
      if (k >= SWAPS) {
        shuffle = null;
        phase = 'parked';
        return;
      }
      s.k = k;
      const [sa, sb] = s.seq[k];
      const ca = slotOf.indexOf(sa);
      const cb = slotOf.indexOf(sb);
      s.cups = [ca, cb];
      s.from = [sa, sb];
      s.to = [sb, sa];
      s.t0 = t;
      slotOf[ca] = sb;
      slotOf[cb] = sa;
      if (peaAt === sa) peaAt = sb;
      else if (peaAt === sb) peaAt = sa;
    }
  }
}

function drawShadow(x, lift, hop) {
  const rise = lift + hop;
  ctx.fillStyle = `rgba(4,10,6,${0.3 * (1 - (rise / LIFT_PX) * 0.55)})`;
  ctx.beginPath();
  ctx.ellipse(x, BASE_Y + 12, 88 - rise * 0.06, 14, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCup(x, footY, tilt, idx, alpha) {
  ctx.save();
  ctx.translate(x, footY);
  ctx.rotate(tilt);
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(-85, 0, 85, 0);
  g.addColorStop(0, '#c8b28a');
  g.addColorStop(0.16, '#f4ead4');
  g.addColorStop(0.5, '#f8efdc');
  g.addColorStop(0.84, '#e4d3ae');
  g.addColorStop(1, '#bda57c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-52, -2);
  ctx.bezierCurveTo(-62, -70, -80, -150, -84, -192);
  ctx.lineTo(84, -192);
  ctx.bezierCurveTo(80, -150, 62, -70, 52, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e9dcbc';
  ctx.beginPath();
  ctx.ellipse(0, -192, 85, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,96,60,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#a98a5c';
  ctx.beginPath();
  ctx.ellipse(0, -192, 72, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(60,42,22,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, -191, 62, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(165,56,46,0.92)';
  ctx.beginPath();
  ctx.moveTo(-79, -172);
  ctx.lineTo(79, -172);
  ctx.lineTo(73, -146);
  ctx.lineTo(-73, -146);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c9973f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-72, -140);
  ctx.lineTo(72, -140);
  ctx.stroke();
  const a0 = 0.5 + idx * 0.9;
  const a1 = 2.9 + idx * 0.5;
  ctx.strokeStyle = '#8a6a48';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -192, 85, 18, 0, a0, a0 + 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -192, 85, 18, 0, a1, a1 + 0.22);
  ctx.stroke();
  ctx.fillStyle = 'rgba(150,128,90,0.85)';
  ctx.beginPath();
  ctx.moveTo(46 - idx * 8, -14);
  ctx.lineTo(58 - idx * 8, -20);
  ctx.lineTo(50 - idx * 8, -28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-38, -150);
  ctx.bezierCurveTo(-44, -100, -46, -60, -42, -24);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#b39a6f';
  ctx.beginPath();
  ctx.roundRect(-56, -12, 112, 12, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawPea(x, alpha, t) {
  const r = PEA_R * (1 + 0.05 * Math.sin(t * 3));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(4,10,6,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, 462, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7cb04a';
  ctx.beginPath();
  ctx.arc(x, 448, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4e7d2e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(x - 4, 443, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawChip() {
  const x = 756;
  const y = 186;
  ctx.globalAlpha = chipA;
  ctx.fillStyle = 'rgba(242,230,205,0.96)';
  ctx.beginPath();
  ctx.roundRect(x, y, 280, 46, 8);
  ctx.fill();
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(x, y + 8, 4, 30);
  ctx.fillStyle = '#26331f';
  ctx.font = '600 17px "Inter Var"';
  ctx.textAlign = 'left';
  ctx.fillText(chipText, x + 22, y + 29);
  ctx.globalAlpha = 1;
}

function buildStatic() {
  staticCanvas.width = Math.round(W * DPR);
  staticCanvas.height = Math.round(H * DPR);
  const c = sctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = c.createRadialGradient(W * 0.5, H * 0.6, 60, W * 0.5, H * 0.6, Math.max(W, H) * 0.75);
  g.addColorStop(0, '#20402c');
  g.addColorStop(0.55, '#1a3323');
  g.addColorStop(1, '#0e2016');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const lamp = c.createRadialGradient(W * 0.5, 430, 40, W * 0.5, 430, 430);
  lamp.addColorStop(0, 'rgba(255,240,200,0.07)');
  lamp.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = lamp;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(230,220,190,0.16)';
  c.lineWidth = 2;
  c.setLineDash([10, 9]);
  c.beginPath();
  c.ellipse(W * 0.5, 480, 420, 118, 0, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  if (noise.complete && noise.naturalWidth > 0) {
    c.globalAlpha = 0.05;
    c.fillStyle = c.createPattern(noise, 'repeat');
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
  }
  c.fillStyle = '#2a1a10';
  c.fillRect(0, 692, W, 28);
  c.fillStyle = 'rgba(220,180,120,0.28)';
  c.fillRect(0, 692, W, 2);
}

function frame() {
  const t = now();
  const dt = Math.min(0.033, Math.max(0.001, t - lastT));
  lastT = t;
  update(t, dt);
  const liftPx = easeLift(liftVal) * LIFT_PX + (phase === 'held' ? Math.sin(t * 2.2) * 3 : 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(staticCanvas, 0, 0, W, H);
  const revealed = lifted >= 0 && slotOf[lifted] === peaAt;
  const peaA = revealed ? Math.max(0, Math.min(1, (liftPx - 110) / 60)) : 0;
  if (peaA > 0) drawPea(CUPS[peaAt].cx, peaA, t);
  for (let i = 0; i < 3; i++) {
    let x = CUPS[slotOf[i]].cx;
    let hop = 0;
    let wobble = 0;
    if (shuffle && shuffle.cups && shuffle.cups.includes(i)) {
      const q = Math.min(1, Math.max(0, (t - shuffle.t0) / SWAP_T));
      const e = easeSwap(q);
      const role = shuffle.cups.indexOf(i);
      x = CUPS[shuffle.from[role]].cx + (CUPS[shuffle.to[role]].cx - CUPS[shuffle.from[role]].cx) * e;
      hop = Math.sin(q * Math.PI) * 46;
      wobble = Math.sin(q * Math.PI * 2) * 0.09;
    }
    const lift = i === lifted ? liftPx : 0;
    const footY = BASE_Y - lift - hop;
    const vel = Math.abs(prevFoot[i] - footY) / dt;
    prevFoot[i] = footY;
    drawShadow(x, lift, hop);
    if (vel > 240) {
      drawCup(x, footY + 14, wobble, i, 0.14);
      drawCup(x, footY + 30, wobble, i, 0.08);
    }
    drawCup(x, footY, wobble + (i === lifted ? Math.sin(Math.min(1, liftVal) * Math.PI) * 0.1 - liftVal * 0.04 : 0), i, 1);
  }
  if (chipA > 0) drawChip();
  requestAnimationFrame(frame);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildStatic();
}

document.querySelector('.stage').addEventListener('pointerdown', (e) => press(e.clientX, e.clientY));
window.addEventListener('resize', layout);
layout();
document.fonts.ready.then(buildStatic);
requestAnimationFrame(frame);
