/**
 * Rain on window droplets and trails.
 *
 * Pre-bakes a warm twilight bokeh cityscape behind a dark nocturnal condensation pane.
 * Raindrops bead on the glass, absorb smaller beads and merge by conserving area, then break
 * free of surface tension and run downward with stick-slip lateral wobble—carving sleek glossy
 * wet tracks through the mist and leaving delicate chains of pinched-off droplets behind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RUNNER_COUNT = 34; // heavy droplets capable of running, wobbling and merging
const BEAD_COUNT = 260; // smaller static condensation beads waiting to be absorbed
const TRAIL_POOL = 380; // pinched-off micro-droplets left along wobbling wet tracks
const GRAVITY = 200; // downward acceleration for running drops (px/s^2)
const WOBBLE_STRENGTH = 38; // horizontal stick-slip wander while running down glass
const REFOG_RATE = 0.022; // rate at which cleared wet trails softly re-condense
const WARMUP_STEPS = 140; // simulation steps run before first render so trails exist on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;

// Offscreen canvases: crisp warm bokeh underneath + dark frosted condensation buffer carved by trails.
let bokehCanvas = null;
let mistCanvas = null;
let mistCtx = null;

let seed = 3079;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Active running droplets.
const rx = new Float32Array(RUNNER_COUNT);
const ry = new Float32Array(RUNNER_COUNT);
const rr = new Float32Array(RUNNER_COUNT);
const rvx = new Float32Array(RUNNER_COUNT);
const rvy = new Float32Array(RUNNER_COUNT);
const rPhase = new Float32Array(RUNNER_COUNT);
const rTrailDist = new Float32Array(RUNNER_COUNT);

// Static condensation beads on the glass.
const bx = new Float32Array(BEAD_COUNT);
const by = new Float32Array(BEAD_COUNT);
const br = new Float32Array(BEAD_COUNT);
const bAlive = new Uint8Array(BEAD_COUNT);

// Pinched-off trail micro-beads left behind runners.
const tx = new Float32Array(TRAIL_POOL);
const ty = new Float32Array(TRAIL_POOL);
const tr = new Float32Array(TRAIL_POOL);
const tAlpha = new Float32Array(TRAIL_POOL);
let trailCursor = 0;

function spawnRunner(i, randomY) {
  rx[i] = (0.04 + rand() * 0.92) * width;
  ry[i] = randomY ? rand() * height * 0.85 : -10 * scale - rand() * 70 * scale;
  rr[i] = (4.2 + rand() * 5.2) * scale;
  rvx[i] = 0;
  rvy[i] = (28 + rand() * 82) * scale;
  rPhase[i] = rand() * Math.PI * 2;
  rTrailDist[i] = 0;
}

function spawnBead(i) {
  bx[i] = rand() * width;
  by[i] = rand() * height;
  br[i] = (1.3 + rand() * 2.9) * scale;
  bAlive[i] = 1;
}

function addTrailDot(x, y, r) {
  const idx = trailCursor % TRAIL_POOL;
  trailCursor++;
  tx[idx] = x + (rand() - 0.5) * r * 0.35;
  ty[idx] = y;
  tr[idx] = Math.max(1.1 * scale, r * (0.22 + rand() * 0.18));
  tAlpha[idx] = 0.92;
}

function buildBokehBackdrop() {
  bokehCanvas = document.createElement('canvas');
  bokehCanvas.width = Math.round(width * DPR);
  bokehCanvas.height = Math.round(height * DPR);
  const g = bokehCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Moody twilight street atmosphere seen through wet glass.
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0.0, '#0d1424');
  sky.addColorStop(0.45, '#192136');
  sky.addColorStop(0.78, '#262438');
  sky.addColorStop(1.0, '#10141f');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  // Luminous warm amber, coral, gold and cool cyan defocused street-light bokeh.
  const palette = [
    ['rgba(255, 186, 98, 0.72)', 'rgba(255, 146, 62, 0)'],
    ['rgba(255, 108, 92, 0.54)', 'rgba(230, 82, 72, 0)'],
    ['rgba(116, 206, 248, 0.48)', 'rgba(72, 148, 212, 0)'],
    ['rgba(255, 228, 178, 0.64)', 'rgba(245, 198, 128, 0)'],
    ['rgba(164, 142, 232, 0.34)', 'rgba(110, 92, 182, 0)'],
  ];

  let s = 8821;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 48; i++) {
    const cx = r() * width;
    const cy = height * (0.1 + r() * 0.86);
    const rad = (30 + r() * 104) * scale;
    const [inner, outer] = palette[i % palette.length];
    const orb = g.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    orb.addColorStop(0, inner);
    orb.addColorStop(0.6, inner.replace(/0\.\d+\)/, '0.24)'));
    orb.addColorStop(1, outer);
    g.fillStyle = orb;
    g.beginPath();
    g.arc(cx, cy, rad, 0, Math.PI * 2);
    g.fill();
  }
}

function initMistLayer() {
  mistCanvas = document.createElement('canvas');
  mistCanvas.width = Math.round(width * DPR);
  mistCanvas.height = Math.round(height * DPR);
  mistCtx = mistCanvas.getContext('2d');
  mistCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Subtle dark cool-slate condensation veil so carved trails glow brighter rather than black.
  mistCtx.fillStyle = 'rgba(24, 34, 52, 0.42)';
  mistCtx.fillRect(0, 0, width, height);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);

  buildBokehBackdrop();
  initMistLayer();

  for (let i = 0; i < RUNNER_COUNT; i++) spawnRunner(i, true);
  for (let i = 0; i < BEAD_COUNT; i++) spawnBead(i);
  tAlpha.fill(0);

  for (let s = 0; s < WARMUP_STEPS; s++) step(1 / 60, s / 60);
}

function carveTrail(x0, y0, x1, y1, radius) {
  // Wipe a sleek translucent wet path revealing sharper glowing bokeh beneath the condensation.
  mistCtx.save();
  mistCtx.globalCompositeOperation = 'destination-out';
  mistCtx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
  mistCtx.lineWidth = radius * 0.86;
  mistCtx.lineCap = 'round';
  mistCtx.beginPath();
  mistCtx.moveTo(x0, y0);
  mistCtx.lineTo(x1, y1);
  mistCtx.stroke();

  // Add a hairline bright specular glaze along the left edge of the freshly wiped track.
  mistCtx.globalCompositeOperation = 'source-over';
  mistCtx.strokeStyle = 'rgba(218, 236, 255, 0.16)';
  mistCtx.lineWidth = Math.max(0.8, radius * 0.16);
  mistCtx.beginPath();
  mistCtx.moveTo(x0 - radius * 0.34, y0);
  mistCtx.lineTo(x1 - radius * 0.34, y1);
  mistCtx.stroke();
  mistCtx.restore();
}

function step(dt, clock) {
  // Slowly re-fog cleared wet trails with dark translucent condensation.
  mistCtx.globalCompositeOperation = 'source-over';
  mistCtx.fillStyle = `rgba(24, 34, 52, ${REFOG_RATE * dt * 5})`;
  mistCtx.fillRect(0, 0, width, height);

  for (let i = 0; i < TRAIL_POOL; i++) {
    if (tAlpha[i] > 0) {
      tAlpha[i] = Math.max(0, tAlpha[i] - dt * 0.065);
    }
  }

  for (let i = 0; i < RUNNER_COUNT; i++) {
    const oldX = rx[i];
    const oldY = ry[i];
    const radius = rr[i];

    // Stick-slip motion: drops hesitate against glass friction then surge after absorbing mass.
    const slip = 0.5 + 0.5 * Math.sin(clock * 2.6 + rPhase[i] + ry[i] * 0.024);
    const targetVy = (radius * radius * 3.2 + 24) * slip * (1 / Math.max(0.5, scale));
    rvy[i] += (targetVy - rvy[i]) * Math.min(1, dt * 4.5) + GRAVITY * 0.1 * scale * dt;

    // Wobbling horizontal path from uneven surface tension.
    const wobble =
      Math.sin(ry[i] * 0.032 + rPhase[i]) * 0.65 +
      Math.cos(ry[i] * 0.072 - rPhase[i] * 1.7) * 0.35;
    rvx[i] = wobble * WOBBLE_STRENGTH * scale * (0.35 + slip * 0.65);

    rx[i] += rvx[i] * dt;
    ry[i] += rvy[i] * dt;

    const moved = Math.hypot(rx[i] - oldX, ry[i] - oldY);
    if (moved > 0.4) {
      carveTrail(oldX, oldY, rx[i], ry[i], radius);
      rTrailDist[i] += moved;
      if (rTrailDist[i] > (12 + rand() * 14) * scale) {
        rTrailDist[i] = 0;
        addTrailDot(oldX, oldY, radius);
        rr[i] = Math.max(3.8 * scale, rr[i] - 0.05 * scale);
      }
    }

    // Absorb nearby static condensation beads and grow by conserving area.
    for (let b = 0; b < BEAD_COUNT; b++) {
      if (!bAlive[b]) continue;
      const dx = rx[i] - bx[b];
      const dy = ry[i] - by[b];
      const reach = rr[i] + br[b] * 1.1;
      if (dx * dx + dy * dy < reach * reach) {
        rr[i] = Math.min(13.0 * scale, Math.hypot(rr[i], br[b] * 0.72));
        rvy[i] += 24 * scale;
        bAlive[b] = 0;
      }
    }

    if (ry[i] > height + 24 * scale) {
      spawnRunner(i, false);
    }
  }

  // Merge colliding runners when one overtakes another.
  for (let i = 0; i < RUNNER_COUNT; i++) {
    for (let j = i + 1; j < RUNNER_COUNT; j++) {
      const dx = rx[i] - rx[j];
      const dy = ry[i] - ry[j];
      const sumR = (rr[i] + rr[j]) * 0.85;
      if (dx * dx + dy * dy < sumR * sumR) {
        const keep = rr[i] >= rr[j] ? i : j;
        const drop = keep === i ? j : i;
        rr[keep] = Math.min(14.0 * scale, Math.hypot(rr[keep], rr[drop] * 0.85));
        rvy[keep] = Math.max(rvy[keep], rvy[drop]) + 42 * scale;
        spawnRunner(drop, false);
      }
    }
  }

  // Gradually replenish absorbed condensation beads on the pane.
  for (let b = 0; b < BEAD_COUNT; b++) {
    if (!bAlive[b] && rand() < 0.01) {
      spawnBead(b);
    }
  }
}

function drawDroplet(x, y, r, stretch, alpha) {
  const ryScaled = r * (1 + stretch);
  const rxScaled = r * (1 - stretch * 0.24);

  // Soft contact shadow below the bead.
  ctx.fillStyle = `rgba(4, 8, 16, ${0.46 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + r * 0.14, y + r * 0.22, rxScaled * 1.06, ryScaled * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Translucent dark-glass interior body.
  ctx.fillStyle = `rgba(38, 52, 78, ${0.44 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rxScaled, ryScaled, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm refracted street-glow crescent along the lower inner rim.
  ctx.strokeStyle = `rgba(255, 220, 168, ${0.78 * alpha})`;
  ctx.lineWidth = Math.max(1.0, r * 0.24);
  ctx.beginPath();
  ctx.arc(x, y + ryScaled * 0.12, rxScaled * 0.72, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  // Crisp glassy outer meniscus rim.
  ctx.strokeStyle = `rgba(218, 236, 255, ${0.48 * alpha})`;
  ctx.lineWidth = Math.max(0.8, r * 0.11);
  ctx.beginPath();
  ctx.ellipse(x, y, rxScaled, ryScaled, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp top-left specular pinpoint highlight.
  ctx.fillStyle = `rgba(255, 255, 255, ${0.94 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(x - rxScaled * 0.34, y - ryScaled * 0.34, rxScaled * 0.25, ryScaled * 0.19, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  // 1. Luminous twilight street bokeh behind the wet pane.
  ctx.drawImage(bokehCanvas, 0, 0, width, height);

  // 2. Dark translucent condensation layer with glossy wiped wet trails.
  ctx.drawImage(mistCanvas, 0, 0, width, height);

  // 3. Static micro-beads clinging across the misted glass.
  for (let b = 0; b < BEAD_COUNT; b++) {
    if (!bAlive[b]) continue;
    const x = bx[b];
    const y = by[b];
    const r = br[b];
    ctx.fillStyle = 'rgba(204, 224, 248, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Pinched-off trail beads glistening along each wobbling path.
  for (let i = 0; i < TRAIL_POOL; i++) {
    const a = tAlpha[i];
    if (a <= 0.02) continue;
    drawDroplet(tx[i], ty[i], tr[i], 0.08, a * 0.88);
  }

  // 5. Large active running and merging raindrops.
  for (let i = 0; i < RUNNER_COUNT; i++) {
    const stretch = Math.min(0.42, (rvy[i] / (280 * scale)) * 0.38);
    drawDroplet(rx[i], ry[i], rr[i], stretch, 1);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render();

let simClock = WARMUP_STEPS / 60;
let lastTime = performance.now() / 1000;
function frame(nowMs) {
  const now = nowMs / 1000;
  const elapsed = Math.max(0, Math.min(0.4, now - lastTime));
  lastTime = now;

  const steps = Math.max(1, Math.min(18, Math.round(elapsed * 60)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) {
    simClock += subDt;
    step(subDt, simClock);
  }

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
