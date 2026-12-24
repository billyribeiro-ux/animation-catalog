import gsap from 'gsap';

const BEAT_DURATION = 0.72;
const ARC_HEIGHT = 278;
const DROP_WINDOW = 1.24;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = document.getElementById('stage');
const canvas = document.getElementById('juggle-canvas');
const ctx = canvas.getContext('2d');
const stateLabel = document.getElementById('state-label');
const catchesLabel = document.getElementById('catches-label');
const airborneLabel = document.getElementById('airborne-label');
const hintLabel = document.getElementById('hint-label');
const resetBtn = document.getElementById('reset-btn');
const beatDots = Array.from(document.querySelectorAll('.beat-dot'));

const BALL_DEFS = [
  { id: 0, color: '#e25135', light: '#ff967d', dark: '#8d2212', seam: '#ffd7c7', name: 'vermilion' },
  { id: 1, color: '#27849e', light: '#7ad4ea', dark: '#104657', seam: '#d4f5fc', name: 'cerulean' },
  { id: 2, color: '#e8aa2a', light: '#ffdc82', dark: '#94610c', seam: '#fff0c4', name: 'marigold' },
];

const sim = {
  width: 1280,
  height: 720,
  dpr: 1,
  scale: 1,
  mode: 'held', // 'held' | 'cascade' | 'scramble'
  modeTime: 0,
  catches: 0,
  pointerOffsetX: 0,
  pointerOffsetY: 0,
  targetOffsetX: 0,
  targetOffsetY: 0,
  lastClickAt: 0,
  leftPulse: 0,
  rightPulse: 0,
  puffs: [],
  balls: BALL_DEFS.map((d) => ({
    ...d,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    scaleX: 1,
    scaleY: 1,
    trail: [],
    bounced: false,
    dropped: false,
    arcIndex: d.id,
  })),
  leftHand: { x: 0, y: 0, tilt: 0, open: 1 },
  rightHand: { x: 0, y: 0, tilt: 0, open: 1 },
  catchSide: 'right',
  idlePhase: 0,
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function getLayout() {
  const s = sim.scale;
  const cx = sim.width * 0.5 + sim.pointerOffsetX;
  const handY = sim.height * 0.705 + sim.pointerOffsetY;
  const floorY = sim.height * 0.855;
  const handSpan = 224 * s;
  const radius = 27 * s;
  return { cx, handY, floorY, handSpan, radius, s };
}

function resize() {
  const rect = stage.getBoundingClientRect();
  sim.width = Math.max(320, rect.width);
  sim.height = Math.max(200, rect.height);
  sim.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(sim.width * sim.dpr);
  canvas.height = Math.round(sim.height * sim.dpr);
  ctx.setTransform(sim.dpr, 0, 0, sim.dpr, 0, 0);
  sim.scale = clamp(Math.min(sim.width / 1280, sim.height / 720), 0.36, 1.15);
  if (sim.mode === 'held') placeHeldBalls();
}

function placeHeldBalls() {
  const { cx, handY, handSpan, radius, s } = getLayout();
  const lx = cx - handSpan;
  const rx = cx + handSpan;
  const bob = Math.sin(sim.idlePhase * 1.9) * 3 * s;

  sim.leftHand.x = lx;
  sim.leftHand.y = handY + bob;
  sim.leftHand.tilt = -0.1;
  sim.leftHand.open = 1;

  sim.rightHand.x = rx;
  sim.rightHand.y = handY - bob;
  sim.rightHand.tilt = 0.1;
  sim.rightHand.open = 1;

  // Classic 3-ball starting hold: 1 cradled in left hand, 2 visibly paired in right hand
  const b0 = sim.balls[0]; // vermilion
  const b1 = sim.balls[1]; // cerulean
  const b2 = sim.balls[2]; // marigold

  b2.x = lx;
  b2.y = handY + bob - radius * 0.92;
  b2.vx = 0;
  b2.vy = 0;
  b2.scaleX = 1.04;
  b2.scaleY = 0.96;
  b2.rot = -0.3;
  b2.trail.length = 0;
  b2.dropped = false;

  b0.x = rx - radius * 0.72;
  b0.y = handY - bob - radius * 0.96;
  b0.vx = 0;
  b0.vy = 0;
  b0.scaleX = 1.03;
  b0.scaleY = 0.97;
  b0.rot = 0.2;
  b0.trail.length = 0;
  b0.dropped = false;

  b1.x = rx + radius * 0.78;
  b1.y = handY - bob - radius * 1.24;
  b1.vx = 0;
  b1.vy = 0;
  b1.scaleX = 1.0;
  b1.scaleY = 1.0;
  b1.rot = 0.7;
  b1.trail.length = 0;
  b1.dropped = false;
}

function addPuff(x, y, color, count = 6) {
  const s = sim.scale;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * (0.1 + Math.random() * 0.8);
    const spd = (55 + Math.random() * 120) * s;
    sim.puffs.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.5,
      r: (3 + Math.random() * 6) * s,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.35,
      color,
    });
  }
}

// Compute exact figure-8 cascade parabola coordinates for normalized flight phase u in [0, 1]
function cascadeArcPoint(fromRight, u, layout) {
  const { cx, handY, handSpan, s } = layout;
  const x0 = fromRight ? cx + handSpan : cx - handSpan;
  const x1 = fromRight ? cx - handSpan : cx + handSpan;
  const h = ARC_HEIGHT * s;
  const x = lerp(x0, x1, u);
  const y = handY - 22 * s - 4 * h * u * (1 - u);
  // Derivative for velocity-aligned squash/stretch
  const vx = (x1 - x0) / BEAT_DURATION;
  const vy = (-4 * h * (1 - 2 * u)) / BEAT_DURATION;
  return { x, y, vx, vy };
}

function triggerScramble() {
  if (sim.mode === 'scramble') return;
  sim.mode = 'scramble';
  sim.modeTime = 0;
  sim.puffs.length = 0;

  const layout = getLayout();
  const { cx, handY, floorY, handSpan, radius, s } = layout;

  // Dramatic staggered drop setup:
  // Ball 2 (marigold) slips past right hand and rolls hard off to the right!
  const b2 = sim.balls[2];
  b2.x = cx + handSpan * 0.92;
  b2.y = handY - 38 * s;
  b2.vx = 250 * s;
  b2.vy = 290 * s;
  b2.bounced = false;
  b2.dropped = true;
  b2.trail.length = 0;

  const b0 = sim.balls[0];
  b0.x = cx - handSpan * 0.56;
  b0.y = handY - 110 * s;
  b0.vx = -220 * s;
  b0.vy = 195 * s;
  b0.bounced = false;
  b0.dropped = true;
  b0.trail.length = 0;

  const b1 = sim.balls[1];
  b1.x = cx + handSpan * 0.08;
  b1.y = handY - 190 * s;
  b1.vx = 48 * s;
  b1.vy = -55 * s;
  b1.bounced = false;
  b1.dropped = false;
  b1.trail.length = 0;

  addPuff(cx + handSpan * 0.9, floorY, 'rgba(232,170,42,0.55)', 6);
}

function startCascade() {
  sim.mode = 'cascade';
  sim.modeTime = 0;
  sim.catches = 0;
  sim.lastClickAt = performance.now();
  sim.rightPulse = 1;
  sim.leftPulse = 0.5;
  sim.puffs.length = 0;
  for (const b of sim.balls) {
    b.trail.length = 0;
    b.dropped = false;
    b.bounced = false;
  }
}

function handleStageAction() {
  if (sim.mode === 'held') {
    startCascade();
  } else if (sim.mode === 'cascade') {
    // Player caught on rhythm! Extend drop deadline, pulse catch hand, increment streak.
    sim.catches += 1;
    sim.lastClickAt = performance.now();
    if (sim.catchSide === 'right') {
      sim.rightPulse = 1;
      sim.catchSide = 'left';
    } else {
      sim.leftPulse = 1;
      sim.catchSide = 'right';
    }
    const { cx, handY, handSpan } = getLayout();
    const px = sim.catchSide === 'left' ? cx + handSpan : cx - handSpan;
    addPuff(px, handY - 18 * sim.scale, 'rgba(220,169,91,0.5)', 5);
  } else {
    // Collect dropped balls back into held stance
    sim.mode = 'held';
    sim.modeTime = 0;
    sim.puffs.length = 0;
    placeHeldBalls();
  }
}

function updateSimulation(dt) {
  const layout = getLayout();
  const { cx, handY, floorY, handSpan, radius, s } = layout;

  sim.idlePhase += dt;
  sim.pointerOffsetX += (sim.targetOffsetX - sim.pointerOffsetX) * 0.14;
  sim.pointerOffsetY += (sim.targetOffsetY - sim.pointerOffsetY) * 0.14;
  sim.leftPulse = Math.max(0, sim.leftPulse - dt * 2.8);
  sim.rightPulse = Math.max(0, sim.rightPulse - dt * 2.8);

  if (sim.mode === 'held') {
    placeHeldBalls();
  } else if (sim.mode === 'cascade') {
    sim.modeTime += dt;

    // Trigger natural drop & scramble if rhythm click window expires
    if (sim.modeTime > DROP_WINDOW && (performance.now() - sim.lastClickAt) / 1000 > DROP_WINDOW) {
      triggerScramble();
    } else {
      // Three balls widely separated across the cascade parabola (left-up, apex, right-down at t≈1.07s)
      const basePhase = sim.modeTime * 0.42;
      const offsets = [0.71, 0.05, 0.39];

      for (let i = 0; i < 3; i++) {
        const b = sim.balls[i];
        const total = basePhase + offsets[i];
        const u = total % 1;
        const fromRight = i === 1;
        const pos = cascadeArcPoint(fromRight, u, layout);

        b.x = pos.x;
        b.y = pos.y;
        b.vx = pos.vx;
        b.vy = pos.vy;
        b.rot += (fromRight ? -1 : 1) * dt * 4.4;

        // Subtle sporty stretch along flight tangent, plump rounded orb at apex
        const speed = Math.hypot(pos.vx, pos.vy);
        const stretch = clamp(speed / (2200 * s), 0, 0.14);
        b.scaleY = 1 + stretch;
        b.scaleX = 1 / b.scaleY;

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 18) b.trail.shift();
      }

      // Dynamic figure-8 juggling hand motion (scoop inward & flick outward)
      const hBeat = sim.modeTime * Math.PI * 2.2;
      sim.leftHand.x = cx - handSpan - Math.sin(hBeat) * 28 * s;
      sim.leftHand.y = handY + Math.cos(hBeat) * 18 * s;
      sim.leftHand.tilt = -0.14 - Math.sin(hBeat) * 0.16;
      sim.leftHand.open = 1;

      sim.rightHand.x = cx + handSpan + Math.sin(hBeat + Math.PI) * 28 * s;
      sim.rightHand.y = handY + Math.cos(hBeat + Math.PI) * 18 * s;
      sim.rightHand.tilt = 0.14 + Math.sin(hBeat + Math.PI) * 0.16;
      sim.rightHand.open = 1;
    }
  } else if (sim.mode === 'scramble') {
    sim.modeTime += dt;
    const gravity = 1120 * s;

    for (const b of sim.balls) {
      b.vy += gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y + radius > floorY) {
        b.y = floorY - radius;
        if (Math.abs(b.vy) > 95 * s) {
          b.vy = -b.vy * 0.52;
          b.vx *= 0.88;
          b.bounced = true;
          b.scaleX = 1.32;
          b.scaleY = 0.72;
          addPuff(b.x, floorY, 'rgba(218, 198, 168, 0.42)', 5);
        } else {
          b.vy = 0;
          b.vx *= 0.992;
          b.scaleX = lerp(b.scaleX, 1.0, 0.18);
          b.scaleY = lerp(b.scaleY, 1.0, 0.18);
        }
        b.rot += (b.vx / Math.max(radius, 1)) * dt;
      } else {
        b.scaleX = lerp(b.scaleX, 0.92, 0.15);
        b.scaleY = lerp(b.scaleY, 1.09, 0.15);
        b.rot += dt * (b.vx > 0 ? 5.2 : -5.2);
      }

      // Keep rolling balls visible inside stage frame with gentle bounce near edge
      const margin = radius + 48 * s;
      if (b.x > sim.width - margin) {
        b.x = sim.width - margin;
        b.vx = -Math.abs(b.vx) * 0.42;
      } else if (b.x < margin) {
        b.x = margin;
        b.vx = Math.abs(b.vx) * 0.42;
      }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 22) b.trail.shift();
    }

    // Hands scramble wide in reactive reach above the rolling floor balls
    const lunge = clamp(sim.modeTime * 4.2, 0, 1);
    sim.leftHand.x = lerp(cx - handSpan, cx - handSpan * 1.15, lunge);
    sim.leftHand.y = lerp(handY, floorY - 122 * s, lunge);
    sim.leftHand.tilt = lerp(-0.1, -0.45, lunge);

    sim.rightHand.x = lerp(cx + handSpan, cx + handSpan * 1.12, lunge);
    sim.rightHand.y = lerp(handY, floorY - 142 * s, lunge);
    sim.rightHand.tilt = lerp(0.1, 0.52, lunge);
  }

  // Update chalk dust puffs
  for (let i = sim.puffs.length - 1; i >= 0; i--) {
    const p = sim.puffs[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    if (p.life >= p.maxLife) sim.puffs.splice(i, 1);
  }

  // Telemetry DOM
  if (sim.mode === 'held') {
    stateLabel.textContent = 'Held';
    stateLabel.classList.remove('alert');
    airborneLabel.textContent = '0 / 3';
    hintLabel.textContent = 'Click stage to launch the three-ball cascade';
    beatDots.forEach((d, i) => {
      d.classList.toggle('active', i === 0);
      d.classList.remove('dropped');
    });
  } else if (sim.mode === 'cascade') {
    stateLabel.textContent = 'Cascade';
    stateLabel.classList.remove('alert');
    airborneLabel.textContent = '3 / 3';
    hintLabel.textContent = 'Click on the brass beat ring to catch & rethrow';
    const activeBeat = Math.floor(sim.modeTime * 2.2) % 3;
    beatDots.forEach((d, i) => {
      d.classList.toggle('active', i === activeBeat);
      d.classList.remove('dropped');
    });
  } else {
    stateLabel.textContent = 'Scramble';
    stateLabel.classList.add('alert');
    airborneLabel.textContent = '1 / 3';
    hintLabel.textContent = 'Missed rhythm · Click stage to collect and reset';
    beatDots.forEach((d) => {
      d.classList.remove('active');
      d.classList.add('dropped');
    });
  }
  catchesLabel.textContent = String(sim.catches).padStart(2, '0');
}

function drawStageBackground(layout) {
  const { width, height } = sim;
  const { cx, floorY, handSpan, s } = layout;

  // Theatrical cyclorama radial backdrop
  const bg = ctx.createRadialGradient(cx, height * 0.36, 30 * s, cx, height * 0.45, Math.max(width, height) * 0.72);
  bg.addColorStop(0, '#322b23');
  bg.addColorStop(0.45, '#1d1915');
  bg.addColorStop(1, '#0e0c0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical stage spotlight shaft
  const spot = ctx.createLinearGradient(cx, 0, cx, floorY);
  spot.addColorStop(0, 'rgba(246, 224, 178, 0.085)');
  spot.addColorStop(1, 'rgba(246, 224, 178, 0.015)');
  ctx.fillStyle = spot;
  ctx.beginPath();
  ctx.moveTo(cx - 190 * s, 0);
  ctx.lineTo(cx + 190 * s, 0);
  ctx.lineTo(cx + 420 * s, floorY);
  ctx.lineTo(cx - 420 * s, floorY);
  ctx.closePath();
  ctx.fill();

  // Warm honed maple stage floor
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, '#3b2e23');
  floorGrad.addColorStop(0.18, '#2b2119');
  floorGrad.addColorStop(1, '#16110d');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);

  // Subtle wood floor plank horizon rule & brass front trim
  ctx.strokeStyle = 'rgba(220, 169, 91, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, floorY + 0.5);
  ctx.lineTo(width, floorY + 0.5);
  ctx.stroke();

  // Floor stage perspective plank seams
  ctx.strokeStyle = 'rgba(18, 12, 8, 0.42)';
  ctx.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 95 * s, floorY);
    ctx.lineTo(cx + i * 165 * s, height);
    ctx.stroke();
  }

  // Subtle stage measurement ticks showing ideal cascade width
  ctx.strokeStyle = 'rgba(220, 169, 91, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - handSpan, floorY - 10 * s);
  ctx.lineTo(cx - handSpan, floorY + 10 * s);
  ctx.moveTo(cx + handSpan, floorY - 10 * s);
  ctx.lineTo(cx + handSpan, floorY + 10 * s);
  ctx.stroke();
}

function drawParabolaGuides(layout) {
  const { cx, handY, handSpan, s } = layout;
  const h = ARC_HEIGHT * s;
  const alpha = sim.mode === 'held' ? 0.24 : sim.mode === 'cascade' ? 0.42 : 0.12;

  ctx.save();
  ctx.strokeStyle = `rgba(220, 169, 91, ${alpha})`;
  ctx.lineWidth = sim.mode === 'cascade' ? 1.6 : 1.1;
  ctx.setLineDash([6 * s, 8 * s]);

  // Crossing figure-8 twin parabola guide arcs
  ctx.beginPath();
  ctx.moveTo(cx - handSpan, handY - 22 * s);
  ctx.quadraticCurveTo(cx, handY - 22 * s - h * 2, cx + handSpan, handY - 22 * s);
  ctx.stroke();

  // Subtle inner crossing harmonic arc
  ctx.strokeStyle = `rgba(244, 239, 230, ${alpha * 0.48})`;
  ctx.setLineDash([3 * s, 9 * s]);
  ctx.beginPath();
  ctx.moveTo(cx - handSpan, handY - 22 * s);
  ctx.quadraticCurveTo(cx, handY - 22 * s - h * 1.48, cx + handSpan, handY - 22 * s);
  ctx.stroke();
  ctx.setLineDash([]);

  // Apex tick mark
  if (sim.mode !== 'scramble') {
    const apexY = handY - 22 * s - h;
    ctx.strokeStyle = `rgba(220, 169, 91, ${alpha * 0.9})`;
    ctx.beginPath();
    ctx.moveTo(cx - 18 * s, apexY);
    ctx.lineTo(cx + 18 * s, apexY);
    ctx.stroke();
    ctx.fillStyle = `rgba(220, 169, 91, ${alpha * 1.25})`;
    ctx.font = `600 ${Math.round(9.5 * s)}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('APEX', cx, apexY - 8 * s);
  }
  ctx.restore();
}

function drawBeatRing(x, y, pulse, active, s) {
  if (!active && pulse < 0.05) return;
  const r = lerp(52 * s, 30 * s, (Math.sin(sim.modeTime * 5.2) + 1) * 0.5) + pulse * 24 * s;
  ctx.save();
  ctx.strokeStyle = active ? 'rgba(220, 169, 91, 0.72)' : `rgba(220, 169, 91, ${pulse * 0.6})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHand(hand, isLeft, s) {
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(hand.tilt);

  const dir = isLeft ? 1 : -1;

  // Subtle drop shadow cast downward
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 28 * s, 46 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Connected wrist & tailored charcoal sleeve cuff extending smoothly outward
  ctx.fillStyle = '#25211e';
  ctx.strokeStyle = 'rgba(220, 169, 91, 0.52)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (isLeft) {
    ctx.roundRect(-84 * s, -4 * s, 48 * s, 26 * s, [5 * s, 2 * s, 2 * s, 5 * s]);
  } else {
    ctx.roundRect(36 * s, -4 * s, 48 * s, 26 * s, [2 * s, 5 * s, 5 * s, 2 * s]);
  }
  ctx.fill();
  ctx.stroke();

  // Subtle brass cuff button
  ctx.fillStyle = '#dca95b';
  ctx.beginPath();
  ctx.arc(isLeft ? -50 * s : 50 * s, 9 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();

  // Articulated cupped juggling glove palm connected cleanly to cuff
  ctx.fillStyle = '#eadec9';
  ctx.strokeStyle = '#9c8669';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-dir * 42 * s, 0 * s);
  ctx.lineTo(-dir * 42 * s, 18 * s);
  ctx.quadraticCurveTo(-dir * 12 * s, 28 * s, dir * 28 * s, 20 * s);
  ctx.quadraticCurveTo(dir * 54 * s, 12 * s, dir * 58 * s, -12 * s);
  ctx.quadraticCurveTo(dir * 52 * s, -22 * s, dir * 40 * s, -10 * s);
  ctx.quadraticCurveTo(dir * 26 * s, 5 * s, -dir * 4 * s, 4 * s);
  ctx.quadraticCurveTo(-dir * 24 * s, 2 * s, -dir * 42 * s, 0 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner palm crease shading
  ctx.strokeStyle = 'rgba(130, 105, 76, 0.42)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-dir * 26 * s, 11 * s);
  ctx.quadraticCurveTo(dir * 6 * s, 19 * s, dir * 36 * s, 8 * s);
  ctx.stroke();

  ctx.restore();
}

function drawBall(b, layout) {
  const { floorY, radius, s } = layout;

  // Dynamic motion ribbon trail during cascade or scramble
  if (b.trail.length > 2) {
    ctx.save();
    for (let i = 1; i < b.trail.length; i++) {
      const f = i / b.trail.length;
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = f * (sim.mode === 'scramble' ? 0.36 : 0.42);
      ctx.lineWidth = f * radius * (sim.mode === 'scramble' ? 0.48 : 0.65);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
      ctx.lineTo(b.trail[i].x, b.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Contact shadow projected onto maple floor
  const distToFloor = Math.max(0, floorY - (b.y + radius));
  const shadowScale = clamp(1 - distToFloor / (420 * s), 0.25, 1.0);
  ctx.save();
  ctx.fillStyle = `rgba(8, 6, 4, ${0.42 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(b.x, floorY + 2 * s, radius * (0.95 + (1 - shadowScale) * 0.4), radius * 0.26 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Compute squash/stretch orientation angle along velocity when flying fast
  const velAngle = sim.mode === 'cascade' ? Math.atan2(b.vy, b.vx) - Math.PI / 2 : 0;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(velAngle);
  ctx.scale(b.scaleX, b.scaleY);

  // Inner sphere shading (stitched leather juggling ball)
  const g = ctx.createRadialGradient(-radius * 0.34, -radius * 0.36, radius * 0.1, 0, 0, radius);
  g.addColorStop(0, b.light);
  g.addColorStop(0.45, b.color);
  g.addColorStop(1, b.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Rotating panel seams so rolling & spin read unmistakably!
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 0.8, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(b.rot - velAngle);
  ctx.strokeStyle = b.seam;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.48, radius, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-radius, 0);
  ctx.quadraticCurveTo(0, radius * 0.35, radius, 0);
  ctx.stroke();
  ctx.restore();

  // Crisp studio specular crescent
  ctx.fillStyle = 'rgba(255, 250, 240, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.32, -radius * 0.36, radius * 0.24, radius * 0.14, -0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPuffs() {
  for (const p of sim.puffs) {
    const a = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = a * 0.7;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 + (1 - a) * 0.8), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawScrambleCallout(layout) {
  if (sim.mode !== 'scramble') return;
  const { cx, floorY, s } = layout;
  ctx.save();
  ctx.fillStyle = 'rgba(228, 90, 61, 0.9)';
  ctx.font = `700 ${Math.round(12 * s)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('DROP · SCRAMBLE TO RECOVER', cx, floorY - 24 * s);
  ctx.restore();
}

function render() {
  const layout = getLayout();
  drawStageBackground(layout);
  drawParabolaGuides(layout);

  // Beat ring around catching hand during cascade
  if (sim.mode === 'cascade') {
    const rightActive = sim.catchSide === 'right';
    drawBeatRing(sim.rightHand.x, sim.rightHand.y - 16 * layout.s, sim.rightPulse, rightActive, layout.s);
    drawBeatRing(sim.leftHand.x, sim.leftHand.y - 16 * layout.s, sim.leftPulse, !rightActive, layout.s);
  }

  drawPuffs();

  // Balls sit cleanly inside or arcing above hands
  for (const b of sim.balls) {
    drawBall(b, layout);
  }

  drawHand(sim.leftHand, true, layout.s);
  drawHand(sim.rightHand, false, layout.s);
  drawScrambleCallout(layout);
}

function tick(_, dtMs) {
  const dt = Math.min(dtMs || 16.67, 45) / 1000;
  updateSimulation(REDUCED && sim.mode === 'held' ? 0 : dt);
  render();
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
  const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
  sim.targetOffsetX = clamp(nx * 240, -140, 140);
  sim.targetOffsetY = clamp(ny * 80, -35, 35);
});

stage.addEventListener('click', (e) => {
  if (e.target === resetBtn || resetBtn.contains(e.target)) return;
  handleStageAction();
});

stage.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    handleStageAction();
  }
});

resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  sim.mode = 'held';
  sim.modeTime = 0;
  sim.catches = 0;
  sim.puffs.length = 0;
  placeHeldBalls();
});

window.addEventListener('resize', resize);

resize();
placeHeldBalls();
render();
gsap.ticker.add(tick);
