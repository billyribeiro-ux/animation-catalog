/**
 * Multi-break firework shells on 2D canvas.
 *
 * Ascending mortar shells detonate into distinct aerial choreography — concentric rings,
 * drooping golden willows, and crossette stars that trigger timed secondary breaks — all
 * rendered with pre-baked glow sprites and subtle dark-water harbor reflections.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAUNCH_INTERVAL = 0.88; // seconds between shell launches
const GRAVITY = 128; // downward pull on stars in px/s^2
const STAR_DRAG = 1.65; // air drag braking outward burst velocity
const WILLOW_DRAG = 1.15; // lighter drag for drooping golden willow streamers
const MAX_STARS = 1100; // pooled star particle budget
const WATER_LINE = 0.86; // normalized vertical horizon where the harbor water begins
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const shellOut = document.querySelector('[data-shell]');

const PALETTES = [
  { name: 'GOLDEN WILLOW · CROSSETTE', primary: '#ffd27a', secondary: '#ff7043', glow: '255, 200, 105' },
  { name: 'CRIMSON RING · SILVER CRACKLE', primary: '#ff5277', secondary: '#fff1cc', glow: '255, 86, 125' },
  { name: 'AZURE PEONY · AMBER BREAK', primary: '#59d4ff', secondary: '#ffbe55', glow: '89, 212, 255' },
  { name: 'EMERALD CROWN · ROSE BREAK', primary: '#5ef2a8', secondary: '#ff75b5', glow: '94, 242, 168' },
];

// Pre-bake soft radial glow sprites once per palette so zero gradients are allocated in loop.
function makeGlowSprite(rgb) {
  const s = document.createElement('canvas');
  s.width = 64;
  s.height = 64;
  const gctx = s.getContext('2d');
  const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(255, 255, 255, 0.95)`);
  grad.addColorStop(0.22, `rgba(${rgb}, 0.72)`);
  grad.addColorStop(0.55, `rgba(${rgb}, 0.18)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 64, 64);
  return s;
}

const glowSprites = PALETTES.map((p) => makeGlowSprite(p.glow));
const whiteGlow = makeGlowSprite('255, 236, 198');

let width = 1280;
let height = 720;
let scale = 1;
let skyGrad = null;
let waterGrad = null;

let seed = 44219;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

// Fixed skyline buildings along the harbor horizon.
const skyline = Array.from({ length: 42 }, (_, i) => ({
  x: i / 42,
  w: 1 / 42 + 0.004,
  h: 0.018 + ((i * 37) % 11) * 0.0055,
}));

// Background night stars.
const bgStars = Array.from({ length: 65 }, () => ({
  x: rand(),
  y: rand() * 0.76,
  r: 0.6 + rand() * 1.1,
  phase: rand() * Math.PI * 2,
}));

const shells = [];
const flashes = [];

// Pre-allocated star pool.
const stars = Array.from({ length: MAX_STARS }, () => ({
  active: false,
  x: 0,
  y: 0,
  px: 0,
  py: 0,
  vx: 0,
  vy: 0,
  age: 0,
  life: 1.8,
  color: '#ffd27a',
  spriteIdx: 0,
  size: 2.2,
  drag: STAR_DRAG,
  gravityMul: 1,
  secondaryAt: 0, // > 0 triggers a secondary break at this age
  twinkle: false,
}));

let starCursor = 0;

function spawnStar(opts) {
  const s = stars[starCursor];
  starCursor = (starCursor + 1) % MAX_STARS;
  s.active = true;
  s.x = opts.x;
  s.y = opts.y;
  s.px = opts.x;
  s.py = opts.y;
  s.vx = opts.vx;
  s.vy = opts.vy;
  s.age = 0;
  s.life = opts.life;
  s.color = opts.color;
  s.spriteIdx = opts.spriteIdx;
  s.size = opts.size;
  s.drag = opts.drag;
  s.gravityMul = opts.gravityMul;
  s.secondaryAt = opts.secondaryAt || 0;
  s.twinkle = Boolean(opts.twinkle);
}

let launchIndex = 0;

function launchShell(presetX, presetKind) {
  const paletteIdx = launchIndex % PALETTES.length;
  const kind = presetKind !== undefined ? presetKind : launchIndex % 3; // 0 = ring+secondary, 1 = golden willow, 2 = double ring
  launchIndex++;

  const startX = (presetX !== undefined ? presetX : 0.24 + ((launchIndex * 0.23) % 0.62)) * width;
  const targetY = (0.18 + rand() * 0.26) * height;
  const startY = height * WATER_LINE;
  const flight = 0.72 + rand() * 0.25;
  const vx = (rand() - 0.5) * 65 * scale;
  const vy = (targetY - startY - 0.5 * GRAVITY * flight * flight * scale) / flight;

  shells.push({
    x: startX,
    y: startY,
    px: startX,
    py: startY,
    vx,
    vy,
    age: 0,
    fuse: flight,
    paletteIdx,
    kind,
  });
}

function detonateShell(sh) {
  const pal = PALETTES[sh.paletteIdx];
  shellOut.textContent = pal.name;
  flashes.push({ x: sh.x, y: sh.y, r: 170 * scale, alpha: 0.75, spriteIdx: sh.paletteIdx });

  if (sh.kind === 0) {
    // Crisp expanding ring whose cardinal nodes trigger secondary crossette breaks.
    const count = 42;
    const speed = 265 * scale;
    const tilt = 0.78 + rand() * 0.22;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const isBreaker = i % 6 === 0;
      spawnStar({
        x: sh.x,
        y: sh.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed * tilt,
        life: isBreaker ? 0.52 : 1.55 + rand() * 0.35,
        color: isBreaker ? pal.secondary : pal.primary,
        spriteIdx: sh.paletteIdx,
        size: isBreaker ? 3.2 : 2.1,
        drag: STAR_DRAG,
        gravityMul: 0.75,
        secondaryAt: isBreaker ? 0.48 : 0,
        twinkle: !isBreaker,
      });
    }
    // Inner glowing core ring.
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const spd = 115 * scale;
      spawnStar({
        x: sh.x,
        y: sh.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1.2 + rand() * 0.3,
        color: '#fff4d4',
        spriteIdx: sh.paletteIdx,
        size: 1.9,
        drag: STAR_DRAG * 1.1,
        gravityMul: 0.6,
      });
    }
  } else if (sh.kind === 1) {
    // Golden willow: long drooping incandescent gold arcs with glittering tips.
    const count = 64;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const spd = (145 + rand() * 190) * scale;
      spawnStar({
        x: sh.x,
        y: sh.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24 * scale,
        life: 2.1 + rand() * 0.6,
        color: i % 4 === 0 ? '#fff0be' : '#ffbf5e',
        spriteIdx: 0,
        size: 2.3,
        drag: WILLOW_DRAG,
        gravityMul: 1.38,
        twinkle: true,
      });
    }
  } else {
    // Concentric double-break peony with inner color sphere and outer secondary poppers.
    const outer = 36;
    for (let i = 0; i < outer; i++) {
      const a = (i / outer) * Math.PI * 2;
      const spd = (250 + (i % 2) * 35) * scale;
      const isBreaker = i % 5 === 0;
      spawnStar({
        x: sh.x,
        y: sh.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: isBreaker ? 0.58 : 1.7 + rand() * 0.3,
        color: pal.primary,
        spriteIdx: sh.paletteIdx,
        size: isBreaker ? 3 : 2.1,
        drag: STAR_DRAG,
        gravityMul: 0.92,
        secondaryAt: isBreaker ? 0.54 : 0,
      });
    }
    const inner = 24;
    for (let i = 0; i < inner; i++) {
      const a = (i / inner) * Math.PI * 2;
      const spd = 138 * scale;
      spawnStar({
        x: sh.x,
        y: sh.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1.45 + rand() * 0.3,
        color: pal.secondary,
        spriteIdx: sh.paletteIdx,
        size: 2,
        drag: STAR_DRAG * 1.15,
        gravityMul: 0.85,
        twinkle: true,
      });
    }
  }
}

function triggerSecondary(star) {
  const pal = PALETTES[star.spriteIdx];
  flashes.push({ x: star.x, y: star.y, r: 58 * scale, alpha: 0.55, spriteIdx: star.spriteIdx });
  const subCount = 10;
  for (let i = 0; i < subCount; i++) {
    const a = (i / subCount) * Math.PI * 2 + rand() * 0.2;
    const spd = (88 + rand() * 44) * scale;
    spawnStar({
      x: star.x,
      y: star.y,
      vx: star.vx * 0.25 + Math.cos(a) * spd,
      vy: star.vy * 0.25 + Math.sin(a) * spd,
      life: 0.85 + rand() * 0.35,
      color: i % 2 === 0 ? '#fff6de' : pal.secondary,
      spriteIdx: star.spriteIdx,
      size: 1.75,
      drag: STAR_DRAG * 1.25,
      gravityMul: 0.9,
      twinkle: true,
    });
  }
}

let simTime = 0;
let nextLaunch = LAUNCH_INTERVAL;

function step(dt) {
  simTime += dt;
  if (simTime >= nextLaunch) {
    launchShell();
    nextLaunch += LAUNCH_INTERVAL;
  }

  for (let i = shells.length - 1; i >= 0; i--) {
    const sh = shells[i];
    sh.px = sh.x;
    sh.py = sh.y;
    sh.age += dt;
    sh.vy += GRAVITY * dt * scale;
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;

    // Emit faint golden lift trail spark.
    if (rand() < 0.65) {
      spawnStar({
        x: sh.x,
        y: sh.y,
        vx: (rand() - 0.5) * 28 * scale,
        vy: 35 * scale,
        life: 0.28 + rand() * 0.14,
        color: '#ffcf7d',
        spriteIdx: 0,
        size: 1.3,
        drag: 2.2,
        gravityMul: 0.6,
      });
    }

    if (sh.age >= sh.fuse) {
      detonateShell(sh);
      shells.splice(i, 1);
    }
  }

  for (let i = 0; i < MAX_STARS; i++) {
    const s = stars[i];
    if (!s.active) continue;
    s.px = s.x;
    s.py = s.y;
    s.age += dt;
    if (s.secondaryAt > 0 && s.age >= s.secondaryAt) {
      s.secondaryAt = 0;
      triggerSecondary(s);
      s.active = false;
      continue;
    }
    if (s.age >= s.life) {
      s.active = false;
      continue;
    }
    const damp = Math.exp(-s.drag * dt);
    s.vx *= damp;
    s.vy *= damp;
    s.vy += GRAVITY * s.gravityMul * dt * scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }

  for (let i = flashes.length - 1; i >= 0; i--) {
    flashes[i].alpha -= dt * 2.1;
    if (flashes[i].alpha <= 0.01) flashes.splice(i, 1);
  }
}

function render() {
  const waterY = height * WATER_LINE;

  // Deep midnight sky.
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, waterY);

  // Subtle twinkling night stars.
  for (let i = 0; i < bgStars.length; i++) {
    const st = bgStars[i];
    const alpha = 0.25 + 0.3 * Math.sin(simTime * 2 + st.phase);
    ctx.fillStyle = `rgba(220, 230, 255, ${alpha})`;
    ctx.fillRect(st.x * width, st.y * height, st.r, st.r);
  }

  // Harbor water plane.
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, width, height - waterY);

  // Additive pyrotechnic layer: flashes, ascending shells, star streaks, and water reflections.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < flashes.length; i++) {
    const f = flashes[i];
    const sp = glowSprites[f.spriteIdx];
    ctx.globalAlpha = f.alpha * 0.48;
    ctx.drawImage(sp, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);

    // Water shimmer beneath detonation.
    const ry = waterY + (waterY - f.y) * 0.16;
    ctx.globalAlpha = f.alpha * 0.28;
    ctx.drawImage(sp, f.x - f.r * 0.9, ry - 14 * scale, f.r * 1.8, 28 * scale);
  }

  // Ascending mortar comets.
  ctx.lineCap = 'round';
  for (let i = 0; i < shells.length; i++) {
    const sh = shells[i];
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#ffe5ad';
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.moveTo(sh.px - sh.vx * 0.04, sh.py - sh.vy * 0.04);
    ctx.lineTo(sh.x, sh.y);
    ctx.stroke();
    ctx.drawImage(whiteGlow, sh.x - 14 * scale, sh.y - 14 * scale, 28 * scale, 28 * scale);
  }

  // Bursting stars, willow trails, and secondary break sparks.
  for (let i = 0; i < MAX_STARS; i++) {
    const s = stars[i];
    if (!s.active) continue;
    const remain = 1 - s.age / s.life;
    const flick = s.twinkle && remain < 0.45 ? 0.45 + 0.55 * Math.sin(s.age * 42 + i) : 1;
    const alpha = Math.max(0, Math.min(1, remain * 1.25)) * flick;

    // Velocity-stretched glowing trail segment.
    const tailScale = s.drag < 1.3 ? 0.12 : 0.065;
    const tx = s.x - s.vx * tailScale;
    const ty = s.y - s.vy * tailScale;

    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.size * scale;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();

    // Soft glow bloom sprite on bright active stars.
    if (alpha > 0.22 && s.size >= 1.7) {
      const gr = s.size * 5.2 * scale;
      ctx.globalAlpha = alpha * 0.52;
      ctx.drawImage(glowSprites[s.spriteIdx], s.x - gr, s.y - gr, gr * 2, gr * 2);
    }

    // Occasional shimmering water reflection streak for bright upper stars.
    if (i % 5 === 0 && alpha > 0.35 && s.y < waterY) {
      const refY = waterY + (waterY - s.y) * 0.19;
      if (refY < height) {
        ctx.globalAlpha = alpha * 0.22;
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - 10 * scale, refY, 20 * scale, 1.5 * scale);
      }
    }
  }
  ctx.restore();

  // Distant dark harbor skyline silhouette along the waterline.
  ctx.fillStyle = '#04060d';
  for (let i = 0; i < skyline.length; i++) {
    const b = skyline[i];
    const bh = b.h * height;
    ctx.fillRect(b.x * width, waterY - bh, b.w * width + 1, bh + 1);
  }
  ctx.fillStyle = 'rgba(130, 150, 190, 0.16)';
  ctx.fillRect(0, waterY, width, 1);
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);

  skyGrad = ctx.createLinearGradient(0, 0, 0, height * WATER_LINE);
  skyGrad.addColorStop(0, '#040610');
  skyGrad.addColorStop(0.6, '#080e22');
  skyGrad.addColorStop(1, '#121c38');

  waterGrad = ctx.createLinearGradient(0, height * WATER_LINE, 0, height);
  waterGrad.addColorStop(0, '#0c152b');
  waterGrad.addColorStop(1, '#040711');
}

new ResizeObserver(resize).observe(hero);
resize();

// Warm-start with staggered aerial shells so frame 0 opens on an active multi-break sky.
launchShell(0.58, 1); // golden willow
for (let i = 0; i < 18; i++) step(0.03);
launchShell(0.32, 0); // ring + secondary crossettes
for (let i = 0; i < 16; i++) step(0.03);
launchShell(0.76, 2); // double peony ascending
for (let i = 0; i < 10; i++) step(0.03);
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
