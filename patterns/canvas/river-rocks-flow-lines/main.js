/**
 * River rocks potential-flow streamline simulation.
 *
 * Models an incompressible 2D current flowing past smooth river boulders using a superposition
 * of uniform flow and cylinder doublets. Streamlines naturally compress and accelerate inside
 * the narrows between stones (Venturi effect), while tracers and bow ripples animate downstream.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STREAM_ROWS = 26; // continuous streamline ribbons spanning the river channel
const TRACER_COUNT = 640; // drifting current streaks that brighten and lengthen in narrows
const BASE_SPEED = 148; // free-stream velocity in px/s at 1280px width
const STREAM_STEP = 14; // integration step size in px along each streamline
const RIPPLE_RINGS = 3; // concentric bow ripples pulsing off each boulder
const ROCK_LAYOUT = [
  [0.24, 0.62, 0.058],
  [0.43, 0.44, 0.068],
  [0.48, 0.74, 0.056],
  [0.64, 0.56, 0.074],
  [0.72, 0.28, 0.052],
  [0.83, 0.69, 0.062],
  [0.14, 0.84, 0.044],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let rocks = [];
let streamlines = [];

// Deterministic PRNG for organic boulder polygons and tracer seeding.
let seed = 9183;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-allocated tracer pool.
const tx = new Float32Array(TRACER_COUNT);
const ty = new Float32Array(TRACER_COUNT);
const tPrevX = new Float32Array(TRACER_COUNT);
const tPrevY = new Float32Array(TRACER_COUNT);
const tSpeed = new Float32Array(TRACER_COUNT);
const tLife = new Float32Array(TRACER_COUNT);

// Evaluate analytical 2D potential-flow velocity (uniform flow + doublet per rock).
const velOut = { vx: 0, vy: 0, speed: 1, inside: false };
function sampleVelocity(x, y) {
  let vx = 1;
  let vy = 0;
  let inside = false;

  for (let i = 0; i < rocks.length; i++) {
    const r = rocks[i];
    const dx = x - r.x;
    const dy = y - r.y;
    const dist2 = dx * dx + dy * dy;
    const rad2 = r.effR * r.effR;
    if (dist2 < rad2 * 0.84) {
      inside = true;
    }
    const safeDist2 = Math.max(dist2, rad2 * 0.78);
    const invR4 = rad2 / (safeDist2 * safeDist2);
    // Doublet field around cylinder aligned with +x stream:
    vx -= (dx * dx - dy * dy) * invR4;
    vy -= (2 * dx * dy) * invR4;
  }

  // Subtle natural meander across the channel.
  vy += Math.sin(x * 0.0045) * 0.06;

  const mag = Math.hypot(vx, vy) || 0.001;
  velOut.vx = vx;
  velOut.vy = vy;
  velOut.speed = mag;
  velOut.inside = inside;
  return velOut;
}

function buildStreamlines() {
  streamlines = [];
  const stepPx = STREAM_STEP * scale;
  const maxPts = Math.ceil((width + 180) / stepPx) + 24;

  for (let row = 0; row < STREAM_ROWS; row++) {
    const startY = ((row + 0.5) / STREAM_ROWS) * height;
    const pts = [];
    let x = -40 * scale;
    let y = startY;

    for (let k = 0; k < maxPts; k++) {
      const v = sampleVelocity(x, y);
      pts.push(x, y, v.speed);
      if (x > width + 50 * scale) break;

      // RK2 midpoint step keeps streamlines crisp around tight boulder curves.
      const inv1 = 1 / v.speed;
      const mx = x + v.vx * inv1 * stepPx * 0.5;
      const my = y + v.vy * inv1 * stepPx * 0.5;
      const v2 = sampleVelocity(mx, my);
      const inv2 = 1 / v2.speed;
      x += v2.vx * inv2 * stepPx;
      y += v2.vy * inv2 * stepPx;
    }
    streamlines.push(new Float32Array(pts));
  }
}

function resetTracer(i, randomX) {
  let x = randomX ? rand() * width : -12 * scale - rand() * 80 * scale;
  let y = rand() * height;
  // Push tracers clear of boulder interiors on spawn.
  for (let r = 0; r < rocks.length; r++) {
    const rock = rocks[r];
    const dx = x - rock.x;
    const dy = y - rock.y;
    const dist = Math.hypot(dx, dy);
    if (dist < rock.r * 1.18) {
      const ang = Math.atan2(dy, dx) || 0.4;
      x = rock.x + Math.cos(ang) * rock.r * 1.25;
      y = rock.y + Math.sin(ang) * rock.r * 1.25;
    }
  }
  tx[i] = x;
  ty[i] = y;
  tPrevX[i] = x;
  tPrevY[i] = y;
  tSpeed[i] = 1;
  tLife[i] = 0.2 + rand() * 0.8;
}

function buildRocks() {
  seed = 9183;
  rocks = ROCK_LAYOUT.map(([nx, ny, nr], idx) => {
    const cx = nx * width;
    const cy = ny * height;
    const baseR = nr * Math.min(width, height);
    const verts = [];
    const count = 18;
    const phase = idx * 1.7;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const wobble = 1 + 0.09 * Math.sin(a * 3 + phase) + 0.06 * Math.cos(a * 2 - phase);
      verts.push([Math.cos(a) * baseR * wobble, Math.sin(a) * baseR * wobble * 0.86]);
    }
    return {
      x: cx,
      y: cy,
      r: baseR,
      effR: baseR * 1.06,
      verts,
      phase: idx * 0.9,
      tone: idx % 2 === 0 ? '#cfc5b4' : '#c3b8a6',
    };
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);

  buildRocks();
  buildStreamlines();
  for (let i = 0; i < TRACER_COUNT; i++) resetTracer(i, true);
  for (let s = 0; s < 40; s++) step(1 / 60);
}

function step(dt) {
  const speedScale = BASE_SPEED * scale;
  for (let i = 0; i < TRACER_COUNT; i++) {
    tPrevX[i] = tx[i];
    tPrevY[i] = ty[i];

    const v = sampleVelocity(tx[i], ty[i]);
    tx[i] += v.vx * speedScale * dt;
    ty[i] += v.vy * speedScale * dt;
    tSpeed[i] = v.speed;
    tLife[i] += dt * 0.25;

    if (tx[i] > width + 30 * scale || ty[i] < -40 || ty[i] > height + 40 || v.inside) {
      resetTracer(i, false);
    }
  }
}

function drawRock(rock, time) {
  ctx.save();
  ctx.translate(rock.x, rock.y);

  // Pulsing curved bow ripples upstream and gently expanding halo around each stone.
  for (let ring = 0; ring < RIPPLE_RINGS; ring++) {
    const p = (time * 0.42 + rock.phase + ring / RIPPLE_RINGS) % 1;
    const rx = rock.r * (1.06 + p * 0.62);
    const ry = rock.r * (0.9 + p * 0.52);
    const alpha = Math.sin(p * Math.PI) * 0.42;

    // Upstream bow compression arc (warm terracotta accent).
    ctx.strokeStyle = `rgba(196, 94, 50, ${alpha})`;
    ctx.lineWidth = (1.6 - p * 0.8) * scale;
    ctx.beginPath();
    ctx.ellipse(-p * 10 * scale, 0, rx, ry, 0, Math.PI * 0.62, Math.PI * 1.38);
    ctx.stroke();

    // Downstream wake ripple arc.
    ctx.strokeStyle = `rgba(24, 114, 132, ${alpha * 0.72})`;
    ctx.beginPath();
    ctx.ellipse(p * 26 * scale, 0, rx * 0.92, ry * 0.72, 0, -Math.PI * 0.34, Math.PI * 0.34);
    ctx.stroke();
  }

  // Submerged river-bed shadow.
  ctx.beginPath();
  for (let k = 0; k < rock.verts.length; k++) {
    const [vx, vy] = rock.verts[k];
    if (k === 0) ctx.moveTo(vx + 7 * scale, vy + 9 * scale);
    else ctx.lineTo(vx + 7 * scale, vy + 9 * scale);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(20, 56, 66, 0.14)';
  ctx.fill();

  // Main smooth cobble body.
  ctx.beginPath();
  for (let k = 0; k < rock.verts.length; k++) {
    const [vx, vy] = rock.verts[k];
    if (k === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fillStyle = rock.tone;
  ctx.fill();
  ctx.strokeStyle = '#5c6662';
  ctx.lineWidth = 1.4 * scale;
  ctx.stroke();

  // Topographic inner contour rings on the exposed dry crown.
  ctx.beginPath();
  for (let k = 0; k < rock.verts.length; k++) {
    const [vx, vy] = rock.verts[k];
    const sx = vx * 0.66 - 4 * scale;
    const sy = vy * 0.64 - 4 * scale;
    if (k === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fillStyle = '#ddd4c4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 82, 78, 0.25)';
  ctx.lineWidth = 1 * scale;
  ctx.stroke();

  ctx.restore();
}

function render(time) {
  // Warm sunlit parchment river-chart base.
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#f3efe6');
  bg.addColorStop(0.5, '#eae6dc');
  bg.addColorStop(1, '#e1e5e1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle riverbed depth tint across the channel.
  const channel = ctx.createLinearGradient(0, 0, 0, height);
  channel.addColorStop(0, 'rgba(32, 122, 140, 0.05)');
  channel.addColorStop(0.5, 'rgba(32, 122, 140, 0.13)');
  channel.addColorStop(1, 'rgba(32, 122, 140, 0.06)');
  ctx.fillStyle = channel;
  ctx.fillRect(0, 0, width, height);

  // Animated continuous streamlines with moving dashes showing local flow velocity.
  ctx.lineCap = 'round';
  const dashBase = 26 * scale;
  const gapBase = 16 * scale;
  for (let r = 0; r < streamlines.length; r++) {
    const pts = streamlines[r];
    ctx.beginPath();
    for (let k = 0; k < pts.length; k += 3) {
      if (k === 0) ctx.moveTo(pts[k], pts[k + 1]);
      else ctx.lineTo(pts[k], pts[k + 1]);
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(26, 108, 126, 0.16)';
    ctx.lineWidth = 1.15 * scale;
    ctx.stroke();

    // Animated traveling wave dash along every second streamline.
    ctx.setLineDash([dashBase, gapBase]);
    ctx.lineDashOffset = -(time * 78 * scale + r * 19 * scale);
    ctx.strokeStyle = 'rgba(18, 102, 122, 0.34)';
    ctx.lineWidth = 1.45 * scale;
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // High-velocity tracers: stretch and shift toward deep vivid teal inside the Venturi narrows.
  for (let i = 0; i < TRACER_COUNT; i++) {
    const spd = tSpeed[i];
    const boost = Math.max(0, Math.min(1, (spd - 0.92) / 0.72));
    const dx = tx[i] - tPrevX[i];
    const dy = ty[i] - tPrevY[i];
    const streak = 2.6 + boost * 4.8;

    const r = Math.round(118 - boost * 106);
    const g = Math.round(176 - boost * 64);
    const b = Math.round(186 - boost * 52);
    const alpha = 0.28 + boost * 0.62;

    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    ctx.lineWidth = (1.3 + boost * 1.55) * scale;
    ctx.beginPath();
    ctx.moveTo(tx[i] - dx * streak, ty[i] - dy * streak);
    ctx.lineTo(tx[i], ty[i]);
    ctx.stroke();
  }

  // Smooth river cobbles & animated bow/wake ripples.
  for (let i = 0; i < rocks.length; i++) {
    drawRock(rocks[i], time);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

let lastTime = performance.now() / 1000;
function frame(nowMs) {
  const now = nowMs / 1000;
  const elapsed = Math.max(0, Math.min(0.35, now - lastTime));
  lastTime = now;

  const steps = Math.max(1, Math.min(16, Math.round(elapsed * 60)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) step(subDt);

  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
