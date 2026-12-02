/**
 * Rain drops running down a window.
 *
 * Pre-renders a soft dusk cityscape with bokeh lights and glossy refracted droplet sprites
 * onto offscreen canvases so the frame loop only blits sprites and updates lightweight
 * stick-slip drop physics. Heavy drops slide down, carve clear trails through the window
 * condensation, absorb smaller beads in their path and leave glistening micro-droplets behind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RUNNER_COUNT = 34; // active heavy raindrops sliding down the glass
const STATIC_BEADS = 260; // ambient condensation droplets dotting the pane
const MAX_TRAIL_BEADS = 420; // pool of smaller droplets left behind sliding drops
const GRAVITY = 210; // downward acceleration in px/s^2
const MERGE_RADIUS = 1.15; // multiplier for absorbing nearby beads along a drop's path
const WARMUP_SECONDS = 3.2; // seconds of rainfall simulated before the first frame
const BOKEH_LIGHTS = [
  [0.72, 0.24, 95, 'rgba(255, 179, 102, 0.42)'],
  [0.84, 0.34, 125, 'rgba(248, 146, 74, 0.36)'],
  [0.62, 0.44, 110, 'rgba(110, 178, 224, 0.32)'],
  [0.91, 0.56, 90, 'rgba(255, 206, 138, 0.42)'],
  [0.54, 0.66, 130, 'rgba(72, 132, 184, 0.30)'],
  [0.76, 0.72, 105, 'rgba(242, 112, 74, 0.34)'],
  [0.44, 0.28, 120, 'rgba(98, 152, 198, 0.28)'],
  [0.66, 0.54, 68, 'rgba(255, 224, 168, 0.46)'],
  [0.82, 0.18, 60, 'rgba(130, 196, 236, 0.36)'],
  [0.50, 0.82, 88, 'rgba(255, 166, 94, 0.32)'],
  [0.94, 0.78, 72, 'rgba(235, 92, 68, 0.34)'],
  [0.36, 0.58, 96, 'rgba(255, 188, 118, 0.26)'],
  [0.70, 0.88, 78, 'rgba(124, 190, 232, 0.30)'],
  [0.24, 0.32, 115, 'rgba(84, 140, 190, 0.22)'],
  [0.16, 0.74, 95, 'rgba(246, 154, 88, 0.22)'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let seed = 419;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Offscreen canvases: dusk bokeh backdrop, condensation mist layer, and pre-baked drop sprites.
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d');
const mistCanvas = document.createElement('canvas');
const mistCtx = mistCanvas.getContext('2d');
const MIST_SCALE = 0.5;

function makeDropSprite(tintWarm) {
  const size = 64;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const g = sprite.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.38;

  // Soft cast shadow under the droplet.
  g.save();
  g.beginPath();
  g.ellipse(cx + 1.5, cy + 4.5, r * 0.96, r * 1.06, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(4, 8, 14, 0.52)';
  g.fill();
  g.restore();

  // Droplet lens body: inverted sky/warm light gradient refracted inside water.
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, r * 0.9, r * 1.08, 0, 0, Math.PI * 2);
  g.clip();

  const body = g.createLinearGradient(cx, cy - r, cx, cy + r);
  if (tintWarm) {
    body.addColorStop(0, 'rgba(14, 24, 38, 0.86)');
    body.addColorStop(0.5, 'rgba(66, 86, 108, 0.62)');
    body.addColorStop(0.84, 'rgba(255, 206, 146, 0.88)');
    body.addColorStop(1, 'rgba(255, 242, 214, 0.95)');
  } else {
    body.addColorStop(0, 'rgba(10, 20, 34, 0.86)');
    body.addColorStop(0.52, 'rgba(54, 88, 118, 0.60)');
    body.addColorStop(0.85, 'rgba(164, 216, 248, 0.86)');
    body.addColorStop(1, 'rgba(232, 246, 255, 0.94)');
  }
  g.fillStyle = body;
  g.fillRect(0, 0, size, size);

  // Inner bright caustic crescent near the bottom of the bead.
  const caustic = g.createRadialGradient(cx, cy + r * 0.56, 1, cx, cy + r * 0.56, r * 0.65);
  caustic.addColorStop(0, tintWarm ? 'rgba(255, 244, 215, 0.92)' : 'rgba(224, 244, 255, 0.90)');
  caustic.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = caustic;
  g.fillRect(0, 0, size, size);

  // Crisp upper-left specular pinpoint.
  g.beginPath();
  g.ellipse(cx - r * 0.3, cy - r * 0.42, r * 0.22, r * 0.14, -0.5, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255, 255, 255, 0.88)';
  g.fill();

  g.restore();

  // Subtle glossy rim around the droplet.
  g.beginPath();
  g.ellipse(cx, cy, r * 0.9, r * 1.08, 0, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(215, 234, 250, 0.32)';
  g.lineWidth = 1.2;
  g.stroke();

  return sprite;
}

const dropWarm = makeDropSprite(true);
const dropCool = makeDropSprite(false);

const runners = [];
const statics = [];
const trails = [];
let trailCursor = 0;

function spawnRunner(randomY = false) {
  const radius = 4.2 + rand() * 5.6;
  return {
    x: width * (0.14 + rand() * 0.84),
    y: randomY ? rand() * height : -radius * 3 - rand() * height * 0.25,
    r: radius,
    vy: 18 + rand() * 55,
    vx: 0,
    stall: rand() * 0.45,
    wobblePhase: rand() * Math.PI * 2,
    wobbleFreq: 2.2 + rand() * 3.0,
    trailDist: 0,
    warm: rand() < 0.58,
  };
}

function initDrops() {
  runners.length = 0;
  statics.length = 0;
  trails.length = 0;
  trailCursor = 0;

  for (let i = 0; i < RUNNER_COUNT; i++) {
    runners.push(spawnRunner(true));
  }
  for (let i = 0; i < STATIC_BEADS; i++) {
    statics.push({
      x: rand() * width,
      y: rand() * height,
      r: 1.2 + rand() * 2.9,
      warm: rand() < 0.48,
      alpha: 0.45 + rand() * 0.45,
    });
  }
  for (let i = 0; i < MAX_TRAIL_BEADS; i++) {
    trails.push({ x: 0, y: 0, r: 0, warm: false, alpha: 0, active: false });
  }
}

function paintBackdrop() {
  bgCanvas.width = Math.max(1, Math.round(width));
  bgCanvas.height = Math.max(1, Math.round(height));

  // Twilight rain sky gradient.
  const sky = bgCtx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0a131f');
  sky.addColorStop(0.45, '#132234');
  sky.addColorStop(0.76, '#1c2a3a');
  sky.addColorStop(1, '#121822');
  bgCtx.fillStyle = sky;
  bgCtx.fillRect(0, 0, width, height);

  // Subtle architectural skyline silhouettes far behind the glass.
  bgCtx.fillStyle = 'rgba(8, 13, 21, 0.72)';
  const buildings = [
    [0.02, 0.54, 0.09], [0.12, 0.48, 0.08], [0.22, 0.58, 0.11],
    [0.36, 0.44, 0.09], [0.48, 0.52, 0.10], [0.60, 0.38, 0.08],
    [0.70, 0.46, 0.11], [0.83, 0.41, 0.09], [0.92, 0.50, 0.09],
  ];
  for (const [bx, by, bw] of buildings) {
    bgCtx.fillRect(bx * width, by * height, bw * width, height * (1 - by));
  }

  // Soft out-of-focus bokeh circles for streetlamps and warm interior windows.
  bgCtx.save();
  bgCtx.globalCompositeOperation = 'screen';
  for (const [bx, by, br, color] of BOKEH_LIGHTS) {
    const x = bx * width;
    const y = by * height;
    const r = br * (Math.min(width, height) / 720);
    const grad = bgCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(0.68, color.replace(/[\d.]+\)$/, '0.16)'));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bgCtx.fillStyle = grad;
    bgCtx.beginPath();
    bgCtx.arc(x, y, r, 0, Math.PI * 2);
    bgCtx.fill();
  }
  bgCtx.restore();

  // Subtle diagonal glass pane reflection streaks.
  const sheen = bgCtx.createLinearGradient(width * 0.25, 0, width * 0.85, height);
  sheen.addColorStop(0, 'rgba(180, 215, 240, 0)');
  sheen.addColorStop(0.46, 'rgba(180, 215, 240, 0.045)');
  sheen.addColorStop(0.52, 'rgba(255, 232, 200, 0.06)');
  sheen.addColorStop(0.6, 'rgba(180, 215, 240, 0)');
  bgCtx.fillStyle = sheen;
  bgCtx.fillRect(0, 0, width, height);

  // Initialize condensation mist buffer.
  mistCanvas.width = Math.max(1, Math.round(width * MIST_SCALE));
  mistCanvas.height = Math.max(1, Math.round(height * MIST_SCALE));
  mistCtx.clearRect(0, 0, mistCanvas.width, mistCanvas.height);
  mistCtx.fillStyle = 'rgba(18, 30, 44, 0.42)';
  mistCtx.fillRect(0, 0, mistCanvas.width, mistCanvas.height);
}

function stepPhysics(dt) {
  // Slowly re-condense mist over cleared trails.
  mistCtx.globalCompositeOperation = 'source-over';
  mistCtx.fillStyle = `rgba(18, 30, 44, ${Math.min(0.06, dt * 0.08)})`;
  mistCtx.fillRect(0, 0, mistCanvas.width, mistCanvas.height);

  // Carve clear tracks on the mist layer as drops slide down.
  mistCtx.globalCompositeOperation = 'destination-out';

  for (let i = 0; i < runners.length; i++) {
    const d = runners[i];
    const prevX = d.x;
    const prevY = d.y;

    if (d.stall > 0) {
      d.stall -= dt;
      d.vy *= Math.max(0, 1 - dt * 5);
    } else {
      const massFactor = (d.r / 6.2) * (d.r / 6.2);
      d.vy += GRAVITY * massFactor * dt;
      // Stick-slip drag and sudden release.
      d.vy *= Math.max(0.75, 1 - dt * 1.15);
      if (d.vy > 280) d.vy = 280;
      if (rand() < dt * 0.45 && d.r < 7.8) {
        d.stall = 0.12 + rand() * 0.28;
      }
    }

    d.wobblePhase += dt * d.wobbleFreq;
    const speedRatio = Math.min(1, d.vy / 110);
    d.vx = Math.sin(d.wobblePhase) * 26 * speedRatio;
    d.x += d.vx * dt;
    d.y += d.vy * dt;

    // Carve transparent trail through window condensation.
    mistCtx.lineCap = 'round';
    mistCtx.lineWidth = Math.max(2, d.r * 1.55 * MIST_SCALE);
    mistCtx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    mistCtx.beginPath();
    mistCtx.moveTo(prevX * MIST_SCALE, prevY * MIST_SCALE);
    mistCtx.lineTo(d.x * MIST_SCALE, d.y * MIST_SCALE);
    mistCtx.stroke();

    // Deposit small wet trail beads along the path.
    const moved = Math.hypot(d.x - prevX, d.y - prevY);
    d.trailDist += moved;
    if (d.trailDist > 11 + rand() * 9 && d.y > 0 && d.y < height) {
      d.trailDist = 0;
      const bead = trails[trailCursor];
      trailCursor = (trailCursor + 1) % MAX_TRAIL_BEADS;
      bead.x = prevX + (rand() - 0.5) * d.r * 0.5;
      bead.y = prevY - d.r * 0.4;
      bead.r = Math.max(1.1, d.r * (0.22 + rand() * 0.14));
      bead.warm = d.warm;
      bead.alpha = 0.86;
      bead.active = true;
      d.r = Math.max(3.6, d.r - 0.03);
    }

    // Absorb nearby static condensation beads and accelerate slightly.
    const reach = d.r * MERGE_RADIUS;
    for (let j = 0; j < statics.length; j++) {
      const s = statics[j];
      const dx = d.x - s.x;
      const dy = d.y - s.y;
      if (dx * dx + dy * dy < (reach + s.r) * (reach + s.r)) {
        d.r = Math.min(10.2, Math.hypot(d.r, s.r * 0.45));
        d.vy += 18;
        s.x = rand() * width;
        s.y = rand() * height;
      }
    }

    // Respawn once below the bottom sill.
    if (d.y - d.r * 2 > height) {
      runners[i] = spawnRunner(false);
    }
  }

  // Slowly fade older trail beads.
  for (let i = 0; i < MAX_TRAIL_BEADS; i++) {
    const b = trails[i];
    if (!b.active) continue;
    b.alpha -= dt * 0.08;
    if (b.alpha <= 0.05) b.active = false;
  }
}

function render() {
  ctx.globalAlpha = 1;
  ctx.drawImage(bgCanvas, 0, 0, width, height);
  ctx.drawImage(mistCanvas, 0, 0, width, height);

  // Subtle wet window pane rim lines.
  ctx.strokeStyle = 'rgba(205, 228, 248, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.52, 0);
  ctx.lineTo(width * 0.52, height);
  ctx.stroke();

  // Draw static ambient condensation beads.
  for (let i = 0; i < statics.length; i++) {
    const s = statics[i];
    ctx.globalAlpha = s.alpha;
    const sprite = s.warm ? dropWarm : dropCool;
    const size = s.r * 2.5;
    ctx.drawImage(sprite, s.x - size * 0.5, s.y - size * 0.5, size, size * 1.08);
  }

  // Draw glistening trail beads left behind sliding drops.
  for (let i = 0; i < MAX_TRAIL_BEADS; i++) {
    const b = trails[i];
    if (!b.active) continue;
    ctx.globalAlpha = b.alpha;
    const sprite = b.warm ? dropWarm : dropCool;
    const size = b.r * 2.5;
    ctx.drawImage(sprite, b.x - size * 0.5, b.y - size * 0.5, size, size * 1.12);
  }

  // Draw active heavy sliding drops elongated slightly by velocity.
  ctx.globalAlpha = 1;
  for (let i = 0; i < runners.length; i++) {
    const d = runners[i];
    const stretch = 1.08 + Math.min(0.45, d.vy / 420);
    const w = d.r * 2.45;
    const h = w * stretch;
    const sprite = d.warm ? dropWarm : dropCool;
    ctx.drawImage(sprite, d.x - w * 0.5, d.y - h * 0.5, w, h);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintBackdrop();
  initDrops();
  const steps = Math.round(WARMUP_SECONDS / 0.025);
  for (let i = 0; i < steps; i++) stepPhysics(0.025);
  render();
}

// Gentle wind nudge when visitor moves pointer across the window.
hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  for (let i = 0; i < runners.length; i++) {
    const d = runners[i];
    const dx = d.x - px;
    const dy = d.y - py;
    if (dx * dx + dy * dy < 9000) {
      d.stall = 0;
      d.vy = Math.min(280, d.vy + 30);
    }
  }
});

new ResizeObserver(layout).observe(hero);
layout();

let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.45, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(18, Math.ceil(elapsed / 0.02)));
  const dt = elapsed / substeps;
  for (let i = 0; i < substeps; i++) stepPhysics(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
