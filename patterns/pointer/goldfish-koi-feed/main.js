const pond = document.getElementById('pond');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const readPhase = document.getElementById('readPhase');
const readDepth = document.getElementById('readDepth');
const phaseDot = document.getElementById('phaseDot');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tunable constants (referenced in pattern.json knobs)
const SWIM_SPEED = 108;
const FEED_SPEED = 175;
const TURN_RATE = 3.2;
const SEGMENT_COUNT = 12;
const SEGMENT_SPACING = 11.5;

let width = 1280;
let height = 720;
let dpr = 1;
let paperCanvas = null;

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

// Articulated sumi koi state
const koi = {
  x: 0,
  y: 0,
  angle: -0.35,
  speed: SWIM_SPEED,
  depth: 0.35, // 0 = deep under pads, 1 = right at surface
  targetDepth: 0.35,
  swimPhase: 0,
  mouthOpen: 0,
  segments: [],
  mode: 'cruise', // 'cruise' | 'rise' | 'gulp'
  gulpTimer: 0,
};

const pointer = {
  active: false,
  x: 0,
  y: 0,
};

const pellets = [];
const ripples = [];
const swirls = [];
const bubbles = [];
const pads = [];

let time = 0;
let lastTs = 0;
let rafId = 0;

function buildPaperTexture() {
  paperCanvas = document.createElement('canvas');
  paperCanvas.width = Math.ceil(width * dpr);
  paperCanvas.height = Math.ceil(height * dpr);
  const g = paperCanvas.getContext('2d');
  g.scale(dpr, dpr);

  const rand = mulberry32(73109);

  // Warm handmade washi paper base with subtle tea-wash pond pool tint
  const baseGrad = g.createRadialGradient(width * 0.56, height * 0.52, 60, width * 0.52, height * 0.52, width * 0.78);
  baseGrad.addColorStop(0, '#f3eee2');
  baseGrad.addColorStop(0.55, '#eae2d1');
  baseGrad.addColorStop(1, '#d8ceb9');
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, width, height);

  // Soft sumi-wash ambient water clouds
  const clouds = [
    [0.64, 0.58, 0.34, 'rgba(118, 138, 132, 0.14)'],
    [0.32, 0.68, 0.28, 'rgba(104, 126, 120, 0.12)'],
    [0.78, 0.28, 0.26, 'rgba(136, 152, 142, 0.11)'],
    [0.48, 0.36, 0.24, 'rgba(196, 184, 162, 0.18)'],
  ];
  for (const [cx, cy, rFrac, col] of clouds) {
    const r = width * rFrac;
    const cg = g.createRadialGradient(width * cx, height * cy, 10, width * cx, height * cy, r);
    cg.addColorStop(0, col);
    cg.addColorStop(1, 'rgba(234, 226, 209, 0)');
    g.fillStyle = cg;
    g.beginPath();
    g.ellipse(width * cx, height * cy, r, r * 0.68, 0.2, 0, Math.PI * 2);
    g.fill();
  }

  // Subtle submerged river pebbles in corners
  const stones = [
    [0.14, 0.84, 34, 22, 0.3],
    [0.2, 0.88, 22, 16, -0.4],
    [0.86, 0.18, 42, 26, 0.5],
    [0.91, 0.26, 24, 17, -0.2],
  ];
  for (const [sx, sy, rx, ry, rot] of stones) {
    g.save();
    g.translate(width * sx, height * sy);
    g.rotate(rot);
    g.fillStyle = 'rgba(72, 78, 76, 0.09)';
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Fine organic mulberry paper fibers
  g.lineCap = 'round';
  for (let i = 0; i < 650; i++) {
    const fx = rand() * width;
    const fy = rand() * height;
    const len = 8 + rand() * 24;
    const ang = rand() * Math.PI * 2;
    g.strokeStyle = rand() > 0.45 ? `rgba(122, 108, 86, ${0.03 + rand() * 0.045})` : `rgba(255, 252, 244, ${0.08 + rand() * 0.1})`;
    g.lineWidth = 0.6 + rand() * 0.7;
    g.beginPath();
    g.moveTo(fx, fy);
    g.quadraticCurveTo(fx + Math.cos(ang + 0.35) * len * 0.5, fy + Math.sin(ang + 0.35) * len * 0.5, fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    g.stroke();
  }

  // Fine paper speckle grain
  for (let i = 0; i < 1800; i++) {
    const gx = rand() * width;
    const gy = rand() * height;
    g.fillStyle = rand() > 0.5 ? `rgba(72, 62, 48, ${0.02 + rand() * 0.035})` : `rgba(255, 250, 240, ${0.05 + rand() * 0.06})`;
    const sz = 1 + rand() * 1.1;
    g.fillRect(gx, gy, sz, sz);
  }
}

function initPadsAndKoi() {
  pads.length = 0;
  // Carefully framed around the open central feeding zone (640, 360) and clear of top-left title
  pads.push(
    {
      x: width * 0.78,
      y: height * 0.24,
      r: Math.min(width, height) * 0.125,
      notch: 2.35,
      rot: 0.2,
      driftPhase: 0.4,
      toneA: '#8da487',
      toneB: '#5f765b',
      hasFlower: true,
    },
    {
      x: width * 0.87,
      y: height * 0.43,
      r: Math.min(width, height) * 0.085,
      notch: 3.1,
      rot: -0.5,
      driftPhase: 1.9,
      toneA: '#9ab093',
      toneB: '#6c8467',
      hasFlower: false,
    },
    {
      x: width * 0.29,
      y: height * 0.67,
      r: Math.min(width, height) * 0.115,
      notch: -0.55,
      rot: 0.1,
      driftPhase: 3.2,
      toneA: '#89a083',
      toneB: '#5d7358',
      hasFlower: false,
    },
    {
      x: width * 0.17,
      y: height * 0.51,
      r: Math.min(width, height) * 0.072,
      notch: 0.4,
      rot: -0.8,
      driftPhase: 4.5,
      toneA: '#a3b59c',
      toneB: '#73896e',
      hasFlower: false,
    },
    {
      x: width * 0.74,
      y: height * 0.78,
      r: Math.min(width, height) * 0.095,
      notch: -2.2,
      rot: 0.6,
      driftPhase: 2.3,
      toneA: '#849b7f',
      toneB: '#596e55',
      hasFlower: false,
    }
  );

  // Place koi cruising gracefully out from under the left-lower lily pad toward center
  koi.x = width * 0.34;
  koi.y = height * 0.56;
  koi.angle = -0.34;
  koi.speed = SWIM_SPEED;
  koi.depth = 0.28;
  koi.targetDepth = 0.28;
  koi.mode = 'cruise';
  koi.gulpTimer = 0;
  koi.mouthOpen = 0;

  koi.segments.length = 0;
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    koi.segments.push({
      x: koi.x - Math.cos(koi.angle) * i * SEGMENT_SPACING,
      y: koi.y - Math.sin(koi.angle) * i * SEGMENT_SPACING,
      angle: koi.angle,
    });
  }

  pellets.length = 0;
  ripples.length = 0;
  swirls.length = 0;
  bubbles.length = 0;
}

function addRipple(x, y, maxR, speed, alpha, lineWidth = 1.6, color = 'rgba(32, 38, 42,') {
  if (ripples.length > 42) ripples.shift();
  ripples.push({ x, y, r: 4, maxR, speed, alpha, lineWidth, color });
}

function addSwirl(x, y, radius, startAngle, strength = 1) {
  swirls.push({
    x,
    y,
    r: radius,
    angle: startAngle,
    life: 0,
    maxLife: 1.85,
    strength,
  });
}

function addBubble(x, y, r) {
  bubbles.push({
    x: x + (Math.random() - 0.5) * 20,
    y: y + (Math.random() - 0.5) * 20,
    vx: (Math.random() - 0.5) * 28,
    vy: (Math.random() - 0.5) * 28,
    r,
    life: 0,
    maxLife: 1.1 + Math.random() * 0.7,
  });
}

function dropPellet(x, y) {
  pellets.push({
    x,
    y,
    r: 6.5,
    age: 0,
    pulse: 0,
    eaten: false,
  });
  koi.mode = 'rise';
  koi.targetDepth = 1.0;

  // Immediate triple splash ring signaling the surface strike
  addRipple(x, y, 165, 96, 0.58, 2.2, 'rgba(30, 34, 38,');
  addRipple(x, y, 118, 72, 0.42, 1.5, 'rgba(186, 128, 36,');
  addRipple(x, y, 76, 52, 0.48, 1.3, 'rgba(30, 34, 38,');

  for (let i = 0; i < 6; i++) {
    addBubble(x, y, 2 + Math.random() * 2.5);
  }
}

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function triggerGulp(pellet) {
  pellet.eaten = true;
  koi.mode = 'gulp';
  koi.gulpTimer = 1.25;
  koi.mouthOpen = 1.0;
  koi.depth = 1.0;

  // Big bold calligraphic gulp ripples & twin ink-wash swirl!
  addRipple(pellet.x, pellet.y, 240, 128, 0.68, 3.0, 'rgba(26, 30, 34,');
  addRipple(pellet.x, pellet.y, 185, 96, 0.55, 2.2, 'rgba(199, 65, 38,');
  addRipple(pellet.x, pellet.y, 130, 68, 0.48, 1.8, 'rgba(26, 30, 34,');
  addRipple(pellet.x, pellet.y, 82, 46, 0.42, 1.4, 'rgba(26, 30, 34,');

  addSwirl(pellet.x, pellet.y, 34, koi.angle, 1.25);
  addSwirl(pellet.x, pellet.y, 58, koi.angle + Math.PI * 0.85, 1.0);
  addSwirl(pellet.x, pellet.y, 82, koi.angle + Math.PI * 1.45, 0.8);

  for (let i = 0; i < 14; i++) {
    addBubble(pellet.x, pellet.y, 2 + Math.random() * 3.8);
  }
}

function update(dt) {
  time += dt;

  // Determine navigation target
  const activePellet = pellets.find((p) => !p.eaten);
  let targetX;
  let targetY;
  let desiredSpeed = SWIM_SPEED;
  let desiredTurn = TURN_RATE;

  if (activePellet) {
    targetX = activePellet.x;
    targetY = activePellet.y;
    const dist = Math.hypot(targetX - koi.x, targetY - koi.y);
    desiredSpeed = dist > 70 ? FEED_SPEED : 138;
    desiredTurn = 4.6;
    koi.mode = 'rise';
    koi.targetDepth = Math.min(1, 0.58 + (1 - Math.min(1, dist / 280)) * 0.42);

    // Emit gentle pulsing rings around waiting pellet
    activePellet.age += dt;
    activePellet.pulse += dt;
    if (activePellet.pulse > 0.36) {
      activePellet.pulse = 0;
      addRipple(activePellet.x, activePellet.y, 128, 72, 0.4, 1.5, 'rgba(42, 46, 50,');
    }

    if (dist < 42) {
      triggerGulp(activePellet);
    }
  } else if (koi.mode === 'gulp') {
    koi.gulpTimer -= dt;
    // Curve dynamically right past the gulp point so the tail sweeps a rich swirl
    koi.angle += dt * 1.45;
    targetX = koi.x + Math.cos(koi.angle) * 140;
    targetY = koi.y + Math.sin(koi.angle) * 140;
    desiredSpeed = 128;
    koi.targetDepth = 0.92;
    if (koi.gulpTimer <= 0) {
      koi.mode = 'cruise';
      koi.targetDepth = 0.34;
    }
  } else if (pointer.active) {
    targetX = pointer.x;
    targetY = pointer.y;
    const dist = Math.hypot(targetX - koi.x, targetY - koi.y);
    desiredSpeed = dist < 70 ? 64 : SWIM_SPEED * 1.05;
    koi.targetDepth = 0.38;
  } else {
    // Graceful calm figure-8 cruise path across center-left pond
    targetX = width * 0.48 + Math.sin(time * 0.36) * (width * 0.2);
    targetY = height * 0.56 + Math.sin(time * 0.72) * (height * 0.14);
    desiredSpeed = SWIM_SPEED * 0.72;
    koi.targetDepth = 0.3;
  }

  // Smooth steering
  if (koi.mode !== 'gulp') {
    const desiredAngle = Math.atan2(targetY - koi.y, targetX - koi.x);
    const diff = angleDiff(koi.angle, desiredAngle);
    const maxStep = desiredTurn * dt;
    koi.angle += Math.max(-maxStep, Math.min(maxStep, diff));
  }

  koi.speed += (desiredSpeed - koi.speed) * Math.min(1, dt * 4.2);
  koi.depth += (koi.targetDepth - koi.depth) * Math.min(1, dt * 2.8);
  koi.mouthOpen = Math.max(0, koi.mouthOpen - dt * 1.6);

  koi.x += Math.cos(koi.angle) * koi.speed * dt;
  koi.y += Math.sin(koi.angle) * koi.speed * dt;

  // Keep comfortably inside frame bounds
  const pad = 70;
  if (koi.x < pad) koi.angle += dt * 2.8;
  if (koi.x > width - pad) koi.angle += dt * 2.8;
  if (koi.y < pad + 40) koi.angle += dt * 2.8;
  if (koi.y > height - pad) koi.angle += dt * 2.8;

  // Lateral undulation increases smoothly with speed
  const swimFreq = 4.2 + (koi.speed / 120) * 3.4;
  koi.swimPhase += dt * swimFreq;

  // Update 12-segment follow-the-leader spine
  koi.segments[0].x = koi.x;
  koi.segments[0].y = koi.y;
  koi.segments[0].angle = koi.angle;

  for (let i = 1; i < SEGMENT_COUNT; i++) {
    const prev = koi.segments[i - 1];
    const curr = koi.segments[i];
    const dx = prev.x - curr.x;
    const dy = prev.y - curr.y;
    const ang = Math.atan2(dy, dx);
    const swayAmp = (i / SEGMENT_COUNT) * (koi.mode === 'gulp' ? 0.16 : 0.085);
    const sway = Math.sin(koi.swimPhase - i * 0.52) * swayAmp;
    const finalAng = ang + sway;
    curr.angle = finalAng;
    curr.x = prev.x - Math.cos(finalAng) * SEGMENT_SPACING;
    curr.y = prev.y - Math.sin(finalAng) * SEGMENT_SPACING;
  }

  // Subtle trailing wake ripple when near surface
  if (koi.depth > 0.65 && Math.random() < dt * 7) {
    const tail = koi.segments[SEGMENT_COUNT - 1];
    addRipple(tail.x, tail.y, 44, 34, 0.24, 1.0, 'rgba(34, 38, 42,');
  }

  // Clean eaten pellets
  for (let i = pellets.length - 1; i >= 0; i--) {
    if (pellets[i].eaten) pellets.splice(i, 1);
  }

  // Update ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.r += rp.speed * dt;
    rp.alpha -= dt * (rp.speed / rp.maxR) * 0.62;
    if (rp.r >= rp.maxR || rp.alpha <= 0.01) ripples.splice(i, 1);
  }

  // Update ink swirls
  for (let i = swirls.length - 1; i >= 0; i--) {
    const sw = swirls[i];
    sw.life += dt;
    sw.r += dt * 44 * sw.strength;
    sw.angle += dt * 2.1;
    if (sw.life >= sw.maxLife) swirls.splice(i, 1);
  }

  // Update bubbles
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.life += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= Math.pow(0.28, dt);
    b.vy *= Math.pow(0.28, dt);
    if (b.life >= b.maxLife) bubbles.splice(i, 1);
  }

  // Update editorial readouts
  const depthMeters = (0.72 - koi.depth * 0.66).toFixed(2);
  readDepth.textContent = `Depth ${depthMeters} m`;
  if (koi.mode === 'gulp') {
    readPhase.textContent = 'Gulp ripple';
    phaseDot.className = 'phase-dot gulp';
  } else if (koi.mode === 'rise') {
    readPhase.textContent = 'Ring & rise';
    phaseDot.className = 'phase-dot ring';
  } else {
    readPhase.textContent = 'Cruising';
    phaseDot.className = 'phase-dot';
  }
}

function segmentWidth(i) {
  const t = i / (SEGMENT_COUNT - 1);
  // Plump rounded head-shoulder tapering smoothly into slender tail peduncle
  if (t < 0.22) return 15 + Math.sin((t / 0.22) * Math.PI * 0.5) * 8;
  return 23 * Math.pow(1 - (t - 0.22) / 0.85, 1.38) + 2.4;
}

function drawSumiKoi() {
  const segs = koi.segments;
  const scale = 0.9 + koi.depth * 0.22;
  const shadowOffset = 22 - koi.depth * 14;
  const bodyAlpha = 0.72 + koi.depth * 0.26;

  // Build left and right spline contours
  const leftPts = [];
  const rightPts = [];
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const s = segs[i];
    const w = segmentWidth(i) * scale;
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    leftPts.push({ x: s.x + nx * w, y: s.y + ny * w });
    rightPts.push({ x: s.x - nx * w, y: s.y - ny * w });
  }

  function traceBody(offsetX, offsetY) {
    ctx.beginPath();
    const head = segs[0];
    const snoutLen = (16 + koi.mouthOpen * 6) * scale;
    ctx.moveTo(head.x + Math.cos(head.angle) * snoutLen + offsetX, head.y + Math.sin(head.angle) * snoutLen + offsetY);
    for (let i = 0; i < leftPts.length; i++) {
      const p = leftPts[i];
      ctx.lineTo(p.x + offsetX, p.y + offsetY);
    }
    const tail = segs[SEGMENT_COUNT - 1];
    ctx.lineTo(tail.x + offsetX, tail.y + offsetY);
    for (let i = rightPts.length - 1; i >= 0; i--) {
      const p = rightPts[i];
      ctx.lineTo(p.x + offsetX, p.y + offsetY);
    }
    ctx.closePath();
  }

  ctx.save();

  // 1. Soft sumi-wash cast shadow beneath fish (tightens as it rises to surface)
  ctx.fillStyle = `rgba(38, 44, 42, ${0.14 + (1 - koi.depth) * 0.08})`;
  traceBody(shadowOffset * 0.65, shadowOffset);
  ctx.fill();

  // 2. Fluttering pleated pectoral fins & pelvic fins
  const shoulder = segs[2];
  const finFlutter = Math.sin(koi.swimPhase * 0.85) * 0.22;
  drawFin(shoulder.x, shoulder.y, shoulder.angle + 1.25 + finFlutter, 36 * scale, 18 * scale, bodyAlpha * 0.66);
  drawFin(shoulder.x, shoulder.y, shoulder.angle - 1.25 - finFlutter, 36 * scale, 18 * scale, bodyAlpha * 0.66);

  const hip = segs[6];
  drawFin(hip.x, hip.y, hip.angle + 1.45 - finFlutter * 0.5, 22 * scale, 11 * scale, bodyAlpha * 0.52);
  drawFin(hip.x, hip.y, hip.angle - 1.45 + finFlutter * 0.5, 22 * scale, 11 * scale, bodyAlpha * 0.52);

  // 3. Sweeping calligraphic forked tail fin
  const tail = segs[SEGMENT_COUNT - 1];
  const prevTail = segs[SEGMENT_COUNT - 2];
  const tailAngle = Math.atan2(tail.y - prevTail.y, tail.x - prevTail.x);
  drawTailFin(tail.x, tail.y, tailAngle, 46 * scale, bodyAlpha * 0.78);

  // 4. Ivory-parchment koi body fill with soft sumi shading
  ctx.globalAlpha = bodyAlpha;
  const bodyGrad = ctx.createLinearGradient(segs[0].x, segs[0].y, tail.x, tail.y);
  bodyGrad.addColorStop(0, '#f8f3e8');
  bodyGrad.addColorStop(0.5, '#ede4d2');
  bodyGrad.addColorStop(1, '#d9cfc0');
  ctx.fillStyle = bodyGrad;
  traceBody(0, 0);
  ctx.fill();

  // Clip interior for sumi-e Kohaku/Sanke vermilion & charcoal brush blotches
  ctx.save();
  traceBody(0, 0);
  ctx.clip();

  // Vermilion ink-wash markings
  const marks = [
    { idx: 0.7, off: -2, rx: 19, ry: 13, col: '#c84227' },
    { idx: 3.1, off: 4, rx: 24, ry: 16, col: '#c43e23' },
    { idx: 6.2, off: -3, rx: 18, ry: 13, col: '#d14c2c' },
    { idx: 8.6, off: 2, rx: 12, ry: 8, col: '#b8371e' },
  ];
  for (const m of marks) {
    const i0 = Math.floor(m.idx);
    const s = segs[Math.min(SEGMENT_COUNT - 1, i0)];
    ctx.save();
    ctx.translate(s.x - Math.sin(s.angle) * m.off * scale, s.y + Math.cos(s.angle) * m.off * scale);
    ctx.rotate(s.angle);
    ctx.fillStyle = m.col;
    ctx.beginPath();
    ctx.ellipse(0, 0, m.rx * scale, m.ry * scale, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Charcoal sumi accents (Sanke ink spots)
  const inkSpots = [
    { idx: 2.0, off: -8, rx: 9, ry: 7 },
    { idx: 4.8, off: 6, rx: 11, ry: 7 },
    { idx: 7.4, off: -5, rx: 8, ry: 6 },
  ];
  ctx.fillStyle = 'rgba(26, 28, 30, 0.88)';
  for (const sp of inkSpots) {
    const s = segs[Math.floor(sp.idx)];
    ctx.save();
    ctx.translate(s.x - Math.sin(s.angle) * sp.off * scale, s.y + Math.cos(s.angle) * sp.off * scale);
    ctx.rotate(s.angle + 0.4);
    ctx.beginPath();
    ctx.ellipse(0, 0, sp.rx * scale, sp.ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft dorsal brush ridge line
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.45)';
  ctx.lineWidth = 5 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 1; i < SEGMENT_COUNT - 2; i++) {
    if (i === 1) ctx.moveTo(segs[i].x, segs[i].y);
    else ctx.lineTo(segs[i].x, segs[i].y);
  }
  ctx.stroke();

  ctx.restore();

  // Crisp sumi ink outline stroke
  ctx.strokeStyle = 'rgba(28, 30, 32, 0.56)';
  ctx.lineWidth = 1.6;
  traceBody(0, 0);
  ctx.stroke();

  // Delicate eyes and twin sumi barbels (whiskers)
  const head = segs[0];
  const nx = -Math.sin(head.angle);
  const ny = Math.cos(head.angle);
  for (const side of [-1, 1]) {
    const ex = head.x + Math.cos(head.angle) * 5 * scale + nx * side * 12 * scale;
    const ey = head.y + Math.sin(head.angle) * 5 * scale + ny * side * 12 * scale;
    ctx.fillStyle = '#181a1c';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.7 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f2e4';
    ctx.beginPath();
    ctx.arc(ex + 0.8, ey - 0.8, 0.9 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Whisker
    const wx = head.x + Math.cos(head.angle) * 14 * scale + nx * side * 6 * scale;
    const wy = head.y + Math.sin(head.angle) * 14 * scale + ny * side * 6 * scale;
    ctx.strokeStyle = 'rgba(40, 36, 30, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(
      wx + Math.cos(head.angle + side * 0.8) * 10 * scale,
      wy + Math.sin(head.angle + side * 0.8) * 10 * scale,
      wx + Math.cos(head.angle + side * 1.15) * 16 * scale,
      wy + Math.sin(head.angle + side * 1.15) * 16 * scale
    );
    ctx.stroke();
  }

  // Open mouth ring when gulping!
  if (koi.mouthOpen > 0.1) {
    const mx = head.x + Math.cos(head.angle) * 18 * scale;
    const my = head.y + Math.sin(head.angle) * 18 * scale;
    ctx.fillStyle = `rgba(38, 22, 18, ${koi.mouthOpen * 0.8})`;
    ctx.beginPath();
    ctx.ellipse(mx, my, 5.5 * scale * koi.mouthOpen, 4 * scale * koi.mouthOpen, head.angle, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawFin(x, y, angle, len, wid, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  const fg = ctx.createLinearGradient(0, 0, len, 0);
  fg.addColorStop(0, 'rgba(244, 238, 226, 0.94)');
  fg.addColorStop(0.58, 'rgba(218, 198, 180, 0.66)');
  fg.addColorStop(1, 'rgba(192, 92, 62, 0.24)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, -wid * 0.25);
  ctx.quadraticCurveTo(len * 0.55, -wid, len, -wid * 0.2);
  ctx.quadraticCurveTo(len * 0.85, wid * 0.55, 0, wid * 0.35);
  ctx.closePath();
  ctx.fill();

  // Delicate sumi brush edge & fin ray lines
  ctx.strokeStyle = 'rgba(38, 40, 42, 0.32)';
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(42, 44, 44, 0.28)';
  ctx.lineWidth = 0.8;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(2, i * 1.6);
    ctx.lineTo(len * 0.82, i * wid * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTailFin(x, y, angle, len, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  const flutter = Math.sin(koi.swimPhase - 2.4) * 9;

  const tg = ctx.createLinearGradient(0, 0, len, 0);
  tg.addColorStop(0, 'rgba(242, 236, 224, 0.88)');
  tg.addColorStop(0.55, 'rgba(205, 86, 54, 0.42)');
  tg.addColorStop(1, 'rgba(30, 32, 34, 0.08)');
  ctx.fillStyle = tg;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.48, -22 + flutter * 0.4, len, -24 + flutter);
  ctx.quadraticCurveTo(len * 0.68, flutter * 0.6, len * 0.62, flutter * 0.45);
  ctx.quadraticCurveTo(len * 0.72, 10 + flutter * 0.7, len, 24 + flutter);
  ctx.quadraticCurveTo(len * 0.48, 22 + flutter * 0.4, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(32, 34, 36, 0.28)';
  ctx.lineWidth = 0.9;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(len * 0.86, i * 6.5 + flutter * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLilyPad(pad) {
  const driftX = Math.sin(time * 0.35 + pad.driftPhase) * 3.5;
  const driftY = Math.cos(time * 0.28 + pad.driftPhase) * 2.5;
  const px = pad.x + driftX;
  const py = pad.y + driftY;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(pad.rot + Math.sin(time * 0.22 + pad.driftPhase) * 0.03);

  // Soft cast shadow onto submerged pond floor
  ctx.fillStyle = 'rgba(42, 54, 46, 0.14)';
  ctx.beginPath();
  ctx.arc(8, 12, pad.r, pad.notch + 0.24, pad.notch + Math.PI * 2 - 0.24);
  ctx.lineTo(8, 12);
  ctx.closePath();
  ctx.fill();

  // Translucent celadon-jade leaf wash (lets shadowed koi peek faintly below!)
  ctx.globalAlpha = 0.88;
  const lg = ctx.createRadialGradient(-pad.r * 0.22, -pad.r * 0.22, pad.r * 0.1, 0, 0, pad.r);
  lg.addColorStop(0, pad.toneA);
  lg.addColorStop(1, pad.toneB);
  ctx.fillStyle = lg;

  ctx.beginPath();
  ctx.arc(0, 0, pad.r, pad.notch + 0.22, pad.notch + Math.PI * 2 - 0.22);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();

  // Subtle sumi brush rim stroke
  ctx.strokeStyle = 'rgba(44, 58, 44, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Delicate radial leaf veins
  ctx.strokeStyle = 'rgba(236, 240, 224, 0.32)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 11; i++) {
    const a = pad.notch + 0.5 + (i / 10) * (Math.PI * 2 - 1.0);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * pad.r * 0.88, Math.sin(a) * pad.r * 0.88);
    ctx.stroke();
  }

  // Optional delicate blush lotus blossom
  if (pad.hasFlower) {
    const bx = -pad.r * 0.34;
    const by = -pad.r * 0.18;
    ctx.save();
    ctx.translate(bx, by);
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.rotate((i / 7) * Math.PI * 2 + 0.2);
      ctx.fillStyle = i % 2 === 0 ? '#f6ebe2' : '#e6beb2';
      ctx.strokeStyle = 'rgba(148, 76, 66, 0.34)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(10, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#d4a23d';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawPellets() {
  for (const p of pellets) {
    ctx.save();
    ctx.translate(p.x, p.y);
    // Warm sunlit halo ring under floating food pellet
    ctx.strokeStyle = 'rgba(186, 128, 36, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 7 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Soft shadow
    ctx.fillStyle = 'rgba(34, 28, 18, 0.24)';
    ctx.beginPath();
    ctx.arc(2, 4, p.r, 0, Math.PI * 2);
    ctx.fill();

    // Golden-ochre pellet sphere
    const pg = ctx.createRadialGradient(-2, -2, 1, 0, 0, p.r);
    pg.addColorStop(0, '#f3ca6b');
    pg.addColorStop(0.65, '#c68426');
    pg.addColorStop(1, '#7a4a12');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRipples() {
  ctx.save();
  for (const rp of ripples) {
    ctx.strokeStyle = `${rp.color}${Math.max(0, rp.alpha).toFixed(3)})`;
    ctx.lineWidth = rp.lineWidth;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSwirls() {
  ctx.save();
  ctx.lineCap = 'round';
  for (const sw of swirls) {
    const t = sw.life / sw.maxLife;
    const alpha = Math.sin(t * Math.PI) * 0.56;
    ctx.strokeStyle = `rgba(30, 34, 38, ${alpha})`;
    ctx.lineWidth = (1 - t) * 4.2 + 0.8;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, sw.angle, sw.angle + Math.PI * 0.82);
    ctx.stroke();

    ctx.strokeStyle = `rgba(199, 65, 38, ${alpha * 0.58})`;
    ctx.lineWidth = (1 - t) * 2.2 + 0.5;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r * 0.78, sw.angle + Math.PI * 1.1, sw.angle + Math.PI * 1.78);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBubbles() {
  ctx.save();
  for (const b of bubbles) {
    const alpha = (1 - b.life / b.maxLife) * 0.72;
    ctx.strokeStyle = `rgba(28, 34, 38, ${alpha * 0.55})`;
    ctx.fillStyle = `rgba(255, 252, 244, ${alpha * 0.85})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function render() {
  if (paperCanvas) ctx.drawImage(paperCanvas, 0, 0, width, height);

  // Koi glides beneath the lily pads when cruising, rises slightly over shadows near surface
  drawSumiKoi();

  // Translucent lily pads float above deep koi
  for (const pad of pads) drawLilyPad(pad);

  // Surface ripples, calligraphic gulp swirls, floating pellets, bubbles
  drawSwirls();
  drawRipples();
  drawPellets();
  drawBubbles();
}

function resize() {
  width = pond.clientWidth || window.innerWidth;
  height = pond.clientHeight || window.innerHeight;
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildPaperTexture();
  initPadsAndKoi();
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

pond.addEventListener('pointermove', (e) => {
  const rect = pond.getBoundingClientRect();
  pointer.active = true;
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  if (reducedMotion) {
    koi.angle = Math.atan2(pointer.y - koi.y, pointer.x - koi.x);
    render();
  }
});

pond.addEventListener('pointerleave', () => {
  pointer.active = false;
});

pond.addEventListener('click', (e) => {
  const rect = pond.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  if (reducedMotion) {
    dropPellet(x, y);
    update(0.25);
    render();
    return;
  }
  dropPellet(x, y);
});

window.addEventListener('resize', resize);
resize();
if (!reducedMotion) {
  rafId = requestAnimationFrame(tick);
}
