/**
 * Hail bounce and drifting accumulation.
 *
 * Rigid-ballistic hailstones fall under gravity and crosswind, strike a continuous 1D surface
 * heightfield, reflect off the local slope normal with configurable restitution while emitting
 * ice-chip sparks, and settle into the heightfield with wind-driven repose smoothing so a
 * sculpted hail drift visibly builds across the floor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HAIL_COUNT = 260; // active falling and bouncing hailstones
const SPARK_POOL = 180; // shattered ice-chip sparks burst on impact
const PILE_BINS = 140; // horizontal resolution of the accumulated hail heightfield
const GRAVITY = 1340; // downward acceleration (px/s^2 at 720px height)
const WIND_X = 240; // crosswind drift velocity (px/s)
const RESTITUTION = 0.54; // average bounce restitution coefficient on impact
const DEPOSIT_GAIN = 1.65; // height contribution added to the drift when a stone settles
const MAX_DRIFT_RATIO = 0.27; // maximum pile height as a fraction of viewport height
const WARMUP_STEPS = 120; // physics steps run on init so bounces and starter drift are active
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const depthReadout = document.querySelector('[data-depth]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let floorY = 668;
let bgCanvas = null;

// Continuous 1D heightfield of accumulated hail depth (px above floorY).
const pile = new Float32Array(PILE_BINS);
const pileNext = new Float32Array(PILE_BINS);

// Deterministic PRNG.
let seed = 6151;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Active hailstone pool.
const hx = new Float32Array(HAIL_COUNT);
const hy = new Float32Array(HAIL_COUNT);
const hvx = new Float32Array(HAIL_COUNT);
const hvy = new Float32Array(HAIL_COUNT);
const hr = new Float32Array(HAIL_COUNT);
const hBounces = new Uint8Array(HAIL_COUNT);
const hRest = new Float32Array(HAIL_COUNT);

// Shattered ice spark pool.
const sx = new Float32Array(SPARK_POOL);
const sy = new Float32Array(SPARK_POOL);
const svx = new Float32Array(SPARK_POOL);
const svy = new Float32Array(SPARK_POOL);
const sLife = new Float32Array(SPARK_POOL);
let sparkCursor = 0;

// Seeded pebble positions rendered inside the clipped drift for crisp hail texture.
const PEBBLE_COUNT = 420;
const pebU = new Float32Array(PEBBLE_COUNT);
const pebV = new Float32Array(PEBBLE_COUNT);
const pebR = new Float32Array(PEBBLE_COUNT);
for (let i = 0; i < PEBBLE_COUNT; i++) {
  pebU[i] = rand();
  pebV[i] = rand();
  pebR[i] = 2.0 + rand() * 3.4;
}

function spawnHail(i, randomY) {
  hx[i] = -width * 0.25 + rand() * width * 1.28;
  hy[i] = randomY ? rand() * floorY : -12 * scale - rand() * height * 0.32;
  hvx[i] = (WIND_X * (0.78 + rand() * 0.45)) * scale;
  hvy[i] = (340 + rand() * 340) * scale;
  hr[i] = (3.0 + rand() * 4.2) * scale;
  hBounces[i] = 0;
  hRest[i] = RESTITUTION * (0.82 + rand() * 0.34);
}

function emitSparks(x, y, speed) {
  const count = 3;
  for (let k = 0; k < count; k++) {
    const idx = sparkCursor % SPARK_POOL;
    sparkCursor++;
    sx[idx] = x;
    sy[idx] = y - 2 * scale;
    const ang = -Math.PI * (0.18 + rand() * 0.64);
    const spd = (90 + rand() * Math.min(280, speed * 0.45)) * scale;
    svx[idx] = Math.cos(ang) * spd;
    svy[idx] = Math.sin(ang) * spd;
    sLife[idx] = 0.25 + rand() * 0.28;
  }
}

function buildBackdrop() {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = Math.round(width * DPR);
  bgCanvas.height = Math.round(height * DPR);
  const g = bgCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Brooding hail-cell storm sky.
  const sky = g.createLinearGradient(0, 0, 0, floorY);
  sky.addColorStop(0.0, '#0a1019');
  sky.addColorStop(0.55, '#152030');
  sky.addColorStop(1.0, '#1f2e42');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, floorY);

  // Soft storm cloud underbelly glow on the right horizon.
  const cloud = g.createRadialGradient(width * 0.72, height * 0.32, 20, width * 0.72, height * 0.32, width * 0.55);
  cloud.addColorStop(0, 'rgba(130, 178, 214, 0.14)');
  cloud.addColorStop(1, 'rgba(130, 178, 214, 0)');
  g.fillStyle = cloud;
  g.fillRect(0, 0, width, floorY);

  // Wet dark asphalt ground shelf below the hail drift.
  const ground = g.createLinearGradient(0, floorY, 0, height);
  ground.addColorStop(0, '#10161f');
  ground.addColorStop(1, '#070a0f');
  g.fillStyle = ground;
  g.fillRect(0, floorY, width, height - floorY);

  g.strokeStyle = 'rgba(164, 208, 236, 0.2)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, floorY);
  g.lineTo(width, floorY);
  g.stroke();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
  floorY = height * 0.91;

  buildBackdrop();

  // Seed a subtle wind-blown leeward starter contour on the right half.
  for (let b = 0; b < PILE_BINS; b++) {
    const u = b / (PILE_BINS - 1);
    const leeward = Math.pow(u, 1.8) * 34 * scale;
    const ripple = Math.sin(u * Math.PI * 3.5) * 6 * scale * u;
    pile[b] = Math.max(3 * scale, leeward + ripple);
  }

  sLife.fill(0);
  for (let i = 0; i < HAIL_COUNT; i++) spawnHail(i, true);
  for (let s = 0; s < WARMUP_STEPS; s++) step(1 / 60);
}

function samplePileY(x) {
  const f = Math.max(0, Math.min(PILE_BINS - 1.001, (x / width) * (PILE_BINS - 1)));
  const b0 = Math.floor(f);
  const t = f - b0;
  const h = pile[b0] * (1 - t) + pile[b0 + 1] * t;
  return floorY - h;
}

function depositHail(x, radius) {
  const center = Math.round((x / width) * (PILE_BINS - 1));
  const add = radius * DEPOSIT_GAIN;
  // Wind shifts deposited ice grains slightly downwind (to the right).
  for (let offset = -3; offset <= 4; offset++) {
    const idx = center + offset;
    if (idx < 0 || idx >= PILE_BINS) continue;
    const dist = (offset - 0.5) / 2.6;
    const weight = Math.exp(-(dist ** 2)) * 0.34;
    pile[idx] += add * weight;
  }
}

function relaxPile(dt) {
  const maxDrift = height * MAX_DRIFT_RATIO;
  let peak = 0;
  const binW = width / (PILE_BINS - 1);
  const maxSlope = binW * 0.58;

  for (let b = 0; b < PILE_BINS; b++) pileNext[b] = pile[b];

  // Angle-of-repose avalanche + slight downwind creep so the drift forms sleek snowbank dunes.
  for (let b = 1; b < PILE_BINS - 1; b++) {
    const diffL = pile[b] - pile[b - 1];
    const diffR = pile[b] - pile[b + 1];
    if (diffL > maxSlope) {
      const flow = (diffL - maxSlope) * 0.35;
      pileNext[b] -= flow;
      pileNext[b - 1] += flow;
    }
    if (diffR > maxSlope) {
      const flow = (diffR - maxSlope) * 0.42;
      pileNext[b] -= flow;
      pileNext[b + 1] += flow;
    }
    // Gentle downwind creep.
    const creep = pile[b] * 0.08 * dt;
    pileNext[b] -= creep;
    pileNext[b + 1] += creep;
  }

  for (let b = 0; b < PILE_BINS; b++) {
    pile[b] = pileNext[b];
    if (pile[b] > peak) peak = pile[b];
  }

  // Softly compact oldest base layer if drift approaches cap so accumulation remains active.
  if (peak > maxDrift) {
    const trim = (peak - maxDrift) * 0.14;
    for (let b = 0; b < PILE_BINS; b++) {
      pile[b] = Math.max(4 * scale, pile[b] - trim);
    }
  }
}

function step(dt) {
  const grav = GRAVITY * scale;
  const binW = width / (PILE_BINS - 1);

  for (let i = 0; i < HAIL_COUNT; i++) {
    hvy[i] += grav * dt;
    hx[i] += hvx[i] * dt;
    hy[i] += hvy[i] * dt;

    if (hx[i] > width + 36 * scale) {
      spawnHail(i, false);
      continue;
    }

    const surfY = samplePileY(hx[i]);
    if (hy[i] + hr[i] >= surfY) {
      hy[i] = surfY - hr[i];

      // Compute local drift slope normal for realistic angled bounce reflection.
      const bin = Math.max(1, Math.min(PILE_BINS - 2, Math.round((hx[i] / width) * (PILE_BINS - 1))));
      const slope = (pile[bin - 1] - pile[bin + 1]) / (2 * binW);
      const nLen = Math.hypot(slope, -1);
      const nx = slope / nLen;
      const ny = -1 / nLen;

      const vn = hvx[i] * nx + hvy[i] * ny;
      const speed = Math.hypot(hvx[i], hvy[i]);

      if (hBounces[i] < 3 && Math.abs(vn) > 105 * scale) {
        const e = hRest[i];
        hvx[i] = (hvx[i] - (1 + e) * vn * nx) * 0.86 + (rand() - 0.35) * 90 * scale;
        hvy[i] = (hvy[i] - (1 + e) * vn * ny);
        hBounces[i]++;
        if (hBounces[i] === 1 && hx[i] > 0 && hx[i] < width) {
          emitSparks(hx[i], surfY, speed);
        }
      } else {
        // Kinetic energy spent: settle into the drifting hail pile.
        if (hx[i] >= 0 && hx[i] <= width) {
          depositHail(hx[i], hr[i]);
        }
        spawnHail(i, false);
      }
    }
  }

  for (let i = 0; i < SPARK_POOL; i++) {
    if (sLife[i] <= 0) continue;
    sLife[i] -= dt;
    svy[i] += grav * 0.72 * dt;
    sx[i] += svx[i] * dt;
    sy[i] += svy[i] * dt;
  }

  relaxPile(dt);
}

function drawHailDrift() {
  const binW = width / (PILE_BINS - 1);

  // Build closed polygon for the accumulated drifting hail bank.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, floorY + 2);
  for (let b = 0; b < PILE_BINS; b++) {
    ctx.lineTo(b * binW, floorY - pile[b]);
  }
  ctx.lineTo(width, floorY + 2);
  ctx.closePath();

  const driftGrad = ctx.createLinearGradient(0, floorY - height * 0.24, 0, floorY);
  driftGrad.addColorStop(0.0, '#eef7ff');
  driftGrad.addColorStop(0.38, '#bdd7ec');
  driftGrad.addColorStop(1.0, '#6e8ea8');
  ctx.fillStyle = driftGrad;
  ctx.fill();

  // Clip inside the drift to draw crisp packed hailstone pebbles & shadows.
  ctx.clip();
  for (let i = 0; i < PEBBLE_COUNT; i++) {
    const px = pebU[i] * width;
    const bin = Math.min(PILE_BINS - 1, Math.floor(pebU[i] * (PILE_BINS - 1)));
    const depth = pile[bin];
    const py = floorY - pebV[i] * depth;
    const r = pebR[i] * scale;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.78)' : 'rgba(92, 128, 158, 0.36)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Crisp sunlit ice ridge highlight along the crest of the drift.
  ctx.beginPath();
  for (let b = 0; b < PILE_BINS; b++) {
    const x = b * binW;
    const y = floorY - pile[b];
    if (b === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(244, 251, 255, 0.92)';
  ctx.lineWidth = 2.4 * scale;
  ctx.stroke();
}

function render() {
  ctx.drawImage(bgCanvas, 0, 0, width, height);

  // Subtle diagonal squall wind-rain lines in the background.
  ctx.strokeStyle = 'rgba(176, 212, 238, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < HAIL_COUNT; i += 4) {
    if (hBounces[i] === 0) {
      ctx.moveTo(hx[i] - hvx[i] * 0.055, hy[i] - hvy[i] * 0.055);
      ctx.lineTo(hx[i], hy[i]);
    }
  }
  ctx.stroke();

  // Accumulated hail drift along the floor.
  drawHailDrift();

  // Active falling and rebounding hailstones with velocity trails.
  ctx.lineCap = 'round';
  for (let i = 0; i < HAIL_COUNT; i++) {
    const x = hx[i];
    const y = hy[i];
    const r = hr[i];
    const bounced = hBounces[i] > 0;

    // Motion streak (bright icy white when rebounding upward in arcs).
    const tail = bounced ? 0.024 : 0.032;
    ctx.strokeStyle = bounced ? 'rgba(220, 244, 255, 0.62)' : 'rgba(174, 216, 242, 0.32)';
    ctx.lineWidth = r * (bounced ? 1.1 : 0.85);
    ctx.beginPath();
    ctx.moveTo(x - hvx[i] * tail, y - hvy[i] * tail);
    ctx.lineTo(x, y);
    ctx.stroke();

    // Faceted glacial hail pellet body.
    ctx.fillStyle = bounced ? '#ffffff' : '#dceefb';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Translucent cyan core shadow.
    ctx.fillStyle = 'rgba(110, 174, 212, 0.55)';
    ctx.beginPath();
    ctx.arc(x + r * 0.2, y + r * 0.2, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shattered ice-chip impact sparks.
  for (let i = 0; i < SPARK_POOL; i++) {
    if (sLife[i] <= 0) continue;
    const a = Math.min(1, sLife[i] * 2.8);
    ctx.fillStyle = `rgba(235, 250, 255, ${a})`;
    ctx.fillRect(sx[i], sy[i], 2.4 * scale, 2.4 * scale);
  }

  // Update live peak drift readout.
  let maxH = 0;
  for (let b = 0; b < PILE_BINS; b++) {
    if (pile[b] > maxH) maxH = pile[b];
  }
  depthReadout.textContent = `${Math.round((maxH / Math.max(0.5, scale)) * 0.85)} mm`;
}

new ResizeObserver(layout).observe(hero);
layout();
render();

let lastTime = performance.now() / 1000;
function frame(nowMs) {
  const now = nowMs / 1000;
  const elapsed = Math.max(0, Math.min(0.4, now - lastTime));
  lastTime = now;

  const steps = Math.max(1, Math.min(18, Math.round(elapsed * 60)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) step(subDt);

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
