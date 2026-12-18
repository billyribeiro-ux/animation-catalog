/**
 * Cup and ball. The pointer is the hand: the turned-beech cup follows it on a stiff spring
 * while the red lacquer ball pendulums beneath on waxed string. Pointer travel winds the
 * swing up; once enough swing is banked, holding the pointer low and still trips the catch —
 * the ball leaps up and seats in the mouth with a rattle. A click releases it for another go.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PATH_CATCH = 950;   // px of pointer travel that winds the swing up enough for the catch
const PARK_MS = 80;       // how still the pointer must be held before the catch can trip
const PARK_LOW = 0.6;     // pointer height (fraction of the stage) below which the catch trips
const FOLLOW_MIN_X = 0.52; // once the catch is armed, hold the follow target at least this far
                           // across the stage: right of the copy panel, so the cup and the
                           // seated ball stay in the open through the catch
const STRING_LEN = 236;   // string length in 720p units
const DAMP = 1.5;         // pendulum damping
const SEAT_MS = 240;      // flight of the ball into the mouth
const RATTLE_TAU = 0.5;   // seconds for the rattle to die away
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const vbar = document.querySelector('[data-vbar]');
const vlabel = document.querySelector('[data-vlabel]');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

let W = 1;
let H = 1;
let DPR = 1;
let U = 1; // drawing unit: 1 at 720p, scaled up a touch so the toy fills the frame

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = (H / 720) * 1.15;
}

const P = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, init: false };
const T = { x: 0, y: 0, set: false };
const pen = { th: 0, w: 0 };
const V = {
  vigor: 0, path: 0, inside: false,
  px: -1, py: -1, pt: 0,
  mode: 'hang', seatAt: 0, from: null, side: 1, done: 0,
};

window.addEventListener('pointermove', (e) => {
  if (V.px >= 0) V.path += Math.hypot(e.clientX - V.px, e.clientY - V.py);
  V.px = e.clientX;
  V.py = e.clientY;
  V.pt = e.timeStamp;
  V.inside = true;
  // Once the sweep has armed the catch, keep the follow target right of the copy panel so the
  // cup never parks behind it and the seated ball stays in the open.
  const floorX = V.path >= PATH_CATCH ? W * FOLLOW_MIN_X : W * 0.2;
  T.x = clamp(e.clientX, floorX, W * 0.78);
  T.y = clamp(e.clientY, H * 0.3, H * 0.62);
  T.set = true;
});

window.addEventListener('pointerdown', () => {
  if (V.mode === 'seated' || V.mode === 'fly') {
    V.mode = 'hang';
    V.vigor = 0;
    V.gesture = 0;
  }
});

new ResizeObserver(resize).observe(stage);
resize();

// Tilted-cup anchor points in world space.
function anchors() {
  const tilt = cupTilt();
  const sx = Math.sin(tilt);
  const cx = Math.cos(tilt);
  return {
    tilt,
    hook: { x: P.x + 46 * U * sx, y: P.y - 46 * U * cx },
    mouth: { x: P.x + 152 * U * sx, y: P.y - 152 * U * cx },
  };
}

function cupTilt() {
  let tilt = clamp(pen.th * 0.22, -0.3, 0.3);
  if (V.mode === 'seated') {
    const t = (performance.now() - V.done) / 1000;
    tilt += Math.sin(t * 30) * 0.1 * Math.exp(-t / RATTLE_TAU);
  }
  return tilt;
}

// The hanging ball's position from the pendulum angle.
function hangPos() {
  const a = anchors();
  return {
    x: a.hook.x + Math.sin(pen.th) * STRING_LEN * U,
    y: a.hook.y + Math.cos(pen.th) * STRING_LEN * U,
  };
}

function seatCurve(a) {
  const from = V.from;
  const ctrl = {
    x: a.mouth.x + V.side * 84 * U,
    y: a.mouth.y - 130 * U + (from.y - a.mouth.y) * 0.2,
  };
  return { from, ctrl, end: { x: a.mouth.x, y: a.mouth.y + 3 * U } };
}

function ballPos(now) {
  const a = anchors();
  if (V.mode === 'hang') return hangPos();
  const c = seatCurve(a);
  const t = clamp((now - V.seatAt) / SEAT_MS, 0, 1);
  const s = t * t * (3 - 2 * t);
  const u = 1 - s;
  const wob =
    V.mode === 'seated' ? Math.sin((now - V.done) / 1000 * 30) * 3 * U * Math.exp(-(now - V.done) / 1000 / RATTLE_TAU) : 0;
  return {
    x: u * u * c.from.x + 2 * u * s * c.ctrl.x + s * s * c.end.x + wob,
    y: u * u * c.from.y + 2 * u * s * c.ctrl.y + s * s * c.end.y,
  };
}

function physics(dt) {
  if (!P.init) {
    P.x = W * 0.54;
    P.y = H * 0.33;
    P.init = true;
  }
  const steps = Math.max(1, Math.min(8, Math.ceil(dt / 0.008)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const px = P.x;
    const py = P.y;
    const pvx = P.vx;
    const pvy = P.vy;
    if (T.set) {
      const k = 1 - Math.exp(-h * 11);
      P.x += (T.x - P.x) * k;
      P.y += (T.y - P.y) * k;
    }
    P.vx = (P.x - px) / h;
    P.vy = (P.y - py) / h;
    P.ax = clamp((P.vx - pvx) / h, -6000, 6000);
    P.ay = clamp((P.vy - pvy) / h, -6000, 6000);
    const g = 2200;
    let acc =
      -((g / STRING_LEN) * Math.sin(pen.th)) -
      (P.ax * Math.cos(pen.th) + P.ay * Math.sin(pen.th)) / STRING_LEN -
      DAMP * pen.w;
    acc = clamp(acc, -80, 80);
    pen.w += acc * h;
    pen.th += pen.w * h;
    pen.th = clamp(pen.th, -2.6, 2.6);
  }
}

function drawBall(x, y) {
  const r = 25 * U;
  const g = ctx.createRadialGradient(x - 8 * U, y - 9 * U, 2 * U, x, y, r * 1.15);
  g.addColorStop(0, '#ef8264');
  g.addColorStop(0.4, '#c23a2b');
  g.addColorStop(1, '#7c1d13');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 230, 0.85)';
  ctx.beginPath();
  ctx.arc(x - 9 * U, y - 10 * U, 3.4 * U, 0, Math.PI * 2);
  ctx.fill();
}

function drawScene(now) {
  const a = anchors();
  const ball = ballPos(now);

  // Workshop wall and shelf.
  const wall = ctx.createRadialGradient(W * 0.54, H * 0.4, 60, W * 0.54, H * 0.5, H * 1.1);
  wall.addColorStop(0, '#f6efdd');
  wall.addColorStop(1, '#e2d5b4');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(120, 96, 56, 0.1)';
  ctx.lineWidth = 1;
  for (let x = 40; x < W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H * 0.78);
    ctx.stroke();
  }
  ctx.fillStyle = '#d8c69f';
  ctx.fillRect(0, H * 0.78, W, H * 0.22);
  ctx.fillStyle = 'rgba(90, 66, 34, 0.25)';
  ctx.fillRect(0, H * 0.78, W, 4);
  // A couple of quiet props on the shelf.
  ctx.fillStyle = '#b39463';
  ctx.beginPath();
  ctx.ellipse(W * 0.12, H * 0.74, 26 * U, 34 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(W * 0.12, H * 0.74, 10 * U, 34 * U, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e2d5b4';
  ctx.fill();
  ctx.fillStyle = '#9c7f52';
  ctx.beginPath();
  ctx.ellipse(W * 0.2, H * 0.755, 18 * U, 18 * U, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft shadow under the toy.
  ctx.fillStyle = 'rgba(90, 66, 34, 0.16)';
  ctx.beginPath();
  ctx.ellipse(P.x, H * 0.815, 120 * U, 14 * U, 0, 0, Math.PI * 2);
  ctx.fill();

  // String: taut while hanging, paid out slack while the ball flies or sits.
  ctx.strokeStyle = '#4a3826';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.moveTo(a.hook.x, a.hook.y);
  if (V.mode === 'hang') {
    ctx.lineTo(ball.x, ball.y);
  } else {
    ctx.quadraticCurveTo((a.hook.x + ball.x) / 2 + 18 * U, (a.hook.y + ball.y) / 2 + 26 * U, ball.x, ball.y);
  }
  ctx.stroke();

  drawBall(ball.x, ball.y);

  // Hand, grip stick and cup (drawn over the string so it reads as passing behind).
  ctx.save();
  ctx.translate(P.x, P.y);
  ctx.rotate(a.tilt);
  ctx.strokeStyle = '#6e4d26';
  ctx.lineWidth = 11 * U;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 8 * U);
  ctx.lineTo(0, -50 * U);
  ctx.stroke();
  ctx.fillStyle = '#8a6236';
  ctx.beginPath();
  ctx.ellipse(0, -56 * U, 26 * U, 10 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createLinearGradient(-46 * U, 0, 46 * U, 0);
  body.addColorStop(0, '#a5793f');
  body.addColorStop(0.45, '#d2a568');
  body.addColorStop(1, '#8a6236');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-24 * U, -60 * U);
  ctx.bezierCurveTo(-54 * U, -84 * U, -42 * U, -128 * U, -36 * U, -146 * U);
  ctx.lineTo(36 * U, -146 * U);
  ctx.bezierCurveTo(42 * U, -128 * U, 54 * U, -84 * U, 24 * U, -60 * U);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a3014';
  ctx.beginPath();
  ctx.ellipse(0, -146 * U, 36 * U, 9.5 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6e4a22';
  ctx.lineWidth = 4 * U;
  ctx.stroke();
  ctx.restore();

  // Hand knob over the string.
  const hand = ctx.createRadialGradient(P.x - 4 * U, P.y - 5 * U, 2, P.x, P.y, 15 * U);
  hand.addColorStop(0, '#a5793f');
  hand.addColorStop(1, '#6e4d26');
  ctx.fillStyle = hand;
  ctx.beginPath();
  ctx.arc(P.x, P.y, 14 * U, 0, Math.PI * 2);
  ctx.fill();

  // Front rim over the seated ball, plus the little tick sparks of the rattle.
  if (V.mode === 'seated') {
    ctx.save();
    ctx.translate(P.x, P.y);
    ctx.rotate(a.tilt);
    ctx.strokeStyle = '#b98d52';
    ctx.lineWidth = 7 * U;
    ctx.beginPath();
    ctx.ellipse(0, -146 * U, 36 * U, 9.5 * U, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
    const t = (now - V.done) / 450;
    if (t < 1) {
      ctx.strokeStyle = `rgba(180, 55, 42, ${1 - t})`;
      ctx.lineWidth = 2.5 * U;
      for (let k = 0; k < 4; k++) {
        const ang = -0.9 + k * 0.6;
        const r0 = (42 + t * 16) * U;
        ctx.beginPath();
        ctx.moveTo(a.mouth.x + Math.cos(ang) * r0, a.mouth.y + Math.sin(ang) * r0);
        ctx.lineTo(a.mouth.x + Math.cos(ang) * (r0 + 9 * U), a.mouth.y + Math.sin(ang) * (r0 + 9 * U));
        ctx.stroke();
      }
    }
  }
}

let prev = performance.now();
let lastPct = -1;

function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  V.vigor = clamp(V.path / PATH_CATCH, 0, 1);

  // The catch trips on a banked swing held low and still.
  if (V.mode === 'hang' && V.inside && now - V.pt > PARK_MS && V.py / H > PARK_LOW && V.vigor >= 1) {
    V.mode = 'fly';
    V.seatAt = now;
    V.from = hangPos();
    V.side = Math.sign(V.from.x - anchors().hook.x) || 1;
  }
  if (V.mode === 'fly' && now - V.seatAt >= SEAT_MS) {
    V.mode = 'seated';
    V.done = now;
  }

  physics(dt);

  const pct = Math.round(clamp(V.mode === 'hang' ? V.vigor : 1, 0, 1) * 100);
  if (pct !== lastPct) {
    lastPct = pct;
    vbar.style.width = pct + '%';
  }
  // Name the state the drawing shows: the ball hanging at rest, mid-swing on the string, or seated.
  let label;
  if (V.mode === 'hang') {
    label = Math.abs(pen.th) > 0.12 || Math.abs(pen.w) > 0.6 ? 'swinging' : 'hang';
  } else {
    label = V.mode === 'fly' ? 'leaping' : 'seated';
  }
  if (vlabel.textContent !== label) vlabel.textContent = label;

  drawScene(now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
