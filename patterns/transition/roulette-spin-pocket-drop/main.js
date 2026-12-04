/**
 * Roulette transition. Clicking spin sends the wheel into a decelerating turn while the ball
 * orbits the rim the opposite way, rattles on the deflectors, drops into a pocket and rides
 * it until the wheel stops. The winning pocket then bursts outward — pockets fly apart over
 * a fading table — and the winner's view settles in behind. A control returns to the table.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_TURNS = 4.2; // wheel revolutions before it stops
const SPIN_TIME = 2.1; // seconds from launch to wheel stop
const DROP_AT = 1.35; // seconds when the ball drops into its pocket
const RATTLE = 0.3; // seconds of rattling on the rim before the drop
const BURST_TIME = 0.7; // seconds for the pockets to fly apart
const WIN_NUMBER = 17; // the pocket the ball drops into
// ---------------------------------------------------------------------------------------------

const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const SEGS = ORDER.length;
const SEG = (Math.PI * 2) / SEGS;
const WIN_INDEX = ORDER.indexOf(WIN_NUMBER);

const canvas = document.querySelector('[data-wheel]');
const ctx = canvas.getContext('2d');
const slot = document.querySelector('[data-slot]');
const viewA = document.querySelector('#table');
const viewB = document.querySelector('#winner');
const spinBtn = document.querySelector('[data-spin]');
const againBtn = document.querySelector('[data-again]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
const wheel = { x: 0, y: 0, R: 10 };

let mode = 'idle'; // 'idle' | 'spin' | 'burst' | 'done'
let theta = 2.1;
let spinT0 = 0;
let thetaStart = 0;
let thetaDelta = 0;
let ballA0 = 0;
let burstT0 = 0;
let prevNow = 0;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const r = slot.getBoundingClientRect();
  wheel.x = r.left + r.width / 2;
  wheel.y = r.top + r.height / 2;
  wheel.R = r.width / 2 - 8;
}

function drawWheel(burstP, ball) {
  const { x: cx, y: cy, R } = wheel;
  ctx.save();
  ctx.globalAlpha = 1 - burstP;
  // wooden bowl
  const bowl = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.18);
  bowl.addColorStop(0, '#261b14');
  bowl.addColorStop(1, '#120d0a');
  ctx.fillStyle = bowl;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.16, 0, Math.PI * 2);
  ctx.fill();
  // gold rim and deflector diamonds
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#d9b45a';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.07, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8cf8a';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.3;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * R * 1.07, cy + Math.sin(a) * R * 1.07);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  // pockets
  for (let i = 0; i < SEGS; i++) {
    const n = ORDER[i];
    const a0 = theta + i * SEG;
    const mid = a0 + SEG / 2;
    const fly = burstP * (150 + (i % 5) * 60);
    const fx = cx + Math.cos(mid) * fly;
    const fy = cy + Math.sin(mid) * fly;
    ctx.beginPath();
    ctx.arc(fx, fy, R * 0.97, a0, a0 + SEG);
    ctx.arc(fx, fy, R * 0.42, a0 + SEG, a0, true);
    ctx.closePath();
    ctx.fillStyle = n === 0 ? '#1f7a4a' : RED.has(n) ? '#a52332' : '#16161d';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(217,180,90,0.5)';
    ctx.stroke();
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(mid + Math.PI / 2);
    ctx.fillStyle = 'rgba(245,240,230,0.92)';
    ctx.font = `600 ${Math.max(10, Math.round(R * 0.055))}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), R * 0.74, 0);
    ctx.restore();
  }
  // hub
  const cone = ctx.createRadialGradient(cx - R * 0.1, cy - R * 0.12, R * 0.05, cx, cy, R * 0.42);
  cone.addColorStop(0, '#f0dfae');
  cone.addColorStop(0.6, '#c9a24a');
  cone.addColorStop(1, '#8a6a24');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a24';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = theta * 0.5 + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.1, cy + Math.sin(a) * R * 0.1);
    ctx.lineTo(cx + Math.cos(a) * R * 0.38, cy + Math.sin(a) * R * 0.38);
    ctx.stroke();
  }
  ctx.fillStyle = '#241a14';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9b45a';
  ctx.stroke();
  // expanding payout ring during the burst
  if (burstP > 0) {
    ctx.globalAlpha = (1 - burstP) * 0.7;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#e8cf8a';
    ctx.beginPath();
    ctx.arc(cx, cy, R * (1.07 + burstP * 0.6), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // ball
  if (ball) {
    const bx = cx + Math.cos(ball.a) * ball.r;
    const by = cy + Math.sin(ball.a) * ball.r;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#f5f2ea';
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(6, R * 0.035), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(50, now - prevNow);
  prevNow = now;
  let burstP = 0;
  let ball = null;
  if (mode === 'idle') {
    theta += dt * 0.00009;
  } else if (mode === 'spin') {
    const ms = SPIN_TIME * 1000;
    const p = Math.min(1, (now - spinT0) / ms);
    const ease = 1 - ((1 - p) ** 3);
    theta = thetaStart + thetaDelta * ease;
    const dropT = spinT0 + DROP_AT * 1000;
    const targetOff = (WIN_INDEX + 0.5) * SEG;
    const pocketR = wheel.R * 0.55;
    const rimR = wheel.R * 1.02;
    if (now < dropT - RATTLE * 1000) {
      ball = { a: ballA0 + (now - spinT0) * 0.0042, r: rimR };
    } else if (now < dropT) {
      const k = (now - (dropT - RATTLE * 1000)) / (RATTLE * 1000);
      const ride = theta + targetOff;
      const orbit = ballA0 + (now - spinT0) * 0.0042;
      let dA = ride - orbit;
      dA = Math.atan2(Math.sin(dA), Math.cos(dA));
      ball = { a: orbit + dA * k, r: rimR + (pocketR - rimR) * k + Math.sin(now * 0.09) * 6 * (1 - k) };
    } else {
      ball = { a: theta + targetOff, r: pocketR };
    }
    if (p >= 1) {
      mode = 'burst';
      burstT0 = now;
      viewB.style.visibility = 'visible';
      gsap.to(viewA, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' });
    }
  } else if (mode === 'burst') {
    burstP = Math.min(1, (now - burstT0) / (BURST_TIME * 1000));
    if (burstP >= 1) mode = 'done';
  }
  ctx.clearRect(0, 0, W, H);
  if (mode !== 'done') drawWheel(burstP, mode === 'spin' ? ball : null);
  requestAnimationFrame(frame);
}

spinBtn.addEventListener('click', () => {
  if (mode !== 'idle') return;
  mode = 'spin';
  spinT0 = performance.now();
  thetaStart = theta;
  thetaDelta = -Math.PI * 2 * SPIN_TURNS;
  ballA0 = theta + Math.PI;
});

againBtn.addEventListener('click', () => {
  if (mode !== 'done') return;
  mode = 'idle';
  viewB.style.visibility = 'hidden';
  gsap.to(viewA, { autoAlpha: 1, duration: 0.45, ease: 'power1.out' });
});

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
