/**
 * Skee-ball ramp rolls. Press the ball and drag up the alley: the pace of the drag picks the
 * ring — a soft roll dies on the felt, a quick roll lofts the ball in an arc onto the rings,
 * and a firm one lands the century ring: the ring lights up, the counter spins and tickets
 * rattle out of the brass slot. Pure 2D canvas, drag-driven.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAGE_W = 1280;
const STAGE_H = 720;
const LAUNCH_AT = 115; // drag px up the lane that releases the ball
const RING10_SPEED = 240; // pointer px/s that reaches the ten ring
const RING100_SPEED = 430; // pointer px/s that reaches the century ring
const FLIGHT_S = 1.3; // seconds of the lofted arc to the hundred ring
const TICKET_N = 10; // tickets per hundred ring
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const LANE_TOP = 358;
const LANE_BOT = 640;
const REST_X = 940;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const zone = document.querySelector('[data-zone]');
const ticketsEl = document.querySelector('[data-tickets]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let viewS = 1;
let viewOX = 0;
let viewOY = 0;
let board = null;
let gradBall = null;
let gradGlow100 = null;
let gradGlow10 = null;

const reels = [...document.querySelectorAll('[data-reel]')].map((el) => {
  const stk = document.createElement('span');
  stk.className = 'stk';
  for (let d = 0; d < 10; d++) {
    const i = document.createElement('i');
    i.textContent = String(d);
    stk.appendChild(i);
  }
  el.appendChild(stk);
  return stk;
});
function setScore(v) {
  const s = String(Math.max(0, Math.min(999, Math.round(v)))).padStart(3, '0');
  for (let k = 0; k < 3; k++) {
    reels[k].style.transform = 'translateY(' + -(s.charCodeAt(k) - 48) + 'em)';
  }
}
setScore(0);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let grab = false;
let startY = 0;
let prevPointerY = 0;
let lastMoveT = 0;
let dragUp = 0;
let emaSpeed = 0;
let ballY = LANE_BOT;
let prevBallY = LANE_BOT;
let rollAngle = 0;
let launched = false;
let flightT0 = 0;
let tier = 0;
let seated = false;
let landT = 0;
let lastScore = 0;
let ejectedN = 0;
const ticketBorn = [];
const ticketY = [];
const ticketR = [];

function paintBoard() {
  const w = canvas.width;
  const h = canvas.height;
  board = document.createElement('canvas');
  board.width = w;
  board.height = h;
  const b = board.getContext('2d');
  b.setTransform(DPR * viewS, 0, 0, DPR * viewS, DPR * viewOX, DPR * viewOY);
  const x0 = -viewOX / viewS;
  const y0 = -viewOY / viewS;
  const cw = w / DPR / viewS;
  const ch = h / DPR / viewS;
  b.fillStyle = '#171310';
  b.fillRect(x0, y0, cw, ch);
  const pool = b.createRadialGradient(940, 380, 60, 940, 380, 620);
  pool.addColorStop(0, 'rgba(255,178,92,0.20)');
  pool.addColorStop(1, 'rgba(255,178,92,0)');
  b.fillStyle = pool;
  b.fillRect(x0, y0, cw, ch);
  b.fillStyle = 'rgba(0,0,0,0.5)';
  b.fillRect(x0, 700, cw, y0 + ch - 700);
  // base cabinet
  b.fillStyle = '#1b2440';
  b.beginPath();
  b.roundRect(700, 640, 480, 62, 8);
  b.fill();
  b.strokeStyle = 'rgba(190,150,80,0.55)';
  b.lineWidth = 2;
  b.stroke();
  // lane felt
  const lane = b.createLinearGradient(0, 356, 0, 700);
  lane.addColorStop(0, '#1a2748');
  lane.addColorStop(1, '#26395f');
  b.fillStyle = lane;
  b.beginPath();
  b.moveTo(770, 700);
  b.lineTo(1110, 700);
  b.lineTo(1036, 356);
  b.lineTo(844, 356);
  b.closePath();
  b.fill();
  b.strokeStyle = 'rgba(10,16,32,0.55)';
  b.lineWidth = 2;
  for (const pair of [[840, 877], [940, 940], [1040, 1003]]) {
    b.beginPath();
    b.moveTo(pair[0], 700);
    b.lineTo(pair[1], 356);
    b.stroke();
  }
  const r = rng(7001);
  b.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 60; i++) {
    const fy = 360 + r() * 336;
    const halfW = 96 + ((fy - 356) * (170 - 96)) / 344;
    const fx = 940 + (r() * 2 - 1) * halfW;
    b.fillRect(fx, fy, 2, 2);
  }
  // ramp lip
  b.strokeStyle = '#2e4374';
  b.lineWidth = 10;
  b.beginPath();
  b.ellipse(940, 358, 94, 12, 0, Math.PI, TAU);
  b.stroke();
  b.strokeStyle = 'rgba(140,170,230,0.35)';
  b.lineWidth = 2;
  b.beginPath();
  b.ellipse(940, 355, 92, 10, 0, Math.PI, TAU);
  b.stroke();
  // brass rails
  const railL = b.createLinearGradient(770, 700, 844, 356);
  railL.addColorStop(0, '#8a6a34');
  railL.addColorStop(1, '#d9b26a');
  b.strokeStyle = railL;
  b.lineWidth = 9;
  b.beginPath();
  b.moveTo(766, 704);
  b.lineTo(840, 352);
  b.stroke();
  const railR = b.createLinearGradient(1110, 700, 1036, 356);
  railR.addColorStop(0, '#8a6a34');
  railR.addColorStop(1, '#d9b26a');
  b.strokeStyle = railR;
  b.lineWidth = 9;
  b.beginPath();
  b.moveTo(1114, 704);
  b.lineTo(1040, 352);
  b.stroke();
  b.strokeStyle = 'rgba(255,236,180,0.5)';
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(764, 700);
  b.lineTo(838, 350);
  b.stroke();
  b.beginPath();
  b.moveTo(1116, 700);
  b.lineTo(1042, 350);
  b.stroke();
  // backboard
  b.fillStyle = '#121a2e';
  b.beginPath();
  b.roundRect(782, 116, 316, 246, 14);
  b.fill();
  b.strokeStyle = 'rgba(190,150,80,0.7)';
  b.lineWidth = 3;
  b.stroke();
  // rings
  const ringCols = ['#22335c', '#182444', '#22335c', '#182444', '#14203c'];
  const radii = [96, 76, 56, 36, 16];
  for (let i = 0; i < 5; i++) {
    b.fillStyle = ringCols[i];
    b.beginPath();
    b.arc(940, 240, radii[i], 0, TAU);
    b.fill();
  }
  b.strokeStyle = 'rgba(190,150,80,0.9)';
  b.lineWidth = 2;
  for (const rr of [16, 36, 56, 76]) {
    b.beginPath();
    b.arc(940, 240, rr, 0, TAU);
    b.stroke();
  }
  b.strokeStyle = '#b28c4e';
  b.lineWidth = 3;
  b.beginPath();
  b.arc(940, 240, 96, 0, TAU);
  b.stroke();
  b.fillStyle = 'rgba(240,230,200,0.85)';
  b.font = '600 10px "Inter Var", Inter, sans-serif';
  b.textAlign = 'center';
  for (const lab of [['100', 244], ['50', 266], ['30', 286], ['20', 306], ['10', 326]]) {
    b.fillText(lab[0], 940, lab[1]);
  }
  // ticket box
  const boxG = b.createLinearGradient(0, 592, 0, 668);
  boxG.addColorStop(0, '#c9a35c');
  boxG.addColorStop(1, '#8a6a34');
  b.fillStyle = boxG;
  b.beginPath();
  b.roundRect(1156, 592, 94, 76, 8);
  b.fill();
  b.strokeStyle = 'rgba(70,50,20,0.7)';
  b.lineWidth = 2;
  b.stroke();
  b.fillStyle = '#140e08';
  b.beginPath();
  b.roundRect(1164, 614, 78, 12, 4);
  b.fill();
  b.fillStyle = 'rgba(60,40,16,0.9)';
  b.font = '600 9px "Inter Var", Inter, sans-serif';
  b.fillText('TICKETS', 1203, 660);
  b.fillStyle = '#241a10';
  b.beginPath();
  b.roundRect(1140, 668, 124, 12, 4);
  b.fill();
  // vignette
  const gv = b.createRadialGradient(x0 + cw / 2, y0 + ch / 2, Math.min(cw, ch) * 0.4, x0 + cw / 2, y0 + ch / 2, Math.max(cw, ch) * 0.75);
  gv.addColorStop(0, 'rgba(8,6,4,0)');
  gv.addColorStop(1, 'rgba(8,6,4,0.5)');
  b.fillStyle = gv;
  b.fillRect(x0, y0, cw, ch);
}

function placeZone() {
  zone.style.left = 880 * viewS + viewOX + 'px';
  zone.style.top = 580 * viewS + viewOY + 'px';
  zone.style.width = 120 * viewS + 'px';
  zone.style.height = 120 * viewS + 'px';
}

function resize() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(320, window.innerHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  viewS = Math.min(w / STAGE_W, h / STAGE_H);
  viewOX = (w - STAGE_W * viewS) / 2;
  viewOY = (h - STAGE_H * viewS) / 2;
  gradBall = ctx.createRadialGradient(-9, -10, 4, 0, 0, 26);
  gradBall.addColorStop(0, '#f5f7fa');
  gradBall.addColorStop(0.4, '#c3cad6');
  gradBall.addColorStop(0.75, '#7e8798');
  gradBall.addColorStop(1, '#3f4654');
  gradGlow100 = ctx.createRadialGradient(940, 244, 4, 940, 244, 60);
  gradGlow100.addColorStop(0, 'rgba(255,202,116,0.9)');
  gradGlow100.addColorStop(0.4, 'rgba(255,190,96,0.34)');
  gradGlow100.addColorStop(1, 'rgba(255,190,84,0)');
  gradGlow10 = ctx.createRadialGradient(940, 326, 4, 940, 326, 52);
  gradGlow10.addColorStop(0, 'rgba(255,190,84,0.45)');
  gradGlow10.addColorStop(1, 'rgba(255,190,84,0)');
  paintBoard();
  placeZone();
}
window.addEventListener('resize', resize);

function toDesignY(e) {
  return (e.clientY - viewOY) / viewS;
}
zone.addEventListener('pointerdown', (e) => {
  // a new roll: the ball returns to the lane, rings clear, the counter winds back
  launched = false;
  seated = false;
  tier = 0;
  ballY = LANE_BOT;
  prevBallY = LANE_BOT;
  dragUp = 0;
  if (lastScore !== 0) {
    setScore(0);
    lastScore = 0;
  }
  grab = true;
  startY = toDesignY(e);
  prevPointerY = startY;
  lastMoveT = performance.now();
  emaSpeed = 0;
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  if (!grab) return;
  const y = toDesignY(e);
  const nowT = performance.now();
  const dtm = Math.max(0.008, (nowT - lastMoveT) / 1000);
  const sp = Math.abs(y - prevPointerY) / dtm;
  emaSpeed = emaSpeed * 0.6 + sp * 0.4;
  prevPointerY = y;
  lastMoveT = nowT;
  dragUp = Math.max(0, startY - y);
});
window.addEventListener('pointerup', () => {
  grab = false;
});
window.addEventListener('pointercancel', () => {
  grab = false;
});

function update(dt, t) {
  if (grab && !launched) {
    prevBallY = ballY;
    ballY = Math.max(LANE_TOP, Math.min(LANE_BOT, LANE_BOT - dragUp * 2.55));
    rollAngle += (prevBallY - ballY) / 12;
    if (dragUp >= LAUNCH_AT && emaSpeed >= RING10_SPEED) {
      launched = true;
      tier = emaSpeed >= RING100_SPEED ? 100 : 10;
      flightT0 = t;
    }
  } else if (!grab && !launched && ballY < LANE_BOT - 0.5) {
    prevBallY = ballY;
    ballY += (LANE_BOT - ballY) * Math.min(1, dt * 3.2);
    rollAngle += (prevBallY - ballY) / 12;
  }

  if (launched && !seated) {
    const dur = tier === 100 ? FLIGHT_S : FLIGHT_S * 0.8;
    const ft = Math.min(1, (t - flightT0) / dur);
    rollAngle += dt * 2.4;
    if (ft >= 1) {
      seated = true;
      landT = t;
    }
  }

  if (seated) {
    const p = Math.min(1, (t - landT) / 0.7);
    const e = 1 - Math.pow(1 - p, 3);
    const v = Math.round(tier * e);
    if (v !== lastScore) {
      setScore(v);
      lastScore = v;
    }
    if (ejectedN < TICKET_N && t > landT + 0.25 + ejectedN * 0.09) {
      ticketBorn.push(t);
      ticketY.push(618);
      ticketR.push(0);
      ejectedN++;
      ticketsEl.textContent = 'TICKETS ' + String(ejectedN).padStart(2, '0');
    }
  }

  // the ticket stack glides down the face of the box, each new one emerging at the slot
  const glide = Math.min(1, dt * 14);
  for (let i = 0; i < ticketY.length; i++) {
    const slot = ejectedN - 1 - i;
    const targetY = 626 + Math.min(slot, 3) * 20 + Math.max(0, slot - 3) * 6;
    const targetR = slot % 2 === 0 ? -3 : 3;
    ticketY[i] += (targetY - ticketY[i]) * glide;
    ticketR[i] += (targetR - ticketR[i]) * glide;
  }
}

// the lofted flight: a quick rise to an apex well above the rings, a float, then a
// gravity drop into the seated spot, so a mid-flight frame reads clear of the target
function flightPoint(f, tier) {
  const hundred = tier === 100;
  const peakY = hundred ? 112 : 206;
  const endY = hundred ? 246 : 326;
  const riseEnd = hundred ? 0.72 : 0.6;
  const drift = hundred ? 26 : 10;
  let y;
  if (f < riseEnd) {
    const u = f / riseEnd;
    y = LANE_TOP + (peakY - LANE_TOP) * (1 - (1 - u) * (1 - u));
  } else {
    const u = (f - riseEnd) / (1 - riseEnd);
    y = peakY + (endY - peakY) * u * u;
  }
  return { x: REST_X + Math.sin(Math.PI * f) * drift, y };
}

// faint arc trail along the part of the flight already flown
function drawTrail(f, tier) {
  const N = 26;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let px = null;
  let py = null;
  for (let k = 0; k <= N; k++) {
    const p = flightPoint((f * k) / N, tier);
    if (px !== null) {
      const a = k / N;
      ctx.strokeStyle = 'rgba(255,224,170,' + (0.04 + 0.26 * a * a).toFixed(3) + ')';
      ctx.lineWidth = 1.5 + 1.8 * a;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    px = p.x;
    py = p.y;
  }
}

function drawBall(x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 26, r / 26);
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, TAU);
  ctx.fillStyle = gradBall;
  ctx.fill();
  ctx.rotate(rot);
  ctx.strokeStyle = 'rgba(62,72,88,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0.4, 2.4);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x - r * 0.34, y - r * 0.4, r * 0.16, 0, TAU);
  ctx.fill();
}

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (board) ctx.drawImage(board, 0, 0);
  ctx.setTransform(DPR * viewS, 0, 0, DPR * viewS, DPR * viewOX, DPR * viewOY);

  if (!launched) {
    const s = 1 - ((LANE_BOT - ballY) / (LANE_BOT - LANE_TOP)) * 0.28;
    const r = 26 * s;
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(REST_X, ballY + r * 0.82, r * 1.15, r * 0.34, 0, 0, TAU);
    ctx.fill();
    drawBall(REST_X, ballY, r, rollAngle);
  }

  if (seated) {
    const p2 = tier === 100 ? { x: 940, y: 244 } : { x: 940, y: 326 };
    const pulse = 0.86 + 0.14 * Math.sin(t * 2.6);
    ctx.globalAlpha = (tier === 100 ? 0.85 : 0.3) * pulse;
    ctx.fillStyle = tier === 100 ? gradGlow100 : gradGlow10;
    ctx.beginPath();
    ctx.arc(p2.x, p2.y, tier === 100 ? 60 : 52, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (tier === 100) {
      // the century ring, plainly lit: a bright amber hoop inside a soft halo
      ctx.save();
      ctx.strokeStyle = 'rgba(255,196,104,' + (0.3 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(940, 240, 16, 0, TAU);
      ctx.stroke();
      ctx.shadowColor = 'rgba(255,190,90,0.95)';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#ffce7e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(940, 240, 16, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const fp = (t - landT) / 0.45;
    if (fp < 1) {
      ctx.strokeStyle = 'rgba(255,214,130,' + ((1 - fp) * 0.9).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, 16 + fp * 44, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,170,' + ((1 - fp) * 0.8).toFixed(3) + ')';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.35;
        const r1 = 18;
        const r2 = 18 + (1 - fp) * 26;
        ctx.beginPath();
        ctx.moveTo(p2.x + Math.cos(a) * r1, p2.y + Math.sin(a) * r1);
        ctx.lineTo(p2.x + Math.cos(a) * r2, p2.y + Math.sin(a) * r2);
        ctx.stroke();
      }
    }
    drawBall(p2.x, p2.y, 26 * 0.6, rollAngle);
    if (tier === 100) {
      // the seated ball catches the ring light
      const warm = ctx.createRadialGradient(p2.x, p2.y - 3, 2, p2.x, p2.y, 26);
      warm.addColorStop(0, 'rgba(255,216,146,0.65)');
      warm.addColorStop(0.55, 'rgba(255,190,104,0.3)');
      warm.addColorStop(1, 'rgba(255,190,104,0)');
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, 26, 0, TAU);
      ctx.fill();
    }
    if (t - landT < 0.22) {
      // the arc trail dissolves into the landing
      ctx.globalAlpha = 1 - (t - landT) / 0.22;
      drawTrail(1, tier);
      ctx.globalAlpha = 1;
    }
  }

  if (launched && !seated) {
    const dur = tier === 100 ? FLIGHT_S : FLIGHT_S * 0.8;
    const ft = Math.min(1, (t - flightT0) / dur);
    const p = flightPoint(ft, tier);
    let bs;
    if (tier === 100) {
      bs = ft < 0.5 ? 0.78 + (0.52 - 0.78) * (ft * 2) : 0.52 + (0.6 - 0.52) * ((ft - 0.5) * 2);
    } else {
      bs = ft < 0.5 ? 0.78 + (0.66 - 0.78) * (ft * 2) : 0.66 + (0.62 - 0.66) * ((ft - 0.5) * 2);
    }
    drawTrail(ft, tier);
    drawBall(p.x, p.y, 26 * bs, rollAngle);
  }

  // tickets rattling out of the brass slot, cascading down the face of the box —
  // one drawn ticket per counted ticket, each whole and stamped GOOD FOR 10
  for (let i = 0; i < ticketBorn.length; i++) {
    const age = t - ticketBorn[i];
    const wig = age < 0.3 ? Math.sin(age * 46 + i * 2) * 2.4 * (1 - age / 0.3) : 0;
    ctx.save();
    ctx.translate(1201 - (i % 2) * 7 + wig * 0.6, ticketY[i]);
    ctx.rotate(((ticketR[i] + wig) * Math.PI) / 180);
    ctx.fillStyle = '#f3ecd8';
    ctx.strokeStyle = 'rgba(120,90,40,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-38, -10, 76, 20, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b23a2a';
    ctx.font = '700 9px "Inter Var", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOOD FOR 10', 0, 3);
    ctx.restore();
  }
  ctx.textAlign = 'left';
}

resize();
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;
  const t = nowMs / 1000; // one division: the clock enters here in seconds
  update(dt, t);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
