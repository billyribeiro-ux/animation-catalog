const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const gaitChip = document.getElementById('gaitChip');
const gaitLabel = document.getElementById('gaitLabel');
const speedVal = document.getElementById('speedVal');
const slideVal = document.getElementById('slideVal');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CONFIG = {
  maxSpeedIdle: 350,
  maxSpeedMomentum: 1080,
  brakeRadius: 122,
  brakeHoldSec: 1.05,
  slideEnterSpeed: 100,
  trailMax: 220,
  particleMax: 240,
};

let width = 1280;
let height = 720;
let dpr = 1;
let horizonY = 175;

const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d');

// Pre-rendered soft snow puff sprite (avoids per-particle radial gradients in render loop).
const puffCanvas = document.createElement('canvas');
puffCanvas.width = 64;
puffCanvas.height = 64;
const pCtx = puffCanvas.getContext('2d');
const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
pGrad.addColorStop(0.42, 'rgba(232, 246, 255, 0.68)');
pGrad.addColorStop(1, 'rgba(195, 230, 252, 0)');
pCtx.fillStyle = pGrad;
pCtx.fillRect(0, 0, 64, 64);

const penguin = {
  x: 1020,
  y: 410,
  vx: 0,
  vy: 0,
  facing: -1, // -1 = left, +1 = right
  angle: 0,
  targetX: 1020,
  targetY: 410,
  pointerActive: false,
  slideMix: 0, // 0 = upright waddle, 1 = belly slide
  brakeMix: 0, // 0 = normal, 1 = rear-leaning heel brake
  brakeTimer: 0,
  pushOffTimer: 0,
  hasSlidOnce: false,
  waddlePhase: 0.6,
  blinkTimer: 2.2,
  stepAccum: 0,
  footSide: 1,
  trailTimer: 0,
  sprayTimer: 0,
};

const trails = [];
const footprints = [];
const particles = [];
const ambientFlakes = [];

function seedAmbientFlakes() {
  ambientFlakes.length = 0;
  for (let i = 0; i < 42; i++) {
    ambientFlakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 1.9,
      vx: -14 - Math.random() * 18,
      vy: 6 + Math.random() * 14,
      alpha: 0.22 + Math.random() * 0.42,
    });
  }
}

function drawBackdrop() {
  bgCanvas.width = Math.max(1, Math.round(width * dpr));
  bgCanvas.height = Math.max(1, Math.round(height * dpr));
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  horizonY = Math.round(height * 0.27);

  // Polar daylight sky band (high contrast ground for top-left editorial copy).
  const sky = bgCtx.createLinearGradient(0, 0, 0, horizonY + 12);
  sky.addColorStop(0, '#eef7fc');
  sky.addColorStop(0.55, '#d8ecf7');
  sky.addColorStop(1, '#bcdced');
  bgCtx.fillStyle = sky;
  bgCtx.fillRect(0, 0, width, horizonY + 12);

  // Subtle low arctic sun halo to upper-right.
  const sunX = width * 0.78;
  const sunY = horizonY * 0.48;
  const halo = bgCtx.createRadialGradient(sunX, sunY, 8, sunX, sunY, width * 0.3);
  halo.addColorStop(0, 'rgba(255, 253, 246, 0.72)');
  halo.addColorStop(0.28, 'rgba(255, 248, 236, 0.26)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  bgCtx.fillStyle = halo;
  bgCtx.fillRect(0, 0, width, horizonY + 30);

  // Distant tabular icebergs along the horizon.
  const drawBerg = (points, fill, shade) => {
    bgCtx.beginPath();
    bgCtx.moveTo(points[0][0] * width, horizonY + 2);
    for (const [px, py] of points) {
      bgCtx.lineTo(px * width, horizonY - py * height);
    }
    bgCtx.lineTo(points[points.length - 1][0] * width, horizonY + 2);
    bgCtx.closePath();
    bgCtx.fillStyle = fill;
    bgCtx.fill();

    bgCtx.strokeStyle = shade;
    bgCtx.lineWidth = 1;
    bgCtx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [px, py] = points[i];
      if (i === 0) bgCtx.moveTo(px * width, horizonY - py * height);
      else bgCtx.lineTo(px * width, horizonY - py * height);
    }
    bgCtx.stroke();
  };

  drawBerg(
    [
      [-0.02, 0.01],
      [0.08, 0.055],
      [0.19, 0.052],
      [0.24, 0.02],
      [0.34, 0.04],
      [0.44, 0.015],
    ],
    'rgba(196, 224, 241, 0.85)',
    'rgba(255, 255, 255, 0.55)'
  );
  drawBerg(
    [
      [0.48, 0.008],
      [0.57, 0.042],
      [0.65, 0.068],
      [0.74, 0.062],
      [0.79, 0.028],
      [0.89, 0.048],
      [1.02, 0.018],
    ],
    'rgba(167, 207, 232, 0.88)',
    'rgba(255, 255, 255, 0.65)'
  );

  // Ice sheet plain.
  const ice = bgCtx.createLinearGradient(0, horizonY, 0, height);
  ice.addColorStop(0, '#c8e4f4');
  ice.addColorStop(0.16, '#9fcbe7');
  ice.addColorStop(0.48, '#6ca9d4');
  ice.addColorStop(0.8, '#4686b5');
  ice.addColorStop(1, '#2d628c');
  bgCtx.fillStyle = ice;
  bgCtx.fillRect(0, horizonY, width, height - horizonY);

  // Crisp horizon rim highlight.
  bgCtx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  bgCtx.fillRect(0, horizonY - 1, width, 2);

  // Perspective wind-carved snow sastrugi bands.
  bgCtx.save();
  bgCtx.beginPath();
  bgCtx.rect(0, horizonY, width, height - horizonY);
  bgCtx.clip();

  const bands = [0.06, 0.14, 0.25, 0.39, 0.56, 0.74, 0.92];
  for (let i = 0; i < bands.length; i++) {
    const t = bands[i];
    const y = horizonY + (height - horizonY) * t;
    const h = 4 + t * 22;
    const grad = bgCtx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, `rgba(242, 250, 255, ${(0.22 - t * 0.1).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(242, 250, 255, 0)');
    bgCtx.fillStyle = grad;
    bgCtx.beginPath();
    bgCtx.moveTo(-20, y);
    for (let x = 0; x <= width + 80; x += 90) {
      const wave = Math.sin(x * 0.0055 + i * 2.1) * (3 + t * 9);
      bgCtx.lineTo(x, y + wave);
    }
    bgCtx.lineTo(width + 20, y + h);
    bgCtx.lineTo(-20, y + h);
    bgCtx.closePath();
    bgCtx.fill();
  }

  // Glacial subsurface stress cracks & bright fracture edges.
  const cracks = [
    [
      [0.05, 0.42],
      [0.18, 0.48],
      [0.24, 0.55],
      [0.39, 0.62],
      [0.44, 0.71],
    ],
    [
      [0.62, 0.35],
      [0.71, 0.42],
      [0.82, 0.46],
      [0.95, 0.59],
    ],
    [
      [0.26, 0.78],
      [0.42, 0.82],
      [0.54, 0.89],
      [0.68, 0.96],
    ],
    [
      [0.82, 0.46],
      [0.76, 0.64],
      [0.89, 0.78],
    ],
  ];

  for (const crack of cracks) {
    bgCtx.beginPath();
    crack.forEach(([cx, cy], idx) => {
      const x = cx * width;
      const y = cy * height;
      if (idx === 0) bgCtx.moveTo(x, y);
      else bgCtx.lineTo(x, y);
    });
    bgCtx.strokeStyle = 'rgba(20, 62, 98, 0.22)';
    bgCtx.lineWidth = 2.1;
    bgCtx.stroke();

    bgCtx.save();
    bgCtx.translate(1, -1.2);
    bgCtx.strokeStyle = 'rgba(232, 247, 255, 0.42)';
    bgCtx.lineWidth = 1.1;
    bgCtx.stroke();
    bgCtx.restore();
  }

  // Subtle crystalline frost glints.
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 160; i++) {
    const gx = rand() * width;
    const gy = horizonY + rand() * (height - horizonY);
    const gr = 0.7 + rand() * 1.4;
    bgCtx.fillStyle = `rgba(255, 255, 255, ${(0.18 + rand() * 0.45).toFixed(2)})`;
    bgCtx.beginPath();
    bgCtx.arc(gx, gy, gr, 0, Math.PI * 2);
    bgCtx.fill();
  }

  // Soft foreground sheen.
  const sheen = bgCtx.createLinearGradient(0, height * 0.78, 0, height);
  sheen.addColorStop(0, 'rgba(15, 45, 72, 0)');
  sheen.addColorStop(1, 'rgba(12, 36, 58, 0.24)');
  bgCtx.fillStyle = sheen;
  bgCtx.fillRect(0, height * 0.78, width, height * 0.22);

  bgCtx.restore();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!penguin.pointerActive) {
    penguin.x = width * 0.8;
    penguin.y = height * 0.54;
    penguin.targetX = penguin.x;
    penguin.targetY = penguin.y;
  } else {
    penguin.x = Math.min(width - 40, Math.max(40, penguin.x));
    penguin.y = Math.min(height - 40, Math.max(horizonY + 40, penguin.y));
  }

  drawBackdrop();
  seedAmbientFlakes();
}

function spawnParticle(x, y, vx, vy, size, life, crisp = false) {
  if (particles.length >= CONFIG.particleMax) {
    particles.shift();
  }
  particles.push({
    x,
    y,
    vx,
    vy,
    size,
    life,
    maxLife: life,
    crisp,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 6,
  });
}

function seedIdleFootprints() {
  footprints.length = 0;
  const scale = Math.min(width, height) / 720;
  const count = 4;
  for (let i = 0; i < count; i++) {
    footprints.push({
      x: penguin.x + (count - i) * 24 * scale,
      y: penguin.y + (i % 2 === 0 ? -5 : 6) * scale,
      angle: Math.PI,
      alpha: 0.2 + i * 0.14,
      scale,
    });
  }
}

function handlePointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const clampedX = Math.max(54, Math.min(width - 54, px));
  const clampedY = Math.max(horizonY + 38, Math.min(height - 52, py));

  if (!penguin.pointerActive) {
    penguin.pointerActive = true;
    penguin.pushOffTimer = 0.16;
  }
  penguin.targetX = clampedX;
  penguin.targetY = clampedY;
  // Release brake hold if pointer jumped far away again.
  const d = Math.hypot(clampedX - penguin.x, clampedY - penguin.y);
  if (d > CONFIG.brakeRadius * 1.45 && penguin.brakeTimer > 0) {
    penguin.brakeTimer = 0;
  }
}

stage.addEventListener('pointermove', handlePointerMove, { passive: true });
stage.addEventListener('pointerdown', handlePointerMove, { passive: true });

function update(dt) {
  const speedScale = Math.min(width, height) / 720;

  // Ambient drifting snow crystals.
  for (const f of ambientFlakes) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.x < -10) f.x = width + 10;
    if (f.y > height + 10) f.y = -10;
  }

  // Blink rhythm.
  penguin.blinkTimer -= dt;
  if (penguin.blinkTimer < -0.14) {
    penguin.blinkTimer = 2.4 + Math.random() * 2.5;
  }

  const dx = penguin.targetX - penguin.x;
  const dy = penguin.targetY - penguin.y;
  const dist = Math.hypot(dx, dy);

  if (penguin.pointerActive && !reducedMotion) {
    if (penguin.pushOffTimer > 0) {
      penguin.pushOffTimer = Math.max(0, penguin.pushOffTimer - dt);
    }

    const currSpeed = Math.hypot(penguin.vx, penguin.vy);
    const maxSpd = (penguin.hasSlidOnce ? CONFIG.maxSpeedMomentum : CONFIG.maxSpeedIdle) * Math.max(0.55, speedScale);

    if (dist > CONFIG.brakeRadius * 0.68) {
      // Accelerating into a full toboggan belly slide.
      const dirX = dx / Math.max(1, dist);
      const dirY = dy / Math.max(1, dist);
      const pushFactor = penguin.pushOffTimer > 0 ? 0.55 : 1.0;
      const desiredSpeed = Math.min(maxSpd, dist * (penguin.hasSlidOnce ? 3.2 : 2.15));
      const accel = (penguin.hasSlidOnce ? 3400 : 1020) * pushFactor * Math.max(0.6, speedScale);

      penguin.vx += (dirX * desiredSpeed - penguin.vx) * Math.min(1, (accel * dt) / Math.max(120, desiredSpeed));
      penguin.vy += (dirY * desiredSpeed - penguin.vy) * Math.min(1, (accel * dt) / Math.max(120, desiredSpeed));

      if (Math.hypot(penguin.vx, penguin.vy) > 35) {
        penguin.angle = Math.atan2(penguin.vy, penguin.vx);
      }
      if (penguin.slideMix > 0.85) {
        penguin.hasSlidOnce = true;
      }
    } else {
      // Arrival zone: initiate heel-dig braking stand!
      if (currSpeed > 110 && penguin.brakeTimer <= 0.05) {
        penguin.brakeTimer = CONFIG.brakeHoldSec;
        penguin.hasSlidOnce = true;
        // Erupt dramatic forward braking snow wedge.
        const bx = penguin.x + Math.cos(penguin.angle) * 30 * speedScale;
        const by = penguin.y + Math.sin(penguin.angle) * 26 * speedScale + 14 * speedScale;
        for (let i = 0; i < 42; i++) {
          const spread = (Math.random() - 0.5) * 1.15;
          const spd = (120 + Math.random() * 260) * speedScale;
          const ang = penguin.angle + spread;
          spawnParticle(
            bx + (Math.random() - 0.5) * 18 * speedScale,
            by + (Math.random() - 0.5) * 10 * speedScale,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd - (65 + Math.random() * 155) * speedScale,
            (10 + Math.random() * 18) * speedScale,
            0.5 + Math.random() * 0.55,
            i % 3 === 0
          );
        }
      }
      // Strong heel-drag deceleration.
      const damp = Math.exp(-6.2 * dt);
      penguin.vx *= damp;
      penguin.vy *= damp;
    }

    penguin.x += penguin.vx * dt;
    penguin.y += penguin.vy * dt;

    penguin.x = Math.max(48, Math.min(width - 48, penguin.x));
    penguin.y = Math.max(horizonY + 38, Math.min(height - 46, penguin.y));

    if (Math.abs(penguin.vx) > 12) {
      penguin.facing = penguin.vx >= 0 ? 1 : -1;
    }
  } else {
    penguin.vx = 0;
    penguin.vy = 0;
  }

  const speed = Math.hypot(penguin.vx, penguin.vy);
  if (penguin.brakeTimer > 0) {
    penguin.brakeTimer = Math.max(0, penguin.brakeTimer - dt);
  }

  // Gait state blending: slide vs upright waddle vs braking flare.
  const isBraking = penguin.brakeTimer > 0.02;
  const targetBrake = isBraking ? Math.min(1, penguin.brakeTimer / 0.35) : 0;
  const targetSlide = !isBraking && speed > CONFIG.slideEnterSpeed * Math.max(0.55, speedScale) ? 1 : 0;

  penguin.slideMix += (targetSlide - penguin.slideMix) * Math.min(1, dt * (targetSlide > penguin.slideMix ? 9.5 : 5.5));
  penguin.brakeMix += (targetBrake - penguin.brakeMix) * Math.min(1, dt * (targetBrake > penguin.brakeMix ? 13 : 6.0));

  // Waddle phase gently rocks even at idle so the upright stance feels alive.
  const waddleRate = penguin.pointerActive && speed > 15 ? 7.5 + speed * 0.02 : 4.2;
  penguin.waddlePhase += dt * waddleRate * (1 - penguin.slideMix * 0.7);

  // Etch trails & footprints.
  penguin.trailTimer += dt;
  if (penguin.slideMix > 0.42 && speed > 75 && penguin.trailTimer >= 0.022) {
    penguin.trailTimer = 0;
    trails.push({
      x: penguin.x,
      y: penguin.y + 10 * speedScale,
      angle: penguin.angle,
      width: (22 + penguin.brakeMix * 16) * speedScale,
      alpha: 0.92,
      brake: penguin.brakeMix > 0.25,
    });
    if (trails.length > CONFIG.trailMax) trails.shift();
  } else if (penguin.slideMix < 0.35 && speed > 20) {
    penguin.stepAccum += speed * dt;
    if (penguin.stepAccum > 26 * speedScale) {
      penguin.stepAccum = 0;
      penguin.footSide *= -1;
      footprints.push({
        x: penguin.x - Math.cos(penguin.angle) * 6 * speedScale,
        y: penguin.y + 14 * speedScale + penguin.footSide * 6 * speedScale,
        angle: penguin.angle,
        alpha: 0.65,
        scale: speedScale,
      });
      if (footprints.length > 26) footprints.shift();
    }
  }

  // Rooster-tail chest snow spray behind the sliding penguin so anatomy stays crisp.
  penguin.sprayTimer += dt;
  if (penguin.slideMix > 0.38 && speed > 90 && penguin.sprayTimer >= 0.015) {
    penguin.sprayTimer = 0;
    const backX = -Math.cos(penguin.angle);
    const backY = -Math.sin(penguin.angle);
    const chestX = penguin.x + backX * 26 * speedScale;
    const chestY = penguin.y + backY * 18 * speedScale + 10 * speedScale;

    for (let i = 0; i < 3; i++) {
      const fan = (Math.random() - 0.5) * 0.72;
      const spd = (135 + Math.random() * 200) * speedScale;
      const a = Math.atan2(backY, backX) + fan;
      spawnParticle(
        chestX + (Math.random() - 0.5) * 12 * speedScale,
        chestY + (Math.random() - 0.5) * 8 * speedScale,
        Math.cos(a) * spd,
        Math.sin(a) * spd - (40 + Math.random() * 110) * speedScale,
        (9 + Math.random() * 15) * speedScale,
        0.38 + Math.random() * 0.44,
        i === 0
      );
    }
  }

  // Continuous light heel spray during braking stand hold.
  if (penguin.brakeMix > 0.35 && penguin.sprayTimer >= 0.03) {
    penguin.sprayTimer = 0;
    const fx = penguin.x + penguin.facing * 22 * speedScale;
    const fy = penguin.y + 16 * speedScale;
    spawnParticle(
      fx + (Math.random() - 0.5) * 18 * speedScale,
      fy + (Math.random() - 0.5) * 8 * speedScale,
      penguin.facing * (70 + Math.random() * 140) * speedScale,
      -(40 + Math.random() * 115) * speedScale,
      (8 + Math.random() * 14) * speedScale,
      0.34 + Math.random() * 0.38,
      true
    );
  }

  // Update trails, footprints, and snow particles.
  for (let i = trails.length - 1; i >= 0; i--) {
    trails[i].alpha -= dt * 0.14;
    if (trails[i].alpha <= 0.01) trails.splice(i, 1);
  }
  for (let i = footprints.length - 1; i >= 0; i--) {
    footprints[i].alpha -= dt * 0.08;
    if (footprints[i].alpha <= 0.01) footprints.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += 290 * speedScale * dt;
    p.vx *= Math.exp(-1.9 * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
  }

  // Update telemetry chip.
  let gait = 'waddle';
  let label = 'Upright Waddle';
  if (penguin.brakeMix > 0.25) {
    gait = 'brake';
    label = 'Braking Stand';
  } else if (penguin.slideMix > 0.45) {
    gait = 'slide';
    label = 'Toboggan Slide';
  }
  if (gaitChip.dataset.gait !== gait) {
    gaitChip.dataset.gait = gait;
    gaitLabel.textContent = label;
  }
  const displaySpeed = (speed / 58 + (gait === 'waddle' && !penguin.pointerActive ? 0.4 : 0)).toFixed(1);
  speedVal.textContent = displaySpeed;
  slideVal.textContent = `${Math.round(penguin.slideMix * 100)}%`;
}

function drawTrails() {
  for (const f of footprints) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.fillStyle = `rgba(18, 56, 88, ${(f.alpha * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7 * f.scale, 3.6 * f.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (trails.length > 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Smooth central glossy ice groove polyline (no beaded gaps).
    ctx.beginPath();
    for (let i = 0; i < trails.length; i++) {
      const pt = trails[i];
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = 'rgba(24, 72, 110, 0.22)';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Raised parallel white snow berm rails.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 1; i < trails.length; i++) {
        const a = trails[i - 1];
        const b = trails[i];
        const sd = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (-(b.y - a.y) / sd) * (b.width * 0.36) * side;
        const ny = ((b.x - a.x) / sd) * (b.width * 0.36) * side;
        if (i === 1) ctx.moveTo(a.x + nx, a.y + ny);
        ctx.lineTo(b.x + nx, b.y + ny);
      }
      ctx.strokeStyle = 'rgba(244, 251, 255, 0.62)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles() {
  for (const p of particles) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.25);
    if (p.crisp) {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = '#ffffff';
      const s = p.size * (0.28 + t * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.7, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.7, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      const sz = p.size * (1.25 - t * 0.35);
      ctx.drawImage(puffCanvas, p.x - sz, p.y - sz, sz * 2, sz * 2);
    }
    ctx.restore();
  }
}

function drawPenguin() {
  const s = Math.min(width, height) * 0.145 / 100; // base height ~104px at 720p
  const { slideMix, brakeMix, waddlePhase, facing } = penguin;

  // Interpolated posture parameters.
  const uprightBob = Math.abs(Math.sin(waddlePhase)) * -5.5 * (1 - slideMix) * (1 - brakeMix * 0.7);
  const waddleTilt = Math.sin(waddlePhase) * 0.12 * (1 - slideMix) * (1 - brakeMix);
  // Slide lays body almost horizontal facing +X in local space (chest down, tail back).
  const bodyAngle = slideMix * 1.42 - brakeMix * 0.34 + waddleTilt;
  const centerDrop = slideMix * 16 + brakeMix * 4;

  // Ice contact shadow & subtle reflection.
  ctx.save();
  ctx.translate(penguin.x, penguin.y + 18 * s);
  const shadowRx = (26 + slideMix * 40 + brakeMix * 10) * s;
  const shadowRy = (9.5 - slideMix * 1.5) * s;
  ctx.fillStyle = 'rgba(13, 45, 72, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle mirror silhouette on glossy pack ice.
  ctx.save();
  ctx.translate(penguin.x, penguin.y + 22 * s);
  ctx.scale(facing * s, -0.32 * s);
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#0d293e';
  ctx.beginPath();
  ctx.ellipse(0, -18, 22 + slideMix * 28, 38 - slideMix * 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle snow bow-wave mound under sliding chest.
  if (slideMix > 0.22) {
    ctx.save();
    ctx.translate(penguin.x + facing * 34 * s, penguin.y + 12 * s);
    ctx.scale(facing * s, s);
    ctx.globalAlpha = Math.min(1, slideMix * 1.15);
    ctx.fillStyle = '#f4fbff';
    ctx.beginPath();
    ctx.moveTo(-24, 6);
    ctx.quadraticCurveTo(4, -18, 26, -4);
    ctx.quadraticCurveTo(18, 10, -24, 6);
    ctx.fill();
    ctx.restore();
  }

  // Forward braking snow bank piled in front of heels.
  if (brakeMix > 0.18) {
    ctx.save();
    ctx.translate(penguin.x + facing * 24 * s, penguin.y + 15 * s);
    ctx.scale(facing * s, s);
    ctx.globalAlpha = Math.min(1, brakeMix * 1.1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-18, 8);
    ctx.quadraticCurveTo(-2, -16, 16, -24);
    ctx.quadraticCurveTo(28, -8, 22, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Main articulated penguin (local space faces +X, flipped when moving left).
  ctx.save();
  ctx.translate(penguin.x, penguin.y + (uprightBob + centerDrop) * s);
  ctx.scale(facing * s, s);

  // Far flipper behind body.
  const drawFlipper = (angle, tx, ty, shade) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(angle);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(16, -12, 34, 6, 44, 24);
    ctx.bezierCurveTo(30, 26, 10, 14, -4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 228, 242, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  };

  // Webbed orange feet (local space).
  const drawFoot = (fx, fy, frot) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(frot);
    ctx.fillStyle = '#262b30';
    ctx.beginPath();
    ctx.ellipse(2, 0, 10, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e58e2b';
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.lineTo(13, -3.5);
    ctx.lineTo(15, 0.5);
    ctx.lineTo(12, 4.5);
    ctx.lineTo(-2, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (slideMix > 0.3) {
    // Feet kick straight back during belly slide.
    const kick = Math.sin(waddlePhase * 2.2) * 0.25 * slideMix;
    drawFoot(-44, 4 + kick * 6, 0.1 + kick);
    drawFoot(-46, -2 - kick * 6, -0.1 - kick);
  } else {
    // Upright alternating waddle OR digging heels during braking stand.
    const stepL = Math.sin(waddlePhase) * 9 * (1 - brakeMix);
    const stepR = -stepL;
    const footRot = brakeMix * -0.45;
    drawFoot(-6 + stepL + brakeMix * 16, 16 - brakeMix * 2, footRot);
    drawFoot(6 + stepR + brakeMix * 20, 18 - brakeMix * 2, footRot);
  }

  // Far flipper flared during brake or swept back during slide.
  drawFlipper(
    -0.35 + slideMix * 1.45 - brakeMix * 1.05,
    4 + slideMix * -8,
    -26 + slideMix * 16,
    '#14212c'
  );

  // Rotate torso & head.
  ctx.save();
  ctx.translate(0, -14);
  ctx.rotate(bodyAngle);

  // Tail wedge.
  ctx.fillStyle = '#17232f';
  ctx.beginPath();
  ctx.moveTo(-18, 22);
  ctx.lineTo(-32, 36);
  ctx.lineTo(-10, 32);
  ctx.closePath();
  ctx.fill();

  // Slate-black mantle / body silhouette.
  const bodyGrad = ctx.createLinearGradient(-22, -46, 26, 36);
  bodyGrad.addColorStop(0, '#273a4c');
  bodyGrad.addColorStop(0.55, '#15202b');
  bodyGrad.addColorStop(1, '#0e161e');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.bezierCurveTo(22, -52, 28, -20, 26, 8);
  ctx.bezierCurveTo(25, 32, 12, 38, -2, 36);
  ctx.bezierCurveTo(-24, 34, -27, 4, -22, -24);
  ctx.bezierCurveTo(-19, -46, -10, -54, 0, -54);
  ctx.closePath();
  ctx.fill();

  // Luminous ivory belly & iconic emperor golden-amber chest blush.
  const bellyGrad = ctx.createLinearGradient(0, -40, 6, 34);
  bellyGrad.addColorStop(0, '#f4a836');
  bellyGrad.addColorStop(0.28, '#ffe29c');
  bellyGrad.addColorStop(0.54, '#fcfdff');
  bellyGrad.addColorStop(1, '#e7f2fa');
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.moveTo(6, -38);
  ctx.bezierCurveTo(24, -30, 27, -2, 23, 22);
  ctx.bezierCurveTo(18, 34, 4, 35, -3, 28);
  ctx.bezierCurveTo(-7, 14, -7, -18, 6, -38);
  ctx.closePath();
  ctx.fill();

  // Subtle rim highlight along mantle back.
  ctx.strokeStyle = 'rgba(182, 224, 250, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-19, -30);
  ctx.bezierCurveTo(-24, -6, -24, 18, -12, 31);
  ctx.stroke();

  // Head counter-rotates subtly while sliding so eyes stay locked on cursor!
  ctx.save();
  ctx.translate(2, -50);
  ctx.rotate(-slideMix * 0.62 + brakeMix * 0.12);

  // Dark slate cap.
  ctx.fillStyle = '#111a23';
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 15, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Golden emperor auricular ear patch.
  const earGrad = ctx.createRadialGradient(2, 3, 2, 0, 4, 13);
  earGrad.addColorStop(0, '#ffb53d');
  earGrad.addColorStop(0.55, '#ffd878');
  earGrad.addColorStop(1, 'rgba(255, 228, 158, 0)');
  ctx.fillStyle = earGrad;
  ctx.beginPath();
  ctx.ellipse(-1, 5, 11, 8.5, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Curved beak with orange lower mandibular plate.
  ctx.fillStyle = '#11161c';
  ctx.beginPath();
  ctx.moveTo(12, -3);
  ctx.quadraticCurveTo(28, -2, 34, 4);
  ctx.quadraticCurveTo(24, 7, 12, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ee8b38';
  ctx.beginPath();
  ctx.moveTo(12, 1.8);
  ctx.quadraticCurveTo(24, 2.5, 31, 4.1);
  ctx.quadraticCurveTo(21, 5.8, 12, 4.8);
  ctx.closePath();
  ctx.fill();

  // Blinking eye + bright sky catchlight.
  if (penguin.blinkTimer > 0) {
    ctx.fillStyle = '#090d11';
    ctx.beginPath();
    ctx.arc(8, -4.2, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8.9, -5.0, 1.0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#090d11';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(5.5, -4);
    ctx.lineTo(10.5, -4);
    ctx.stroke();
  }

  ctx.restore(); // head

  // Near flipper (tucked back along body on slide, wide air-brake flare on brake).
  const nearFlipperAngle =
    Math.sin(waddlePhase) * 0.18 * (1 - slideMix) +
    slideMix * -1.48 -
    brakeMix * 0.88;
  drawFlipper(
    nearFlipperAngle,
    -6 + slideMix * -4,
    -12 + slideMix * 4,
    '#1b2a38'
  );

  ctx.restore(); // torso
  ctx.restore(); // penguin
}

function drawTargetReticle() {
  if (!penguin.pointerActive) return;
  const dist = Math.hypot(penguin.targetX - penguin.x, penguin.targetY - penguin.y);
  const alpha = Math.min(0.65, 0.22 + dist * 0.001);
  ctx.save();
  ctx.translate(penguin.targetX, penguin.targetY);
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(240, 132, 32, ${(alpha * 0.95).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAmbientSnow() {
  ctx.save();
  for (const f of ambientFlakes) {
    ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render() {
  ctx.drawImage(bgCanvas, 0, 0, width, height);
  drawTrails();
  drawTargetReticle();
  drawParticles();
  drawPenguin();
  drawAmbientSnow();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

window.addEventListener('resize', resize);
resize();
seedIdleFootprints();
render();
requestAnimationFrame(loop);
