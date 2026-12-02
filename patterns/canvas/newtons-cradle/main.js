/**
 * Newton's cradle in 2D canvas.
 *
 * Each pendulum integrates angular acceleration in fixed wall-clock sub-steps and resolves
 * adjacent sphere impacts via iterative elastic impulse exchange. Spheres are pre-rendered
 * once to an offscreen sprite so the animation loop performs zero gradient allocations.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALL_COUNT = 5; // number of hanging spheres
const INITIAL_LIFT = 2; // how many left spheres start raised
const RELEASE_ANGLE = 0.94; // initial release angle in radians (~54 deg)
const GRAVITY = 2700; // px/s^2 gravity controlling swing cadence
const RESTITUTION = 0.998; // elasticity of steel-on-steel collisions
const SUBSTEP = 1 / 300; // fixed physics integration step in seconds
const TRAIL_SAMPLES = 18; // arc trail length behind moving outer spheres
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const impactsEl = document.querySelector('[data-impacts]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let centerX = 0;
let beamY = 0;
let cordLength = 260;
let radius = 32;
let floorY = 0;

// Pre-rendered brushed steel sphere sprite and shadow sprite (rebuilt only on resize).
const ballSprite = document.createElement('canvas');
const ballCtx = ballSprite.getContext('2d');
let spriteSize = 64;

const balls = Array.from({ length: BALL_COUNT }, (_, i) => ({
  index: i,
  pivotX: 0,
  angle: i < INITIAL_LIFT ? -RELEASE_ANGLE : 0,
  omega: 0,
  x: 0,
  y: 0,
  trailX: new Float32Array(TRAIL_SAMPLES),
  trailY: new Float32Array(TRAIL_SAMPLES),
  trailHead: 0,
  trailCount: 0,
}));

const ripples = [];
let targetEnergy = 0;
let impactCount = 0;
let draggedIndex = -1;
let lastImpactTime = -1;
let simClock = 0;
let accumulator = 0;
let lastFrameMs = 0;

function computeEnergy() {
  let e = 0;
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    const ke = 0.5 * cordLength * cordLength * b.omega * b.omega;
    const pe = GRAVITY * cordLength * (1 - Math.cos(b.angle));
    e += ke + pe;
  }
  return e;
}

function updatePositions() {
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    b.x = b.pivotX + Math.sin(b.angle) * cordLength;
    b.y = beamY + Math.cos(b.angle) * cordLength;
  }
}

function buildBallSprite() {
  const pad = 8;
  spriteSize = Math.ceil((radius + pad) * 2 * DPR);
  ballSprite.width = spriteSize;
  ballSprite.height = spriteSize;
  ballCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cx = radius + pad;
  const cy = radius + pad;

  ballCtx.clearRect(0, 0, spriteSize, spriteSize);

  // Soft ambient drop shadow offset downward.
  const drop = ballCtx.createRadialGradient(cx + 3, cy + 5, radius * 0.25, cx + 3, cy + 5, radius + 5);
  drop.addColorStop(0, 'rgba(23, 22, 19, 0.28)');
  drop.addColorStop(1, 'rgba(23, 22, 19, 0)');
  ballCtx.fillStyle = drop;
  ballCtx.beginPath();
  ballCtx.arc(cx + 3, cy + 5, radius + 5, 0, Math.PI * 2);
  ballCtx.fill();

  // Polished steel metallic body.
  const body = ballCtx.createRadialGradient(
    cx - radius * 0.34,
    cy - radius * 0.36,
    radius * 0.08,
    cx,
    cy,
    radius
  );
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.18, '#dcd9d1');
  body.addColorStop(0.55, '#686764');
  body.addColorStop(0.84, '#242320');
  body.addColorStop(1, '#4c463d');

  ballCtx.fillStyle = body;
  ballCtx.beginPath();
  ballCtx.arc(cx, cy, radius, 0, Math.PI * 2);
  ballCtx.fill();

  // Warm floor bounce reflection along lower edge.
  const bounce = ballCtx.createRadialGradient(
    cx + radius * 0.12,
    cy + radius * 0.62,
    radius * 0.05,
    cx + radius * 0.12,
    cy + radius * 0.62,
    radius * 0.65
  );
  bounce.addColorStop(0, 'rgba(232, 198, 152, 0.42)');
  bounce.addColorStop(1, 'rgba(232, 198, 152, 0)');
  ballCtx.save();
  ballCtx.beginPath();
  ballCtx.arc(cx, cy, radius, 0, Math.PI * 2);
  ballCtx.clip();
  ballCtx.fillStyle = bounce;
  ballCtx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Specular glint.
  ballCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ballCtx.beginPath();
  ballCtx.ellipse(cx - radius * 0.32, cy - radius * 0.34, radius * 0.2, radius * 0.11, -0.65, 0, Math.PI * 2);
  ballCtx.fill();
  ballCtx.restore();

  // Crisp outer edge hairline.
  ballCtx.strokeStyle = 'rgba(23, 22, 19, 0.32)';
  ballCtx.lineWidth = 1;
  ballCtx.beginPath();
  ballCtx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
  ballCtx.stroke();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const unit = Math.min(width / 1280, height / 720);
  centerX = width >= 880 ? width * 0.63 : width * 0.5;
  beamY = Math.round(height * 0.19);
  cordLength = Math.round(Math.min(height * 0.45, 325 * Math.max(0.72, unit)));
  radius = Math.round(Math.max(20, Math.min(34, 30 * unit)));
  floorY = beamY + cordLength + radius + Math.round(78 * Math.max(0.75, unit));

  const span = (BALL_COUNT - 1) * radius * 2;
  const startX = centerX - span * 0.5;
  for (let i = 0; i < BALL_COUNT; i++) {
    balls[i].pivotX = startX + i * radius * 2;
  }

  buildBallSprite();
  updatePositions();
  targetEnergy = computeEnergy();
}

function stepPhysics(dt) {
  simClock += dt;
  const gOverL = GRAVITY / cordLength;

  for (let i = 0; i < BALL_COUNT; i++) {
    if (i === draggedIndex) continue;
    const b = balls[i];
    const alpha = -gOverL * Math.sin(b.angle);
    b.omega += alpha * dt;
    b.angle += b.omega * dt;
  }

  updatePositions();

  // Iterative elastic collision resolution between adjacent spheres.
  const minDist = radius * 2;
  let strongCollision = false;
  let impactX = 0;
  let impactY = 0;

  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < BALL_COUNT - 1; i++) {
      const a = balls[i];
      const b = balls[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist && dist > 1e-6) {
        const nx = dx / dist;
        const ny = dy / dist;

        // Tangent directions of each pendulum bob.
        const tax = Math.cos(a.angle);
        const tay = -Math.sin(a.angle);
        const tbx = Math.cos(b.angle);
        const tby = -Math.sin(b.angle);

        const va = a.omega * cordLength;
        const vb = b.omega * cordLength;
        const relVel = (vb * tbx - va * tax) * nx + (vb * tby - va * tay) * ny;

        // Separate overlap along angles.
        const overlap = (minDist - dist) * 0.502;
        if (i !== draggedIndex && i + 1 !== draggedIndex) {
          a.angle -= overlap / cordLength;
          b.angle += overlap / cordLength;
        } else if (i === draggedIndex) {
          b.angle += (overlap * 2) / cordLength;
        } else {
          a.angle -= (overlap * 2) / cordLength;
        }

        if (relVel < 0) {
          const j = -(1 + RESTITUTION) * relVel * 0.5;
          if (i !== draggedIndex) a.omega -= (j * (tax * nx + tay * ny)) / cordLength;
          if (i + 1 !== draggedIndex) b.omega += (j * (tbx * nx + tby * ny)) / cordLength;
          if (-relVel > 240 && simClock - lastImpactTime > 0.16) {
            strongCollision = true;
            impactX = (a.x + b.x) * 0.5;
            impactY = (a.y + b.y) * 0.5;
          }
        }
        updatePositions();
      }
    }
  }

  if (strongCollision) {
    lastImpactTime = simClock;
    impactCount++;
    ripples.push({ x: impactX, y: impactY, age: 0, maxAge: 0.65 });
    if (ripples.length > 6) ripples.shift();
  }

  // Keep continuous motion lossless when running freely so the cadence stays lively.
  if (draggedIndex === -1 && targetEnergy > 1) {
    const current = computeEnergy();
    if (current > 1 && current < targetEnergy * 0.995) {
      const boost = Math.min(1.003, Math.sqrt(targetEnergy / current));
      for (let i = 0; i < BALL_COUNT; i++) {
        balls[i].omega *= boost;
      }
    }
  }

  // Update ripples.
  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i].age += dt;
    if (ripples[i].age >= ripples[i].maxAge) ripples.splice(i, 1);
  }
}

function recordTrails() {
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    b.trailX[b.trailHead] = b.x;
    b.trailY[b.trailHead] = b.y;
    b.trailHead = (b.trailHead + 1) % TRAIL_SAMPLES;
    if (b.trailCount < TRAIL_SAMPLES) b.trailCount++;
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);

  const halfSpan = (BALL_COUNT * radius) + radius * 2.4;
  const frameLeft = centerX - halfSpan - cordLength * 0.72;
  const frameRight = centerX + halfSpan + cordLength * 0.72;
  const beamLeft = centerX - halfSpan - radius * 2.6;
  const beamRight = centerX + halfSpan + radius * 2.6;

  // Calibrated protractor arc behind the cradle.
  const arcR = cordLength;
  ctx.save();
  ctx.strokeStyle = 'rgba(23, 22, 19, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(centerX, beamY, arcR, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  for (let deg = -60; deg <= 60; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    const major = deg % 30 === 0;
    const r0 = arcR - (major ? 12 : 6);
    const r1 = arcR + (major ? 12 : 6);
    ctx.strokeStyle = major ? 'rgba(184, 66, 27, 0.35)' : 'rgba(23, 22, 19, 0.12)';
    ctx.beginPath();
    ctx.moveTo(centerX + Math.sin(rad) * r0, beamY + Math.cos(rad) * r0);
    ctx.lineTo(centerX + Math.sin(rad) * r1, beamY + Math.cos(rad) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // Architectural gantry frame (side struts, pedestal base, top machined beam).
  ctx.strokeStyle = 'rgba(23, 22, 19, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(beamLeft + 22, beamY);
  ctx.lineTo(beamLeft - 24, floorY);
  ctx.moveTo(beamRight - 22, beamY);
  ctx.lineTo(beamRight + 24, floorY);
  ctx.stroke();

  // Pedestal bar.
  ctx.fillStyle = '#1b1a17';
  ctx.beginPath();
  ctx.roundRect(beamLeft - 48, floorY, beamRight - beamLeft + 96, 14, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(184, 66, 27, 0.85)';
  ctx.fillRect(centerX - 36, floorY, 72, 2.5);

  // Subtle floor shadows beneath every sphere.
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    const lift = Math.max(0, floorY - (b.y + radius));
    const scale = Math.max(0.38, 1 - lift / (cordLength * 1.45));
    ctx.fillStyle = `rgba(23, 22, 19, ${(0.22 * scale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(b.x, floorY - 2, radius * 0.92 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Motion arcs behind active spheres.
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    if (Math.abs(b.angle) < 0.05 && Math.abs(b.omega) < 0.1) continue;
    ctx.beginPath();
    for (let s = 0; s < b.trailCount; s++) {
      const idx = (b.trailHead - 1 - s + TRAIL_SAMPLES) % TRAIL_SAMPLES;
      if (s === 0) ctx.moveTo(b.trailX[idx], b.trailY[idx]);
      else ctx.lineTo(b.trailX[idx], b.trailY[idx]);
    }
    ctx.strokeStyle = 'rgba(184, 66, 27, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Twin steel suspension filaments + brass pivot pins.
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    ctx.strokeStyle = 'rgba(23, 22, 19, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(b.pivotX - 3, beamY + 4);
    ctx.lineTo(b.x, b.y);
    ctx.moveTo(b.pivotX + 3, beamY + 4);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Top machined steel bar.
  ctx.fillStyle = '#1b1a17';
  ctx.beginPath();
  ctx.roundRect(beamLeft, beamY - 11, beamRight - beamLeft, 15, 4);
  ctx.fill();

  for (let i = 0; i < BALL_COUNT; i++) {
    ctx.fillStyle = '#c8603a';
    ctx.beginPath();
    ctx.arc(balls[i].pivotX, beamY - 3.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Acoustic impact ripples at contact point.
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    const t = r.age / r.maxAge;
    const ease = 1 - (1 - t) * (1 - t);
    ctx.strokeStyle = `rgba(184, 66, 27, ${((1 - t) * 0.55).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(r.x, r.y, radius * 0.5 + ease * radius * 2.8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Spheres blitted from the pre-rendered sprite.
  const drawW = spriteSize / DPR;
  const halfDraw = drawW * 0.5;
  for (let i = 0; i < BALL_COUNT; i++) {
    const b = balls[i];
    ctx.drawImage(ballSprite, b.x - halfDraw, b.y - halfDraw, drawW, drawW);
  }

  // Update telemetry readouts cleanly.
  let maxAbs = 0;
  for (let i = 0; i < BALL_COUNT; i++) {
    const a = Math.abs(balls[i].angle);
    if (a > maxAbs) maxAbs = a;
  }
  angleEl.textContent = `${((maxAbs * 180) / Math.PI).toFixed(1)}°`;
  impactsEl.textContent = String(impactCount).padStart(3, '0');

  // Quiet subtle horizon guide line.
  ctx.strokeStyle = 'rgba(23, 22, 19, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(frameLeft, floorY + 14);
  ctx.lineTo(frameRight, floorY + 14);
  ctx.stroke();
}

function setDraggedAngle(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  const b = balls[draggedIndex];
  const raw = Math.atan2(px - b.pivotX, Math.max(20, py - beamY));
  const clamped = Math.max(-1.28, Math.min(1.28, raw));
  b.angle = clamped;
  b.omega = 0;
  // Push neighboring balls cleanly if pulled past them.
  for (let i = draggedIndex - 1; i >= 0; i--) {
    if (balls[i].angle > balls[i + 1].angle) {
      balls[i].angle = balls[i + 1].angle;
      balls[i].omega = 0;
    }
  }
  for (let i = draggedIndex + 1; i < BALL_COUNT; i++) {
    if (balls[i].angle < balls[i - 1].angle) {
      balls[i].angle = balls[i - 1].angle;
      balls[i].omega = 0;
    }
  }
  updatePositions();
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  let best = -1;
  let bestDist = radius * 1.9;
  for (let i = 0; i < BALL_COUNT; i++) {
    const d = Math.hypot(px - balls[i].x, py - balls[i].y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  if (best >= 0) {
    draggedIndex = best;
    canvas.setPointerCapture(e.pointerId);
    setDraggedAngle(e.clientX, e.clientY);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (draggedIndex >= 0) setDraggedAngle(e.clientX, e.clientY);
});

canvas.addEventListener('pointerup', () => {
  if (draggedIndex >= 0) {
    draggedIndex = -1;
    targetEnergy = computeEnergy();
  }
});

new ResizeObserver(layout).observe(hero);
layout();
recordTrails();
render();

function frame(nowMs) {
  if (!lastFrameMs) lastFrameMs = nowMs;
  const dt = Math.min(0.35, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  accumulator += dt;
  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 110) {
    stepPhysics(SUBSTEP);
    accumulator -= SUBSTEP;
    steps++;
  }
  if (steps > 0) recordTrails();
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
