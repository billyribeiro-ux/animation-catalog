/**
 * Tower defense path & creeps with rotating turrets and curving homing projectiles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CREEP_SPEED = 118; // px/s base march speed along the winding lane
const SPAWN_INTERVAL = 0.62; // seconds between new creeps
const SHOT_SPEED = 360; // px/s homing projectile speed
const HOMING_TURN = 7.8; // rad/s maximum homing steering rate
const WARMUP_SECONDS = 14.0; // seconds simulated before the opening frame
// ---------------------------------------------------------------------------------------------

const WAYPOINTS_NORM = [
  [-0.02, 0.26],
  [0.2, 0.26],
  [0.2, 0.76],
  [0.48, 0.76],
  [0.48, 0.22],
  [0.76, 0.22],
  [0.76, 0.74],
  [1.02, 0.74],
];

const TURRET_SPECS = [
  { nx: 0.11, ny: 0.52, range: 215, color: '#0f766e', rate: 0.78 },
  { nx: 0.34, ny: 0.48, range: 235, color: '#1d4ed8', rate: 0.68 },
  { nx: 0.62, ny: 0.5, range: 235, color: '#c2410c', rate: 0.72 },
  { nx: 0.87, ny: 0.45, range: 215, color: '#0f766e', rate: 0.76 },
];

const page = document.querySelector('.page');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let seed = 5507;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let scale = 1;
const map = { x: 64, y: 150, w: 1152, h: 520 };

let pathPts = [];
let pathSegs = [];
let totalLength = 1;

let turrets = [];
let creeps = [];
let shots = [];
let blasts = [];
let spawnClock = 0;
let nextCreepId = 1;
let intercepted = 0;

function buildPath() {
  pathPts = WAYPOINTS_NORM.map(([nx, ny]) => ({
    x: map.x + nx * map.w,
    y: map.y + ny * map.h,
  }));
  pathSegs = [];
  totalLength = 0;
  for (let i = 0; i < pathPts.length - 1; i++) {
    const a = pathPts[i];
    const b = pathPts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    pathSegs.push({ a, b, start: totalLength, len, angle: Math.atan2(b.y - a.y, b.x - a.x) });
    totalLength += len;
  }

  turrets = TURRET_SPECS.map((s, idx) => ({
    x: map.x + s.nx * map.w,
    y: map.y + s.ny * map.h,
    range: s.range * scale,
    color: s.color,
    rate: s.rate,
    cooldown: idx * 0.18,
    angle: 0,
    recoil: 0,
  }));
}

function samplePath(dist) {
  const d = Math.max(0, Math.min(totalLength, dist));
  for (let i = 0; i < pathSegs.length; i++) {
    const seg = pathSegs[i];
    if (d <= seg.start + seg.len || i === pathSegs.length - 1) {
      const t = seg.len > 0 ? (d - seg.start) / seg.len : 0;
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * t,
        y: seg.a.y + (seg.b.y - seg.a.y) * t,
        angle: seg.angle,
      };
    }
  }
  return { x: pathPts[0].x, y: pathPts[0].y, angle: 0 };
}

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function spawnCreep() {
  const heavy = nextCreepId % 3 === 0;
  creeps.push({
    id: nextCreepId++,
    dist: 0,
    speed: CREEP_SPEED * (heavy ? 0.88 : 1.08) * scale,
    hp: heavy ? 220 : 135,
    maxHp: heavy ? 220 : 135,
    radius: (heavy ? 12.5 : 9.5) * scale,
    heavy,
    hitFlash: 0,
    x: pathPts[0].x,
    y: pathPts[0].y,
    angle: 0,
  });
}

function step(dt) {
  spawnClock -= dt;
  if (spawnClock <= 0) {
    spawnCreep();
    spawnClock = SPAWN_INTERVAL;
  }

  // Advance creeps along lane.
  for (let i = creeps.length - 1; i >= 0; i--) {
    const c = creeps[i];
    c.dist += c.speed * dt;
    c.hitFlash = Math.max(0, c.hitFlash - dt * 5);
    const pos = samplePath(c.dist);
    c.x = pos.x;
    c.y = pos.y;
    c.angle = pos.angle;
    if (c.dist >= totalLength) creeps.splice(i, 1);
  }

  // Rotate turrets toward lead creep in range and launch homing missiles.
  for (let i = 0; i < turrets.length; i++) {
    const t = turrets[i];
    t.recoil = Math.max(0, t.recoil - dt * 4.5);
    t.cooldown -= dt;

    let target = null;
    let bestDist = -1;
    for (let j = 0; j < creeps.length; j++) {
      const c = creeps[j];
      if (Math.hypot(c.x - t.x, c.y - t.y) <= t.range && c.dist > bestDist) {
        bestDist = c.dist;
        target = c;
      }
    }

    if (target) {
      const aim = Math.atan2(target.y - t.y, target.x - t.x);
      const diff = angleDiff(t.angle, aim);
      t.angle += Math.max(-7.5 * dt, Math.min(7.5 * dt, diff * 10 * dt));

      if (t.cooldown <= 0 && Math.abs(diff) < 0.35) {
        const muzzle = 20 * scale;
        const launchAngle = t.angle + (rand() - 0.5) * 0.45;
        shots.push({
          x: t.x + Math.cos(t.angle) * muzzle,
          y: t.y + Math.sin(t.angle) * muzzle,
          angle: launchAngle,
          speed: SHOT_SPEED * scale,
          targetId: target.id,
          color: t.color,
          damage: 28,
          life: 2.2,
          trail: [],
        });
        t.cooldown = t.rate;
        t.recoil = 1;
      }
    }
  }

  // Steer homing shots toward targets.
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.life -= dt;
    let target = creeps.find((c) => c.id === s.targetId);
    if (!target && creeps.length > 0) {
      // Re-acquire nearest living creep.
      let bestD = Infinity;
      for (let j = 0; j < creeps.length; j++) {
        const d = Math.hypot(creeps[j].x - s.x, creeps[j].y - s.y);
        if (d < bestD) {
          bestD = d;
          target = creeps[j];
        }
      }
      if (target) s.targetId = target.id;
    }

    if (target) {
      const desired = Math.atan2(target.y - s.y, target.x - s.x);
      const diff = angleDiff(s.angle, desired);
      s.angle += Math.max(-HOMING_TURN * dt, Math.min(HOMING_TURN * dt, diff));
    }

    s.x += Math.cos(s.angle) * s.speed * dt;
    s.y += Math.sin(s.angle) * s.speed * dt;
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > 14) s.trail.shift();

    if (target && Math.hypot(target.x - s.x, target.y - s.y) < target.radius + 7 * scale) {
      target.hp -= s.damage;
      target.hitFlash = 1;
      blasts.push({ x: s.x, y: s.y, r: 5 * scale, maxR: (target.hp <= 0 ? 34 : 18) * scale, color: s.color, life: 1 });
      if (target.hp <= 0) {
        const idx = creeps.indexOf(target);
        if (idx >= 0) creeps.splice(idx, 1);
        intercepted++;
      }
      shots.splice(i, 1);
      continue;
    }

    if (s.life <= 0) shots.splice(i, 1);
  }

  for (let i = blasts.length - 1; i >= 0; i--) {
    const b = blasts[i];
    b.life -= dt * 2.6;
    b.r += (b.maxR - b.r) * Math.min(1, dt * 10);
    if (b.life <= 0) blasts.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, page.clientWidth);
  height = Math.max(1, page.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const padX = Math.round(width * 0.05);
  map.x = padX;
  map.y = Math.round(height * 0.21);
  map.w = width - padX * 2;
  map.h = height - map.y - Math.round(height * 0.065);

  seed = 5507;
  creeps = [];
  shots = [];
  blasts = [];
  spawnClock = 0;
  nextCreepId = 1;
  intercepted = 0;
  buildPath();
  for (let i = 0; i < Math.round(WARMUP_SECONDS / STEP); i++) step(STEP);
}

function draw() {
  ctx.fillStyle = '#eef1ec';
  ctx.fillRect(0, 0, width, height);

  // Map container.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(map.x, map.y, map.w, map.h, 16 * scale);
  ctx.fillStyle = '#e3e8df';
  ctx.fill();
  ctx.strokeStyle = 'rgba(22, 32, 28, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();

  // Tactical grid dots.
  const grid = Math.round(32 * scale);
  ctx.fillStyle = 'rgba(22, 32, 28, 0.11)';
  for (let gx = map.x + grid; gx < map.x + map.w; gx += grid) {
    for (let gy = map.y + grid; gy < map.y + map.h; gy += grid) {
      ctx.fillRect(gx - 1, gy - 1, 2, 2);
    }
  }

  // Winding creep road (outer shoulder + inner pavement + center dashed guideline).
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pathPts[0].x, pathPts[0].y);
  for (let i = 1; i < pathPts.length; i++) ctx.lineTo(pathPts[i].x, pathPts[i].y);
  ctx.strokeStyle = '#c8d1c4';
  ctx.lineWidth = Math.round(48 * scale);
  ctx.stroke();

  ctx.strokeStyle = '#f5f6f2';
  ctx.lineWidth = Math.round(40 * scale);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([8 * scale, 10 * scale]);
  ctx.strokeStyle = 'rgba(22, 32, 28, 0.2)';
  ctx.lineWidth = 1.6 * scale;
  ctx.stroke();
  ctx.restore();

  // Turret range rings & rotating bases.
  for (let i = 0; i < turrets.length; i++) {
    const t = turrets[i];
    ctx.save();
    ctx.setLineDash([4 * scale, 6 * scale]);
    ctx.strokeStyle = 'rgba(22, 32, 28, 0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Concrete octagon pad.
    ctx.fillStyle = '#d3dcd0';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 21 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 32, 28, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rotating turret head + recoiling barrel.
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    const rec = t.recoil * 4.5 * scale;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(6 * scale - rec, -3.5 * scale, 18 * scale, 7 * scale, 2 * scale);
    ctx.fill();

    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eef1ec';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Creeps with directional chevrons and crisp health bars.
  for (let i = 0; i < creeps.length; i++) {
    const c = creeps[i];
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = c.hitFlash > 0.1 ? '#ffffff' : c.heavy ? '#b91c1c' : '#e11d48';
    ctx.beginPath();
    if (c.heavy) {
      // Armored hexagon.
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const px = Math.cos(a) * c.radius;
        const py = Math.sin(a) * c.radius;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      // Sleek diamond creep.
      ctx.moveTo(c.radius * 1.15, 0);
      ctx.lineTo(0, -c.radius * 0.85);
      ctx.lineTo(-c.radius * 0.9, 0);
      ctx.lineTo(0, c.radius * 0.85);
      ctx.closePath();
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 32, 28, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Health bar.
    if (c.hp < c.maxHp) {
      const bw = c.radius * 2.1;
      const bh = 3.5 * scale;
      const bx = c.x - bw * 0.5;
      const by = c.y - c.radius - 8 * scale;
      ctx.fillStyle = 'rgba(22, 32, 28, 0.25)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(bx, by, bw * Math.max(0, c.hp / c.maxHp), bh);
    }
  }

  // Curving homing shot trails and warheads.
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    if (s.trail.length > 1) {
      for (let j = 1; j < s.trail.length; j++) {
        const t = j / s.trail.length;
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = t * 0.65;
        ctx.lineWidth = (1.5 + 2.8 * t) * scale;
        ctx.beginPath();
        ctx.moveTo(s.trail[j - 1].x, s.trail[j - 1].y);
        ctx.lineTo(s.trail[j].x, s.trail[j].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#16201c';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Impact rings.
  for (let i = 0; i < blasts.length; i++) {
    const b = blasts[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, b.life * 0.8);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle tactical status footer inside map.
  ctx.font = `500 ${Math.round(11 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = 'rgba(22, 32, 28, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(`ACTIVE CREEPS ${String(creeps.length).padStart(2, '0')}`, map.x + 20 * scale, map.y + map.h - 16 * scale);
  ctx.textAlign = 'right';
  ctx.fillText(`INTERCEPTED ${String(intercepted).padStart(3, '0')}`, map.x + map.w - 20 * scale, map.y + map.h - 16 * scale);

  ctx.restore();
}

new ResizeObserver(layout).observe(page);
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
