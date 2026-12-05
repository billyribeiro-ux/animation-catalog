/**
 * Savings jar with real coin physics. A deposit drops coins that fall through the open mouth,
 * ring off the glass walls and settle into a stacked pile; when the resting pile crosses the
 * brass goal line the cork lid pops off in a burst of rotating rays and sparkles.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COIN_R = 19; // coin radius in canvas pixels
const COIN_VAL = 10; // dollars per coin
const DROP_COINS = 20; // coins per deposit
const DROP_SPACING = 0.038; // seconds between coin releases
const GOAL = 300; // goal line in dollars
const GOAL_HEIGHT = 160; // height of the goal line above the jar floor
const GRAV = 2400; // gravity, px/s^2
const REST = 0.34; // bounciness of glass and coins
const SUBSTEPS = 3; // physics substeps per frame
// ---------------------------------------------------------------------------------------------

const W = 480;
const H = 560;
const JAR_L = 90;
const JAR_R = 390;
const WALL = 16;
const JAR_TOP = 70;
const FLOOR = 508;
const LID_FLOOR = 510;
const IN_L = JAR_L + WALL + COIN_R;
const IN_R = JAR_R - WALL - COIN_R;
const GOAL_Y = FLOOR - GOAL_HEIGHT;
const CX = (JAR_L + JAR_R) / 2;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const totalEl = document.querySelector('[data-total]');
const fillEl = document.querySelector('[data-fill]');
const button = document.querySelector('[data-deposit]');
const stamp = document.querySelector('[data-stamp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// One shared coin sprite, blitted with a squash factor so coins read as tumbling.
const sprite = document.createElement('canvas');
sprite.width = sprite.height = 64;
const sctx = sprite.getContext('2d');
sctx.beginPath();
sctx.arc(32, 32, 30, 0, Math.PI * 2);
const sheen = sctx.createRadialGradient(24, 22, 4, 32, 32, 30);
sheen.addColorStop(0, '#ffe9a8');
sheen.addColorStop(0.6, '#e8b23c');
sheen.addColorStop(1, '#a06a12');
sctx.fillStyle = sheen;
sctx.fill();
sctx.strokeStyle = '#8a5a0c';
sctx.lineWidth = 3;
sctx.stroke();
sctx.beginPath();
sctx.arc(32, 32, 19, 0, Math.PI * 2);
sctx.strokeStyle = 'rgba(255,255,255,0.5)';
sctx.lineWidth = 2.5;
sctx.stroke();
sctx.beginPath();
sctx.arc(32, 32, 25, -2.3, -1.3);
sctx.strokeStyle = 'rgba(255,255,255,0.8)';
sctx.lineWidth = 3.5;
sctx.stroke();

const coins = [];
let target = 0;
function touch(c) {
  if (!c.counted) {
    c.counted = true;
    target += c.val;
  }
}
function spawnCoin(x, y, vx, vy) {
  coins.push({ x, y, vx, vy, r: COIN_R, ang: rand() * 6, spin: (rand() - 0.5) * 14, val: COIN_VAL, counted: false });
}

// A sparse pile is already in the jar when the page opens; settle it before frame one.
for (let i = 0; i < 12; i++) {
  spawnCoin(CX + (rand() - 0.5) * 190, FLOOR - COIN_R - 2 - Math.floor(i / 7) * 7, 0, 0);
}
function step(h) {
  const n = coins.length;
  for (let i = 0; i < n; i++) {
    const c = coins[i];
    c.vy += GRAV * h;
    c.x += c.vx * h;
    c.y += c.vy * h;
    c.ang += c.spin * h;
    if (c.y > JAR_TOP) {
      if (c.x < IN_L) {
        c.x = IN_L;
        c.vx = Math.abs(c.vx) * 0.45;
        touch(c);
      }
      if (c.x > IN_R) {
        c.x = IN_R;
        c.vx = -Math.abs(c.vx) * 0.45;
        touch(c);
      }
    }
    if (c.y > FLOOR - c.r) {
      c.y = FLOOR - c.r;
      if (c.vy > 0) c.vy = -c.vy * REST;
      if (Math.abs(c.vy) < 55) c.vy = 0;
      c.vx *= 0.86;
      c.spin *= 0.9;
      touch(c);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = coins[i];
      const b = coins[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = (-(1 + REST * 0.5) * rel) / 2;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          b.vx += imp * nx;
          b.vy += imp * ny;
        }
        touch(a);
        touch(b);
      }
    }
  }
}
for (let s = 0; s < 120; s++) step(1 / 120);
let display = target;

// Deposit queue and goal state.
let dropLeft = 0;
let spawnClock = 0;
let nextSpawnAt = 0;
let celebrated = false;
let raysAt = 0;
let now = 0;
const lid = { x: 352, y: 96, rot: 0.5, vy: 0, vx: 0, vr: 0, off: false, rest: true };

button.addEventListener('click', () => {
  if (dropLeft > 0) return;
  dropLeft = DROP_COINS;
  spawnClock = 0;
  nextSpawnAt = 0.12;
});

function checkGoal() {
  if (celebrated) return;
  let resting = 0;
  let top = FLOOR;
  for (const c of coins) {
    if (c.y > JAR_TOP && Math.abs(c.vy) < 20 && c.y >= FLOOR - c.r - 2) {
      resting++;
      top = Math.min(top, c.y - c.r);
    }
  }
  if (resting >= 8 && top <= GOAL_Y) {
    celebrated = true;
    raysAt = now;
    lid.off = true;
    lid.rest = false;
    lid.vy = -640;
    lid.vx = 150;
    lid.vr = 5.5;
    gsap.fromTo(
      stamp,
      { autoAlpha: 0, scale: 1.7, rotation: -4 },
      { autoAlpha: 0.95, scale: 1, rotation: -8, duration: 0.4, ease: 'back.out(2)' }
    );
  }
}

function stepLid(h) {
  if (!lid.off || lid.rest) return;
  lid.vy += 1900 * h;
  lid.x += lid.vx * h;
  lid.y += lid.vy * h;
  lid.rot += lid.vr * h;
  if (lid.x > W - 50) {
    lid.x = W - 50;
    lid.vx = -lid.vx * 0.4;
  }
  if (lid.y > LID_FLOOR) {
    lid.y = LID_FLOOR;
    lid.vy = -lid.vy * 0.3;
    lid.vx *= 0.6;
    lid.vr *= 0.5;
    if (Math.abs(lid.vy) < 40) {
      lid.rest = true;
      lid.vy = 0;
      lid.rot = 0.14;
    }
  }
}

const SPARKS = [];
for (let i = 0; i < 16; i++) {
  SPARKS.push({ a: rand() * Math.PI * 2, rad: 130 + rand() * 190, sp: 40 + rand() * 70, ph: rand() * 6, size: 2 + rand() * 2.5 });
}

function drawRays(t) {
  const p = Math.min(1, (t - raysAt) / 0.7);
  const ease = 1 - (1 - p) * (1 - p);
  const glow = ctx.createRadialGradient(CX, 250, 10, CX, 250, 330 * ease + 40);
  glow.addColorStop(0, `rgba(255,205,96,${0.34 * ease})`);
  glow.addColorStop(1, 'rgba(255,205,96,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const radius = 120 + 230 * ease;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + t * 0.25;
    ctx.beginPath();
    ctx.moveTo(CX, 250);
    ctx.arc(CX, 250, radius, a - 0.05, a + 0.05);
    ctx.closePath();
    ctx.fillStyle = `rgba(255,199,80,${0.7 * ease * (0.45 + 0.55 * Math.abs(Math.sin(t * 2 + i)))})`;
    ctx.fill();
  }
  for (const s of SPARKS) {
    const r = (s.rad + (t - raysAt) * s.sp) % 330;
    const x = CX + Math.cos(s.a + (t - raysAt) * 0.3) * r;
    const y = 250 + Math.sin(s.a + (t - raysAt) * 0.3) * r * 0.7;
    ctx.beginPath();
    ctx.arc(x, y, s.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,224,130,${0.85 * Math.abs(Math.sin(t * 3 + s.ph))})`;
    ctx.fill();
  }
}

function drawLid() {
  ctx.save();
  ctx.translate(lid.x, lid.y);
  ctx.rotate(lid.rot);
  ctx.beginPath();
  ctx.roundRect(-46, -11, 92, 22, 9);
  ctx.fillStyle = '#b98a4f';
  ctx.fill();
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -11, 46, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#cf9d62';
  ctx.fill();
  ctx.fillStyle = 'rgba(122,77,34,0.55)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(-36 + i * 11, (i % 3) * 7 - 6, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  if (celebrated) drawRays(t);

  // Shelf and jar shadow.
  ctx.fillStyle = '#dccca9';
  ctx.fillRect(24, 522, W - 48, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  ctx.fillRect(24, 534, W - 48, 4);
  ctx.strokeStyle = 'rgba(122,100,60,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(40 + i * 100, 524 + (i % 2) * 4);
    ctx.lineTo(120 + i * 100, 526 + (i % 2) * 4);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(CX, FLOOR + 16, (JAR_R - JAR_L) / 2 + 6, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(60,45,20,0.16)';
  ctx.fill();

  // Jar glass back tint.
  ctx.beginPath();
  ctx.roundRect(JAR_L, JAR_TOP, JAR_R - JAR_L, FLOOR + 14 - JAR_TOP, 28);
  ctx.fillStyle = 'rgba(210,226,255,0.18)';
  ctx.fill();

  // Goal line.
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(IN_L - 12, GOAL_Y);
  ctx.lineTo(IN_R + 12, GOAL_Y);
  ctx.strokeStyle = celebrated ? '#1e9e5b' : 'rgba(184,134,11,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = 'left';
  ctx.fillStyle = celebrated ? '#1e9e5b' : '#a07d14';
  ctx.fillText(celebrated ? 'GOAL REACHED' : 'GOAL $300', IN_L - 10, GOAL_Y - 10);

  // Coins.
  for (const c of coins) {
    const sx = Math.max(0.25, 0.4 + 0.6 * Math.abs(Math.cos(c.ang)));
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(sx, 1);
    ctx.drawImage(sprite, -c.r, -c.r, c.r * 2, c.r * 2);
    ctx.restore();
  }

  drawLid();

  // Glass front: stroke, rim and two highlight streaks.
  ctx.beginPath();
  ctx.roundRect(JAR_L, JAR_TOP, JAR_R - JAR_L, FLOOR + 14 - JAR_TOP, 28);
  ctx.strokeStyle = 'rgba(238,244,255,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(CX, JAR_TOP + 1, (JAR_R - JAR_L) / 2 - 2, 10, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(238,244,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(JAR_L + 7, JAR_TOP + 34, 8, 210, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(JAR_R - 15, JAR_TOP + 60, 5, 130, 3);
  ctx.fill();
}

let last = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;
  now = ts / 1000;
  if (dropLeft > 0) {
    spawnClock += dt;
    while (dropLeft > 0 && spawnClock >= nextSpawnAt) {
      spawnCoin(CX + (rand() - 0.5) * 110, -40, (rand() - 0.5) * 140, 60 + rand() * 80);
      dropLeft--;
      nextSpawnAt += DROP_SPACING;
    }
  }
  const h = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) step(h);
  stepLid(dt);
  checkGoal();
  display += (target - display) * Math.min(1, dt * 7);
  totalEl.textContent = `$${Math.round(display)}`;
  fillEl.style.width = `${Math.min(100, (display / GOAL) * 100)}%`;
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
