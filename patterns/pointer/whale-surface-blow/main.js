const GLIDE_SPEED = 490;
const BLOW_REACH_PX = 26;
const BLOW_DURATION = 1.05;
const DIVE_DURATION = 1.15;
const MAX_DPR = 1.5;

const stage = document.getElementById('stage');
const canvas = document.getElementById('sea');
const ctx = canvas.getContext('2d', { alpha: false });
const hudState = document.getElementById('hud-state');
const hudDepth = document.getElementById('hud-depth');
const hudHeading = document.getElementById('hud-heading');
const coordsEl = document.getElementById('coords');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;
let horizonY = 248;

// Pre-baked offscreen radial sprite for soft mist puffs (no per-frame gradient allocs)
const mistSprite = document.createElement('canvas');
mistSprite.width = 128;
mistSprite.height = 128;
{
  const mctx = mistSprite.getContext('2d');
  const grad = mctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(244, 241, 234, 0.92)');
  grad.addColorStop(0.32, 'rgba(226, 232, 238, 0.56)');
  grad.addColorStop(0.68, 'rgba(176, 192, 208, 0.18)');
  grad.addColorStop(1, 'rgba(176, 192, 208, 0)');
  mctx.fillStyle = grad;
  mctx.fillRect(0, 0, 128, 128);
}

// Pre-baked moon halo sprite
const moonSprite = document.createElement('canvas');
moonSprite.width = 256;
moonSprite.height = 256;
{
  const gctx = moonSprite.getContext('2d');
  const grad = gctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  grad.addColorStop(0, 'rgba(244, 241, 234, 0.28)');
  grad.addColorStop(0.28, 'rgba(182, 200, 218, 0.11)');
  grad.addColorStop(1, 'rgba(24, 34, 48, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 256, 256);
}

// Deterministic starfield
const stars = [];
for (let i = 0; i < 64; i++) {
  const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 17.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 91.1) * 43758.5453;
  stars.push({
    x: s1 - Math.floor(s1),
    y: (s2 - Math.floor(s2)) * 0.88,
    r: 0.6 + (s3 - Math.floor(s3)) * 1.1,
    a: 0.12 + (s3 - Math.floor(s3)) * 0.38,
  });
}

// Pooled mist puffs & ripple rings (zero allocations in frame loop)
const puffs = Array.from({ length: 96 }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  size: 16,
  grow: 20,
  life: 0,
  maxLife: 1,
  alpha: 0,
}));

const ripples = Array.from({ length: 18 }, () => ({
  active: false,
  x: 0,
  y: 0,
  rx: 10,
  ry: 4,
  speed: 80,
  life: 0,
  maxLife: 1.8,
  alpha: 0,
  width: 2,
}));

const state = {
  whaleX: 0,
  whaleY: 0,
  targetX: 0,
  queuedTargetX: null,
  hasPointer: false,
  dir: 1, // 1 = right, -1 = left
  phase: 'glide', // 'glide' | 'blow' | 'dive'
  phaseTime: 0,
  time: 0,
  surface: 0, // 0 = deep shadow, 1 = arched at surface
  diveArc: 0, // 0..1 dive curvature
  tailPhase: 0,
  emitTimer: 0,
  rippleTimer: 0,
  wakeX: 0,
  wakeY: 0,
  wakeAlpha: 0,
  flukePrintX: 0,
  flukePrintY: 0,
  flukePrintAlpha: 0,
  flukePrintRadius: 18,
  lastBlowX: 0,
  lastHudPhase: '',
};

let bgGradient = null;
let seaGradient = null;

function resize() {
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  horizonY = Math.round(height * 0.35);

  bgGradient = ctx.createLinearGradient(0, 0, 0, horizonY);
  bgGradient.addColorStop(0, '#090d14');
  bgGradient.addColorStop(0.68, '#111824');
  bgGradient.addColorStop(1, '#1c2635');

  seaGradient = ctx.createLinearGradient(0, horizonY, 0, height);
  seaGradient.addColorStop(0, '#16202e');
  seaGradient.addColorStop(0.24, '#0f1723');
  seaGradient.addColorStop(0.7, '#090e16');
  seaGradient.addColorStop(1, '#06090e');

  if (state.whaleX === 0) {
    state.whaleX = width * 0.25;
    state.whaleY = height * 0.61;
    state.targetX = width * 0.34;
    state.wakeX = state.whaleX;
    state.wakeY = state.whaleY;
  } else {
    state.whaleX = Math.max(width * 0.12, Math.min(width * 0.88, state.whaleX));
    state.whaleY = height * 0.61;
    state.targetX = Math.max(width * 0.14, Math.min(width * 0.86, state.targetX));
  }
}

function spawnPuff(x, y, vx, vy, size, grow, maxLife, alpha) {
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (!p.active) {
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.grow = grow;
      p.life = 0;
      p.maxLife = maxLife;
      p.alpha = alpha;
      return;
    }
  }
}

function spawnRipple(x, y, rx, speed, maxLife, alpha, lineWidth) {
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    if (!r.active) {
      r.active = true;
      r.x = x;
      r.y = y;
      r.rx = rx;
      r.ry = rx * 0.24;
      r.speed = speed;
      r.life = 0;
      r.maxLife = maxLife;
      r.alpha = alpha;
      r.width = lineWidth;
      return;
    }
  }
}

function triggerBlow(x) {
  state.phase = 'blow';
  state.phaseTime = 0;
  state.lastBlowX = x;
  state.wakeX = x;
  state.wakeY = state.whaleY - 8;
  state.wakeAlpha = 1;
  state.emitTimer = 0;
  state.rippleTimer = 0;
  // Immediate opening breach ring + mist burst
  spawnRipple(x, state.whaleY - 12, 26, 155, 2.2, 0.72, 2.2);
  spawnRipple(x, state.whaleY - 12, 12, 118, 1.9, 0.56, 1.5);
  const bx = x + state.dir * 66;
  const by = state.whaleY - 46;
  for (let i = 0; i < 14; i++) {
    const spread = (i / 13 - 0.5) * 2;
    spawnPuff(
      bx + spread * 10,
      by - Math.random() * 14,
      26 + spread * 24 + Math.random() * 22,
      -175 - Math.random() * 95,
      16 + Math.random() * 12,
      46 + Math.random() * 28,
      1.35 + Math.random() * 0.55,
      0.56 + Math.random() * 0.22
    );
  }
}

function handlePointer(clientX) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(width * 0.14, Math.min(width * 0.86, clientX - rect.left));
  const lon = (12.6 - (nx / width) * 1.1).toFixed(2);
  coordsEl.textContent = `58°42′N · 0${lon}°W`;

  if (!state.hasPointer) {
    state.hasPointer = true;
    state.targetX = nx;
    return;
  }

  if (state.phase === 'blow') {
    if (Math.abs(nx - state.lastBlowX) > 70) {
      state.queuedTargetX = nx;
    }
    return;
  }

  if (state.phase === 'dive') {
    state.queuedTargetX = nx;
    return;
  }

  state.targetX = nx;
}

stage.addEventListener('pointermove', (e) => {
  handlePointer(e.clientX);
});

stage.addEventListener('pointerdown', (e) => {
  handlePointer(e.clientX);
  if (state.phase === 'glide' && Math.abs(state.whaleX - state.targetX) < 120) {
    triggerBlow(state.whaleX);
  }
});

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutSine(t) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function update(dt) {
  state.time += dt;
  state.tailPhase += dt * (state.phase === 'blow' ? 2.6 : state.phase === 'dive' ? 4.4 : 3.2);

  if (state.phase === 'glide') {
    const dx = state.targetX - state.whaleX;
    const dist = Math.abs(dx);
    if (dist > 4) {
      state.dir = dx > 0 ? 1 : -1;
      const stepSpeed = Math.min(GLIDE_SPEED, 110 + dist * 2.2);
      const move = Math.min(dist, stepSpeed * dt);
      state.whaleX += state.dir * move;
    } else if (!state.hasPointer) {
      // Gentle idle patrol on initial load before user interacts
      state.targetX = width * (state.dir > 0 ? 0.42 : 0.24);
    }

    state.surface += (0 - state.surface) * Math.min(1, dt * 4);
    state.diveArc += (0 - state.diveArc) * Math.min(1, dt * 4);

    if (state.hasPointer && dist <= BLOW_REACH_PX) {
      triggerBlow(state.whaleX);
    }
  } else if (state.phase === 'blow') {
    state.phaseTime += dt;
    const t = Math.min(1, state.phaseTime / BLOW_DURATION);
    // Smooth arch up to full paper-light exposure, hold, then begin dipping
    state.surface = t < 0.28
      ? easeOutCubic(t / 0.28)
      : t < 0.78
        ? 1
        : 1 - easeInOutSine((t - 0.78) / 0.22) * 0.22;
    state.diveArc = t > 0.72 ? easeInOutSine((t - 0.72) / 0.28) * 0.35 : 0;

    // Sustained tall mist spout during first 0.58s of blow
    state.emitTimer += dt;
    if (state.phaseTime < 0.62 && state.emitTimer > 0.028) {
      state.emitTimer = 0;
      const bx = state.whaleX + state.dir * 66;
      const by = state.whaleY - 42 * state.surface;
      const decay = 1 - state.phaseTime / 0.68;
      for (let i = 0; i < 3; i++) {
        spawnPuff(
          bx + (Math.random() - 0.5) * 14,
          by - Math.random() * 10,
          38 + Math.random() * 34 + (1 - decay) * 28,
          -(160 + Math.random() * 95) * (0.6 + decay * 0.55),
          14 + Math.random() * 14,
          50 + Math.random() * 28,
          1.25 + Math.random() * 0.65,
          0.42 + decay * 0.28
        );
      }
    }

    state.rippleTimer += dt;
    if (state.rippleTimer > 0.24) {
      state.rippleTimer = 0;
      spawnRipple(state.whaleX + state.dir * 10, state.whaleY - 10, 22, 138, 2.3, 0.58, 1.8);
    }

    if (state.phaseTime >= BLOW_DURATION) {
      state.phase = 'dive';
      state.phaseTime = 0;
      state.flukePrintX = state.whaleX - state.dir * 78;
      state.flukePrintY = state.whaleY - 6;
      state.flukePrintAlpha = 0.85;
      state.flukePrintRadius = 24;
      spawnRipple(state.flukePrintX, state.flukePrintY, 18, 124, 2.4, 0.64, 2);
    }
  } else if (state.phase === 'dive') {
    state.phaseTime += dt;
    const t = Math.min(1, state.phaseTime / DIVE_DURATION);
    state.surface = Math.max(0, (1 - easeInOutSine(t)) * 0.78);
    state.diveArc = t < 0.55 ? 0.35 + easeOutCubic(t / 0.55) * 0.65 : 1 - (t - 0.55) / 0.45;
    // Slide slightly forward and down as the whale folds into the ink
    state.whaleX += state.dir * (95 * (1 - t * 0.4)) * dt;

    if (state.phaseTime >= DIVE_DURATION) {
      state.phase = 'glide';
      state.phaseTime = 0;
      if (state.queuedTargetX !== null) {
        state.targetX = state.queuedTargetX;
        state.queuedTargetX = null;
      }
    }
  }

  // Update drifting mist puffs
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    const u = p.life / p.maxLife;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // Sea breeze shears the spout rightward while gravity softens the climb
    p.vx += 42 * dt;
    p.vy += 128 * dt;
    p.size += p.grow * dt;
    p.alpha *= Math.pow(0.86, dt * 10);
    if (u > 0.72) p.alpha *= 0.94;
  }

  // Update ripple rings
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    if (!r.active) continue;
    r.life += dt;
    if (r.life >= r.maxLife) {
      r.active = false;
      continue;
    }
    const u = r.life / r.maxLife;
    r.rx += r.speed * (1 - u * 0.45) * dt;
    r.ry = r.rx * 0.24;
    r.alpha = (1 - u) * (1 - u) * 0.62;
  }

  if (state.wakeAlpha > 0.005) {
    state.wakeAlpha *= Math.pow(0.62, dt);
  }
  if (state.flukePrintAlpha > 0.005) {
    state.flukePrintAlpha *= Math.pow(0.64, dt);
    state.flukePrintRadius += 58 * dt;
  }

  // Update HUD cleanly (avoid needless layout writes)
  const label = state.phase === 'blow' ? 'BLOWING' : state.phase === 'dive' ? 'DIVING' : 'GLIDING';
  if (label !== state.lastHudPhase) {
    state.lastHudPhase = label;
    hudState.textContent = label;
  }
  const depthM = state.phase === 'blow'
    ? (0.2 + (1 - state.surface) * 2.4).toFixed(1)
    : state.phase === 'dive'
      ? (1.4 + state.phaseTime * 7.2).toFixed(1)
      : (5.8 + Math.sin(state.time * 1.4) * 0.5).toFixed(1);
  hudDepth.textContent = `${depthM} M`;
  hudHeading.textContent = state.dir > 0 ? '092° E' : '272° W';
}

function drawSkyAndHorizon() {
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, horizonY);

  // Subtle stars
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.fillStyle = `rgba(244, 241, 234, ${s.a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x * width, s.y * horizonY, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft moon glow upper-right
  const mx = width * 0.74;
  const my = horizonY * 0.38;
  ctx.drawImage(moonSprite, mx - 160, my - 160, 320, 320);
  ctx.fillStyle = 'rgba(244, 241, 234, 0.86)';
  ctx.beginPath();
  ctx.arc(mx, my, 12, 0, Math.PI * 2);
  ctx.fill();

  // Sea body
  ctx.fillStyle = seaGradient;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Moon-path shimmer glints on ink sea (soft tapered organic ellipses)
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const y = horizonY + 10 + Math.pow(t, 1.48) * (height - horizonY) * 0.78;
    const waveOffset = Math.sin(state.time * 1.3 + i * 1.35) * (10 + t * 24) + Math.cos(i * 2.7) * (6 + t * 14);
    const w = (18 + t * 56) * (0.65 + 0.55 * Math.abs(Math.sin(state.time * 1.1 + i * 0.9)));
    const h = 1.0 + t * 1.4;
    ctx.fillStyle = `rgba(222, 232, 240, ${(0.11 - t * 0.068).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(mx + waveOffset, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp horizon line haze
  ctx.fillStyle = 'rgba(204, 218, 232, 0.16)';
  ctx.fillRect(0, horizonY - 0.5, width, 1.2);
}

function drawSeaSwells(frontOnly = false) {
  const startRow = frontOnly ? 7 : 0;
  const endRow = frontOnly ? 13 : 7;
  for (let row = startRow; row < endRow; row++) {
    const t = row / 12;
    const baseY = horizonY + 26 + Math.pow(t, 1.28) * (height - horizonY - 40);
    const amp = 2.5 + t * 5.2;
    const freq = 0.0085 - t * 0.0028;
    const speed = state.time * (0.7 + t * 0.35);

    ctx.beginPath();
    for (let x = 0; x <= width; x += 28) {
      const y = baseY + Math.sin(x * freq + speed + row * 1.7) * amp + Math.cos(x * freq * 1.9 - speed * 0.6) * (amp * 0.38);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = frontOnly
      ? `rgba(176, 198, 218, ${(0.065 + t * 0.05).toFixed(3)})`
      : `rgba(164, 188, 212, ${(0.055 + t * 0.045).toFixed(3)})`;
    ctx.lineWidth = 1 + t * 0.6;
    ctx.stroke();
  }
}

function drawRipplesAndWake(frontOnly = false) {
  if (!frontOnly) {
    // Glassy fluke print circle left after dive
    if (state.flukePrintAlpha > 0.01) {
      ctx.save();
      ctx.translate(state.flukePrintX, state.flukePrintY);
      ctx.scale(1, 0.25);
      ctx.beginPath();
      ctx.arc(0, 0, state.flukePrintRadius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(176, 198, 218, ${(state.flukePrintAlpha * 0.08).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 241, 234, ${(state.flukePrintAlpha * 0.38).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // Residual white surface slick foam around blow site
    if (state.wakeAlpha > 0.01) {
      ctx.save();
      ctx.translate(state.wakeX, state.wakeY);
      ctx.scale(1, 0.24);
      for (let i = 0; i < 3; i++) {
        const rr = 48 + i * 38 + (1 - state.wakeAlpha) * 65;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(244, 241, 234, ${(state.wakeAlpha * (0.34 - i * 0.09)).toFixed(3)})`;
        ctx.lineWidth = 1.6 - i * 0.3;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Active expanding elliptical ripple rings (back half behind whale, front arc softly in front)
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    if (!r.active) continue;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.beginPath();
    if (frontOnly) {
      ctx.ellipse(0, 0, r.rx, r.ry, 0, 0.1, Math.PI - 0.1);
      ctx.strokeStyle = `rgba(244, 241, 234, ${(r.alpha * 0.65).toFixed(3)})`;
    } else {
      ctx.ellipse(0, 0, r.rx, r.ry, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = `rgba(244, 241, 234, ${r.alpha.toFixed(3)})`;
    }
    ctx.lineWidth = r.width;
    ctx.stroke();
    ctx.restore();
  }
}

function drawWhale() {
  const s = state.surface;
  const d = state.diveArc;
  const swimBob = Math.sin(state.tailPhase) * (1 - s * 0.7) * 5;
  const x = state.whaleX;
  const y = state.whaleY + swimBob + (1 - s) * 18 + d * 28;
  const tailKick = Math.sin(state.tailPhase - 0.9) * 11;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(state.dir * 1.14, 1.14);

  // Gentle submerged bow V-wake lines while gliding
  if (state.phase === 'glide') {
    ctx.save();
    ctx.strokeStyle = 'rgba(208, 224, 238, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(126, -2);
    ctx.quadraticCurveTo(36, -30, -118, -50);
    ctx.moveTo(126, 4);
    ctx.quadraticCurveTo(38, 26, -114, 46);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle ambient water diffusion directly under whale body (no hard oval edge)
  const ambGrad = ctx.createRadialGradient(-10, 4, 14, -10, 4, 165);
  ambGrad.addColorStop(0, `rgba(128, 162, 188, ${(0.18 + (1 - s) * 0.1).toFixed(3)})`);
  ambGrad.addColorStop(0.55, `rgba(74, 108, 134, ${(0.08 + (1 - s) * 0.05).toFixed(3)})`);
  ambGrad.addColorStop(1, 'rgba(10, 16, 24, 0)');
  ctx.fillStyle = ambGrad;
  ctx.beginPath();
  ctx.ellipse(-10, 6, 175, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pectoral fins (underwater cool slate silhouette)
  const finAlpha = 0.34 + (1 - s) * 0.22;
  ctx.fillStyle = `rgba(148, 172, 194, ${finAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(42, 14);
  ctx.quadraticCurveTo(10, 56, -42, 68);
  ctx.quadraticCurveTo(-18, 34, 8, 16);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(36, -10);
  ctx.quadraticCurveTo(8, -42, -32, -46);
  ctx.quadraticCurveTo(-10, -24, 8, -12);
  ctx.closePath();
  ctx.fill();

  // Main body contour (submerged pale shadow -> arched paper-light surfacing back)
  const pitch = d > 0.05 ? d * 0.28 : -s * 0.08;
  ctx.rotate(pitch);

  const bodyPath = new Path2D();
  bodyPath.moveTo(126, -2); // rostrum nose
  bodyPath.bezierCurveTo(118, -32, 54, -42 - s * 22, -16, -34 - s * 24); // head + arched back
  bodyPath.bezierCurveTo(-76, -28 - s * 10, -124, -14 + d * 8, -168, tailKick * 0.4 - 6 + d * 22); // peduncle
  // Notched fluke blades
  bodyPath.quadraticCurveTo(-194, tailKick - 34 + d * 28, -214, tailKick - 44 + d * 34);
  bodyPath.quadraticCurveTo(-196, tailKick - 6 + d * 26, -182, tailKick + 2 + d * 24);
  bodyPath.quadraticCurveTo(-196, tailKick + 12 + d * 24, -210, tailKick + 40 + d * 30);
  bodyPath.quadraticCurveTo(-184, tailKick + 28 + d * 22, -164, tailKick * 0.4 + 10 + d * 18);
  bodyPath.bezierCurveTo(-116, 22 + d * 8, -56, 30, 12, 26); // belly contour
  bodyPath.bezierCurveTo(72, 22, 118, 16, 126, -2);
  bodyPath.closePath();

  // Color shifts from cool submerged paper-blue shadow to crisp ink-and-paper crest
  const bodyGrad = ctx.createLinearGradient(0, -58, 0, 32);
  if (s > 0.15) {
    bodyGrad.addColorStop(0, `rgba(244, 241, 234, ${(0.72 + s * 0.28).toFixed(3)})`);
    bodyGrad.addColorStop(0.38, `rgba(202, 214, 226, ${(0.64 + s * 0.26).toFixed(3)})`);
    bodyGrad.addColorStop(0.75, 'rgba(62, 82, 102, 0.72)');
    bodyGrad.addColorStop(1, 'rgba(20, 30, 42, 0.42)');
  } else {
    bodyGrad.addColorStop(0, 'rgba(182, 200, 216, 0.56)');
    bodyGrad.addColorStop(0.5, 'rgba(128, 152, 174, 0.42)');
    bodyGrad.addColorStop(1, 'rgba(42, 60, 78, 0.22)');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill(bodyPath);

  // Subtle dorsal ridge highlight + ink sheen on surfacing roll
  if (s > 0.08) {
    ctx.beginPath();
    ctx.moveTo(106, -12 - s * 10);
    ctx.bezierCurveTo(56, -34 - s * 22, -4, -34 - s * 24, -68, -24 - s * 11);
    ctx.strokeStyle = `rgba(244, 241, 234, ${(s * 0.92).toFixed(3)})`;
    ctx.lineWidth = 3 + s * 3.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Small raised dorsal knuckle/ridge
    ctx.beginPath();
    ctx.moveTo(-36, -30 - s * 19);
    ctx.quadraticCurveTo(-50, -44 - s * 22, -62, -26 - s * 12);
    ctx.fillStyle = `rgba(244, 241, 234, ${(s * 0.88).toFixed(3)})`;
    ctx.fill();

    // Blowhole dark slit + splash collar
    ctx.fillStyle = 'rgba(10, 14, 20, 0.75)';
    ctx.beginPath();
    ctx.ellipse(68, -26 - s * 16, 6, 2.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Notice: draw dark water occlusion only in dive/glide, crisp surf line on blow
  if (s > 0.12) {
    ctx.beginPath();
    ctx.moveTo(-118, -4 + s * 4);
    ctx.quadraticCurveTo(0, -10 + s * 2, 128, -2 + s * 4);
    ctx.strokeStyle = `rgba(244, 241, 234, ${(s * 0.72).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const waterLap = ctx.createLinearGradient(0, -4, 0, 48);
    waterLap.addColorStop(0, `rgba(9, 14, 22, ${(0.18 * s).toFixed(3)})`);
    waterLap.addColorStop(0.55, `rgba(9, 14, 22, ${(0.66 * s).toFixed(3)})`);
    waterLap.addColorStop(1, 'rgba(9, 14, 22, 0.92)');
    ctx.fillStyle = waterLap;
    ctx.beginPath();
    ctx.moveTo(-142, 0);
    ctx.quadraticCurveTo(0, -6, 134, 2);
    ctx.lineTo(154, 48);
    ctx.lineTo(-224, 62);
    ctx.closePath();
    ctx.fill();
  }

  // During deep dive, draw prominent arched tail fluke silhouette clearly breaking the ink
  if (state.phase === 'dive') {
    const flukeLift = Math.sin(Math.min(1, state.phaseTime / DIVE_DURATION) * Math.PI);
    ctx.save();
    ctx.translate(-156, -8 - flukeLift * 24);
    ctx.rotate(-0.42 - flukeLift * 0.18);
    ctx.fillStyle = `rgba(222, 228, 232, ${(0.28 + flukeLift * 0.56).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(10, 8);
    ctx.quadraticCurveTo(-18, -32, -46, -42);
    ctx.quadraticCurveTo(-30, -8, -16, 4);
    ctx.quadraticCurveTo(-32, 14, -44, 42);
    ctx.quadraticCurveTo(-16, 28, 10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawMistSpout() {
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (!p.active || p.alpha < 0.01) continue;
    ctx.globalAlpha = Math.min(1, p.alpha);
    const half = p.size * 0.5;
    ctx.drawImage(mistSprite, p.x - half, p.y - half, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function render() {
  drawSkyAndHorizon();
  drawSeaSwells(false);
  drawRipplesAndWake(false);
  drawWhale();
  drawRipplesAndWake(true);
  drawSeaSwells(true);
  drawMistSpout();
}

function seedReducedMotion() {
  state.whaleX = width * 0.54;
  state.whaleY = height * 0.61;
  state.surface = 0.94;
  state.phase = 'blow';
  state.dir = 1;
  hudState.textContent = 'BLOWING';
  hudDepth.textContent = '0.4 M';
  hudHeading.textContent = '092° E';
  spawnRipple(state.whaleX, state.whaleY - 10, 68, 0, 10, 0.52, 2);
  spawnRipple(state.whaleX, state.whaleY - 10, 134, 0, 10, 0.34, 1.5);
  const bx = state.whaleX + 66;
  const by = state.whaleY - 40;
  for (let i = 0; i < 22; i++) {
    const u = i / 21;
    spawnPuff(
      bx + u * 54 + Math.sin(i * 1.9) * 14,
      by - u * 188,
      0,
      0,
      26 + u * 72,
      0,
      10,
      0.56 - u * 0.24
    );
  }
  render();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reducedMotion) render();
});

if (reducedMotion) {
  seedReducedMotion();
} else {
  render();
  requestAnimationFrame(loop);
}
