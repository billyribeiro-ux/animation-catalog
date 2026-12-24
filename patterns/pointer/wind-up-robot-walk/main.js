const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const keyZone = document.getElementById('key-zone');
const statTorque = document.getElementById('stat-torque');
const statRpm = document.getElementById('stat-rpm');
const statState = document.getElementById('stat-state');
const resetBtn = document.getElementById('reset-btn');
const windBtn = document.getElementById('wind-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CONFIG = {
  maxTorque: 1.0,
  initialTorque: 0.48,
  unwindRate: 0.44, // torque lost per second while marching
  marchSpeedPx: 265, // horizontal speed at full torque
  stutterThreshold: 0.16,
  dprCap: 1.5,
  autoReleaseIdleMs: 170,
};

let width = 1280;
let height = 720;
let dpr = 1;
let floorY = height * 0.805;

// Robot state
let robotX = 0;
let startX = 0;
let maxWalkX = 0;
let torque = CONFIG.initialTorque;
let phase = 'winding'; // 'winding' | 'marching' | 'stutter' | 'halted'
let keyAngle = 0.86; // radians (mid-wind angled tilt)
let gearAngle = 0;
let stridePhase = 0;
let walkClock = 0;
let stutterClock = 0;
let rpm = 0;
let elapsed = 0;
let lastTs = performance.now();

// Drag state
let dragging = false;
let clutchReleased = false;
let lastDragTs = 0;
let lastPointerAngle = 0;
let lastPointerX = 0;
let lastPointerY = 0;

// Subtle scuff / tick marks left on the bench by tin feet
const scuffs = [];
// Tiny mechanical stutter sparks / dust puffs
const puffs = Array.from({ length: 24 }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 3,
  life: 0,
  maxLife: 0.6,
  type: 'puff',
}));

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  floorY = height * 0.805;
  startX = width * 0.34;
  maxWalkX = width * 0.74;
  if (phase === 'winding' && walkClock === 0) robotX = startX;
  else robotX = Math.max(startX, Math.min(maxWalkX, robotX));

  syncKeyZone();
}

function getKeyHub() {
  // Position of the brass wind-up key hub behind the robot's torso
  return { x: robotX - 88, y: floorY - 156 };
}

function syncKeyZone() {
  const hub = getKeyHub();
  keyZone.style.left = `${hub.x}px`;
  keyZone.style.top = `${hub.y}px`;
}

function spawnPuff(x, y, type = 'puff', vx = 0, vy = 0) {
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (p.active) continue;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.r = type === 'spark' ? 2.5 : 4;
    p.life = 0;
    p.maxLife = type === 'spark' ? 0.45 : 0.7;
    p.type = type;
    break;
  }
}

function launchMarch() {
  if (torque < 0.08) torque = 0.94;
  phase = 'marching';
  walkClock = 0;
  stutterClock = 0;
  clutchReleased = true;
  updateHud();
}

function resetRobot() {
  robotX = startX;
  torque = CONFIG.initialTorque;
  phase = 'winding';
  keyAngle = 0.86;
  gearAngle = 0;
  stridePhase = 0;
  walkClock = 0;
  stutterClock = 0;
  rpm = 0;
  dragging = false;
  clutchReleased = false;
  scuffs.length = 0;
  for (let i = 0; i < puffs.length; i++) puffs[i].active = false;
  syncKeyZone();
  updateHud();
}

function updateHud() {
  statTorque.textContent = `${Math.round(torque * 100)}%`;
  statRpm.textContent = `${Math.round(rpm)}`;

  if (phase === 'winding') {
    statState.textContent = 'Mid-Wind';
    statState.className = 'stat-val warm';
  } else if (phase === 'marching') {
    statState.textContent = 'Marching';
    statState.className = 'stat-val';
  } else if (phase === 'stutter') {
    statState.textContent = 'Stutter';
    statState.className = 'stat-val warn';
  } else {
    statState.textContent = 'Halted';
    statState.className = 'stat-val warn';
  }
}

function stepPhysics(dt) {
  elapsed += dt;

  // If dragging stalled (e.g., straight drag ended and paused), release clutch to march!
  if (dragging && !clutchReleased && performance.now() - lastDragTs > CONFIG.autoReleaseIdleMs && torque >= 0.7) {
    launchMarch();
  }

  if (phase === 'winding') {
    rpm *= Math.exp(-dt * 8);
    // Subtle alive spring tension pulse on the key arrow ring
    if (!dragging && !reducedMotion) {
      keyAngle = 0.86 + Math.sin(elapsed * 2.2) * 0.06;
    }
  } else if (phase === 'marching') {
    walkClock += dt;
    const speedFactor = Math.max(0.28, Math.pow(torque, 0.72));
    torque = Math.max(0, torque - CONFIG.unwindRate * dt);
    rpm = 165 * speedFactor;

    const prevSin = Math.sin(stridePhase);
    stridePhase += dt * (4.2 + speedFactor * 8.6);
    const nextSin = Math.sin(stridePhase);
    gearAngle += dt * speedFactor * 10.5;
    keyAngle -= dt * speedFactor * 9.5;

    const dx = CONFIG.marchSpeedPx * speedFactor * dt;
    robotX = Math.min(maxWalkX, robotX + dx);

    // Leave tiny scuff & dust puff on foot plant
    if ((prevSin < 0 && nextSin >= 0) || (prevSin > 0 && nextSin <= 0)) {
      scuffs.push({ x: robotX + (nextSin >= 0 ? 18 : -16), alpha: 0.55 });
      if (scuffs.length > 16) scuffs.shift();
      spawnPuff(robotX - 10, floorY - 3, 'puff', -28 - Math.random() * 24, -18 - Math.random() * 14);
    }

    if (torque <= CONFIG.stutterThreshold || robotX >= maxWalkX - 12) {
      phase = 'stutter';
      stutterClock = 0;
      torque = Math.min(torque, 0.09);
    }
  } else if (phase === 'stutter') {
    stutterClock += dt;
    torque = Math.max(0.03, torque - dt * 0.045);

    // Jerky escapement pulses mimicking dying mainspring gears
    const pulse = Math.sin(stutterClock * 22) > 0.35 ? 1 : 0;
    rpm = pulse ? 28 + Math.sin(stutterClock * 41) * 14 : 6;
    stridePhase += dt * (pulse ? 4.2 : 0.4);
    gearAngle += dt * (pulse ? 3.5 : 0.25);
    keyAngle -= dt * (pulse ? 2.4 : 0.1);
    if (pulse && robotX < maxWalkX) {
      robotX = Math.min(maxWalkX, robotX + 26 * dt);
      if (Math.random() < 0.35) {
        spawnPuff(robotX + 20, floorY - 154, 'spark', 28 + Math.random() * 35, -36 - Math.random() * 20);
      }
    }
    if (stutterClock > 2.4) {
      phase = 'halted';
      rpm = 0;
    }
  } else if (phase === 'halted') {
    rpm = 0;
    // Tiny subtle settling tick
    if (!reducedMotion && Math.sin(elapsed * 5.2) > 0.94) {
      keyAngle += 0.015;
    }
  }

  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-dt * 3.5);
    if (p.type === 'spark') p.vy += 120 * dt;
    else p.r += dt * 18;
  }

  for (let i = scuffs.length - 1; i >= 0; i--) {
    scuffs[i].alpha -= dt * 0.12;
    if (scuffs[i].alpha <= 0) scuffs.splice(i, 1);
  }

  syncKeyZone();
  updateHud();
}

function drawStudioBackdrop() {
  // Warm parchment-cream litho cyclorama
  const bg = ctx.createRadialGradient(width * 0.56, height * 0.38, 60, width * 0.5, height * 0.5, width * 0.72);
  bg.addColorStop(0, '#f5eee0');
  bg.addColorStop(0.6, '#eae0cb');
  bg.addColorStop(1, '#d7c6a8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle litho ruled workshop background grid (very quiet)
  ctx.strokeStyle = 'rgba(28, 42, 48, 0.055)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }
  for (let y = step; y < floorY; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Distance scale ticks along lower back wall behind robot path
  const rulerY = floorY - 12;
  ctx.strokeStyle = 'rgba(28, 42, 48, 0.2)';
  ctx.fillStyle = 'rgba(28, 42, 48, 0.38)';
  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 8; i++) {
    const tx = width * 0.22 + i * ((width * 0.62) / 8);
    ctx.beginPath();
    ctx.moveTo(tx, rulerY);
    ctx.lineTo(tx, rulerY - (i % 2 === 0 ? 12 : 6));
    ctx.stroke();
    if (i % 2 === 0) {
      ctx.fillText(`${i * 15} cm`, tx, rulerY - 17);
    }
  }

  // Litho print registration mark top-center-ish edge
  ctx.strokeStyle = 'rgba(24, 33, 36, 0.22)';
  ctx.lineWidth = 1;
  const rx = width - 48;
  const ry = height * 0.56;
  ctx.beginPath();
  ctx.arc(rx, ry, 7, 0, Math.PI * 2);
  ctx.moveTo(rx - 12, ry);
  ctx.lineTo(rx + 12, ry);
  ctx.moveTo(rx, ry - 12);
  ctx.lineTo(rx, ry + 12);
  ctx.stroke();

  // Workbench slate-teal tabletop
  const bench = ctx.createLinearGradient(0, floorY, 0, height);
  bench.addColorStop(0, '#364d55');
  bench.addColorStop(0.16, '#26383f');
  bench.addColorStop(1, '#19252a');
  ctx.fillStyle = bench;
  ctx.fillRect(0, floorY, width, height - floorY);

  // Brass-lit top bevel edge
  ctx.fillStyle = '#536e77';
  ctx.fillRect(0, floorY, width, 4);
  ctx.strokeStyle = '#141e22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();

  // Subtle boot scuff marks on bench
  for (let i = 0; i < scuffs.length; i++) {
    const s = scuffs[i];
    ctx.strokeStyle = `rgba(245, 235, 214, ${(s.alpha * 0.45).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(s.x - 10, floorY + 8);
    ctx.lineTo(s.x + 12, floorY + 8);
    ctx.stroke();
  }
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawGear(cx, cy, outerR, teeth, angle, fill, stroke) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  const innerR = outerR - 4.2;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / (teeth * 4);
    const a2 = a0 + (Math.PI * 2) / (teeth * 2);
    const a3 = a0 + ((Math.PI * 2) * 3) / (teeth * 4);
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stroke;
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWindKeyAndRing(hubX, hubY) {
  const showRing = phase === 'winding';
  const ringR = 58;

  if (showRing) {
    ctx.save();
    ctx.translate(hubX, hubY);

    // Subtle circular dashed guide ring around the brass wind-up key
    ctx.strokeStyle = 'rgba(184, 59, 33, 0.34)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active torque arc gauge hugging the key ring
    const arcEnd = -Math.PI * 0.5 + torque * Math.PI * 2;
    ctx.strokeStyle = '#d98f2b';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, ringR, -Math.PI * 0.5, arcEnd);
    ctx.stroke();

    // Directional curved arrow tip at end of arc
    const ax = Math.cos(arcEnd) * ringR;
    const ay = Math.sin(arcEnd) * ringR;
    const tang = arcEnd + Math.PI * 0.5;
    ctx.fillStyle = '#d64527';
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(tang) * 7, ay + Math.sin(tang) * 7);
    ctx.lineTo(ax + Math.cos(tang + 2.4) * 8, ay + Math.sin(tang + 2.4) * 8);
    ctx.lineTo(ax + Math.cos(tang - 2.4) * 8, ay + Math.sin(tang - 2.4) * 8);
    ctx.closePath();
    ctx.fill();

    // Tiny editorial callout beneath ring
    ctx.fillStyle = '#b83b21';
    ctx.font = '700 10px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRAG TO WIND', 0, ringR + 18);
    ctx.restore();
  }

  // Spinning motion arcs while marching
  if (phase === 'marching') {
    ctx.save();
    ctx.translate(hubX, hubY);
    ctx.strokeStyle = 'rgba(217, 143, 43, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const start = gearAngle * 1.6 + i * 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, 42 + i * 4, start, start + 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stutter jitter echo lines when stalling
  if (phase === 'stutter' || phase === 'halted') {
    ctx.save();
    ctx.translate(hubX, hubY);
    const jitter = phase === 'stutter' ? Math.sin(elapsed * 46) * 2.5 : 0;
    ctx.rotate(keyAngle + jitter * 0.08);
    ctx.strokeStyle = 'rgba(214, 69, 39, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 38, -0.5, 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 38, Math.PI - 0.5, Math.PI + 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Horizontal brass shaft connecting key to robot back
  ctx.save();
  ctx.fillStyle = '#9e7220';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2;
  ctx.fillRect(hubX, hubY - 6, 48, 12);
  ctx.strokeRect(hubX, hubY - 6, 48, 12);

  // Oversized litho brass butterfly key wings with 3D foreshortening
  ctx.translate(hubX, hubY);
  const foreshorten = Math.cos(keyAngle);
  const wingH = Math.max(8, Math.abs(foreshorten) * 32);

  // Key center boss
  ctx.fillStyle = '#e5b856';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Top & bottom butterfly loops
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(1, dir);
    const grad = ctx.createLinearGradient(-16, 8, 16, wingH + 22);
    grad.addColorStop(0, '#f3d079');
    grad.addColorStop(0.55, '#d9a441');
    grad.addColorStop(1, '#9c6d1d');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(-6, 5);
    ctx.bezierCurveTo(-24, wingH * 0.4 + 10, -22, wingH + 24, 0, wingH + 24);
    ctx.bezierCurveTo(22, wingH + 24, 24, wingH * 0.4 + 10, 6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner punched cutout hole
    if (wingH > 13) {
      ctx.fillStyle = '#eae0cb';
      ctx.beginPath();
      ctx.ellipse(0, wingH * 0.56 + 6, 6.5, Math.max(3, wingH * 0.25), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawRobot() {
  const isMarch = phase === 'marching';
  const isStutter = phase === 'stutter';
  const jitterX = isStutter && Math.sin(stutterClock * 38) > 0.2 ? Math.sin(stutterClock * 90) * 3.5 : 0;
  const bob = isMarch ? -Math.abs(Math.sin(stridePhase)) * 7 : isStutter ? -Math.abs(Math.sin(stridePhase * 0.8)) * 4 : 0;
  const tilt = isMarch
    ? 0.045 + Math.sin(stridePhase) * 0.025
    : isStutter
      ? 0.12 + Math.sin(stutterClock * 24) * 0.045
      : phase === 'halted'
        ? 0.095
        : 0;

  // Ground contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 20, 0.42)';
  ctx.beginPath();
  ctx.ellipse(robotX + jitterX, floorY + 7, 56, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Draw wind-up key behind torso first
  const hub = getKeyHub();
  drawWindKeyAndRing(hub.x + jitterX, hub.y + bob);

  // Stutter / gear-whir comic-editorial marks around torso
  if (isMarch) {
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 90, 104, 0.42)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const mx = robotX + 68;
    const my = floorY - 178 + bob;
    for (let i = 0; i < 3; i++) {
      const r = 14 + i * 11 + ((elapsed * 24) % 8);
      ctx.beginPath();
      ctx.arc(mx, my, r, -0.45, 0.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (isStutter || phase === 'halted') {
    ctx.save();
    ctx.translate(robotX + 74 + jitterX, floorY - 210 + bob);
    ctx.fillStyle = '#d64527';
    ctx.font = '800 11px "Mona Sans Var", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isStutter ? 'CLIK·KRRK!' : 'CLUNK.', 0, 0);
    ctx.restore();
  }

  // Transform for entire robot body
  ctx.save();
  ctx.translate(robotX + jitterX, floorY + bob);
  ctx.rotate(tilt);

  const legSwing = isMarch ? Math.sin(stridePhase) * 0.42 : isStutter ? 0.24 : phase === 'halted' ? 0.2 : 0;
  const armSwing = -legSwing * 0.95;

  // Back arm anchored cleanly behind far torso flank
  drawArm(-44, -184, -armSwing, true);
  // Back leg
  drawLeg(-16, -90, -legSwing, true);

  // Front-facing side profile of chunky litho tin body
  // Torso outer enameled plate
  const bodyGrad = ctx.createLinearGradient(-44, -206, 44, -84);
  bodyGrad.addColorStop(0, '#277080');
  bodyGrad.addColorStop(0.5, '#1b5360');
  bodyGrad.addColorStop(1, '#10353e');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2.6;
  drawRoundedRect(-44, -204, 88, 118, 12);
  ctx.fill();
  ctx.stroke();

  // Cream litho pinstripe frame on torso
  ctx.strokeStyle = '#f5ebd6';
  ctx.lineWidth = 1.6;
  drawRoundedRect(-37, -197, 74, 104, 8);
  ctx.stroke();

  // Vermilion shoulder trim band & bottom belt
  ctx.fillStyle = '#d64527';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2;
  ctx.fillRect(-44, -104, 88, 16);
  ctx.strokeRect(-44, -104, 88, 16);

  // Specular enamel highlight on chest corner
  ctx.fillStyle = 'rgba(255, 250, 236, 0.16)';
  ctx.fillRect(-35, -194, 11, 82);

  // Cutaway glass mainspring & gear window inside chest
  ctx.save();
  ctx.beginPath();
  drawRoundedRect(-28, -184, 56, 46, 7);
  ctx.fillStyle = '#141e21';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#d9a441';
  ctx.stroke();
  ctx.clip();

  // Interlocking brass gears inside chest
  drawGear(-11, -159, 17, 10, gearAngle, '#d9a441', '#5a3d0d');
  drawGear(15, -165, 11, 8, -gearAngle * 1.35, '#c98830', '#4a2e08');

  // Coiling spiral mainspring centered right inside glass window
  ctx.strokeStyle = torque > 0.25 ? '#f7c96b' : '#d65a37';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  const turns = 2.1 + torque * 2.2;
  const steps = 38;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * Math.PI * 2 * turns - gearAngle * 0.4;
    const r = 2 + t * (16 - torque * 4.5);
    const sx = -11 + Math.cos(a) * r;
    const sy = -159 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Diagonal glass reflection
  ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.beginPath();
  ctx.moveTo(-26, -184);
  ctx.lineTo(-4, -184);
  ctx.lineTo(-26, -148);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Curved analog torque gauge dial below window
  ctx.save();
  ctx.translate(0, -116);
  ctx.fillStyle = '#f5ebd6';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 17, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red danger zone arc on left
  ctx.strokeStyle = '#d64527';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, Math.PI * 1.05, Math.PI * 1.32);
  ctx.stroke();

  // Dial needle maps torque 0..1 across left->right arc
  const needleA = Math.PI + torque * Math.PI;
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(needleA) * 13, Math.sin(needleA) * 13);
  ctx.stroke();
  ctx.fillStyle = '#d64527';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rivets on chest corners
  ctx.fillStyle = '#e6c06a';
  for (const [rx, ry] of [
    [-39, -199],
    [39, -199],
    [-39, -111],
    [39, -111],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ribbed neck collar
  ctx.fillStyle = '#d64527';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2;
  ctx.fillRect(-15, -218, 30, 14);
  ctx.strokeRect(-15, -218, 30, 14);

  // Boxy litho tin head
  const headGrad = ctx.createLinearGradient(-34, -278, 34, -216);
  headGrad.addColorStop(0, '#2a7788');
  headGrad.addColorStop(1, '#143f49');
  ctx.fillStyle = headGrad;
  ctx.lineWidth = 2.6;
  drawRoundedRect(-32, -274, 64, 58, 10);
  ctx.fill();
  ctx.stroke();

  // Vermilion ear dial bolt
  ctx.fillStyle = '#d64527';
  ctx.beginPath();
  ctx.arc(-32, -245, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e5b856';
  ctx.beginPath();
  ctx.arc(-32, -245, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Top headlamp dome bulb (bright gold when marching, flickering ember when stalling!)
  const bulbGlow = isMarch ? 1 : isStutter ? (Math.sin(stutterClock * 34) > 0 ? 0.55 : 0.12) : phase === 'winding' ? 0.35 : 0.08;
  if (bulbGlow > 0.2) {
    const halo = ctx.createRadialGradient(4, -286, 2, 4, -286, 36 * bulbGlow);
    halo.addColorStop(0, `rgba(255, 226, 120, ${(0.85 * bulbGlow).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255, 196, 70, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(4, -286, 36 * bulbGlow, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-6, -281, 20, 7);
  ctx.strokeRect(-6, -281, 20, 7);
  ctx.fillStyle = bulbGlow > 0.4 ? '#fff2b0' : bulbGlow > 0.2 ? '#f0a643' : '#9c5238';
  ctx.beginPath();
  ctx.arc(4, -286, 9, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes facing slightly rightward
  for (const ex of [-8, 16]) {
    ctx.fillStyle = '#f5ebd6';
    ctx.beginPath();
    ctx.arc(ex, -250, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bulbGlow > 0.5 ? '#1b1b1e' : '#3a221d';
    ctx.beginPath();
    ctx.arc(ex + 2.5, -250, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grille mouth
  ctx.fillStyle = '#141e21';
  drawRoundedRect(-14, -234, 34, 9, 3);
  ctx.fill();
  ctx.strokeStyle = '#f5ebd6';
  ctx.lineWidth = 1.2;
  for (let gx = -8; gx <= 14; gx += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, -234);
    ctx.lineTo(gx, -225);
    ctx.stroke();
  }

  // Front leg
  drawLeg(12, -90, legSwing, false);
  // Front arm mounted cleanly on outer flank so cutaway chest gears stay 100% unobstructed
  drawArm(46, -184, armSwing, false);

  ctx.restore();
}

function drawLeg(hipX, hipY, angle, isBack) {
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(angle);

  // Accordion stamped-tin leg column
  ctx.fillStyle = isBack ? '#7c8c91' : '#b2c0c4';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2.2;
  ctx.fillRect(-10, 0, 20, 68);
  ctx.strokeRect(-10, 0, 20, 68);

  // Corrugation ribs
  ctx.strokeStyle = 'rgba(27, 27, 30, 0.38)';
  ctx.lineWidth = 1.4;
  for (let ry = 12; ry < 64; ry += 10) {
    ctx.beginPath();
    ctx.moveTo(-9, ry);
    ctx.lineTo(9, ry);
    ctx.stroke();
  }

  // Chunky vermilion stamped-tin boot
  ctx.fillStyle = isBack ? '#9c321d' : '#d64527';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-14, 66);
  ctx.lineTo(24, 66);
  ctx.quadraticCurveTo(34, 66, 34, 80);
  ctx.lineTo(34, 88);
  ctx.lineTo(-14, 88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sole highlight
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-14, 84, 48, 5);
  ctx.strokeRect(-14, 84, 48, 5);

  ctx.restore();
}

function drawArm(shoulderX, shoulderY, angle, isBack) {
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  ctx.rotate(angle);

  // Brass shoulder hinge rivet
  ctx.fillStyle = '#d64527';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Corrugated steel arm
  ctx.fillStyle = isBack ? '#7c8c91' : '#c0cdd1';
  ctx.fillRect(-7, 6, 14, 52);
  ctx.strokeRect(-7, 6, 14, 52);
  ctx.strokeStyle = 'rgba(27, 27, 30, 0.36)';
  ctx.lineWidth = 1.3;
  for (let ry = 16; ry < 54; ry += 9) {
    ctx.beginPath();
    ctx.moveTo(-6, ry);
    ctx.lineTo(6, ry);
    ctx.stroke();
  }

  // Claw pincer hand
  ctx.fillStyle = isBack ? '#9c321d' : '#d64527';
  ctx.strokeStyle = '#1b1b1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 62, 10, Math.PI * 0.2, Math.PI * 1.8);
  ctx.lineTo(4, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawPuffs() {
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    const u = p.life / p.maxLife;
    const alpha = 1 - u;
    if (p.type === 'spark') {
      ctx.fillStyle = `rgba(242, 190, 92, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(245, 235, 214, ${(alpha * 0.6).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  stepPhysics(dt);

  ctx.clearRect(0, 0, width, height);
  drawStudioBackdrop();
  drawRobot();
  drawPuffs();

  requestAnimationFrame(frame);
}

// True circular drag + linear fallback on the brass key zone
keyZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  keyZone.setPointerCapture(e.pointerId);
  const hub = getKeyHub();
  dragging = true;
  clutchReleased = false;
  lastDragTs = performance.now();
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  lastPointerAngle = Math.atan2(e.clientY - hub.y, e.clientX - hub.x);
  phase = 'winding';
  updateHud();
});

keyZone.addEventListener('pointermove', (e) => {
  if (!dragging || clutchReleased) return;
  const hub = getKeyHub();
  const a = Math.atan2(e.clientY - hub.y, e.clientX - hub.x);
  let da = a - lastPointerAngle;
  if (da > Math.PI) da -= Math.PI * 2;
  if (da < -Math.PI) da += Math.PI * 2;

  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  const moveMag = Math.hypot(dx, dy);

  lastPointerAngle = a;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  lastDragTs = performance.now();

  // Accumulate torque from circular sweep OR horizontal pull across the key hub
  const added = Math.max(Math.abs(da) * 0.24, moveMag * 0.009);
  torque = Math.min(CONFIG.maxTorque, torque + added);
  keyAngle += Math.max(da, moveMag * 0.04);
  gearAngle += added * 8;
  rpm = Math.min(180, rpm + added * 380);
  updateHud();
});

const endDrag = () => {
  if (!dragging) return;
  dragging = false;
  if (!clutchReleased && torque > 0.14) launchMarch();
};

keyZone.addEventListener('pointerup', endDrag);
keyZone.addEventListener('pointercancel', endDrag);

// Also allow clicking the Wind & March button
windBtn.addEventListener('click', () => {
  robotX = startX;
  torque = 0.96;
  launchMarch();
});

resetBtn.addEventListener('click', resetRobot);

window.addEventListener('resize', layout);

// Initialize immediately on load so frame 0 shows crisp key mid-wind state
layout();
resetRobot();
requestAnimationFrame((ts) => {
  lastTs = ts;
  frame(ts);
});
