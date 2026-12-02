/**
 * Crowd flow toward dual exits. A Dijkstra distance field computed over an architectural floorplan
 * gives every walkable cell a smooth shortest-path gradient around pillars and partition walls,
 * while a preallocated spatial hash applies personal-space repulsion that forms realistic arches at
 * bottlenecks. Agents re-enter continuously from the left concourse entry so the flow loops cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PLAN_W = 100; // architectural floorplan grid width
const PLAN_H = 68; // architectural floorplan grid height
const CROWD_SIZE = 540; // number of simulated pedestrians
const BASE_SPEED = 18.5; // desired walking speed in plan units per second
const PERSONAL_RADIUS = 1.38; // social-force spacing radius between pedestrians
const REPULSION = 42; // pairwise pushing strength inside dense queues
const WALL_MARGIN = 1.15; // clearance kept from walls and columns
const FIXED_DT = 1 / 60; // physics integration step
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const exitedEl = document.querySelector('[data-exited]');
const rateEl = document.querySelector('[data-rate]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const N = PLAN_W * PLAN_H;
const solid = new Uint8Array(N); // 1 = wall or structural column
const distField = new Float32Array(N);
const flowX = new Float32Array(N);
const flowY = new Float32Array(N);

// Floorplan walls & structural baffles in plan coordinates (0..PLAN_W, 0..PLAN_H)
// Exit wall sits at x = 80 with two crisp portals: Exit A (y: 16..26) and Exit B (y: 42..52)
const EXIT_WALL_X = 80;
const EXITS = [
  { label: 'EXIT A', x: EXIT_WALL_X, y0: 17, y1: 25 },
  { label: 'EXIT B', x: EXIT_WALL_X, y0: 43, y1: 51 },
];
const PILLARS = [
  { x: 34, y: 20, w: 6, h: 12 },
  { x: 34, y: 38, w: 6, h: 12 },
  { x: 56, y: 27, w: 6, h: 14 },
  { x: 64, y: 12, w: 4, h: 7 },
  { x: 64, y: 49, w: 4, h: 7 },
];

function buildFloorplan() {
  solid.fill(0);
  // Outer concourse perimeter walls (top & bottom full width; exit partition wall at x = EXIT_WALL_X)
  for (let x = 0; x < PLAN_W; x++) {
    solid[x] = 1;
    solid[PLAN_W + x] = 1;
    solid[(PLAN_H - 1) * PLAN_W + x] = 1;
    solid[(PLAN_H - 2) * PLAN_W + x] = 1;
  }
  for (let y = 0; y < PLAN_H; y++) {
    const inExitA = y >= EXITS[0].y0 && y <= EXITS[0].y1;
    const inExitB = y >= EXITS[1].y0 && y <= EXITS[1].y1;
    if (!inExitA && !inExitB) {
      solid[y * PLAN_W + EXIT_WALL_X] = 1;
      solid[y * PLAN_W + EXIT_WALL_X + 1] = 1;
    }
  }
  // Structural columns & crowd-dividing baffles
  for (let p = 0; p < PILLARS.length; p++) {
    const pl = PILLARS[p];
    for (let y = pl.y; y < pl.y + pl.h; y++) {
      for (let x = pl.x; x < pl.x + pl.w; x++) {
        solid[y * PLAN_W + x] = 1;
      }
    }
  }

  // BFS / Dijkstra distance field from exit apron (x >= EXIT_WALL_X + 12) backward across the hall
  distField.fill(1e6);
  const queue = new Int32Array(N * 2);
  let qHead = 0;
  let qTail = 0;
  for (let y = 3; y < PLAN_H - 3; y++) {
    for (let x = EXIT_WALL_X + 12; x < PLAN_W - 1; x++) {
      const idx = y * PLAN_W + x;
      if (!solid[idx]) {
        distField[idx] = 0;
        queue[qTail++] = idx;
      }
    }
  }

  const dirs = [
    [-1, 0, 1],
    [1, 0, 1],
    [0, -1, 1],
    [0, 1, 1],
    [-1, -1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [1, 1, 1.414],
  ];

  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % PLAN_W;
    const cy = (curr / PLAN_W) | 0;
    const cd = distField[curr];
    for (let d = 0; d < 8; d++) {
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (nx < 0 || nx >= PLAN_W || ny < 0 || ny >= PLAN_H) continue;
      const nIdx = ny * PLAN_W + nx;
      if (solid[nIdx]) continue;
      // Avoid corner-cutting diagonally across solid cells
      if (d >= 4 && (solid[cy * PLAN_W + nx] || solid[ny * PLAN_W + cx])) continue;
      const nd = cd + dirs[d][2];
      if (nd + 0.001 < distField[nIdx]) {
        distField[nIdx] = nd;
        queue[qTail++] = nIdx;
      }
    }
  }

  // Compute smooth normalized steering vectors down the distance gradient
  for (let y = 1; y < PLAN_H - 1; y++) {
    for (let x = 1; x < PLAN_W - 1; x++) {
      const idx = y * PLAN_W + x;
      if (solid[idx]) continue;
      const dl = solid[idx - 1] ? distField[idx] + 1.5 : distField[idx - 1];
      const dr = solid[idx + 1] ? distField[idx] + 1.5 : distField[idx + 1];
      const du = solid[idx - PLAN_W] ? distField[idx] + 1.5 : distField[idx - PLAN_W];
      const dd = solid[idx + PLAN_W] ? distField[idx] + 1.5 : distField[idx + PLAN_W];
      let gx = dl - dr;
      let gy = du - dd;
      const len = Math.hypot(gx, gy) || 1;
      flowX[idx] = gx / len;
      flowY[idx] = gy / len;
    }
  }
}

let seed = 20261;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Preallocated pedestrian arrays
const px = new Float32Array(CROWD_SIZE);
const py = new Float32Array(CROWD_SIZE);
const vx = new Float32Array(CROWD_SIZE);
const vy = new Float32Array(CROWD_SIZE);
const speedMul = new Float32Array(CROWD_SIZE);
const pressure = new Float32Array(CROWD_SIZE);

// Spatial hash grid for O(N) personal-space collision avoidance (cell size = 2 plan units)
const HASH_W = Math.ceil(PLAN_W / 2);
const HASH_H = Math.ceil(PLAN_H / 2);
const hashHead = new Int32Array(HASH_W * HASH_H);
const hashNext = new Int32Array(CROWD_SIZE);

function isBlocked(x, y) {
  const gx = x | 0;
  const gy = y | 0;
  if (gx < 0 || gx >= PLAN_W || gy < 0 || gy >= PLAN_H) return true;
  return solid[gy * PLAN_W + gx] === 1;
}

function respawnAtEntry(i) {
  px[i] = 2 + rand() * 8;
  py[i] = 6 + rand() * (PLAN_H - 12);
  vx[i] = BASE_SPEED * 0.6;
  vy[i] = 0;
  pressure[i] = 0;
}

function initCrowd() {
  for (let i = 0; i < CROWD_SIZE; i++) {
    speedMul[i] = 0.84 + rand() * 0.34;
    // Start the crowd in a dense wave occupying the left-to-mid concourse so surge toward exits reads clearly
    let x = 4;
    let y = 34;
    for (let tries = 0; tries < 20; tries++) {
      x = 4 + rand() * 54;
      y = 5 + rand() * (PLAN_H - 10);
      if (!isBlocked(x, y) && !isBlocked(x + 1, y) && !isBlocked(x - 1, y)) break;
    }
    px[i] = x;
    py[i] = y;
    vx[i] = BASE_SPEED * 0.45;
    vy[i] = 0;
    pressure[i] = 0;
  }
}

let exitedTotal = 0;
let simTime = 0;

function step(dt) {
  simTime += dt;
  hashHead.fill(-1);
  for (let i = 0; i < CROWD_SIZE; i++) {
    const hx = Math.max(0, Math.min(HASH_W - 1, (px[i] * 0.5) | 0));
    const hy = Math.max(0, Math.min(HASH_H - 1, (py[i] * 0.5) | 0));
    const cell = hy * HASH_W + hx;
    hashNext[i] = hashHead[cell];
    hashHead[cell] = i;
  }

  const minDist = PERSONAL_RADIUS * 2;
  const minDist2 = minDist * minDist;

  for (let i = 0; i < CROWD_SIZE; i++) {
    const x = px[i];
    const y = py[i];
    const gx = Math.max(1, Math.min(PLAN_W - 2, x | 0));
    const gy = Math.max(1, Math.min(PLAN_H - 2, y | 0));
    const idx = gy * PLAN_W + gx;

    const desiredSpeed = BASE_SPEED * speedMul[i];
    const dvx = flowX[idx] * desiredSpeed;
    const dvy = flowY[idx] * desiredSpeed;

    let fx = (dvx - vx[i]) * 5.2;
    let fy = (dvy - vy[i]) * 5.2;
    let crowdPush = 0;

    // Pairwise social-force repulsion via spatial hash
    const hx = Math.max(0, Math.min(HASH_W - 1, (x * 0.5) | 0));
    const hy = Math.max(0, Math.min(HASH_H - 1, (y * 0.5) | 0));
    for (let oy = -1; oy <= 1; oy++) {
      const ny = hy + oy;
      if (ny < 0 || ny >= HASH_H) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const nx = hx + ox;
        if (nx < 0 || nx >= HASH_W) continue;
        let j = hashHead[ny * HASH_W + nx];
        while (j !== -1) {
          if (j !== i) {
            const dx = x - px[j];
            const dy = y - py[j];
            const d2 = dx * dx + dy * dy;
            if (d2 < minDist2 && d2 > 0.0001) {
              const d = Math.sqrt(d2);
              const overlap = (minDist - d) / minDist;
              const push = overlap * REPULSION;
              fx += (dx / d) * push;
              fy += (dy / d) * push;
              crowdPush += overlap;
            }
          }
          j = hashNext[j];
        }
      }
    }

    // Soft wall clearance push from adjacent solid cells
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (ox === 0 && oy === 0) continue;
        const wx = gx + ox;
        const wy = gy + oy;
        if (wx < 0 || wx >= PLAN_W || wy < 0 || wy >= PLAN_H) continue;
        if (solid[wy * PLAN_W + wx]) {
          const dx = x - (wx + 0.5);
          const dy = y - (wy + 0.5);
          const d = Math.hypot(dx, dy) || 0.1;
          if (d < WALL_MARGIN + 0.65) {
            const push = ((WALL_MARGIN + 0.65 - d) / WALL_MARGIN) * 78;
            fx += (dx / d) * push;
            fy += (dy / d) * push;
          }
        }
      }
    }

    vx[i] += fx * dt;
    vy[i] += fy * dt;
    const spd = Math.hypot(vx[i], vy[i]);
    const cap = desiredSpeed * 1.15;
    if (spd > cap) {
      vx[i] = (vx[i] / spd) * cap;
      vy[i] = (vy[i] / spd) * cap;
    }

    let nx = x + vx[i] * dt;
    let ny = y + vy[i] * dt;
    if (isBlocked(nx, y)) {
      nx = x;
      vx[i] *= -0.15;
    }
    if (isBlocked(nx, ny)) {
      ny = y;
      vy[i] *= -0.15;
    }

    px[i] = nx;
    py[i] = Math.max(2.5, Math.min(PLAN_H - 2.5, ny));

    // Pressure combines local packing and slowdown relative to desired walking speed
    const slowness = Math.max(0, 1 - spd / desiredSpeed);
    const targetP = Math.min(1, crowdPush * 0.42 + slowness * 0.85);
    pressure[i] += (targetP - pressure[i]) * Math.min(1, dt * 6);

    if (px[i] > PLAN_W - 2.5) {
      exitedTotal++;
      respawnAtEntry(i);
    }
  }
}

let width = 1;
let height = 1;
let planX = 0;
let planY = 0;
let planW = 1;
let planH = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const availX = side ? width * 0.34 : width * 0.05;
  const availW = side ? width * 0.62 : width * 0.9;
  const availH = side ? height * 0.84 : height * 0.56;
  const scale = Math.min(availW / PLAN_W, availH / PLAN_H);
  planW = PLAN_W * scale;
  planH = PLAN_H * scale;
  planX = Math.round(availX + (availW - planW) * 0.5);
  planY = side ? Math.round((height - planH) * 0.5) : Math.round(height - planH - 24);
}

function draw() {
  ctx.fillStyle = '#edf0f4';
  ctx.fillRect(0, 0, width, height);

  const sx = planW / PLAN_W;
  const sy = planH / PLAN_H;

  // Architectural floorplate fill
  ctx.fillStyle = '#f8f9fb';
  ctx.fillRect(planX, planY, planW, planH);

  // Exterior exit plaza tint past the exit wall
  ctx.fillStyle = 'rgba(34, 139, 98, 0.07)';
  ctx.fillRect(planX + (EXIT_WALL_X + 2) * sx, planY + 2 * sy, (PLAN_W - EXIT_WALL_X - 2) * sx, (PLAN_H - 4) * sy);

  // Faint architectural floor grid
  ctx.strokeStyle = 'rgba(19, 25, 36, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 10; gx < PLAN_W; gx += 10) {
    const x = Math.round(planX + gx * sx) + 0.5;
    ctx.moveTo(x, planY);
    ctx.lineTo(x, planY + planH);
  }
  for (let gy = 10; gy < PLAN_H; gy += 10) {
    const y = Math.round(planY + gy * sy) + 0.5;
    ctx.moveTo(planX, y);
    ctx.lineTo(planX + planW, y);
  }
  ctx.stroke();

  // Subtle vector flow field arrows across walkable concourse
  ctx.strokeStyle = 'rgba(33, 74, 122, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gy = 6; gy < PLAN_H - 4; gy += 6) {
    for (let gx = 6; gx < EXIT_WALL_X - 2; gx += 6) {
      const idx = gy * PLAN_W + gx;
      if (solid[idx]) continue;
      const cx = planX + (gx + 0.5) * sx;
      const cy = planY + (gy + 0.5) * sy;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + flowX[idx] * 9, cy + flowY[idx] * 9);
    }
  }
  ctx.stroke();

  // Draw concourse boundary walls and exit partition wall
  ctx.fillStyle = '#1d2636';
  ctx.fillRect(planX, planY, planW, 2 * sy);
  ctx.fillRect(planX, planY + (PLAN_H - 2) * sy, planW, 2 * sy);

  const wallX = planX + EXIT_WALL_X * sx;
  const wallW = 2 * sx;
  ctx.fillRect(wallX, planY, wallW, EXITS[0].y0 * sy);
  ctx.fillRect(wallX, planY + (EXITS[0].y1 + 1) * sy, wallW, (EXITS[1].y0 - EXITS[0].y1 - 1) * sy);
  ctx.fillRect(wallX, planY + (EXITS[1].y1 + 1) * sy, wallW, (PLAN_H - EXITS[1].y1 - 1) * sy);

  // Structural columns with architectural bevel outline
  for (let p = 0; p < PILLARS.length; p++) {
    const pl = PILLARS[p];
    const rx = planX + pl.x * sx;
    const ry = planY + pl.y * sy;
    const rw = pl.w * sx;
    const rh = pl.h * sy;
    ctx.fillStyle = '#253145';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#edf0f4';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);
  }

  // Illuminated exit thresholds and signage
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  for (let e = 0; e < EXITS.length; e++) {
    const ex = EXITS[e];
    const ey0 = planY + ex.y0 * sy;
    const eh = (ex.y1 - ex.y0 + 1) * sy;
    ctx.fillStyle = 'rgba(28, 163, 108, 0.25)';
    ctx.fillRect(wallX - 2, ey0, wallW + 4, eh);
    ctx.fillStyle = '#148556';
    ctx.fillRect(wallX + wallW + 2, ey0, 3, eh);
    ctx.fillText(ex.label, wallX + wallW + 10, ey0 + eh * 0.5 + 3);
  }

  // Draw pedestrians with velocity streaks and congestion-pressure color shift
  const rDot = Math.max(2.6, Math.min(4.6, sx * 0.52));
  for (let i = 0; i < CROWD_SIZE; i++) {
    const x = planX + px[i] * sx;
    const y = planY + py[i] * sy;
    const p = pressure[i];

    // Interpolate deep navy (#214a7a) -> vibrant coral-vermilion (#d94b20) under bottleneck load
    const r = Math.round(33 + p * 184);
    const g = Math.round(74 - p * 4);
    const b = Math.round(122 - p * 90);
    const col = `rgb(${r},${g},${b})`;

    // Subtle motion tail
    ctx.strokeStyle = `rgba(${r},${g},${b},0.35)`;
    ctx.lineWidth = rDot * 0.8;
    ctx.beginPath();
    ctx.moveTo(x - vx[i] * 0.14 * sx, y - vy[i] * 0.14 * sy);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, rDot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp blueprint border frame
  ctx.strokeStyle = 'rgba(19, 25, 36, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(planX + 0.5, planY + 0.5, planW - 1, planH - 1);

  exitedEl.textContent = String(exitedTotal).padStart(3, '0');
  const rate = simTime > 0.2 ? exitedTotal / simTime : 0;
  rateEl.textContent = `${rate.toFixed(1)} /s`;
}

buildFloorplan();
initCrowd();
// Brief warmup so the initial crowd already shows directional velocity streaks
for (let i = 0; i < 18; i++) step(FIXED_DT);

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastNow = performance.now();
let accumulator = 0;

function frame(now) {
  const realDt = Math.min(0.28, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  accumulator += realDt;
  let sub = 0;
  while (accumulator >= FIXED_DT && sub < 14) {
    step(FIXED_DT);
    accumulator -= FIXED_DT;
    sub++;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
