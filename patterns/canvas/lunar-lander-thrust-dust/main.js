/**
 * Lunar lander powered descent under gravity with fuel burn, retro-thrust plume,
 * RCS puffs, and billowing surface dust kick-up on approach and touchdown.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LUNAR_GRAVITY = 108; // px/s^2 downward lunar gravity at reference scale
const MAX_THRUST = 235; // px/s^2 maximum main engine upward acceleration
const FUEL_BURN_RATE = 18; // percent fuel consumed per second at full throttle
const DUST_ALTITUDE = 215; // px above landing pad where engine exhaust scours regolith
const TOUCHDOWN_HOLD = 1.15; // seconds rested on pad before resetting for next approach
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const altEl = document.querySelector('[data-alt]');
const vsEl = document.querySelector('[data-vs]');
const fuelEl = document.querySelector('[data-fuel]');
const fuelBarEl = document.querySelector('[data-fuel-bar]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let seed = 1969;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Offscreen warm engine glow sprite.
const engineGlow = (() => {
  const off = document.createElement('canvas');
  off.width = 128;
  off.height = 128;
  const gctx = off.getContext('2d');
  const g = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 240, 195, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 168, 72, 0.48)');
  g.addColorStop(1, 'rgba(255, 110, 40, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 128, 128);
  return off;
})();

let width = 1280;
let height = 720;
let scale = 1;

let stars = [];
let ridgeFar = [];
let terrain = [];
const pad = { x: 640, y: 590, w: 170 };

const lander = {
  x: 640,
  y: 180,
  vx: 0,
  vy: 0,
  angle: 0,
  throttle: 0,
  rcs: 0,
  fuel: 100,
  landed: false,
  holdTimer: 0,
  strutCompress: 0,
  touchPulse: 0,
  footOffset: 32,
};

let exhaust = [];
let regolith = [];
let simTime = 0;

function buildTerrain() {
  stars = [];
  for (let i = 0; i < 120; i++) {
    stars.push({
      x: rand() * width,
      y: rand() * height * 0.72,
      r: 0.7 + rand() * 1.4,
      a: 0.2 + rand() * 0.65,
    });
  }

  pad.x = Math.round(width * 0.56);
  pad.y = Math.round(height * 0.82);
  pad.w = Math.round(168 * scale);

  // Distant mountain silhouette.
  ridgeFar = [];
  const farSteps = 18;
  for (let i = 0; i <= farSteps; i++) {
    const x = (i / farSteps) * width;
    const h = height * 0.7 - (25 + Math.sin(i * 0.85) * 32 + rand() * 48) * scale;
    ridgeFar.push({ x, y: h });
  }

  // Foreground craggy terrain with a flat landing pad basin.
  terrain = [];
  const pts = 26;
  for (let i = 0; i <= pts; i++) {
    const x = (i / pts) * width;
    const distPad = Math.abs(x - pad.x);
    let y;
    if (distPad < pad.w * 0.65) {
      y = pad.y;
    } else {
      const rise = Math.min(1, (distPad - pad.w * 0.65) / (210 * scale));
      y = pad.y - rise * (32 + rand() * 82) * scale + (rand() - 0.5) * 14 * scale;
    }
    terrain.push({ x, y });
  }
}

function resetApproach() {
  lander.footOffset = Math.round(31 * scale);
  lander.x = pad.x - 145 * scale;
  lander.y = height * 0.16;
  lander.vx = 58 * scale;
  lander.vy = 22 * scale;
  lander.angle = -0.18;
  lander.throttle = 0.2;
  lander.rcs = 0;
  lander.fuel = 100;
  lander.landed = false;
  lander.holdTimer = 0;
  lander.strutCompress = 0;
  lander.touchPulse = 0;
  exhaust = [];
  regolith = [];
}

function spawnDust(originX, groundY, intensity, count) {
  for (let i = 0; i < count; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const spread = (rand() - 0.5) * 34 * scale;
    const speedX = side * (65 + rand() * 195) * intensity * scale;
    const speedY = -(18 + rand() * 88) * intensity * scale;
    regolith.push({
      x: originX + spread,
      y: groundY - (2 + rand() * 5) * scale,
      vx: speedX,
      vy: speedY,
      r: (4 + rand() * 9.5) * scale,
      life: 1,
      decay: 0.55 + rand() * 0.45,
      tone: rand(),
    });
  }
}

function step(dt) {
  simTime += dt;
  lander.touchPulse = Math.max(0, lander.touchPulse - dt * 1.2);

  if (lander.landed) {
    lander.throttle = 0;
    lander.rcs = 0;
    lander.strutCompress *= Math.pow(0.06, dt);
    lander.holdTimer += dt;
    if (lander.holdTimer >= TOUCHDOWN_HOLD) {
      resetApproach();
    }
  } else {
    const alt = Math.max(0, pad.y - (lander.y + lander.footOffset));

    // Autonomous PD guidance toward pad center and soft touchdown velocity.
    const errX = pad.x - lander.x;
    const desiredVx = Math.max(-75 * scale, Math.min(75 * scale, errX * 0.85));
    const desiredAngle = Math.max(-0.34, Math.min(0.34, (desiredVx - lander.vx) * 0.0055));
    const angleErr = desiredAngle - lander.angle;
    lander.rcs = Math.abs(angleErr) > 0.025 ? Math.sign(angleErr) : 0;
    lander.angle += Math.max(-1.6 * dt, Math.min(1.6 * dt, angleErr * 5.2 * dt));

    // Target descent speed tapers smoothly down to ~18 px/s at touchdown.
    const targetVy = Math.min(135 * scale, 18 * scale + Math.sqrt(alt * 140 * scale) * 0.58);
    const vyErr = lander.vy - targetVy;
    let cmdThrottle = (LUNAR_GRAVITY * scale + vyErr * 3.4) / (MAX_THRUST * scale);
    cmdThrottle = Math.max(0, Math.min(1, cmdThrottle));
    if (lander.fuel <= 0) cmdThrottle = 0;
    lander.throttle += (cmdThrottle - lander.throttle) * Math.min(1, dt * 9);

    // Apply thrust & gravity.
    const thrustAcc = lander.throttle * MAX_THRUST * scale;
    lander.vx += Math.sin(lander.angle) * thrustAcc * dt;
    lander.vy += (LUNAR_GRAVITY * scale - Math.cos(lander.angle) * thrustAcc) * dt;
    lander.x += lander.vx * dt;
    lander.y += lander.vy * dt;
    lander.fuel = Math.max(0, lander.fuel - lander.throttle * FUEL_BURN_RATE * dt);

    // Emit glowing engine exhaust sparks.
    if (lander.throttle > 0.08) {
      const nozzleX = lander.x - Math.sin(lander.angle) * 20 * scale;
      const nozzleY = lander.y + Math.cos(lander.angle) * 20 * scale;
      const count = Math.ceil(lander.throttle * 3);
      for (let i = 0; i < count; i++) {
        const sp = (180 + rand() * 140) * lander.throttle * scale;
        const spread = (rand() - 0.5) * 0.36;
        const a = lander.angle + spread;
        exhaust.push({
          x: nozzleX + (rand() - 0.5) * 5 * scale,
          y: nozzleY,
          vx: lander.vx * 0.3 - Math.sin(a) * sp,
          vy: lander.vy * 0.3 + Math.cos(a) * sp,
          r: (2.2 + rand() * 3.5) * scale,
          life: 1,
          decay: 2.6 + rand() * 1.4,
        });
      }

      // Surface regolith dust kick-up proportional to proximity & throttle.
      const dustDist = DUST_ALTITUDE * scale;
      if (alt < dustDist) {
        const intensity = Math.pow(1 - alt / dustDist, 1.15) * (0.4 + 0.85 * lander.throttle);
        if (rand() < 0.75 + intensity * 0.25) {
          spawnDust(lander.x, pad.y, 0.5 + intensity * 0.9, Math.max(1, Math.round(intensity * 4)));
        }
      }
    }

    // Touchdown detection.
    if (lander.y + lander.footOffset >= pad.y) {
      lander.y = pad.y - lander.footOffset;
      lander.vx = 0;
      lander.vy = 0;
      lander.angle = 0;
      lander.landed = true;
      lander.holdTimer = 0;
      lander.strutCompress = 1;
      lander.touchPulse = 1;
      spawnDust(lander.x, pad.y, 1.35, 34);
    }
  }

  // Update exhaust particles.
  for (let i = exhaust.length - 1; i >= 0; i--) {
    const p = exhaust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= p.decay * dt;
    if (p.life <= 0 || p.y > pad.y + 4) exhaust.splice(i, 1);
  }

  // Update billowing surface regolith dust clouds.
  for (let i = regolith.length - 1; i >= 0; i--) {
    const d = regolith[i];
    d.vy += 42 * scale * dt;
    d.vx *= Math.exp(-0.9 * dt);
    d.x += d.vx * dt;
    d.y = Math.min(pad.y - 1, d.y + d.vy * dt);
    d.r += 16 * scale * dt;
    d.life -= d.decay * dt;
    if (d.life <= 0) regolith.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  seed = 1969;
  buildTerrain();
  resetApproach();
  // Warm up 2.0s so frame 0 opens in dramatic powered final approach with dust starting to kick up.
  for (let i = 0; i < 120; i++) step(STEP);
}

function draw() {
  ctx.fillStyle = '#0b0d13';
  ctx.fillRect(0, 0, width, height);

  // Crisp starfield.
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.fillStyle = `rgba(232, 238, 252, ${s.a})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }

  // Subtle distant lunar crescent earthrise glow on right horizon.
  ctx.save();
  ctx.fillStyle = 'rgba(120, 155, 220, 0.08)';
  ctx.beginPath();
  ctx.arc(width * 0.84, height * 0.34, 48 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#182235';
  ctx.beginPath();
  ctx.arc(width * 0.84, height * 0.34, 32 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b0d13';
  ctx.beginPath();
  ctx.arc(width * 0.84 - 11 * scale, height * 0.34 - 5 * scale, 30 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Far mountain ridge.
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i < ridgeFar.length; i++) ctx.lineTo(ridgeFar[i].x, ridgeFar[i].y);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = '#141822';
  ctx.fill();

  // Foreground lunar terrain polygon.
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i < terrain.length; i++) ctx.lineTo(terrain[i].x, terrain[i].y);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = '#222733';
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 224, 238, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Illuminated landing pad & beacons.
  const padLeft = pad.x - pad.w * 0.5;
  ctx.fillStyle = '#333b4d';
  ctx.fillRect(padLeft, pad.y - 3 * scale, pad.w, 6 * scale);
  ctx.fillStyle = lander.landed ? '#4ade80' : '#ffb84d';
  ctx.fillRect(padLeft + 10 * scale, pad.y - 3 * scale, pad.w - 20 * scale, 2.5 * scale);

  const beaconBlink = 0.55 + 0.45 * Math.sin(simTime * 7);
  [padLeft, padLeft + pad.w].forEach((bx) => {
    ctx.fillStyle = lander.landed
      ? `rgba(74, 222, 128, ${0.4 + 0.5 * beaconBlink})`
      : `rgba(255, 184, 77, ${0.4 + 0.5 * beaconBlink})`;
    ctx.beginPath();
    ctx.arc(bx, pad.y - 6 * scale, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  });

  // Ground reflection pool beneath active engine plume.
  const alt = Math.max(0, pad.y - (lander.y + lander.footOffset));
  if (lander.throttle > 0.08 && alt < 280 * scale) {
    const prox = 1 - alt / (280 * scale);
    const poolW = (90 + (1 - prox) * 140) * scale;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = prox * lander.throttle * 0.65;
    ctx.drawImage(engineGlow, lander.x - poolW, pad.y - 26 * scale, poolW * 2, 52 * scale);
    ctx.restore();
  }

  // Touchdown shock ring on pad.
  if (lander.touchPulse > 0.02) {
    const ringW = (1 - lander.touchPulse) * 210 * scale + 30 * scale;
    ctx.strokeStyle = `rgba(255, 214, 130, ${lander.touchPulse * 0.65})`;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.ellipse(lander.x, pad.y, ringW, 12 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Billowing regolith dust clouds kicked up by exhaust / touchdown.
  for (let i = 0; i < regolith.length; i++) {
    const d = regolith[i];
    const a = Math.max(0, d.life * 0.48);
    ctx.fillStyle = d.tone > 0.5 ? `rgba(210, 198, 176, ${a})` : `rgba(155, 162, 178, ${a})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Engine exhaust sparks.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < exhaust.length; i++) {
    const p = exhaust[i];
    const a = Math.max(0, p.life);
    ctx.fillStyle = `rgba(255, ${Math.round(160 + 85 * a)}, ${Math.round(70 + 120 * a)}, ${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Lunar Lander vector craft.
  ctx.save();
  ctx.translate(lander.x, lander.y + lander.strutCompress * 5 * scale);
  ctx.rotate(lander.angle);
  const s = scale;

  // Flickering main engine cone + pre-rendered bloom.
  if (lander.throttle > 0.08) {
    const flick = 0.84 + 0.32 * Math.sin(simTime * 62);
    const len = (24 + lander.throttle * 46) * flick * s;
    const gSize = (75 + lander.throttle * 65) * s;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.45 + lander.throttle * 0.45;
    ctx.drawImage(engineGlow, -gSize * 0.5, 16 * s - gSize * 0.35, gSize, gSize);
    ctx.restore();

    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(-8 * s, 18 * s);
    ctx.lineTo(0, 18 * s + len);
    ctx.lineTo(8 * s, 18 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.moveTo(-4.5 * s, 18 * s);
    ctx.lineTo(0, 18 * s + len * 0.62);
    ctx.lineTo(4.5 * s, 18 * s);
    ctx.closePath();
    ctx.fill();
  }

  // RCS side attitude puff.
  if (lander.rcs !== 0) {
    const side = lander.rcs;
    ctx.fillStyle = 'rgba(200, 230, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-side * 15 * s, -8 * s);
    ctx.lineTo(-side * 34 * s, -12 * s);
    ctx.lineTo(-side * 34 * s, -4 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Landing struts & footpads.
  const footY = (31 - lander.strutCompress * 5) * s;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(-14 * s, 10 * s);
  ctx.lineTo(-24 * s, footY);
  ctx.moveTo(-10 * s, 14 * s);
  ctx.lineTo(-20 * s, footY - 4 * s);
  ctx.moveTo(14 * s, 10 * s);
  ctx.lineTo(24 * s, footY);
  ctx.moveTo(10 * s, 14 * s);
  ctx.lineTo(20 * s, footY - 4 * s);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-29 * s, footY - 1.5 * s, 10 * s, 3 * s);
  ctx.fillRect(19 * s, footY - 1.5 * s, 10 * s, 3 * s);

  // Engine bell.
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(-6 * s, 12 * s);
  ctx.lineTo(-10 * s, 19 * s);
  ctx.lineTo(10 * s, 19 * s);
  ctx.lineTo(6 * s, 12 * s);
  ctx.closePath();
  ctx.fill();

  // Gold-foil octagonal descent stage.
  ctx.fillStyle = '#d99b38';
  ctx.beginPath();
  ctx.roundRect(-16 * s, 1 * s, 32 * s, 13 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();

  // Upper crew cabin.
  ctx.fillStyle = '#e6eaf2';
  ctx.beginPath();
  ctx.moveTo(-11 * s, 1 * s);
  ctx.lineTo(-13 * s, -12 * s);
  ctx.lineTo(-7 * s, -19 * s);
  ctx.lineTo(7 * s, -19 * s);
  ctx.lineTo(13 * s, -12 * s);
  ctx.lineTo(11 * s, 1 * s);
  ctx.closePath();
  ctx.fill();

  // Dark cockpit viewport.
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-7 * s, -11 * s);
  ctx.lineTo(-2 * s, -11 * s);
  ctx.lineTo(-3 * s, -5 * s);
  ctx.lineTo(-8 * s, -6 * s);
  ctx.closePath();
  ctx.moveTo(7 * s, -11 * s);
  ctx.lineTo(2 * s, -11 * s);
  ctx.lineTo(3 * s, -5 * s);
  ctx.lineTo(8 * s, -6 * s);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Update flight telemetry HUD.
  const altMeters = Math.max(0, Math.round((alt / scale) * 0.65));
  const vSpeed = (-lander.vy / scale) * 0.25;
  altEl.textContent = `${String(altMeters).padStart(3, '0')} m`;
  vsEl.textContent = `${vSpeed >= 0 ? '+' : ''}${vSpeed.toFixed(1)} m/s`;
  fuelEl.textContent = `${Math.round(lander.fuel)}%`;
  fuelBarEl.style.transform = `scaleX(${Math.max(0, lander.fuel / 100)})`;
  stateEl.textContent = lander.landed ? 'TOUCHDOWN' : alt < DUST_ALTITUDE * scale ? 'DUST SCOURING' : 'FINAL BURN';
}

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let accum = 0;

function frame(now) {
  const dt = Math.min(0.4, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  while (accum >= STEP) {
    step(STEP);
    accum -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
