const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const readHeel = document.getElementById('readHeel');
const readDist = document.getElementById('readDist');
const readPhase = document.getElementById('readPhase');
const trackFill = document.getElementById('trackFill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tunable constants (referenced in pattern.json knobs)
const GUST_FORCE = 740;
const WATER_DRAG = 1.65;
const CURRENT_SPEED = 14;
const HEEL_STRENGTH = 0.56;
const COURSE_LENGTH_CM = 120;

let width = 1280;
let height = 720;
let dpr = 1;

// Channel geometry updated on resize
const channel = {
  top: 0,
  bottom: 0,
  midY: 0,
  halfH: 0,
  startX: 0,
  drainX: 0,
  kerbTop: 0,
};

let bgCanvas = null;

// Deterministic PRNG for procedural textures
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

// Simulation state
const boat = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  heel: 0.04,
  heelVel: 0,
  heading: 0.03,
  sailBillow: 0.15,
  bobPhase: 0,
  finished: false,
  tapBounce: 0,
};

const pointer = {
  active: false,
  x: 0,
  y: 0,
  prevX: 0,
  prevY: 0,
  vx: 0,
  vy: 0,
  gustEnergy: 0,
  gustX: 0,
  gustY: 0,
  hoverMoves: 0,
  hoveredAt: 0,
  movedSecond: false,
};

let time = 0;
let lastTs = 0;
let rafId = 0;

// Autumn leaves drifting in the gutter
const leaves = [];
// Rain streaks & surface ripples
const raindrops = [];
const ripples = [];
// Wind ribbons puffing from the cursor
const windStreaks = [];
// Foam / splash beads
const splashes = [];
// Persistent subtle wake trail behind the stern
const wake = [];

function computeGeometry() {
  channel.kerbTop = Math.round(height * 0.27);
  channel.top = Math.round(height * 0.39);
  channel.bottom = Math.round(height * 0.85);
  channel.midY = (channel.top + channel.bottom) * 0.5;
  channel.halfH = (channel.bottom - channel.top) * 0.5;
  channel.startX = Math.round(width * 0.16);
  channel.drainX = Math.round(width * 0.855);
}

function buildStaticBackground() {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = Math.ceil(width * dpr);
  bgCanvas.height = Math.ceil(height * dpr);
  const g = bgCanvas.getContext('2d');
  g.scale(dpr, dpr);

  const rand = mulberry32(41029);

  // 1. Upper sidewalk & dry slate zone behind header
  const sidewalkGrad = g.createLinearGradient(0, 0, 0, channel.kerbTop);
  sidewalkGrad.addColorStop(0, '#181e25');
  sidewalkGrad.addColorStop(0.75, '#252d36');
  sidewalkGrad.addColorStop(1, '#2f3842');
  g.fillStyle = sidewalkGrad;
  g.fillRect(0, 0, width, channel.kerbTop);

  // Faint wet pavement flagstones above kerb
  g.strokeStyle = 'rgba(10, 14, 18, 0.36)';
  g.lineWidth = 1.5;
  for (let x = 110; x < width; x += 210) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x - 16, channel.kerbTop);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, channel.kerbTop * 0.55);
  g.lineTo(width, channel.kerbTop * 0.55);
  g.stroke();

  // 2. Chiseled limestone kerbstone block along channel top
  const kerbGrad = g.createLinearGradient(0, channel.kerbTop, 0, channel.top);
  kerbGrad.addColorStop(0, '#5a6269');
  kerbGrad.addColorStop(0.24, '#4c545b');
  kerbGrad.addColorStop(0.78, '#394148');
  kerbGrad.addColorStop(1, '#232b32');
  g.fillStyle = kerbGrad;
  g.fillRect(0, channel.kerbTop, width, channel.top - channel.kerbTop);

  // Kerb bevel highlight
  g.fillStyle = 'rgba(218, 226, 232, 0.24)';
  g.fillRect(0, channel.kerbTop, width, 2);

  // Kerb joint seams & painted start/drain ticks
  const jointStep = Math.max(145, width * 0.14);
  for (let x = jointStep * 0.7; x < width; x += jointStep) {
    g.fillStyle = 'rgba(14, 18, 22, 0.55)';
    g.fillRect(x, channel.kerbTop, 2.5, channel.top - channel.kerbTop);
    g.fillStyle = 'rgba(205, 214, 222, 0.08)';
    g.fillRect(x + 2.5, channel.kerbTop, 1.5, channel.top - channel.kerbTop);
  }

  // Painted chalk/enamel race kerb markings
  drawKerbStripe(g, channel.startX - 58, '#e8e0cf', 'START');
  drawKerbStripe(g, channel.drainX - 88, '#de6833', 'DRAIN');

  // Subtle tick scale along lower lip of kerbstone
  const span = channel.drainX - channel.startX;
  g.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  g.textAlign = 'center';
  for (let cm = 0; cm <= COURSE_LENGTH_CM; cm += 20) {
    const tx = channel.startX + (cm / COURSE_LENGTH_CM) * span;
    g.fillStyle = 'rgba(232, 224, 207, 0.42)';
    g.fillRect(tx - 0.75, channel.top - 12, 1.5, 10);
    g.fillStyle = 'rgba(232, 224, 207, 0.52)';
    g.fillText(`${cm}`, tx, channel.top - 18);
  }

  // 3. Wet asphalt road shoulder below gutter
  const roadGrad = g.createLinearGradient(0, channel.bottom, 0, height);
  roadGrad.addColorStop(0, '#222b33');
  roadGrad.addColorStop(0.28, '#1a2127');
  roadGrad.addColorStop(1, '#12171c');
  g.fillStyle = roadGrad;
  g.fillRect(0, channel.bottom, width, height - channel.bottom);

  // Damp asphalt sheen band
  g.fillStyle = 'rgba(130, 165, 188, 0.07)';
  g.fillRect(0, channel.bottom + 2, width, 16);

  // Aggregate mineral grain across kerb & road
  for (let i = 0; i < 2400; i++) {
    const gx = rand() * width;
    const gy = rand() * height;
    if (gy > channel.top && gy < channel.bottom) continue;
    const light = rand() > 0.48;
    g.fillStyle = light ? `rgba(220,226,232,${0.02 + rand() * 0.05})` : `rgba(8,10,13,${0.06 + rand() * 0.1})`;
    const sz = 1 + rand() * 1.4;
    g.fillRect(gx, gy, sz, sz);
  }

  // Subtle puddle reflections on sidewalk
  for (let i = 0; i < 6; i++) {
    const px = 80 + rand() * (width - 160);
    const py = channel.kerbTop * (0.2 + rand() * 0.65);
    const pr = 40 + rand() * 75;
    const pg = g.createRadialGradient(px, py, 2, px, py, pr);
    pg.addColorStop(0, 'rgba(140, 182, 208, 0.08)');
    pg.addColorStop(1, 'rgba(140, 182, 208, 0)');
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(px, py, pr * 1.8, pr * 0.42, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function drawKerbStripe(g, x, color, label) {
  const y = channel.kerbTop + 14;
  g.fillStyle = color;
  g.globalAlpha = 0.88;
  g.fillRect(x, y, 42, 4);
  g.globalAlpha = 0.78;
  g.font = '700 10px "Inter Var", system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(label, x, y + 18);
  g.globalAlpha = 1;
}

function initSceneEntities() {
  resetBoat();
  leaves.length = 0;
  const span = channel.drainX - channel.startX;
  leaves.push(
    {
      x: channel.startX + span * 0.42,
      y: channel.midY - channel.halfH * 0.24,
      vx: 6,
      vy: 0,
      angle: 0.45,
      vAngle: 0.08,
      scale: 1.08,
      hue: 'maple',
      colorA: '#c95628',
      colorB: '#8e3214',
      vein: '#f2b27c',
    },
    {
      x: channel.startX + span * 0.67,
      y: channel.midY + channel.halfH * 0.34,
      vx: 9,
      vy: 0,
      angle: -1.1,
      vAngle: -0.06,
      scale: 0.92,
      hue: 'ochre',
      colorA: '#d49a3a',
      colorB: '#8f5e1c',
      vein: '#f5dca4',
    },
    {
      x: channel.startX + span * 0.24,
      y: channel.midY + channel.halfH * 0.56,
      vx: 4,
      vy: 0,
      angle: 2.15,
      vAngle: 0.04,
      scale: 0.72,
      hue: 'olive',
      colorA: '#7a8347',
      colorB: '#4e5529',
      vein: '#c5cf8e',
    }
  );

  raindrops.length = 0;
  const rand = mulberry32(9901);
  for (let i = 0; i < 68; i++) {
    raindrops.push({
      x: rand() * width,
      y: rand() * height,
      len: 14 + rand() * 20,
      speed: 520 + rand() * 260,
      alpha: 0.14 + rand() * 0.2,
    });
  }

  ripples.length = 0;
  for (let i = 0; i < 6; i++) {
    ripples.push({
      x: channel.startX + rand() * (channel.drainX - channel.startX),
      y: channel.top + 26 + rand() * (channel.bottom - channel.top - 52),
      r: 8 + rand() * 26,
      maxR: 34 + rand() * 20,
      alpha: 0.32 * (1 - rand() * 0.5),
      speed: 22 + rand() * 14,
      color: 'rgba(186, 222, 240,',
    });
  }

  windStreaks.length = 0;
  splashes.length = 0;
  wake.length = 0;
}

function resetBoat() {
  boat.x = channel.startX;
  boat.y = channel.midY - channel.halfH * 0.06;
  boat.vx = 0;
  boat.vy = 0;
  boat.heel = 0.04;
  boat.heelVel = 0;
  boat.heading = 0.02;
  boat.sailBillow = 0.14;
  boat.finished = false;
  boat.tapBounce = 0;
  pointer.hoverMoves = 0;
  pointer.hoveredAt = 0;
  pointer.movedSecond = false;
  pointer.gustEnergy = 0;
  wake.length = 0;
  splashes.length = 0;
  windStreaks.length = 0;
}

function spawnRipple(x, y, maxR = 46, speed = 44, alpha = 0.45, color = 'rgba(220, 240, 250,') {
  if (ripples.length > 40) ripples.shift();
  ripples.push({ x, y, r: 4, maxR, alpha, speed, color });
}

function spawnWindGust(originX, originY, dirX, dirY, power = 1) {
  const angle = Math.atan2(dirY, dirX);
  const count = Math.min(7, Math.round(3 + power * 4));
  for (let i = 0; i < count; i++) {
    if (windStreaks.length > 46) windStreaks.shift();
    const spread = (Math.random() - 0.5) * 74;
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const sx = originX + nx * spread - Math.cos(angle) * (10 + Math.random() * 24);
    const sy = originY + ny * spread - Math.sin(angle) * (10 + Math.random() * 24);
    windStreaks.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * (240 + Math.random() * 160) * Math.max(0.75, power),
      vy: Math.sin(angle) * (240 + Math.random() * 160) * Math.max(0.75, power),
      life: 0,
      maxLife: 0.62 + Math.random() * 0.34,
      len: 54 + Math.random() * 68,
      curve: (Math.random() - 0.5) * 34,
    });
  }
}

function spawnSplash(x, y, count = 12, speedScale = 1) {
  for (let i = 0; i < count; i++) {
    if (splashes.length > 60) splashes.shift();
    const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 1.7;
    const spd = (35 + Math.random() * 95) * speedScale;
    splashes.push({
      x,
      y,
      vx: Math.cos(ang) * spd - 16,
      vy: Math.sin(ang) * spd,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.42,
      r: 1.8 + Math.random() * 3.1,
    });
  }
}

function triggerGustFromPointer(strength = 1) {
  if (boat.finished) return;
  // Wind direction: from cursor toward boat, biased forward down the gutter if blowing from behind/above
  let dx = boat.x - pointer.x;
  let dy = boat.y - pointer.y;
  const dist = Math.hypot(dx, dy) || 1;
  dx /= dist;
  dy /= dist;

  // When hovering ahead of the boat (center of viewport on entry), swirl breeze into a forward-angled gust
  if (pointer.x > boat.x - 40 && Math.abs(pointer.vx) < 20) {
    dx = 0.92;
    dy = (boat.y - pointer.y) * 0.002 + 0.14;
  }

  const gustX = pointer.x < boat.x ? pointer.x : Math.max(channel.startX - 40, boat.x - 165);
  const gustY = pointer.x < boat.x ? pointer.y : Math.min(channel.bottom - 30, boat.y + 42);
  pointer.gustX = gustX;
  pointer.gustY = gustY;
  pointer.gustEnergy = Math.min(1.5, pointer.gustEnergy + 0.72 * strength);

  boat.vx += dx * GUST_FORCE * 0.48 * strength;
  boat.vy += dy * 135 * strength;
  boat.heelVel += (0.9 + Math.abs(dy) * 0.6) * strength * 4.2;
  boat.sailBillow = Math.min(1, boat.sailBillow + 0.55 * strength);

  spawnWindGust(gustX, gustY, dx, dy, strength);
  spawnRipple(boat.x + 12, boat.y + 18, 58, 56, 0.5, 'rgba(220, 244, 255,');
}

function onPointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  if (!pointer.active) {
    pointer.active = true;
    pointer.prevX = x;
    pointer.prevY = y;
    pointer.x = x;
    pointer.y = y;
    pointer.hoveredAt = time;
  }

  const ddx = x - pointer.prevX;
  const ddy = y - pointer.prevY;
  pointer.vx = ddx * 22;
  pointer.vy = ddy * 22;
  pointer.prevX = pointer.x;
  pointer.prevY = pointer.y;
  pointer.x = x;
  pointer.y = y;
  pointer.hoverMoves++;

  if (reducedMotion) {
    // Calm snap step on pointer move
    const norm = Math.max(0, Math.min(1, (x - channel.startX) / Math.max(1, channel.drainX - channel.startX)));
    boat.x = channel.startX + norm * (channel.drainX - channel.startX - 58);
    boat.heel = 0.08;
    return;
  }

  // Detect second strong tailwind gesture (e.g. moving toward lower-left start/mid)
  if (!pointer.movedSecond && pointer.hoverMoves > 10 && x < width * 0.42 && y > height * 0.56) {
    pointer.movedSecond = true;
    triggerGustFromPointer(1.38);
    return;
  }

  if (Math.hypot(ddx, ddy) > 4) {
    const power = Math.min(1.1, Math.max(0.32, Math.hypot(ddx, ddy) / 28));
    if (Math.random() < 0.55 || pointer.gustEnergy < 0.35) {
      // Gentle forward puff bias when racing toward the drain
      let wx = boat.x - x;
      let wy = boat.y - y;
      const dist = Math.hypot(wx, wy) || 1;
      wx /= dist;
      wy /= dist;
      if (wx < 0.25 && x < channel.drainX - 80) {
        wx = 0.88;
        wy = Math.max(-0.4, Math.min(0.4, wy * 0.35));
      }
      pointer.gustX = x < boat.x ? x : Math.max(channel.startX - 50, boat.x - 150);
      pointer.gustY = x < boat.x ? y : boat.y + 30;
      pointer.gustEnergy = Math.min(1.4, pointer.gustEnergy + power * 0.45);
      boat.vx += wx * GUST_FORCE * 0.11 * power;
      boat.vy += wy * 44 * power;
      boat.heelVel += 1.4 * power;
      if (Math.random() < 0.65) spawnWindGust(pointer.gustX, pointer.gustY, wx, wy, power * 0.85);
    }
  }
}

function onPointerEnter(e) {
  onPointerMove(e);
  if (!reducedMotion && !boat.finished) {
    triggerGustFromPointer(1.0);
  }
}

function onClick() {
  if (boat.finished) {
    resetBoat();
    initSceneEntities();
  } else {
    triggerGustFromPointer(1.15);
  }
}

function update(dt) {
  time += dt;
  const finishBowX = channel.drainX - 54;

  // Sustained breeze while pointer hovers inside gutter stage
  if (pointer.active && !boat.finished && !reducedMotion) {
    const hoverAge = time - pointer.hoveredAt;
    const isSecondTailwind = pointer.movedSecond || (pointer.x < width * 0.42 && pointer.y > height * 0.56);
    const windThrust = isSecondTailwind ? 495 : hoverAge < 1.2 ? 320 : 210;
    const targetSpeed = isSecondTailwind ? 420 : 275;
    if (boat.vx < targetSpeed) {
      boat.vx += windThrust * dt;
    }
    pointer.gustEnergy = Math.min(1.3, pointer.gustEnergy + dt * (isSecondTailwind ? 0.9 : 0.45));
    // Emit rhythmic curved puff ribbons behind/below the boat while hovering
    if (Math.random() < dt * (isSecondTailwind ? 11 : 7)) {
      spawnWindGust(
        Math.max(channel.startX - 50, boat.x - 160 - Math.random() * 60),
        boat.y + (Math.random() - 0.35) * 90,
        0.96,
        -0.14 + Math.random() * 0.24,
        isSecondTailwind ? 1.15 : 0.8
      );
    }
  }

  // Gentle water current & viscous drag
  if (!boat.finished) {
    if (pointer.active) {
      boat.vx += (CURRENT_SPEED - boat.vx) * Math.min(1, dt * WATER_DRAG * 0.55);
    } else {
      // Idle gently at start kerb bobbing on rain ripples
      const anchor = channel.startX + Math.sin(time * 1.15) * 4;
      boat.vx += (anchor - boat.x) * 3.8 * dt;
      boat.vx *= Math.pow(0.18, dt);
    }

    boat.vy += (channel.midY - channel.halfH * 0.04 - boat.y) * 1.9 * dt;
    boat.vy *= Math.pow(0.24, dt);

    // Subtle lateral shove from gutter waves
    boat.vy += Math.sin(time * 2.4 + boat.x * 0.016) * 20 * dt;

    boat.x += boat.vx * dt;
    boat.y += boat.vy * dt;

    // Keep within kerb & gutter road edge
    const minY = channel.top + 48;
    const maxY = channel.bottom - 48;
    if (boat.y < minY) {
      boat.y = minY;
      boat.vy = Math.abs(boat.vy) * 0.4;
    } else if (boat.y > maxY) {
      boat.y = maxY;
      boat.vy = -Math.abs(boat.vy) * 0.4;
    }

    if (boat.x < channel.startX - 24) {
      boat.x = channel.startX - 24;
      boat.vx = Math.abs(boat.vx) * 0.3;
    }

    // Check bow tapping the drain grate!
    if (boat.x >= finishBowX) {
      boat.x = finishBowX;
      boat.finished = true;
      boat.tapBounce = 1.0;
      boat.vx = -22;
      spawnSplash(channel.drainX - 4, boat.y, 20, 1.15);
      spawnRipple(channel.drainX - 4, boat.y, 92, 68, 0.72, 'rgba(244, 240, 232,');
      spawnRipple(channel.drainX - 4, boat.y, 60, 48, 0.62, 'rgba(176, 224, 244,');
    }
  } else {
    // Bow softly taps and bobs against the iron drain grate
    boat.tapBounce = Math.max(0, boat.tapBounce - dt * 1.8);
    boat.x = finishBowX - Math.sin(boat.tapBounce * Math.PI) * 9 - Math.abs(Math.sin(time * 2.2)) * 2.5;
    boat.y += (channel.midY - boat.y) * dt * 2.4;
    boat.vx *= Math.pow(0.1, dt);
    if (Math.random() < dt * 2.2) {
      spawnRipple(channel.drainX - 8, boat.y + (Math.random() - 0.5) * 18, 44, 34, 0.42, 'rgba(218, 240, 250,');
    }
  }

  // Spring-damped heeling angle driven by speed & gust energy
  const targetHeel = boat.finished
    ? 0.06 + Math.sin(time * 2.8) * 0.03
    : Math.max(-0.42, Math.min(0.46, (boat.vx / 320) * HEEL_STRENGTH + pointer.gustEnergy * 0.16 + Math.sin(time * 3.1) * 0.04));
  const springK = 22;
  const damper = 5.4;
  boat.heelVel += ((targetHeel - boat.heel) * springK - boat.heelVel * damper) * dt;
  boat.heel += boat.heelVel * dt;

  const targetHeading = Math.max(-0.24, Math.min(0.24, boat.vy * 0.0022 + Math.sin(time * 1.9) * 0.025));
  boat.heading += (targetHeading - boat.heading) * Math.min(1, dt * 6);

  const targetBillow = boat.finished ? 0.22 : Math.min(1, 0.12 + pointer.gustEnergy * 0.72 + Math.abs(boat.vx) / 360);
  boat.sailBillow += (targetBillow - boat.sailBillow) * Math.min(1, dt * 7);
  boat.bobPhase += dt * (2.6 + Math.min(4, Math.abs(boat.vx) / 90));
  pointer.gustEnergy = Math.max(0, pointer.gustEnergy - dt * 0.85);

  // Wake ribbon records stern positions when moving
  if (Math.abs(boat.vx) > 22 && !reducedMotion) {
    wake.push({ x: boat.x - 42, y: boat.y, life: 0, maxLife: 1.05, spread: 10 + Math.abs(boat.vx) * 0.06 });
    if (wake.length > 52) wake.shift();
  }
  for (let i = wake.length - 1; i >= 0; i--) {
    wake[i].life += dt;
    wake[i].spread += dt * 36;
    if (wake[i].life >= wake[i].maxLife) wake.splice(i, 1);
  }

  // Update drifting autumn leaves (shoved aside by boat wake!)
  for (const leaf of leaves) {
    leaf.x += (leaf.vx + (pointer.active ? 14 : 0)) * dt;
    leaf.y += (leaf.vy + Math.sin(time * 1.4 + leaf.angle) * 6) * dt;
    leaf.angle += leaf.vAngle * dt;
    leaf.vx *= Math.pow(0.45, dt);
    leaf.vy *= Math.pow(0.32, dt);

    // Gentle boat bow deflection
    const dx = leaf.x - boat.x;
    const dy = leaf.y - boat.y;
    const d = Math.hypot(dx, dy);
    if (d < 86 && d > 1) {
      const push = ((86 - d) / 86) * (95 + Math.abs(boat.vx) * 0.55) * dt;
      leaf.vx += (dx / d) * push * 0.5;
      leaf.vy += (dy / d) * push * 1.35 + (dy >= 0 ? 18 * dt : -18 * dt);
      leaf.vAngle += (dy >= 0 ? 1.8 : -1.8) * dt;
    }

    // Softly steer leaves clear of kerb and asphalt edge
    if (leaf.y < channel.top + 28) leaf.vy += 45 * dt;
    if (leaf.y > channel.bottom - 28) leaf.vy -= 45 * dt;

    // Gentle whirl toward drain, wrap smoothly if flushed past grate
    if (leaf.x > channel.drainX + 32) {
      leaf.x = channel.startX - 28;
      leaf.y = channel.top + 48 + Math.random() * (channel.bottom - channel.top - 96);
    }
    leaf.vAngle *= Math.pow(0.4, dt);
    leaf.vAngle += Math.sin(time + leaf.x * 0.01) * 0.04 * dt;
  }

  // Update rain streaks
  if (!reducedMotion) {
    for (const r of raindrops) {
      r.x += r.speed * 0.24 * dt;
      r.y += r.speed * dt;
      if (r.y > height + 30 || r.x > width + 40) {
        if (r.y > channel.top && r.y < channel.bottom && Math.random() < 0.22) {
          spawnRipple(Math.min(width - 40, Math.max(40, r.x)), r.y, 24 + Math.random() * 18, 30, 0.28);
        }
        r.x = Math.random() * (width + 180) - 180;
        r.y = -20 - Math.random() * 60;
      }
    }
  }

  // Update water ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.r += rp.speed * dt;
    rp.alpha -= dt * (rp.speed / rp.maxR) * 0.65;
    if (rp.r >= rp.maxR || rp.alpha <= 0.01) ripples.splice(i, 1);
  }
  if (ripples.length < 7 && Math.random() < dt * 4) {
    spawnRipple(
      channel.startX + Math.random() * (channel.drainX - channel.startX),
      channel.top + 28 + Math.random() * (channel.bottom - channel.top - 56),
      26 + Math.random() * 20,
      28,
      0.26
    );
  }

  // Update wind streaks
  for (let i = windStreaks.length - 1; i >= 0; i--) {
    const ws = windStreaks[i];
    ws.life += dt;
    ws.x += ws.vx * dt;
    ws.y += ws.vy * dt;
    ws.vx *= Math.pow(0.6, dt);
    ws.vy *= Math.pow(0.6, dt);
    if (ws.life >= ws.maxLife) windStreaks.splice(i, 1);
  }

  // Update splashes
  for (let i = splashes.length - 1; i >= 0; i--) {
    const sp = splashes[i];
    sp.life += dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vx *= Math.pow(0.25, dt);
    sp.vy *= Math.pow(0.25, dt);
    if (sp.life >= sp.maxLife) splashes.splice(i, 1);
  }

  // Update UI readouts
  const progress = boat.finished ? 1 : Math.max(0, Math.min(1, (boat.x - channel.startX) / Math.max(1, finishBowX - channel.startX)));
  const distCm = Math.round(progress * COURSE_LENGTH_CM);
  const heelDeg = Math.round(Math.abs(boat.heel * 57.3));
  readHeel.textContent = `${heelDeg}°`;
  readDist.textContent = `${distCm} / ${COURSE_LENGTH_CM} cm`;
  trackFill.style.width = `${Math.max(5, progress * 100).toFixed(1)}%`;

  if (boat.finished) {
    readPhase.textContent = 'Bow at drain · 1st';
  } else if (pointer.active && progress > 0.1) {
    readPhase.textContent = heelDeg > 16 ? 'Heeling in gust' : 'Racing down kerb';
  } else {
    readPhase.textContent = 'At start kerb';
  }
}

function drawWaterChannel() {
  const chH = channel.bottom - channel.top;
  const grad = ctx.createLinearGradient(0, channel.top, 0, channel.bottom);
  grad.addColorStop(0, '#101d28');
  grad.addColorStop(0.14, '#1b3142');
  grad.addColorStop(0.5, '#254258');
  grad.addColorStop(0.84, '#1b3040');
  grad.addColorStop(1, '#12202b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, channel.top, width, chH);

  // Subtle flowing shimmer bands across rainwater
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, channel.top, width, chH);
  ctx.clip();

  for (let i = 0; i < 6; i++) {
    const baseY = channel.top + chH * (0.14 + i * 0.15);
    const offset = (time * (38 + i * 8)) % 220;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(164, 208, 232, 0.11)' : 'rgba(220, 238, 248, 0.06)';
    ctx.lineWidth = i % 2 === 0 ? 1.6 : 1;
    ctx.beginPath();
    for (let x = -220; x < width + 220; x += 48) {
      const px = x + offset;
      const py = baseY + Math.sin(px * 0.015 + time * 1.6 + i) * 5;
      if (x === -220) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Deep shadow under kerb lip
  const shadow = ctx.createLinearGradient(0, channel.top, 0, channel.top + 28);
  shadow.addColorStop(0, 'rgba(5, 10, 14, 0.72)');
  shadow.addColorStop(1, 'rgba(5, 10, 14, 0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(0, channel.top, width, 28);

  // Kerb water meniscus highlight
  ctx.fillStyle = 'rgba(182, 220, 240, 0.25)';
  ctx.fillRect(0, channel.top + 1, width, 1.5);
  ctx.restore();
}

function drawDrainGrate() {
  const gx = channel.drainX;
  const gy = channel.top + 14;
  const gw = Math.min(118, width - gx - 24);
  const gh = channel.bottom - channel.top - 28;

  // Suction lines converging into the storm drain
  ctx.save();
  for (let i = -3; i <= 3; i++) {
    const sy = channel.midY + i * (gh * 0.13);
    const phase = (time * 1.8 + i * 0.37) % 1;
    const len = 36 + (1 - phase) * 54;
    ctx.strokeStyle = `rgba(176, 220, 240, ${0.12 + (1 - Math.abs(i) / 4) * 0.16})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(gx - len - phase * 22, sy + (channel.midY - sy) * 0.12);
    ctx.lineTo(gx - 4, sy + (channel.midY - sy) * 0.28);
    ctx.stroke();
  }

  // Dark pit beneath grate bars
  ctx.fillStyle = '#090d11';
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, 6);
  ctx.fill();

  // Cast-iron frame
  ctx.strokeStyle = '#4c545c';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Slotted iron bars with rust accents
  const barCount = 8;
  const innerTop = gy + 8;
  const innerBot = gy + gh - 8;
  const barStep = (innerBot - innerTop) / (barCount - 1);
  for (let i = 0; i < barCount; i++) {
    const by = innerTop + i * barStep;
    ctx.fillStyle = i % 3 === 0 ? '#5c4b41' : '#3d454c';
    ctx.fillRect(gx + 6, by - 5, gw - 12, 10);
    ctx.fillStyle = 'rgba(220, 228, 236, 0.22)';
    ctx.fillRect(gx + 6, by - 5, gw - 12, 2);
  }

  // Central iron spine
  ctx.fillStyle = '#333b42';
  ctx.fillRect(gx + gw * 0.44, gy + 3, 9, gh - 6);

  // Subtle amber highlight if boat bow tapped first
  if (boat.finished) {
    ctx.strokeStyle = `rgba(243, 196, 126, ${0.48 + Math.sin(time * 5) * 0.16})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(gx - 2, gy - 2, gw + 4, gh + 4, 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWake() {
  if (wake.length < 2) return;
  ctx.save();
  for (let i = 1; i < wake.length; i++) {
    const prev = wake[i - 1];
    const curr = wake[i];
    const alpha = (1 - curr.life / curr.maxLife) * 0.42;
    ctx.strokeStyle = `rgba(218, 240, 250, ${alpha})`;
    ctx.lineWidth = 1.8 * (1 - curr.life / curr.maxLife) + 0.5;
    // Upper Kelvin wave arm
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y - prev.spread * 0.45);
    ctx.lineTo(curr.x, curr.y - curr.spread * 0.45);
    ctx.stroke();
    // Lower Kelvin wave arm
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y + prev.spread * 0.45);
    ctx.lineTo(curr.x, curr.y + curr.spread * 0.45);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRipples() {
  ctx.save();
  for (const rp of ripples) {
    ctx.strokeStyle = `${rp.color}${Math.max(0, rp.alpha).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLeaf(leaf) {
  ctx.save();
  ctx.translate(leaf.x, leaf.y);
  ctx.rotate(leaf.angle);
  ctx.scale(leaf.scale, leaf.scale);

  // Soft water shadow
  ctx.fillStyle = 'rgba(7, 14, 20, 0.36)';
  ctx.beginPath();
  ctx.ellipse(4, 6, 23, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.strokeStyle = '#4f2814';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, 1);
  ctx.lineTo(-14, 0);
  ctx.stroke();

  const lg = ctx.createLinearGradient(-16, -16, 20, 16);
  lg.addColorStop(0, leaf.colorA);
  lg.addColorStop(1, leaf.colorB);
  ctx.fillStyle = lg;

  ctx.beginPath();
  if (leaf.hue === 'maple') {
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(-8, -10, -10, -18);
    ctx.quadraticCurveTo(-2, -13, 3, -21);
    ctx.quadraticCurveTo(6, -10, 14, -12);
    ctx.quadraticCurveTo(10, -3, 24, 0);
    ctx.quadraticCurveTo(10, 4, 14, 13);
    ctx.quadraticCurveTo(5, 9, 2, 20);
    ctx.quadraticCurveTo(-3, 12, -10, 17);
    ctx.quadraticCurveTo(-8, 9, -14, 0);
  } else {
    ctx.moveTo(-16, 0);
    ctx.bezierCurveTo(-8, -17, 12, -16, 24, 0);
    ctx.bezierCurveTo(12, 16, -8, 17, -16, 0);
  }
  ctx.closePath();
  ctx.fill();

  // Crisp leaf veining
  ctx.strokeStyle = leaf.vein;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(18, 0);
  for (let vx = -6; vx <= 10; vx += 7) {
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx + 5, -9);
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx + 5, 9);
  }
  ctx.stroke();

  // Wet highlight on upper lobe
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.ellipse(2, -5, 9, 3, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawNewsprintLines(x0, y0, x1, y1, count, alpha = 0.34) {
  ctx.strokeStyle = `rgba(38, 36, 32, ${alpha})`;
  ctx.lineWidth = 0.9;
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const lx0 = x0 + (x1 - x0) * t * 0.25;
    const ly = y0 + (y1 - y0) * t;
    const lx1 = x1 - (x1 - x0) * t * 0.14;
    ctx.beginPath();
    ctx.moveTo(lx0, ly);
    ctx.lineTo(lx1, ly);
    ctx.stroke();
  }
}

function drawPaperBoat() {
  const bobY = Math.sin(boat.bobPhase) * 2.6;
  const sailShift = -boat.heel * 24 - boat.sailBillow * 8;
  const hullLift = Math.sin(boat.heel) * 6;

  ctx.save();
  ctx.translate(boat.x, boat.y + bobY);
  ctx.scale(1.14, 1.14);
  ctx.rotate(boat.heading - boat.heel * 0.22);

  // Soft deep water hull shadow
  ctx.fillStyle = 'rgba(5, 11, 16, 0.44)';
  ctx.beginPath();
  ctx.ellipse(2, 18 + Math.abs(boat.heel) * 6, 56, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wet waterline foam rim along hull keel
  ctx.strokeStyle = 'rgba(214, 240, 252, 0.56)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-48, 13);
  ctx.quadraticCurveTo(0, 21 + Math.abs(boat.heel) * 4, 52, 8);
  ctx.stroke();

  // Bow spray crest when moving fast
  if (Math.abs(boat.vx) > 40) {
    const sprayAlpha = Math.min(0.85, Math.abs(boat.vx) / 220);
    ctx.fillStyle = `rgba(232, 246, 255, ${sprayAlpha})`;
    ctx.beginPath();
    ctx.moveTo(46, 12);
    ctx.quadraticCurveTo(64, 1, 56, -7);
    ctx.quadraticCurveTo(48, 2, 42, 6);
    ctx.closePath();
    ctx.fill();
  }

  // Far-side inner hull shadow wall
  ctx.fillStyle = '#b4a890';
  ctx.beginPath();
  ctx.moveTo(-54, -4 + hullLift * 0.4);
  ctx.lineTo(54, -8 - hullLift * 0.3);
  ctx.lineTo(36, 14);
  ctx.lineTo(-40, 15);
  ctx.closePath();
  ctx.fill();

  // Central folded newsprint sail (heels and billows in gusts!)
  const sailPeakX = 2 + sailShift * 0.55;
  const sailPeakY = -62 + Math.abs(boat.heel) * 14;
  const billowCurve = boat.sailBillow * 16;

  // Back sail facet (shaded newsprint)
  ctx.fillStyle = '#d4c9b2';
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.quadraticCurveTo(-12 + billowCurve * 0.45, -34, sailPeakX, sailPeakY);
  ctx.lineTo(2, 4);
  ctx.closePath();
  ctx.fill();
  drawNewsprintLines(-20, -4, -3, -36, 5, 0.28);

  // Front sail facet (sunlit cream newsprint with tiny headline bar)
  const frontGrad = ctx.createLinearGradient(-4, sailPeakY, 28, 6);
  frontGrad.addColorStop(0, '#f3ecdd');
  frontGrad.addColorStop(1, '#dfd5be');
  ctx.fillStyle = frontGrad;
  ctx.beginPath();
  ctx.moveTo(sailPeakX, sailPeakY);
  ctx.quadraticCurveTo(22 + billowCurve * 0.65, -28, 26, -2);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();

  // Printed newspaper typography details on sunlit sail
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(sailPeakX, sailPeakY);
  ctx.quadraticCurveTo(22 + billowCurve * 0.65, -28, 26, -2);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(28, 28, 30, 0.72)';
  ctx.fillRect(-10, -28, 38, 4.2);
  ctx.fillStyle = 'rgba(196, 78, 38, 0.75)';
  ctx.fillRect(-8, -21, 14, 2);
  drawNewsprintLines(1, -18, 24, 2, 5, 0.36);
  ctx.restore();

  // Crisp center fold crease of sail
  ctx.strokeStyle = 'rgba(110, 98, 78, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(sailPeakX, sailPeakY);
  ctx.lineTo(1, 5);
  ctx.stroke();

  // Front hull outer folded apron (sunlit stern-to-bow sweep)
  const hullGrad = ctx.createLinearGradient(-52, -2, 52, 16);
  hullGrad.addColorStop(0, '#dcd2bd');
  hullGrad.addColorStop(0.55, '#ece5d5');
  hullGrad.addColorStop(1, '#cbbda3');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-54, -4 + hullLift * 0.4);
  ctx.lineTo(0, 7 + hullLift * 0.15);
  ctx.lineTo(56, -8 - hullLift * 0.3);
  ctx.lineTo(42, 14);
  ctx.lineTo(-42, 16);
  ctx.closePath();
  ctx.fill();

  // Wet darkened water-soaked band along bottom of hull
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-54, -4 + hullLift * 0.4);
  ctx.lineTo(0, 7 + hullLift * 0.15);
  ctx.lineTo(56, -8 - hullLift * 0.3);
  ctx.lineTo(42, 14);
  ctx.lineTo(-42, 16);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(66, 78, 86, 0.28)';
  ctx.fillRect(-58, 9, 120, 12);
  drawNewsprintLines(-44, 0, -6, 12, 3, 0.26);
  drawNewsprintLines(8, -1, 44, 11, 3, 0.28);
  ctx.restore();

  // Origami bow and stern rim crisp edge
  ctx.strokeStyle = 'rgba(84, 72, 54, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-54, -4 + hullLift * 0.4);
  ctx.lineTo(0, 7 + hullLift * 0.15);
  ctx.lineTo(56, -8 - hullLift * 0.3);
  ctx.lineTo(42, 14);
  ctx.lineTo(-42, 16);
  ctx.closePath();
  ctx.stroke();

  // Small painted red number "4" badge on bow side
  ctx.fillStyle = 'rgba(202, 74, 34, 0.85)';
  ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
  ctx.fillText('04', 20, 9);

  ctx.restore();
}

function drawWindStreaks() {
  if (!windStreaks.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const ws of windStreaks) {
    const t = ws.life / ws.maxLife;
    const alpha = Math.sin(t * Math.PI) * 0.72;
    const ang = Math.atan2(ws.vy, ws.vx);
    const ex = ws.x + Math.cos(ang) * ws.len;
    const ey = ws.y + Math.sin(ang) * ws.len;
    const mx = (ws.x + ex) * 0.5 - Math.sin(ang) * ws.curve;
    const my = (ws.y + ey) * 0.5 + Math.cos(ang) * ws.curve;

    ctx.strokeStyle = `rgba(244, 248, 252, ${alpha})`;
    ctx.lineWidth = 1.8 + (1 - t) * 1.1;
    ctx.beginPath();
    ctx.moveTo(ws.x, ws.y);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSplashes() {
  ctx.save();
  for (const sp of splashes) {
    const alpha = (1 - sp.life / sp.maxLife) * 0.85;
    ctx.fillStyle = `rgba(232, 246, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r * (1 - (sp.life / sp.maxLife) * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRain() {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.05;
  for (const r of raindrops) {
    ctx.strokeStyle = `rgba(216, 232, 244, ${r.alpha})`;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x - r.len * 0.24, r.y - r.len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGustReticle() {
  if (!pointer.active) return;
  ctx.save();
  ctx.translate(pointer.x, pointer.y);
  const pulse = 1 + pointer.gustEnergy * 0.35;
  ctx.strokeStyle = `rgba(243, 196, 126, ${0.32 + pointer.gustEnergy * 0.24})`;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function render() {
  if (bgCanvas) {
    ctx.drawImage(bgCanvas, 0, 0, width, height);
  }
  drawWaterChannel();
  drawDrainGrate();
  drawRipples();
  drawWake();
  for (const leaf of leaves) drawLeaf(leaf);
  drawPaperBoat();
  drawSplashes();
  drawWindStreaks();
  drawRain();
  drawGustReticle();
}

function resize() {
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  computeGeometry();
  buildStaticBackground();
  initSceneEntities();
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

stage.addEventListener('pointerenter', onPointerEnter);
stage.addEventListener('pointermove', onPointerMove);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});
stage.addEventListener('click', onClick);
window.addEventListener('resize', resize);

resize();
if (!reducedMotion) {
  rafId = requestAnimationFrame(tick);
} else {
  // Draw one crisp static frame and re-render on pointer move/click
  const origMove = onPointerMove;
  stage.removeEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointermove', (e) => {
    origMove(e);
    update(0.016);
    render();
  });
}
