const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const sendBtn = document.getElementById('send-btn');
const resetBtn = document.getElementById('reset-btn');
const moveNum = document.getElementById('move-num');
const statusText = document.getElementById('status-text');
const pips = Array.from(document.querySelectorAll('#pips .pip'));

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CONFIG = {
  dprCap: 1.5,
  reachRadiusRatio: 0.24,
  chalkCount: 72,
  climbDuration: 2.02, // full route sequence duration when clicking Climb Route
  moveDuration: 0.38,
};

let width = 1280;
let height = 720;
let dpr = 1;
let wallLeft = 360;
let matTop = 634;

// Offscreen static plywood wall texture cache for crisp 60fps rendering
const wallCache = document.createElement('canvas');
const wallCtx = wallCache.getContext('2d');

// Pre-baked soft radial chalk puff sprite (no per-frame gradient allocation)
const chalkSprite = document.createElement('canvas');
chalkSprite.width = 96;
chalkSprite.height = 96;
const chCtx = chalkSprite.getContext('2d');
const chGrad = chCtx.createRadialGradient(48, 48, 4, 48, 48, 46);
chGrad.addColorStop(0, 'rgba(255, 253, 248, 0.72)');
chGrad.addColorStop(0.42, 'rgba(248, 245, 238, 0.34)');
chGrad.addColorStop(1, 'rgba(248, 245, 238, 0)');
chCtx.fillStyle = chGrad;
chCtx.beginPath();
chCtx.arc(48, 48, 46, 0, Math.PI * 2);
chCtx.fill();

// Route holds in normalized viewport coordinates (x inside [0.38..0.94], y inside [0.13..0.82])
const routeHolds = [
  { id: 1, nx: 0.52, ny: 0.67, rx: 28, ry: 17, rot: -0.18, type: 'start', label: 'START', footL: [0.475, 0.84], footR: [0.565, 0.835], handL: [0.495, 0.67], handR: [0.545, 0.665] },
  { id: 2, nx: 0.635, ny: 0.575, rx: 24, ry: 14, rot: 0.24, type: 'crimp', footL: [0.51, 0.76], footR: [0.625, 0.74], handL: [0.51, 0.67], handR: [0.635, 0.575] },
  { id: 3, nx: 0.525, ny: 0.455, rx: 30, ry: 16, rot: -0.32, type: 'sloper', footL: [0.505, 0.68], footR: [0.635, 0.64], handL: [0.525, 0.455], handR: [0.635, 0.575] },
  { id: 4, nx: 0.71, ny: 0.355, rx: 26, ry: 18, rot: 0.14, type: 'pinch', footL: [0.54, 0.59], footR: [0.645, 0.54], handL: [0.525, 0.455], handR: [0.71, 0.355] },
  { id: 5, nx: 0.605, ny: 0.235, rx: 27, ry: 15, rot: -0.14, type: 'jug', footL: [0.565, 0.45], footR: [0.675, 0.43], handL: [0.605, 0.235], handR: [0.71, 0.355] },
  { id: 6, nx: 0.745, ny: 0.135, rx: 36, ry: 18, rot: 0.04, type: 'top', label: 'TOP', footL: [0.685, 0.365], footR: [0.785, 0.34], handL: [0.715, 0.135], handR: [0.775, 0.135] },
];

// Subtle amber footholds matching route holds
const footChips = [
  [0.475, 0.84], [0.565, 0.835],
  [0.51, 0.76], [0.625, 0.74],
  [0.505, 0.68], [0.635, 0.64],
  [0.54, 0.59], [0.645, 0.54],
  [0.565, 0.45], [0.675, 0.43],
  [0.685, 0.365], [0.785, 0.34],
];

// Off-route distraction holds for rich route-color coding
const extraHolds = [
  { nx: 0.42, ny: 0.56, rx: 20, ry: 13, rot: 0.4, color: '#456478' },
  { nx: 0.43, ny: 0.34, rx: 25, ry: 14, rot: -0.3, color: '#456478' },
  { nx: 0.49, ny: 0.21, rx: 19, ry: 13, rot: 0.2, color: '#456478' },
  { nx: 0.79, ny: 0.68, rx: 24, ry: 15, rot: -0.22, color: '#3f726f' },
  { nx: 0.85, ny: 0.52, rx: 21, ry: 13, rot: 0.38, color: '#3f726f' },
  { nx: 0.81, ny: 0.42, rx: 27, ry: 15, rot: -0.1, color: '#3f726f' },
  { nx: 0.90, ny: 0.28, rx: 22, ry: 14, rot: 0.25, color: '#3f726f' },
  { nx: 0.69, ny: 0.78, rx: 18, ry: 11, rot: 0.1, color: '#ad944b' },
  { nx: 0.74, ny: 0.50, rx: 16, ry: 11, rot: -0.4, color: '#ad944b' },
  { nx: 0.87, ny: 0.74, rx: 21, ry: 12, rot: -0.25, color: '#3c4045' },
  { nx: 0.91, ny: 0.62, rx: 19, ry: 11, rot: 0.18, color: '#3c4045' },
  { nx: 0.56, ny: 0.35, rx: 15, ry: 10, rot: 0.45, color: '#3c4045' },
  { nx: 0.86, ny: 0.17, rx: 20, ry: 12, rot: -0.16, color: '#ad944b' },
];

// Ambient floating dust motes in skylight beams
const motes = Array.from({ length: 34 }, (_, i) => ({
  x: 0.34 + ((i * 37) % 62) / 100,
  y: ((i * 53) % 88) / 100,
  r: 1 + (i % 3) * 0.6,
  vy: 0.008 + (i % 5) * 0.003,
  phase: i * 1.3,
}));

// Chalk puff particle pool
const chalk = Array.from({ length: CONFIG.chalkCount }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 6,
  maxR: 34,
  life: 0,
  maxLife: 1,
}));

let currentIndex = 0; // 0..5 (routeHolds index)
let autoClimbing = false;
let autoClock = 0;
let hoveredHold = null;
let elapsed = 0;
let lastTs = performance.now();

// Climber joint targets & animated state (normalized coords -> pixel space during draw)
const climber = {
  handL: [0.495, 0.725],
  handR: [0.54, 0.715],
  footL: [0.46, 0.835],
  footR: [0.57, 0.845],
  hip: [0.515, 0.81],
  targetHandL: [0.495, 0.725],
  targetHandR: [0.54, 0.715],
  targetFootL: [0.46, 0.835],
  targetFootR: [0.57, 0.845],
  swingOffsetX: 0,
  swingOffsetY: 0,
  slipTimer: 0,
  slipHold: null,
  status: 'At Start',
};

function px(nx) {
  return nx * width;
}
function py(ny) {
  return ny * height;
}

function buildWallCache() {
  wallCache.width = Math.round(width * dpr);
  wallCache.height = Math.round(height * dpr);
  wallCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Dark charcoal left gym margin (receded depth wall behind copy)
  wallCtx.fillStyle = '#171c20';
  wallCtx.fillRect(0, 0, width, height);

  // Subtle architectural framing beam between left wall & boulder volume
  const shadowGrad = wallCtx.createLinearGradient(wallLeft - 34, 0, wallLeft, 0);
  shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
  shadowGrad.addColorStop(1, 'rgba(0,0,0,0.48)');
  wallCtx.fillStyle = shadowGrad;
  wallCtx.fillRect(wallLeft - 34, 0, 34, matTop);

  // Faceted plywood bouldering panels
  const panels = [
    { pts: [[wallLeft, 0], [width * 0.57, 0], [width * 0.53, matTop], [wallLeft + 26, matTop]], base: '#cfb185', dark: '#bfa072' },
    { pts: [[width * 0.57, 0], [width * 0.81, 0], [width * 0.77, matTop], [width * 0.53, matTop]], base: '#c5a474', dark: '#b59261' },
    { pts: [[width * 0.81, 0], [width, 0], [width, matTop], [width * 0.77, matTop]], base: '#b89668', dark: '#a68355' },
  ];

  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    wallCtx.save();
    wallCtx.beginPath();
    wallCtx.moveTo(p.pts[0][0], p.pts[0][1]);
    for (let j = 1; j < p.pts.length; j++) wallCtx.lineTo(p.pts[j][0], p.pts[j][1]);
    wallCtx.closePath();
    const g = wallCtx.createLinearGradient(p.pts[0][0], 0, p.pts[2][0], matTop);
    g.addColorStop(0, p.base);
    g.addColorStop(1, p.dark);
    wallCtx.fillStyle = g;
    wallCtx.fill();
    wallCtx.clip();

    // Subtle vertical birch wood grain lines
    wallCtx.strokeStyle = 'rgba(92, 62, 30, 0.08)';
    wallCtx.lineWidth = 1;
    for (let gx = p.pts[0][0] - 40; gx < p.pts[1][0] + 40; gx += 12) {
      wallCtx.beginPath();
      wallCtx.moveTo(gx, 0);
      wallCtx.bezierCurveTo(gx + ((gx % 3) - 1) * 8, matTop * 0.35, gx - 5, matTop * 0.7, gx - 24, matTop);
      wallCtx.stroke();
    }

    // Horizontal plywood seam grooves
    wallCtx.strokeStyle = 'rgba(66, 44, 22, 0.24)';
    wallCtx.lineWidth = 1.6;
    for (const sy of [height * 0.28, height * 0.57]) {
      wallCtx.beginPath();
      wallCtx.moveTo(wallLeft, sy);
      wallCtx.lineTo(width, sy);
      wallCtx.stroke();
    }
    wallCtx.restore();

    // Dark recessed diagonal bevel seam
    wallCtx.strokeStyle = 'rgba(54, 36, 18, 0.36)';
    wallCtx.lineWidth = 2.2;
    wallCtx.beginPath();
    wallCtx.moveTo(p.pts[0][0], p.pts[0][1]);
    wallCtx.lineTo(p.pts[3][0], p.pts[3][1]);
    wallCtx.stroke();
  }

  // Faceted top-out volume lip across the upper wall
  wallCtx.fillStyle = '#332d28';
  wallCtx.beginPath();
  wallCtx.moveTo(wallLeft, 0);
  wallCtx.lineTo(width, 0);
  wallCtx.lineTo(width, height * 0.11);
  wallCtx.lineTo(width * 0.74, height * 0.11);
  wallCtx.lineTo(width * 0.61, height * 0.065);
  wallCtx.lineTo(wallLeft, height * 0.065);
  wallCtx.closePath();
  wallCtx.fill();

  wallCtx.strokeStyle = 'rgba(255, 232, 200, 0.24)';
  wallCtx.lineWidth = 1.5;
  wallCtx.beginPath();
  wallCtx.moveTo(wallLeft, height * 0.065);
  wallCtx.lineTo(width * 0.61, height * 0.065);
  wallCtx.lineTo(width * 0.74, height * 0.11);
  wallCtx.lineTo(width, height * 0.11);
  wallCtx.stroke();

  // T-nut bolt socket grid drilled cleanly across plywood face
  wallCtx.fillStyle = 'rgba(46, 32, 18, 0.28)';
  const stepX = 56;
  const stepY = 54;
  for (let y = height * 0.14; y < matTop - 20; y += stepY) {
    for (let x = wallLeft + 34; x < width - 20; x += stepX) {
      const tilt = (y / matTop) * 20;
      wallCtx.beginPath();
      wallCtx.arc(x - tilt * 0.4, y, 2.2, 0, Math.PI * 2);
      wallCtx.fill();
    }
  }

  // Soft diagonal gym skylight sunbeams
  wallCtx.save();
  for (let i = 0; i < 2; i++) {
    const bx = width * (0.45 + i * 0.25);
    const beam = wallCtx.createLinearGradient(bx, 0, bx + 120, matTop);
    beam.addColorStop(0, 'rgba(255, 248, 228, 0.14)');
    beam.addColorStop(1, 'rgba(255, 248, 228, 0)');
    wallCtx.fillStyle = beam;
    wallCtx.beginPath();
    wallCtx.moveTo(bx, 0);
    wallCtx.lineTo(bx + 120, 0);
    wallCtx.lineTo(bx + 260, matTop);
    wallCtx.lineTo(bx + 110, matTop);
    wallCtx.closePath();
    wallCtx.fill();
  }
  wallCtx.restore();

  // Heavy padded dark-charcoal crash mat at floor edge
  const mat = wallCtx.createLinearGradient(0, matTop, 0, height);
  mat.addColorStop(0, '#272d32');
  mat.addColorStop(0.25, '#1e2328');
  mat.addColorStop(1, '#14171a');
  wallCtx.fillStyle = mat;
  wallCtx.fillRect(wallLeft - 8, matTop, width - wallLeft + 8, height - matTop);

  // Orange safety trim stripe along mat lip
  wallCtx.fillStyle = '#e85328';
  wallCtx.fillRect(wallLeft - 8, matTop, width - wallLeft + 8, 5);

  // Fallen chalk dust smudges on crash mat
  for (const [cx, cw] of [[0.52, 62], [0.64, 48], [0.76, 56]]) {
    wallCtx.fillStyle = 'rgba(248, 246, 240, 0.11)';
    wallCtx.beginPath();
    wallCtx.ellipse(px(cx), matTop + 34, cw, 11, 0, 0, Math.PI * 2);
    wallCtx.fill();
  }
}

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  wallLeft = Math.max(330, width * 0.31);
  matTop = height * 0.89;
  buildWallCache();
}

function spawnChalkPuff(x, y, count = 16, speed = 85) {
  let spawned = 0;
  for (let i = 0; i < chalk.length && spawned < count; i++) {
    const p = chalk[i];
    if (p.active) continue;
    const a = (spawned / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const spd = speed * (0.55 + Math.random() * 0.9);
    p.active = true;
    p.x = x + Math.cos(a) * 18;
    p.y = y + Math.sin(a) * 10;
    p.vx = Math.cos(a) * spd;
    p.vy = Math.sin(a) * spd * 0.65 - 12;
    p.r = 9 + Math.random() * 7;
    p.maxR = 30 + Math.random() * 18;
    p.life = 0;
    p.maxLife = 0.85 + Math.random() * 0.65;
    spawned++;
  }
}

function updateUi() {
  moveNum.textContent = `${currentIndex + 1} / ${routeHolds.length}`;
  statusText.textContent = climber.status;
  if (climber.slipTimer > 0) statusText.className = 'slip';
  else if (currentIndex === routeHolds.length - 1) statusText.className = 'top';
  else statusText.className = '';

  pips.forEach((pip, i) => {
    pip.className = 'pip';
    if (i <= currentIndex) pip.classList.add('done');
    else if (i === currentIndex + 1) pip.classList.add('next');
  });
}

function goToHold(idx, boostSwing = false) {
  currentIndex = Math.max(0, Math.min(routeHolds.length - 1, idx));
  const h = routeHolds[currentIndex];
  climber.targetHandL = [...h.handL];
  climber.targetHandR = [...h.handR];
  climber.targetFootL = [...h.footL];
  climber.targetFootR = [...h.footR];
  climber.slipTimer = 0;
  climber.slipHold = null;

  if (boostSwing) {
    // Dramatic diagonal barndoor swing impulse mid-wall
    climber.swingOffsetX = h.nx > 0.62 ? -34 : 30;
    climber.swingOffsetY = 22;
  } else {
    climber.swingOffsetX = (idx % 2 === 0 ? -1 : 1) * 14;
    climber.swingOffsetY = 10;
  }

  spawnChalkPuff(px(h.nx), py(h.ny), boostSwing ? 24 : 16, boostSwing ? 125 : 85);

  if (currentIndex === 0) climber.status = 'At Start';
  else if (currentIndex === routeHolds.length - 1) {
    climber.status = 'Topped · V4';
    spawnChalkPuff(px(h.nx - 0.03), py(h.ny), 20, 110);
    spawnChalkPuff(px(h.nx + 0.03), py(h.ny), 20, 110);
  } else if (boostSwing || currentIndex === 3) {
    climber.status = 'Dynamic Swing';
  } else {
    climber.status = 'Climbing';
  }
  updateUi();
}

function triggerSlip(hold) {
  climber.slipHold = hold;
  climber.slipTimer = 0.72;
  climber.swingOffsetX = -26;
  climber.swingOffsetY = 30;
  climber.status = 'Slip · Bad Reach';
  spawnChalkPuff(px(hold.nx), py(hold.ny), 22, 110);
  updateUi();
}

function resetClimb() {
  autoClimbing = false;
  autoClock = 0;
  currentIndex = 0;
  const h = routeHolds[0];
  climber.handL = [...h.handL];
  climber.handR = [...h.handR];
  climber.footL = [...h.footL];
  climber.footR = [...h.footR];
  climber.targetHandL = [...h.handL];
  climber.targetHandR = [...h.handR];
  climber.targetFootL = [...h.footL];
  climber.targetFootR = [...h.footR];
  climber.hip = [(h.footL[0] + h.footR[0]) * 0.5, h.footL[1] - 0.085];
  climber.swingOffsetX = 0;
  climber.swingOffsetY = 0;
  climber.slipTimer = 0;
  climber.slipHold = null;
  climber.status = 'At Start';
  for (let i = 0; i < chalk.length; i++) chalk[i].active = false;
  updateUi();
}

function stepAutoClimb(dt) {
  if (!autoClimbing) return;
  autoClock += dt;

  // Timed choreographed sequence so:
  // ~0ms: start holds (#0)
  // ~1100ms: dynamic mid-wall swing onto Hold #4 (#3) with big chalk puff!
  // ~2150ms: topping out on Hold #6 (#5) matched on lip!
  if (autoClock > 0.25 && currentIndex < 1) goToHold(1, false);
  if (autoClock > 0.62 && currentIndex < 2) goToHold(2, false);
  if (autoClock > 0.94 && currentIndex < 3) goToHold(3, true);
  if (autoClock > 1.48 && currentIndex < 4) goToHold(4, false);
  if (autoClock > 1.82 && currentIndex < 5) {
    goToHold(5, false);
    autoClimbing = false;
  }
}

function stepPhysics(dt) {
  elapsed += dt;
  stepAutoClimb(dt);

  const lerpSpeed = reducedMotion ? 18 : 11.5;
  const k = 1 - Math.exp(-dt * lerpSpeed);

  // Smoothly swing limbs toward active targets
  for (let i = 0; i < 2; i++) {
    climber.handL[i] += (climber.targetHandL[i] - climber.handL[i]) * k;
    climber.handR[i] += (climber.targetHandR[i] - climber.handR[i]) * k;
    climber.footL[i] += (climber.targetFootL[i] - climber.footL[i]) * k;
    climber.footR[i] += (climber.targetFootR[i] - climber.footR[i]) * k;
  }

  // Slight momentary override when reaching & slipping off a bad hold
  if (climber.slipTimer > 0) {
    climber.slipTimer -= dt;
    if (climber.slipTimer <= 0) {
      climber.slipHold = null;
      climber.status = currentIndex === 0 ? 'At Start' : 'Recovering';
      updateUi();
    }
  }

  // Spring back pendulum swing offset
  const damp = Math.exp(-dt * 4.5);
  climber.swingOffsetX *= damp;
  climber.swingOffsetY *= damp;

  const avgHandX = (climber.handL[0] + climber.handR[0]) * 0.5;
  const avgHandY = (climber.handL[1] + climber.handR[1]) * 0.5;
  const avgFootY = (climber.footL[1] + climber.footR[1]) * 0.5;
  const targetHipX = avgHandX + climber.swingOffsetX / width;
  const targetHipY = avgHandY + (avgFootY - avgHandY) * 0.52 + climber.swingOffsetY / height;
  climber.hip[0] += (targetHipX - climber.hip[0]) * k;
  climber.hip[1] += (targetHipY - climber.hip[1]) * k;

  // Chalk particles expand & settle downward
  for (let i = 0; i < chalk.length; i++) {
    const p = chalk[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    p.vx *= Math.exp(-dt * 3.1);
    p.vy *= Math.exp(-dt * 2.4);
    p.vy += 22 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += (p.maxR - p.r) * dt * 2.2;
  }

  // Ambient dust motes drifting downward in skylight beams
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    m.y += m.vy * dt;
    if (m.y > 0.89) m.y = 0.05;
  }
}

function drawHold(h, isRoute, index = -1) {
  const x = px(h.nx);
  const y = py(h.ny);
  const color = isRoute ? '#e85328' : h.color;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(h.rot);

  // Crisp wall contact drop shadow
  ctx.fillStyle = 'rgba(32, 20, 10, 0.34)';
  ctx.beginPath();
  ctx.ellipse(4, 6, h.rx, h.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted polyurethane hold body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, h.rx, h.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle top bevel highlight
  ctx.fillStyle = isRoute ? 'rgba(255, 224, 204, 0.28)' : 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.ellipse(-2, -h.ry * 0.26, h.rx * 0.72, h.ry * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // White chalk smudge along top grip edge on active route holds
  if (isRoute && index <= currentIndex + 1) {
    ctx.fillStyle = 'rgba(248, 246, 240, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, -h.ry * 0.42, h.rx * 0.56, h.ry * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hex bolt socket center
  ctx.fillStyle = 'rgba(22, 18, 16, 0.45)';
  ctx.beginPath();
  ctx.arc(0, 2, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Tape stripes for START / TOP holds
  if (isRoute && h.type === 'start') {
    ctx.save();
    ctx.strokeStyle = '#f8f2e4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 36, y + 18);
    ctx.lineTo(x - 16, y + 22);
    ctx.moveTo(x - 36, y + 26);
    ctx.lineTo(x - 16, y + 30);
    ctx.stroke();
    ctx.restore();
  }
  if (isRoute && h.type === 'top') {
    ctx.save();
    ctx.fillStyle = '#f8f2e4';
    ctx.font = '700 10px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TOP', x, y - h.ry - 9);
    ctx.restore();
  }

  // Next hold subtle pulsing reach halo
  if (isRoute && index === currentIndex + 1 && !autoClimbing) {
    const pulse = 0.5 + Math.sin(elapsed * 4.5) * 0.5;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 246, 232, ${(0.45 + pulse * 0.4).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.ellipse(x, y, h.rx + 10 + pulse * 4, h.ry + 10 + pulse * 4, h.rot, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Hover ring feedback
  if (hoveredHold === h) {
    const reachable = isRoute && index === currentIndex + 1;
    ctx.save();
    ctx.strokeStyle = reachable ? '#fff8ec' : '#ff6b4a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y, h.rx + 12, h.ry + 12, h.rot, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle sequence number dot on route holds
  if (isRoute) {
    ctx.save();
    ctx.fillStyle = index <= currentIndex ? '#e85328' : '#1b2024';
    ctx.strokeStyle = '#f6f2e8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x + h.rx + 8, y - h.ry + 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9f0';
    ctx.font = '700 9px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(h.id), x + h.rx + 8, y - h.ry + 2.5);
    ctx.restore();
  }
}

// 2-bone analytic inverse kinematics helper for natural elbow / knee bend
function solveIK(ax, ay, bx, by, len1, len2, bendDir) {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.max(8, Math.min(len1 + len2 - 1, Math.hypot(dx, dy)));
  const a = Math.acos(Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist))));
  const base = Math.atan2(dy, dx);
  const jointAngle = base + bendDir * a;
  return {
    jx: ax + Math.cos(jointAngle) * len1,
    jy: ay + Math.sin(jointAngle) * len1,
  };
}

function drawLimb(ax, ay, jx, jy, bx, by, w1, w2, color) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Shadow backing
  ctx.strokeStyle = 'rgba(24, 16, 10, 0.25)';
  ctx.lineWidth = w1 + 3;
  ctx.beginPath();
  ctx.moveTo(ax + 4, ay + 5);
  ctx.lineTo(jx + 4, jy + 5);
  ctx.lineTo(bx + 4, by + 5);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = w1;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(jx, jy);
  ctx.stroke();

  ctx.lineWidth = w2;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

function drawClimber() {
  const hipX = px(climber.hip[0]);
  const hipY = py(climber.hip[1]);
  const handLX = px(climber.handL[0]);
  const handLY = py(climber.handL[1]);
  const handRX = px(climber.slipHold ? climber.slipHold.nx : climber.handR[0]);
  const handRY = py(climber.slipHold ? climber.slipHold.ny + (1 - climber.slipTimer / 0.72) * 0.08 : climber.handR[1]);
  const footLX = px(climber.footL[0]);
  const footLY = py(climber.footL[1]);
  const footRX = px(climber.footR[0]);
  const footRY = py(climber.footR[1]);

  // Torso slightly leans toward upper active hand
  const shoulderCenterX = hipX * 0.55 + ((handLX + handRX) * 0.5) * 0.45;
  const shoulderCenterY = hipY - 58;
  const shLX = shoulderCenterX - 16;
  const shLY = shoulderCenterY + 2;
  const shRX = shoulderCenterX + 16;
  const shRY = shoulderCenterY - 2;

  // Compute natural splayed bouldering joint angles
  const legL = solveIK(hipX - 10, hipY, footLX, footLY, 44, 42, 1);
  const legR = solveIK(hipX + 10, hipY, footRX, footRY, 44, 42, -1);
  const armL = solveIK(shLX, shLY, handLX, handLY, 38, 36, -1);
  const armR = solveIK(shRX, shRY, handRX, handRY, 38, 36, 1);

  // Subtle dashed reach arc connecting climber's center to next amber hold during swing
  if (currentIndex === 3 && autoClimbing) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 245, 224, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(px(routeHolds[1].nx), py(routeHolds[1].ny));
    ctx.quadraticCurveTo(hipX - 18, hipY - 30, handRX, handRY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Soft shadow cast onto plywood behind entire torso
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 18, 10, 0.2)';
  ctx.lineWidth = 28;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX + 7, hipY + 7);
  ctx.lineTo(shoulderCenterX + 7, shoulderCenterY + 7);
  ctx.stroke();
  ctx.restore();

  // Legs (olive-charcoal climbing pants)
  drawLimb(hipX - 10, hipY, legL.jx, legL.jy, footLX, footLY, 15, 11.5, '#343f3a');
  drawLimb(hipX + 10, hipY, legR.jx, legR.jy, footRX, footRY, 15, 11.5, '#2b3531');

  // Climbing shoes
  for (const [fx, fy] of [[footLX, footLY], [footRX, footRY]]) {
    ctx.fillStyle = '#1d2226';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 2, 10, 5.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e85328';
    ctx.beginPath();
    ctx.ellipse(fx + 3, fy + 1, 4, 2.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms (warm skin tone + chalked forearms)
  drawLimb(shLX, shLY, armL.jx, armL.jy, handLX, handLY, 11, 8.5, '#d9a482');
  drawLimb(shRX, shRY, armR.jx, armR.jy, handRX, handRY, 11, 8.5, '#cf9776');

  // Chalked hands
  for (const [hx, hy] of [[handLX, handLY], [handRX, handRY]]) {
    ctx.fillStyle = '#f5f2eb';
    ctx.beginPath();
    ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dangling chalk bag swaying from waist belt
  const bagX = hipX - climber.swingOffsetX * 0.25;
  const bagY = hipY + 14;
  ctx.fillStyle = '#1b2024';
  ctx.beginPath();
  ctx.roundRect(bagX - 9, bagY - 8, 18, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#e85328';
  ctx.fillRect(bagX - 9, bagY - 5, 18, 4);
  ctx.fillStyle = '#f5f2eb';
  ctx.beginPath();
  ctx.ellipse(bagX, bagY - 8, 7, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso (athletic tapered back/tank silhouette instead of a rigid rounded bar)
  const dirX = shoulderCenterX - hipX;
  const dirY = shoulderCenterY - hipY;
  const len = Math.max(1, Math.hypot(dirX, dirY));
  const nx = -dirY / len;
  const ny = dirX / len;

  ctx.save();
  ctx.fillStyle = '#f4efe4';
  ctx.beginPath();
  ctx.moveTo(hipX - nx * 11, hipY - ny * 11);
  ctx.lineTo(shoulderCenterX - nx * 19, shoulderCenterY - ny * 19);
  ctx.quadraticCurveTo(shoulderCenterX, shoulderCenterY - 8, shoulderCenterX + nx * 19, shoulderCenterY + ny * 19);
  ctx.lineTo(hipX + nx * 11, hipY + ny * 11);
  ctx.closePath();
  ctx.fill();

  // Subtle side lighting contour along tank right edge
  ctx.fillStyle = 'rgba(130, 112, 92, 0.18)';
  ctx.beginPath();
  ctx.moveTo(hipX + nx * 3, hipY + ny * 3);
  ctx.lineTo(shoulderCenterX + nx * 8, shoulderCenterY + ny * 8);
  ctx.lineTo(shoulderCenterX + nx * 19, shoulderCenterY + ny * 19);
  ctx.lineTo(hipX + nx * 11, hipY + ny * 11);
  ctx.closePath();
  ctx.fill();

  // Dark waist harness/shorts waistband seam
  ctx.strokeStyle = '#26302c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hipX - nx * 11, hipY - ny * 11);
  ctx.lineTo(hipX + nx * 11, hipY + ny * 11);
  ctx.stroke();
  ctx.restore();

  // Head tracking slightly upward toward next hold
  const headX = shoulderCenterX + (handRX - shoulderCenterX) * 0.08;
  const headY = shoulderCenterY - 19;
  ctx.fillStyle = '#c89270';
  ctx.beginPath();
  ctx.arc(headX, headY, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2420';
  ctx.beginPath();
  ctx.arc(headX - 1.5, headY - 2.5, 11.5, Math.PI * 0.6, Math.PI * 1.95);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(headX - 11, headY + 4, 5.5, 4, 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawChalkAndMotes() {
  // Subtle ambient sunlit dust motes
  ctx.fillStyle = 'rgba(255, 250, 238, 0.28)';
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const mx = px(m.x) + Math.sin(elapsed * 0.9 + m.phase) * 8;
    const my = py(m.y);
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft feathered chalk cloud puffs
  ctx.save();
  for (let i = 0; i < chalk.length; i++) {
    const p = chalk[i];
    if (!p.active) continue;
    const u = p.life / p.maxLife;
    const alpha = Math.sin(Math.min(1, u * 3.8) * Math.PI * 0.5) * (1 - u) * 0.34;
    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    ctx.drawImage(chalkSprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.restore();
}

function drawRouteTrace() {
  // Subtle dotted amber line tracing completed moves
  if (currentIndex < 1) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 83, 40, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.moveTo(px(routeHolds[0].nx), py(routeHolds[0].ny));
  for (let i = 1; i <= currentIndex; i++) {
    ctx.lineTo(px(routeHolds[i].nx), py(routeHolds[i].ny));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  stepPhysics(dt);

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(wallCache, 0, 0, width, height);

  // Faint amber footholds
  for (const [fx, fy] of footChips) {
    ctx.fillStyle = '#cf4d29';
    ctx.beginPath();
    ctx.ellipse(px(fx), py(fy), 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distraction off-route holds
  for (let i = 0; i < extraHolds.length; i++) drawHold(extraHolds[i], false);

  drawRouteTrace();

  // Active amber route holds
  for (let i = 0; i < routeHolds.length; i++) drawHold(routeHolds[i], true, i);

  // Soft chalk clouds behind the climber's face & grip hands so every hand/hold reads sharp
  drawChalkAndMotes();
  drawClimber();

  requestAnimationFrame(frame);
}

function findHoldAt(x, y) {
  for (let i = 0; i < routeHolds.length; i++) {
    const h = routeHolds[i];
    if (Math.hypot(x - px(h.nx), y - py(h.ny)) < Math.max(h.rx, 28) + 12) {
      return { hold: h, isRoute: true, index: i };
    }
  }
  for (let i = 0; i < extraHolds.length; i++) {
    const h = extraHolds[i];
    if (Math.hypot(x - px(h.nx), y - py(h.ny)) < Math.max(h.rx, 22) + 10) {
      return { hold: h, isRoute: false, index: -1 };
    }
  }
  return null;
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const hit = findHoldAt(e.clientX - rect.left, e.clientY - rect.top);
  hoveredHold = hit ? hit.hold : null;
  canvas.style.cursor = hit ? 'pointer' : 'default';
});

canvas.addEventListener('pointerleave', () => {
  hoveredHold = null;
});

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const hit = findHoldAt(e.clientX - rect.left, e.clientY - rect.top);
  if (!hit) return;
  autoClimbing = false;

  if (hit.isRoute && hit.index === currentIndex + 1) {
    goToHold(hit.index, hit.index === 3);
  } else if (hit.isRoute && hit.index <= currentIndex) {
    goToHold(hit.index, false);
  } else {
    // Bad reach or wrong-color hold -> realistic slip off in chalk!
    triggerSlip(hit.hold);
  }
});

sendBtn.addEventListener('click', () => {
  resetClimb();
  autoClimbing = true;
  autoClock = 0;
  climber.status = 'Climbing';
  updateUi();
});

resetBtn.addEventListener('click', resetClimb);

window.addEventListener('resize', layout);

// Initialize immediately on load so frame 0 shows climber poised on start holds
layout();
resetClimb();
requestAnimationFrame((ts) => {
  lastTs = ts;
  frame(ts);
});
