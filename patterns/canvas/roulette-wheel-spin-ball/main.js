/**
 * A roulette wheel and ball. The rotor spins with an exponential decay towards a resting
 * speed and never stops; the ball runs the opposite way on the outer track, decelerates,
 * spirals inward with damped bounces off the deflector diamonds, is captured by a pocket
 * chosen for the current spin, and rides with the rotor until the next spin fades in. The
 * wheel geometry (pockets, numbers, frets, turret) is drawn every frame in the rotor
 * frame; the wooden bowl and track are pre-rendered once per resize.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11;          // seconds per spin
const OMEGA_W0 = 3.2;     // rad/s, rotor speed when the wheel is first spun up
const WHEEL_TAU = 4.0;    // seconds, rotor decay constant
const OMEGA_MIN = 0.55;   // rad/s, the rotor's resting speed
const OMEGA_B0 = 8.5;     // rad/s, ball speed against the rotor at launch
const BALL_TAU = 3.4;     // seconds, ball decay constant
const CAPTURE0 = 5.2;     // seconds into the spin when capture begins
const CAPTURE1 = 6.0;     // seconds into the spin when the ball is riding the pocket
// ---------------------------------------------------------------------------------------------

const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const SEG = (Math.PI * 2) / ORDER.length;
const POCKET_R = 0.62;
const OUTER_R = 0.86;
const NUM_R = 0.755;
const TRACK_R = 0.94;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let cx = 0;
let cy = 0;
let R = 100;
let bowl = null;

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
function lerpAngle(a, b, c) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * c;
}

const wheelAngle = (t) => OMEGA_W0 * WHEEL_TAU * (1 - Math.exp(-t / WHEEL_TAU)) + OMEGA_MIN * t;
const freeAngle = (t) => -OMEGA_B0 * BALL_TAU * (1 - Math.exp(-t / BALL_TAU));

function pocketIndex(loopIndex) {
  return Math.min(ORDER.length - 1, Math.floor(hash(loopIndex * 1.91 + 0.3) * ORDER.length));
}

function pocketAngle(t, p) {
  return wheelAngle(t) - Math.PI / 2 + (p + 0.5) * SEG;
}

function ballState(t) {
  const loop = Math.floor(t / LOOP);
  const tt = t - loop * LOOP;
  const p = pocketIndex(loop);
  const capture = smooth(CAPTURE0, CAPTURE1, tt);
  let angle;
  if (capture <= 0) angle = freeAngle(t);
  else angle = lerpAngle(freeAngle(t), pocketAngle(t, p), capture);

  const rTrack = R * TRACK_R;
  const rPocket = R * (POCKET_R + OUTER_R) / 2;
  let r = rTrack + (rPocket - rTrack) * smooth(2.4, 5.0, tt);
  for (const [tb, amp] of [[3.0, 15], [3.75, 11], [4.5, 8]]) {
    if (tt > tb) r += amp * unit * Math.max(0, Math.sin((tt - tb) * 17)) * Math.exp(-(tt - tb) * 6);
  }
  if (tt > CAPTURE1) r += 3 * unit * Math.max(0, Math.sin((tt - CAPTURE1) * 20)) * Math.exp(-(tt - CAPTURE1) * 7);

  const fadeIn = smooth(0, 0.25, tt);
  const fadeOut = 1 - smooth(10.0, 10.5, tt);
  return { loop, tt, p, angle, r, alpha: Math.min(fadeIn, fadeOut), settled: capture >= 1 };
}

function colourOf(n) {
  if (n === 0) return { fill: '#1e8a55', name: 'ZERO' };
  if (REDS.has(n)) return { fill: '#b3382e', name: 'RED' };
  return { fill: '#22262c', name: 'BLACK' };
}

function buildBowl() {
  bowl = document.createElement('canvas');
  const size = Math.ceil((R * 1.16 + 24) * 2);
  bowl.width = size;
  bowl.height = size;
  const g = bowl.getContext('2d');
  const c = size / 2;
  g.translate(c, c);

  // wooden bowl
  g.beginPath();
  g.arc(0, 0, R * 1.16, 0, Math.PI * 2);
  g.fillStyle = '#54371c';
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#77522a';
  g.stroke();
  g.beginPath();
  g.arc(0, 0, R * 1.06, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(255, 225, 170, 0.18)';
  g.lineWidth = 1.5;
  g.stroke();

  // ball track
  g.beginPath();
  g.arc(0, 0, R * 1.02, 0, Math.PI * 2);
  g.arc(0, 0, R * OUTER_R, 0, Math.PI * 2, true);
  g.fillStyle = '#20160c';
  g.fill();

  // deflector diamonds on the static bowl
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    g.save();
    g.translate(Math.cos(a) * R * TRACK_R, Math.sin(a) * R * TRACK_R);
    g.rotate(a + Math.PI / 4);
    g.fillStyle = '#c9a45e';
    g.fillRect(-4.5, -4.5, 9, 9);
    g.strokeStyle = '#6e5426';
    g.lineWidth = 1;
    g.strokeRect(-4.5, -4.5, 9, 9);
    g.restore();
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  cx = W > 900 ? W * 0.65 : W * 0.5;
  cy = H * 0.52;
  R = Math.max(120, Math.min(H * 0.34, W * 0.22));
  buildBowl();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);

  // felt vignette
  const felt = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, Math.max(W, H) * 0.75);
  felt.addColorStop(0, 'rgba(20, 90, 68, 0.55)');
  felt.addColorStop(1, 'rgba(6, 30, 23, 0)');
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.drawImage(bowl, -bowl.width / 2, -bowl.height / 2);

  const wa = wheelAngle(t);

  // pockets: coloured segments, frets and numbers in the rotor frame
  for (let i = 0; i < ORDER.length; i++) {
    const a0 = wa + i * SEG;
    const n = ORDER[i];
    ctx.beginPath();
    ctx.arc(0, 0, R * OUTER_R, a0, a0 + SEG);
    ctx.arc(0, 0, R * POCKET_R, a0 + SEG, a0, true);
    ctx.closePath();
    ctx.fillStyle = colourOf(n).fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(235, 225, 205, 0.5)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < ORDER.length; i++) {
    const a = wa + i * SEG;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * R * POCKET_R, Math.sin(a) * R * POCKET_R);
    ctx.lineTo(Math.cos(a) * R * OUTER_R, Math.sin(a) * R * OUTER_R);
    ctx.stroke();
  }
  ctx.font = '600 ' + Math.round(10 * unit) + 'px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2ede2';
  for (let i = 0; i < ORDER.length; i++) {
    const a = wa + (i + 0.5) * SEG;
    ctx.save();
    ctx.translate(Math.cos(a) * R * NUM_R, Math.sin(a) * R * NUM_R);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(String(ORDER[i]), 0, 0);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, R * POCKET_R, 0, Math.PI * 2);
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 4;
  ctx.stroke();

  // turret and spokes
  ctx.fillStyle = '#6b4a26';
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a643a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#54371c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const a = wa * 1.4 + (k * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * R * 0.08, Math.sin(a) * R * 0.08);
    ctx.lineTo(Math.cos(a) * R * 0.27, Math.sin(a) * R * 0.27);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = '#c9a45e';
  ctx.fill();

  // the ball
  const ball = ballState(t);
  if (ball.alpha > 0.02) {
    const bx = Math.cos(ball.angle) * ball.r;
    const by = Math.sin(ball.angle) * ball.r;
    ctx.globalAlpha = ball.alpha;
    ctx.beginPath();
    ctx.arc(bx, by, 7 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#f2ede2';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 30, 18, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx - 2 * unit, by - 2 * unit, 2 * unit, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // result banner and recent history
  const bannerX = W * 0.06;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (ball.settled) {
    const n = ORDER[ball.p];
    const col = colourOf(n);
    ctx.globalAlpha = smooth(CAPTURE1, CAPTURE1 + 0.4, ball.tt) * (1 - smooth(10.0, 10.5, ball.tt));
    ctx.beginPath();
    ctx.arc(bannerX + 12, H * 0.8 - 10, 12, 0, Math.PI * 2);
    ctx.fillStyle = col.fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 237, 226, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '600 30px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#f2ede2';
    ctx.fillText(n + ' ' + col.name, bannerX + 36, H * 0.8);
    ctx.font = '500 10px "Inter Var"';
    ctx.fillStyle = '#7ea895';
    ctx.fillText('THE BALL RESTS IN POCKET ' + String(ball.p + 1).padStart(2, '0'), bannerX + 36, H * 0.8 + 20);
    ctx.globalAlpha = 1;
  } else {
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#7ea895';
    ctx.fillText('RIEN NE VA PLUS — THE BALL IS IN FLIGHT', bannerX, H * 0.8);
  }
  // history chips from completed spins
  const done = ball.settled ? ball.loop : ball.loop - 1;
  for (let j = 0; j < 5; j++) {
    const k = done - j;
    if (k < 0) break;
    const n = ORDER[pocketIndex(k)];
    const col = colourOf(n);
    const chipX = bannerX + j * 44;
    ctx.beginPath();
    ctx.roundRect(chipX, H * 0.84, 36, 26, 5);
    ctx.fillStyle = col.fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 237, 226, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#f2ede2';
    ctx.textAlign = 'center';
    ctx.fillText(String(n), chipX + 18, H * 0.84 + 18);
    ctx.textAlign = 'left';
  }
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([
    document.fonts.load('600 10px "Inter Var"'),
    document.fonts.load('600 30px ui-monospace, Menlo, monospace'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
