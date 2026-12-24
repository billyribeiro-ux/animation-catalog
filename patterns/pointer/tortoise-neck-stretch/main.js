const stage = document.querySelector('.stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stateLabel = document.getElementById('stateLabel');
const metricLabel = document.getElementById('metricLabel');
const chipDot = document.getElementById('chipDot');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CONFIG = {
  bodySpeed: 22, // geological px/s crawl speed
  napRadius: 175, // pointer within this distance lets tortoise settle into a nap
  napIdleTime: 4.5, // seconds motionless at a far target before drifting off anyway
  maxNeckLen: 176, // full telescope reach in reference px
  baseNeckLen: 36, // relaxed mid-crossing neck length
  sleepNeckLen: 26, // resting head peeking peacefully out from collar while asleep
};

let width = 1280;
let height = 720;
let dpr = 1;
let mapCache = null;

// Waypoints of the scenic atlas route across the page
let waypoints = [];
const footsteps = [];

const tort = {
  x: 410,
  y: 448,
  angle: -0.09,
  neckAngle: -0.08,
  neckLen: CONFIG.baseNeckLen,
  tuck: 0, // 0 standing/walking, 1 tucked asleep
  eyeOpen: 1, // 1 wide awake, 0 closed sleeping arc
  walkPhase: 0.7,
  breathPhase: 0,
  engaged: false,
  pointerX: 960,
  pointerY: 420,
  idleTime: 0,
  mode: 'crossing', // crossing | reaching | napping
  lastStepDist: 0,
  stepSide: 1,
};

const zGlyphs = [];
let zClock = 0;

function computeWaypoints() {
  waypoints = [
    { x: width * 0.08, y: height * 0.72, label: 'I · Gate' },
    { x: width * 0.22, y: height * 0.655, label: 'II · Ridge' },
    { x: width * 0.64, y: height * 0.56, label: 'III · Cairn' },
    { x: width * 0.89, y: height * 0.65, label: 'IV · Spring' },
  ];
}

function seedFootsteps() {
  footsteps.length = 0;
  const count = 13;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const fx = width * 0.11 + (tort.x - width * 0.11 - 24) * t;
    const fy =
      height * 0.71 * (1 - t) +
      tort.y * t +
      Math.sin(t * Math.PI * 1.1) * -14;
    const side = i % 2 === 0 ? -1 : 1;
    footsteps.push({ x: fx, y: fy + side * 14, side, angle: -0.18 });
  }
}

// Bake static parchment, grid, contour lines, and compass rose once per resize
function buildMapCache() {
  const off = document.createElement('canvas');
  off.width = Math.round(width * dpr);
  off.height = Math.round(height * dpr);
  const c = off.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Warm archival paper gradient
  const bg = c.createRadialGradient(width * 0.48, height * 0.44, 60, width * 0.5, height * 0.5, width * 0.78);
  bg.addColorStop(0, '#f6f0df');
  bg.addColorStop(0.65, '#ede4cc');
  bg.addColorStop(1, '#ddd1b2');
  c.fillStyle = bg;
  c.fillRect(0, 0, width, height);

  // Faint fine paper grain speckles
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    c.fillStyle = rand() > 0.5 ? 'rgba(92, 74, 48, 0.045)' : 'rgba(255, 250, 236, 0.08)';
    c.fillRect(rand() * width, rand() * height, 1.5, 1.5);
  }

  // Subtle atlas latitude / longitude grid hairlines
  c.strokeStyle = 'rgba(116, 102, 74, 0.12)';
  c.lineWidth = 1;
  const gx = Math.round(width / 10);
  for (let x = gx; x < width; x += gx) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, height);
    c.stroke();
  }
  const gy = Math.round(height / 6);
  for (let y = gy; y < height; y += gy) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(width, y);
    c.stroke();
  }

  // Topographic contour elevation rings around two gentle hills
  const hills = [
    { cx: width * 0.68, cy: height * 0.52, rx: 290, ry: 175, rot: -0.22, rings: 7 },
    { cx: width * 0.24, cy: height * 0.69, rx: 210, ry: 130, rot: 0.18, rings: 5 },
    { cx: width * 0.88, cy: height * 0.24, rx: 165, ry: 105, rot: 0.28, rings: 4 },
  ];
  for (const h of hills) {
    c.save();
    c.translate(h.cx, h.cy);
    c.rotate(h.rot);
    for (let r = 1; r <= h.rings; r++) {
      const s = r / h.rings;
      c.strokeStyle = r % 2 === 0 ? 'rgba(128, 111, 78, 0.22)' : 'rgba(128, 111, 78, 0.12)';
      c.lineWidth = r % 2 === 0 ? 1.2 : 0.85;
      c.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.08; a += 0.14) {
        const wobble = 1 + Math.sin(a * 3 + r * 0.9) * 0.07 + Math.cos(a * 2 - r) * 0.05;
        const px = Math.cos(a) * h.rx * s * wobble;
        const py = Math.sin(a) * h.ry * s * wobble;
        if (a === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.stroke();
    }
    c.restore();
  }

  // Engraved compass rose lower-right corner
  const crx = width - 108;
  const cry = height - 98;
  c.save();
  c.translate(crx, cry);
  c.strokeStyle = 'rgba(98, 86, 62, 0.32)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, 44, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(0, 0, 36, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2);
    c.fillStyle = i === 0 ? 'rgba(182, 78, 52, 0.58)' : 'rgba(98, 86, 62, 0.38)';
    c.beginPath();
    c.moveTo(0, -34);
    c.lineTo(6, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(98, 86, 62, 0.14)';
    c.beginPath();
    c.moveTo(0, -34);
    c.lineTo(-6, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.fillStyle = 'rgba(66, 56, 38, 0.65)';
  c.font = '700 10px "Inter Var", system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText('N', 0, -49);
  c.restore();

  // Scenic dashed route curving through waypoints
  c.save();
  c.strokeStyle = 'rgba(182, 82, 54, 0.48)';
  c.lineWidth = 2.4;
  c.setLineDash([8, 7]);
  c.beginPath();
  c.moveTo(waypoints[0].x, waypoints[0].y);
  c.bezierCurveTo(
    waypoints[1].x - 50,
    waypoints[1].y - 8,
    waypoints[2].x - 105,
    waypoints[2].y + 10,
    waypoints[2].x,
    waypoints[2].y
  );
  c.quadraticCurveTo(
    (waypoints[2].x + waypoints[3].x) * 0.5 + 15,
    waypoints[2].y + 42,
    waypoints[3].x,
    waypoints[3].y
  );
  c.stroke();
  c.setLineDash([]);

  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    c.fillStyle = '#f6f0df';
    c.strokeStyle = '#b45236';
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(wp.x, wp.y, 6, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#5c513d';
    c.font = '600 10px "Inter Var", system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(wp.label.toUpperCase(), wp.x, wp.y + 24);
  }
  c.restore();

  // Cartographic scale bar bottom left (generous spacing, zero overlap)
  const sx = 44;
  const sy = height - 48;
  c.save();
  c.strokeStyle = 'rgba(66, 56, 38, 0.52)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(sx, sy);
  c.lineTo(sx + 180, sy);
  c.moveTo(sx, sy - 6);
  c.lineTo(sx, sy + 6);
  c.moveTo(sx + 90, sy - 4);
  c.lineTo(sx + 90, sy + 4);
  c.moveTo(sx + 180, sy - 6);
  c.lineTo(sx + 180, sy + 6);
  c.stroke();
  c.fillStyle = 'rgba(66, 56, 38, 0.72)';
  c.font = '600 10px "Inter Var", system-ui, sans-serif';
  c.textAlign = 'left';
  c.fillText('0', sx, sy - 10);
  c.textAlign = 'center';
  c.fillText('1 M', sx + 90, sy - 10);
  c.textAlign = 'right';
  c.fillText('2 M', sx + 180, sy - 10);
  c.textAlign = 'left';
  c.fillStyle = 'rgba(66, 56, 38, 0.48)';
  c.fillText('SCALE · 1 : 20', sx, sy + 18);
  c.restore();

  mapCache = off;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  computeWaypoints();
  if (!tort.engaged) {
    tort.x = width * 0.34;
    tort.y = height * 0.61;
    tort.angle = -0.1;
    tort.neckAngle = -0.1;
  }
  seedFootsteps();
  buildMapCache();
}

function setPointer(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  tort.pointerX = clientX - rect.left;
  tort.pointerY = clientY - rect.top;
  tort.engaged = true;
  tort.idleTime = 0;
}

stage.addEventListener('pointerenter', (e) => setPointer(e.clientX, e.clientY));
stage.addEventListener('pointermove', (e) => setPointer(e.clientX, e.clientY));

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

let elapsed = 0;
let lastTime = performance.now();

function update(dt) {
  elapsed += dt;
  const scale = width / 1280;

  if (!tort.engaged) {
    // Initial state: unmistakable MID-CROSSING along the scenic route
    tort.mode = 'crossing';
    tort.walkPhase += dt * 1.45;
    tort.breathPhase += dt * 1.6;
    tort.tuck = 0;
    tort.eyeOpen = 1;
    tort.neckLen = CONFIG.baseNeckLen * scale;
    // Gentle imperceptible forward creep so mid-crossing feels genuinely alive
    if (!reducedMotion) {
      tort.x += 5 * dt * scale;
      if (tort.x > width * 0.48) tort.x = width * 0.315;
    }
    stateLabel.textContent = 'Mid-Crossing';
    metricLabel.textContent = '0.02 m/s';
    chipDot.className = 'chip-dot';
    return;
  }

  const dx = tort.pointerX - tort.x;
  const dy = tort.pointerY - tort.y;
  const dist = Math.hypot(dx, dy);
  const targetAngle = Math.atan2(dy, dx);

  tort.idleTime += dt;
  const isClose = dist < CONFIG.napRadius * scale;
  const isNapping = isClose || tort.idleTime > CONFIG.napIdleTime;

  if (reducedMotion) {
    if (isNapping) {
      tort.mode = 'napping';
      tort.neckLen = CONFIG.sleepNeckLen * scale;
      tort.tuck = 1;
      tort.eyeOpen = 0;
      stateLabel.textContent = 'Asleep';
      metricLabel.textContent = 'Napping';
      chipDot.className = 'chip-dot napping';
    } else {
      tort.mode = 'reaching';
      tort.neckAngle = targetAngle;
      tort.angle = targetAngle * 0.65;
      tort.neckLen = Math.min(CONFIG.maxNeckLen * scale, dist * 0.7);
      tort.tuck = 0;
      tort.eyeOpen = 1;
      stateLabel.textContent = 'Full Reach';
      metricLabel.textContent = `Reach ${Math.round(tort.neckLen)} px`;
      chipDot.className = 'chip-dot reaching';
    }
    return;
  }

  if (isNapping) {
    tort.mode = 'napping';
    tort.neckLen += (CONFIG.sleepNeckLen * scale - tort.neckLen) * Math.min(1, dt * 6.5);
    tort.tuck += (1 - tort.tuck) * Math.min(1, dt * 5.8);
    tort.eyeOpen += (0 - tort.eyeOpen) * Math.min(1, dt * 8);
    tort.breathPhase += dt * 1.9;
    // Let head rest gently straight ahead of shell
    tort.neckAngle += normalizeAngle(tort.angle + 0.08 - tort.neckAngle) * Math.min(1, dt * 5);

    zClock += dt;
    if (zClock > 0.28 && zGlyphs.length < 4 && tort.tuck > 0.4) {
      zClock = 0;
      zGlyphs.push({
        x: tort.x + Math.cos(tort.angle) * 76 * scale + 8 * scale,
        y: tort.y + Math.sin(tort.angle) * 76 * scale - 22 * scale,
        life: 0,
        maxLife: 2.0,
        size: 18 + Math.random() * 12,
      });
    }

    stateLabel.textContent = 'Asleep';
    metricLabel.textContent = 'Napping';
    chipDot.className = 'chip-dot napping';
  } else {
    tort.mode = 'reaching';
    tort.tuck += (0 - tort.tuck) * Math.min(1, dt * 5.5);
    tort.eyeOpen += (1 - tort.eyeOpen) * Math.min(1, dt * 9);
    tort.breathPhase += dt * 2.4;

    // Shell turns slowly (geological commitment!)
    const shellDiff = normalizeAngle(targetAngle - tort.angle);
    tort.angle += shellDiff * Math.min(1, dt * 1.6);

    // Body commits to a very slow geological crawl toward target
    const crawl = Math.min(dist - 40, CONFIG.bodySpeed * scale * dt);
    if (crawl > 0) {
      tort.x += Math.cos(tort.angle) * crawl;
      tort.y += Math.sin(tort.angle) * crawl;
      tort.walkPhase += crawl * 0.14;
      tort.lastStepDist += crawl;
      if (tort.lastStepDist > 28 * scale) {
        tort.lastStepDist = 0;
        tort.stepSide *= -1;
        const perp = tort.angle + Math.PI / 2;
        footsteps.push({
          x: tort.x + Math.cos(perp) * tort.stepSide * 15 * scale,
          y: tort.y + Math.sin(perp) * tort.stepSide * 15 * scale,
          side: tort.stepSide,
          angle: tort.angle,
        });
        if (footsteps.length > 36) footsteps.shift();
      }
    }

    // Neck telescopes dramatically ahead toward the far pointer!
    const desiredNeck = Math.min(CONFIG.maxNeckLen * scale, Math.max(CONFIG.baseNeckLen * scale, dist * 0.82));
    tort.neckLen += (desiredNeck - tort.neckLen) * Math.min(1, dt * 9.5);
    tort.neckAngle += normalizeAngle(targetAngle - tort.neckAngle) * Math.min(1, dt * 9.5);

    stateLabel.textContent = desiredNeck > 105 * scale ? 'Full Reach' : 'Reaching';
    metricLabel.textContent = `Reach ${Math.round(tort.neckLen)} px`;
    chipDot.className = 'chip-dot reaching';
  }

  for (let i = zGlyphs.length - 1; i >= 0; i--) {
    const z = zGlyphs[i];
    z.life += dt;
    z.y -= 24 * dt;
    z.x += Math.sin(elapsed * 2 + i) * 10 * dt;
    if (z.life >= z.maxLife) zGlyphs.splice(i, 1);
  }
}

function drawFootsteps() {
  for (let i = 0; i < footsteps.length; i++) {
    const f = footsteps[i];
    const alpha = 0.12 + (i / Math.max(1, footsteps.length)) * 0.24;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.fillStyle = `rgba(104, 86, 56, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.arc(7, c * 2.8, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTargetSightline(scale) {
  if (!tort.engaged) return;
  const px = tort.pointerX;
  const py = tort.pointerY;

  if (tort.mode === 'napping') {
    // Little resting pennant right beside where the cursor stopped
    ctx.save();
    ctx.strokeStyle = 'rgba(102, 114, 128, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const headX = tort.x + Math.cos(tort.neckAngle) * (46 * scale + tort.neckLen);
  const headY = tort.y + Math.sin(tort.neckAngle) * (46 * scale + tort.neckLen);

  // Delicate dotted cartographer sightline from snout to distant target pin
  ctx.save();
  ctx.strokeStyle = 'rgba(182, 78, 52, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);

  // Brass compass crosshair pin at cursor target
  ctx.strokeStyle = '#b45236';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(px, py, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px - 17, py);
  ctx.lineTo(px - 7, py);
  ctx.moveTo(px + 7, py);
  ctx.lineTo(px + 17, py);
  ctx.moveTo(px, py - 17);
  ctx.lineTo(px, py - 7);
  ctx.moveTo(px, py + 7);
  ctx.lineTo(px, py + 17);
  ctx.stroke();
  ctx.fillStyle = '#b45236';
  ctx.beginPath();
  ctx.arc(px, py, 3, 0, Math.PI * 2);
  ctx.fill();

  // Small crisp measurement caption beside the stretched neck
  if (tort.neckLen > 75 * scale) {
    const midX = tort.x + Math.cos(tort.neckAngle) * (46 * scale + tort.neckLen * 0.55);
    const midY = tort.y + Math.sin(tort.neckAngle) * (46 * scale + tort.neckLen * 0.55) - 34 * scale;
    ctx.fillStyle = 'rgba(39, 48, 35, 0.88)';
    ctx.beginPath();
    ctx.roundRect(midX - 50, midY - 12, 100, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#f3ecd9';
    ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`REACH · ${Math.round(tort.neckLen)} PX`, midX, midY - 1);
  }
  ctx.restore();
}

function drawTortoise(scale) {
  const breath = 1 + Math.sin(tort.breathPhase) * (tort.mode === 'napping' ? 0.025 : 0.01);
  const tuckFactor = tort.tuck;

  // Ground shadow
  ctx.save();
  ctx.translate(tort.x + 6 * scale, tort.y + 12 * scale);
  ctx.rotate(tort.angle);
  ctx.fillStyle = 'rgba(56, 48, 32, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 74 * scale * breath, 52 * scale * breath, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Articulated telescoping neck (drawn BEFORE shell so base emerges cleanly from collar)
  drawNeckAndHead(scale);

  // Legs + tiny tail around carapace
  ctx.save();
  ctx.translate(tort.x, tort.y);
  ctx.rotate(tort.angle);

  // Stubby tail
  ctx.fillStyle = '#6f7854';
  ctx.beginPath();
  ctx.ellipse((-62 + tuckFactor * 14) * scale, 0, 12 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const legDefs = [
    { x: 34, y: -42, swing: Math.sin(tort.walkPhase) * 8, ang: -0.55 },
    { x: 34, y: 42, swing: -Math.sin(tort.walkPhase) * 8, ang: 0.55 },
    { x: -34, y: -40, swing: -Math.sin(tort.walkPhase) * 7, ang: -2.4 },
    { x: -34, y: 40, swing: Math.sin(tort.walkPhase) * 7, ang: 2.4 },
  ];

  for (const l of legDefs) {
    const lx = (l.x + l.swing * (1 - tuckFactor)) * scale;
    const ly = l.y * (1 - tuckFactor * 0.34) * scale;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(l.ang * (1 - tuckFactor * 0.35));
    // Thick scaly tortoise foot
    ctx.fillStyle = '#6e7652';
    ctx.strokeStyle = '#434931';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little scales
    ctx.fillStyle = '#8b926a';
    ctx.beginPath();
    ctx.arc(3 * scale, -2 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.arc(-4 * scale, 3 * scale, 3 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Three short claws
    if (tuckFactor < 0.75) {
      ctx.fillStyle = '#d9ccb2';
      for (let c = -1; c <= 1; c++) {
        ctx.beginPath();
        ctx.ellipse(15 * scale, c * 4.5 * scale, 3.2 * scale, 1.8 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Shell dome with embedded miniature ROUTE MAP
  ctx.save();
  ctx.scale(breath, breath);

  // Dark scalloped carapace skirt rim
  ctx.fillStyle = '#3c402c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 68 * scale, 51 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main domed parchment-olive shell base
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 61 * scale, 44 * scale, 0, 0, Math.PI * 2);
  ctx.clip();

  const shellGrad = ctx.createRadialGradient(-16 * scale, -14 * scale, 6 * scale, 0, 0, 68 * scale);
  shellGrad.addColorStop(0, '#e3d5ac');
  shellGrad.addColorStop(0.55, '#c1b07d');
  shellGrad.addColorStop(1, '#6f6b47');
  ctx.fillStyle = shellGrad;
  ctx.fillRect(-70 * scale, -55 * scale, 140 * scale, 110 * scale);

  // Scute hex grid embossed softly underneath the route map
  ctx.strokeStyle = 'rgba(72, 66, 42, 0.34)';
  ctx.lineWidth = 2.1 * scale;
  const drawHex = (cx, cy, r) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const hx = cx + Math.cos(a) * r;
      const hy = cy + Math.sin(a) * r * 0.86;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
  };
  drawHex(0, 0, 22 * scale);
  drawHex(-32 * scale, 0, 17 * scale);
  drawHex(32 * scale, 0, 17 * scale);
  drawHex(-16 * scale, -27 * scale, 16 * scale);
  drawHex(16 * scale, -27 * scale, 16 * scale);
  drawHex(-16 * scale, 27 * scale, 16 * scale);
  drawHex(16 * scale, 27 * scale, 16 * scale);

  // Miniature cartographic contours painted across the shell!
  ctx.strokeStyle = 'rgba(84, 96, 62, 0.32)';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.ellipse(-10 * scale, -8 * scale, 28 * scale, 16 * scale, 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(18 * scale, 12 * scale, 24 * scale, 14 * scale, -0.3, 0, Math.PI * 2);
  ctx.stroke();

  // Miniature crimson dashed expedition ROUTE MAP across the carapace!
  ctx.strokeStyle = '#b93f28';
  ctx.lineWidth = 2.8 * scale;
  ctx.lineCap = 'round';
  ctx.setLineDash([4.5 * scale, 4 * scale]);
  ctx.beginPath();
  ctx.moveTo(-44 * scale, 12 * scale);
  ctx.bezierCurveTo(-18 * scale, -22 * scale, 12 * scale, 24 * scale, 41 * scale, -6 * scale);
  ctx.stroke();
  ctx.setLineDash([]);

  // Waypoint markers on shell map
  const pins = [
    { x: -44, y: 12, fill: '#273023' },
    { x: -12, y: -4, fill: '#f6f0df' },
    { x: 14, y: 7, fill: '#f6f0df' },
    { x: 41, y: -6, fill: '#b93f28' },
  ];
  for (const p of pins) {
    ctx.fillStyle = p.fill;
    ctx.strokeStyle = '#b93f28';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.arc(p.x * scale, p.y * scale, 3.8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tiny engraved north arrow etched on dorsal shell scute
  ctx.strokeStyle = 'rgba(42, 48, 34, 0.52)';
  ctx.lineWidth = 1.1 * scale;
  ctx.beginPath();
  ctx.moveTo(0, -18 * scale);
  ctx.lineTo(0, -34 * scale);
  ctx.moveTo(-4 * scale, -29 * scale);
  ctx.lineTo(0, -34 * scale);
  ctx.lineTo(4 * scale, -29 * scale);
  ctx.stroke();

  // Warm sunlit dome highlight
  const hi = ctx.createRadialGradient(-20 * scale, -18 * scale, 4 * scale, -10 * scale, -10 * scale, 56 * scale);
  hi.addColorStop(0, 'rgba(255, 250, 232, 0.36)');
  hi.addColorStop(1, 'rgba(255, 250, 232, 0)');
  ctx.fillStyle = hi;
  ctx.fillRect(-70 * scale, -55 * scale, 140 * scale, 110 * scale);

  ctx.restore();

  // Crisp bevel rim around carapace dome
  ctx.strokeStyle = '#2d3322';
  ctx.lineWidth = 2.2 * scale;
  ctx.beginPath();
  ctx.ellipse(0, 0, 61 * scale, 44 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawNeckAndHead(scale) {
  const baseDist = 42 * scale;
  const startX = tort.x + Math.cos(tort.angle) * baseDist;
  const startY = tort.y + Math.sin(tort.angle) * baseDist;
  const endX = startX + Math.cos(tort.neckAngle) * tort.neckLen;
  const endY = startY + Math.sin(tort.neckAngle) * tort.neckLen;

  // Slight organic bow along the stretched neck spline
  const midAng = (tort.angle + tort.neckAngle) * 0.5;
  const ctrlDist = tort.neckLen * 0.5;
  const cx = startX + Math.cos(midAng) * ctrlDist;
  const cy = startY + Math.sin(midAng) * ctrlDist;

  // Neck ground shadow
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 48, 32, 0.14)';
  ctx.lineWidth = 20 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX + 4 * scale, startY + 11 * scale);
  ctx.quadraticCurveTo(cx + 4 * scale, cy + 11 * scale, endX + 4 * scale, endY + 11 * scale);
  ctx.stroke();
  ctx.restore();

  // Articulated accordion collar rings that visibly telescope outward!
  const rings = 11;
  const stretchRatio = Math.min(1, tort.neckLen / (CONFIG.maxNeckLen * scale));
  const neckThick = (12.8 - stretchRatio * 2.2) * scale;

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const inv = 1 - t;
    const rx = inv * inv * startX + 2 * inv * t * cx + t * t * endX;
    const ry = inv * inv * startY + 2 * inv * t * cy + t * t * endY;
    // Slight tangent rotation
    const tx = 2 * inv * (cx - startX) + 2 * t * (endX - cx);
    const ty = 2 * inv * (cy - startY) + 2 * t * (endY - cy);
    const ang = Math.atan2(ty, tx);

    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(ang);
    ctx.fillStyle = i % 2 === 0 ? '#798258' : '#656e48';
    ctx.strokeStyle = '#3f462d';
    ctx.lineWidth = 1.2 * scale;
    const w = neckThick * (1 - t * 0.14);
    const h = (8.5 - stretchRatio * 1.4) * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, h, w, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Head
  ctx.save();
  ctx.translate(endX, endY);
  ctx.rotate(tort.neckAngle);

  // Cute slightly domed tortoise head
  const hGrad = ctx.createRadialGradient(4 * scale, -4 * scale, 2 * scale, 2 * scale, 0, 22 * scale);
  hGrad.addColorStop(0, '#96a070');
  hGrad.addColorStop(0.7, '#707950');
  hGrad.addColorStop(1, '#4c5436');
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = '#383e27';
  ctx.lineWidth = 1.7 * scale;
  ctx.beginPath();
  ctx.ellipse(6 * scale, 0, 17 * scale, 13 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Gentle pale smile/beak line & nostrils
  ctx.fillStyle = '#3b422a';
  ctx.beginPath();
  ctx.arc(20 * scale, -3.5 * scale, 1.3 * scale, 0, Math.PI * 2);
  ctx.arc(20 * scale, 3.5 * scale, 1.3 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Eyes: bright open beads when crossing/reaching, serene closed arcs when asleep
  for (const side of [-1, 1]) {
    const ey = side * 7.8 * scale;
    const ex = 8 * scale;
    if (tort.eyeOpen > 0.35) {
      ctx.fillStyle = '#f2edd7';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 3.8 * scale, 3.2 * scale * tort.eyeOpen, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e2219';
      ctx.beginPath();
      ctx.arc(ex + 1.2 * scale, ey, 2.1 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex + 1.8 * scale, ey - 0.8 * scale, 0.8 * scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#2d3321';
      ctx.lineWidth = 2.1 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey - side * 1 * scale, 3.8 * scale, side < 0 ? 0.2 : Math.PI + 0.2, side < 0 ? Math.PI - 0.2 : Math.PI * 2 - 0.2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSleepGlyphs() {
  for (const z of zGlyphs) {
    const t = z.life / z.maxLife;
    const alpha = Math.sin(Math.min(1, t) * Math.PI) * 0.92;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#2d3b4e';
    ctx.font = `700 ${Math.round(z.size)}px "Lora Var", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('z', z.x, z.y);
    ctx.restore();
  }
}

function draw() {
  const scale = width / 1280;
  ctx.clearRect(0, 0, width, height);
  if (mapCache) {
    ctx.drawImage(mapCache, 0, 0, width, height);
  }
  drawFootsteps();
  drawTargetSightline(scale);
  drawTortoise(scale);
  drawSleepGlyphs();
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

resize();
draw();
window.addEventListener('resize', resize);
requestAnimationFrame(loop);
