/**
 * Yarn ball trail. A ball of yarn eases toward the pointer (or wanders on its own when the
 * hand rests), rolling as it goes and unspooling a twisted thread along its exact route.
 * Double-click reels the whole route back in: the thread shortens into the ball as it
 * retraces its path. Pure canvas 2D.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_RATE = 4.2;   // how eagerly the ball chases the pointer (1/s)
const POINT_GAP = 6;       // px of ball travel between recorded thread points
const REWIND_SPEED = 1100; // px of thread reeled in per second
const MAX_POINTS = 1000;   // the spool auto-rewinds past this count
const BALL_R = 16;         // ball radius, px
const PX_PER_CM = 5.2;     // rough scale: 1 cm of world per 5.2 px
const WANDER_AFTER = 3.0;  // seconds of stillness before the ball wanders off
const TAIL_TICKS = 9;      // dash frequency of the ply twist
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lengthEl = document.querySelector('[data-length]');
const stateEl = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function resize() {
  W = stage.clientWidth || 2;
  H = stage.clientHeight || 2;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

// --- State ------------------------------------------------------------------------------------
const ball = { x: W * 0.5, y: H * 0.52 };
const points = []; // { x, y, l } cumulative length along the route
let roll = 0;
let mode = 'wander'; // 'wander' | 'follow' | 'rewind'
let rewindL = 0;
let lastMove = -10;
let fluff = [];

function pushPoint(x, y) {
  const last = points[points.length - 1];
  const l = last ? last.l + Math.hypot(x - last.x, y - last.y) : 0;
  points.push({ x, y, l });
  roll += POINT_GAP / BALL_R;
  if (points.length > MAX_POINTS) startRewind();
}

function startRewind() {
  if (mode === 'rewind' || points.length < 6) return;
  mode = 'rewind';
  rewindL = points[points.length - 1].l;
  stateEl.textContent = 'rewinding';
}

window.addEventListener('dblclick', startRewind);

let px = -1;
let py = -1;

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  lastMove = performance.now() / 1000;
  if (mode !== 'rewind') {
    mode = 'follow';
    stateEl.textContent = 'following';
  }
});

// --- Update -----------------------------------------------------------------------------------
function update(now, dt) {
  if (mode === 'rewind') {
    rewindL = Math.max(0, rewindL - REWIND_SPEED * dt);
    while (points.length > 1 && points[points.length - 1].l > rewindL) points.pop();
    if (points.length <= 1) {
      points.length = 0;
      mode = 'wander';
      stateEl.textContent = 'wandering';
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2;
        fluff.push({
          x: ball.x,
          y: ball.y,
          vx: Math.cos(a) * 60 * Math.random(),
          vy: Math.sin(a) * 60 * Math.random() - 30,
          t0: now,
        });
      }
      if (fluff.length > 40) fluff.splice(0, fluff.length - 40);
    } else {
      // Park the ball exactly on the remaining thread end.
      const end = points[points.length - 1];
      const prev = points[points.length - 2];
      const seg = Math.max(0.001, end.l - prev.l);
      const f = Math.min(1, (rewindL - prev.l) / seg);
      ball.x = prev.x + (end.x - prev.x) * f;
      ball.y = prev.y + (end.y - prev.y) * f;
    }
    return;
  }

  let tx;
  let ty;
  if (mode === 'follow' && now - lastMove < WANDER_AFTER) {
    tx = px >= 0 ? px : W * 0.5;
    ty = py >= 0 ? py : H * 0.52;
  } else {
    if (mode === 'follow') {
      mode = 'wander';
      stateEl.textContent = 'wandering';
    }
    tx = W * 0.5 + Math.cos(now * 0.5) * 74;
    ty = H * 0.52 + Math.sin(now * 0.34) * 48;
  }
  const k = 1 - Math.exp(-dt * FOLLOW_RATE);
  const nx = ball.x + (tx - ball.x) * k;
  const ny = ball.y + (ty - ball.y) * k;
  const moved = Math.hypot(nx - ball.x, ny - ball.y);
  ball.x = nx;
  ball.y = ny;
  if (moved > 0.01) {
    roll += moved / BALL_R;
    const last = points[points.length - 1];
    if (!last || Math.hypot(nx - last.x, ny - last.y) >= POINT_GAP) pushPoint(nx, ny);
  }
}

// --- Render -----------------------------------------------------------------------------------
function drawThread(now) {
  const n = points.length;
  if (n < 2) return;
  const path = new Path2D();
  path.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < n - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    path.quadraticCurveTo(points[i].x, points[i].y, mx, my);
  }
  path.lineTo(points[n - 1].x, points[n - 1].y);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#b8552f';
  ctx.lineWidth = 3.4;
  ctx.stroke(path);
  // Ply twist: a lighter strand dashed along the same path, drifting as the thread pays out.
  ctx.strokeStyle = 'rgba(255, 196, 160, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([TAIL_TICKS, 13]);
  ctx.lineDashOffset = -points[n - 1].l * 0.8;
  ctx.stroke(path);
  ctx.setLineDash([]);

  // A lazy curl at the live end while the thread is paying out.
  if (mode !== 'rewind' && n > 3) {
    const a = points[n - 1];
    const b = points[n - 4];
    const ang = Math.atan2(a.y - b.y, a.x - b.x);
    const wag = Math.sin(now * 2.1) * 0.5;
    ctx.strokeStyle = '#b8552f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R + 5, ang + wag, ang + wag + 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R + 9, ang + wag + 2.6, ang + wag + 4.2);
    ctx.stroke();
  }
}

function drawBall(now) {
  const r = BALL_R * (1 + 0.03 * Math.sin(now * 2));
  // Shadow.
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#3a2a18';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + r * 0.95, r * 1.05, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Body.
  const grad = ctx.createRadialGradient(ball.x - r * 0.4, ball.y - r * 0.45, r * 0.15, ball.x, ball.y, r);
  grad.addColorStop(0, '#d8794e');
  grad.addColorStop(0.65, '#c05f36');
  grad.addColorStop(1, '#94411f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Winding strands, rotating with the roll.
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = k % 2 ? 'rgba(255, 226, 200, 0.35)' : 'rgba(84, 34, 14, 0.4)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y, r * 0.88, r * (0.4 + 0.14 * (k % 3)), roll * 0.5 + k * 1.05, 0.4, 4.4);
    ctx.stroke();
  }
  // Highlight and stray fibres.
  ctx.strokeStyle = 'rgba(255, 244, 230, 0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r * 0.78, Math.PI * 1.05, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = '#d98a5e';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 3; k++) {
    const a = roll * 0.3 + k * 2.1;
    ctx.beginPath();
    ctx.moveTo(ball.x + Math.cos(a) * r * 0.96, ball.y + Math.sin(a) * r * 0.96);
    ctx.lineTo(ball.x + Math.cos(a) * (r + 5), ball.y + Math.sin(a) * (r + 5));
    ctx.stroke();
  }
}

function render(now, dt) {
  ctx.clearRect(0, 0, W, H);
  drawThread(now);
  drawBall(now);

  // Fluff burst when a rewind completes.
  ctx.fillStyle = '#d98a5e';
  for (let i = fluff.length - 1; i >= 0; i--) {
    const f = fluff[i];
    const age = now - f.t0;
    if (age > 0.8) {
      fluff.splice(i, 1);
      continue;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    ctx.globalAlpha = (1 - age / 0.8) * 0.7;
    ctx.fillRect(f.x, f.y, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;

  const totalL = points.length ? points[points.length - 1].l : 0;
  lengthEl.textContent = `${(totalL / PX_PER_CM / 100).toFixed(2)} m`;
}

let lastFrame = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;
  update(now, dt);
  render(now, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
