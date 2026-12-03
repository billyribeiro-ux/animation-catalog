/**
 * Gravity Sling Dots.
 *
 * Floating neon dots drift across a dark orbital field and curve dynamically around the
 * pointer acting as a moving gravity well with tangential sling torque and soft core
 * deflection, leaving clean tapered velocity streaks from a fixed ring buffer per dot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOT_COUNT = 220; // number of floating neon particles
const TRAIL_LEN = 24; // past positions stored per dot for long curved velocity streaks
const WELL_RADIUS = 380; // px influence radius of the gravity well
const GRAVITY_STRENGTH = 165000; // radial gravitational pull constant
const SLING_SWIRL = 0.56; // tangential orbital curvature factor around the well
const CORE_RADIUS = 38; // px soft core radius preventing singular collapse
const MAX_SPEED = 560; // px/sec velocity clamp
const REST_WELL = [0.72, 0.34]; // normalized resting well position before pointer entry
const PALETTE = ['#42f5ff', '#ff5b95', '#b8ff4d', '#a985ff'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const wellEl = document.querySelector('[data-well]');
const peakEl = document.querySelector('[data-peak]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const wellTarget = { x: 0, y: 0, active: false };
const well = { x: 0, y: 0 };
const dots = [];

function initDots() {
  dots.length = 0;
  for (let i = 0; i < DOT_COUNT; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const angle = rand() * Math.PI * 2;
    const speed = 82 + rand() * 88;
    const trail = new Float32Array(TRAIL_LEN * 2);
    for (let k = 0; k < TRAIL_LEN; k++) {
      trail[k * 2] = x;
      trail[k * 2 + 1] = y;
    }
    dots.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 1.7 + rand() * 2.1,
      color: PALETTE[i % PALETTE.length],
      trail,
      head: 0,
    });
  }
}

function stepPhysics(dt) {
  let maxSpd = 0;
  for (const d of dots) {
    const dx = well.x - d.x;
    const dy = well.y - d.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq) || 0.001;

    if (dist < WELL_RADIUS) {
      const ux = dx / dist;
      const uy = dy / dist;
      const falloff = 1 - dist / WELL_RADIUS;
      const softened = distSq + CORE_RADIUS * CORE_RADIUS;
      const accel = (GRAVITY_STRENGTH / softened) * (0.4 + 0.6 * falloff);

      const radialSign = dist < CORE_RADIUS * 1.25 ? -0.7 : 1;
      const tx = -uy;
      const ty = ux;
      d.vx += (ux * accel * radialSign + tx * accel * SLING_SWIRL) * dt;
      d.vy += (uy * accel * radialSign + ty * accel * SLING_SWIRL) * dt;
    }

    const spd = Math.hypot(d.vx, d.vy);
    if (spd > MAX_SPEED) {
      d.vx = (d.vx / spd) * MAX_SPEED;
      d.vy = (d.vy / spd) * MAX_SPEED;
    } else if (spd > 145) {
      const drag = Math.exp(-0.42 * dt);
      d.vx *= drag;
      d.vy *= drag;
    } else if (spd < 65) {
      d.vx *= 1.03;
      d.vy *= 1.03;
    }

    if (spd > maxSpd) maxSpd = spd;

    d.x += d.vx * dt;
    d.y += d.vy * dt;

    let wrapped = false;
    if (d.x < -24) {
      d.x = width + 20;
      wrapped = true;
    } else if (d.x > width + 24) {
      d.x = -20;
      wrapped = true;
    }
    if (d.y < -24) {
      d.y = height + 20;
      wrapped = true;
    } else if (d.y > height + 24) {
      d.y = -20;
      wrapped = true;
    }

    if (wrapped) {
      for (let k = 0; k < TRAIL_LEN; k++) {
        d.trail[k * 2] = d.x;
        d.trail[k * 2 + 1] = d.y;
      }
      d.head = 0;
    } else {
      d.head = (d.head + 1) % TRAIL_LEN;
      d.trail[d.head * 2] = d.x;
      d.trail[d.head * 2 + 1] = d.y;
    }
  }
  return maxSpd;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!wellTarget.active) {
    wellTarget.x = width * REST_WELL[0];
    wellTarget.y = height * REST_WELL[1];
    well.x = wellTarget.x;
    well.y = wellTarget.y;
  }
  if (dots.length === 0) {
    initDots();
    for (let i = 0; i < 84; i++) stepPhysics(0.016);
  }
}

resize();
new ResizeObserver(resize).observe(stage);

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  wellTarget.active = true;
  wellTarget.x = event.clientX - rect.left;
  wellTarget.y = event.clientY - rect.top;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);

let lastTime = performance.now();

function frame(now) {
  const rawDt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const t = now * 0.001;

  const smooth = 1 - Math.exp(-9 * rawDt);
  const desiredX = wellTarget.active ? wellTarget.x : width * REST_WELL[0] + Math.sin(t * 0.8) * 18;
  const desiredY = wellTarget.active ? wellTarget.y : height * REST_WELL[1] + Math.cos(t * 0.65) * 14;
  well.x += (desiredX - well.x) * smooth;
  well.y += (desiredY - well.y) * smooth;

  const subSteps = Math.max(1, Math.ceil(rawDt / 0.016));
  const stepDt = rawDt / subSteps;
  let peakSpeed = 0;
  for (let s = 0; s < subSteps; s++) {
    peakSpeed = stepPhysics(stepDt);
  }

  ctx.clearRect(0, 0, width, height);

  // Gravitational well glow and concentric orbital field rings
  ctx.save();
  const wellGrad = ctx.createRadialGradient(well.x, well.y, 4, well.x, well.y, WELL_RADIUS * 0.55);
  wellGrad.addColorStop(0, 'rgba(94, 242, 255, 0.24)');
  wellGrad.addColorStop(0.45, 'rgba(130, 120, 255, 0.09)');
  wellGrad.addColorStop(1, 'rgba(20, 30, 60, 0)');
  ctx.fillStyle = wellGrad;
  ctx.beginPath();
  ctx.arc(well.x, well.y, WELL_RADIUS * 0.55, 0, Math.PI * 2);
  ctx.fill();

  for (let ring = 0; ring < 3; ring++) {
    const rad = 40 + ring * 64 + Math.sin(t * 2.2 - ring) * 4;
    ctx.strokeStyle = `rgba(94, 242, 255, ${(0.28 - ring * 0.07).toFixed(3)})`;
    ctx.lineWidth = ring === 0 ? 1.5 : 1;
    ctx.setLineDash(ring === 2 ? [5, 8] : []);
    ctx.beginPath();
    ctx.arc(well.x, well.y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(210, 250, 255, 0.95)';
  ctx.beginPath();
  ctx.arc(well.x, well.y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Render curved velocity streaks in 3 clean tapered passes per dot (fast under software rendering)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of dots) {
    const spd = Math.hypot(d.vx, d.vy);
    const boost = Math.min(1, Math.max(0, (spd - 95) / 280));
    const tailAlpha = 0.22 + boost * 0.34;
    const midAlpha = 0.44 + boost * 0.44;
    const split = Math.floor(TRAIL_LEN * 0.55);

    // Outer faint tail half
    ctx.globalAlpha = tailAlpha;
    ctx.strokeStyle = d.color;
    ctx.lineWidth = d.r * 0.7;
    ctx.beginPath();
    for (let k = 1; k <= split; k++) {
      const idx = (d.head + k) % TRAIL_LEN;
      const px = d.trail[idx * 2];
      const py = d.trail[idx * 2 + 1];
      if (k === 1) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Brighter leading streak half
    ctx.globalAlpha = midAlpha;
    ctx.lineWidth = d.r * (1.05 + boost * 0.35);
    ctx.beginPath();
    for (let k = split; k < TRAIL_LEN; k++) {
      const idx = (d.head + k) % TRAIL_LEN;
      const px = d.trail[idx * 2];
      const py = d.trail[idx * 2 + 1];
      if (k === split) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(d.x, d.y);
    ctx.stroke();

    if (boost > 0.14) {
      ctx.globalAlpha = boost * 0.38;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 0.85 + boost * 0.15;
    ctx.fillStyle = boost > 0.48 ? '#ffffff' : d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (1.05 + boost * 0.38), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  wellEl.textContent = `${Math.round((well.x / width) * 100)}% · ${Math.round((well.y / height) * 100)}%`;
  peakEl.textContent = `${String(Math.round(peakSpeed)).padStart(3, '0')} px/s`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
