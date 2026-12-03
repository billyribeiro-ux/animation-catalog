/**
 * Free kick seen from above, broadcast view. The ball follows a precomputed cubic Bézier
 * whose control points shape the Magnus curl: it starts straight at the jumping wall, then
 * bends away into the top corner while the keeper dives the wrong way. Every frame is a
 * pure function of the clock, so the curl reads at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRE = 0.9; // seconds of the run-up pause with the aim ring pulsing
const FLIGHT = 1.05; // seconds of ball flight
const HOLD = 1.8; // seconds the goal celebration holds before the fade
const FADE = 0.5; // seconds of black fade at the loop point
const LOOP = PRE + FLIGHT + HOLD + FADE;
const STATS = [
  ['9.4 REV/S', '34 KM/H', '24 M'],
  ['8.2 REV/S', '31 KM/H', '27 M'],
  ['10.6 REV/S', '36 KM/H', '21 M'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const flashEl = document.querySelector('[data-flash]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1;
let statics = null;
const SX = [], SY = [], SPN = [];
let N = 0, ballR = 10;
const P = [[0.4, 0.8], [0.615, 0.55], [0.665, 0.315], [0.565, 0.155]];
let goalAt = 0, lastText = '', flashOn = false, lastLoop = -1;

function build() {
  SX.length = SY.length = SPN.length = 0;
  const steps = 160;
  const p0 = [P[0][0] * W, P[0][1] * H];
  const p1 = [P[1][0] * W, P[1][1] * H];
  const p2 = [P[2][0] * W, P[2][1] * H];
  const p3 = [P[3][0] * W, P[3][1] * H];
  let spin = 0;
  for (let k = 0; k <= steps; k++) {
    const u = k / steps;
    const a = (1 - u) * (1 - u) * (1 - u);
    const b = 3 * u * (1 - u) * (1 - u);
    const c = 3 * u * u * (1 - u);
    const d = u * u * u;
    const x = a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0];
    const y = a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1];
    if (k > 0) {
      const dx = x - SX[k - 1], dy = y - SY[k - 1];
      spin += Math.hypot(dx, dy) / ballR;
    }
    SX.push(x);
    SY.push(y);
    SPN.push(spin);
  }
  N = SX.length;
  goalAt = PRE + FLIGHT * 0.97;
}

function paintStatics() {
  statics = document.createElement('canvas');
  statics.width = canvas.width;
  statics.height = canvas.height;
  const c = statics.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bandW = W / 9;
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i % 2 ? '#12271a' : '#0f2114';
    c.fillRect(i * bandW, 0, bandW + 1, H);
  }
  c.strokeStyle = 'rgba(233,239,230,0.8)';
  c.lineWidth = 2.5;
  const line = (x1, y1, x2, y2) => {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };
  const rect = (x, y, w, h) => {
    c.strokeRect(x, y, w, h);
  };
  line(W * 0.28, H * 0.17, W * 0.74, H * 0.17);
  rect(W * 0.34, H * 0.17, W * 0.34, H * 0.19);
  rect(W * 0.42, H * 0.17, W * 0.18, H * 0.09);
  c.fillStyle = 'rgba(233,239,230,0.8)';
  c.beginPath();
  c.arc(W * 0.51, H * 0.30, 3, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(W * 0.51, H * 0.30, W * 0.1, Math.PI * 0.18, Math.PI * 0.82);
  c.stroke();
  c.beginPath();
  c.arc(W * 0.4, H * 0.8, 3.5, 0, Math.PI * 2);
  c.fill();
  // goal frame and net
  const gx0 = W * 0.43, gx1 = W * 0.6, gy = H * 0.17;
  c.strokeStyle = 'rgba(233,239,230,0.9)';
  c.lineWidth = 4;
  line(gx0, gy, gx0, H * 0.1);
  line(gx1, gy, gx1, H * 0.1);
  line(gx0, H * 0.1, gx1, H * 0.1);
  c.save();
  c.beginPath();
  c.rect(gx0, H * 0.1, gx1 - gx0, gy - H * 0.1);
  c.clip();
  c.strokeStyle = 'rgba(233,239,230,0.22)';
  c.lineWidth = 1;
  for (let x = gx0 - (gy - H * 0.1); x < gx1 + (gy - H * 0.1); x += 9) {
    line(x, H * 0.1, x + (gy - H * 0.1), gy);
    line(x, gy, x + (gy - H * 0.1), H * 0.1);
  }
  c.restore();
  const vig = c.createRadialGradient(W / 2, H * 0.42, H * 0.3, W / 2, H * 0.42, H);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,8,4,0.55)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ballR = Math.max(8, Math.min(11, H * 0.015));
  build();
  paintStatics();
}

function drawMan(x, y, kit, hop) {
  const yy = y - hop;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.ellipse(x, yy, 5.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c99e78';
  ctx.beginPath();
  ctx.arc(x, yy - 10, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function render(nowSec) {
  const t = nowSec % LOOP;
  const alpha = Math.min(1, t / 0.2, Math.max(0, (LOOP - t) / FADE));

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(statics, 0, 0, W, H);

  // the wall: jumps together just after the kick, sways while it waits
  const hopP = Math.max(0, Math.min(1, (t - PRE - 0.05) / 0.45));
  const hop = Math.sin(hopP * Math.PI) * 10;
  for (let i = 0; i < 4; i++) {
    const wx = W * (0.505 + i * 0.03) + Math.sin(nowSec * 1.4 + i * 1.7) * 1.5;
    drawMan(wx, H * 0.505, '#e8e6df', i < 4 ? hop : 0);
  }
  // keeper: dives late toward the corner, never arrives
  const dive = Math.max(0, Math.min(1, (t - PRE - 0.32) / 0.62));
  drawMan(W * (0.5 + 0.085 * dive * dive), H * (0.185 + dive * 0.008), '#e0b13c', 0);

  // flight position
  const u = Math.max(0, Math.min(1, (t - PRE) / FLIGHT));
  const e = 1 - Math.pow(1 - u, 1.08);
  const fi = e * (N - 1);
  const i0 = fi | 0, fr = fi - i0;
  const bx = SX[i0] + (SX[i0 + 1] - SX[i0]) * fr;
  const by = SY[i0] + (SY[i0 + 1] - SY[i0]) * fr;
  const spin = SPN[i0] + (SPN[i0 + 1] - SPN[i0]) * fr;

  if (t < PRE) {
    // pulsing aim ring while the kicker settles over the ball
    ctx.strokeStyle = 'rgba(216,242,200,' + (0.3 + 0.2 * Math.sin(nowSec * 5)).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(SX[0], SY[0], 15 + 5 * Math.sin(nowSec * 5), 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // the curl, drawn as a fading trail behind the ball
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let chunk = 0; chunk < 3; chunk++) {
      const a = Math.max(0, i0 - 90) + chunk * 30, b = a + 30;
      if (a >= i0) break;
      ctx.strokeStyle = 'rgba(240,246,236,' + (0.05 + chunk * 0.09).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(SX[a], SY[a]);
      for (let k = a + 1; k <= Math.min(b, i0); k++) ctx.lineTo(SX[k], SY[k]);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(bx + 3, by + 6, ballR * 0.9, ballR * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#f4f6f0';
    ctx.beginPath();
    ctx.arc(bx, by, ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20261e';
    for (let k = 0; k < 2; k++) {
      const a = spin + k * Math.PI;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * ballR * 0.5, by + Math.sin(a) * ballR * 0.5, ballR * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // net ripple at the moment of the goal
  const rq = (t - goalAt) / 0.55;
  if (rq > 0 && rq < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(W * 0.43, H * 0.1, W * 0.17, H * 0.07);
    ctx.clip();
    ctx.strokeStyle = 'rgba(240,246,236,' + (0.5 * (1 - rq)).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(SX[N - 1], SY[N - 1], (rq * 0.9 + k * 0.16) * 44, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const loopNo = Math.floor(nowSec / LOOP);
  if (loopNo !== lastLoop) {
    const s = STATS[loopNo % STATS.length];
    readoutEl.innerHTML = 'SPIN <b>' + s[0] + '</b> · ' + s[1] + ' · ' + s[2];
    lastLoop = loopNo;
  }
  const inFlash = t > goalAt + 0.15 && t < goalAt + 1.55;
  if (inFlash !== flashOn) {
    flashEl.classList.toggle('on', inFlash);
    flashOn = inFlash;
  }
}

layout();
render(0);
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
