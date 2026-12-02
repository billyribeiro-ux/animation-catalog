/**
 * Branching lightning bolt.
 *
 * Drives a deterministic storm-strike schedule from wall-clock time so every strike carves
 * a distinct recursive forked channel from the storm cloud deck to the mountain ridge.
 * Pre-baked cloud sheet-lightning blooms illuminate the storm deck and horizon without
 * per-frame radial gradients or shadowBlur.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE_PERIOD = 0.62; // seconds between major cloud-to-ground lightning strikes
const SUBDIVISIONS = 6; // recursive midpoint subdivisions along the main lightning trunk
const BRANCH_DEPTH = 2; // levels of secondary and tertiary forking off the main channel
const JAGGEDNESS = 0.24; // horizontal displacement ratio shaping jagged lightning kinks
const RAIN_STREAKS = 80; // subtle wind-slanted rain lines sweeping across the storm sky
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const kaReadout = document.querySelector('[data-ka]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;

// Pre-bake atmospheric sheet-lightning glow sprites once.
function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const cloudFlash = makeGlow(256, [
  [0, 'rgba(218, 236, 255, 0.85)'],
  [0.3, 'rgba(136, 178, 245, 0.45)'],
  [0.65, 'rgba(84, 108, 198, 0.16)'],
  [1, 'rgba(30, 44, 98, 0)'],
]);

const strikeHalo = makeGlow(128, [
  [0, 'rgba(255, 255, 255, 0.96)'],
  [0.32, 'rgba(170, 214, 255, 0.56)'],
  [1, 'rgba(92, 134, 224, 0)'],
]);

// Offscreen static storm sky, layered storm clouds, and distant mountain ridge silhouette.
const skyCanvas = document.createElement('canvas');
const skyCtx = skyCanvas.getContext('2d');
const ridgeCanvas = document.createElement('canvas');
const ridgeCtx = ridgeCanvas.getContext('2d');

const ridgeProfile = [];
const rain = [];
let boltCacheId = -1;
let cachedBolt = null;

function seededRand(seedVal) {
  let s = (Math.abs(Math.floor(seedVal)) % 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function ridgeYAt(x) {
  const t = Math.max(0, Math.min(1, x / Math.max(1, width)));
  const idx = t * (ridgeProfile.length - 1);
  const i0 = Math.floor(idx);
  const i1 = Math.min(ridgeProfile.length - 1, i0 + 1);
  const f = idx - i0;
  return ridgeProfile[i0] * (1 - f) + ridgeProfile[i1] * f;
}

function paintBackdrop() {
  skyCanvas.width = Math.max(1, Math.round(width));
  skyCanvas.height = Math.max(1, Math.round(height));
  ridgeCanvas.width = Math.max(1, Math.round(width));
  ridgeCanvas.height = Math.max(1, Math.round(height));

  // Brooding midnight storm sky.
  const sky = skyCtx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#050811');
  sky.addColorStop(0.38, '#0c1324');
  sky.addColorStop(0.76, '#141e33');
  sky.addColorStop(1, '#080c16');
  skyCtx.fillStyle = sky;
  skyCtx.fillRect(0, 0, width, height);

  // Layered dark storm cloud deck near the upper third.
  const rng = seededRand(541);
  for (let i = 0; i < 42; i++) {
    const cx = rng() * width * 1.15 - width * 0.08;
    const cy = height * (0.04 + rng() * 0.24);
    const rx = (110 + rng() * 190) * scale;
    const ry = (38 + rng() * 68) * scale;
    const shade = Math.round(14 + rng() * 18);
    skyCtx.fillStyle = `rgba(${shade}, ${shade + 7}, ${shade + 22}, ${0.35 + rng() * 0.32})`;
    skyCtx.beginPath();
    skyCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    skyCtx.fill();
  }

  // Generate distant mountain ridge profile & draw crisp dark horizon silhouette.
  ridgeProfile.length = 0;
  const samples = 64;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const h =
      height * 0.855 -
      Math.sin(u * Math.PI * 2.1 + 0.4) * 28 * scale -
      Math.sin(u * Math.PI * 6.3 + 1.2) * 14 * scale -
      Math.abs(Math.cos(u * Math.PI * 3.7)) * 22 * scale;
    ridgeProfile.push(h);
  }

  ridgeCtx.clearRect(0, 0, width, height);
  ridgeCtx.fillStyle = '#05070d';
  ridgeCtx.beginPath();
  ridgeCtx.moveTo(0, height);
  for (let i = 0; i <= samples; i++) {
    ridgeCtx.lineTo((i / samples) * width, ridgeProfile[i]);
  }
  ridgeCtx.lineTo(width, height);
  ridgeCtx.closePath();
  ridgeCtx.fill();

  // Initialize deterministic rain streaks.
  rain.length = 0;
  for (let i = 0; i < RAIN_STREAKS; i++) {
    rain.push({
      x: rng() * width,
      y: rng() * height,
      len: (18 + rng() * 28) * scale,
      speed: (520 + rng() * 340) * scale,
      alpha: 0.06 + rng() * 0.1,
    });
  }
}

function subdividePath(x1, y1, x2, y2, depth, disp, rng) {
  let pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  let offset = disp;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const jitter = (rng() - 0.5) * 2 * offset;
      next.push({ x: mx + nx * jitter, y: my + ny * jitter });
      next.push(b);
    }
    pts = next;
    offset *= 0.54;
  }
  return pts;
}

// Anchored horizontal strike lanes keep every bolt well-composed in the open right sky.
const STRIKE_LANES = [0.68, 0.56, 0.82, 0.62, 0.76, 0.53, 0.85];

function generateStrike(strikeId) {
  const rng = seededRand(strikeId * 104729 + 313);
  const lane = STRIKE_LANES[strikeId % STRIKE_LANES.length];
  const startX = width * (lane + (rng() - 0.5) * 0.04);
  const startY = height * (0.06 + rng() * 0.08);
  const endX = Math.max(width * 0.47, Math.min(width * 0.93, startX + (rng() - 0.5) * width * 0.16));
  const endY = ridgeYAt(endX) + 4 * scale;

  const dist = Math.hypot(endX - startX, endY - startY);
  const trunk = subdividePath(startX, startY, endX, endY, SUBDIVISIONS, dist * JAGGEDNESS, rng);

  const branches = [];
  function addBranches(parentPts, level, parentWidth) {
    if (level > BRANCH_DEPTH) return;
    const count = level === 1 ? 6 + Math.floor(rng() * 3) : 2;
    for (let i = 0; i < count; i++) {
      const t = 0.14 + (i / count) * 0.68 + rng() * 0.08;
      const idx = Math.max(2, Math.min(parentPts.length - 3, Math.floor(t * parentPts.length)));
      const origin = parentPts[idx];
      const side = (i % 2 === 0 ? 1 : -1) * (rng() < 0.82 ? 1 : -1);
      const angle = Math.PI * 0.5 + side * (0.34 + rng() * 0.68);
      const reach = dist * (level === 1 ? 0.20 + rng() * 0.24 : 0.10 + rng() * 0.12) * (1.15 - t * 0.5);
      const bx = origin.x + Math.cos(angle) * reach;
      const by = Math.min(ridgeYAt(bx) - 18 * scale, origin.y + Math.sin(angle) * reach);
      const pts = subdividePath(origin.x, origin.y, bx, by, Math.max(3, SUBDIVISIONS - level - 1), reach * 0.25, rng);
      const bw = parentWidth * (0.48 + rng() * 0.14);
      branches.push({ pts, width: bw, startT: t, level });
      addBranches(pts, level + 1, bw);
    }
  }
  addBranches(trunk, 1, 1);

  return {
    id: strikeId,
    startX,
    startY,
    endX,
    endY,
    trunk,
    branches,
    ka: (24.5 + rng() * 28.4).toFixed(1),
  };
}

function drawBoltPolyline(pts, revealFrac, thickness, alpha) {
  const count = Math.max(2, Math.ceil(pts.length * revealFrac));
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < count; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Wide atmospheric blue-violet glow.
  ctx.strokeStyle = `rgba(116, 162, 255, ${0.24 * alpha})`;
  ctx.lineWidth = 15 * thickness * scale;
  trace();

  // Mid electric ice-blue plasma channel.
  ctx.strokeStyle = `rgba(176, 218, 255, ${0.65 * alpha})`;
  ctx.lineWidth = 5.4 * thickness * scale;
  trace();

  // Blinding pure-white ionized core.
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.98 * alpha})`;
  ctx.lineWidth = 2.0 * thickness * scale;
  trace();
}

function render(nowSec) {
  // Offset clock slightly so frame 0 lands right on a full dramatic return stroke.
  const stormTime = nowSec + 0.16;
  const strikeId = Math.floor(stormTime / STRIKE_PERIOD);
  const phase = (stormTime % STRIKE_PERIOD) / STRIKE_PERIOD; // 0..1 within current strike

  if (strikeId !== boltCacheId) {
    boltCacheId = strikeId;
    cachedBolt = generateStrike(strikeId);
    if (kaReadout) kaReadout.textContent = `${cachedBolt.ka} kA`;
  }
  const bolt = cachedBolt;

  // Compute return-stroke illumination envelope (leader -> bright return stroke -> vibrant restrike).
  const reveal = Math.min(1, phase / 0.10);
  let intensity = 0.92;
  if (phase < 0.10) {
    intensity = 0.72 + 0.28 * (phase / 0.10);
  } else if (phase < 0.42) {
    intensity = 1.0;
  } else if (phase < 0.74) {
    // Bright secondary restrike flicker along the same ionized channel.
    const restrike = Math.sin(((phase - 0.42) / 0.32) * Math.PI);
    intensity = 0.72 + 0.28 * restrike;
  } else {
    // Luminous cooling plasma trail before the next strike fires.
    intensity = 0.72 - ((phase - 0.74) / 0.26) * 0.16;
  }

  // 1. Storm sky backdrop.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(skyCanvas, 0, 0, width, height);

  // 2. Ambient sky sheet-lighting flash.
  ctx.fillStyle = `rgba(146, 186, 255, ${0.14 * intensity})`;
  ctx.fillRect(0, 0, width, height);

  // 3. Cloud deck internal glow + ground impact bloom.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cloudW = 680 * scale;
  const cloudH = 340 * scale;
  ctx.globalAlpha = 0.85 * intensity;
  ctx.drawImage(cloudFlash, bolt.startX - cloudW * 0.5, bolt.startY - cloudH * 0.32, cloudW, cloudH);

  // Secondary distant sheet-lightning pocket in a neighboring cloud cell.
  const sheetX = width * (0.35 + ((strikeId * 0.37) % 0.55));
  ctx.globalAlpha = 0.32 * intensity;
  ctx.drawImage(cloudFlash, sheetX - cloudW * 0.38, height * 0.04, cloudW * 0.76, cloudH * 0.65);

  if (reveal >= 0.98) {
    const impactSize = 240 * scale * (0.85 + intensity * 0.3);
    ctx.globalAlpha = 0.85 * intensity;
    ctx.drawImage(strikeHalo, bolt.endX - impactSize * 0.5, bolt.endY - impactSize * 0.5, impactSize, impactSize);
  }

  // 4. Branching secondary/tertiary forks first, then main trunk on top.
  for (let i = 0; i < bolt.branches.length; i++) {
    const br = bolt.branches[i];
    if (reveal < br.startT) continue;
    const localReveal = Math.min(1, (reveal - br.startT) / 0.14);
    const branchAlpha = intensity * (br.level === 1 ? 0.82 : 0.58);
    drawBoltPolyline(br.pts, localReveal, br.width, branchAlpha);
  }
  drawBoltPolyline(bolt.trunk, reveal, 1.12, intensity);
  ctx.restore();

  // 5. Wind-slanted storm rain streaks driven directly by wall-clock time.
  ctx.strokeStyle = `rgba(195, 220, 250, ${0.1 + intensity * 0.12})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < rain.length; i++) {
    const r = rain[i];
    const rx = ((r.x - nowSec * r.speed * 0.22) % width + width) % width;
    const ry = (r.y + nowSec * r.speed) % height;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - r.len * 0.22, ry + r.len);
  }
  ctx.stroke();

  // 6. Crisp dark mountain ridge silhouette in the foreground.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(ridgeCanvas, 0, 0, width, height);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.68, Math.min(1.25, Math.min(width / 1280, height / 720)));

  boltCacheId = -1;
  paintBackdrop();
  render(performance.now() / 1000);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
