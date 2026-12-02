/**
 * Impulse-based rigid circles. Every ball carries a mass proportional to its area, gravity
 * accelerates it, and each fixed step resolves overlaps between pairs and against the walls
 * with a positional correction plus a restitution impulse. The floor is a trampoline tuned per
 * ball: it always returns the ball to its own hop height and cruise speed, so big balls lope
 * low and slow while small ones arc high and fast, and the box never goes still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 2200; // px/s² pulling every ball down
const RESTITUTION = 0.94; // share of energy kept when two balls collide
const WALL_BOUNCE = 0.96; // share of sideways energy kept when a ball meets a side wall
const HOP_HEIGHT = [150, 620]; // px the floor lifts the largest and the smallest ball back to
const CRUISE_SPEED = [110, 340]; // px/s of sideways drift the floor restores, largest to smallest
const RADII = [108, 88, 74, 62, 54, 48, 42, 36, 30, 26, 22, 18]; // px in a 720px-tall hero
const PALETTE = ['#141316', '#ff5a1f', '#2451e6', '#ffc42e', '#ef4f8b', '#0e8f6e', '#8b6cf0'];
const STEP = 1 / 120; // seconds of simulation per solve
const POINTER_RADIUS = 64; // px radius of the bat the pointer carries
const SLAP_RADIUS = 260; // px reach of the shove a click gives
const WARMUP = 1.9; // seconds simulated before the first frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-impacts]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = RADII.length;
const px = new Float32Array(COUNT);
const py = new Float32Array(COUNT);
const vx = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const rr = new Float32Array(COUNT);
const invMass = new Float32Array(COUNT);
const hopSpeed = new Float32Array(COUNT); // upward launch speed, a positive magnitude
const cruise = new Float32Array(COUNT);
const angle = new Float32Array(COUNT);
const spin = new Float32Array(COUNT);
const heading = new Int8Array(COUNT); // +1 or -1: the side each ball cruises toward
const fill = new Array(COUNT);
const pip = new Array(COUNT);

// Impact rings live in a fixed pool so a collision never allocates.
const RINGS = 24;
const ringX = new Float32Array(RINGS);
const ringY = new Float32Array(RINGS);
const ringLife = new Float32Array(RINGS);
const ringSize = new Float32Array(RINGS);
let ringCursor = 0;

let width = 0;
let height = 0;
let unit = 1;
let impacts = 0;
let shownImpacts = -1;
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The pip is the small orbiting dot that makes each ball's spin visible.
const shade = (hex, amount) => {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift) => Math.max(0, Math.min(255, ((value >> shift) & 255) + amount));
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
};
RADII.forEach((_, index) => {
  const color = PALETTE[index % PALETTE.length];
  fill[index] = color;
  pip[index] = shade(color, color === '#141316' ? 70 : -60);
});

function layout() {
  const nextWidth = Math.max(1, hero.clientWidth);
  const nextHeight = Math.max(1, hero.clientHeight);
  if (width && height) {
    for (let index = 0; index < COUNT; index++) {
      px[index] *= nextWidth / width;
      py[index] *= nextHeight / height;
    }
  }
  width = nextWidth;
  height = nextHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.min(width, height) / 720;
  for (let index = 0; index < COUNT; index++) {
    rr[index] = RADII[index] * unit;
    invMass[index] = 1 / (rr[index] * rr[index]);
    const share = index / (COUNT - 1);
    const lift = HOP_HEIGHT[0] + (HOP_HEIGHT[1] - HOP_HEIGHT[0]) * share;
    hopSpeed[index] = Math.sqrt(2 * GRAVITY * unit * lift * unit);
    cruise[index] = (CRUISE_SPEED[0] + (CRUISE_SPEED[1] - CRUISE_SPEED[0]) * share) * unit;
  }
}

function place() {
  for (let index = 0; index < COUNT; index++) {
    let tries = 0;
    for (;;) {
      px[index] = rr[index] + random() * (width - rr[index] * 2);
      py[index] = rr[index] + random() * (height * 0.8 - rr[index] * 2);
      let clear = true;
      for (let other = 0; other < index && clear; other++) {
        const dx = px[index] - px[other];
        const dy = py[index] - py[other];
        const reach = rr[index] + rr[other] + 6;
        if (dx * dx + dy * dy < reach * reach) clear = false;
      }
      if (clear || ++tries > 400) break;
    }
    const speed = (120 + random() * 320) * unit;
    const direction = random() * Math.PI * 2;
    vx[index] = Math.cos(direction) * speed;
    vy[index] = -Math.abs(Math.sin(direction)) * speed;
    heading[index] = vx[index] < 0 ? -1 : 1;
    spin[index] = (random() - 0.5) * 6;
  }
}

function spawnRing(x, y, size) {
  ringX[ringCursor] = x;
  ringY[ringCursor] = y;
  ringSize[ringCursor] = size;
  ringLife[ringCursor] = 1;
  ringCursor = (ringCursor + 1) % RINGS;
}

const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, time: 0, active: false };

function collide(a, b) {
  const dx = px[b] - px[a];
  const dy = py[b] - py[a];
  const reach = rr[a] + rr[b];
  const distanceSquared = dx * dx + dy * dy;
  if (distanceSquared >= reach * reach) return;
  const distance = Math.sqrt(distanceSquared) || 0.0001;
  const nx = dx / distance;
  const ny = dy / distance;
  const invSum = invMass[a] + invMass[b];
  const shareA = invMass[a] / invSum;
  // Split the overlap in proportion to how light each ball is, then bounce.
  const push = (reach - distance) * 0.85;
  px[a] -= nx * push * shareA;
  py[a] -= ny * push * shareA;
  px[b] += nx * push * (1 - shareA);
  py[b] += ny * push * (1 - shareA);

  const approach = (vx[b] - vx[a]) * nx + (vy[b] - vy[a]) * ny;
  if (approach >= 0) return;
  const impulse = (-(1 + RESTITUTION) * approach) / invSum;
  vx[a] -= impulse * nx * invMass[a];
  vy[a] -= impulse * ny * invMass[a];
  vx[b] += impulse * nx * invMass[b];
  vy[b] += impulse * ny * invMass[b];
  if (-approach > 140 * unit) {
    impacts++;
    spawnRing(px[a] + nx * rr[a], py[a] + ny * rr[a], Math.min(rr[a], rr[b]));
  }
}

// The pointer is a static circle: it has no mass to move, and its own velocity is fed into
// the impulse so a fast swipe really flings a ball.
function collidePointer(index) {
  const dx = px[index] - pointer.x;
  const dy = py[index] - pointer.y;
  const reach = rr[index] + POINTER_RADIUS * unit;
  const distanceSquared = dx * dx + dy * dy;
  if (distanceSquared >= reach * reach) return;
  const distance = Math.sqrt(distanceSquared) || 0.0001;
  const nx = dx / distance;
  const ny = dy / distance;
  px[index] = pointer.x + nx * reach;
  py[index] = pointer.y + ny * reach;
  const approach = (vx[index] - pointer.vx) * nx + (vy[index] - pointer.vy) * ny;
  if (approach >= 0) return;
  const impulse = -1.05 * approach;
  vx[index] += impulse * nx;
  vy[index] += impulse * ny;
}

function step(dt) {
  const floor = height;
  for (let index = 0; index < COUNT; index++) {
    vy[index] += GRAVITY * unit * dt;
    px[index] += vx[index] * dt;
    py[index] += vy[index] * dt;
  }
  for (let a = 0; a < COUNT; a++) {
    for (let b = a + 1; b < COUNT; b++) collide(a, b);
  }
  if (pointer.active) {
    for (let index = 0; index < COUNT; index++) collidePointer(index);
  }
  for (let index = 0; index < COUNT; index++) {
    const radius = rr[index];
    if (px[index] - radius < 0) {
      px[index] = radius;
      vx[index] = Math.abs(vx[index]) * WALL_BOUNCE;
      heading[index] = 1;
    } else if (px[index] + radius > width) {
      px[index] = width - radius;
      vx[index] = -Math.abs(vx[index]) * WALL_BOUNCE;
      heading[index] = -1;
    }
    if (py[index] - radius < 0) {
      py[index] = radius;
      vy[index] = Math.abs(vy[index]) * WALL_BOUNCE;
    }
    if (py[index] + radius > floor) {
      py[index] = floor - radius;
      // Trampoline: launch back to this ball's own hop height and ease toward its cruise speed.
      vy[index] = -hopSpeed[index];
      const drift = cruise[index] * heading[index];
      vx[index] = drift + (vx[index] - drift) * 0.7;
    }
    // Rolling on the floor drives the visible spin; in the air it slowly relaxes.
    const grounded = py[index] + radius > floor - 1.5;
    spin[index] += ((grounded ? vx[index] / radius : spin[index] * 0.99) - spin[index]) * (grounded ? 0.2 : 0.04);
    angle[index] += spin[index] * dt;
  }
  for (let index = 0; index < RINGS; index++) {
    if (ringLife[index] > 0) ringLife[index] -= dt * 2.2;
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Contact shadows: wider and fainter the higher the ball is.
  ctx.fillStyle = '#141316';
  for (let index = 0; index < COUNT; index++) {
    const radius = rr[index];
    const lift = Math.max(0, Math.min(1, 1 - (height - py[index] - radius) / (radius * 9)));
    ctx.globalAlpha = 0.2 * lift * lift;
    ctx.beginPath();
    ctx.ellipse(px[index], height - radius * 0.12, radius * (0.55 + 0.5 * lift), radius * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let index = 0; index < COUNT; index++) {
    const radius = rr[index];
    ctx.globalAlpha = 1;
    ctx.fillStyle = fill[index];
    ctx.beginPath();
    ctx.arc(px[index], py[index], radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pip[index];
    ctx.beginPath();
    ctx.arc(px[index] + Math.cos(angle[index]) * radius * 0.5, py[index] + Math.sin(angle[index]) * radius * 0.5, radius * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }

  // Impact stars: a four-point paper-coloured flash at each contact, gone in under half a second.
  ctx.lineWidth = Math.max(1, 1.5 * unit);
  ctx.strokeStyle = '#141316';
  ctx.fillStyle = '#f3ecdd';
  for (let index = 0; index < RINGS; index++) {
    const life = ringLife[index];
    if (life <= 0) continue;
    const outer = ringSize[index] * (0.24 + (1 - life) * 0.5);
    ctx.globalAlpha = Math.min(1, life * 1.6);
    ctx.beginPath();
    for (let point = 0; point < 8; point++) {
      const theta = point * (Math.PI / 4) - Math.PI / 2;
      const radius = point % 2 ? outer * 0.38 : outer;
      const sx = ringX[index] + Math.cos(theta) * radius;
      const sy = ringY[index] + Math.sin(theta) * radius;
      if (point) ctx.lineTo(sx, sy);
      else ctx.moveTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (pointer.active) {
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, POINTER_RADIUS * unit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 3 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#141316';
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (shownImpacts !== impacts) {
    shownImpacts = impacts;
    readout.textContent = String(Math.min(impacts, 9999)).padStart(4, '0');
  }
}

function shove(x, y) {
  for (let index = 0; index < COUNT; index++) {
    const dx = px[index] - x;
    const dy = py[index] - y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > SLAP_RADIUS * unit) continue;
    const force = (1 - distance / (SLAP_RADIUS * unit)) * 1500 * unit;
    vx[index] += (dx / distance) * force;
    vy[index] += (dy / distance) * force - force * 0.5;
  }
}

hero.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  // Pointer velocity in px/s from the time between events, smoothed so one late event
  // cannot produce a violent fling.
  if (pointer.active) {
    const elapsed = Math.max(1 / 240, (event.timeStamp - pointer.time) / 1000);
    pointer.vx = pointer.vx * 0.5 + ((x - pointer.x) / elapsed) * 0.5;
    pointer.vy = pointer.vy * 0.5 + ((y - pointer.y) / elapsed) * 0.5;
  }
  pointer.time = event.timeStamp;
  pointer.x = x;
  pointer.y = y;
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.vx = 0;
  pointer.vy = 0;
});
hero.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  shove(event.clientX - rect.left, event.clientY - rect.top);
});

layout();
place();
for (let time = 0; time < WARMUP; time += STEP) step(STEP);

new ResizeObserver(layout).observe(hero);

let last = performance.now();
let carry = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  carry += dt;
  let solves = 0;
  while (carry >= STEP && solves < 6) {
    step(STEP);
    carry -= STEP;
    solves++;
  }
  if (solves === 6) carry = 0;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
