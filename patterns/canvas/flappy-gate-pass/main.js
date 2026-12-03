/**
 * Flappy Gate Pass: 2D ballistic flight through scrolling pipe gates with parabolic fall,
 * velocity-coupled pitch, wing-beat animation, trajectory markers and a scrolling ground.
 * Runs a smooth predictive autopilot by default; clicking or pressing Space switches to manual.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 1320; // px/s^2 downward acceleration at 720px reference height
const FLAP_IMPULSE = 420; // px/s upward velocity kick on each wing beat
const SCROLL_SPEED = 235; // px/s horizontal speed of pipes and ground
const PIPE_SPACING = 340; // px between successive pipe centers
const PIPE_WIDTH = 78; // px shaft width of each pipe
const GAP_HEIGHT = 178; // px vertical opening between top and bottom pipes
const GROUND_HEIGHT = 96; // px scrolling ground band height
const WARMUP_SECONDS = 2.6; // seconds simulated before the first rendered frame
const TRAIL_MAX = 46; // parabolic flight-path dots retained behind the bird
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scoreEl = document.querySelector('[data-score]');
const pitchEl = document.querySelector('[data-pitch]');
const modeEl = document.querySelector('[data-mode]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let groundY = 624;

let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const bird = {
  x: 340,
  y: 300,
  vy: 0,
  angle: 0,
  wingPhase: 0,
  flapFlash: 0,
};

let pipes = [];
let trail = [];
let rings = [];
let clouds = [];
let hills = [];
let groundOffset = 0;
let score = 0;
let manualUntil = 0;
let simTime = 0;
let lastFrameMs = 0;
let initialized = false;

function buildScenery() {
  clouds = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({
      x: (i / 8) * width + rand() * 140,
      y: height * (0.1 + rand() * 0.34),
      w: (90 + rand() * 95) * scale,
      h: (28 + rand() * 24) * scale,
      speed: (18 + rand() * 22) * scale,
    });
  }
  hills = [];
  for (let i = 0; i < 10; i++) {
    hills.push({
      x: (i / 8) * width * 1.25,
      r: (140 + rand() * 140) * scale,
      tint: i % 2 === 0 ? '#d8cca9' : '#cbbd97',
    });
  }
}

function nextGapY(prevY) {
  const minY = Math.max(height * 0.25, 130 * scale);
  const maxY = groundY - Math.max(height * 0.24, 155 * scale);
  const target = minY + rand() * (maxY - minY);
  if (prevY === null) return height * 0.48;
  const maxDelta = 175 * scale;
  return Math.max(minY, Math.min(maxY, prevY + Math.max(-maxDelta, Math.min(maxDelta, target - prevY))));
}

function resetWorld() {
  seed = 41;
  score = 0;
  simTime = 0;
  groundOffset = 0;
  bird.x = width * 0.3;
  bird.y = height * 0.46;
  bird.vy = -FLAP_IMPULSE * 0.35 * scale;
  bird.angle = -0.15;
  bird.wingPhase = 0;
  bird.flapFlash = 0;
  trail = [];
  rings = [];
  pipes = [];
  const spacing = PIPE_SPACING * scale;
  let lastY = height * 0.48;
  for (let i = 0; i < 6; i++) {
    lastY = nextGapY(i === 0 ? null : lastY);
    pipes.push({
      x: bird.x + 280 * scale + i * spacing,
      gapY: lastY,
      passed: false,
      pulse: 0,
    });
  }
  buildScenery();
  const steps = Math.round(WARMUP_SECONDS * 60);
  for (let i = 0; i < steps; i++) step(1 / 60);
}

function triggerFlap() {
  bird.vy = -FLAP_IMPULSE * scale;
  bird.flapFlash = 1;
  rings.push({ x: bird.x - 10 * scale, y: bird.y + 8 * scale, r: 6 * scale, alpha: 0.7 });
}

function step(dt) {
  simTime += dt;
  const speed = SCROLL_SPEED * scale;
  const g = GRAVITY * scale;
  const pipeW = PIPE_WIDTH * scale;
  const gapH = GAP_HEIGHT * scale;

  // Autopilot picks a smooth glide target just beneath the approaching pipe's gap center.
  if (simTime > manualUntil) {
    let targetPipe = null;
    for (let i = 0; i < pipes.length; i++) {
      if (pipes[i].x + pipeW * 0.55 > bird.x - 14 * scale) {
        targetPipe = pipes[i];
        break;
      }
    }
    const desiredY = targetPipe ? targetPipe.gapY + gapH * 0.14 : height * 0.48;
    const predictedY = bird.y + bird.vy * 0.11;
    if ((predictedY > desiredY && bird.vy > 45 * scale) || bird.y > groundY - 68 * scale) {
      triggerFlap();
    }
  }

  // Ballistic vertical integration (parabolic fall between flaps).
  bird.vy = Math.min(bird.vy + g * dt, 760 * scale);
  bird.y += bird.vy * dt;
  if (bird.y < 26 * scale) {
    bird.y = 26 * scale;
    bird.vy = Math.max(0, bird.vy);
  }
  if (bird.y > groundY - 20 * scale) {
    bird.y = groundY - 20 * scale;
    triggerFlap();
  }

  const targetAngle = Math.max(-0.55, Math.min(0.95, bird.vy / (470 * scale)));
  bird.angle += (targetAngle - bird.angle) * Math.min(1, dt * 11);
  bird.wingPhase += dt * (bird.flapFlash > 0.2 ? 26 : 11);
  bird.flapFlash = Math.max(0, bird.flapFlash - dt * 3.4);

  // Advance scrolling ground, parallax clouds and pipes.
  groundOffset = (groundOffset + speed * dt) % (48 * scale);

  for (let i = 0; i < clouds.length; i++) {
    clouds[i].x -= clouds[i].speed * dt;
    if (clouds[i].x + clouds[i].w < -40) clouds[i].x = width + 60;
  }

  for (let i = 0; i < trail.length; i++) {
    trail[i].x -= speed * dt;
    trail[i].age += dt;
  }
  if (trail.length === 0 || Math.hypot(bird.x - trail[trail.length - 1].x, bird.y - trail[trail.length - 1].y) > 13 * scale) {
    trail.push({ x: bird.x - 12 * scale, y: bird.y, age: 0, flap: bird.flapFlash > 0.65 });
    if (trail.length > TRAIL_MAX) trail.shift();
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].x -= speed * dt * 0.85;
    rings[i].r += 68 * scale * dt;
    rings[i].alpha -= dt * 1.6;
    if (rings[i].alpha <= 0) rings.splice(i, 1);
  }

  let rightmost = 0;
  let rightmostY = height * 0.48;
  for (let i = 0; i < pipes.length; i++) {
    const p = pipes[i];
    p.x -= speed * dt;
    p.pulse = Math.max(0, p.pulse - dt * 2.2);
    if (!p.passed && p.x + pipeW * 0.5 < bird.x) {
      p.passed = true;
      p.pulse = 1;
      score++;
    }
    if (p.x > rightmost) {
      rightmost = p.x;
      rightmostY = p.gapY;
    }
  }

  const spacing = PIPE_SPACING * scale;
  for (let i = 0; i < pipes.length; i++) {
    const p = pipes[i];
    if (p.x + pipeW < -40 * scale) {
      p.x = rightmost + spacing;
      p.gapY = nextGapY(rightmostY);
      p.passed = false;
      p.pulse = 0;
      rightmost = p.x;
      rightmostY = p.gapY;
    }
  }
}

function drawPipe(p) {
  const pipeW = PIPE_WIDTH * scale;
  const gapH = GAP_HEIGHT * scale;
  const lipH = 26 * scale;
  const lipOut = 8 * scale;
  const topH = p.gapY - gapH * 0.5;
  const botY = p.gapY + gapH * 0.5;
  const botH = Math.max(0, groundY - botY);
  const x = p.x - pipeW * 0.5;

  const drawSegment = (sx, sy, sw, sh, lipAtBottom) => {
    if (sh <= 0) return;
    // Main column
    ctx.fillStyle = '#3b6b59';
    ctx.fillRect(sx, sy, sw, sh);
    // Sunlit highlight stripe
    ctx.fillStyle = '#5a8f7a';
    ctx.fillRect(sx + sw * 0.14, sy, sw * 0.18, sh);
    // Deep right shadow
    ctx.fillStyle = '#254a3d';
    ctx.fillRect(sx + sw * 0.74, sy, sw * 0.26, sh);
    // Crisp architectural outline
    ctx.strokeStyle = '#1d362d';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeRect(sx, sy, sw, sh);

    // Beveled lip cap
    const ly = lipAtBottom ? sy + sh - lipH : sy;
    ctx.fillStyle = '#477c68';
    ctx.fillRect(sx - lipOut, ly, sw + lipOut * 2, lipH);
    ctx.fillStyle = '#6da38e';
    ctx.fillRect(sx - lipOut + sw * 0.14, ly + 2, sw * 0.2, lipH - 4);
    ctx.fillStyle = '#284e40';
    ctx.fillRect(sx + sw * 0.74, ly, sw * 0.26 + lipOut, lipH);
    ctx.strokeStyle = '#1d362d';
    ctx.strokeRect(sx - lipOut, ly, sw + lipOut * 2, lipH);
  };

  drawSegment(x, -4, pipeW, topH + 4, true);
  drawSegment(x, botY, pipeW, botH + 2, false);

  // Subtle gate-pass glow inside the gap when cleared
  if (p.pulse > 0.01) {
    ctx.save();
    ctx.globalAlpha = p.pulse * 0.42;
    ctx.strokeStyle = '#d94b27';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(p.x, topH + 8 * scale);
    ctx.lineTo(p.x, botY - 8 * scale);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBird() {
  const s = 18 * scale;
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.angle);

  // Tail feathers
  ctx.fillStyle = '#a83418';
  ctx.beginPath();
  ctx.moveTo(-s * 0.85, 0);
  ctx.lineTo(-s * 1.55, -s * 0.42);
  ctx.lineTo(-s * 1.4, s * 0.36);
  ctx.closePath();
  ctx.fill();

  // Body
  ctx.fillStyle = '#dc4c24';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 1.15, s * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm cream belly crescent
  ctx.fillStyle = '#f8e6c8';
  ctx.beginPath();
  ctx.ellipse(s * 0.12, s * 0.28, s * 0.82, s * 0.46, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Beak
  ctx.fillStyle = '#f0a629';
  ctx.beginPath();
  ctx.moveTo(s * 0.95, -s * 0.16);
  ctx.lineTo(s * 1.65, s * 0.08);
  ctx.lineTo(s * 0.95, s * 0.32);
  ctx.closePath();
  ctx.fill();

  // Eye
  ctx.fillStyle = '#fff9f0';
  ctx.beginPath();
  ctx.arc(s * 0.48, -s * 0.24, s * 0.29, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f1914';
  ctx.beginPath();
  ctx.arc(s * 0.56, -s * 0.24, s * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Articulated flapping wing
  const wingY = Math.sin(bird.wingPhase) * s * 0.55;
  ctx.fillStyle = '#f4b644';
  ctx.beginPath();
  ctx.moveTo(-s * 0.35, -s * 0.05);
  ctx.quadraticCurveTo(-s * 0.5, -s * 0.65 + wingY, s * 0.35, -s * 0.02 + wingY * 0.7);
  ctx.quadraticCurveTo(-s * 0.1, s * 0.48 + wingY * 0.35, -s * 0.35, -s * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9c3615';
  ctx.lineWidth = Math.max(1.2, 1.6 * scale);
  ctx.stroke();

  ctx.restore();
}

function render() {
  // Warm sunlit sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#efe1c4');
  sky.addColorStop(0.58, '#f7eedb');
  sky.addColorStop(1, '#e8d4ad');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY);

  // Distant geometric sun disc
  ctx.fillStyle = 'rgba(240, 174, 72, 0.28)';
  ctx.beginPath();
  ctx.arc(width * 0.78, height * 0.24, 68 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(247, 198, 108, 0.46)';
  ctx.beginPath();
  ctx.arc(width * 0.78, height * 0.24, 42 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Parallax clouds
  ctx.fillStyle = 'rgba(255, 251, 242, 0.76)';
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, c.h * 0.5);
    ctx.fill();
  }

  // Rolling horizon hills
  for (let i = 0; i < hills.length; i++) {
    const h = hills[i];
    const hx = ((h.x - simTime * 28 * scale) % (width + h.r * 2) + (width + h.r * 2)) % (width + h.r * 2) - h.r;
    ctx.fillStyle = h.tint;
    ctx.beginPath();
    ctx.arc(hx, groundY + h.r * 0.45, h.r, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Pipes
  for (let i = 0; i < pipes.length; i++) drawPipe(pipes[i]);

  // Dotted parabolic trajectory behind bird
  for (let i = 0; i < trail.length; i++) {
    const t = trail[i];
    const alpha = Math.max(0, 1 - t.age / 2.2) * 0.75;
    if (alpha <= 0.02) continue;
    ctx.fillStyle = t.flap ? `rgba(217, 75, 39, ${alpha})` : `rgba(31, 25, 20, ${alpha * 0.45})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, (t.flap ? 4.4 : 2.6) * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wing-beat impulse rings
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    ctx.strokeStyle = `rgba(217, 75, 39, ${r.alpha})`;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawBird();

  // Scrolling ground strip with diagonal chevron turf
  ctx.fillStyle = '#c59d69';
  ctx.fillRect(0, groundY, width, height - groundY);

  const turfH = 22 * scale;
  ctx.fillStyle = '#739557';
  ctx.fillRect(0, groundY, width, turfH);

  // Chevron stripes scrolling at exact pipe speed
  const stripeW = 48 * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, groundY, width, turfH);
  ctx.clip();
  ctx.fillStyle = '#5a7b42';
  for (let sx = -groundOffset - stripeW; sx < width + stripeW; sx += stripeW) {
    ctx.beginPath();
    ctx.moveTo(sx, groundY + turfH);
    ctx.lineTo(sx + stripeW * 0.48, groundY + turfH);
    ctx.lineTo(sx + stripeW * 0.72, groundY);
    ctx.lineTo(sx + stripeW * 0.24, groundY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp top & subsurface dividers
  ctx.fillStyle = '#293923';
  ctx.fillRect(0, groundY, width, Math.max(2, 2.5 * scale));
  ctx.fillStyle = '#9a7446';
  ctx.fillRect(0, groundY + turfH, width, Math.max(2, 3 * scale));

  // Subsoil pebbles scrolling with ground
  ctx.fillStyle = 'rgba(112, 81, 44, 0.35)';
  const subStep = 96 * scale;
  const subOff = (simTime * SCROLL_SPEED * scale) % subStep;
  for (let px = -subOff; px < width + subStep; px += subStep) {
    ctx.fillRect(px + 14 * scale, groundY + turfH + 18 * scale, 22 * scale, 6 * scale);
    ctx.fillRect(px + 54 * scale, groundY + turfH + 40 * scale, 30 * scale, 5 * scale);
  }

  scoreEl.textContent = String(score).padStart(2, '0');
  const deg = Math.round((-bird.angle * 180) / Math.PI);
  pitchEl.textContent = `${deg >= 0 ? '+' : ''}${String(deg).padStart(2, '0')}°`;
  modeEl.textContent = simTime > manualUntil ? 'AUTO' : 'PILOT';
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  groundY = height - GROUND_HEIGHT * scale;
  if (!initialized) {
    initialized = true;
    resetWorld();
  } else {
    bird.x = width * 0.3;
  }
}

function manualFlap() {
  manualUntil = simTime + 4.5;
  triggerFlap();
}

canvas.addEventListener('pointerdown', manualFlap);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    manualFlap();
  }
});

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(now) {
  if (!lastFrameMs) lastFrameMs = now;
  const elapsed = Math.min(0.28, Math.max(0, (now - lastFrameMs) / 1000));
  lastFrameMs = now;
  const subStep = 1 / 60;
  let rem = elapsed;
  while (rem > 0.0005) {
    const dt = Math.min(subStep, rem);
    step(dt);
    rem -= dt;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
