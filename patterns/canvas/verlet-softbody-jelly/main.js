/**
 * Pressurized Verlet soft-body jelly polygons squishing and rebounding.
 *
 * Each body is a closed loop of rim vertices linked by elastic edge and chord constraints.
 * Every physics substep computes the signed polygon area and applies an outward ideal-gas
 * pressure force proportional to (restArea - area), so bodies flatten dramatically on impact,
 * bulge sideways to conserve volume, collide with neighbors and periodically hop to keep
 * the motion energetic.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIM_VERTICES = 18; // vertices around each soft-body polygon
const GRAVITY = 960; // downward acceleration in px/s^2
const DAMPING = 0.992; // velocity retention per substep
const PRESSURE = 1650; // internal ideal-gas volume restoration stiffness
const EDGE_STIFFNESS = 0.68; // rim membrane stiffness
const CHORD_STIFFNESS = 0.08; // light internal cross-bracing against inversion
const HOP_INTERVAL = 0.72; // seconds between rhythmic elastic hops
const ITERATIONS = 7; // constraint passes per substep
const WARMUP_STEPS = 42; // pre-simulation steps so bodies are mid-bounce on frame 0
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const PALETTES = [
  { fill: '#ff5c38', rim: '#c93314', inner: '#ff967c', spec: 'rgba(255,255,255,0.68)' },
  { fill: '#2c64ff', rim: '#163db3', inner: '#7aa2ff', spec: 'rgba(255,255,255,0.66)' },
  { fill: '#14b87a', rim: '#0a7d52', inner: '#68e2b2', spec: 'rgba(255,255,255,0.62)' },
  { fill: '#d63384', rim: '#911854', inner: '#f386bb', spec: 'rgba(255,255,255,0.64)' },
  { fill: '#f59f1a', rim: '#b86d04', inner: '#ffd073', spec: 'rgba(255,255,255,0.68)' },
];

let width = 1280;
let height = 720;
let floorY = 635;
let wallLeft = 64;
let wallRight = 1216;
let bodies = [];
let nextHopTime = 0.35;
let hopIndex = 0;

function createBody(cx, cy, radius, palette, initVx, initVy) {
  const n = RIM_VERTICES;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const ox = new Float32Array(n);
  const oy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const vx = cx + Math.cos(a) * radius;
    const vy = cy + Math.sin(a) * radius;
    x[i] = vx;
    y[i] = vy;
    ox[i] = vx - initVx / 120;
    oy[i] = vy - initVy / 120;
  }
  const edgeLen = 2 * radius * Math.sin(Math.PI / n);
  const chordLen = 2 * radius;
  const restArea = 0.5 * n * radius * radius * Math.sin((Math.PI * 2) / n);
  return { n, x, y, ox, oy, radius, edgeLen, chordLen, restArea, palette, cx, cy };
}

function initBodies() {
  floorY = height * 0.87;
  wallLeft = Math.max(44, width * 0.05);
  wallRight = width - wallLeft;
  const scale = Math.min(1.1, Math.max(0.72, width / 1280));
  const span = wallRight - wallLeft;

  bodies = [
    createBody(wallLeft + span * 0.16, floorY - 175 * scale, 58 * scale, PALETTES[0], 110, 80),
    createBody(wallLeft + span * 0.34, floorY - 110 * scale, 66 * scale, PALETTES[1], -70, 210),
    createBody(wallLeft + span * 0.53, floorY - 230 * scale, 62 * scale, PALETTES[2], 65, -40),
    createBody(wallLeft + span * 0.71, floorY - 120 * scale, 70 * scale, PALETTES[3], -120, 180),
    createBody(wallLeft + span * 0.86, floorY - 205 * scale, 56 * scale, PALETTES[4], -95, 110),
  ];
}

const pointer = { active: false, x: 0, y: 0 };
hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointer.active = true;
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});
hero.addEventListener('pointerdown', (e) => {
  const rect = hero.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  for (const b of bodies) {
    const dx = b.cx - px;
    const dy = b.cy - py;
    if (Math.hypot(dx, dy) < b.radius * 2.4) {
      for (let i = 0; i < b.n; i++) {
        b.oy[i] += 5.4;
        b.ox[i] -= Math.sign(dx || 1) * 1.6;
      }
    }
  }
});

function stepPhysics(dt, clock) {
  const dt2 = dt * dt;

  // Periodic energetic hops so the jellies continuously squish, fly and rebound.
  if (clock >= nextHopTime) {
    nextHopTime += HOP_INTERVAL;
    const b = bodies[hopIndex % bodies.length];
    const dir = (hopIndex % 2 === 0 ? 1 : -1) * 1.85;
    for (let i = 0; i < b.n; i++) {
      b.oy[i] += 5.6;
      b.ox[i] -= dir;
    }
    hopIndex++;
  }

  for (let bi = 0; bi < bodies.length; bi++) {
    const b = bodies[bi];
    const { n, x, y, ox, oy } = b;

    // Verlet integration + gravity + gentle pointer repulsion.
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < n; i++) {
      const vx = (x[i] - ox[i]) * DAMPING;
      const vy = (y[i] - oy[i]) * DAMPING;
      ox[i] = x[i];
      oy[i] = y[i];
      let fx = 0;
      let fy = GRAVITY;

      if (pointer.active) {
        const pdx = x[i] - pointer.x;
        const pdy = y[i] - pointer.y;
        const pd = Math.hypot(pdx, pdy);
        if (pd < 110 && pd > 0.1) {
          const push = (1 - pd / 110) * 4800;
          fx += (pdx / pd) * push;
          fy += (pdy / pd) * push;
        }
      }

      x[i] += vx + fx * dt2;
      y[i] += vy + fy * dt2;
      sumX += x[i];
      sumY += y[i];
    }
    b.cx = sumX / n;
    b.cy = sumY / n;

    // Ideal-gas internal pressure from signed area.
    let area = 0;
    let perim = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += x[i] * y[j] - x[j] * y[i];
      perim += Math.hypot(x[j] - x[i], y[j] - y[i]);
    }
    area *= 0.5;
    const pressureForce = ((b.restArea - Math.abs(area)) / Math.max(1, perim)) * PRESSURE * dt2;

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ex = x[j] - x[i];
      const ey = y[j] - y[i];
      const len = Math.hypot(ex, ey) + 0.0001;
      // Outward normal for clockwise screen-space ring (y downward).
      const nx = ey / len;
      const ny = -ex / len;
      const imp = pressureForce * len * 0.025;
      x[i] += nx * imp;
      y[i] += ny * imp;
      x[j] += nx * imp;
      y[j] += ny * imp;
    }

    // Rim & cross-chord constraint relaxation + bounds.
    const half = n >> 1;
    for (let iter = 0; iter < ITERATIONS; iter++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ex = x[j] - x[i];
        const ey = y[j] - y[i];
        const d = Math.hypot(ex, ey) + 0.0001;
        const diff = ((d - b.edgeLen) / d) * 0.5 * EDGE_STIFFNESS;
        x[i] += ex * diff;
        y[i] += ey * diff;
        x[j] -= ex * diff;
        y[j] -= ey * diff;

        // Opposite vertex cross-chord keeps jelly from folding inside-out.
        if (i < half) {
          const opp = i + half;
          const cx0 = x[opp] - x[i];
          const cy0 = y[opp] - y[i];
          const cd = Math.hypot(cx0, cy0) + 0.0001;
          const cdiff = ((cd - b.chordLen) / cd) * 0.5 * CHORD_STIFFNESS;
          x[i] += cx0 * cdiff;
          y[i] += cy0 * cdiff;
          x[opp] -= cx0 * cdiff;
          y[opp] -= cy0 * cdiff;
        }
      }

      // Floor and walls with slight horizontal friction on floor contact.
      for (let i = 0; i < n; i++) {
        if (y[i] > floorY) {
          y[i] = floorY;
          ox[i] = ox[i] + (x[i] - ox[i]) * 0.08;
        }
        if (y[i] < 40) y[i] = 40;
        if (x[i] < wallLeft) x[i] = wallLeft;
        if (x[i] > wallRight) x[i] = wallRight;
      }
    }
  }

  // Soft-body vs soft-body elastic repulsion so jellies squish cleanly against each other.
  for (let aIdx = 0; aIdx < bodies.length; aIdx++) {
    const a = bodies[aIdx];
    for (let bIdx = aIdx + 1; bIdx < bodies.length; bIdx++) {
      const b = bodies[bIdx];
      const ddx = b.cx - a.cx;
      const ddy = b.cy - a.cy;
      const minD = (a.radius + b.radius) * 1.15;
      if (ddx * ddx + ddy * ddy > minD * minD) continue;

      // Push vertices out of each other's core volume.
      for (let i = 0; i < a.n; i++) {
        const vx = a.x[i] - b.cx;
        const vy = a.y[i] - b.cy;
        const d = Math.hypot(vx, vy) + 0.001;
        const limit = b.radius * 0.96;
        if (d < limit) {
          const push = (limit - d) * 0.45;
          a.x[i] += (vx / d) * push;
          a.y[i] += (vy / d) * push;
        }
      }
      for (let i = 0; i < b.n; i++) {
        const vx = b.x[i] - a.cx;
        const vy = b.y[i] - a.cy;
        const d = Math.hypot(vx, vy) + 0.001;
        const limit = a.radius * 0.96;
        if (d < limit) {
          const push = (limit - d) * 0.45;
          b.x[i] += (vx / d) * push;
          b.y[i] += (vy / d) * push;
        }
      }
    }
  }
}

function traceSmoothRing(x, y, n, inset, cx, cy) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const xi = cx + (x[i] - cx) * inset;
    const yi = cy + (y[i] - cy) * inset;
    const xj = cx + (x[j] - cx) * inset;
    const yj = cy + (y[j] - cy) * inset;
    const mx = (xi + xj) * 0.5;
    const my = (yi + yj) * 0.5;
    if (i === 0) {
      const xp = cx + (x[n - 1] - cx) * inset;
      const yp = cy + (y[n - 1] - cy) * inset;
      ctx.moveTo((xp + xi) * 0.5, (yp + yi) * 0.5);
    }
    ctx.quadraticCurveTo(xi, yi, mx, my);
  }
  ctx.closePath();
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle studio horizon floor.
  ctx.fillStyle = '#ece9df';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.strokeStyle = 'rgba(22, 23, 29, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();

  // Floor contact shadows first.
  for (let bi = 0; bi < bodies.length; bi++) {
    const b = bodies[bi];
    let minX = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < b.n; i++) {
      if (b.x[i] < minX) minX = b.x[i];
      if (b.x[i] > maxX) maxX = b.x[i];
      if (b.y[i] > maxY) maxY = b.y[i];
    }
    const elev = Math.max(0, floorY - maxY);
    const proximity = Math.max(0.18, 1 - elev / 260);
    const rx = (maxX - minX) * 0.52 * (0.7 + proximity * 0.35);
    const ry = 8 * proximity + 3;
    ctx.fillStyle = `rgba(22, 23, 29, ${(0.18 * proximity).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse((minX + maxX) * 0.5, floorY + 2, Math.max(10, rx), ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Render pressurized glossy jelly bodies.
  for (let bi = 0; bi < bodies.length; bi++) {
    const b = bodies[bi];
    const { x, y, n, cx, cy, palette } = b;

    // Outer translucent membrane.
    traceSmoothRing(x, y, n, 1.0, cx, cy);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.strokeStyle = palette.rim;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Inner luminous core shifted slightly toward top-left key light.
    traceSmoothRing(x, y, n, 0.72, cx - 5, cy - 6);
    ctx.fillStyle = palette.inner;
    ctx.globalAlpha = 0.48;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Glossy specular crescent along upper-left rim vertices.
    ctx.strokeStyle = palette.spec;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const startIdx = Math.round(n * 0.56);
    for (let k = 0; k < 4; k++) {
      const idx = (startIdx + k) % n;
      const sx = cx + (x[idx] - cx) * 0.78;
      const sy = cy + (y[idx] - cy) * 0.78;
      if (k === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Small internal pressure nodes subtle cross-mark for tactile craft.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(cx - b.radius * 0.18, cy - b.radius * 0.16, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

let simClock = 0;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  simClock = 0;
  nextHopTime = 0.32;
  hopIndex = 0;
  initBodies();
  for (let i = 0; i < WARMUP_STEPS; i++) {
    simClock += 1 / 120;
    stepPhysics(1 / 120, simClock);
  }
  render();
}

new ResizeObserver(resize).observe(hero);
resize();

let lastTime = performance.now();
let accum = 0;
const SUB_DT = 1 / 120;

function frame(now) {
  const dt = Math.min(0.1, Math.max(0.008, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  let steps = 0;
  while (accum >= SUB_DT && steps < 10) {
    simClock += SUB_DT;
    stepPhysics(SUB_DT, simClock);
    accum -= SUB_DT;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
