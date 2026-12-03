/**
 * Polygon ship thrust & exhaust dust drifting with Newtonian inertia among tumbling asteroids.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THRUST_ACCEL = 360; // px/s^2 forward thrust acceleration
const DRAG = 0.42; // gentle linear drag coefficient
const ASTEROID_COUNT = 15; // tumbling vector rocks in the belt
const DUST_RATE = 95; // exhaust dust particles spawned per second while thrusting
const WARMUP_SECONDS = 2.6; // seconds simulated before the opening frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const velEl = document.querySelector('[data-vel]');
const hdgEl = document.querySelector('[data-hdg]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let seed = 31415;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-rendered warm thrust glow sprite.
const plumeGlow = (() => {
  const off = document.createElement('canvas');
  off.width = 96;
  off.height = 96;
  const gctx = off.getContext('2d');
  const g = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
  g.addColorStop(0.4, 'rgba(255, 132, 56, 0.42)');
  g.addColorStop(1, 'rgba(255, 90, 30, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 96, 96);
  return off;
})();

let width = 1280;
let height = 720;
let scale = 1;

const ship = {
  x: 640,
  y: 360,
  vx: 95,
  vy: -30,
  angle: -0.3,
  turnVel: 0,
  thrusting: true,
  size: 20,
};

let stars = [];
let asteroids = [];
let dust = [];
let bolts = [];
let simTime = 0;
let dustCarry = 0;
let fireCooldown = 0;

function makeAsteroid(x, y, radius) {
  const verts = 9 + Math.floor(rand() * 5);
  const shape = [];
  for (let i = 0; i < verts; i++) {
    const a = (i / verts) * Math.PI * 2;
    const r = radius * (0.72 + rand() * 0.42);
    shape.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const speed = (28 + rand() * 68) * scale;
  const dir = rand() * Math.PI * 2;
  return {
    x,
    y,
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
    radius,
    angle: rand() * Math.PI * 2,
    spin: (rand() - 0.5) * 1.4,
    shape,
  };
}

function initField() {
  seed = 31415;
  stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: rand() * width,
      y: rand() * height,
      r: 0.6 + rand() * 1.4,
      a: 0.18 + rand() * 0.55,
    });
  }

  asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    const edge = rand();
    let x = rand() * width;
    let y = rand() * height;
    if (Math.hypot(x - width * 0.55, y - height * 0.45) < 160 * scale) {
      x = edge < 0.5 ? width * 0.14 : width * 0.88;
    }
    const radius = (22 + rand() * 34) * scale;
    asteroids.push(makeAsteroid(x, y, radius));
  }

  dust = [];
  bolts = [];
  ship.x = width * 0.52;
  ship.y = height * 0.36;
  ship.vx = 140 * scale;
  ship.vy = 25 * scale;
  ship.angle = 0.15;
  ship.size = 25 * scale;
  simTime = 0;
  dustCarry = 0;
  fireCooldown = 0.6;
}

function wrap(obj, pad) {
  if (obj.x < -pad) obj.x = width + pad;
  else if (obj.x > width + pad) obj.x = -pad;
  if (obj.y < -pad) obj.y = height + pad;
  else if (obj.y > height + pad) obj.y = -pad;
}

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function step(dt) {
  simTime += dt;

  // Autonomous pilot: weave across the unobstructed center-right & upper sky, avoiding the bottom-left headline.
  const patrolX = width * (0.62 + 0.22 * Math.cos(simTime * 0.72));
  const patrolY = height * (0.38 + 0.2 * Math.sin(simTime * 0.95));
  let steerX = patrolX - ship.x;
  let steerY = patrolY - ship.y;

  // Softly repel from the bottom-left copy zone so the ship stays framed in open space.
  if (ship.x < width * 0.44 && ship.y > height * 0.56) {
    steerX += 420 * scale;
    steerY -= 320 * scale;
  }

  let nearestRock = null;
  let nearestDist = Infinity;
  for (let i = 0; i < asteroids.length; i++) {
    const a = asteroids[i];
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < nearestDist) {
      nearestDist = d;
      nearestRock = a;
    }
    const safe = a.radius + 95 * scale;
    if (d < safe && d > 1) {
      const push = ((safe - d) / safe) * 420;
      steerX += (dx / d) * push;
      steerY += (dy / d) * push;
    }
  }

  const desiredAngle = Math.atan2(steerY, steerX);
  const diff = angleDiff(ship.angle, desiredAngle);
  ship.angle += Math.max(-4.2 * dt, Math.min(4.2 * dt, diff * 5.2 * dt));

  // Pulsed thrust bursts so inertia drift and dust plumes stay clearly visible.
  const speed = Math.hypot(ship.vx, ship.vy);
  ship.thrusting = Math.abs(diff) < 1.35 && (Math.sin(simTime * 2.4) > -0.45 || speed < 170 * scale);

  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * scale * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * scale * dt;

    dustCarry += DUST_RATE * dt;
    while (dustCarry >= 1) {
      dustCarry -= 1;
      const tailX = ship.x - Math.cos(ship.angle) * ship.size * 0.85;
      const tailY = ship.y - Math.sin(ship.angle) * ship.size * 0.85;
      const spread = (rand() - 0.5) * 0.65;
      const exhaustAngle = ship.angle + Math.PI + spread;
      const exhaustSpeed = (95 + rand() * 145) * scale;
      dust.push({
        x: tailX + (rand() - 0.5) * 4 * scale,
        y: tailY + (rand() - 0.5) * 4 * scale,
        vx: ship.vx * 0.25 + Math.cos(exhaustAngle) * exhaustSpeed,
        vy: ship.vy * 0.25 + Math.sin(exhaustAngle) * exhaustSpeed,
        r: (2 + rand() * 3.4) * scale,
        life: 1,
        decay: 0.72 + rand() * 0.55,
        warm: rand(),
      });
    }
  }

  // Clamp top drift speed and integrate inertia.
  const maxSpd = 310 * scale;
  const curSpd = Math.hypot(ship.vx, ship.vy);
  if (curSpd > maxSpd) {
    ship.vx = (ship.vx / curSpd) * maxSpd;
    ship.vy = (ship.vy / curSpd) * maxSpd;
  }
  const damp = Math.exp(-DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  wrap(ship, ship.size * 1.5);

  // Fire occasional crisp pulse bolt when lined up with an asteroid.
  fireCooldown -= dt;
  if (fireCooldown <= 0 && nearestRock && nearestDist < 380 * scale) {
    const aim = Math.atan2(nearestRock.y - ship.y, nearestRock.x - ship.x);
    if (Math.abs(angleDiff(ship.angle, aim)) < 0.35) {
      bolts.push({
        x: ship.x + Math.cos(ship.angle) * ship.size,
        y: ship.y + Math.sin(ship.angle) * ship.size,
        vx: Math.cos(ship.angle) * 620 * scale + ship.vx * 0.25,
        vy: Math.sin(ship.angle) * 620 * scale + ship.vy * 0.25,
        life: 0.7,
      });
      fireCooldown = 1.1;
    }
  }

  // Update asteroids.
  for (let i = 0; i < asteroids.length; i++) {
    const a = asteroids[i];
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    wrap(a, a.radius + 10);
  }

  // Update bolts & split hit asteroids into dust + smaller rocks.
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let hit = false;
    for (let j = asteroids.length - 1; j >= 0; j--) {
      const a = asteroids[j];
      if (Math.hypot(b.x - a.x, b.y - a.y) < a.radius) {
        hit = true;
        for (let k = 0; k < 14; k++) {
          const ang = rand() * Math.PI * 2;
          const spd = (50 + rand() * 140) * scale;
          dust.push({
            x: a.x,
            y: a.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: (1.8 + rand() * 2.8) * scale,
            life: 1,
            decay: 0.9 + rand() * 0.6,
            warm: 0.25,
          });
        }
        asteroids.splice(j, 1);
        if (a.radius > 26 * scale && asteroids.length < ASTEROID_COUNT + 4) {
          asteroids.push(makeAsteroid(a.x + 12, a.y - 10, a.radius * 0.58));
          asteroids.push(makeAsteroid(a.x - 12, a.y + 10, a.radius * 0.58));
        } else if (asteroids.length < ASTEROID_COUNT - 2) {
          asteroids.push(makeAsteroid(rand() < 0.5 ? -30 : width + 30, rand() * height, (26 + rand() * 26) * scale));
        }
        break;
      }
    }
    if (hit || b.life <= 0) bolts.splice(i, 1);
  }

  // Update exhaust & impact dust.
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-1.1 * dt);
    p.vy *= Math.exp(-1.1 * dt);
    p.r += 4.5 * scale * dt;
    p.life -= p.decay * dt;
    if (p.life <= 0) dust.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  initField();
  const warmupSteps = Math.round(WARMUP_SECONDS / STEP);
  for (let i = 0; i < warmupSteps; i++) step(STEP);
}

function draw() {
  ctx.fillStyle = '#06080e';
  ctx.fillRect(0, 0, width, height);

  // Crisp static starfield.
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.fillStyle = `rgba(216, 228, 255, ${s.a})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }

  // Tumbling vector asteroids with inner facet highlight.
  for (let i = 0; i < asteroids.length; i++) {
    const a = asteroids[i];
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.beginPath();
    ctx.moveTo(a.shape[0][0], a.shape[0][1]);
    for (let j = 1; j < a.shape.length; j++) ctx.lineTo(a.shape[j][0], a.shape[j][1]);
    ctx.closePath();
    ctx.fillStyle = 'rgba(20, 27, 44, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(182, 203, 240, 0.68)';
    ctx.lineWidth = 1.6 * scale;
    ctx.stroke();

    // Subtle interior facet line for vector depth.
    ctx.strokeStyle = 'rgba(182, 203, 240, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a.shape[0][0] * 0.45, a.shape[0][1] * 0.45);
    ctx.lineTo(a.shape[Math.floor(a.shape.length * 0.45)][0] * 0.6, a.shape[Math.floor(a.shape.length * 0.45)][1] * 0.6);
    ctx.stroke();
    ctx.restore();
  }

  // Exhaust dust cloud & sparks.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < dust.length; i++) {
    const p = dust[i];
    const a = Math.max(0, p.life);
    ctx.fillStyle =
      p.warm > 0.45
        ? `rgba(255, ${Math.round(140 + 85 * a)}, ${Math.round(62 + 80 * a)}, ${a * 0.65})`
        : `rgba(148, 184, 255, ${a * 0.5})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Pulse bolts.
  ctx.strokeStyle = '#ffd17a';
  ctx.lineWidth = 2.4 * scale;
  ctx.lineCap = 'round';
  for (let i = 0; i < bolts.length; i++) {
    const b = bolts[i];
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.028, b.y - b.vy * 0.028);
    ctx.stroke();
  }

  // Ship velocity inertia vector tick.
  ctx.strokeStyle = 'rgba(120, 170, 255, 0.25)';
  ctx.lineWidth = 1.2 * scale;
  ctx.setLineDash([4 * scale, 5 * scale]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.x + ship.vx * 0.28, ship.y + ship.vy * 0.28);
  ctx.stroke();
  ctx.setLineDash([]);

  // Polygon ship + flickering thruster cone & pre-rendered glow.
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  const sz = ship.size;

  if (ship.thrusting) {
    const flicker = 0.8 + 0.45 * Math.sin(simTime * 54);
    const glowSz = sz * 4.4 * flicker;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(plumeGlow, -sz * 0.9 - glowSz * 0.5, -glowSz * 0.5, glowSz, glowSz);
    ctx.restore();

    ctx.fillStyle = '#ffad54';
    ctx.beginPath();
    ctx.moveTo(-sz * 0.68, -sz * 0.3);
    ctx.lineTo(-sz * (1.35 + 0.5 * flicker), 0);
    ctx.lineTo(-sz * 0.68, sz * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(sz * 1.15, 0);
  ctx.lineTo(-sz * 0.85, -sz * 0.72);
  ctx.lineTo(-sz * 0.52, 0);
  ctx.lineTo(-sz * 0.85, sz * 0.72);
  ctx.closePath();
  ctx.fillStyle = '#111829';
  ctx.fill();
  ctx.strokeStyle = '#eef4ff';
  ctx.lineWidth = 2.2 * scale;
  ctx.stroke();

  // Cockpit accent pip.
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.arc(sz * 0.18, 0, sz * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const spd = Math.round(Math.hypot(ship.vx, ship.vy) / scale);
  const deg = Math.round((((ship.angle * 180) / Math.PI) % 360 + 360) % 360);
  velEl.textContent = String(spd).padStart(3, '0');
  hdgEl.textContent = `${String(deg).padStart(3, '0')}°`;
}

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let accum = 0;

function frame(now) {
  const dt = Math.min(0.4, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  while (accum >= STEP) {
    step(STEP);
    accum -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
