/**
 * Tin dodgems. The player's car chases the pointer with real inertia; five rivals wander
 * the rink and take turns docking on the charging rail. Every collision is resolved with
 * an elastic impulse — cars shove each other spinning, squeal, and leave skid marks under
 * the overhead charge grid.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PLAYER_MAXV = 340;      // px/s
const PLAYER_ACCEL = 1000;    // px/s^2
const AI_MAXV = 235;          // px/s
const AI_ACCEL = 720;         // px/s^2
const CAR_R = 40;             // collision radius, px
const CAR_SCALE = 1.3;        // draw scale for every car
const RAIL_INSET = 26;        // charging rail strip inset above the rink's bottom edge
const DOCK_LIFT = 21;         // docked car centre height above the rail strip
const KEEPOUT_PAD = 70;       // clearance every car keeps from the copy block and readout
const WALL_BOUNCE = 0.78;     // speed kept off the rink wall
const SPIN_DECAY = 2.3;       // per second, how fast a spin dies
const SKID_LIFE = 6.5;        // seconds a skid mark lasts
const FLASH_LIFE = 0.42;      // seconds a collision flash lasts
const SQUEAL_LIFE = 0.85;     // seconds the rubber-squeal arcs last
const DOCK_DWELL = 3.2;       // seconds a car charges on the rail
const WANDER_TIME = 5.2;      // seconds a car roams before heading back to the rail
const AIM_EASE = 7.0;         // how fast the player's car chases the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const rand = Math.random;

let W = 1, H = 1, floorImg = null, vignette = null;
const rink = { x: 0, y: 0, w: 0, h: 0 };
const posts = [];
const keepouts = [];          // no-go rects: the copy block and the readout, padded
const cars = [];
const skids = [];
const flashes = [];
const sparks = [];
const squeals = [];
const pointer = { x: 0, y: 0 };
const aim = { x: 0, y: 0 };
let ct = 0;
let startMs = 0;
let lastNow = 0;
let bumps = 0;
let readoutText = '';
let seeded = false;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerpAngle = (a, b, t) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

const PALETTE = [
  { body: '#d95545', roof: '#e8806f' }, // player
  { body: '#3f8f8a', roof: '#63ada8' },
  { body: '#d9a441', roof: '#e6bc68' },
  { body: '#e3dbc8', roof: '#efe9d9' },
  { body: '#4a6fa5', roof: '#6c8cbd' },
  { body: '#7d8c5a', roof: '#99a678' },
];

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  rink.x = W * 0.045;
  rink.y = H * 0.06;
  rink.w = W * 0.91;
  rink.h = H * 0.88;
  posts.length = 0;
  const railY = rink.y + rink.h - RAIL_INSET;
  posts.push({ x: W * 0.42, y: railY - DOCK_LIFT, ang: Math.PI });
  posts.push({ x: W * 0.76, y: railY - DOCK_LIFT, ang: 0 });
  // Cars must never drive under the copy block or the readout.
  keepouts.length = 0;
  for (const el of document.querySelectorAll('.copy, .readout')) {
    const r = el.getBoundingClientRect();
    keepouts.push({
      x: r.left - KEEPOUT_PAD,
      y: r.top - KEEPOUT_PAD,
      x2: r.right + KEEPOUT_PAD,
      y2: r.bottom + KEEPOUT_PAD,
    });
  }
  buildStatic();
  if (!seeded) seedCars();
  for (const c of cars) {
    c.x = clamp(c.x, rink.x + CAR_R, rink.x + rink.w - CAR_R);
    c.y = clamp(c.y, rink.y + CAR_R, rink.y + rink.h - CAR_R);
    if (c.state === 'docked') {
      c.x = c.post.x;
      c.y = c.post.y;
    }
  }
}

function inKeepout(x, y, extra) {
  for (const f of keepouts) {
    if (x > f.x - extra && x < f.x2 + extra && y > f.y - extra && y < f.y2 + extra) return true;
  }
  return false;
}

function randomTarget() {
  for (let tries = 0; tries < 24; tries++) {
    const x = rink.x + 90 + rand() * (rink.w - 180);
    const y = rink.y + 90 + rand() * (rink.h - 180);
    if (!inKeepout(x, y, 44)) return { x, y };
  }
  return {
    x: rink.x + rink.w * (0.62 + rand() * 0.3),
    y: rink.y + rink.h * (0.55 + rand() * 0.34),
  };
}

function seedCars() {
  seeded = true;
  cars.push({
    kind: 'player', color: PALETTE[0], post: null, state: 'free', stateT: 0,
    x: W * 0.72, y: H * 0.6, vx: -200, vy: -140, ang: Math.atan2(-140, -200), angV: 0,
    target: null, skidAcc: 0, lastHit: -10, bolts: [], boltT: 0,
  });
  for (let i = 0; i < 2; i++) {
    cars.push({
      kind: 'docker', color: PALETTE[1 + i], post: posts[i], state: 'docked', stateT: 0,
      x: posts[i].x, y: posts[i].y, vx: 0, vy: 0, ang: posts[i].ang, angV: 0,
      target: null, skidAcc: 0, lastHit: -10, bolts: [], boltT: 0,
    });
  }
  for (let i = 0; i < 3; i++) {
    const target = null;
    const car = {
      kind: 'wander', color: PALETTE[3 + i], post: null, state: 'free', stateT: 0,
      x: 0, y: 0, vx: 0, vy: 0, ang: rand() * Math.PI * 2, angV: 0,
      target: null, skidAcc: 0, lastHit: -10, bolts: [], boltT: 0,
    };
    car.target = randomTarget();
    car.x = rink.x + rink.w * (0.58 + 0.14 * i);
    car.y = rink.y + rink.h * (0.3 + 0.16 * ((i * 7) % 3));
    const a = rand() * Math.PI * 2;
    car.vx = Math.cos(a) * 150;
    car.vy = Math.sin(a) * 150;
    cars.push(car);
  }
}

function buildStatic() {
  floorImg = document.createElement('canvas');
  floorImg.width = Math.round(W * DPR);
  floorImg.height = Math.round(H * DPR);
  const g = floorImg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#0e1216';
  g.fillRect(0, 0, W, H);
  // Wall band.
  g.strokeStyle = '#12171d';
  g.lineWidth = 30;
  g.beginPath();
  g.roundRect(rink.x - 8, rink.y - 8, rink.w + 16, rink.h + 16, 36);
  g.stroke();
  // Floor.
  g.fillStyle = '#232a30';
  g.beginPath();
  g.roundRect(rink.x, rink.y, rink.w, rink.h, 28);
  g.fill();
  // Tiles.
  for (let gx = rink.x; gx < rink.x + rink.w; gx += 84) {
    for (let gy = rink.y; gy < rink.y + rink.h; gy += 84) {
      if (((gx / 84 + gy / 84) | 0) % 2 === 0) {
        g.fillStyle = 'rgba(255, 255, 255, 0.028)';
        g.fillRect(gx, gy, 84, 84);
      }
    }
  }
  // Charging rail: a live bus bar on the floor along the rink's bottom edge.
  const railY = rink.y + rink.h - RAIL_INSET;
  g.save();
  g.beginPath();
  g.roundRect(rink.x, rink.y, rink.w, rink.h, 28);
  g.clip();
  g.strokeStyle = 'rgba(255, 196, 90, 0.13)';
  g.lineWidth = 20;
  g.beginPath();
  g.moveTo(rink.x + 26, railY);
  g.lineTo(rink.x + rink.w - 26, railY);
  g.stroke();
  g.strokeStyle = '#1a2027';
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(rink.x + 26, railY);
  g.lineTo(rink.x + rink.w - 26, railY);
  g.stroke();
  g.strokeStyle = 'rgba(255, 196, 90, 0.85)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(rink.x + 26, railY);
  g.lineTo(rink.x + rink.w - 26, railY);
  g.stroke();
  g.strokeStyle = '#2c363e';
  g.lineWidth = 6;
  g.beginPath();
  for (let x = rink.x + 86; x < rink.x + rink.w - 60; x += 118) {
    g.moveTo(x, railY + 6);
    g.lineTo(x, railY - 17);
  }
  g.stroke();
  g.restore();

  // Painted centre ring and lanes.
  g.strokeStyle = 'rgba(120, 140, 155, 0.35)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(rink.x + rink.w / 2, rink.y + rink.h / 2, H * 0.26, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(120, 140, 155, 0.2)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(rink.x + 40, rink.y + rink.h / 2);
  g.lineTo(rink.x + rink.w - 40, rink.y + rink.h / 2);
  g.stroke();
  // Scuffs and wear baked into the enamel.
  for (let i = 0; i < 46; i++) {
    const x = rink.x + 40 + rand() * (rink.w - 80);
    const y = rink.y + 40 + rand() * (rink.h - 80);
    const r = 30 + rand() * 150;
    const a0 = rand() * Math.PI * 2;
    const span = 0.5 + rand() * 1.6;
    g.strokeStyle = rand() < 0.5 ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.045)';
    g.lineWidth = 1 + rand() * 2;
    g.beginPath();
    g.arc(x, y, r, a0, a0 + span);
    g.stroke();
  }
  // Charging pole bases where the docked cars plug into the rail.
  for (const p of posts) {
    g.fillStyle = '#2c363e';
    g.strokeStyle = '#151a1f';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(p.x - 24, railY - 12, 48, 24, 8);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255, 196, 90, 0.6)';
    g.fillRect(p.x - 24, railY - 12, 48, 4);
    g.fillStyle = '#46555f';
    g.beginPath();
    g.arc(p.x - 12, railY - 17, 3, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(p.x + 12, railY - 17, 3, 0, Math.PI * 2);
    g.fill();
  }
  // Vignette.
  vignette = document.createElement('canvas');
  vignette.width = Math.round(W * DPR);
  vignette.height = Math.round(H * DPR);
  const v = vignette.getContext('2d');
  v.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rad = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  rad.addColorStop(0, 'rgba(5, 7, 9, 0)');
  rad.addColorStop(1, 'rgba(5, 7, 9, 0.5)');
  v.fillStyle = rad;
  v.fillRect(0, 0, W, H);
}

function steer(car, maxv, accel, dt) {
  const tx = car.target ? car.target.x : aim.x;
  const ty = car.target ? car.target.y : aim.y;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const dl = Math.hypot(dx, dy);
  let dvx = 0;
  let dvy = 0;
  if (dl > 26) {
    dvx = (dx / dl) * maxv - car.vx;
    dvy = (dy / dl) * maxv - car.vy;
  } else {
    dvx = -car.vx;
    dvy = -car.vy;
  }
  const dm = Math.hypot(dvx, dvy);
  const cap = accel * dt;
  if (dm > cap) {
    dvx = (dvx / dm) * cap;
    dvy = (dvy / dm) * cap;
  }
  car.vx += dvx;
  car.vy += dvy;
  const speed = Math.hypot(car.vx, car.vy);
  const capV = maxv * 1.05;
  if (speed > capV) {
    car.vx = (car.vx / speed) * capV;
    car.vy = (car.vy / speed) * capV;
  }
  if (speed > 50) car.ang = lerpAngle(car.ang, Math.atan2(car.vy, car.vx), Math.min(1, 7 * dt));
}

function update(dt) {
  // Player's aim glides toward the pointer.
  const e = 1 - Math.exp(-AIM_EASE * dt);
  aim.x += (pointer.x - aim.x) * e;
  aim.y += (pointer.y - aim.y) * e;

  for (const car of cars) {
    if (car.kind === 'player') {
      car.target = null;
      steer(car, PLAYER_MAXV, PLAYER_ACCEL, dt);
    } else if (car.state === 'docked') {
      car.stateT += dt;
      car.vx = car.vy = 0;
      car.ang = car.post.ang;
      car.boltT += dt;
      if (car.boltT > 0.12) {
        car.boltT = 0;
        car.bolts = [0, 1, 2].map(() => [
          { x: (rand() - 0.5) * 16, y: -10 },
          { x: (rand() - 0.5) * 20, y: -20 },
          { x: (rand() - 0.5) * 14, y: -30 },
          { x: (rand() - 0.5) * 10, y: -40 },
        ]);
      }
      if (car.stateT > DOCK_DWELL) {
        car.state = 'wander';
        car.stateT = 0;
        car.target = randomTarget();
      }
    } else if (car.kind === 'docker' && car.state === 'return') {
      car.target = { x: car.post.x, y: car.post.y };
      steer(car, AI_MAXV * 0.85, AI_ACCEL, dt);
      if (Math.hypot(car.post.x - car.x, car.post.y - car.y) < 14 && Math.hypot(car.vx, car.vy) < 120) {
        car.state = 'docked';
        car.stateT = 0;
        car.boltT = 0;
        car.bolts = [];
        car.x = car.post.x;
        car.y = car.post.y;
        car.vx = car.vy = 0;
        car.ang = car.post.ang;
      }
    } else {
      steer(car, AI_MAXV, AI_ACCEL, dt);
      car.stateT += dt;
      const arrived = car.target && Math.hypot(car.target.x - car.x, car.target.y - car.y) < 44;
      if (arrived || car.stateT > WANDER_TIME) {
        if (car.kind === 'docker') {
          car.state = 'return';
          car.stateT = 0;
        } else {
          car.target = randomTarget();
          car.stateT = 0;
        }
      }
    }

    if (car.state !== 'docked') {
      car.x += car.vx * dt;
      car.y += car.vy * dt;
      // Walls.
      const L = rink.x + CAR_R + 4;
      const Rr = rink.x + rink.w - CAR_R - 4;
      const T = rink.y + CAR_R + 4;
      const B = rink.y + rink.h - CAR_R - 4;
      if (car.x < L) { car.x = L; car.vx = Math.abs(car.vx) * WALL_BOUNCE; car.angV *= 0.6; }
      if (car.x > Rr) { car.x = Rr; car.vx = -Math.abs(car.vx) * WALL_BOUNCE; car.angV *= 0.6; }
      if (car.y < T) { car.y = T; car.vy = Math.abs(car.vy) * WALL_BOUNCE; car.angV *= 0.6; }
      if (car.y > B) { car.y = B; car.vy = -Math.abs(car.vy) * WALL_BOUNCE; car.angV *= 0.6; }
      // Copy keep-out: a car shoved toward the copy or the readout bounces off that edge.
      for (const f of keepouts) {
        if (car.x <= f.x || car.x >= f.x2 || car.y <= f.y || car.y >= f.y2) continue;
        const pl = car.x - f.x;
        const pr = f.x2 - car.x;
        const pt = car.y - f.y;
        const pb = f.y2 - car.y;
        let m = Infinity;
        let side = '';
        if (f.x >= L && pl < m) { m = pl; side = 'l'; }
        if (f.x2 <= Rr && pr < m) { m = pr; side = 'r'; }
        if (f.y >= T && pt < m) { m = pt; side = 't'; }
        if (f.y2 <= B && pb < m) { m = pb; side = 'b'; }
        if (side === 'l') { car.x = f.x; car.vx = -Math.abs(car.vx) * WALL_BOUNCE; }
        else if (side === 'r') { car.x = f.x2; car.vx = Math.abs(car.vx) * WALL_BOUNCE; }
        else if (side === 't') { car.y = f.y; car.vy = -Math.abs(car.vy) * WALL_BOUNCE; }
        else if (side === 'b') { car.y = f.y2; car.vy = Math.abs(car.vy) * WALL_BOUNCE; }
        car.angV *= 0.6;
      }
    }
    car.angV *= Math.exp(-SPIN_DECAY * dt);
    car.ang += car.angV * dt;

    // Skid marks while sliding sideways or just after a hit.
    car.skidAcc += dt;
    if (car.skidAcc > 0.032) {
      car.skidAcc = 0;
      const speed = Math.hypot(car.vx, car.vy);
      const sliding = (speed > 170 && (Math.abs(car.angV) > 1.5 || ct - car.lastHit < 0.3)) || Math.abs(car.angV) > 3;
      if (sliding && car.state !== 'docked') {
        const fx = Math.cos(car.ang);
        const fy = Math.sin(car.ang);
        const rx = car.x - fx * 18 * CAR_SCALE;
        const ry = car.y - fy * 18 * CAR_SCALE;
        const half = 13 * CAR_SCALE;
        for (const side of [-1, 1]) {
          skids.push({
            x1: rx - fy * half * side - car.vx * 0.02,
            y1: ry + fx * half * side - car.vy * 0.02,
            x2: rx - fy * half * side + car.vx * 0.02,
            y2: ry + fx * half * side + car.vy * 0.02,
            born: ct,
          });
        }
        if (skids.length > 170) skids.splice(0, skids.length - 170);
      }
    }
  }

  // Elastic collisions, equal mass.
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < CAR_R * 2) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = CAR_R * 2 - d;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          const jimp = (rel * 1.88) / 2;
          a.vx -= jimp * nx;
          a.vy -= jimp * ny;
          b.vx += jimp * nx;
          b.vy += jimp * ny;
          a.angV += rel * 0.01 + (rand() - 0.5) * 3;
          b.angV -= rel * 0.01 + (rand() - 0.5) * 3;
          if (a.state === 'docked') { a.state = 'wander'; a.target = randomTarget(); a.stateT = 0; }
          if (b.state === 'docked') { b.state = 'wander'; b.target = randomTarget(); b.stateT = 0; }
          if (rel > 90) {
            bumps++;
            a.lastHit = b.lastHit = ct;
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            flashes.push({ x: mx, y: my, born: ct });
            squeals.push({ x: mx, y: my, r: 26 + rand() * 18, a0: rand() * Math.PI * 2, born: ct });
            for (let n = 0; n < 9; n++) {
              const ang = rand() * Math.PI * 2;
              sparks.push({ x: mx, y: my, ang, len: 12 + rand() * 26, born: ct });
            }
          }
        }
      }
    }
  }
}

function drawCar(car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.scale(CAR_SCALE, CAR_SCALE);
  ctx.fillStyle = 'rgba(8, 11, 14, 0.3)';
  ctx.beginPath();
  ctx.ellipse(4, 7, 32, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.ang);
  ctx.strokeStyle = '#14181c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-35, -23, 70, 46, 13);
  ctx.stroke();
  ctx.fillStyle = car.color.body;
  ctx.beginPath();
  ctx.roundRect(-32, -20, 64, 40, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(-30, -18, 60, 4);
  ctx.fillRect(-30, 8, 60, 4);
  ctx.fillStyle = car.color.roof;
  ctx.beginPath();
  ctx.roundRect(-16, -13, 22, 26, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(14, 20, 24, 0.88)';
  ctx.beginPath();
  ctx.roundRect(9, -12, 15, 24, 4);
  ctx.fill();
  ctx.fillStyle = '#d5dde3';
  ctx.beginPath();
  ctx.arc(-2, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4b5860';
  ctx.beginPath();
  ctx.arc(-2, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 233, 184, 0.95)';
  ctx.beginPath();
  ctx.arc(31, -10, 3, 0, Math.PI * 2);
  ctx.arc(31, 10, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 90, 74, 0.8)';
  ctx.beginPath();
  ctx.arc(-31, -10, 2.6, 0, Math.PI * 2);
  ctx.arc(-31, 10, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawChargeArcs(car) {
  if (car.state !== 'docked' || car.bolts.length === 0) return;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.scale(CAR_SCALE, CAR_SCALE);
  for (let i = 0; i < car.bolts.length; i++) {
    const bolt = car.bolts[i];
    const a = 0.45 + 0.35 * Math.sin(ct * 9 + i * 2.1);
    ctx.strokeStyle = `rgba(255, 217, 138, ${a.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bolt[0].x, bolt[0].y);
    for (const p of bolt) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 224, 160, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bolt[bolt.length - 1].x, bolt[bolt.length - 1].y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const pulse = 0.3 + 0.2 * Math.sin(ct * 6);
  ctx.strokeStyle = `rgba(255, 217, 138, ${pulse.toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function render(nowMs) {
  if (!startMs) {
    startMs = nowMs;
    lastNow = nowMs;
  }
  const dt = Math.min(0.05, (nowMs - lastNow) / 1000);
  lastNow = nowMs;
  ct = (nowMs - startMs) / 1000; // seconds, one clock for everything
  update(dt);

  ctx.drawImage(floorImg, 0, 0, W, H);

  // Energy pulse travelling the charging rail.
  const railY = rink.y + rink.h - RAIL_INSET;
  const spanP = rink.w - 52;
  const px = rink.x + 26 + ((ct * 240) % spanP);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rink.x, rink.y, rink.w, rink.h, 28);
  ctx.clip();
  for (let i = 2; i >= 0; i--) {
    const x1 = px - i * 26;
    ctx.strokeStyle = `rgba(255, 217, 138, ${(0.7 - i * 0.22).toFixed(3)})`;
    ctx.lineWidth = 5 - i;
    ctx.beginPath();
    ctx.moveTo(x1, railY);
    ctx.lineTo(x1 + 22, railY);
    ctx.stroke();
  }
  ctx.restore();

  // Skid marks.
  for (let i = skids.length - 1; i >= 0; i--) {
    const s = skids[i];
    const age = ct - s.born;
    if (age > SKID_LIFE) {
      skids.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(10, 13, 16, ${(0.42 * (1 - age / SKID_LIFE)).toFixed(3)})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  const dockedCount = cars.filter((c) => c.state === 'docked').length;
  for (const car of cars) {
    if (car.kind === 'player') continue;
    drawCar(car);
  }
  drawCar(cars[0]);
  for (const car of cars) drawChargeArcs(car);

  // The overhead charge grid, above everything on the floor.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rink.x, rink.y, rink.w, rink.h, 28);
  ctx.clip();
  ctx.strokeStyle = 'rgba(214, 229, 240, 0.17)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = rink.x + 44; x < rink.x + rink.w; x += 88) {
    ctx.moveTo(x, rink.y);
    ctx.lineTo(x, rink.y + rink.h);
  }
  for (let y = rink.y + 44; y < rink.y + rink.h; y += 88) {
    ctx.moveTo(rink.x, y);
    ctx.lineTo(rink.x + rink.w, y);
  }
  ctx.stroke();
  ctx.restore();

  ctx.drawImage(vignette, 0, 0, W, H);

  // Collision flashes, squeal arcs and sparks.
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    const p = (ct - f.born) / FLASH_LIFE;
    if (p >= 1) {
      flashes.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(255, 210, 150, ${(1 - p).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 16 + 96 * p, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 240, 220, ${(0.7 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 6 + 40 * p, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = squeals.length - 1; i >= 0; i--) {
    const q = squeals[i];
    const p = (ct - q.born) / SQUEAL_LIFE;
    if (p >= 1) {
      squeals.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(255, 238, 210, ${(0.8 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.r + 14 * p, q.a0, q.a0 + 1.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.r * 0.6 + 10 * p, q.a0 + 2.4, q.a0 + 3.7);
    ctx.stroke();
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    const age = ct - p.born;
    if (age > 0.3) {
      sparks.splice(i, 1);
      continue;
    }
    const k = 1 - age / 0.3;
    ctx.strokeStyle = `rgba(255, 232, 190, ${k.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.ang) * 8 * age * 20 * 0.2, p.y + Math.sin(p.ang) * 8 * age * 20 * 0.2);
    ctx.lineTo(p.x + Math.cos(p.ang) * (8 + p.len * (0.4 + age)), p.y + Math.sin(p.ang) * (8 + p.len * (0.4 + age)));
    ctx.stroke();
  }

  setReadout(`BUMPS ${String(bumps).padStart(2, '0')} · ON THE RAIL ${dockedCount}`);
}

function setReadout(text) {
  if (text !== readoutText) {
    readoutText = text;
    readout.textContent = text;
  }
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layout());

layout();
pointer.x = W * 0.58;
pointer.y = H * 0.54;
aim.x = pointer.x;
aim.y = pointer.y;
const firstNow = performance.now();
startMs = firstNow;
lastNow = firstNow;
render(firstNow);
function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
