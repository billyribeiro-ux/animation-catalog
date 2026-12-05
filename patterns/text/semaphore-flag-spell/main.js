/**
 * Semaphore flag spell. A signalman fills the frame, snapping two flags from arm position
 * to arm position down the word; every settled pose locks the next letter into the readout
 * below. The arms move as a pure function of the loop clock; the cloth chases each arm
 * through a spring and whips with a decaying ripple after every snap.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SIGNAL'; // the word spelled, one pose per letter
const FIRST_T = 0.2; // seconds of rest before the first snap
const STEP_S = 0.8; // seconds per letter: snap, settle, read
const SNAP_S = 0.16; // seconds one snap takes
const LOCK_AT = 0.3; // seconds after a snap when the letter locks into the readout
const REST_HOLD = 1.9; // seconds the finished word holds before standing down
const RETURN_S = 0.55; // seconds the arms take to return to rest
const WHIP = 9; // px of cloth whip at full amplitude
// ---------------------------------------------------------------------------------------------

const N = WORD.length;
const LOOP = FIRST_T + N * STEP_S + REST_HOLD + RETURN_S;
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 * t - 2) * (2 * t - 2) / 2);

// Eight arm positions, degrees clockwise from vertical up.
const POS = { 1: 225, 2: 135, 3: 315, 4: 45, 5: 270, 6: 90, 7: 0, 8: 180 };
const CODE = {
  A: [1, 2], B: [1, 3], C: [1, 4], D: [1, 5], E: [1, 6], F: [1, 7], G: [2, 3],
  H: [2, 4], I: [2, 5], J: [2, 6], K: [2, 7], L: [3, 4], M: [3, 5], N: [3, 6],
  O: [3, 7], P: [4, 5], Q: [4, 6], R: [4, 7], S: [5, 6], T: [5, 7], U: [6, 7],
  V: [3, 8], W: [4, 8], X: [6, 8], Y: [5, 8], Z: [7, 8],
};
const REST = [POS[1], POS[2]];
const poseOf = (ch) => CODE[ch].map((p) => POS[p]);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const posLabel = document.querySelector('[data-pos]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const slots = WORD.split('').map((ch) => {
  const el = document.createElement('span');
  el.textContent = ch;
  readout.appendChild(el);
  return el;
});

let W = 1;
let H = 1;
let u = 1;
function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
}

const snapStart = (k) => FIRST_T + k * STEP_S;
const lockAt = (k) => snapStart(k) + LOCK_AT;
const returnStart = FIRST_T + N * STEP_S + REST_HOLD;
const LAST = poseOf(WORD[N - 1]);

// Arms: a pure function of the loop clock.
function armTargets(t) {
  if (t < FIRST_T) return { a: [...REST], k: -1 };
  if (t >= returnStart) {
    const p = easeInOut(Math.min(1, (t - returnStart) / RETURN_S));
    return { a: [lerp(LAST[0], REST[0], p), lerp(LAST[1], REST[1], p)], k: -1 };
  }
  const k = Math.min(N - 1, Math.floor((t - FIRST_T) / STEP_S));
  const target = poseOf(WORD[k]);
  const from = k === 0 ? REST : poseOf(WORD[k - 1]);
  const e = easeOutBack(Math.min(1, (t - snapStart(k)) / SNAP_S));
  return { a: [lerp(from[0], target[0], e), lerp(from[1], target[1], e)], k };
}

// Cloth: each flag chases its arm through a spring; snaps bump the ripple amplitude.
const flag = { a: [...REST], v: [0, 0], amp: 0 };
let prevK = -1;

function drawFlag(hx, hy, ang, side, time) {
  const len = 74 * u;
  const wd = 64 * u;
  const rad = (ang * Math.PI) / 180;
  const ux = Math.sin(rad);
  const uy = -Math.cos(rad);
  const vx = -uy;
  const vy = ux;
  const idle = 0.15;
  const w1 = Math.sin(time * 21 + side * 2.1) * WHIP * u * (flag.amp + idle);
  const w2 = Math.sin(time * 17 + side * 1.3 + 1) * WHIP * u * (flag.amp + idle);
  const p0 = [hx - vx * wd / 2, hy - vy * wd / 2];
  const p1 = [hx + vx * wd / 2, hy + vy * wd / 2];
  const p2 = [p1[0] + ux * len + vx * w1, p1[1] + uy * len + vy * w1];
  const p3 = [p0[0] + ux * len + vx * w2, p0[1] + uy * len + vy * w2];
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.lineTo(p1[0], p1[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.closePath();
  ctx.fillStyle = '#f2c440';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.lineTo(p3[0], p3[1]);
  ctx.closePath();
  ctx.fillStyle = '#d1352e';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.lineTo(p1[0], p1[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.lineTo(p3[0], p3[1]);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(8, 14, 22, 0.4)';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
}

function drawFigure(time, angles) {
  const cx = W * 0.5;
  const cy = H * 0.46;
  const t = time % LOOP;
  // ghost letter of the current pose
  if (t >= FIRST_T && t < returnStart) {
    const k = Math.min(N - 1, Math.floor((t - FIRST_T) / STEP_S));
    ctx.save();
    ctx.font = `900 ${Math.round(380 * u)}px "Mona Sans Var", "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(244, 241, 234, 0.055)';
    ctx.fillText(WORD[k], cx, cy + 60 * u);
    ctx.restore();
  }
  // legs and torso
  ctx.fillStyle = '#1d2c3f';
  ctx.beginPath();
  ctx.roundRect(cx - 56 * u, cy + 104 * u, 112 * u, 86 * u, 22 * u);
  ctx.fill();
  ctx.fillStyle = '#233449';
  ctx.beginPath();
  ctx.roundRect(cx - 78 * u, cy - 116 * u, 156 * u, 228 * u, 36 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = '#e9e4d8';
  ctx.fillRect(cx - 44 * u, cy - 120 * u, 88 * u, 16 * u);
  // head and cap
  ctx.fillStyle = '#2b3d55';
  ctx.beginPath();
  ctx.arc(cx, cy - 158 * u, 36 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e9e4d8';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 180 * u, 39 * u, 15 * u, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#16273a';
  ctx.fillRect(cx - 39 * u, cy - 172 * u, 78 * u, 8 * u);
  // arms, gloves, flags
  const shoulders = [[cx - 54 * u, cy - 102 * u], [cx + 54 * u, cy - 102 * u]];
  const len = 168 * u;
  for (let side = 0; side < 2; side++) {
    const rad = (angles[side] * Math.PI) / 180;
    const hx = shoulders[side][0] + Math.sin(rad) * len;
    const hy = shoulders[side][1] - Math.cos(rad) * len;
    ctx.strokeStyle = '#24344a';
    ctx.lineWidth = 13 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulders[side][0], shoulders[side][1]);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    drawFlag(hx, hy, angles[side], side, time);
    ctx.fillStyle = '#e9e4d8';
    ctx.beginPath();
    ctx.arc(hx, hy, 10 * u, 0, TAU);
    ctx.fill();
  }
}

function drawSea(time) {
  ctx.strokeStyle = 'rgba(200, 220, 240, 0.09)';
  ctx.lineWidth = 2 * u;
  for (let row = 0; row < 2; row++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 42) {
      const y = H * (0.9 + row * 0.04) + Math.sin(x * 0.012 + time * (0.5 + row * 0.2) + row * 2) * 7 * u;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(242, 196, 64, ${0.5 + 0.4 * Math.sin(time * 2.2)})`;
  ctx.beginPath();
  ctx.arc(W * 0.84, H * 0.9, 3 * u, 0, TAU);
  ctx.fill();
}

function render(now, dt) {
  const t = now % LOOP;
  const { a: angles, k } = armTargets(t);
  if (k !== prevK) {
    if (k >= 0) flag.amp = 1;
    prevK = k;
  }
  flag.amp *= Math.exp(-3.2 * dt);
  // cloth springs chase the arms
  for (let side = 0; side < 2; side++) {
    flag.v[side] += (angles[side] - flag.a[side]) * 90 * dt;
    flag.v[side] *= Math.exp(-6 * dt);
    flag.a[side] += flag.v[side] * dt;
  }

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c1a29');
  bg.addColorStop(0.6, '#0a1622');
  bg.addColorStop(1, '#060e17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawSea(now);
  drawFigure(now, flag.a);

  if (k >= 0) {
    posLabel.textContent = `${WORD[k]} · POS ${CODE[WORD[k]][0]}-${CODE[WORD[k]][1]}`;
  } else {
    posLabel.textContent = t >= returnStart ? 'WORD MADE · STAND DOWN' : 'REST';
  }
}

let locked = 0;
let faded = false;
let lastNow = 0;
function tick(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - lastNow));
  lastNow = now;
  const t = now % LOOP;
  while (locked < N && t >= lockAt(locked) && t < returnStart) {
    slots[locked].classList.add('on');
    locked++;
  }
  const wantFade = t >= returnStart;
  if (wantFade !== faded) {
    faded = wantFade;
    if (faded) {
      readout.classList.add('fade');
    } else {
      slots.forEach((el) => el.classList.remove('on'));
      locked = 0;
      readout.classList.remove('fade');
    }
  }
  render(now, dt);
  requestAnimationFrame(tick);
}

await Promise.all([document.fonts.load('800 100px "Mona Sans Var"'), document.fonts.ready]);
layout();
window.addEventListener('resize', layout);
requestAnimationFrame(tick);
