/**
 * Waterfall over stepped rocky ledges with ballistic splash particles, plunge ripples, and
 * buoyant pre-baked mist clouds. Integrates in fixed wall-clock substeps so motion advances
 * consistently regardless of frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 820; // active falling water & splash droplets
const MIST_COUNT = 96; // buoyant mist plumes rising from ledges and basin
const GRAVITY = 880; // px/s^2 downward acceleration at 720px reference height
const FLOW_SPEED = 115; // initial horizontal spill velocity over the crest
const SPLASH_RESTITUTION = 0.34; // bounce energy retained on rock impact
const MIST_RISE = 36; // upward buoyancy speed of rising mist
const WARMUP_STEPS = 180; // simulation steps run before the first painted frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let ledges = [];
let poolY = 610;
let bgCanvas = null;

// Deterministic PRNG for rock silhouettes and initial spray seeding.
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake a soft radial mist puff sprite once to avoid per-frame gradient allocation.
function makeSprite(size, inner, mid, outer) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

const mistSprite = makeSprite(
  128,
  'rgba(218, 242, 246, 0.36)',
  'rgba(155, 210, 220, 0.16)',
  'rgba(110, 175, 190, 0)'
);
const glowSprite = makeSprite(
  64,
  'rgba(240, 252, 255, 0.9)',
  'rgba(145, 224, 236, 0.35)',
  'rgba(100, 195, 210, 0)'
);

// Pre-allocated particle pools.
const px = new Float32Array(PARTICLE_COUNT);
const py = new Float32Array(PARTICLE_COUNT);
const pvx = new Float32Array(PARTICLE_COUNT);
const pvy = new Float32Array(PARTICLE_COUNT);
const pSize = new Float32Array(PARTICLE_COUNT);
const pAlpha = new Float32Array(PARTICLE_COUNT);
const pKind = new Uint8Array(PARTICLE_COUNT); // 0 = stream, 1 = splash

const mx = new Float32Array(MIST_COUNT);
const my = new Float32Array(MIST_COUNT);
const mvx = new Float32Array(MIST_COUNT);
const mvy = new Float32Array(MIST_COUNT);
const mRadius = new Float32Array(MIST_COUNT);
const mAge = new Float32Array(MIST_COUNT);
const mLife = new Float32Array(MIST_COUNT);

const RIPPLE_COUNT = 26;
const rx = new Float32Array(RIPPLE_COUNT);
const rAge = new Float32Array(RIPPLE_COUNT);
const rMax = new Float32Array(RIPPLE_COUNT);
let rippleCursor = 0;

function spawnWater(i) {
  const source = ledges[0];
  const spread = rand();
  px[i] = source.x0 + (source.x1 - source.x0) * (0.28 + spread * 0.72);
  py[i] = source.y0 - rand() * 14 * scale;
  pvx[i] = -(FLOW_SPEED * (0.55 + rand() * 0.85)) * scale;
  pvy[i] = (20 + rand() * 55) * scale;
  pSize[i] = (1.6 + rand() * 3.1) * scale;
  pAlpha[i] = 0.45 + rand() * 0.5;
  pKind[i] = 0;
}

function spawnMist(i, originX, originY, initialAge = 0) {
  mx[i] = originX + (rand() - 0.5) * 90 * scale;
  my[i] = originY + (rand() - 0.5) * 24 * scale;
  mvx[i] = (-18 - rand() * 38) * scale;
  mvy[i] = -(MIST_RISE * (0.65 + rand() * 0.9)) * scale;
  mRadius[i] = (44 + rand() * 88) * scale;
  mLife[i] = 2.6 + rand() * 2.8;
  mAge[i] = initialAge * mLife[i];
}

function addRipple(x) {
  const idx = rippleCursor % RIPPLE_COUNT;
  rippleCursor++;
  rx[idx] = x;
  rAge[idx] = 0.01;
  rMax[idx] = (55 + rand() * 115) * scale;
}

function buildBackdrop() {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = Math.round(width * DPR);
  bgCanvas.height = Math.round(height * DPR);
  const g = bgCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Twilight canyon sky & misty gorge gradient.
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#070e12');
  sky.addColorStop(0.52, '#102127');
  sky.addColorStop(0.84, '#132830');
  sky.addColorStop(1, '#091419');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  // Distant canyon wall silhouette.
  g.fillStyle = '#0c181d';
  g.beginPath();
  g.moveTo(width * 0.34, height);
  g.lineTo(width * 0.44, height * 0.28);
  g.lineTo(width * 0.58, height * 0.14);
  g.lineTo(width, 0);
  g.lineTo(width, height);
  g.closePath();
  g.fill();

  // Draw the three sculpted basalt rock ledges from right cliff face.
  const rockColors = ['#152328', '#111d22', '#0d171b'];
  ledges.forEach((ledge, idx) => {
    g.beginPath();
    g.moveTo(width + 10, ledge.y0 - 24 * scale);
    g.lineTo(ledge.x1 + 26 * scale, ledge.y0 - 12 * scale);
    g.lineTo(ledge.x0, ledge.y0);
    g.lineTo(ledge.x0 - 16 * scale, ledge.y0 + 18 * scale);
    g.lineTo(ledge.x0 + 12 * scale, ledge.y0 + 46 * scale);
    g.lineTo(ledge.x0 + 44 * scale, ledge.y0 + 92 * scale);
    g.lineTo(width + 10, ledge.y0 + 140 * scale);
    g.closePath();
    g.fillStyle = rockColors[idx];
    g.fill();

    // Faceted rock planes & mossy specular top lip.
    g.strokeStyle = 'rgba(155, 215, 224, 0.24)';
    g.lineWidth = 2 * scale;
    g.beginPath();
    g.moveTo(ledge.x0, ledge.y0 + 1);
    g.lineTo(ledge.x1 + 30 * scale, ledge.y0 - 8 * scale);
    g.stroke();

    // Subtle moss highlight along shelf rim.
    g.strokeStyle = 'rgba(116, 152, 114, 0.34)';
    g.lineWidth = 3 * scale;
    g.beginPath();
    g.moveTo(ledge.x0 + 18 * scale, ledge.y0 - 1 * scale);
    g.lineTo(ledge.x0 + 96 * scale, ledge.y0 - 4 * scale);
    g.stroke();
  });

  // Plunge basin water surface.
  const basin = g.createLinearGradient(0, poolY, 0, height);
  basin.addColorStop(0, '#13323b');
  basin.addColorStop(0.45, '#0c2229');
  basin.addColorStop(1, '#061014');
  g.fillStyle = basin;
  g.fillRect(0, poolY, width, height - poolY);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
  poolY = height * 0.84;

  // Three stepped rocky ledges descending from upper-right toward lower-center.
  ledges = [
    { x0: width * 0.74, x1: width * 0.94, y0: height * 0.19, y1: height * 0.17 },
    { x0: width * 0.59, x1: width * 0.81, y0: height * 0.44, y1: height * 0.42 },
    { x0: width * 0.47, x1: width * 0.71, y0: height * 0.66, y1: height * 0.64 },
  ];

  buildBackdrop();

  for (let i = 0; i < PARTICLE_COUNT; i++) spawnWater(i);
  for (let i = 0; i < MIST_COUNT; i++) {
    const pick = i % 3 === 0 ? ledges[1] : i % 3 === 1 ? ledges[2] : { x0: width * 0.54, y0: poolY };
    spawnMist(i, pick.x0 + 30 * scale, pick.y0, rand());
  }
  for (let i = 0; i < RIPPLE_COUNT; i++) {
    rx[i] = width * (0.42 + rand() * 0.36);
    rAge[i] = rand();
    rMax[i] = (60 + rand() * 110) * scale;
  }

  // Warm up simulation so all ledges, splashes, and mist are fully active on frame 0.
  for (let s = 0; s < WARMUP_STEPS; s++) step(1 / 60);
}

function step(dt) {
  const grav = GRAVITY * scale;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pvy[i] += grav * dt;
    const prevY = py[i];
    px[i] += pvx[i] * dt;
    py[i] += pvy[i] * dt;

    // Collide with lower two rocky ledges to create cascading rebound splashes.
    for (let l = 1; l < ledges.length; l++) {
      const ledge = ledges[l];
      if (px[i] >= ledge.x0 - 8 * scale && px[i] <= ledge.x1 && prevY <= ledge.y0 + 6 * scale && py[i] >= ledge.y0) {
        py[i] = ledge.y0 - 1;
        const splash = rand() < 0.46;
        if (splash) {
          pvy[i] = -Math.abs(pvy[i]) * (SPLASH_RESTITUTION + rand() * 0.25) - 65 * scale;
          pvx[i] = (-95 - rand() * 165) * scale;
          pKind[i] = 1;
        } else {
          // Slide and spill over the rock lip.
          pvy[i] = 28 * scale;
          pvx[i] = (-110 - rand() * 90) * scale;
          pKind[i] = 0;
        }
        break;
      }
    }

    // Plunge basin impact.
    if (py[i] >= poolY) {
      if (pKind[i] === 0 && rand() < 0.28) {
        // Rebound upward spray from basin surface.
        py[i] = poolY - 2;
        pvy[i] = -(120 + rand() * 210) * scale;
        pvx[i] = ((rand() - 0.65) * 210) * scale;
        pKind[i] = 1;
        pSize[i] = (1.4 + rand() * 2.4) * scale;
        if (rand() < 0.14) addRipple(px[i]);
      } else {
        if (rand() < 0.06) addRipple(px[i]);
        spawnWater(i);
      }
    } else if (px[i] < -40 || px[i] > width + 40) {
      spawnWater(i);
    }
  }

  for (let i = 0; i < MIST_COUNT; i++) {
    mAge[i] += dt;
    mx[i] += mvx[i] * dt;
    my[i] += mvy[i] * dt;
    mvx[i] *= 1 - 0.18 * dt;
    mRadius[i] += 18 * scale * dt;
    if (mAge[i] >= mLife[i]) {
      const r = rand();
      if (r < 0.56) {
        spawnMist(i, width * (0.45 + rand() * 0.25), poolY - 6 * scale, 0);
      } else if (r < 0.8) {
        spawnMist(i, ledges[2].x0 + 25 * scale, ledges[2].y0, 0);
      } else {
        spawnMist(i, ledges[1].x0 + 20 * scale, ledges[1].y0, 0);
      }
    }
  }

  for (let i = 0; i < RIPPLE_COUNT; i++) {
    rAge[i] += dt * 0.58;
    if (rAge[i] > 1) rAge[i] = 0;
  }
}

function drawWaterfallCurtains(time) {
  // Translucent ribbons connecting each rock lip to the next tier and plunge basin.
  const cascades = [
    { x0: ledges[0].x0 + 8 * scale, y0: ledges[0].y0, x1: ledges[1].x0 + 46 * scale, y1: ledges[1].y0 + 4 * scale, w: 64 * scale },
    { x0: ledges[1].x0 + 6 * scale, y0: ledges[1].y0, x1: ledges[2].x0 + 52 * scale, y1: ledges[2].y0 + 4 * scale, w: 78 * scale },
    { x0: ledges[2].x0 + 4 * scale, y0: ledges[2].y0, x1: width * 0.44, y1: poolY + 4 * scale, w: 94 * scale },
  ];

  cascades.forEach((c, cIdx) => {
    const strands = 9;
    for (let s = 0; s < strands; s++) {
      const u = s / (strands - 1);
      const sx = c.x0 + u * c.w;
      const ex = c.x1 + u * (c.w * 1.18) + Math.sin(time * 4.5 + s * 1.3 + cIdx) * 5 * scale;
      const cx = (sx + ex) * 0.5 - 26 * scale;
      const cy = c.y0 + (c.y1 - c.y0) * 0.34;
      const shimmer = 0.5 + 0.5 * Math.sin(time * 9 - s * 1.7 + cIdx * 2.1);

      ctx.strokeStyle = s % 2 === 0
        ? `rgba(218, 246, 250, ${0.14 + shimmer * 0.16})`
        : `rgba(126, 206, 218, ${0.18 + shimmer * 0.14})`;
      ctx.lineWidth = (5 + (1 - Math.abs(u - 0.5) * 1.5) * 9) * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, c.y0 - 2 * scale);
      ctx.quadraticCurveTo(cx, cy, ex, c.y1);
      ctx.stroke();
    }
  });
}

function render(time) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(bgCanvas, 0, 0, width, height);

  // Expanding elliptical plunge basin ripples.
  ctx.lineWidth = 1.4 * scale;
  for (let i = 0; i < RIPPLE_COUNT; i++) {
    const a = rAge[i];
    if (a <= 0) continue;
    const rad = a * rMax[i];
    ctx.strokeStyle = `rgba(176, 232, 240, ${(1 - a) * 0.36})`;
    ctx.beginPath();
    ctx.ellipse(rx[i], poolY + 12 * scale + a * 26 * scale, rad, rad * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Translucent layered water curtains.
  drawWaterfallCurtains(time);

  // Ballistic water streaks and splash droplets.
  ctx.lineCap = 'round';
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const x = px[i];
    const y = py[i];
    const vx = pvx[i];
    const vy = pvy[i];
    const isSplash = pKind[i] === 1;
    const tail = isSplash ? 0.018 : 0.032;

    ctx.strokeStyle = isSplash
      ? `rgba(236, 251, 255, ${pAlpha[i]})`
      : `rgba(154, 224, 236, ${pAlpha[i] * 0.78})`;
    ctx.lineWidth = pSize[i];
    ctx.beginPath();
    ctx.moveTo(x - vx * tail, y - vy * tail);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  // Churning white foam highlights at impact lips & plunge pool.
  ctx.globalCompositeOperation = 'screen';
  for (let l = 1; l < ledges.length; l++) {
    const pulse = 0.85 + 0.15 * Math.sin(time * 7.5 + l * 2);
    const fx = ledges[l].x0 + 48 * scale;
    const fy = ledges[l].y0;
    const r = 46 * scale * pulse;
    ctx.globalAlpha = 0.55;
    ctx.drawImage(glowSprite, fx - r, fy - r * 0.45, r * 2, r * 0.9);
  }
  const basinPulse = 0.9 + 0.1 * Math.sin(time * 6.2);
  ctx.globalAlpha = 0.72;
  ctx.drawImage(
    glowSprite,
    width * 0.41,
    poolY - 22 * scale,
    240 * scale * basinPulse,
    56 * scale
  );

  // Rising billowing mist clouds (pre-baked radial sprite).
  for (let i = 0; i < MIST_COUNT; i++) {
    const t = mAge[i] / mLife[i];
    const envelope = Math.sin(t * Math.PI);
    const r = mRadius[i];
    ctx.globalAlpha = envelope * 0.52;
    ctx.drawImage(mistSprite, mx[i] - r, my[i] - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

let lastTime = performance.now() / 1000;
function frame(nowMs) {
  const now = nowMs / 1000;
  const elapsed = Math.max(0, Math.min(0.4, now - lastTime));
  lastTime = now;

  // Fixed substeps keep ballistic splash trajectories true even under slow software rendering.
  const fixedDt = 1 / 60;
  const steps = Math.max(1, Math.min(18, Math.round(elapsed / fixedDt)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) step(subDt);

  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
