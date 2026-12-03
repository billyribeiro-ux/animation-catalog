/**
 * Dry ice fog spilling over a container lip and creeping along the floor on 2D canvas.
 *
 * Sublimating CO2 bubbles pulse inside an illuminated frosted beaker, generating billows
 * of negatively buoyant chilled fog that crest over the lip, cascade unevenly down the
 * glass walls under gravity, and roll in turbulent tendrils across the dark slate floor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_FOG = 280; // pooled heavy chilled vapor cloud sprites
const EMIT_RATE = 82; // average fog puffs generated at the vessel rim per second
const GRAVITY = 205; // negative buoyancy pulling dense cold vapor downward
const FLOOR_SPREAD = 165; // lateral creep acceleration when fog hits the tabletop
const FLOOR_DRAG = 0.62; // viscous friction slowing floor-creeping tendrils
const BUBBLE_COUNT = 26; // rising sublimation bubbles inside the cold liquid bath
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const spreadOut = document.querySelector('[data-spread]');

function makeSprite(stops) {
  const s = document.createElement('canvas');
  s.width = 96;
  s.height = 96;
  const gctx = s.getContext('2d');
  const grad = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [o, c] of stops) grad.addColorStop(o, c);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 96, 96);
  return s;
}

const fogSprite = makeSprite([
  [0, 'rgba(232, 245, 255, 0.72)'],
  [0.36, 'rgba(196, 224, 244, 0.42)'],
  [0.72, 'rgba(148, 190, 220, 0.14)'],
  [1, 'rgba(110, 154, 190, 0)'],
]);

const cryoGlow = makeSprite([
  [0, 'rgba(110, 224, 255, 0.34)'],
  [0.45, 'rgba(56, 152, 212, 0.12)'],
  [1, 'rgba(8, 12, 19, 0)'],
]);

let width = 1280;
let height = 720;
let scale = 1;
let simTime = 0;

let seed = 31907;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

function vesselGeo() {
  const cx = width * 0.64;
  const floorY = height * 0.82;
  const w = 166 * scale;
  const h = 192 * scale;
  const rimY = floorY - h;
  return { cx, floorY, w, h, rimY, halfW: w * 0.5 };
}

const fog = Array.from({ length: MAX_FOG }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 22,
  age: 0,
  life: 3.4,
  side: 1,
  onFloor: false,
  phase: 0,
  loft: 0,
}));

const bubbles = Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
  u: (i / BUBBLE_COUNT - 0.5) * 0.82,
  v: rand(),
  r: 2.5 + (i % 4) * 1.4,
  spd: 0.45 + (i % 5) * 0.14,
}));

let fogCursor = 0;
let emitCarry = 0;
let maxSpreadPx = 0;

function spawnFog(geo, surge) {
  const p = fog[fogCursor];
  fogCursor = (fogCursor + 1) % MAX_FOG;
  // Bias spillover smoothly side-to-side as boiling plumes crest unevenly over the rim.
  const sideBias = 0.5 + 0.28 * Math.sin(simTime * 1.7);
  const side = rand() < sideBias ? -1 : 1;
  const edge = geo.halfW * (0.64 + rand() * 0.38);

  p.active = true;
  p.side = side;
  p.onFloor = false;
  p.x = geo.cx + side * edge;
  p.y = geo.rimY - (4 + rand() * 18) * scale;
  p.vx = side * (32 + rand() * 68 + surge * 38) * scale;
  p.vy = -(14 + rand() * 34) * scale;
  p.r = (16 + rand() * 20 + surge * 8) * scale;
  p.age = 0;
  p.life = 2.6 + rand() * 2.4;
  p.phase = rand() * Math.PI * 2;
  p.loft = (rand() * 26 + 6) * scale;
}

function step(dt) {
  simTime += dt;
  const geo = vesselGeo();
  const surge = 0.5 + 0.5 * Math.sin(simTime * 2.1);

  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const b = bubbles[i];
    b.v -= b.spd * (0.85 + surge * 0.4) * dt;
    if (b.v < 0) {
      b.v = 1;
      b.u = (rand() - 0.5) * 0.82;
    }
  }

  emitCarry += EMIT_RATE * (0.55 + surge * 0.95) * dt;
  const count = Math.min(20, Math.floor(emitCarry));
  emitCarry -= count;
  for (let i = 0; i < count; i++) spawnFog(geo, surge);

  let farthest = 0;
  const floorDamp = Math.exp(-FLOOR_DRAG * dt);
  // Subtle asymmetric room draft nudging creeping floor tendrils.
  const draft = Math.sin(simTime * 0.95) * 28 * scale;

  for (let i = 0; i < MAX_FOG; i++) {
    const p = fog[i];
    if (!p.active) continue;
    p.age += dt;
    if (p.age >= p.life) {
      p.active = false;
      continue;
    }

    if (!p.onFloor) {
      // Dense cold fog cascades over the lip with billowing lateral curl.
      p.vy += GRAVITY * dt * scale;
      p.vx += (Math.sin(simTime * 3.1 + p.phase) * 32 * scale - p.vx * 0.8) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 16 * dt * scale;

      const minWallX = geo.halfW + p.r * 0.18;
      const dx = p.x - geo.cx;
      if (p.y > geo.rimY + 8 * scale && Math.abs(dx) < minWallX) {
        p.x = geo.cx + p.side * minWallX;
      }

      const targetFloor = geo.floorY - p.loft * 0.65;
      if (p.y >= targetFloor) {
        p.y = targetFloor;
        p.onFloor = true;
        p.vx = p.side * (Math.abs(p.vx) + Math.abs(p.vy) * 0.88 + FLOOR_SPREAD * scale * (0.35 + rand() * 0.45));
        p.vy = 0;
      }
    } else {
      // Rolling, undulating ground-hugging fog waves creeping outward along the slate floor.
      p.vx = p.vx * floorDamp + draft * dt;
      p.x += p.vx * dt;
      const roll = Math.sin(simTime * 2.4 + p.phase + p.x * 0.018) * 18 * scale;
      const waveCrest = Math.max(0, roll);
      p.y = geo.floorY - p.loft * 0.72 - waveCrest;
      p.r += 26 * dt * scale;
      const dist = Math.abs(p.x - geo.cx);
      if (dist > farthest) farthest = dist;
    }
  }
  maxSpreadPx = maxSpreadPx * 0.9 + farthest * 0.1;
}

function drawVessel(geo) {
  const { cx, floorY, w, h, rimY, halfW } = geo;
  const s = scale;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gr = 240 * s;
  ctx.drawImage(cryoGlow, cx - gr, rimY + h * 0.4 - gr, gr * 2, gr * 2);
  ctx.restore();

  const liqTop = rimY + h * 0.34;
  ctx.fillStyle = 'rgba(20, 42, 62, 0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - halfW, rimY, w, h, [6 * s, 6 * s, 14 * s, 14 * s]);
  ctx.fill();

  const liqGrad = ctx.createLinearGradient(cx, liqTop, cx, floorY);
  liqGrad.addColorStop(0, 'rgba(92, 206, 236, 0.42)');
  liqGrad.addColorStop(0.55, 'rgba(42, 132, 178, 0.62)');
  liqGrad.addColorStop(1, 'rgba(18, 66, 102, 0.85)');
  ctx.fillStyle = liqGrad;
  ctx.beginPath();
  ctx.roundRect(cx - halfW + 4 * s, liqTop, w - 8 * s, floorY - liqTop - 4 * s, [0, 0, 11 * s, 11 * s]);
  ctx.fill();

  ctx.fillStyle = 'rgba(225, 245, 255, 0.78)';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(cx + i * 24 * s, floorY - 12 * s, 15 * s, 7.5 * s, i * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(218, 248, 255, 0.65)';
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const b = bubbles[i];
    const bx = cx + b.u * (w - 22 * s) + Math.sin(simTime * 5 + i) * 3 * s;
    const by = liqTop + b.v * (floorY - liqTop - 16 * s);
    ctx.beginPath();
    ctx.arc(bx, by, b.r * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(196, 234, 252, 0.36)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.roundRect(cx - halfW, rimY, w, h, [6 * s, 6 * s, 14 * s, 14 * s]);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(228, 246, 255, 0.62)';
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  ctx.moveTo(cx - halfW - 7 * s, rimY);
  ctx.lineTo(cx + halfW + 7 * s, rimY);
  ctx.stroke();

  ctx.fillStyle = 'rgba(235, 248, 255, 0.16)';
  ctx.fillRect(cx - halfW + 14 * s, rimY + 12 * s, 12 * s, h - 28 * s);
  ctx.fillStyle = 'rgba(198, 232, 248, 0.35)';
  for (let t = 1; t <= 4; t++) {
    const ty = floorY - t * 34 * s;
    ctx.fillRect(cx + halfW - 24 * s, ty, t % 2 === 0 ? 16 * s : 10 * s, 1.5 * s);
  }
}

function render() {
  const geo = vesselGeo();

  ctx.fillStyle = '#080c13';
  ctx.fillRect(0, 0, width, height);

  const floorGrad = ctx.createLinearGradient(0, geo.floorY, 0, height);
  floorGrad.addColorStop(0, '#141d2b');
  floorGrad.addColorStop(0.25, '#0e1520');
  floorGrad.addColorStop(1, '#070a10');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, geo.floorY, width, height - geo.floorY);

  ctx.fillStyle = 'rgba(156, 214, 242, 0.18)';
  ctx.fillRect(0, geo.floorY, width, 1);

  drawVessel(geo);

  for (let i = 0; i < MAX_FOG; i++) {
    const p = fog[i];
    if (!p.active) continue;
    const frac = p.age / p.life;
    const fadeIn = Math.min(1, frac * 5.5);
    const fadeOut = Math.pow(1 - frac, 1.4);
    const alpha = fadeIn * fadeOut * (p.onFloor ? 0.52 : 0.7);
    if (alpha <= 0.01) continue;

    ctx.globalAlpha = alpha;
    if (p.onFloor) {
      const rx = p.r * 1.75;
      const ry = p.r * 0.72;
      ctx.drawImage(fogSprite, p.x - rx, p.y - ry, rx * 2, ry * 2);
    } else {
      ctx.drawImage(fogSprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
  }

  for (let i = -2; i <= 2; i++) {
    const r = (48 + Math.sin(simTime * 3.1 + i * 1.3) * 10) * scale;
    ctx.globalAlpha = 0.42;
    ctx.drawImage(fogSprite, geo.cx + i * 26 * scale - r, geo.rimY - 12 * scale - r * 0.6, r * 2, r * 1.2);
  }
  ctx.globalAlpha = 1;

  spreadOut.textContent = `${(maxSpreadPx / (220 * scale)).toFixed(2)} m`;
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
}

new ResizeObserver(resize).observe(hero);
resize();

for (let i = 0; i < 60; i++) step(0.03);
render();

let lastMs = performance.now();
function frame(nowMs) {
  const wallDt = Math.min(0.45, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  const subSteps = Math.max(1, Math.min(10, Math.ceil(wallDt / 0.025)));
  const subDt = wallDt / subSteps;
  for (let s = 0; s < subSteps; s++) step(subDt);

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
