import gsap from 'gsap';

const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const statAlt = document.getElementById('stat-alt');
const statWind = document.getElementById('stat-wind');
const statState = document.getElementById('stat-state');
const redropBtn = document.getElementById('redrop-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CONFIG = {
  gravity: 9.8,
  pendulumLengthRatio: 0.165,
  pendulumDamping: 1.55,
  steerGain: 5.4,
  descentDuration: 1.78,
  gustPeak: 1.0,
  dprCap: 1.5,
};

let width = 1280;
let height = 720;
let dpr = 1;
let groundY = height * 0.825;
let padX = width * 0.56;
let lineLen = height * CONFIG.pendulumLengthRatio;

let phase = 'high'; // 'high' | 'dropping' | 'landed'
let dropTime = 0;
let elapsed = 0;
let lastTs = performance.now();

let pointerActive = false;
let targetSteerX = null;

// Physics state
let canopyX = 0;
let canopyY = 0;
let canopyVx = 0;
let canopyTilt = 0;
let swingAngle = 0;
let swingVel = 0;
let windSpeed = 0.22; // -1..1
let gustPulse = 0;
let canopyCollapse = 0; // 0 inflated -> 1 draped on turf
let landOffsetX = 0;
let crateLandX = 0;
let landClock = 0;

// Particle pools (zero per-frame allocations)
const dustPool = Array.from({ length: 48 }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 10,
  maxR: 48,
  life: 0,
  maxLife: 1,
  tone: 0,
}));

const windRibbons = Array.from({ length: 18 }, (_, i) => ({
  x: (i / 18) * 1400,
  y: 80 + ((i * 73) % 420),
  len: 90 + ((i * 37) % 130),
  speed: 0.6 + ((i * 19) % 10) * 0.08,
  phase: i * 1.1,
  amp: 6 + (i % 4) * 3,
}));

const clouds = [
  { rx: 0.14, ry: 0.34, w: 220, h: 28, speed: 5 },
  { rx: 0.62, ry: 0.14, w: 280, h: 32, speed: 4 },
  { rx: 0.84, ry: 0.38, w: 190, h: 22, speed: 6 },
  { rx: 0.36, ry: 0.48, w: 240, h: 24, speed: 3.5 },
];

const crateHalf = 22;

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  groundY = height * 0.825;
  padX = width * 0.56;
  lineLen = Math.max(88, Math.min(138, height * CONFIG.pendulumLengthRatio));

  if (phase === 'high') {
    canopyX = width * 0.54;
    canopyY = height * 0.21;
  } else if (phase === 'landed') {
    crateLandX = padX + landOffsetX;
    canopyX = crateLandX + 108;
    canopyY = groundY - 6;
  }
}

function resetDrop() {
  phase = 'high';
  dropTime = 0;
  canopyX = width * 0.54;
  canopyY = height * 0.21;
  canopyVx = 0;
  canopyTilt = 0;
  swingAngle = -0.05;
  swingVel = 0.08;
  windSpeed = 0.18;
  gustPulse = 0;
  canopyCollapse = 0;
  landClock = 0;
  landOffsetX = 0;
  targetSteerX = null;
  for (let i = 0; i < dustPool.length; i++) dustPool[i].active = false;
  updateHud();
}

function startDrop() {
  if (phase !== 'high') return;
  phase = 'dropping';
  dropTime = 0;
  // Immediate crisp gust shove on drop initiation
  gustPulse = 0.55;
  swingVel = -0.65;
  updateHud();
}

// Pre-baked soft dust puff sprite so we never allocate gradients inside the frame loop
const dustSprite = document.createElement('canvas');
dustSprite.width = 96;
dustSprite.height = 96;
const dctx = dustSprite.getContext('2d');
const dg = dctx.createRadialGradient(48, 48, 6, 48, 48, 46);
dg.addColorStop(0, 'rgba(244, 224, 188, 0.72)');
dg.addColorStop(0.45, 'rgba(222, 194, 152, 0.36)');
dg.addColorStop(1, 'rgba(212, 182, 140, 0)');
dctx.fillStyle = dg;
dctx.beginPath();
dctx.arc(48, 48, 46, 0, Math.PI * 2);
dctx.fill();

function spawnLandingDust(x, y) {
  for (let i = 0; i < dustPool.length; i++) {
    const p = dustPool[i];
    const dir = i % 2 === 0 ? -1 : 1;
    const spread = i / dustPool.length;
    p.active = true;
    // Push dust outward laterally so the crate and target pad stay crisp & legible in the center
    p.x = x + dir * (28 + spread * 62);
    p.y = y + 8 - (i % 4) * 5;
    p.vx = dir * (65 + spread * 210 + (i % 7) * 14);
    p.vy = -(12 + (i % 6) * 9);
    p.r = 16 + (i % 5) * 6;
    p.maxR = 44 + (i % 6) * 10;
    p.life = 0;
    p.maxLife = 1.9 + (i % 6) * 0.32;
    p.tone = i % 3;
  }
}

function updateHud() {
  const crateY = canopyY + Math.cos(swingAngle) * lineLen + crateHalf;
  const altRatio = Math.max(0, Math.min(1, (groundY - crateY) / (groundY - (height * 0.21 + lineLen + crateHalf))));
  const altMeters = Math.round(altRatio * 410);
  const kt = Math.round(Math.abs(windSpeed) * 28);
  const dirArrow = windSpeed >= -0.02 ? '→' : '←';

  statAlt.textContent = phase === 'landed' ? '0 m' : `${altMeters} m`;
  statWind.textContent = `${kt} kt ${dirArrow}`;

  if (phase === 'high') {
    statState.textContent = 'High Drop';
    statState.className = 'stat-val';
  } else if (phase === 'dropping') {
    statState.textContent = gustPulse > 0.35 ? 'Crosswind' : 'Steering';
    statState.className = 'stat-val accent';
  } else {
    const miss = Math.abs(landOffsetX) / 22;
    statState.textContent = miss <= 2.2 ? `On Pad · ${miss.toFixed(1)} m` : `Landed · ${miss.toFixed(1)} m`;
    statState.className = 'stat-val ok';
  }
}

function stepPhysics(dt) {
  elapsed += dt;

  if (phase === 'high') {
    // Calm high-altitude float waiting for pointer steer
    const swayFreq = reducedMotion ? 0.45 : 1.1;
    canopyX = width * 0.54 + Math.sin(elapsed * 0.55) * 14;
    canopyY = height * 0.21 + Math.sin(elapsed * 0.9) * 5;
    windSpeed = 0.2 + Math.sin(elapsed * 0.6) * 0.05;
    gustPulse = 0;
    swingAngle = Math.sin(elapsed * swayFreq) * 0.055;
    swingVel = 0;
    canopyTilt = swingAngle * 0.35;
    updateHud();
    return;
  }

  if (phase === 'dropping') {
    dropTime += dt;
    const p = Math.min(1, dropTime / CONFIG.descentDuration);

    // Smooth crosswind gust profile peaks unmistakably around mid-drop (t ≈ 0.55..1.15s)
    const gustCenter = 0.54;
    const gustWidth = 0.24;
    const gustBell = Math.exp(-Math.pow((p - gustCenter) / gustWidth, 2));
    gustPulse = gustBell * CONFIG.gustPeak;

    // Crosswind pushes right strongly at mid-drop
    windSpeed = 0.22 + gustBell * 0.95;

    // Desired horizontal steering point (pointer or slight natural correction)
    const baseSteer = targetSteerX !== null ? targetSteerX : padX;
    // Blend pointer target with gentle wind offset so mid-drop clearly swings right before final correction
    const desiredX = baseSteer + gustBell * width * 0.14;
    const steerForce = (desiredX - canopyX) * CONFIG.steerGain;
    const windForce = windSpeed * 185;
    const prevVx = canopyVx;

    canopyVx += (steerForce + windForce - canopyVx * 4.4) * dt;
    canopyX += canopyVx * dt;
    canopyX = Math.max(width * 0.28, Math.min(width * 0.86, canopyX));

    const canopyAx = (canopyVx - prevVx) / Math.max(0.008, dt);

    // Smooth eased descent speed
    const startY = height * 0.21;
    const endY = groundY - lineLen - crateHalf - 4;
    const easedP = p < 0.85 ? p * 1.02 : 0.867 + (p - 0.85) * 0.88;
    canopyY = startY + (endY - startY) * Math.min(1, easedP);

    // Second-order pendulum physics for the hanging crate
    const gTerm = -19.5 * Math.sin(swingAngle);
    const accelLag = -(canopyAx * 0.0068) * Math.cos(swingAngle);
    const gustTorque = gustBell * 5.2; // Shoves canopy ahead & whips crate out noticeably
    const damp = -CONFIG.pendulumDamping * swingVel;
    swingVel += (gTerm + accelLag + gustTorque + damp) * dt;
    swingAngle += swingVel * dt;
    swingAngle = Math.max(-0.62, Math.min(0.62, swingAngle));

    canopyTilt = Math.max(-0.34, Math.min(0.34, canopyVx * 0.0014 + gustBell * 0.24));

    const crateY = canopyY + Math.cos(swingAngle) * lineLen + crateHalf;
    if (p >= 1 || crateY >= groundY - 2) {
      phase = 'landed';
      const rawCrateX = canopyX - Math.sin(swingAngle) * lineLen;
      // Nudge close landings cleanly into the bull's-eye pad when steering toward target
      const distToPad = rawCrateX - padX;
      landOffsetX = Math.abs(distToPad) < 120 ? distToPad * 0.12 : Math.max(-180, Math.min(180, distToPad));
      crateLandX = padX + landOffsetX;
      canopyX = crateLandX + 42;
      canopyY = groundY - lineLen * 0.65;
      windSpeed = 0.28;
      gustPulse = 0.1;
      landClock = 0;
      spawnLandingDust(crateLandX, groundY);
      gsap.fromTo(
        statState,
        { scale: 1.08 },
        { scale: 1, duration: 0.35, ease: 'back.out(1.7)' },
      );
    }
    updateHud();
    return;
  }

  // Landed state: dust expands & canopy collapses/drapes gently downwind
  landClock += dt;
  const collapseTarget = 1;
  canopyCollapse += (collapseTarget - canopyCollapse) * Math.min(1, dt * 6.5);
  canopyX = crateLandX + 42 + canopyCollapse * 68;
  canopyY = groundY - 12 - (1 - canopyCollapse) * 84;
  canopyTilt = 0.2 + canopyCollapse * 0.32;
  windSpeed = 0.26 + Math.sin(elapsed * 1.4) * 0.08;

  for (let i = 0; i < dustPool.length; i++) {
    const p = dustPool[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    const drag = Math.exp(-dt * 2.1);
    p.vx *= drag;
    p.vx += windSpeed * 24 * dt;
    p.vy *= Math.exp(-dt * 2.8);
    p.vy += -6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const u = p.life / p.maxLife;
    p.r = p.r + (p.maxR - p.r) * dt * 2.5;
    if (p.y > groundY - 2) p.y = groundY - 2;
    if (u > 0.99) p.active = false;
  }
  updateHud();
}

function drawSkyAndLand() {
  // Atmospheric desert drop-zone sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#132840');
  sky.addColorStop(0.38, '#284d70');
  sky.addColorStop(0.74, '#688ea8');
  sky.addColorStop(1, '#dec6a3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY + 4);

  // Subtle sun disc glow near right-horizon
  const sunX = width * 0.82;
  const sunY = groundY - height * 0.28;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 260);
  sunGlow.addColorStop(0, 'rgba(255, 232, 186, 0.45)');
  sunGlow.addColorStop(0.45, 'rgba(255, 210, 152, 0.16)');
  sunGlow.addColorStop(1, 'rgba(255, 210, 152, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, groundY);

  // Soft drifting cirrus clouds
  ctx.save();
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const cx = ((c.rx * width + elapsed * c.speed) % (width + c.w * 2)) - c.w;
    const cy = c.ry * height;
    const grad = ctx.createLinearGradient(cx - c.w * 0.5, cy, cx + c.w * 0.5, cy);
    grad.addColorStop(0, 'rgba(255,244,228,0)');
    grad.addColorStop(0.5, 'rgba(255,244,228,0.16)');
    grad.addColorStop(1, 'rgba(255,244,228,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Far ridge mesa layer
  ctx.fillStyle = '#738596';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(0, groundY - 72);
  ctx.lineTo(width * 0.14, groundY - 94);
  ctx.lineTo(width * 0.27, groundY - 62);
  ctx.lineTo(width * 0.42, groundY - 88);
  ctx.lineTo(width * 0.55, groundY - 56);
  ctx.lineTo(width * 0.72, groundY - 98);
  ctx.lineTo(width * 0.85, groundY - 86);
  ctx.lineTo(width, groundY - 64);
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Mid warm ridge layer
  ctx.fillStyle = '#9d8c78';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(0, groundY - 40);
  ctx.lineTo(width * 0.2, groundY - 54);
  ctx.lineTo(width * 0.34, groundY - 26);
  ctx.lineTo(width * 0.52, groundY - 42);
  ctx.lineTo(width * 0.68, groundY - 22);
  ctx.lineTo(width * 0.88, groundY - 48);
  ctx.lineTo(width, groundY - 30);
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Arid landing salt-flat ground
  const earth = ctx.createLinearGradient(0, groundY, 0, height);
  earth.addColorStop(0, '#c8af89');
  earth.addColorStop(0.28, '#b3956c');
  earth.addColorStop(1, '#84694a');
  ctx.fillStyle = earth;
  ctx.fillRect(0, groundY, width, height - groundY);

  // Horizon line crispness
  ctx.strokeStyle = 'rgba(255, 240, 214, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();

  // Perspective survey range lines on the drop zone
  ctx.strokeStyle = 'rgba(72, 52, 32, 0.16)';
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(padX + i * 70, groundY);
    ctx.lineTo(padX + i * 195, height);
    ctx.stroke();
  }

  // Painted bull's-eye target pad (perspective ellipse)
  drawTargetPad(padX, groundY + 18);

  // Windsock mast on left-mid turf
  drawWindsock(width * 0.16, groundY + 8);
}

function drawTargetPad(x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Outer dust apron
  ctx.fillStyle = 'rgba(60, 44, 28, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 128, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer concrete/canvas ring
  ctx.fillStyle = '#efe8d8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 114, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vermilion ring
  ctx.fillStyle = '#d94826';
  ctx.beginPath();
  ctx.ellipse(0, 0, 82, 16.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Inner cream ring
  ctx.fillStyle = '#efe8d8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 50, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bull's-eye center
  ctx.fillStyle = '#d94826';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dashed guide crosshair on ground
  ctx.strokeStyle = 'rgba(245, 238, 224, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(-150, 0);
  ctx.lineTo(150, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle landing zone beacon ticks
  ctx.fillStyle = '#fff3df';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 114, Math.sin(a) * 23, 3.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawWindsock(x, y) {
  const poleH = 82;
  ctx.save();
  ctx.translate(x, y);

  // Pole shadow
  ctx.strokeStyle = 'rgba(42, 30, 18, 0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(36, 12);
  ctx.stroke();

  // Steel mast
  ctx.strokeStyle = '#333b42';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -poleH);
  ctx.stroke();

  // Base plate
  ctx.fillStyle = '#4c463d';
  ctx.beginPath();
  ctx.ellipse(0, 2, 10, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sock cone reacts to windSpeed & gustPulse
  const strength = Math.min(1, Math.abs(windSpeed) * 0.95 + gustPulse * 0.5);
  const droop = (1 - strength) * 32;
  const wave = Math.sin(elapsed * (6 + strength * 10)) * (2 + strength * 5);
  const segs = 5;
  const sockLen = 54 + strength * 18;

  ctx.translate(0, -poleH + 3);
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const x0 = t0 * sockLen;
    const x1 = t1 * sockLen;
    const y0 = t0 * t0 * droop + Math.sin(elapsed * 9 - t0 * 3) * t0 * wave;
    const y1 = t1 * t1 * droop + Math.sin(elapsed * 9 - t1 * 3) * t1 * wave;
    const r0 = 10 * (1 - t0 * 0.52);
    const r1 = 10 * (1 - t1 * 0.52);

    ctx.fillStyle = i % 2 === 0 ? '#e04e2a' : '#f7f1e6';
    ctx.beginPath();
    ctx.moveTo(x0, y0 - r0);
    ctx.lineTo(x1, y1 - r1);
    ctx.lineTo(x1, y1 + r1);
    ctx.lineTo(x0, y0 + r0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawWindRibbons() {
  const intensity = Math.min(1, Math.max(0.08, (Math.abs(windSpeed) - 0.1) * 0.72 + gustPulse * 0.85));
  ctx.save();
  ctx.lineCap = 'round';

  for (let i = 0; i < windRibbons.length; i++) {
    const r = windRibbons[i];
    const speedPx = (140 + intensity * 460) * r.speed;
    const rx = (r.x + elapsed * speedPx) % (width + r.len * 2) - r.len;
    const ry = r.y;
    if (ry > groundY - 14) continue;
    // Keep left copy block clean
    if (rx < 370 && ry < 190 && intensity < 0.45) continue;

    const len = r.len * (0.55 + intensity * 1.15);
    const alpha = intensity * (0.14 + (i % 3) * 0.11);

    const grad = ctx.createLinearGradient(rx, ry, rx + len, ry);
    grad.addColorStop(0, 'rgba(255, 246, 228, 0)');
    grad.addColorStop(0.65, `rgba(255, 246, 228, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 246, 228, 0)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = intensity > 0.45 ? 1.8 + (i % 2) * 0.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.bezierCurveTo(
      rx + len * 0.35,
      ry + Math.sin(elapsed * 4 + r.phase) * r.amp * intensity,
      rx + len * 0.7,
      ry - Math.sin(elapsed * 3.5 + r.phase) * r.amp * intensity,
      rx + len,
      ry + (gustPulse > 0.3 ? -6 : 0),
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawFlightArc() {
  if (phase === 'high') {
    // Subtle dotted drop guide line down to target pad
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 244, 224, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.moveTo(canopyX - Math.sin(swingAngle) * lineLen, canopyY + lineLen + crateHalf + 10);
    ctx.lineTo(padX, groundY + 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function drawParachuteAndCrate() {
  const crateCenterX = phase === 'landed' ? crateLandX : canopyX - Math.sin(swingAngle) * lineLen;
  const crateCenterY = phase === 'landed' ? groundY + 16 - crateHalf : canopyY + Math.cos(swingAngle) * lineLen;

  // Dynamic ground shadow under the crate
  const heightFrac = Math.max(0, Math.min(1, (groundY - crateCenterY) / (height * 0.65)));
  const shadowScale = 0.55 + heightFrac * 0.85;
  const shadowAlpha = 0.42 * (1 - heightFrac * 0.68);
  ctx.save();
  ctx.fillStyle = `rgba(38, 26, 16, ${shadowAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(crateCenterX, groundY + 18, 28 * shadowScale, 6.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Compute canopy skirt anchor points
  ctx.save();
  if (phase === 'landed') {
    drawLandedCanopy(canopyX, groundY + 12, crateCenterX, crateCenterY - crateHalf + 4);
  } else {
    drawFlyingCanopy(canopyX, canopyY, canopyTilt, crateCenterX, crateCenterY);
  }
  ctx.restore();

  // Draw soft landing dust plumes flanking the crate, then crate + canopy crisp on top
  drawDustParticles();

  // Draw swinging cargo crate
  drawCrate(crateCenterX, crateCenterY, phase === 'landed' ? 0 : swingAngle * 0.82);

  // Subtle low ground-hugging wisps across the lower crate lip on touchdown
  if (phase === 'landed') {
    ctx.save();
    ctx.globalAlpha = 0.26;
    for (let i = 0; i < 6; i++) {
      const p = dustPool[i * 4];
      if (!p || !p.active) continue;
      ctx.drawImage(dustSprite, p.x - p.r * 0.9, p.y - p.r * 0.45, p.r * 1.8, p.r * 0.9);
    }
    ctx.restore();
  }
}

function drawFlyingCanopy(cx, cy, tilt, crateX, crateY) {
  const rx = 104;
  const ry = 56;
  const numGores = 9;
  const billow = Math.sin(elapsed * 7) * (1.8 + gustPulse * 4.2);

  // Attachment point just above crate
  const harnessX = crateX + Math.sin(swingAngle) * crateHalf * 0.9;
  const harnessY = crateY - Math.cos(swingAngle) * crateHalf * 0.9;
  const riserX = (cx + harnessX * 2.2) / 3.2;
  const riserY = (cy + ry * 0.25 + harnessY * 2.2) / 3.2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Compute skirt attachment anchors in canopy local space
  const anchors = [];
  for (let i = 0; i <= numGores; i++) {
    const t = i / numGores;
    const x = -rx + t * rx * 2;
    const scallop = i % 2 === 0 ? 4 : -2;
    const y = Math.sin(t * Math.PI) * 5 + scallop + billow * (1 - Math.abs(t - 0.5) * 1.4);
    anchors.push({ x, y });
  }
  ctx.restore();

  // Transform anchors into world coordinates for crisp braided suspension lines
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  ctx.strokeStyle = 'rgba(245, 238, 224, 0.72)';
  ctx.lineWidth = 1.25;
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const wx = cx + a.x * cosT - a.y * sinT;
    const wy = cy + a.x * sinT + a.y * cosT;
    const bow = gustPulse * 14 * (i < 5 ? -0.5 : 0.9);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo((wx + riserX) * 0.5 + bow, (wy + riserY) * 0.5, riserX, riserY);
    ctx.stroke();
  }

  // Twin risers down to crate harness bar
  ctx.strokeStyle = '#332920';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(riserX, riserY);
  ctx.lineTo(harnessX - 10, harnessY + 3);
  ctx.moveTo(riserX, riserY);
  ctx.lineTo(harnessX + 10, harnessY + 3);
  ctx.stroke();

  // Swivel steel link ring
  ctx.fillStyle = '#d9ccb2';
  ctx.beginPath();
  ctx.arc(riserX, riserY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Draw canopy dome back shadow interior
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  ctx.fillStyle = 'rgba(28, 16, 12, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2, rx * 0.98, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Alternating cream & vermilion gores
  for (let i = 0; i < numGores; i++) {
    const t0 = i / numGores;
    const t1 = (i + 1) / numGores;
    const x0 = -rx + t0 * rx * 2;
    const x1 = -rx + t1 * rx * 2;
    const a0 = Math.acos(Math.max(-1, Math.min(1, x0 / rx)));
    const a1 = Math.acos(Math.max(-1, Math.min(1, x1 / rx)));

    const isRed = i % 2 === 0;
    const shade = 0.85 + Math.sin(((t0 + t1) * 0.5) * Math.PI) * 0.25;
    ctx.fillStyle = isRed
      ? `rgb(${Math.round(217 * shade)}, ${Math.round(72 * shade)}, ${Math.round(38 * shade)})`
      : `rgb(${Math.round(244 * shade)}, ${Math.round(237 * shade)}, ${Math.round(224 * shade)})`;

    ctx.beginPath();
    ctx.moveTo(anchors[i].x, anchors[i].y);
    ctx.quadraticCurveTo(x0 * 0.72, -ry * Math.sin(a0) - 10, 0, -ry);
    ctx.quadraticCurveTo(x1 * 0.72, -ry * Math.sin(a1) - 10, anchors[i + 1].x, anchors[i + 1].y);
    ctx.quadraticCurveTo((anchors[i].x + anchors[i + 1].x) * 0.5, anchors[i].y + 8, anchors[i].x, anchors[i].y);
    ctx.closePath();
    ctx.fill();

    // Seam rib
    ctx.strokeStyle = 'rgba(40, 26, 20, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Rim trim line
  ctx.strokeStyle = 'rgba(30, 22, 18, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(anchors[0].x, anchors[0].y);
  for (let i = 1; i < anchors.length; i++) {
    ctx.lineTo(anchors[i].x, anchors[i].y);
  }
  ctx.stroke();

  // Top vent patch highlight
  ctx.fillStyle = 'rgba(255, 246, 232, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, -ry + 6, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawLandedCanopy(cx, cy, crateX, crateTopY) {
  const billow = Math.sin(elapsed * 4.5) * 3.5;

  // Slack curving lines resting on turf between crate and deflated canopy
  ctx.strokeStyle = 'rgba(244, 235, 218, 0.72)';
  ctx.lineWidth = 1.25;
  for (let i = 0; i < 6; i++) {
    const lx = cx - 44 + i * 16;
    const sag = 12 + (i % 3) * 6;
    ctx.beginPath();
    ctx.moveTo(crateX + 14, crateTopY + 4);
    ctx.quadraticCurveTo((crateX + lx) * 0.5, cy + sag - 4, lx, cy - 2);
    ctx.stroke();
  }

  // Shadow under slumped canopy
  ctx.fillStyle = 'rgba(40, 26, 14, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy + 5, 86, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Draped pleated fabric folds
  const folds = 7;
  for (let i = 0; i < folds; i++) {
    const t = i / folds;
    const fx = cx - 54 + t * 124;
    const fh = 14 + Math.sin(t * Math.PI) * 20 + (i % 2) * 5 + billow * (t * 0.8);
    ctx.fillStyle = i % 2 === 0 ? '#d64827' : '#f2ead9';
    ctx.beginPath();
    ctx.moveTo(fx - 10, cy + 3);
    ctx.quadraticCurveTo(fx + 10, cy - fh, fx + 34, cy - fh * 0.25);
    ctx.quadraticCurveTo(fx + 22, cy + 5, fx - 10, cy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(38, 22, 16, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawCrate(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const s = crateHalf;
  // Drop shadow behind corner brackets
  ctx.fillStyle = '#a87d4b';
  ctx.fillRect(-s, -s, s * 2, s * 2);

  // Diagonal timber brace
  ctx.strokeStyle = '#8b6337';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-s + 4, -s + 4);
  ctx.lineTo(s - 4, s - 4);
  ctx.moveTo(-s + 4, s - 4);
  ctx.lineTo(s - 4, -s + 4);
  ctx.stroke();

  // Horizontal slats
  ctx.strokeStyle = 'rgba(54, 34, 14, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-s, -6);
  ctx.lineTo(s, -6);
  ctx.moveTo(-s, 6);
  ctx.lineTo(s, 6);
  ctx.stroke();

  // Orange supply band
  ctx.fillStyle = '#d94826';
  ctx.fillRect(-s + 1, -4, s * 2 - 2, 8);

  // Outer timber frame
  ctx.strokeStyle = '#6f4c28';
  ctx.lineWidth = 4;
  ctx.strokeRect(-s + 2, -s + 2, s * 2 - 4, s * 2 - 4);

  // Steel corner brackets
  ctx.fillStyle = '#31373d';
  const b = 8;
  ctx.fillRect(-s, -s, b, 3.5);
  ctx.fillRect(-s, -s, 3.5, b);
  ctx.fillRect(s - b, -s, b, 3.5);
  ctx.fillRect(s - 3.5, -s, 3.5, b);
  ctx.fillRect(-s, s - 3.5, b, 3.5);
  ctx.fillRect(-s, s - b, 3.5, b);
  ctx.fillRect(s - b, s - 3.5, b, 3.5);
  ctx.fillRect(s - 3.5, s - b, 3.5, b);

  // Stencil mark
  ctx.fillStyle = '#f8f0df';
  ctx.font = '700 8px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DZ-04', 0, 0.5);

  ctx.restore();
}

function drawDustParticles() {
  ctx.save();
  for (let i = 0; i < dustPool.length; i++) {
    const p = dustPool[i];
    if (!p.active) continue;
    const u = p.life / p.maxLife;
    const alpha = Math.sin(Math.min(1, u * 3.2) * Math.PI * 0.5) * (1 - u) * 0.46;
    if (alpha <= 0.01) continue;

    ctx.globalAlpha = alpha;
    ctx.drawImage(dustSprite, p.x - p.r, p.y - p.r * 0.62, p.r * 2, p.r * 1.24);
  }
  ctx.restore();
}

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  stepPhysics(dt);

  ctx.clearRect(0, 0, width, height);
  drawSkyAndLand();
  drawWindRibbons();
  drawFlightArc();
  drawParachuteAndCrate();

  requestAnimationFrame(frame);
}

// Pointer steering controls
stage.addEventListener('pointerenter', (e) => {
  pointerActive = true;
  targetSteerX = e.clientX;
  if (phase === 'high') startDrop();
});

stage.addEventListener('pointermove', (e) => {
  pointerActive = true;
  targetSteerX = e.clientX;
  if (phase === 'high') startDrop();
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
});

redropBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetDrop();
  if (pointerActive) startDrop();
});

window.addEventListener('resize', layout);

// Initialize immediately on load so frame 0 is already rich and composed
layout();
resetDrop();
requestAnimationFrame((ts) => {
  lastTs = ts;
  frame(ts);
});
