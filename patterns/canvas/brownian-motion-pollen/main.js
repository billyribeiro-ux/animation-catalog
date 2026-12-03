/**
 * Brownian Motion — Pollen & Water: 2D darkfield microscopy simulation where 340 fast, small
 * water molecules elastically bombard 6 heavy botanical pollen grains, imparting stochastic
 * momentum kicks that trace persistent jagged random-walk trajectories.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WATER_COUNT = 340; // fast thermal solvent molecules
const POLLEN_COUNT = 6; // large suspended pollen grains
const WATER_SPEED = 360; // px/s mean thermal speed of water molecules at 720px reference height
const WATER_RADIUS = 3.2; // px water molecule radius
const POLLEN_MASS_RATIO = 16; // effective mass ratio (M_pollen / m_water) controlling jitter scale
const VISCOUS_DRAG = 1.65; // Stokes fluid damping on heavy pollen grains (1/s)
const TRAIL_POINTS = 220; // Brownian random-walk vertices retained per pollen grain
const WARMUP_SECONDS = 2.4; // seconds pre-simulated so jagged trails are already visible on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hitsEl = document.querySelector('[data-hits]');
const rmsEl = document.querySelector('[data-rms]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered warm amber halo sprite for pollen grains (zero per-frame gradient allocations).
const haloSprite = document.createElement('canvas');
haloSprite.width = 96;
haloSprite.height = 96;
const hctx = haloSprite.getContext('2d');
const hg = hctx.createRadialGradient(48, 48, 10, 48, 48, 46);
hg.addColorStop(0, 'rgba(248, 192, 68, 0.34)');
hg.addColorStop(0.55, 'rgba(245, 168, 46, 0.12)');
hg.addColorStop(1, 'rgba(245, 168, 46, 0)');
hctx.fillStyle = hg;
hctx.fillRect(0, 0, 96, 96);

let width = 1280;
let height = 720;
let scale = 1;
let initialized = false;
let lastMs = 0;
let totalHits = 0;

let seed = 947;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const waters = [];
const pollens = [];
const sparks = [];

const POLLEN_ANCHORS = [
  [0.48, 0.3, 25],
  [0.67, 0.25, 22],
  [0.84, 0.36, 26],
  [0.54, 0.64, 27],
  [0.72, 0.56, 24],
  [0.82, 0.76, 22],
];

const TRAIL_COLORS = ['#f7c95c', '#ffd980', '#f59f3d', '#ffe299', '#f2b84b', '#f8cc68'];

function initBath() {
  seed = 947;
  totalHits = 0;
  waters.length = 0;
  pollens.length = 0;
  sparks.length = 0;

  for (let i = 0; i < POLLEN_COUNT; i++) {
    const [nx, ny, baseR] = POLLEN_ANCHORS[i];
    const x = nx * width;
    const y = ny * height;
    pollens.push({
      x,
      y,
      ox: x,
      oy: y,
      vx: 0,
      vy: 0,
      r: baseR * scale,
      rot: rand() * Math.PI * 2,
      vrot: (rand() - 0.5) * 0.4,
      color: TRAIL_COLORS[i % TRAIL_COLORS.length],
      trail: [{ x, y }],
      trailTick: 0,
    });
  }

  const wr = WATER_RADIUS * scale;
  for (let i = 0; i < WATER_COUNT; i++) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries++) {
      x = wr * 2 + rand() * (width - wr * 4);
      y = wr * 2 + rand() * (height - wr * 4);
      let ok = true;
      for (let p = 0; p < pollens.length; p++) {
        if (Math.hypot(x - pollens[p].x, y - pollens[p].y) < pollens[p].r + wr + 4) {
          ok = false;
          break;
        }
      }
      if (ok) break;
    }
    const ang = rand() * Math.PI * 2;
    const spd = WATER_SPEED * scale * (0.68 + rand() * 0.72);
    waters.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
    });
  }

  const steps = Math.round(WARMUP_SECONDS * 60);
  for (let i = 0; i < steps; i++) step(1 / 60);
}

function step(dt) {
  const wr = WATER_RADIUS * scale;
  const invM = 1 / POLLEN_MASS_RATIO;
  const damping = Math.exp(-VISCOUS_DRAG * dt);

  // Advance water molecules & resolve elastic collisions with walls and heavy pollen grains
  for (let i = 0; i < waters.length; i++) {
    const w = waters[i];
    w.x += w.vx * dt;
    w.y += w.vy * dt;

    if (w.x < wr) {
      w.x = wr;
      w.vx = Math.abs(w.vx);
    } else if (w.x > width - wr) {
      w.x = width - wr;
      w.vx = -Math.abs(w.vx);
    }
    if (w.y < wr) {
      w.y = wr;
      w.vy = Math.abs(w.vy);
    } else if (w.y > height - wr) {
      w.y = height - wr;
      w.vy = -Math.abs(w.vy);
    }

    for (let j = 0; j < pollens.length; j++) {
      const p = pollens[j];
      const dx = w.x - p.x;
      const dy = w.y - p.y;
      const minDist = p.r + wr;
      const d2 = dx * dx + dy * dy;
      if (d2 < minDist * minDist && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;

        // Separate overlap cleanly
        const overlap = minDist - d;
        w.x += nx * overlap;
        w.y += ny * overlap;

        const rvx = w.vx - p.vx;
        const rvy = w.vy - p.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const impulse = (-2 * vn) / (1 + invM);
          w.vx += impulse * nx;
          w.vy += impulse * ny;
          p.vx -= impulse * invM * nx;
          p.vy -= impulse * invM * ny;
          p.vrot += (nx * rvy - ny * rvx) * 0.0008;
          totalHits++;

          if (sparks.length < 48) {
            sparks.push({
              x: p.x + nx * p.r,
              y: p.y + ny * p.r,
              life: 0.24,
              maxLife: 0.24,
            });
          }
        }
      }
    }
  }

  // Advance heavy pollen grains with Stokes viscous damping and soft enclosure walls
  const minX = width * 0.36;
  const maxX = width - 38 * scale;
  const minY = 38 * scale;
  const maxY = height - 38 * scale;

  for (let i = 0; i < pollens.length; i++) {
    const p = pollens[i];
    p.vx *= damping;
    p.vy *= damping;
    p.vrot *= damping;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;

    if (p.x < minX + p.r) {
      p.x = minX + p.r;
      p.vx = Math.abs(p.vx) * 0.8;
    } else if (p.x > maxX - p.r) {
      p.x = maxX - p.r;
      p.vx = -Math.abs(p.vx) * 0.8;
    }
    if (p.y < minY + p.r) {
      p.y = minY + p.r;
      p.vy = Math.abs(p.vy) * 0.8;
    } else if (p.y > maxY - p.r) {
      p.y = maxY - p.r;
      p.vy = -Math.abs(p.vy) * 0.8;
    }

    // Gentle pollen-pollen separation
    for (let j = i + 1; j < pollens.length; j++) {
      const q = pollens[j];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const minD = p.r + q.r + 4 * scale;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD * minD && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (minD - d) * 0.5;
        p.x -= nx * push;
        p.y -= ny * push;
        q.x += nx * push;
        q.y += ny * push;
      }
    }

    p.trailTick += dt;
    if (p.trailTick >= 0.032) {
      p.trailTick = 0;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > TRAIL_POINTS) p.trail.shift();
    }
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    sparks[i].life -= dt;
    if (sparks[i].life <= 0) sparks.splice(i, 1);
  }
}

function drawPollen(p) {
  // Subtle dashed origin crosshair & RMS displacement circle
  const dr = Math.hypot(p.x - p.ox, p.y - p.oy);
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 186, 66, 0.16)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3 * scale, 4 * scale]);
  ctx.beginPath();
  ctx.arc(p.ox, p.oy, Math.max(p.r * 1.15, dr), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Jagged Brownian random-walk trajectory polyline
  if (p.trail.length > 1) {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.9 * scale;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(p.trail[0].x, p.trail[0].y);
    for (let i = 1; i < p.trail.length; i++) {
      ctx.lineTo(p.trail[i].x, p.trail[i].y);
    }
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Soft darkfield scatter halo
  const haloSize = p.r * 3.5;
  ctx.drawImage(haloSprite, p.x - haloSize * 0.5, p.y - haloSize * 0.5, haloSize, haloSize);

  // Botanical pollen grain with sculpted exine spines
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);

  const spikes = 14;
  ctx.fillStyle = '#e5a42e';
  ctx.beginPath();
  for (let k = 0; k < spikes * 2; k++) {
    const a = (k / (spikes * 2)) * Math.PI * 2;
    const rad = k % 2 === 0 ? p.r * 1.09 : p.r * 0.9;
    const sx = Math.cos(a) * rad;
    const sy = Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fill();

  // Translucent darkfield glowing rim
  ctx.strokeStyle = '#ffeaad';
  ctx.lineWidth = 1.8 * scale;
  ctx.stroke();

  // Inner organic nucleus & specular ring
  ctx.fillStyle = '#9c5a12';
  ctx.beginPath();
  ctx.arc(0, 0, p.r * 0.64, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8d26c';
  ctx.beginPath();
  ctx.arc(-p.r * 0.18, -p.r * 0.2, p.r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render() {
  // Deep darkfield condenser optical fluid backdrop
  ctx.fillStyle = '#061118';
  ctx.fillRect(0, 0, width, height);

  // Faint circular microscope ocular reticle centered on the fluid chamber
  const rcx = width * 0.65;
  const rcy = height * 0.5;
  ctx.strokeStyle = 'rgba(92, 214, 247, 0.07)';
  ctx.lineWidth = 1;
  for (const rad of [120, 230, 340]) {
    ctx.beginPath();
    ctx.arc(rcx, rcy, rad * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(rcx - 360 * scale, rcy);
  ctx.lineTo(rcx + 360 * scale, rcy);
  ctx.moveTo(rcx, rcy - 320 * scale);
  ctx.lineTo(rcx, rcy + 320 * scale);
  ctx.stroke();

  // Fast smaller water molecules with short motion streaks
  const wr = WATER_RADIUS * scale;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(92, 214, 247, 0.34)';
  ctx.lineWidth = Math.max(1.2, wr * 0.65);
  ctx.beginPath();
  for (let i = 0; i < waters.length; i++) {
    const w = waters[i];
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x - w.vx * 0.022, w.y - w.vy * 0.022);
  }
  ctx.stroke();

  ctx.fillStyle = '#7de3ff';
  for (let i = 0; i < waters.length; i++) {
    const w = waters[i];
    ctx.fillRect(w.x - wr * 0.65, w.y - wr * 0.65, wr * 1.3, wr * 1.3);
  }

  // Elastic collision impulse sparks
  for (let i = 0; i < sparks.length; i++) {
    const sp = sparks[i];
    const t = sp.life / sp.maxLife;
    ctx.strokeStyle = `rgba(170, 244, 255, ${t * 0.9})`;
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, (1 - t) * 11 * scale + 2 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Pollen grains & Brownian trails
  let sumR2 = 0;
  for (let i = 0; i < pollens.length; i++) {
    const p = pollens[i];
    drawPollen(p);
    const dx = p.x - p.ox;
    const dy = p.y - p.oy;
    sumR2 += dx * dx + dy * dy;
  }

  const rmsMicrons = Math.round((Math.sqrt(sumR2 / pollens.length) / (96 * scale)) * 50);
  hitsEl.textContent = String(totalHits).padStart(4, '0');
  rmsEl.textContent = `${String(rmsMicrons).padStart(2, '0')} μm`;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  if (!initialized) {
    initialized = true;
    initBath();
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  let rem = elapsed;
  while (rem > 0.0005) {
    const dt = Math.min(1 / 60, rem);
    step(dt);
    rem -= dt;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
