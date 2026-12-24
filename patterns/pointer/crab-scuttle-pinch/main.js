const stage = document.querySelector('.stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stateLabel = document.getElementById('stateLabel');
const metricLabel = document.getElementById('metricLabel');
const chipDot = document.getElementById('chipDot');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CONFIG = {
  scuttleSpeed: 280, // fast sideways shore crab dash
  guardDuration: 0.7, // tense raised-claws anticipation window on click
  splashDuration: 1.15, // expanding bubble ring & spray visibility
  tideLineFrac: 0.30, // upper sea / surf fraction
};

let width = 1280;
let height = 720;
let dpr = 1;
let sandCache = null;

const prints = [];
const bubbles = [];
const droplets = [];
const ripples = [];

const crab = {
  x: 420,
  y: 495,
  targetX: 600,
  targetY: 480,
  dir: 1,
  gait: 0,
  guard: 0, // 0 low scuttling, 1 claws raised wide & tall
  pinch: 0, // 0 open, 1 snapped shut
  eyeRise: 0.35, // 0..1 eyestalk extension
  tilt: 0,
  lastPrintX: 420,
  lastPrintY: 495,
  pointerActive: false,
  mode: 'scuttle', // scuttle | guard | pinch
  clickClock: -1, // >= 0 during click sequence
  snapped: false,
  snapFlash: 0,
  snapX: 600,
  snapY: 410,
};

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedPrints(endX, endY) {
  prints.length = 0;
  const startX = Math.max(70, endX - 310);
  const count = 18;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const px = startX + (endX - startX) * t;
    const py = endY + Math.sin(t * Math.PI * 1.4 + 0.6) * 16;
    // Double track of crisp stippled leg tips above & below carapace
    for (const row of [-1, 1]) {
      for (const toe of [-24, -8, 8, 24]) {
        prints.push({
          x: px + toe + (row > 0 ? 4 : -4),
          y: py + row * (26 + Math.abs(toe) * 0.25),
          alpha: 0.22 + t * 0.56,
          r: 2.3 + (i % 2) * 0.6,
        });
      }
    }
  }
}

// Bake static wet/dry sand texture, shells & pebbles offscreen
function buildSandCache() {
  const off = document.createElement('canvas');
  off.width = Math.round(width * dpr);
  off.height = Math.round(height * dpr);
  const c = off.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  const seaY = height * CONFIG.tideLineFrac;

  // Wet tide-line sand gradient (damp sheen near water -> warm dry sand below)
  const sandGrad = c.createLinearGradient(0, seaY - 12, 0, height);
  sandGrad.addColorStop(0, '#a39278');
  sandGrad.addColorStop(0.24, '#bfa989');
  sandGrad.addColorStop(0.58, '#d4c1a2');
  sandGrad.addColorStop(1, '#e1d1b4');
  c.fillStyle = sandGrad;
  c.fillRect(0, 0, width, height);

  // Subtle wet sky-reflection film just below the surf line
  const sheen = c.createLinearGradient(0, seaY, 0, seaY + 135);
  sheen.addColorStop(0, 'rgba(130, 182, 188, 0.34)');
  sheen.addColorStop(0.55, 'rgba(164, 200, 198, 0.14)');
  sheen.addColorStop(1, 'rgba(164, 200, 198, 0)');
  c.fillStyle = sheen;
  c.fillRect(0, seaY, width, 135);

  const rand = mulberry32(4242);
  // Tactile sand grains
  for (let i = 0; i < 3200; i++) {
    const x = rand() * width;
    const y = seaY + rand() * (height - seaY);
    c.fillStyle =
      rand() > 0.45
        ? `rgba(116, 94, 68, ${0.06 + rand() * 0.14})`
        : `rgba(255, 248, 232, ${0.08 + rand() * 0.18})`;
    c.fillRect(x, y, 1.4, 1.4);
  }

  // Scattered tide-line pebbles
  for (let i = 0; i < 48; i++) {
    const px = rand() * width;
    const py = seaY + 26 + rand() * (height - seaY - 46);
    const rx = 2.5 + rand() * 6.5;
    const ry = 2 + rand() * 4;
    c.save();
    c.translate(px, py);
    c.rotate((rand() - 0.5) * 1.4);
    c.fillStyle = 'rgba(72, 58, 42, 0.18)';
    c.beginPath();
    c.ellipse(1.5, 2, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle =
      rand() > 0.6 ? '#8b8378' : rand() > 0.3 ? '#cbb89c' : '#655c54';
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Small pale scallop & spiral shell accents near edges (clear of center)
  const shells = [
    { x: width * 0.14, y: height * 0.84, rot: 0.4, s: 1.0 },
    { x: width * 0.86, y: height * 0.48, rot: -0.5, s: 1.15 },
    { x: width * 0.91, y: height * 0.82, rot: 0.9, s: 0.9 },
    { x: width * 0.08, y: height * 0.46, rot: -0.2, s: 0.85 },
  ];
  for (const sh of shells) {
    c.save();
    c.translate(sh.x, sh.y);
    c.rotate(sh.rot);
    c.scale(sh.s, sh.s);
    c.fillStyle = 'rgba(72, 58, 42, 0.16)';
    c.beginPath();
    c.arc(2, 3, 12, Math.PI, 0);
    c.fill();
    c.fillStyle = '#e8dfd0';
    c.strokeStyle = '#9f907a';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(0, 7);
    c.arc(0, 0, 12, Math.PI * 1.12, -0.12);
    c.closePath();
    c.fill();
    c.stroke();
    // Ribs
    c.strokeStyle = 'rgba(130, 114, 92, 0.42)';
    c.lineWidth = 1;
    for (let a = -0.8; a <= 0.8; a += 0.4) {
      c.beginPath();
      c.moveTo(0, 6);
      c.lineTo(Math.sin(a) * 11, -Math.cos(a) * 10);
      c.stroke();
    }
    c.restore();
  }

  sandCache = off;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!crab.pointerActive && crab.clickClock < 0) {
    crab.x = width * 0.34;
    crab.y = height * 0.69;
    crab.lastPrintX = crab.x;
    crab.lastPrintY = crab.y;
  }
  seedPrints(crab.x, crab.y);
  buildSandCache();
}

function addPrintCluster() {
  for (const row of [-1, 1]) {
    for (const toe of [-24, -8, 8, 24]) {
      prints.push({
        x: crab.x + toe + (row > 0 ? 4 : -4),
        y: crab.y + row * (26 + Math.abs(toe) * 0.25),
        alpha: 0.72,
        r: 2.4 + Math.random() * 0.6,
      });
    }
  }
  while (prints.length > 260) prints.shift();
}

function spawnPinchSplash(sx, sy) {
  crab.snapX = sx;
  crab.snapY = sy;
  crab.snapFlash = 1;

  // Two concentric wet-sand ripple rings
  ripples.push({ x: sx, y: sy, r: 22, maxR: 205, life: 0, maxLife: 1.0, w: 3.4 });
  ripples.push({ x: sx, y: sy, r: 10, maxR: 152, life: -0.05, maxLife: 0.88, w: 2.0 });

  // Glossy iridescent bubble ring exploding outward AROUND the snapped claws & eyes
  const bubbleCount = 26;
  for (let i = 0; i < bubbleCount; i++) {
    const angle = (i / bubbleCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
    const speed = 215 + Math.random() * 80;
    bubbles.push({
      x: sx + Math.cos(angle) * 26,
      y: sy + Math.sin(angle) * 26,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 6.5 + Math.random() * 10.5,
      life: 0,
      maxLife: 1.0 + Math.random() * 0.42,
      tint: i % 3 === 0 ? 'rgba(205, 248, 255, 0.30)' : i % 3 === 1 ? 'rgba(255, 232, 242, 0.26)' : 'rgba(240, 252, 255, 0.34)',
    });
  }

  // Crisp saltwater spray droplets arcing farther out
  for (let i = 0; i < 24; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 180 + Math.random() * 170;
    droplets.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      r: 2.4 + Math.random() * 3.6,
      life: 0,
      maxLife: 0.72 + Math.random() * 0.3,
    });
  }
}

stage.addEventListener('pointermove', (e) => {
  if (crab.clickClock >= 0 && crab.clickClock < CONFIG.guardDuration + 0.5) return;
  const rect = stage.getBoundingClientRect();
  crab.pointerActive = true;
  crab.targetX = Math.max(95, Math.min(width - 95, e.clientX - rect.left));
  crab.targetY = Math.max(height * CONFIG.tideLineFrac + 95, Math.min(height - 95, e.clientY - rect.top));
});

stage.addEventListener('click', (e) => {
  const rect = stage.getBoundingClientRect();
  const cx = Math.max(120, Math.min(width - 120, e.clientX - rect.left));
  const cy = Math.max(height * CONFIG.tideLineFrac + 125, Math.min(height - 95, e.clientY - rect.top));
  crab.pointerActive = true;
  crab.targetX = cx;
  // Center bubble ring right around the snapped pincers overhead
  crab.targetY = Math.max(height * CONFIG.tideLineFrac + 225, cy);
  crab.clickClock = 0;
  crab.snapped = false;
  if (reducedMotion) {
    crab.x = crab.targetX;
    crab.y = crab.targetY;
    crab.pinch = 1;
    crab.guard = 0.25;
    crab.eyeRise = 1;
    spawnPinchSplash(crab.x, crab.y - 78);
    stateLabel.textContent = 'Pinch Splash';
    metricLabel.textContent = 'Bubble Ring';
    chipDot.className = 'chip-dot pinch';
  }
});

let elapsed = 0;
let lastTime = performance.now();

function update(dt) {
  elapsed += dt;
  const scale = width / 1280;

  if (!reducedMotion && crab.clickClock >= 0) {
    crab.clickClock += dt;

    if (crab.clickClock < CONFIG.guardDuration) {
      // Phase 1: Unmistakable GUARD POSE — move swiftly toward click spot, hoist claws high & wide!
      crab.mode = 'guard';
      const dx = crab.targetX - crab.x;
      const dy = crab.targetY - crab.y;
      crab.x += dx * Math.min(1, dt * 6.5);
      crab.y += dy * Math.min(1, dt * 6.5);
      if (Math.hypot(crab.x - crab.lastPrintX, crab.y - crab.lastPrintY) > 22 * scale) {
        addPrintCluster();
        crab.lastPrintX = crab.x;
        crab.lastPrintY = crab.y;
      }
      crab.guard += (1 - crab.guard) * Math.min(1, dt * 11);
      crab.pinch += (0 - crab.pinch) * Math.min(1, dt * 12);
      crab.eyeRise += (1 - crab.eyeRise) * Math.min(1, dt * 10);
      crab.tilt += (0 - crab.tilt) * Math.min(1, dt * 10);
      crab.gait += dt * 4;
      stateLabel.textContent = 'Guard Pose';
      metricLabel.textContent = 'Claws Raised';
      chipDot.className = 'chip-dot guard';
    } else if (crab.clickClock < CONFIG.guardDuration + CONFIG.splashDuration) {
      // Phase 2: SNAP! PINCH SPLASH & BUBBLE RING!
      crab.mode = 'pinch';
      if (!crab.snapped) {
        crab.snapped = true;
        spawnPinchSplash(crab.x, crab.y - 84 * scale);
      }
      crab.pinch += (1 - crab.pinch) * Math.min(1, dt * 22);
      crab.guard += (0.85 - crab.guard) * Math.min(1, dt * 8);
      crab.eyeRise += (0.88 - crab.eyeRise) * Math.min(1, dt * 8);
      crab.snapFlash = Math.max(0, crab.snapFlash - dt * 2.6);
      stateLabel.textContent = 'Pinch Splash';
      metricLabel.textContent = 'Bubble Ring';
      chipDot.className = 'chip-dot pinch';
    } else {
      // Return to live scuttling tracking after splash finishes
      crab.clickClock = -1;
      crab.pinch = 0;
    }
  } else if (!crab.pointerActive) {
    // Initial ambient sideways scuttle & fresh prints on load (Frame 0!)
    crab.mode = 'scuttle';
    crab.guard = 0.14;
    crab.pinch = 0;
    crab.eyeRise = 0.48;
    if (!reducedMotion) {
      crab.x += 18 * dt * scale;
      if (crab.x > width * 0.48) {
        crab.x = width * 0.34;
        seedPrints(crab.x, crab.y);
      }
      crab.gait += dt * 9.5;
      crab.tilt = Math.sin(crab.gait * 0.5) * 0.05;
      if (Math.hypot(crab.x - crab.lastPrintX, crab.y - crab.lastPrintY) > 20 * scale) {
        addPrintCluster();
        crab.lastPrintX = crab.x;
        crab.lastPrintY = crab.y;
      }
    }
    stateLabel.textContent = 'Scuttling';
    metricLabel.textContent = 'Prints Active';
    chipDot.className = 'chip-dot';
  } else if (!reducedMotion) {
    // Pointer follow sideways scuttle, settling to guard pose when still
    const dx = crab.targetX - crab.x;
    const dy = crab.targetY - crab.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      crab.mode = 'scuttle';
      crab.dir = dx >= 0 ? 1 : -1;
      const step = Math.min(dist, CONFIG.scuttleSpeed * scale * dt);
      crab.x += (dx / dist) * step;
      crab.y += (dy / dist) * step;
      crab.gait += dt * 16;
      crab.guard += (0.28 - crab.guard) * Math.min(1, dt * 6);
      crab.pinch += (0 - crab.pinch) * Math.min(1, dt * 8);
      crab.eyeRise += (0.65 - crab.eyeRise) * Math.min(1, dt * 6);
      crab.tilt = crab.dir * 0.06;
      if (Math.hypot(crab.x - crab.lastPrintX, crab.y - crab.lastPrintY) > 20 * scale) {
        addPrintCluster();
        crab.lastPrintX = crab.x;
        crab.lastPrintY = crab.y;
      }
      stateLabel.textContent = 'Scuttling';
      metricLabel.textContent = 'Sideways Gait';
      chipDot.className = 'chip-dot';
    } else {
      crab.mode = 'guard';
      crab.guard += (0.92 - crab.guard) * Math.min(1, dt * 6);
      crab.pinch += (0 - crab.pinch) * Math.min(1, dt * 8);
      crab.eyeRise += (1 - crab.eyeRise) * Math.min(1, dt * 6);
      crab.tilt += (0 - crab.tilt) * Math.min(1, dt * 8);
      stateLabel.textContent = 'Guard Pose';
      metricLabel.textContent = 'Claws Raised';
      chipDot.className = 'chip-dot guard';
    }
  }

  // Softly fade oldest sand prints
  for (const p of prints) {
    p.alpha = Math.max(0.08, p.alpha - dt * 0.015);
  }

  // Update expanding splash bubbles
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.life += dt;
    if (b.life >= b.maxLife) {
      bubbles.splice(i, 1);
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= Math.pow(0.28, dt);
    b.vy *= Math.pow(0.28, dt);
    b.r += 9 * dt;
  }

  // Update spray droplets
  for (let i = droplets.length - 1; i >= 0; i--) {
    const d = droplets[i];
    d.life += dt;
    if (d.life >= d.maxLife) {
      droplets.splice(i, 1);
      continue;
    }
    d.vy += 260 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
  }

  // Update concentric ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.life += dt;
    if (r.life >= r.maxLife) {
      ripples.splice(i, 1);
      continue;
    }
    if (r.life > 0) {
      const t = r.life / r.maxLife;
      r.r = 14 + (r.maxR - 14) * (1 - Math.pow(1 - t, 2.4));
    }
  }
}

function drawTideWater() {
  const seaY = height * CONFIG.tideLineFrac;
  const lap = Math.sin(elapsed * 1.4) * 10;

  // Deep-to-shallow sea-teal gradient across upper band
  const seaGrad = ctx.createLinearGradient(0, 0, 0, seaY + 26);
  seaGrad.addColorStop(0, '#164d5b');
  seaGrad.addColorStop(0.62, '#246f7e');
  seaGrad.addColorStop(1, '#4b98a2');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  for (let x = width; x >= -16; x -= 20) {
    const wave =
      Math.sin(x * 0.008 + elapsed * 1.1) * 11 +
      Math.cos(x * 0.019 - elapsed * 0.8) * 5;
    ctx.lineTo(x, seaY + lap + wave);
  }
  ctx.closePath();
  ctx.fillStyle = seaGrad;
  ctx.fill();

  // Gentle pale lacy surf edge scalloped along the tide line
  ctx.strokeStyle = 'rgba(241, 248, 247, 0.88)';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = 0; x <= width + 20; x += 20) {
    const wave =
      Math.sin(x * 0.008 + elapsed * 1.1) * 11 +
      Math.cos(x * 0.019 - elapsed * 0.8) * 5;
    const y = seaY + lap + wave;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Second trailing foam ribbon slightly shallower
  ctx.strokeStyle = 'rgba(232, 246, 246, 0.42)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let x = 0; x <= width + 20; x += 20) {
    const wave =
      Math.sin(x * 0.008 + elapsed * 1.1 + 0.6) * 9 +
      Math.cos(x * 0.017 - elapsed * 0.7) * 4;
    const y = seaY - 18 + lap * 0.65 + wave;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPrints() {
  for (const p of prints) {
    ctx.fillStyle = `rgba(92, 74, 52, ${p.alpha})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r * 1.25, p.r * 0.78, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Subtle sunlit inner rim on wet print dimple
    ctx.fillStyle = `rgba(244, 232, 206, ${p.alpha * 0.38})`;
    ctx.beginPath();
    ctx.arc(p.x - 0.8, p.y - 0.8, p.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRipples() {
  for (const r of ripples) {
    if (r.life <= 0) continue;
    const alpha = Math.max(0, 1 - r.life / r.maxLife) * 0.72;
    ctx.save();
    ctx.strokeStyle = `rgba(242, 250, 252, ${alpha})`;
    ctx.lineWidth = r.w * (1 - r.life / r.maxLife * 0.5);
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawCrab(scale) {
  const lift = crab.guard * 8 * scale;
  ctx.save();
  ctx.translate(crab.x, crab.y);

  // Soft cast shadow on wet sand
  ctx.fillStyle = 'rgba(66, 52, 34, 0.24)';
  ctx.beginPath();
  ctx.ellipse(4 * scale, 14 * scale + lift * 0.35, 58 * scale, 26 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -lift * 0.5);
  ctx.rotate(crab.tilt);

  // Walking legs (4 per side) with lively sideways scuttle gait!
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const phase = crab.gait + i * 1.1 + (side > 0 ? Math.PI * 0.5 : 0);
      const swing = crab.mode === 'scuttle' ? Math.sin(phase) * 9 * scale : Math.sin(elapsed * 2 + i) * 1.5;
      const spreadY = (-14 + i * 12) * scale;
      const kneeX = side * (58 + (i === 1 || i === 2 ? 12 : 4)) * scale;
      const kneeY = spreadY + (-10 - crab.guard * 5) * scale + swing * 0.45;
      const footX = side * (78 + (i === 1 || i === 2 ? 18 : 6)) * scale + swing * 0.7;
      const footY = spreadY + (22 - crab.guard * 6) * scale + (i === 3 ? 6 : 0);

      // Dark outline for tactile leg definition
      ctx.strokeStyle = '#6c291b';
      ctx.lineWidth = 8.4 * scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 34 * scale, spreadY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      // Coral-ochre segmented leg fill
      ctx.strokeStyle = i % 2 === 0 ? '#c85838' : '#b74b2e';
      ctx.lineWidth = 5.4 * scale;
      ctx.beginPath();
      ctx.moveTo(side * 34 * scale, spreadY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      // Pale chitin tip
      ctx.strokeStyle = '#ebd4b4';
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.moveTo(kneeX + (footX - kneeX) * 0.7, kneeY + (footY - kneeY) * 0.7);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    }
  }

  // Big asymmetrical chelipeds (claws) — low when scuttling, hoisted wide in Guard Pose, slammed together on Pinch!
  for (const side of [-1, 1]) {
    const big = side === 1 ? 1.08 : 0.96; // natural shore crab asymmetry
    // Guard hoists both claws straight up & flared; pinch slams tips together directly overhead!
    const raiseT = crab.guard;
    const pinchT = crab.pinch;

    const shoulderX = side * 34 * scale;
    const shoulderY = -16 * scale;
    const elbowX = side * (56 - pinchT * 14) * scale;
    const elbowY = (-30 - raiseT * 26 - pinchT * 6) * scale;
    const wristX = side * (46 + raiseT * 14 - pinchT * 46) * scale;
    const wristY = (-36 - raiseT * 48 - pinchT * 6) * scale;

    // Arm segment
    ctx.strokeStyle = '#6c291b';
    ctx.lineWidth = 14 * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(wristX, wristY);
    ctx.stroke();

    ctx.strokeStyle = '#cc5a39';
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(wristX, wristY);
    ctx.stroke();

    // Pincer head
    ctx.save();
    ctx.translate(wristX, wristY);
    const clawAngle = side * (0.45 - raiseT * 0.55 + pinchT * 0.55) - Math.PI / 2;
    ctx.rotate(clawAngle);
    ctx.scale(big * scale, big * scale);

    // Wide open jaw angle in guard pose, clamped shut on pinch!
    const jaw = (0.28 + raiseT * 0.42) * (1 - pinchT * 0.96);

    // Lower jaw (cream tipped)
    ctx.save();
    ctx.rotate(jaw);
    ctx.fillStyle = '#cf5c3a';
    ctx.strokeStyle = '#6c291b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(16, 6, 20, 9.5, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0dac0';
    ctx.beginPath();
    ctx.ellipse(28, 4, 9, 4.2, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Upper jaw (brighter vermilion)
    ctx.save();
    ctx.rotate(-jaw);
    ctx.fillStyle = '#df6844';
    ctx.strokeStyle = '#6c291b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(17, -6, 21, 10, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5e4cd';
    ctx.beginPath();
    ctx.ellipse(29, -4, 9.5, 4.4, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Rounded claw palm
    ctx.fillStyle = '#bf4f31';
    ctx.strokeStyle = '#6c291b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 14, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // Scalloped shore-crab carapace shell
  const shellGrad = ctx.createRadialGradient(-10 * scale, -14 * scale, 6 * scale, 0, 0, 52 * scale);
  shellGrad.addColorStop(0, '#e37e52');
  shellGrad.addColorStop(0.55, '#be4c2f');
  shellGrad.addColorStop(1, '#7c2e1d');
  ctx.fillStyle = shellGrad;
  ctx.strokeStyle = '#572013';
  ctx.lineWidth = 2.4 * scale;

  ctx.beginPath();
  ctx.moveTo(-48 * scale, -6 * scale);
  ctx.quadraticCurveTo(-40 * scale, -30 * scale, -18 * scale, -28 * scale);
  ctx.lineTo(18 * scale, -28 * scale);
  ctx.quadraticCurveTo(40 * scale, -30 * scale, 48 * scale, -6 * scale);
  ctx.quadraticCurveTo(44 * scale, 22 * scale, 20 * scale, 27 * scale);
  ctx.lineTo(-20 * scale, 27 * scale);
  ctx.quadraticCurveTo(-44 * scale, 22 * scale, -48 * scale, -6 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Naturalistic carapace mottled spots & subtle ridge groove
  ctx.strokeStyle = 'rgba(84, 28, 16, 0.36)';
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.moveTo(-22 * scale, -4 * scale);
  ctx.quadraticCurveTo(0, 6 * scale, 22 * scale, -4 * scale);
  ctx.stroke();

  ctx.fillStyle = 'rgba(246, 204, 166, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-18 * scale, -12 * scale, 7 * scale, 4 * scale, -0.3, 0, Math.PI * 2);
  ctx.ellipse(16 * scale, -10 * scale, 6 * scale, 3.5 * scale, 0.3, 0, Math.PI * 2);
  ctx.ellipse(0, 12 * scale, 9 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Prominent eyes on upright stalks!
  const stalkH = (16 + crab.eyeRise * 15) * scale;
  for (const side of [-1, 1]) {
    const sx = side * 18 * scale;
    const sy = -24 * scale;
    const ex = sx + side * (2 + crab.eyeRise * 3) * scale;
    const ey = sy - stalkH;
    ctx.strokeStyle = '#6c291b';
    ctx.lineWidth = 6.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = '#d46b47';
    ctx.lineWidth = 3.8 * scale;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Glossy black eye bead
    ctx.fillStyle = '#12181a';
    ctx.beginPath();
    ctx.arc(ex, ey, 5.4 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(ex - 1.6 * scale, ey - 1.8 * scale, 2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tension arc lines flanking raised claws in Guard Pose (clearly readable wind-up!)
  if (crab.mode === 'guard' && crab.guard > 0.65) {
    const pulse = 0.72 + Math.sin(elapsed * 14) * 0.22;
    ctx.strokeStyle = `rgba(255, 249, 236, ${pulse})`;
    ctx.lineWidth = 3.2 * scale;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 64 * scale, -84 * scale, 30 * scale, side > 0 ? -1.15 : Math.PI - 0.55, side > 0 ? 0.55 : Math.PI + 1.15);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawSplashAndBubbles(scale) {
  // Crisp snap impact flash starburst at pinch point
  if (crab.snapFlash > 0.04) {
    ctx.save();
    ctx.translate(crab.snapX, crab.snapY);
    ctx.globalAlpha = crab.snapFlash;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.6 * scale;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const r0 = 10 * scale;
      const r1 = (34 + (1 - crab.snapFlash) * 32) * scale;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 14 * scale * crab.snapFlash, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Spray droplets
  for (const d of droplets) {
    const a = Math.max(0, 1 - d.life / d.maxLife);
    ctx.fillStyle = `rgba(236, 250, 252, ${a * 0.9})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Iridescent glossy bubble ring!
  for (const b of bubbles) {
    const a = Math.max(0, 1 - Math.pow(b.life / b.maxLife, 2.2));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = b.tint;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rim specular crescent highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.ellipse(b.x - b.r * 0.34, b.y - b.r * 0.34, b.r * 0.32, b.r * 0.16, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function draw() {
  const scale = width / 1280;
  ctx.clearRect(0, 0, width, height);
  if (sandCache) {
    ctx.drawImage(sandCache, 0, 0, width, height);
  }
  drawTideWater();
  drawPrints();
  drawRipples();
  drawCrab(scale);
  drawSplashAndBubbles(scale);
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
