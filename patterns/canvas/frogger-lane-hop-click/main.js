/**
 * Frogger lane hop. Cars and logs stream continuously; each click hops the frog one lane
 * forward. Every lane object is positioned as a pure function of the clock, so wraps and
 * collisions stay exact even when the shared render loop runs at a few frames per second.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOP_T = 0.34; // seconds a hop takes
const DEAD_T = 0.95; // seconds dead before respawn
const LIFE_MAX = 3;
const ROW_H = { goal: 44, water: 52, median: 36, road: 52, grass: 44 };
const LANES = [
  { type: 'goal' },
  { type: 'water', dir: 1, speed: 42, len: 120, count: 3, seed: 0.2 },
  { type: 'water', dir: -1, speed: 66, len: 160, count: 2, seed: 0.6 },
  { type: 'water', dir: 1, speed: 34, len: 84, count: 3, seed: 0.45 },
  { type: 'median' },
  { type: 'road', dir: -1, speed: 82, len: 88, count: 3, seed: 0.1 },
  { type: 'road', dir: 1, speed: 108, len: 132, count: 2, seed: 0.5 },
  { type: 'road', dir: -1, speed: 58, len: 88, count: 3, seed: 0.8 },
  { type: 'road', dir: 1, speed: 132, len: 176, count: 2, seed: 0.3 },
  { type: 'grass' },
];
const CAR_COLORS = ['#d9534f', '#e8a33d', '#5b8fd9', '#8a6fd1'];
// -----------------------------------------------------------------------------------------------

const W = 560;
const H = LANES.reduce((sum, lane) => sum + ROW_H[lane.type], 0);
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scoreEl = document.querySelector('[data-score]');
const livesEl = document.querySelector('[data-lives]');
const homesEl = document.querySelector('[data-homes]');
const levelEl = document.querySelector('[data-level]');
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
canvas.width = Math.round(W * dpr);
canvas.height = Math.round(H * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

const rowY = [];
{
  let y = 0;
  for (let i = 0; i < LANES.length; i++) {
    rowY.push(y + ROW_H[LANES[i].type] / 2);
    y += ROW_H[LANES[i].type];
  }
}
const speckles = [];
for (let i = 0; i < 42; i++) {
  speckles.push([(i * 137) % W, rowY[9] - 18 + ((i * 61) % 30)]);
}

let now = 0;
let score = 0;
let lives = LIFE_MAX;
let homes = 0;
let homesFilled = 0;
let particles = [];
const frog = { x: W / 2, row: 9, hop: null, dead: 0 };

function mult() {
  return 1 + homes * 0.05;
}
function itemX(lane, i, t) {
  const period = (W + lane.len * 2) / lane.count;
  const raw = ((lane.seed * period + i * period + lane.dir * lane.speed * mult() * t) % period + period) % period;
  return lane.dir > 0 ? raw - lane.len - 30 : W + 30 - raw;
}
function laneAt(row) {
  return LANES[row];
}
function startHop() {
  if (frog.dead || frog.hop || frog.row === 0) return;
  const lane = laneAt(frog.row - 1);
  let tx = frog.x;
  if (lane.type !== 'water') tx = Math.max(20, Math.min(W - 20, Math.round((tx - W / 2) / 40) * 40 + W / 2));
  frog.hop = { sx: frog.x, tx, at: now };
}
function die(kind) {
  frog.dead = now;
  frog.hop = null;
  lives--;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    particles.push({ x: frog.x, y: rowY[frog.row], vx: Math.cos(a) * (60 + (i % 3) * 40), vy: -90 - (i % 4) * 30, at: now, life: 0.7, color: kind === 'water' ? '#9fd0e8' : '#d9534f', r: kind === 'water' ? 2.5 : 2 });
  }
  if (lives < 0) {
    lives = LIFE_MAX;
    score = 0;
  }
  hud();
}
function respawn() {
  frog.x = W / 2;
  frog.row = 9;
  frog.dead = 0;
  frog.hop = null;
}
function goHome() {
  homes++;
  homesFilled++;
  score += 200;
  if (homesFilled >= 5) {
    score += 500;
    homesFilled = 0;
  }
  levelEl.textContent = String(1 + Math.floor(homes / 3));
  hud();
  respawn();
}
function hud() {
  scoreEl.textContent = String(score);
  livesEl.textContent = String(Math.max(0, lives));
  homesEl.textContent = String(homes);
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  startHop();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') startHop();
  if (e.key === 'ArrowLeft' && !frog.dead && !frog.hop) frog.x = Math.max(16, frog.x - 40);
  if (e.key === 'ArrowRight' && !frog.dead && !frog.hop) frog.x = Math.min(W - 16, frog.x + 40);
});

function update(dt) {
  if (frog.dead) {
    if (now - frog.dead > DEAD_T) respawn();
  } else if (frog.hop) {
    const p = Math.min(1, (now - frog.hop.at) / HOP_T);
    frog.x = frog.hop.sx + (frog.hop.tx - frog.hop.sx) * p;
    if (p >= 1) {
      frog.row--;
      frog.hop = null;
      const lane = laneAt(frog.row);
      if (lane.type === 'goal') {
        goHome();
      } else if (lane.type === 'water') {
        let onLog = false;
        for (let i = 0; i < lane.count; i++) {
          const lx = itemX(lane, i, now);
          if (Math.abs(frog.x - lx) < lane.len / 2 + 8) onLog = true;
        }
        if (!onLog) die('water');
      }
    }
  }
  if (!frog.dead && !frog.hop && LANES[frog.row].type === 'water') {
    // standing on a log: ride it
    frog.rideLane = frog.row;
    const lane = LANES[frog.row];
    frog.x += lane.dir * lane.speed * mult() * dt;
    if (frog.x < 8 || frog.x > W - 8) die('water');
  } else {
    frog.rideLane = -1;
  }
  if (!frog.dead && !frog.hop && laneAt(frog.row).type === 'road') {
    const lane = laneAt(frog.row);
    for (let i = 0; i < lane.count; i++) {
      const lx = itemX(lane, i, now);
      if (Math.abs(frog.x - lx) < lane.len / 2 + 12) die('road');
    }
  }
  let w = 0;
  for (let i = 0; i < particles.length; i++) {
    if (now - particles[i].at < particles[i].life) particles[w++] = particles[i];
  }
  particles.length = w;
}

function render() {
  const laneColor = { goal: '#1e3b2a', water: '#0f2436', median: '#252a31', road: '#171920', grass: '#2b4d30' };
  let y = 0;
  for (let i = 0; i < LANES.length; i++) {
    ctx.fillStyle = laneColor[LANES[i].type];
    ctx.fillRect(0, y, W, ROW_H[LANES[i].type]);
    y += ROW_H[LANES[i].type];
  }
  // water glints
  for (let r = 1; r <= 3; r++) {
    const lane = LANES[r];
    ctx.fillStyle = 'rgba(180, 220, 240, 0.10)';
    for (let i = 0; i < 6; i++) {
      const gx = ((i * 97 + lane.dir * lane.speed * mult() * now * 0.6) % (W + 60) + (W + 60)) % (W + 60) - 30;
      ctx.fillRect(gx, rowY[r] - 14 + (i % 3) * 12, 18, 2);
    }
  }
  // road dashes
  ctx.fillStyle = 'rgba(244,241,234,0.16)';
  for (let r = 5; r <= 8; r++) {
    if (r < 8) for (let x = 10; x < W; x += 46) ctx.fillRect(x, rowY[r] + ROW_H.road / 2, 24, 2);
  }
  // grass speckles + median hedge
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const s of speckles) ctx.fillRect(s[0], s[1], 3, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 6; x < W; x += 18) ctx.fillRect(x, rowY[4] - 6, 10, 10);
  // goal pads
  for (let i = 0; i < 5; i++) {
    const px = W * (0.14 + 0.18 * i);
    ctx.beginPath();
    ctx.arc(px, rowY[0], 15, 0, Math.PI * 2);
    ctx.fillStyle = i < homesFilled ? 'rgba(121,217,94,0.5)' : 'rgba(121,217,94,0.16)';
    ctx.fill();
  }
  // logs then cars
  for (let r = 1; r <= 3; r++) {
    const lane = LANES[r];
    for (let i = 0; i < lane.count; i++) {
      const lx = itemX(lane, i, now);
      const ly = rowY[r];
      ctx.beginPath();
      ctx.roundRect(lx - lane.len / 2, ly - 15, lane.len, 30, 14);
      ctx.fillStyle = '#8a5a33';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx - lane.len / 2 + 10, ly, 8, 0, Math.PI * 2);
      ctx.arc(lx + lane.len / 2 - 10, ly, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#a5713f';
      ctx.fill();
    }
  }
  for (let r = 5; r <= 8; r++) {
    const lane = LANES[r];
    const color = CAR_COLORS[r - 5];
    for (let i = 0; i < lane.count; i++) {
      const lx = itemX(lane, i, now);
      const ly = rowY[r];
      ctx.beginPath();
      ctx.roundRect(lx - lane.len / 2, ly - 14, lane.len, 28, 8);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
      const cab = lane.len * 0.34;
      ctx.roundRect(lx - cab / 2 + (lane.dir > 0 ? 6 : -6), ly - 10, cab, 20, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 240, 190, 0.85)';
      const nx = lx + lane.dir * (lane.len / 2 - 3);
      ctx.fillRect(nx - 2, ly - 9, 4, 5);
      ctx.fillRect(nx - 2, ly + 4, 4, 5);
    }
  }
  // frog
  if (!frog.dead) {
    const hop = frog.hop;
    const p = hop ? Math.min(1, (now - hop.at) / HOP_T) : 0;
    const fx = frog.x;
    const fy = rowY[frog.row] - (hop ? 12 * Math.sin(Math.PI * p) : 0);
    const scale = 1 + (hop ? 0.28 * Math.sin(Math.PI * p) : 0);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.ellipse(0, 2, 15, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#79d95e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 40, 18, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-5, -8, 4, 0, Math.PI * 2);
    ctx.arc(5, -8, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f4f1ea';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-5, -8, 1.8, 0, Math.PI * 2);
    ctx.arc(5, -8, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#17210f';
    ctx.fill();
    ctx.restore();
  }
  // particles
  for (let i = 0; i < particles.length; i++) {
    const q = particles[i];
    const age = now - q.at;
    const px = q.x + q.vx * age;
    const py = q.y + q.vy * age + 350 * age * age;
    ctx.globalAlpha = Math.max(0, 1 - age / q.life);
    ctx.fillStyle = q.color;
    ctx.fillRect(px - q.r / 2, py - q.r / 2, q.r, q.r);
  }
  ctx.globalAlpha = 1;
}

let lastMs = 0;
function frame(ms) {
  const dt = lastMs ? Math.min(0.1, Math.max(0.001, (ms - lastMs) / 1000)) : 0.016;
  lastMs = ms;
  now = ms / 1000;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
