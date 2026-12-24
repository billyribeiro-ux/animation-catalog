const terrace = document.getElementById('terrace');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const readPace = document.getElementById('readPace');
const readGap = document.getElementById('readGap');
const readState = document.getElementById('readState');
const paceFill = document.getElementById('paceFill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tunable constants (referenced in pattern.json knobs)
const MAX_SPEED = 56; // Hard speed cap in px/sec — never exceeded
const TURN_RATE = 2.6;
const IDLE_TUCK_SEC = 0.85; // When pointer stops near tortoise
const FAR_IDLE_TUCK_SEC = 2.2; // When pointer idles anywhere far away
const ARRIVE_RADIUS = 58;
const WAKE_RADIUS = 380;

let width = 1280;
let height = 720;
let dpr = 1;
let stoneCanvas = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tortoise = {
  x: 0,
  y: 0,
  angle: 0,
  speed: MAX_SPEED,
  gaitPhase: 0.75, // Start visibly mid-stride!
  ext: 1.0, // 0 = completely tucked in shell, 1 = head & limbs extended
  targetExt: 1.0,
  state: 'stride', // 'stride' | 'tucking' | 'tucked' | 'emerging'
  emergeTimer: 0,
  blinkTimer: 2.2,
  blinking: false,
};

const pointer = {
  active: false,
  x: 0,
  y: 0,
  idleSec: 0,
  lastMoveTs: 0,
  seenFirstHover: false,
};

const footprints = [];
const wakeRings = [];
const dustPuffs = [];

let time = 0;
let lastTs = 0;
let rafId = 0;

function buildStoneTerrace() {
  stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = Math.ceil(width * dpr);
  stoneCanvas.height = Math.ceil(height * dpr);
  const g = stoneCanvas.getContext('2d');
  g.scale(dpr, dpr);

  const rand = mulberry32(58211);

  // Warm sunlit sandstone base gradient
  const bg = g.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e3d7c3');
  bg.addColorStop(0.55, '#d7cab3');
  bg.addColorStop(1, '#c9baa0');
  g.fillStyle = bg;
  g.fillRect(0, 0, width, height);

  // Hand-laid courtyard flagstones (staggered ashlar grid)
  const rowH = 128;
  const cols = 7;
  for (let row = -1; row * rowH < height + rowH; row++) {
    const y = row * rowH;
    const offset = row % 2 === 0 ? 0 : -92;
    const stoneW = width / (cols - 1.2);
    for (let col = 0; col < cols + 1; col++) {
      const x = offset + col * stoneW;
      const shade = (rand() - 0.5) * 16;
      const r = Math.min(242, Math.max(185, 218 + shade));
      const gr = Math.min(232, Math.max(172, 205 + shade * 0.92));
      const b = Math.min(212, Math.max(150, 182 + shade * 0.85));

      g.fillStyle = `rgb(${r | 0}, ${gr | 0}, ${b | 0})`;
      g.beginPath();
      g.roundRect(x + 4, y + 4, stoneW - 8, rowH - 8, 6);
      g.fill();

      // Subtle bevel edge catching warm sunlight from upper-left
      g.strokeStyle = 'rgba(255, 249, 236, 0.34)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x + 6, y + rowH - 10);
      g.lineTo(x + 6, y + 6);
      g.lineTo(x + stoneW - 10, y + 6);
      g.stroke();

      // Lower-right mortar shadow seam
      g.strokeStyle = 'rgba(92, 78, 60, 0.24)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x + stoneW - 5, y + 10);
      g.lineTo(x + stoneW - 5, y + rowH - 5);
      g.lineTo(x + 10, y + rowH - 5);
      g.stroke();
    }
  }

  // Tiny courtyard moss cushions peeking out of a few joints
  const mossSpots = [
    [0.14, 0.78, 28, 12],
    [0.82, 0.24, 34, 14],
    [0.89, 0.74, 24, 10],
    [0.08, 0.35, 20, 9],
  ];
  for (const [mx, my, rx, ry] of mossSpots) {
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(96, 114, 68, 0.44)' : 'rgba(116, 134, 82, 0.32)';
      g.beginPath();
      g.ellipse(width * mx + (rand() - 0.5) * rx, height * my + (rand() - 0.5) * ry, 7 + rand() * 8, 5 + rand() * 6, rand() * 2, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Natural limestone mineral speckles
  for (let i = 0; i < 2600; i++) {
    const sx = rand() * width;
    const sy = rand() * height;
    const dark = rand() > 0.42;
    g.fillStyle = dark ? `rgba(78, 64, 48, ${0.03 + rand() * 0.06})` : `rgba(255, 250, 238, ${0.06 + rand() * 0.08})`;
    const sz = 1 + rand() * 1.5;
    g.fillRect(sx, sy, sz, sz);
  }

  // Dappled diagonal afternoon sunbeam / leaf shadow across upper-right corner
  g.save();
  g.fillStyle = 'rgba(72, 62, 48, 0.065)';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.ellipse(width * (0.76 + i * 0.055), height * (0.14 + (i % 2) * 0.11), 110 + rand() * 45, 36 + rand() * 20, -0.45, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Soft garden vignette framing the walking path
  const vig = g.createRadialGradient(width * 0.5, height * 0.56, width * 0.24, width * 0.5, height * 0.56, width * 0.72);
  vig.addColorStop(0, 'rgba(255, 248, 232, 0.06)');
  vig.addColorStop(1, 'rgba(62, 48, 34, 0.18)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);
}

function initTortoise() {
  tortoise.x = width * 0.42;
  tortoise.y = height * 0.54;
  tortoise.angle = -0.14;
  tortoise.speed = MAX_SPEED;
  tortoise.gaitPhase = 0.85;
  tortoise.ext = 1.0;
  tortoise.targetExt = 1.0;
  tortoise.state = 'stride';
  tortoise.emergeTimer = 0;
  pointer.active = false;
  pointer.x = width * 0.68;
  pointer.y = height * 0.5;
  pointer.idleSec = 0;
  pointer.seenFirstHover = false;
  footprints.length = 0;
  wakeRings.length = 0;
  dustPuffs.length = 0;

  // Seed 4 subtle previous tracks behind start so Frame 0 immediately reads mid-stride!
  for (let i = 1; i <= 4; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    footprints.push({
      x: tortoise.x - Math.cos(tortoise.angle) * (i * 34) - Math.sin(tortoise.angle) * side * 26,
      y: tortoise.y - Math.sin(tortoise.angle) * (i * 34) + Math.cos(tortoise.angle) * side * 26,
      angle: tortoise.angle,
      alpha: Math.max(0.08, 0.26 - i * 0.045),
    });
  }
}

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function triggerDust(x, y) {
  if (dustPuffs.length > 24) dustPuffs.shift();
  dustPuffs.push({
    x,
    y,
    r: 3 + Math.random() * 2.5,
    life: 0,
    maxLife: 0.75,
  });
}

function addWakeRing(x, y) {
  wakeRings.push({ x, y, r: 58, maxR: 158, life: 0, maxLife: 1.85 });
}

function update(dt) {
  time += dt;

  // Gentle blinking while head is out
  tortoise.blinkTimer -= dt;
  if (tortoise.blinkTimer <= 0) {
    tortoise.blinking = !tortoise.blinking;
    tortoise.blinkTimer = tortoise.blinking ? 0.14 : 2.6 + Math.random() * 2.2;
  }

  let targetX = pointer.active ? pointer.x : width * 0.74;
  let targetY = pointer.active ? pointer.y : height * 0.5;
  const dist = Math.hypot(targetX - tortoise.x, targetY - tortoise.y);

  if (pointer.active) {
    pointer.idleSec += dt;
  }

  // Decide posture state (stride vs tucked in shell vs emerging)
  const shouldTuck =
    pointer.active &&
    ((dist < 220 && pointer.idleSec >= IDLE_TUCK_SEC) || pointer.idleSec >= FAR_IDLE_TUCK_SEC);

  if (shouldTuck) {
    tortoise.targetExt = 0;
    tortoise.state = tortoise.ext > 0.14 ? 'tucking' : 'tucked';
  } else {
    if (tortoise.state === 'tucked' || tortoise.state === 'tucking') {
      tortoise.state = 'emerging';
      tortoise.emergeTimer = 1.65;
      addWakeRing(tortoise.x, tortoise.y);
    }
    tortoise.targetExt = 1.0;
    if (tortoise.emergeTimer > 0) {
      tortoise.emergeTimer -= dt;
      tortoise.state = 'emerging';
    } else {
      tortoise.state = 'stride';
    }
  }

  // Smooth extension / retraction of head, neck, tail, and legs
  const extRate = tortoise.targetExt < tortoise.ext ? 4.4 : 2.15;
  tortoise.ext += (tortoise.targetExt - tortoise.ext) * Math.min(1, dt * extRate);

  // Rotate smoothly toward target while not tucked
  if (tortoise.ext > 0.25 && dist > 16) {
    const desiredAngle = Math.atan2(targetY - tortoise.y, targetX - tortoise.x);
    const diff = angleDiff(tortoise.angle, desiredAngle);
    const maxTurn = TURN_RATE * dt * tortoise.ext;
    tortoise.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
  }

  // Move STRICTLY capped at MAX_SPEED — never faster, even across large jumps!
  const canWalk = tortoise.ext > 0.45 && dist > ARRIVE_RADIUS && tortoise.state !== 'tucked' && tortoise.state !== 'tucking';
  const targetSpeed = canWalk ? MAX_SPEED * Math.min(1, (tortoise.ext - 0.35) / 0.5) : 0;
  tortoise.speed += (targetSpeed - tortoise.speed) * Math.min(1, dt * 6);

  if (tortoise.speed > 2) {
    const stepDist = Math.min(MAX_SPEED * dt, tortoise.speed * dt);
    tortoise.x += Math.cos(tortoise.angle) * stepDist;
    tortoise.y += Math.sin(tortoise.angle) * stepDist;

    const prevSin = Math.sin(tortoise.gaitPhase);
    tortoise.gaitPhase += dt * (tortoise.speed / MAX_SPEED) * 4.4;
    const nextSin = Math.sin(tortoise.gaitPhase);

    // Stamp a subtle sandy footprint & tiny dust puff on each footfall
    if ((prevSin < 0 && nextSin >= 0) || (prevSin > 0 && nextSin <= 0)) {
      const side = nextSin >= 0 ? 1 : -1;
      const fx = tortoise.x - Math.sin(tortoise.angle) * side * 26 - Math.cos(tortoise.angle) * 14;
      const fy = tortoise.y + Math.cos(tortoise.angle) * side * 26 - Math.sin(tortoise.angle) * 14;
      footprints.push({ x: fx, y: fy, angle: tortoise.angle, alpha: 0.28 });
      if (footprints.length > 26) footprints.shift();
      triggerDust(fx, fy);
    }
  }

  // Keep comfortably inside viewport terrace
  tortoise.x = Math.max(96, Math.min(width - 96, tortoise.x));
  tortoise.y = Math.max(150, Math.min(height - 96, tortoise.y));

  // Fade old footprints, dust puffs, and wake rings
  for (let i = footprints.length - 1; i >= 0; i--) {
    footprints[i].alpha -= dt * 0.015;
    if (footprints[i].alpha <= 0.01) footprints.splice(i, 1);
  }
  for (let i = dustPuffs.length - 1; i >= 0; i--) {
    dustPuffs[i].life += dt;
    dustPuffs[i].r += dt * 14;
    if (dustPuffs[i].life >= dustPuffs[i].maxLife) dustPuffs.splice(i, 1);
  }
  for (let i = wakeRings.length - 1; i >= 0; i--) {
    wakeRings[i].life += dt;
    wakeRings[i].r += dt * 62;
    if (wakeRings[i].life >= wakeRings[i].maxLife) wakeRings.splice(i, 1);
  }

  // Update crisp editorial telemetry
  const displaySpeed =
    tortoise.state === 'tucked' || tortoise.speed < 2.5
      ? 0
      : Math.round(Math.min(MAX_SPEED, tortoise.speed));
  readPace.textContent = `${displaySpeed} px/s`;
  readGap.textContent = `${Math.round(dist)} px`;
  paceFill.style.width = `${Math.max(0, Math.min(100, (displaySpeed / MAX_SPEED) * 100)).toFixed(0)}%`;

  if (tortoise.state === 'tucked' || tortoise.state === 'tucking') {
    readState.textContent = 'Tucked in · Idle';
    readState.className = 'metric-val tucked';
  } else if (tortoise.state === 'emerging') {
    readState.textContent = 'Emerging again';
    readState.className = 'metric-val emerging';
  } else {
    readState.textContent = 'Mid-stride';
    readState.className = 'metric-val';
  }
}

function drawCourseGuide() {
  if (!pointer.active) return;
  const dist = Math.hypot(pointer.x - tortoise.x, pointer.y - tortoise.y);

  ctx.save();
  // Dotted pursuit line showing the honest fixed-pace gap
  if (dist > 48) {
    ctx.strokeStyle = tortoise.state === 'tucked' ? 'rgba(168, 100, 36, 0.34)' : 'rgba(92, 110, 70, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(tortoise.x, tortoise.y);
    ctx.lineTo(pointer.x, pointer.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small fixed-pace 1-second tick marks along the line (every 56 px!)
    const ang = Math.atan2(pointer.y - tortoise.y, pointer.x - tortoise.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    for (let step = MAX_SPEED; step < dist - 22; step += MAX_SPEED) {
      const tx = tortoise.x + Math.cos(ang) * step;
      const ty = tortoise.y + Math.sin(ang) * step;
      ctx.strokeStyle = 'rgba(36, 29, 23, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx - nx * 5, ty - ny * 5);
      ctx.lineTo(tx + nx * 5, ty + ny * 5);
      ctx.stroke();
    }
  }

  // Calm brass target pin at cursor position
  ctx.translate(pointer.x, pointer.y);
  ctx.strokeStyle = tortoise.state === 'tucked' ? 'rgba(168, 100, 36, 0.65)' : 'rgba(92, 110, 70, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = tortoise.state === 'tucked' ? '#a86424' : '#5c6e46';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFootprints() {
  ctx.save();
  for (const fp of footprints) {
    ctx.save();
    ctx.translate(fp.x, fp.y);
    ctx.rotate(fp.angle);
    ctx.fillStyle = `rgba(92, 74, 52, ${fp.alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny claw dabs
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.arc(7, c * 2.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawDustAndRings() {
  ctx.save();
  for (const dp of dustPuffs) {
    const a = (1 - dp.life / dp.maxLife) * 0.34;
    ctx.fillStyle = `rgba(182, 162, 132, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dp.x, dp.y, dp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const wr of wakeRings) {
    const t = wr.life / wr.maxLife;
    const a = Math.sin(t * Math.PI) * 0.5;
    ctx.strokeStyle = `rgba(92, 110, 70, ${a.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wr.x, wr.y, wr.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScutePolygon(cx, cy, rx, ry, sides, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = cx + Math.cos(a) * rx;
    const py = cy + Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const sg = ctx.createRadialGradient(cx - rx * 0.16, cy - ry * 0.16, rx * 0.08, cx, cy, Math.max(rx, ry));
  sg.addColorStop(0, '#c89c56');
  sg.addColorStop(0.55, '#8f6232');
  sg.addColorStop(0.88, '#4a301e');
  sg.addColorStop(1, '#2d1c12');
  ctx.fillStyle = sg;
  ctx.fill();

  ctx.strokeStyle = '#24160e';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Concentric botanical growth rings etched inside each scute
  ctx.strokeStyle = 'rgba(232, 198, 132, 0.34)';
  ctx.lineWidth = 0.85;
  for (const ringScale of [0.68, 0.42]) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * rx * ringScale;
      const py = cy + Math.sin(a) * ry * ringScale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
}

function drawLeg(x, y, ang, ext, swing) {
  if (ext < 0.06) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang + swing * 0.35);
  ctx.scale(ext, 0.78 + ext * 0.22);

  // Soft leg shadow
  ctx.fillStyle = 'rgba(38, 28, 18, 0.26)';
  ctx.beginPath();
  ctx.ellipse(12, 4, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scaly olive-grey limb
  const lg = ctx.createLinearGradient(-4, -8, 22, 8);
  lg.addColorStop(0, '#5a6142');
  lg.addColorStop(0.65, '#7c8259');
  lg.addColorStop(1, '#686e4a');
  ctx.fillStyle = lg;
  ctx.strokeStyle = '#333624';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(11, 0, 17, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle pebble scale dots on limb
  ctx.fillStyle = 'rgba(48, 52, 32, 0.35)';
  ctx.beginPath();
  ctx.arc(8, -3, 2.4, 0, Math.PI * 2);
  ctx.arc(15, 2.5, 2.1, 0, Math.PI * 2);
  ctx.arc(19, -2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Three ivory toenails/claws
  ctx.fillStyle = '#e7dcc2';
  for (let c = -1; c <= 1; c++) {
    ctx.beginPath();
    ctx.moveTo(25, c * 4 - 2);
    ctx.lineTo(31, c * 5);
    ctx.lineTo(25, c * 4 + 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawTortoise() {
  const ext = tortoise.ext;
  const shellW = 54;
  const shellH = 40;
  const sway = Math.sin(tortoise.gaitPhase) * (tortoise.speed / MAX_SPEED) * 0.055;

  ctx.save();
  ctx.translate(tortoise.x, tortoise.y);

  // Subtle amber idle-tuck halo ring when resting tucked inside shell
  if (tortoise.state === 'tucked' || tortoise.state === 'tucking') {
    const pulse = 1 + Math.sin(time * 2.4) * 0.04;
    ctx.strokeStyle = 'rgba(168, 100, 36, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 68 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.rotate(tortoise.angle + sway);

  // Soft warm ground contact shadow (expands subtly as legs & head extend)
  ctx.fillStyle = 'rgba(42, 32, 20, 0.34)';
  ctx.beginPath();
  ctx.ellipse(4 + ext * 4, 8, shellW + 4 + ext * 16, shellH + 3 + ext * 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Alternating diagonal scaly clawed legs
  const swingA = Math.sin(tortoise.gaitPhase) * 0.42;
  const swingB = -swingA;
  drawLeg(22, -26, -0.78, ext, swingA); // Front Left
  drawLeg(22, 26, 0.78, ext, swingB); // Front Right
  drawLeg(-22, -24, -2.35, ext, swingB); // Back Left
  drawLeg(-22, 24, 2.35, ext, swingA); // Back Right

  // 2. Stubby tail peeking out behind carapace
  if (ext > 0.14) {
    ctx.fillStyle = '#6c724d';
    ctx.strokeStyle = '#333624';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-46, -5 * ext);
    ctx.lineTo(-46 - 16 * ext, 0);
    ctx.lineTo(-46, 5 * ext);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3. Wrinkled extendable neck & curious olive head
  if (ext > 0.14) {
    const neckLen = 38 * ext;
    ctx.save();
    ctx.translate(42, 0);

    // Neck cylinder
    const ng = ctx.createLinearGradient(0, -10, neckLen, 10);
    ng.addColorStop(0, '#5a6040');
    ng.addColorStop(1, '#7c8258');
    ctx.fillStyle = ng;
    ctx.strokeStyle = '#313422';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-8, -9.5, neckLen + 8, 19, 8);
    ctx.fill();
    ctx.stroke();

    // Accordion neck wrinkle folds (more compressed when peeking out!)
    ctx.strokeStyle = 'rgba(42, 44, 28, 0.42)';
    ctx.lineWidth = 1.1;
    const wrinkleCount = 3;
    for (let i = 0; i < wrinkleCount; i++) {
      const wx = 4 + (i / wrinkleCount) * Math.max(8, neckLen - 10);
      ctx.beginPath();
      ctx.moveTo(wx, -7.5);
      ctx.quadraticCurveTo(wx - 2, 0, wx, 7.5);
      ctx.stroke();
    }

    // Rounded tortoise head
    const hx = neckLen + 6;
    ctx.fillStyle = '#757c53';
    ctx.strokeStyle = '#2d3020';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(hx, 0, 14.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle snout crest
    ctx.fillStyle = '#8b9266';
    ctx.beginPath();
    ctx.ellipse(hx + 3, -1, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy alert eyes (blink gently)
    for (const side of [-1, 1]) {
      const ey = side * 7.8;
      if (tortoise.blinking) {
        ctx.strokeStyle = '#252618';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hx + 2, ey - 1);
        ctx.lineTo(hx + 7, ey);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1b1612';
        ctx.beginPath();
        ctx.arc(hx + 5, ey, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8e6a8';
        ctx.beginPath();
        ctx.arc(hx + 5.7, ey - 0.7, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 4. Domed tortoiseshell carapace rim (marginal scutes band)
  ctx.fillStyle = '#332014';
  ctx.beginPath();
  ctx.ellipse(0, 0, shellW, shellH, 0, 0, Math.PI * 2);
  ctx.fill();

  const rimCount = 18;
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * Math.PI * 2;
    const rx = Math.cos(a) * (shellW - 4.5);
    const ry = Math.sin(a) * (shellH - 4.2);
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#784e26' : '#58381c';
    ctx.strokeStyle = '#24160c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-5, -7.5, 10, 15, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Inner carapace recessed dark plate
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath();
  ctx.ellipse(0, 0, shellW - 7.5, shellH - 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flanking costal polygonal scutes
  const costalXs = [-23, 0, 23];
  for (const cx of costalXs) {
    drawScutePolygon(cx, -17, 13.5, 11.5, 6, 0.25);
    drawScutePolygon(cx, 17, 13.5, 11.5, 6, -0.25);
  }

  // Central vertebral hexagonal scutes along spine
  drawScutePolygon(-29, 0, 12.5, 10.5, 6, 0);
  drawScutePolygon(-9.5, 0, 13.5, 11.5, 6, 0);
  drawScutePolygon(10.5, 0, 13.5, 11.5, 6, 0);
  drawScutePolygon(29.5, 0, 12, 10, 6, 0);

  // Subtle warm sun specular dome highlight on upper-left carapace
  const domeGlow = ctx.createRadialGradient(-14, -12, 4, 0, 0, shellW);
  domeGlow.addColorStop(0, 'rgba(255, 238, 198, 0.24)');
  domeGlow.addColorStop(0.5, 'rgba(255, 232, 180, 0.05)');
  domeGlow.addColorStop(1, 'rgba(20, 12, 6, 0.22)');
  ctx.fillStyle = domeGlow;
  ctx.beginPath();
  ctx.ellipse(0, 0, shellW, shellH, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render() {
  if (stoneCanvas) ctx.drawImage(stoneCanvas, 0, 0, width, height);
  drawCourseGuide();
  drawFootprints();
  drawDustAndRings();
  drawTortoise();
}

function resize() {
  width = terrace.clientWidth || window.innerWidth;
  height = terrace.clientHeight || window.innerHeight;
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildStoneTerrace();
  initTortoise();
  render();
}

function tick(ts) {
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  update(dt);
  render();
  rafId = requestAnimationFrame(tick);
}

function handlePointerMove(e) {
  const rect = terrace.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const movedDist = Math.hypot(x - pointer.x, y - pointer.y);

  pointer.active = true;
  pointer.x = x;
  pointer.y = y;

  // Reset idle timer when cursor moves meaningfully (or comes near a tucked tortoise)
  const distToTortoise = Math.hypot(x - tortoise.x, y - tortoise.y);
  if (movedDist > 2 || !pointer.seenFirstHover) {
    pointer.seenFirstHover = true;
    if (tortoise.state === 'tucked' || tortoise.state === 'tucking') {
      if (distToTortoise <= WAKE_RADIUS) {
        pointer.idleSec = 0;
      }
    } else {
      pointer.idleSec = 0;
    }
  }

  if (reducedMotion) {
    const ang = Math.atan2(y - tortoise.y, x - tortoise.x);
    tortoise.angle = ang;
    tortoise.x += Math.cos(ang) * Math.min(24, distToTortoise * 0.2);
    tortoise.y += Math.sin(ang) * Math.min(24, distToTortoise * 0.2);
    render();
  }
}

terrace.addEventListener('pointerenter', handlePointerMove);
terrace.addEventListener('pointermove', handlePointerMove);
terrace.addEventListener('pointerleave', () => {
  pointer.idleSec = IDLE_TUCK_SEC;
});

window.addEventListener('resize', resize);
resize();
if (!reducedMotion) {
  rafId = requestAnimationFrame(tick);
}
