import gsap from 'gsap';

const stage = document.querySelector('.stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stateLabel = document.getElementById('stateLabel');
const depthLabel = document.getElementById('depthLabel');
const chipDot = document.getElementById('chipDot');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CONFIG = {
  travelSpeed: 295, // px/s so mid-crossing bulge lands unmistakably on first hover frame
  pauseDelay: 0.12, // seconds resting at target before surfacing
  surfaceTime: 0.25, // seconds to poke pink nose up through the crest
  moundWidth: 118, // Gaussian sigma in reference px
  maxMoundHeight: 74,
};

let width = 1280;
let height = 720;
let dpr = 1;
let groundY = 348;

// Pre-generated procedural soil texture offscreen for organic loam grain
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 256;
grainCanvas.height = 160;
const gctx = grainCanvas.getContext('2d');
(function buildGrain() {
  let seed = 4815;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * grainCanvas.width;
    const y = rand() * grainCanvas.height;
    const r = 0.6 + rand() * 1.9;
    const dark = rand() > 0.42;
    gctx.fillStyle = dark
      ? `rgba(22, 13, 8, ${0.06 + rand() * 0.16})`
      : `rgba(218, 178, 132, ${0.04 + rand() * 0.11})`;
    gctx.beginPath();
    gctx.arc(x, y, r, 0, Math.PI * 2);
    gctx.fill();
  }
})();
let grainPattern = null;

// Deterministic PRNG for roots, grass, pebbles, worms
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grass = [];
let flowers = [];
let roots = [];
let pebbles = [];
let worms = [];
let strata = [];

// Dynamic state
const mole = {
  x: 165,
  y: 506,
  vx: 0,
  dir: 1,
  targetX: 165,
  engaged: false,
  moundX: 165,
  moundAmp: 0,
  surface: 0, // 0 underground, 1 fully surfaced pink nose first
  pauseTimer: 0,
  digPhase: 0,
  snufflePhase: 0,
  trail: [], // history of underground tunnel points
  lastTrailX: 165,
  lastCrumbTime: 0,
  crumbClock: 0,
};

const crumbs = [];
const snuffles = [];

function buildWorld() {
  const rand = mulberry32(90210);
  groundY = Math.round(height * 0.49);
  const denY = groundY + Math.round((height - groundY) * 0.44);

  if (!mole.engaged) {
    mole.x = width * 0.14;
    mole.y = denY;
    mole.moundX = mole.x;
    mole.targetX = mole.x;
    mole.lastTrailX = mole.x;
    mole.trail = [{ x: mole.x - 42, y: denY + 8 }, { x: mole.x, y: denY }];
  }

  // Geological strata seam lines
  strata = [
    { offset: 0.24, amp: 10, freq: 0.0045, phase: 0.4, color: 'rgba(130, 84, 52, 0.34)' },
    { offset: 0.56, amp: 14, freq: 0.0038, phase: 1.9, color: 'rgba(38, 22, 14, 0.48)' },
    { offset: 0.78, amp: 11, freq: 0.0052, phase: 3.1, color: 'rgba(148, 114, 82, 0.22)' },
  ];

  // Grass tufts across the full horizon
  grass = [];
  const bladeCount = Math.round(width / 7.5);
  for (let i = 0; i < bladeCount; i++) {
    const x = (i + rand() * 0.85) * (width / bladeCount);
    grass.push({
      x,
      h: 12 + rand() * 24,
      lean: (rand() - 0.5) * 0.38,
      curve: (rand() - 0.5) * 14,
      hue: rand() > 0.45 ? '#557235' : rand() > 0.4 ? '#698941' : '#3e5726',
      w: 1.4 + rand() * 1.4,
      phase: rand() * Math.PI * 2,
    });
  }

  // Small botanical clover / daisy sprigs
  flowers = [];
  const flowerXs = [0.07, 0.19, 0.34, 0.52, 0.67, 0.83, 0.93];
  for (const fx of flowerXs) {
    flowers.push({
      x: fx * width + (rand() - 0.5) * 28,
      h: 22 + rand() * 18,
      kind: rand() > 0.5 ? 'daisy' : 'clover',
      lean: (rand() - 0.5) * 0.22,
    });
  }

  // Branching taproots and fibrous rootlets
  roots = [];
  const rootXs = [0.08, 0.23, 0.42, 0.61, 0.78, 0.92];
  for (const rx of rootXs) {
    const x0 = rx * width;
    const depth = (height - groundY) * (0.48 + rand() * 0.38);
    const branches = [];
    const mainPts = [];
    const steps = 6;
    let cx = x0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      cx += (rand() - 0.5) * 24;
      mainPts.push({ x: cx, y: t * depth });
      if (s > 0 && s < steps) {
        const side = rand() > 0.5 ? 1 : -1;
        const count = 1 + Math.floor(rand() * 2);
        for (let b = 0; b < count; b++) {
          const dir = b === 0 ? side : -side;
          const len = 32 + rand() * 58;
          branches.push({
            x1: cx,
            y1: t * depth,
            cx1: cx + dir * len * 0.45,
            cy1: t * depth + len * 0.22,
            x2: cx + dir * len,
            y2: t * depth + len * (0.55 + rand() * 0.35),
            w: 1.0 + rand() * 1.3,
          });
        }
      }
    }
    roots.push({ x0, mainPts, branches, w: 3.4 + rand() * 2.2 });
  }

  // Pebbles & flint stones embedded in the cutaway loam
  pebbles = [];
  for (let i = 0; i < 68; i++) {
    const px = rand() * width;
    const depthT = 0.08 + Math.pow(rand(), 0.78) * 0.88;
    const py = groundY + depthT * (height - groundY);
    pebbles.push({
      x: px,
      y: py,
      rx: 3 + rand() * (6 + depthT * 8),
      ry: 2.2 + rand() * (4 + depthT * 4.5),
      rot: (rand() - 0.5) * 0.9,
      tone:
        rand() > 0.65
          ? '#8b7764'
          : rand() > 0.35
            ? '#645242'
            : '#4a382c',
      hi: 'rgba(224, 200, 174, 0.22)',
    });
  }

  // Three earthworms resting in cutaway pockets
  worms = [
    { x: width * 0.27, y: groundY + (height - groundY) * 0.36, len: 54, amp: 8, phase: 0.4, speed: 1.7, angle: 0.14 },
    { x: width * 0.68, y: groundY + (height - groundY) * 0.54, len: 62, amp: 9, phase: 2.2, speed: 1.4, angle: -0.22 },
    { x: width * 0.86, y: groundY + (height - groundY) * 0.31, len: 46, amp: 7, phase: 4.1, speed: 1.9, angle: 0.28 },
  ];
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  grainPattern = ctx.createPattern(grainCanvas, 'repeat');
  buildWorld();
}

function moundOffset(x) {
  if (mole.moundAmp <= 0.1) return 0;
  const dx = x - mole.moundX;
  const sigma = CONFIG.moundWidth * (width / 1280);
  // Flat slightly notched crater when mole surfaces
  const bell = Math.exp(-(dx * dx) / (2 * sigma * sigma));
  const crater =
    mole.surface > 0.05
      ? mole.surface * 0.32 * Math.exp(-(dx * dx) / (2 * (sigma * 0.32) * (sigma * 0.32)))
      : 0;
  return -(bell - crater) * mole.moundAmp;
}

function surfaceY(x) {
  const gentleRoll = Math.sin(x * 0.0045) * 4 + Math.cos(x * 0.009 + 1.2) * 2.2;
  return groundY + gentleRoll + moundOffset(x);
}

function moundSlope(x) {
  return (surfaceY(x + 4) - surfaceY(x - 4)) / 8;
}

function spawnCrumbs(count, burst = false) {
  for (let i = 0; i < count; i++) {
    if (crumbs.length > 90) crumbs.shift();
    const spread = (Math.random() - 0.5) * 78;
    const cx = mole.moundX + spread;
    const cy = surfaceY(cx) + 2;
    const side = spread >= 0 ? 1 : -1;
    crumbs.push({
      x: cx,
      y: cy,
      vx: side * (26 + Math.random() * (burst ? 95 : 58)) + mole.vx * 0.12,
      vy: -(48 + Math.random() * (burst ? 115 : 68)),
      r: 2.2 + Math.random() * 4.4,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 9,
      color:
        Math.random() > 0.45
          ? '#4b2f1d'
          : Math.random() > 0.5
            ? '#6c4529'
            : '#2c1b12',
      life: 0,
      maxLife: 0.75 + Math.random() * 0.65,
    });
  }
}

function spawnSnuffle() {
  snuffles.push({
    x: mole.moundX + mole.dir * 8,
    y: surfaceY(mole.moundX) - 52,
    r: 6,
    life: 0,
    maxLife: 1.05,
  });
}

function setPointer(clientX) {
  const rect = stage.getBoundingClientRect();
  const lx = Math.max(76, Math.min(width - 76, clientX - rect.left));
  mole.engaged = true;
  mole.targetX = lx;
  if (Math.abs(lx - mole.x) > 16) {
    mole.pauseTimer = 0;
  }
}

stage.addEventListener('pointerenter', (e) => setPointer(e.clientX));
stage.addEventListener('pointermove', (e) => setPointer(e.clientX));

let elapsed = 0;
let lastTime = performance.now();

function update(dt) {
  elapsed += dt;
  const scale = width / 1280;
  const targetDepthY = groundY + (height - groundY) * 0.24;
  const denY = groundY + (height - groundY) * 0.44;

  if (reducedMotion) {
    if (mole.engaged) {
      mole.x = mole.targetX;
      mole.moundX = mole.targetX;
      mole.moundAmp = CONFIG.maxMoundHeight * 0.72 * scale;
      mole.surface = 1;
      mole.y = surfaceY(mole.x) + 12;
      stateLabel.textContent = 'Surfaced';
      depthLabel.textContent = 'Surface';
      chipDot.className = 'chip-dot surfaced';
    }
    return;
  }

  const dx = mole.targetX - mole.x;
  const dist = Math.abs(dx);
  const moving = mole.engaged && dist > 6;

  if (moving) {
    mole.dir = dx >= 0 ? 1 : -1;
    // Duck back down rapidly when steering to a new spot
    mole.surface = Math.max(0, mole.surface - dt * 4.2);
    mole.pauseTimer = 0;

    const speed = CONFIG.travelSpeed * scale;
    const step = Math.min(dist, speed * dt);
    mole.vx = mole.dir * (step / Math.max(dt, 0.001));
    mole.x += mole.dir * step;
    mole.moundX += (mole.x - mole.moundX) * Math.min(1, dt * 11);
    mole.y += (targetDepthY - mole.y) * Math.min(1, dt * 5.2);
    mole.moundAmp += (CONFIG.maxMoundHeight * scale - mole.moundAmp) * Math.min(1, dt * 8.5);
    mole.digPhase += dt * 16;

    // Emit tumbling soil crumbs off the travelling crest
    mole.crumbClock += dt;
    if (mole.crumbClock > 0.036) {
      mole.crumbClock = 0;
      spawnCrumbs(3, false);
    }

    // Record burrow gallery behind the mole
    if (Math.abs(mole.x - mole.lastTrailX) > 12) {
      mole.trail.push({ x: mole.x, y: mole.y + 8 + Math.sin(mole.digPhase * 0.4) * 3 });
      mole.lastTrailX = mole.x;
      if (mole.trail.length > 90) mole.trail.shift();
    }

    stateLabel.textContent = 'Travelling';
    const cm = Math.max(3, Math.round(((mole.y - groundY) / (height - groundY)) * 68));
    depthLabel.textContent = `Depth ${cm} cm`;
    chipDot.className = 'chip-dot active';
  } else if (mole.engaged) {
    mole.vx *= 0.8;
    mole.moundX += (mole.x - mole.moundX) * Math.min(1, dt * 10);
    mole.pauseTimer += dt;

    if (mole.pauseTimer >= CONFIG.pauseDelay) {
      const prevSurf = mole.surface;
      mole.surface = Math.min(1, mole.surface + dt / CONFIG.surfaceTime);
      // Burst crumbs as the snout breaks the crust
      if (prevSurf < 0.25 && mole.surface >= 0.25) {
        spawnCrumbs(16, true);
      } else if (mole.surface < 0.88 && Math.random() < 0.35) {
        spawnCrumbs(2, false);
      }
      mole.moundAmp += (CONFIG.maxMoundHeight * 0.78 * scale - mole.moundAmp) * Math.min(1, dt * 5);
      mole.y += (groundY + 14 - mole.y) * Math.min(1, dt * 6);
      mole.snufflePhase += dt * 4.5;
      if (mole.surface > 0.92 && Math.sin(mole.snufflePhase) > 0.96 && snuffles.length < 3) {
        spawnSnuffle();
      }
      stateLabel.textContent = mole.surface > 0.65 ? 'Surfaced' : 'Rising';
      depthLabel.textContent = mole.surface > 0.65 ? 'Pink Nose Up' : 'Breaking Turf';
      chipDot.className = 'chip-dot surfaced';
    } else {
      mole.moundAmp += (CONFIG.maxMoundHeight * 0.85 * scale - mole.moundAmp) * Math.min(1, dt * 6);
      stateLabel.textContent = 'Pausing';
      depthLabel.textContent = 'Depth 6 cm';
      chipDot.className = 'chip-dot active';
    }
  } else {
    // Dormant flat bed on initial load
    mole.y = denY;
    mole.moundAmp = 0;
    mole.surface = 0;
    stateLabel.textContent = 'Flat Bed';
    depthLabel.textContent = 'Depth 30 cm';
    chipDot.className = 'chip-dot';
  }

  // Integrate crumbs with gravity & floor bounce
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    c.life += dt;
    if (c.life >= c.maxLife) {
      crumbs.splice(i, 1);
      continue;
    }
    c.vy += 420 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    const floor = surfaceY(c.x);
    if (c.y > floor + 1 && c.vy > 0) {
      c.y = floor + 1;
      c.vy *= -0.22;
      c.vx *= 0.62;
    }
  }

  // Integrate soft snuffle rings
  for (let i = snuffles.length - 1; i >= 0; i--) {
    const s = snuffles[i];
    s.life += dt;
    s.r += 34 * dt;
    s.y -= 16 * dt;
    if (s.life >= s.maxLife) snuffles.splice(i, 1);
  }
}

function drawSky() {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY + 40);
  skyGrad.addColorStop(0, '#f3eddc');
  skyGrad.addColorStop(0.65, '#e7e0c9');
  skyGrad.addColorStop(1, '#d7dfc5');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, groundY + 60);

  // Subtle botanical sun disk upper-right
  const sunX = width * 0.82;
  const sunY = groundY * 0.42;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 170);
  sunGrad.addColorStop(0, 'rgba(255, 246, 214, 0.72)');
  sunGrad.addColorStop(0.5, 'rgba(255, 242, 200, 0.22)');
  sunGrad.addColorStop(1, 'rgba(255, 242, 200, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
  ctx.fill();

  // Gentle distant horizon meadow hill
  ctx.fillStyle = '#c5d1ad';
  ctx.beginPath();
  ctx.moveTo(0, groundY + 20);
  ctx.bezierCurveTo(width * 0.28, groundY - 38, width * 0.56, groundY - 14, width, groundY - 46);
  ctx.lineTo(width, groundY + 40);
  ctx.lineTo(0, groundY + 40);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#aebf8e';
  ctx.beginPath();
  ctx.moveTo(0, groundY + 20);
  ctx.bezierCurveTo(width * 0.22, groundY - 16, width * 0.65, groundY - 30, width, groundY - 10);
  ctx.lineTo(width, groundY + 40);
  ctx.lineTo(0, groundY + 40);
  ctx.closePath();
  ctx.fill();

  // Subtle target pin indicator in sky when cursor actively guides ahead
  if (mole.engaged && Math.abs(mole.targetX - mole.x) > 36) {
    const ty = surfaceY(mole.targetX);
    ctx.save();
    ctx.strokeStyle = 'rgba(40, 28, 20, 0.28)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(mole.targetX, ty - 68);
    ctx.lineTo(mole.targetX, ty - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d16b5b';
    ctx.beginPath();
    ctx.arc(mole.targetX, ty - 68, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSoilCutaway() {
  // Build clipped top profile following the displaced turf
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, surfaceY(0));
  const step = 6;
  for (let x = step; x <= width + step; x += step) {
    ctx.lineTo(x, surfaceY(x));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.clip();

  // Main loam gradient: humus -> terracotta clay -> deep stony subsoil
  const soilGrad = ctx.createLinearGradient(0, groundY - 60, 0, height);
  soilGrad.addColorStop(0, '#4f3523');
  soilGrad.addColorStop(0.28, '#462c1c');
  soilGrad.addColorStop(0.58, '#6a4126');
  soilGrad.addColorStop(0.84, '#432919');
  soilGrad.addColorStop(1, '#26170f');
  ctx.fillStyle = soilGrad;
  ctx.fillRect(0, groundY - 120, width, height - groundY + 140);

  // Subtle organic loam texture pattern
  if (grainPattern) {
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, groundY - 120, width, height - groundY + 140);
  }

  // Sedimentary strata bands
  for (const s of strata) {
    ctx.beginPath();
    const baseY = groundY + (height - groundY) * s.offset;
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 16; x += 16) {
      const y = baseY + Math.sin(x * s.freq + s.phase) * s.amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = s.color;
    ctx.fill();
  }

  // Fresh darker displaced loam core rising inside the active mound
  if (mole.moundAmp > 2) {
    const coreGrad = ctx.createRadialGradient(
      mole.moundX,
      surfaceY(mole.moundX) + 55,
      10,
      mole.moundX,
      surfaceY(mole.moundX) + 55,
      CONFIG.moundWidth * (width / 1280) * 1.15
    );
    coreGrad.addColorStop(0, 'rgba(26, 14, 8, 0.72)');
    coreGrad.addColorStop(0.65, 'rgba(54, 30, 16, 0.35)');
    coreGrad.addColorStop(1, 'rgba(54, 30, 16, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(mole.moundX, surfaceY(mole.moundX) + 55, CONFIG.moundWidth * (width / 1280) * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Branching botanical roots descending from turf (behind burrow & mole)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const r of roots) {
    const sy = surfaceY(r.x0);
    // Subtle parting push if mound passes right under the root
    const dist = r.x0 - mole.moundX;
    const push = Math.abs(dist) < 120 ? Math.sign(dist || 1) * (1 - Math.abs(dist) / 120) * (mole.moundAmp * 0.28) : 0;

    ctx.strokeStyle = '#a78358';
    ctx.lineWidth = r.w;
    ctx.beginPath();
    ctx.moveTo(r.x0 + push * 0.4, sy + 6);
    for (const pt of r.mainPts) {
      ctx.lineTo(pt.x + push * (1 - pt.y / 320), sy + 6 + pt.y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(196, 162, 114, 0.65)';
    for (const b of r.branches) {
      ctx.lineWidth = b.w;
      ctx.beginPath();
      ctx.moveTo(b.x1 + push * 0.6, sy + 6 + b.y1);
      ctx.quadraticCurveTo(b.cx1 + push * 0.5, sy + 6 + b.cy1, b.x2 + push * 0.3, sy + 6 + b.y2);
      ctx.stroke();
    }
  }

  // Carved dark burrow trail behind mole
  if (mole.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Soft outer soil rim
    ctx.strokeStyle = 'rgba(132, 86, 52, 0.42)';
    ctx.lineWidth = 44;
    ctx.beginPath();
    ctx.moveTo(mole.trail[0].x, mole.trail[0].y);
    for (let i = 1; i < mole.trail.length; i++) {
      ctx.lineTo(mole.trail[i].x, mole.trail[i].y);
    }
    ctx.lineTo(mole.x, mole.y + 8);
    ctx.stroke();

    // Inner hollow dark gallery
    ctx.strokeStyle = '#1b100a';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(mole.trail[0].x, mole.trail[0].y);
    for (let i = 1; i < mole.trail.length; i++) {
      ctx.lineTo(mole.trail[i].x, mole.trail[i].y);
    }
    ctx.lineTo(mole.x, mole.y + 8);
    ctx.stroke();
    ctx.restore();
  }

  // Vertical exit chimney connecting burrow to crater when surfacing
  if (mole.surface > 0.04) {
    ctx.save();
    ctx.strokeStyle = '#1b100a';
    ctx.lineWidth = 36;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mole.moundX, mole.trail.length ? mole.trail[mole.trail.length - 1].y : mole.y + 8);
    ctx.lineTo(mole.moundX, surfaceY(mole.moundX) + 6);
    ctx.stroke();
    ctx.restore();
  }

  // Resting den chamber on lower left
  const denX = width * 0.14;
  const denY = groundY + (height - groundY) * 0.44 + 8;
  ctx.fillStyle = '#190f0a';
  ctx.beginPath();
  ctx.ellipse(denX, denY, 58, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(128, 86, 54, 0.36)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Embedded flint pebbles
  for (const p of pebbles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.tone;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.hi;
    ctx.beginPath();
    ctx.ellipse(-p.rx * 0.22, -p.ry * 0.28, p.rx * 0.45, p.ry * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wriggling segmented earthworms in strata pockets
  for (const w of worms) {
    drawWorm(w);
  }

  // Thick turf edge rim lining top of the cutaway
  ctx.strokeStyle = '#4e6c2f';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = 0; x <= width + 6; x += 6) {
    const y = surfaceY(x) + 4;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Lighter fresh humus crack over active mound crest
  if (mole.moundAmp > 10) {
    const crestAlpha = Math.min(1, mole.moundAmp / 55);
    ctx.strokeStyle = `rgba(92, 56, 33, ${crestAlpha})`;
    ctx.lineWidth = 12 + mole.surface * 8;
    ctx.beginPath();
    for (let x = mole.moundX - 58; x <= mole.moundX + 58; x += 6) {
      const y = surfaceY(x) + 4;
      if (x === mole.moundX - 58) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Underground mole (hide cleanly as soon as it starts rising up the chimney!)
  if (mole.surface < 0.14) {
    drawUndergroundMole();
  }

  // Surveyor depth ruler along right cutaway margin
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 238, 223, 0.34)';
  ctx.fillStyle = 'rgba(244, 238, 223, 0.78)';
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'right';
  const ticks = [
    { label: '0 CM', frac: 0.04 },
    { label: '−20 CM', frac: 0.33 },
    { label: '−40 CM', frac: 0.63 },
    { label: '−60 CM', frac: 0.90 },
  ];
  for (const t of ticks) {
    const ty = groundY + (height - groundY) * t.frac;
    ctx.beginPath();
    ctx.moveTo(width - 28, ty);
    ctx.lineTo(width - 14, ty);
    ctx.stroke();
    ctx.fillText(t.label, width - 34, ty + 3);
  }
  ctx.restore();

  ctx.restore();
}

function drawWorm(w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(w.angle);
  const segs = 12;
  // Dark cozy pocket around worm
  ctx.fillStyle = 'rgba(22, 12, 8, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w.len * 0.62, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const sx = (t - 0.5) * w.len;
    const sy = Math.sin(t * Math.PI * 2.1 + elapsed * w.speed + w.phase) * w.amp;
    const r = 3.2 + Math.sin(t * Math.PI) * 1.4;
    // Pale saddle band (clitellum) near head
    ctx.fillStyle = i === 3 || i === 4 ? '#f2b7aa' : i % 2 === 0 ? '#d88276' : '#c66f64';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGrassAndFlowers() {
  for (const b of grass) {
    const sy = surfaceY(b.x);
    const slope = moundSlope(b.x);
    // Part grass dramatically outward away from the mole mound / crater
    const dist = b.x - mole.moundX;
    const partAmt =
      mole.moundAmp > 4
        ? Math.exp(-(dist * dist) / (2 * 64 * 64)) * Math.sign(dist || 1) * (0.65 + mole.surface * 0.55)
        : 0;
    const sway = Math.sin(elapsed * 1.8 + b.phase) * 0.06;
    const angle = b.lean + slope * 1.1 + partAmt + sway;

    ctx.save();
    ctx.translate(b.x, sy + 2);
    ctx.rotate(angle);
    ctx.strokeStyle = b.hue;
    ctx.lineWidth = b.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(b.curve * 0.35, -b.h * 0.55, b.curve * 0.65, -b.h);
    ctx.stroke();
    ctx.restore();
  }

  for (const f of flowers) {
    const sy = surfaceY(f.x);
    const slope = moundSlope(f.x);
    const dist = f.x - mole.moundX;
    if (Math.abs(dist) < 34 && mole.surface > 0.35) continue;
    ctx.save();
    ctx.translate(f.x, sy + 2);
    ctx.rotate(f.lean + slope * 0.9);
    ctx.strokeStyle = '#4f6d31';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -f.h);
    ctx.stroke();

    if (f.kind === 'daisy') {
      for (let p = 0; p < 7; p++) {
        const a = (p / 7) * Math.PI * 2;
        ctx.fillStyle = '#fbf7ec';
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 5.2, -f.h + Math.sin(a) * 5.2, 3.8, 2.2, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e8b948';
      ctx.beginPath();
      ctx.arc(0, -f.h, 2.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#d47f95';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 3.8, -f.h + Math.sin(a) * 3.8, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f3d4dc';
      ctx.beginPath();
      ctx.arc(0, -f.h, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawUndergroundMole() {
  const alpha = mole.surface > 0.02 ? Math.max(0, 1 - (mole.surface - 0.02) / 0.12) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(mole.x, mole.y);
  ctx.scale(mole.dir, 1);

  const bob = mole.engaged ? Math.sin(mole.digPhase) * 2.5 : Math.sin(elapsed * 1.4) * 1;
  ctx.translate(0, bob);

  // Subtle digging tilt upward when bulging the turf
  const tilt = mole.engaged && Math.abs(mole.vx) > 20 ? -0.18 : 0;
  ctx.rotate(tilt);

  // Rear foot
  ctx.fillStyle = '#e3a5ae';
  ctx.beginPath();
  ctx.ellipse(-26, 17, 9, 5, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Velvet charcoal plump body
  const bodyGrad = ctx.createRadialGradient(-4, -8, 4, 0, 2, 34);
  bodyGrad.addColorStop(0, '#514948');
  bodyGrad.addColorStop(0.55, '#2c2626');
  bodyGrad.addColorStop(1, '#1a1515');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(-2, 2, 34, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pointed snout profile
  ctx.fillStyle = '#2d2626';
  ctx.beginPath();
  ctx.moveTo(20, -10);
  ctx.quadraticCurveTo(38, -5, 48, 2);
  ctx.quadraticCurveTo(38, 12, 18, 14);
  ctx.closePath();
  ctx.fill();

  // Signature pink mole nose
  ctx.fillStyle = '#ef8d9b';
  ctx.beginPath();
  ctx.ellipse(48, 2, 5.5, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny whiskers
  ctx.strokeStyle = 'rgba(232, 224, 214, 0.65)';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(41, 4 + i * 2);
    ctx.lineTo(54, 1 + i * 5);
    ctx.stroke();
  }

  // Broad pink digging forepaw churning forward
  const pawSweep = mole.engaged ? Math.sin(mole.digPhase * 1.1) * 7 : 0;
  ctx.save();
  ctx.translate(22 + pawSweep * 0.5, 11 + Math.abs(pawSweep) * 0.25);
  ctx.rotate(0.45 + pawSweep * 0.04);
  ctx.fillStyle = '#edb0b8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Claws
  ctx.strokeStyle = '#6f4e4b';
  ctx.lineWidth = 1.6;
  for (let c = -2; c <= 2; c++) {
    ctx.beginPath();
    ctx.moveTo(9, c * 2.5);
    ctx.lineTo(14.5, c * 3.1);
    ctx.stroke();
  }
  ctx.restore();

  // Tiny tail
  ctx.strokeStyle = '#d398a0';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, 6);
  ctx.quadraticCurveTo(-45, 4, -49, 10);
  ctx.stroke();

  ctx.restore();
}

function drawSurfacedMole() {
  if (mole.surface <= 0.02) return;
  const x = mole.moundX;
  const rimY = surfaceY(x) + 4;
  const rise = gsap.parseEase('back.out(1.25)')(Math.min(1, mole.surface));
  const peekY = rimY - rise * 48;

  ctx.save();

  // Soft snuffle breath rings drifting skyward
  for (const s of snuffles) {
    const a = (1 - s.life / s.maxLife) * 0.45;
    ctx.strokeStyle = `rgba(255, 248, 236, ${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Clipped at the crater rim so mole genuinely emerges out of the mound
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 110, rimY - 170, 220, 174);
  ctx.clip();

  ctx.translate(x, peekY + 26);
  const nod = Math.sin(mole.snufflePhase * 0.8) * 0.05;
  ctx.rotate(mole.dir * (0.06 + nod));

  // Velvet domed head & shoulders
  const headGrad = ctx.createRadialGradient(-8, -14, 5, 0, 2, 42);
  headGrad.addColorStop(0, '#5a504f');
  headGrad.addColorStop(0.55, '#2b2525');
  headGrad.addColorStop(1, '#181414');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(0, 18, 42, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Raised furred snout coming straight up, pink nose first!
  ctx.fillStyle = '#332c2c';
  ctx.beginPath();
  ctx.ellipse(mole.dir * 8, -16, 22, 26, mole.dir * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Soft lighter muzzle fur rim
  ctx.fillStyle = '#534a48';
  ctx.beginPath();
  ctx.ellipse(mole.dir * 8, -22, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic bright rosy-pink star-tipped nose right on top!
  const noseX = mole.dir * 9;
  const noseY = -36 + Math.sin(mole.snufflePhase * 2) * 1.1;
  ctx.fillStyle = '#f28c9c';
  ctx.beginPath();
  ctx.ellipse(noseX, noseY, 12.5, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Specular highlight & nostrils
  ctx.fillStyle = 'rgba(255, 228, 232, 0.72)';
  ctx.beginPath();
  ctx.ellipse(noseX - 3, noseY - 3, 4.2, 2.2, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9e4756';
  ctx.beginPath();
  ctx.ellipse(noseX - 4.2, noseY + 1, 1.8, 2.2, 0.2, 0, Math.PI * 2);
  ctx.ellipse(noseX + 4.2, noseY + 1, 1.8, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Tiny dark squinted bead eyes
  ctx.strokeStyle = '#141010';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(mole.dir * 8 - 13, -10, 3.8, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mole.dir * 8 + 13, -10, 3.8, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();

  // Whiskers radiating brightly against sky
  ctx.strokeStyle = 'rgba(62, 48, 38, 0.78)';
  ctx.lineWidth = 1.4;
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(noseX + side * 12, noseY + 8 + i * 3.5);
      ctx.quadraticCurveTo(
        noseX + side * 26,
        noseY + 5 + i * 7,
        noseX + side * 38,
        noseY + 10 + i * 10
      );
      ctx.stroke();
    }
  }

  ctx.restore();

  // Crater collar earth clods hugging the base
  ctx.fillStyle = '#4a2e1c';
  const clods = [-38, -22, 22, 39];
  for (let i = 0; i < clods.length; i++) {
    ctx.beginPath();
    ctx.ellipse(x + clods[i], rimY + 2, 13 + (i % 2) * 3, 7, (i - 1.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Broad pink spade forepaws gripping the molehill rim on both sides!
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + side * 28, rimY - rise * 4);
    ctx.rotate(side * -0.28);
    ctx.fillStyle = '#edb0b8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e4e4a';
    ctx.lineWidth = 2;
    for (let c = -2; c <= 2; c++) {
      ctx.beginPath();
      ctx.moveTo(c * 4.5, 6);
      ctx.lineTo(c * 5.2, 12.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawCrumbs() {
  for (const c of crumbs) {
    const alpha = Math.max(0, 1 - Math.pow(c.life / c.maxLife, 2));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(-c.r, -c.r * 0.4);
    ctx.lineTo(c.r * 0.3, -c.r);
    ctx.lineTo(c.r, c.r * 0.2);
    ctx.lineTo(-c.r * 0.2, c.r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  drawSky();
  drawGrassAndFlowers();
  drawSurfacedMole();
  drawSoilCutaway();
  drawCrumbs();
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

resize();
draw();
window.addEventListener('resize', resize);
requestAnimationFrame(loop);
