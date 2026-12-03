/**
 * Pinball. A chrome ball plays a neon table on its own: three pop bumpers kick it away
 * with a set speed, flash for about a second and add to the score, walls and angled
 * return lanes reflect with restitution, and two flippers swing on a rhythm — their
 * capsule collision carries the surface velocity of the swing, so a well-timed kick
 * throws the ball back up the playfield. A drained ball serves again. Physics runs in
 * fixed 120 Hz substeps accumulated from the wall clock. The static playfield — panel,
 * walls, bumper bases, marquee — is pre-rendered once per resize.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAV = 950;          // px/s^2 of table tilt, at unit scale
const REST_WALL = 0.55;    // restitution off walls and lanes
const BUMPER_KICK = 460;   // px/s speed set by a pop bumper hit
const BUMPER_SCORE = 100;  // points per bumper hit
const FLIP_PERIOD = 1.25;  // seconds between flipper kicks
const FLIP_UP = 0.1;       // seconds to swing up
const FLIP_HOLD = 0.14;    // seconds held up
const FLIP_DOWN = 0.3;     // seconds to swing down
const SUBSTEP = 1 / 120;   // seconds between physics substeps
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const bumpers = [
  { u: 0.3, v: 0.26, x: 0, y: 0, r: 0, flashT: -10 },
  { u: 0.64, v: 0.2, x: 0, y: 0, r: 0, flashT: -10 },
  { u: 0.47, v: 0.44, x: 0, y: 0, r: 0, flashT: -10 },
];
const flippers = [
  { side: 1, offset: 0, x: 0, y: 0, angle: 0, prevA: 0, omega: 0 },
  { side: -1, offset: 0.625, x: 0, y: 0, angle: 0, prevA: 0, omega: 0 },
];
const floats = Array.from({ length: 10 }, () => ({ t0: -1, x: 0, y: 0, text: '' }));
let floatPtr = 0;
const ball = { x: 0, y: 0, vx: 0, vy: 0 };
const walls = [];

let W = 1;
let H = 1;
let unit = 1;
let px0 = 0;
let px1 = 0;
let py0 = 0;
let py1 = 0;
let flipLen = 0;
let flipR = 0;
let ballR = 0;
let score = 0;
let ballNum = 1;
let ballSprite = null;
let bumperGlow = null;
let table = null;

const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

function serve() {
  // drop in just left of the middle bumper so the table opens with a hit and a flash
  ball.x = bumpers[2].x - 44 * unit;
  ball.y = py0 + 58 * unit;
  ball.vx = 90 * unit;
  ball.vy = 100 * unit;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  px0 = W * 0.3;
  px1 = W * 0.955;
  py0 = H * 0.05;
  py1 = H * 0.95;
  const pw = px1 - px0;
  const ph = py1 - py0;
  flipLen = 84 * unit;
  flipR = 10 * unit;
  ballR = 9.5 * unit;

  for (const b of bumpers) {
    b.x = px0 + pw * b.u;
    b.y = py0 + ph * b.v;
    b.r = 26 * unit;
  }
  const pivLx = px0 + pw * 0.3;
  const pivLy = py1 - 130 * unit;
  flippers[0].x = pivLx;
  flippers[0].y = pivLy;
  flippers[1].x = px1 - pw * 0.3;
  flippers[1].y = pivLy;

  walls.length = 0;
  walls.push([px0 + 2, py0 + 2, px0 + 2, py1 + 2]);
  walls.push([px1 - 2, py0 + 2, px1 - 2, py1 + 2]);
  walls.push([px0 + 2, py0 + 2, px1 - 2, py0 + 2]);
  walls.push([px0 + 2, py1 - 240 * unit, pivLx - 74 * unit, pivLy + 48 * unit]);
  walls.push([px1 - 2, py1 - 240 * unit, px1 - pw * 0.3 + 74 * unit, pivLy + 48 * unit]);

  buildStatic();
}

function buildStatic() {
  table = document.createElement('canvas');
  table.width = Math.round(W * DPR);
  table.height = Math.round(H * DPR);
  const g = table.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // panel
  g.fillStyle = '#10131c';
  g.beginPath();
  g.roundRect(px0, py0, px1 - px0, py1 - py0, 18);
  g.fill();
  g.strokeStyle = '#2a3140';
  g.lineWidth = 3;
  g.stroke();

  // score line and marquee
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = '600 ' + Math.round(15 * unit) + 'px ui-monospace, Menlo, monospace';
  g.fillStyle = '#39d0ff';
  g.fillText('NEBULA STRIKE', (px0 + px1) / 2, py0 + 40 * unit);
  g.strokeStyle = 'rgba(255, 122, 60, 0.4)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(px0 + 60, py0 + 52 * unit);
  g.lineTo(px1 - 60, py0 + 52 * unit);
  g.stroke();

  // decorative arcs and dots
  g.strokeStyle = 'rgba(57, 208, 255, 0.22)';
  g.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc((px0 + px1) / 2, py0 + 40 * unit, (90 + i * 26) * unit, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = 'rgba(255, 122, 60, ' + (0.1 + 0.2 * ((i * 37) % 10) / 10).toFixed(2) + ')';
    g.fillRect(px0 + 26 + ((i * 61) % Math.max(1, px1 - px0 - 52)), py0 + 120 * unit + ((i * 113) % Math.max(1, py1 - py0 - 200 * unit)), 3, 3);
  }

  // walls and return lanes
  g.strokeStyle = '#3a4356';
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (const w of walls) {
    g.beginPath();
    g.moveTo(w[0], w[1]);
    g.lineTo(w[2], w[3]);
    g.stroke();
  }

  // bumper bases
  for (const b of bumpers) {
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    g.fillStyle = '#1a2030';
    g.fill();
    g.strokeStyle = 'rgba(255, 122, 60, 0.55)';
    g.lineWidth = 2.5;
    g.stroke();
    g.beginPath();
    g.arc(b.x, b.y, 5 * unit, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 122, 60, 0.7)';
    g.fill();
  }

  // drain arrow between the flippers
  g.fillStyle = 'rgba(255, 122, 60, 0.5)';
  g.beginPath();
  g.moveTo((px0 + px1) / 2 - 10 * unit, py1 - 22 * unit);
  g.lineTo((px0 + px1) / 2 + 10 * unit, py1 - 22 * unit);
  g.lineTo((px0 + px1) / 2, py1 - 8 * unit);
  g.closePath();
  g.fill();

  // chrome ball sprite
  ballSprite = document.createElement('canvas');
  ballSprite.width = 28;
  ballSprite.height = 28;
  const bs = ballSprite.getContext('2d');
  const bg = bs.createRadialGradient(10, 10, 2, 14, 14, 14);
  bg.addColorStop(0, '#f4f6fa');
  bg.addColorStop(0.5, '#9aa4b8');
  bg.addColorStop(1, '#39404f');
  bs.fillStyle = bg;
  bs.beginPath();
  bs.arc(14, 14, 13, 0, Math.PI * 2);
  bs.fill();

  // bumper hit glow
  bumperGlow = document.createElement('canvas');
  bumperGlow.width = 96;
  bumperGlow.height = 96;
  const gg = bumperGlow.getContext('2d');
  const rg = gg.createRadialGradient(48, 48, 2, 48, 48, 48);
  rg.addColorStop(0, 'rgba(255, 160, 80, 0.9)');
  rg.addColorStop(1, 'rgba(255, 160, 80, 0)');
  gg.fillStyle = rg;
  gg.fillRect(0, 0, 96, 96);
}

function flipperAngle(f, t) {
  const rest = f.side === 1 ? 0.52 : Math.PI - 0.52;
  const kick = f.side === 1 ? -0.42 : Math.PI + 0.42;
  const local = (t - f.offset) % FLIP_PERIOD;
  let u;
  if (local < FLIP_UP) u = smooth(0, FLIP_UP, local);
  else if (local < FLIP_UP + FLIP_HOLD) u = 1;
  else u = 1 - Math.max(0, Math.min(1, (local - FLIP_UP - FLIP_HOLD) / FLIP_DOWN));
  const eased = u * u * (3 - 2 * u);
  return rest + (kick - rest) * eased;
}

function collideSegment(b, w) {
  const ax = w[0];
  const ay = w[1];
  const bx = w[2];
  const by = w[3];
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  let s = ((b.x - ax) * abx + (b.y - ay) * aby) / len2;
  s = Math.max(0, Math.min(1, s));
  const cx = ax + abx * s;
  const cy = ay + aby * s;
  let dx = b.x - cx;
  let dy = b.y - cy;
  const d = Math.hypot(dx, dy);
  if (d >= ballR || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  b.x = cx + nx * ballR;
  b.y = cy + ny * ballR;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + REST_WALL) * vn * nx;
    b.vy -= (1 + REST_WALL) * vn * ny;
  }
}

function collideBumper(b, bmp, t) {
  let dx = b.x - bmp.x;
  let dy = b.y - bmp.y;
  const d = Math.hypot(dx, dy);
  const rr = ballR + bmp.r;
  if (d >= rr || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  b.x = bmp.x + nx * rr;
  b.y = bmp.y + ny * rr;
  const tangentX = -ny;
  const tangentY = nx;
  const tv = b.vx * tangentX + b.vy * tangentY;
  b.vx = nx * BUMPER_KICK * unit + tangentX * tv * 0.3;
  b.vy = ny * BUMPER_KICK * unit + tangentY * tv * 0.3;
  bmp.flashT = t;
  score += BUMPER_SCORE;
  const float = floats[floatPtr % floats.length];
  floatPtr++;
  float.t0 = t;
  float.x = bmp.x;
  float.y = bmp.y;
  float.text = '+' + BUMPER_SCORE;
}

function collideFlipper(b, f) {
  const tipX = f.x + Math.cos(f.angle) * flipLen;
  const tipY = f.y + Math.sin(f.angle) * flipLen;
  const abx = tipX - f.x;
  const aby = tipY - f.y;
  let s = ((b.x - f.x) * abx + (b.y - f.y) * aby) / (flipLen * flipLen);
  s = Math.max(0, Math.min(1, s));
  const cx = f.x + abx * s;
  const cy = f.y + aby * s;
  let dx = b.x - cx;
  let dy = b.y - cy;
  const d = Math.hypot(dx, dy);
  const rr = ballR + flipR;
  if (d >= rr || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  b.x = cx + nx * rr;
  b.y = cy + ny * rr;
  // surface velocity of the swing at the contact point
  const rx = cx - f.x;
  const ry = cy - f.y;
  const surfX = -f.omega * ry;
  const surfY = f.omega * rx;
  const relVX = b.vx - surfX;
  const relVY = b.vy - surfY;
  const vn = relVX * nx + relVY * ny;
  if (vn < 0) {
    b.vx -= 1.4 * vn * nx;
    b.vy -= 1.4 * vn * ny;
  }
}

function step(dt, t) {
  for (const f of flippers) {
    f.prevA = f.angle;
    f.angle = flipperAngle(f, t);
    f.omega = (f.angle - f.prevA) / dt;
  }
  ball.vy += GRAV * unit * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  for (const w of walls) collideSegment(ball, w);
  for (const bmp of bumpers) collideBumper(ball, bmp, t);
  for (const f of flippers) collideFlipper(ball, f);
  if (ball.y > py1 + 40) {
    ballNum++;
    serve();
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(table, 0, 0, W, H);

  // bumper flashes
  for (const bmp of bumpers) {
    const p = (t - bmp.flashT) / 0.9;
    if (p < 0 || p > 1) continue;
    ctx.globalAlpha = (1 - p) * 0.85;
    const gw = bmp.r * 4;
    ctx.drawImage(bumperGlow, bmp.x - gw / 2, bmp.y - gw / 2, gw, gw);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255, 190, 120, ' + ((1 - p) * 0.8).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bmp.x, bmp.y, bmp.r + p * 18 * unit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // flippers
  for (const f of flippers) {
    const local = (t - f.offset) % FLIP_PERIOD;
    const hot = local < FLIP_UP + FLIP_HOLD + FLIP_DOWN * 0.5;
    ctx.strokeStyle = hot ? '#9fe8ff' : '#39d0ff';
    ctx.lineWidth = flipR * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + Math.cos(f.angle) * flipLen, f.y + Math.sin(f.angle) * flipLen);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(f.x, f.y, 4 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#eef1f6';
    ctx.fill();
  }

  // the ball
  ctx.drawImage(ballSprite, ball.x - ballR - 2, ball.y - ballR - 2, (ballR + 2) * 2, (ballR + 2) * 2);

  // floating scores
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 ' + Math.round(13 * unit) + 'px ui-monospace, Menlo, monospace';
  for (const float of floats) {
    if (float.t0 < 0) continue;
    const p = (t - float.t0) / 0.9;
    if (p < 0 || p > 1) continue;
    ctx.fillStyle = 'rgba(255, 190, 120, ' + (1 - p).toFixed(3) + ')';
    ctx.fillText(float.text, float.x, float.y - 14 * unit - p * 26 * unit);
  }

  // score readout
  ctx.font = '600 ' + Math.round(14 * unit) + 'px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#eef1f6';
  ctx.fillText('SCORE ' + String(score).padStart(7, '0') + '   BALL ' + ballNum, (px0 + px1) / 2, py0 + 68 * unit);
}

let last = null;
let acc = 0;
function frame(nowMs) {
  if (last === null) last = nowMs;
  let dt = Math.min(0.12, (nowMs - last) / 1000);
  last = nowMs;
  const t = nowMs / 1000;
  acc += dt;
  while (acc >= SUBSTEP) {
    step(SUBSTEP, t);
    acc -= SUBSTEP;
  }
  render(t);
  requestAnimationFrame(frame);
}

layout();
serve();
Promise.race([
  Promise.all([document.fonts.load('600 14px ui-monospace, Menlo, monospace')]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  serve();
  requestAnimationFrame(frame);
});
