/**
 * Plinko drop board. Scroll checkpoints release balls one after another into a pegged
 * board; a fixed-step physics integrator running on the wall clock bounces them across
 * the pegs into scored slots, where they rest and feed the tally in the copy column.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALL_COUNT = 14; // balls waiting above the board
const PEG_ROWS = 8; // rows of pegs the balls scatter across
const SLOT_COUNT = 9; // scoring slots along the floor
const MULTS = [26, 9, 3, 1, 0.4, 1, 3, 9, 26]; // slot payouts, left to right
const RESTITUTION = 0.5; // bounciness of a peg hit
const GRAVITY = 1560; // px/s^2 in board space
const STEP = 1 / 240; // physics substep, seconds
const RELEASE_START = 0.05; // scroll progress of the first release
const RELEASE_SPAN = 0.76; // scroll fraction across which all balls release
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const stats = {
  dropped: document.querySelector('[data-dropped]'),
  landed: document.querySelector('[data-landed]'),
  pay: document.querySelector('[data-return]'),
};

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

const board = {
  x: 0, y: 0, w: 0, h: 0, pad: 26, pegR: 4.5, ballR: 10,
  slotW: 0, left: 0, rowTop: 0, rowGap: 0, slotsTop: 0, floorY: 0, dropX: 0,
};
let pegs = [];
let pegFlash = [];
const balls = new Array(BALL_COUNT).fill(null);
const scored = new Array(SLOT_COUNT).fill(0);
let dropped = 0;
let landedN = 0;
let payback = 0;

const seedRnd = (seed) => {
  let s = seed % 2147483647 || 7;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  board.w = Math.max(380, Math.min(W * 0.44, 620));
  board.h = Math.min(H * 0.84, board.w * 1.16);
  board.x = W - board.w - Math.max(26, W * 0.05);
  board.y = (H - board.h) / 2;
  const gridW = board.w - board.pad * 2;
  board.left = board.x + board.pad;
  board.slotW = gridW / SLOT_COUNT;
  board.pegR = Math.max(3.2, board.slotW * 0.075);
  board.ballR = board.slotW * 0.19;
  board.rowGap = board.slotW * 0.62;
  board.rowTop = board.y + board.h * 0.13;
  board.dropX = board.left + gridW / 2;
  pegs = [];
  pegFlash = [];
  for (let r = 0; r < PEG_ROWS; r++) {
    const count = Math.min(4 + r, SLOT_COUNT + 1);
    const y = board.rowTop + r * board.rowGap;
    for (let i = 0; i < count; i++) {
      pegs.push([board.dropX + (i - (count - 1) / 2) * board.slotW, y]);
      pegFlash.push(0);
    }
  }
  board.slotsTop = board.rowTop + (PEG_ROWS - 1) * board.rowGap + board.slotW * 1.25;
  board.floorY = board.y + board.h - board.slotW * 1.15;
  // Finished balls stay in their slots; falling balls go back to the gate.
  for (const b of balls) {
    if (!b) continue;
    if (b.rest) {
      b.x = board.left + (b.slot + 0.5) * board.slotW;
      b.y = board.floorY - board.ballR;
    } else {
      b.x = board.dropX + (b.rnd() - 0.5) * 12;
      b.y = board.y + 20;
      b.vx = (b.rnd() - 0.5) * 60;
      b.vy = 60;
    }
  }
}

function spawn(i) {
  const rnd = seedRnd(97 + i * 131);
  balls[i] = {
    x: board.dropX + (rnd() - 0.5) * 14,
    y: board.y + 20,
    vx: (rnd() - 0.5) * 70,
    vy: 50,
    rnd,
    rest: false,
    slot: -1,
    calm: 0,
  };
  dropped++;
  stats.dropped.textContent = String(dropped).padStart(2, '0');
}

function settle(b) {
  b.rest = true;
  const slot = Math.max(0, Math.min(SLOT_COUNT - 1, Math.floor((b.x - board.left) / board.slotW)));
  b.slot = slot;
  scored[slot]++;
  payback += MULTS[slot];
  landedN++;
  stats.landed.textContent = String(landedN).padStart(2, '0');
  stats.pay.textContent = `${payback.toFixed(1)}×`;
}

function physics(dt) {
  const r = board.ballR;
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    if (!b || b.rest) continue;
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const L = board.left + r;
    const R = board.x + board.w - board.pad - r;
    if (b.x < L) { b.x = L; b.vx = Math.abs(b.vx) * RESTITUTION; }
    else if (b.x > R) { b.x = R; b.vx = -Math.abs(b.vx) * RESTITUTION; }
    // pegs
    for (let k = 0; k < pegs.length; k++) {
      const dx = b.x - pegs[k][0];
      const dy = b.y - pegs[k][1];
      const rr = r + board.pegR;
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        b.x = pegs[k][0] + nx * rr;
        b.y = pegs[k][1] + ny * rr;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= (1 + RESTITUTION) * dot * nx;
          b.vy -= (1 + RESTITUTION) * dot * ny;
          b.vx += (b.rnd() - 0.5) * 30;
          pegFlash[k] = 1;
        }
      }
    }
    // slot dividers
    for (let k = 1; k < SLOT_COUNT; k++) {
      const dx0 = board.left + k * board.slotW;
      if (Math.abs(b.x - dx0) < r + 2.5 && b.y > board.slotsTop - r) {
        const cy = Math.min(Math.max(b.y, board.slotsTop), board.floorY);
        const dx = b.x - dx0;
        const dy = b.y - cy;
        const d = Math.hypot(dx, dy) || 0.001;
        const rr = r + 2.5;
        if (d < rr) {
          const nx = dx / d;
          const ny = dy / d;
          b.x = dx0 + nx * rr;
          b.y = cy + ny * rr;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 1.3 * dot * nx;
            b.vy -= 1.3 * dot * ny;
          }
        }
      }
    }
    // other balls: resting ones are immovable, falling ones share the push
    for (let j = 0; j < BALL_COUNT; j++) {
      const o = balls[j];
      if (!o || j === i) continue;
      const dx = b.x - o.x;
      const dy = b.y - o.y;
      const rr = r * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        if (o.rest) {
          b.x = o.x + nx * rr;
          b.y = o.y + ny * rr;
        } else {
          const half = (rr - d) / 2;
          b.x += nx * half;
          b.y += ny * half;
          o.x -= nx * half;
          o.y -= ny * half;
        }
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 1.25 * dot * nx;
          b.vy -= 1.25 * dot * ny;
        }
      }
    }
    // floor
    if (b.y > board.floorY - r) {
      b.y = board.floorY - r;
      if (b.vy > 120) {
        b.vy = -b.vy * 0.42;
        b.vx *= 0.9;
      } else {
        b.vy = 0;
        b.vx *= 0.85;
      }
    }
    if (Math.abs(b.vx) < 7 && Math.abs(b.vy) < 7) {
      b.calm += dt;
      if (b.calm > 0.35) settle(b);
    } else {
      b.calm = 0;
    }
  }
  for (let k = 0; k < pegFlash.length; k++) {
    if (pegFlash[k] > 0) pegFlash[k] = Math.max(0, pegFlash[k] - dt * 2.6);
  }
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  // panel
  ctx.beginPath();
  ctx.roundRect(board.x, board.y, board.w, board.h, 18);
  ctx.fillStyle = '#12261b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(236,233,225,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // header
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffb648';
  ctx.beginPath();
  ctx.arc(board.x + 22, board.y + 24, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "600 11px 'Inter Var', sans-serif";
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(236,233,225,0.72)';
  ctx.fillText('CABINET 07 — LIVE BOARD', board.x + 34, board.y + 28);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(236,233,225,0.45)';
  ctx.fillText(`${BALL_COUNT} BALLS`, board.x + board.w - 20, board.y + 28);
  // balls still waiting, parked under the header
  ctx.fillStyle = 'rgba(255,182,72,0.5)';
  for (let i = 0; i < BALL_COUNT; i++) {
    if (balls[i]) continue;
    const cx = board.dropX + ((i % 7) - 3) * 16;
    const cy = board.y + 52 + Math.floor(i / 7) * 16;
    ctx.beginPath();
    ctx.arc(cx, cy, board.ballR * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  // payout tint on the edge slots
  ctx.fillStyle = 'rgba(255,182,72,0.07)';
  ctx.fillRect(board.left, board.slotsTop, board.slotW, board.floorY - board.slotsTop);
  ctx.fillRect(board.left + (SLOT_COUNT - 1) * board.slotW, board.slotsTop, board.slotW, board.floorY - board.slotsTop);
  // dividers and floor
  ctx.strokeStyle = 'rgba(236,233,225,0.22)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k <= SLOT_COUNT; k++) {
    const x = board.left + k * board.slotW;
    ctx.moveTo(x, board.slotsTop);
    ctx.lineTo(x, board.floorY);
  }
  ctx.moveTo(board.left, board.floorY);
  ctx.lineTo(board.left + SLOT_COUNT * board.slotW, board.floorY);
  ctx.stroke();
  // pegs
  for (let k = 0; k < pegs.length; k++) {
    ctx.fillStyle = 'rgba(236,233,225,0.55)';
    ctx.beginPath();
    ctx.arc(pegs[k][0], pegs[k][1], board.pegR, 0, Math.PI * 2);
    ctx.fill();
    const f = pegFlash[k];
    if (f > 0.02) {
      ctx.fillStyle = `rgba(255,182,72,${(0.85 * f).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pegs[k][0], pegs[k][1], board.pegR + 3 * f, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // drop funnel
  ctx.strokeStyle = 'rgba(236,233,225,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(board.dropX - 18, board.y + 38);
  ctx.lineTo(board.dropX - 6, board.y + 58);
  ctx.moveTo(board.dropX + 18, board.y + 38);
  ctx.lineTo(board.dropX + 6, board.y + 58);
  ctx.stroke();
  // slot labels
  ctx.textAlign = 'center';
  for (let k = 0; k < SLOT_COUNT; k++) {
    const cx = board.left + (k + 0.5) * board.slotW;
    ctx.font = "700 12px 'Inter Var', sans-serif";
    ctx.fillStyle = MULTS[k] >= 9 ? '#ffb648' : 'rgba(236,233,225,0.55)';
    ctx.fillText(`${MULTS[k]}×`, cx, board.floorY + 26);
    if (scored[k]) {
      ctx.font = "500 10px 'Inter Var', sans-serif";
      ctx.fillStyle = 'rgba(255,182,72,0.8)';
      ctx.fillText(String(scored[k]), cx, board.floorY + 42);
    }
  }
  // balls
  for (const b of balls) {
    if (!b) continue;
    ctx.beginPath();
    ctx.arc(b.x, b.y, board.ballR, 0, Math.PI * 2);
    ctx.fillStyle = b.rest ? 'rgba(255,182,72,0.85)' : '#ffb648';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,10,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,210,0.85)';
    ctx.beginPath();
    ctx.arc(b.x - board.ballR * 0.3, b.y - board.ballR * 0.35, board.ballR * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

layout();

let last = performance.now();
let acc = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.12) dt = 0.12;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 420) {
    physics(STEP);
    acc -= STEP;
    n++;
  }
  if (n === 420) acc = 0;
  const p = progress();
  const th = (i) => RELEASE_START + (i / (BALL_COUNT - 1)) * RELEASE_SPAN;
  for (let i = 0; i < BALL_COUNT; i++) {
    if (!balls[i] && p >= th(i)) spawn(i);
  }
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
