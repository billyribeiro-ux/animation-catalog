/**
 * Foosball defence wall. Three rods of little players follow the pointer's height, snapping
 * between six detent stops on the side rail with a ratchet clack (each stop crossed flashes
 * its tick and jolts the rod). A ball ricochets through the gaps at constant speed, bouncing
 * off the rails, the rods and the players, counting blocks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 9;      // how fast a rod snaps toward its next stop
const STOPS = 6;       // detents on the rail
const PAD = 92;        // px kept clear of each rail for the stop range
const OFFSETS = [80, 0, -80]; // per-rod stagger so the rows slide differently
const PARKED = [1, 3, 2];     // stop each rod rests on before the pointer arrives
const SPEED = 330;     // ball speed, px per second
// ---------------------------------------------------------------------------------------------

const tableEl = document.querySelector('[data-table]');
const rods = [...document.querySelectorAll('[data-rod]')].map((el) => ({
  el,
  y: 0,
  target: 0,
  prevY: 0,
  jolt: 0,
  seated: true,
}));
const ballEl = document.querySelector('[data-ball]');
const ticksBox = document.querySelector('[data-ticks]');
const blocksEl = document.querySelector('[data-blocks]');

let W = 100;
let H = 100;
let tableTop = 0;
const stopYs = [];

function layout() {
  const r = tableEl.getBoundingClientRect();
  W = r.width;
  H = r.height;
  tableTop = r.top;
  stopYs.length = 0;
  for (let k = 0; k < STOPS; k++) stopYs.push(34 + PAD + (k * (H - (34 + PAD) * 2)) / (STOPS - 1));
  ticksBox.innerHTML = '';
  stopYs.forEach((y) => {
    const t = document.createElement('div');
    t.className = 'tick';
    t.style.top = `${y - 3}px`;
    ticksBox.appendChild(t);
  });
  rods.forEach((rod, i) => {
    rod.y = stopYs[PARKED[i]];
    rod.prevY = rod.y;
    rod.target = rod.y;
    rod.el.style.transform = `translateY(${rod.y.toFixed(1)}px)`;
  });
  bounds.right = W - 36;
  bounds.bottom = H - 40;
}
const bounds = { left: 36, right: W - 36, top: 40, bottom: H - 40 };
layout();
window.addEventListener('resize', layout);

const playersX = [
  [0.16, 0.42, 0.68],
  [0.28, 0.54, 0.8],
  [0.22, 0.5, 0.78],
];
const PLAYER_R = 17;
const BALL_R = 9.5;

const ball = { x: W * 0.6, y: H * 0.42, vx: SPEED * 0.6, vy: -SPEED * 0.65, squash: 0 };
let blocks = 0;

const pointer = { x: 0, y: 0, live: false };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY - tableTop;
  pointer.live = true;
});

function nearestStop(y) {
  let best = 0;
  for (let k = 1; k < STOPS; k++) if (Math.abs(stopYs[k] - y) < Math.abs(stopYs[best] - y)) best = k;
  return best;
}

const tickFlash = new Array(STOPS).fill(0);

function clack(rod, stopIndex) {
  rod.jolt = 1;
  tickFlash[stopIndex] = 1;
}

function block() {
  blocks += 1;
  blocksEl.textContent = String(blocks).padStart(2, '0');
  ball.squash = 1;
}

function reflect(ball, nx, ny) {
  const dot = ball.vx * nx + ball.vy * ny;
  ball.vx -= 2 * dot * nx;
  ball.vy -= 2 * dot * ny;
  const s = Math.hypot(ball.vx, ball.vy) || 1;
  ball.vx = (ball.vx / s) * SPEED;
  ball.vy = (ball.vy / s) * SPEED;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // rods: snap toward the stop nearest the pointer's height (staggered per rod)
  rods.forEach((rod, i) => {
    rod.prevY = rod.y;
    const wanted = pointer.live ? pointer.y + OFFSETS[i] : stopYs[PARKED[i]];
    const stop = nearestStop(wanted);
    const target = stopYs[stop];
    if (Math.abs(target - rod.target) > 1) rod.seated = false;
    rod.target = target;
    rod.y += (target - rod.y) * (1 - Math.exp(-dt * FOLLOW));
    stopYs.forEach((sy, k) => {
      if ((rod.prevY - sy) * (rod.y - sy) < 0) clack(rod, k);
    });
    if (!rod.seated && Math.abs(target - rod.y) < 3) {
      rod.seated = true;
      clack(rod, stop);
    }
    rod.jolt = Math.max(0, rod.jolt - dt * 3.4);
    const jitter = Math.sin(rod.jolt * 34) * 2.2 * rod.jolt;
    rod.el.style.transform = `translateY(${(rod.y + jitter).toFixed(1)}px)`;
  });

  for (let k = 0; k < STOPS; k++) {
    tickFlash[k] = Math.max(0, tickFlash[k] - dt * 3);
    const el = ticksBox.children[k];
    if (el) {
      el.style.opacity = (0.45 + 0.55 * tickFlash[k]).toFixed(2);
      el.style.transform = `scaleX(${(1 + 1.6 * tickFlash[k]).toFixed(2)})`;
    }
  }

  // ball: constant-speed ricochet off rails, rods and players
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.x < bounds.left + BALL_R) { ball.x = bounds.left + BALL_R; ball.vx = Math.abs(ball.vx); }
  if (ball.x > bounds.right - BALL_R) { ball.x = bounds.right - BALL_R; ball.vx = -Math.abs(ball.vx); }
  if (ball.y < bounds.top + BALL_R) { ball.y = bounds.top + BALL_R; ball.vy = Math.abs(ball.vy); }
  if (ball.y > bounds.bottom - BALL_R) { ball.y = bounds.bottom - BALL_R; ball.vy = -Math.abs(ball.vy); }

  rods.forEach((rod, i) => {
    const dyb = ball.y - rod.y;
    if (Math.abs(dyb) < BALL_R + 6) {
      const dir = dyb === 0 ? 1 : Math.sign(dyb);
      ball.y = rod.y + dir * (BALL_R + 6);
      if (Math.sign(ball.vy) === -dir) {
        ball.vy = Math.abs(ball.vy) * dir;
        rod.jolt = Math.max(rod.jolt, 0.5);
      }
    }
    playersX[i].forEach((fx) => {
      const px = fx * W;
      const py = rod.y + 34;
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < BALL_R + PLAYER_R && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = px + nx * (BALL_R + PLAYER_R);
        ball.y = py + ny * (BALL_R + PLAYER_R);
        reflect(ball, nx, ny);
        const a = (Math.random() - 0.5) * 0.3;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const vx = ball.vx * ca - ball.vy * sa;
        const vy = ball.vx * sa + ball.vy * ca;
        ball.vx = vx;
        ball.vy = vy;
        block();
      }
    });
  });

  ball.squash = Math.max(0, ball.squash - dt * 6);
  const sc = 1 + ball.squash * 0.3;
  ballEl.style.transform = `translate(${ball.x.toFixed(1)}px, ${ball.y.toFixed(1)}px) scale(${sc.toFixed(2)})`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
