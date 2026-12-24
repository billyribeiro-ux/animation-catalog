/**
 * Burning Glass Scorch.
 *
 * A crystal magnifying lens tracks the cursor over a sunlit cotton-rag archival sheet.
 * Focusing sunlight heats a persistent offscreen heat-and-char buffer: paper browns,
 * blackens into carbon with a glowing ember rim, emits curling smoke wisps, and finally
 * burns through in a ragged hole with curled singed edges revealing the walnut desk below.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 74; // CSS pixels of the crystal glass aperture
const FOLLOW_EASE = 14; // exponential smoothing rate for lens tracking
const HEAT_RATE = 0.54; // normalized heat added per second at the focal point
const BURN_THROUGH_THRESHOLD = 0.78; // heat level where paper opens into a ragged hole
const SMOKE_RATE = 32; // smoke particles spawned per second while scorching
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const tempEl = document.querySelector('[data-temp]');
const depthEl = document.querySelector('[data-depth]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Offscreen textures: walnut backing, pristine cotton paper, persistent scorch/hole layer.
const woodCanvas = document.createElement('canvas');
const woodCtx = woodCanvas.getContext('2d');
const paperCanvas = document.createElement('canvas');
const paperCtx = paperCanvas.getContext('2d');
const workCanvas = document.createElement('canvas');
const workCtx = workCanvas.getContext('2d');
const scorchCanvas = document.createElement('canvas');
const scorchCtx = scorchCanvas.getContext('2d');
const holeCanvas = document.createElement('canvas');
const holeCtx = holeCanvas.getContext('2d');

// Paper inset inside the stage canvas so shadow + lens handle stay unclipped.
const sheet = { x: 24, y: 24, w: 600, h: 520 };

// Deterministic PRNG for wood grain, paper fibers, and ragged hole contours.
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Lens & thermal state
const lens = {
  x: 0,
  y: 0,
  tx: 0,
  ty: 0,
  active: false,
  hoverTime: 0,
  focusIntensity: 0,
  localHeat: 0,
  maxHeat: 0,
  prevX: 0,
  prevY: 0,
};

// Track distinct burn sites so curled edges and embers can be rendered cleanly.
const burnSpots = [];
const smoke = [];
let smokeCarry = 0;

function getOrCreateSpot(x, y) {
  for (let i = 0; i < burnSpots.length; i++) {
    const spot = burnSpots[i];
    if (Math.hypot(spot.x - x, spot.y - y) < 34) {
      spot.x += (x - spot.x) * 0.14;
      spot.y += (y - spot.y) * 0.14;
      return spot;
    }
  }
  const rng = makeRng(Math.floor(x * 31 + y * 17) + burnSpots.length * 997);
  const lobes = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    lobes.push(0.76 + rng() * 0.44);
  }
  const spot = { x, y, heat: 0, holeRadius: 0, lobes, seed: rng() * 100 };
  burnSpots.push(spot);
  return spot;
}

function buildWalnutTexture() {
  woodCanvas.width = Math.max(1, Math.round(width));
  woodCanvas.height = Math.max(1, Math.round(height));
  const w = woodCanvas.width;
  const h = woodCanvas.height;
  const rng = makeRng(4207);

  const grad = woodCtx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#2a1d14');
  grad.addColorStop(0.5, '#21160f');
  grad.addColorStop(1, '#19100b');
  woodCtx.fillStyle = grad;
  woodCtx.fillRect(0, 0, w, h);

  // Subtle dark walnut wood grain fibers
  woodCtx.lineWidth = 1.4;
  for (let i = 0; i < 110; i++) {
    const y0 = (i / 110) * h;
    woodCtx.strokeStyle =
      i % 3 === 0 ? 'rgba(14, 8, 5, 0.34)' : 'rgba(84, 56, 36, 0.16)';
    woodCtx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const wave = Math.sin(x * 0.011 + i * 0.35) * 6 + Math.sin(x * 0.027 - i) * 2.5;
      const y = y0 + wave;
      if (x === 0) woodCtx.moveTo(x, y);
      else woodCtx.lineTo(x, y);
    }
    woodCtx.stroke();
  }

  // Fine pores
  woodCtx.fillStyle = 'rgba(10, 6, 4, 0.25)';
  for (let i = 0; i < 420; i++) {
    woodCtx.fillRect(rng() * w, rng() * h, 6 + rng() * 14, 1);
  }
}

function buildPaperTexture() {
  paperCanvas.width = Math.max(1, Math.round(width));
  paperCanvas.height = Math.max(1, Math.round(height));
  scorchCanvas.width = paperCanvas.width;
  scorchCanvas.height = paperCanvas.height;
  holeCanvas.width = paperCanvas.width;
  holeCanvas.height = paperCanvas.height;
  workCanvas.width = paperCanvas.width;
  workCanvas.height = paperCanvas.height;

  const { x, y, w, h } = sheet;
  const rng = makeRng(8831);

  paperCtx.clearRect(0, 0, paperCanvas.width, paperCanvas.height);

  // Warm cream cotton rag sheet gradient
  const pg = paperCtx.createLinearGradient(x, y, x + w, y + h);
  pg.addColorStop(0, '#f4ede0');
  pg.addColorStop(0.55, '#ece2cf');
  pg.addColorStop(1, '#e1d4bc');
  paperCtx.fillStyle = pg;
  paperCtx.fillRect(x, y, w, h);

  // Cotton fiber speckles
  for (let i = 0; i < 900; i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    paperCtx.fillStyle =
      rng() > 0.5 ? 'rgba(142, 118, 86, 0.09)' : 'rgba(255, 252, 245, 0.28)';
    paperCtx.fillRect(px, py, 1 + rng() * 2.2, 1);
  }

  // Subtle laid-paper horizontal chain lines
  paperCtx.strokeStyle = 'rgba(130, 108, 78, 0.06)';
  paperCtx.lineWidth = 1;
  for (let ly = y + 14; ly < y + h; ly += 14) {
    paperCtx.beginPath();
    paperCtx.moveTo(x + 8, ly);
    paperCtx.lineTo(x + w - 8, ly);
    paperCtx.stroke();
  }

  // Fine copperplate heliograph solar chart printed on the sheet
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const rOuter = Math.min(w, h) * 0.36;

  paperCtx.save();
  paperCtx.strokeStyle = 'rgba(104, 78, 52, 0.28)';
  paperCtx.fillStyle = 'rgba(104, 78, 52, 0.42)';
  paperCtx.lineWidth = 1;

  // Double border frame
  paperCtx.strokeRect(x + 22, y + 22, w - 44, h - 44);
  paperCtx.strokeStyle = 'rgba(104, 78, 52, 0.16)';
  paperCtx.strokeRect(x + 28, y + 28, w - 56, h - 56);

  // Concentric solar altitude rings
  [1, 0.72, 0.44, 0.18].forEach((f) => {
    paperCtx.beginPath();
    paperCtx.arc(cx, cy, rOuter * f, 0, Math.PI * 2);
    paperCtx.stroke();
  });

  // Azimuthal rays and degree ticks
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 3 === 0 ? rOuter * 0.18 : rOuter * 0.72;
    paperCtx.beginPath();
    paperCtx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    paperCtx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
    paperCtx.stroke();
  }

  // Crosshair meridians
  paperCtx.beginPath();
  paperCtx.moveTo(x + 36, cy);
  paperCtx.lineTo(x + w - 36, cy);
  paperCtx.moveTo(cx, y + 36);
  paperCtx.lineTo(cx, y + h - 36);
  paperCtx.stroke();

  // Plate header & footer markings
  paperCtx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  paperCtx.textAlign = 'left';
  paperCtx.fillText('PLATE IV · HELIOGRAPH FOCAL CHART', x + 38, y + 48);
  paperCtx.textAlign = 'right';
  paperCtx.fillText('180 GSM COTTON RAG', x + w - 38, y + 48);
  paperCtx.textAlign = 'left';
  paperCtx.fillText('ZENITH 52° N', x + 38, y + h - 38);
  paperCtx.textAlign = 'right';
  paperCtx.fillText('SOLAR NOON · 1.0 kW/m²', x + w - 38, y + h - 38);
  paperCtx.restore();

  // Clear scorch and hole masks
  scorchCtx.clearRect(0, 0, scorchCanvas.width, scorchCanvas.height);
  holeCtx.clearRect(0, 0, holeCanvas.width, holeCanvas.height);
}

function drawRaggedPath(targetCtx, cx, cy, radius, lobes, wobble = 0) {
  const n = lobes.length;
  targetCtx.beginPath();
  for (let i = 0; i <= n; i++) {
    const idx = i % n;
    const nextIdx = (i + 1) % n;
    const a0 = (idx / n) * Math.PI * 2;
    const a1 = ((idx + 1) / n) * Math.PI * 2;
    const r0 = radius * (lobes[idx] + wobble * Math.sin(idx * 2.1));
    const r1 = radius * (lobes[nextIdx] + wobble * Math.sin(nextIdx * 2.1));
    const x0 = cx + Math.cos(a0) * r0;
    const y0 = cy + Math.sin(a0) * r0;
    const x1 = cx + Math.cos(a1) * r1;
    const y1 = cy + Math.sin(a1) * r1;
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    if (i === 0) targetCtx.moveTo(mx, my);
    else targetCtx.quadraticCurveTo(x0, y0, mx, my);
  }
  targetCtx.closePath();
}

function depositScorch(x, y, intensity, dt) {
  // Clamp to inside sheet bounds
  if (x < sheet.x + 12 || x > sheet.x + sheet.w - 12 || y < sheet.y + 12 || y > sheet.y + sheet.h - 12) {
    return;
  }

  const spot = getOrCreateSpot(x, y);
  // Second and subsequent dwell spots ignite faster because the sheet & lens are already hot
  const thermalBoost = burnSpots.length > 1 ? 2.45 : 1.0;
  spot.heat = Math.min(1.55, spot.heat + HEAT_RATE * intensity * thermalBoost * dt);
  lens.localHeat = spot.heat;
  lens.maxHeat = Math.max(lens.maxHeat, spot.heat);

  // Outer warm sepia browning halo
  const brownR = 16 + spot.heat * 44;
  const gBrown = scorchCtx.createRadialGradient(x, y, 2, x, y, brownR);
  gBrown.addColorStop(0, `rgba(74, 38, 14, ${Math.min(0.42, dt * 1.45 * intensity)})`);
  gBrown.addColorStop(0.55, `rgba(128, 74, 28, ${Math.min(0.24, dt * 0.9 * intensity)})`);
  gBrown.addColorStop(1, 'rgba(165, 110, 52, 0)');
  scorchCtx.fillStyle = gBrown;
  scorchCtx.beginPath();
  scorchCtx.arc(x, y, brownR, 0, Math.PI * 2);
  scorchCtx.fill();

  // Inner carbonized black char once heat climbs
  if (spot.heat > 0.22) {
    const charR = 7 + (spot.heat - 0.22) * 32;
    const gChar = scorchCtx.createRadialGradient(x, y, 1, x, y, charR);
    gChar.addColorStop(0, `rgba(22, 13, 8, ${Math.min(0.75, dt * 2.8)})`);
    gChar.addColorStop(0.6, `rgba(44, 24, 12, ${Math.min(0.45, dt * 1.6)})`);
    gChar.addColorStop(1, 'rgba(56, 30, 14, 0)');
    scorchCtx.fillStyle = gChar;
    scorchCtx.beginPath();
    scorchCtx.arc(x, y, charR, 0, Math.PI * 2);
    scorchCtx.fill();
  }

  // Burn through in a ragged hole once past threshold
  if (spot.heat > BURN_THROUGH_THRESHOLD) {
    const excess = (spot.heat - BURN_THROUGH_THRESHOLD) / (1.55 - BURN_THROUGH_THRESHOLD);
    const targetR = 14 + Math.pow(excess, 0.78) * 36;
    spot.holeRadius = Math.max(spot.holeRadius, targetR);

    holeCtx.fillStyle = '#000';
    drawRaggedPath(holeCtx, spot.x, spot.y, spot.holeRadius, spot.lobes);
    holeCtx.fill();
  }
}

function spawnSmoke(x, y, heat) {
  const angle = -Math.PI * 0.44 + (Math.random() - 0.5) * 0.45;
  const speed = 28 + Math.random() * 34 + heat * 18;
  smoke.push({
    x: x + (Math.random() - 0.5) * 10,
    y: y + (Math.random() - 0.5) * 6,
    vx: Math.cos(angle) * speed * 0.65 + 14,
    vy: Math.sin(angle) * speed,
    r: 10 + Math.random() * 12,
    grow: 22 + Math.random() * 18,
    alpha: Math.min(0.62, 0.28 + heat * 0.28),
    age: 0,
    life: 1.7 + Math.random() * 1.1,
    sway: Math.random() * Math.PI * 2,
  });
}

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, rect.width);
  height = Math.max(240, rect.height);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  sheet.x = Math.round(width * 0.045);
  sheet.y = Math.round(height * 0.045);
  sheet.w = Math.round(width * 0.91);
  sheet.h = Math.round(height * 0.91);

  if (!lens.active) {
    // Resting position: upper-right corner of the sheet, pristine paper
    lens.x = sheet.x + sheet.w * 0.8;
    lens.y = sheet.y + sheet.h * 0.2;
    lens.tx = lens.x;
    lens.ty = lens.y;
    lens.prevX = lens.x;
    lens.prevY = lens.y;
  }

  buildWalnutTexture();
  buildPaperTexture();
  render(0);
}

function drawCurledHoleEdges() {
  for (let i = 0; i < burnSpots.length; i++) {
    const spot = burnSpots[i];
    if (spot.holeRadius < 4) continue;

    // Inner walnut drop shadow inside the hole
    ctx.save();
    drawRaggedPath(ctx, spot.x, spot.y, spot.holeRadius, spot.lobes);
    ctx.clip();
    ctx.strokeStyle = 'rgba(6, 3, 2, 0.72)';
    ctx.lineWidth = 8;
    drawRaggedPath(ctx, spot.x + 3, spot.y + 4, spot.holeRadius + 1, spot.lobes);
    ctx.stroke();
    ctx.restore();

    // Curled, lifted singed paper rim catching warm sunlight
    ctx.save();
    drawRaggedPath(ctx, spot.x, spot.y, spot.holeRadius + 4.5, spot.lobes, 0.04);
    ctx.strokeStyle = '#331c0e';
    ctx.lineWidth = 7;
    ctx.stroke();

    drawRaggedPath(ctx, spot.x - 1.5, spot.y - 1.5, spot.holeRadius + 2.2, spot.lobes, 0.03);
    ctx.strokeStyle = '#c89e6b';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Glowing orange-red ember rim along active burn edge
    const emberGlow = Math.max(0, 1 - Math.hypot(lens.x - spot.x, lens.y - spot.y) / 140);
    if (emberGlow > 0.05) {
      drawRaggedPath(ctx, spot.x, spot.y, spot.holeRadius + 0.5, spot.lobes);
      ctx.strokeStyle = `rgba(255, 118, 28, ${0.85 * emberGlow})`;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = 'rgba(255, 92, 16, 0.9)';
      ctx.shadowBlur = 12;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLens(nowSec) {
  const lx = lens.x;
  const ly = lens.y;
  const r = LENS_RADIUS;
  const focused = lens.focusIntensity;

  // Cast shadow of the lens & handle onto the paper (sun from upper-left)
  ctx.save();
  ctx.translate(lx + 18, ly + 22);
  ctx.fillStyle = 'rgba(24, 15, 9, 0.24)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft refracted caustic ring on the paper when resting vs concentrated focal point when active
  if (focused < 0.95) {
    ctx.save();
    const causticAlpha = (1 - focused) * 0.28;
    const cg = ctx.createRadialGradient(lx + 8, ly + 10, r * 0.2, lx + 8, ly + 10, r * 0.85);
    cg.addColorStop(0, `rgba(255, 245, 210, ${causticAlpha})`);
    cg.addColorStop(0.75, `rgba(255, 224, 160, ${causticAlpha * 0.5})`);
    cg.addColorStop(1, 'rgba(255, 210, 130, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(lx + 8, ly + 10, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Magnified interior view of the paper + scorch inside the crystal aperture
  ctx.save();
  ctx.beginPath();
  ctx.arc(lx, ly, r - 4, 0, Math.PI * 2);
  ctx.clip();

  const zoom = 1.24;
  ctx.drawImage(
    workCanvas,
    lx - r / zoom,
    ly - r / zoom,
    (r * 2) / zoom,
    (r * 2) / zoom,
    lx - r,
    ly - r,
    r * 2,
    r * 2
  );

  // Subtle convex glass tint & rim dispersion
  const glassGrad = ctx.createRadialGradient(lx - r * 0.28, ly - r * 0.28, r * 0.1, lx, ly, r);
  glassGrad.addColorStop(0, 'rgba(255, 252, 242, 0.22)');
  glassGrad.addColorStop(0.68, 'rgba(210, 232, 244, 0.06)');
  glassGrad.addColorStop(0.92, 'rgba(130, 175, 200, 0.22)');
  glassGrad.addColorStop(1, 'rgba(255, 215, 160, 0.35)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(lx - r, ly - r, r * 2, r * 2);

  // Blinding white-gold solar focal pinpoint when hovering
  if (focused > 0.04) {
    const pulse = 1 + Math.sin(nowSec * 14) * 0.06;
    const glowR = (28 + focused * 22) * pulse;
    const fg = ctx.createRadialGradient(lx, ly, 1, lx, ly, glowR);
    fg.addColorStop(0, `rgba(255, 255, 250, ${0.98 * focused})`);
    fg.addColorStop(0.18, `rgba(255, 242, 185, ${0.92 * focused})`);
    fg.addColorStop(0.45, `rgba(255, 168, 56, ${0.52 * focused})`);
    fg.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Sharp white-hot core + thin lens diffraction star
    ctx.fillStyle = `rgba(255, 255, 255, ${focused})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5 + focused * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 248, 224, ${0.65 * focused})`;
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4 + 0.2;
      const len = 14 + focused * 18;
      ctx.beginPath();
      ctx.moveTo(lx - Math.cos(a) * len, ly - Math.sin(a) * len);
      ctx.lineTo(lx + Math.cos(a) * len, ly + Math.sin(a) * len);
      ctx.stroke();
    }
  }

  // Curved glass specular crescent highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(lx, ly, r - 13, -Math.PI * 0.82, -Math.PI * 0.42);
  ctx.stroke();
  ctx.restore();

  // Turned brass ferrule and walnut handle pointing down-right
  const handleAngle = Math.PI * 0.26;
  const hx0 = lx + Math.cos(handleAngle) * (r + 2);
  const hy0 = ly + Math.sin(handleAngle) * (r + 2);
  const hx1 = lx + Math.cos(handleAngle) * (r + 84);
  const hy1 = ly + Math.sin(handleAngle) * (r + 84);

  ctx.save();
  ctx.lineCap = 'round';
  // Handle shadow
  ctx.strokeStyle = 'rgba(18, 10, 6, 0.35)';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(hx0 + 10, hy0 + 12);
  ctx.lineTo(hx1 + 10, hy1 + 12);
  ctx.stroke();

  // Brass collar
  ctx.strokeStyle = '#c89b54';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(hx0, hy0);
  ctx.lineTo(lx + Math.cos(handleAngle) * (r + 20), ly + Math.sin(handleAngle) * (r + 20));
  ctx.stroke();

  // Dark turned ebony/walnut grip
  const hg = ctx.createLinearGradient(hx0, hy0, hx1, hy1);
  hg.addColorStop(0, '#4c301d');
  hg.addColorStop(0.5, '#2b180d');
  hg.addColorStop(1, '#190e08');
  ctx.strokeStyle = hg;
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(lx + Math.cos(handleAngle) * (r + 18), ly + Math.sin(handleAngle) * (r + 18));
  ctx.lineTo(hx1, hy1);
  ctx.stroke();
  ctx.restore();

  // Turned antique brass bezel ring
  const bezelGrad = ctx.createLinearGradient(lx - r, ly - r, lx + r, ly + r);
  bezelGrad.addColorStop(0, '#f3d494');
  bezelGrad.addColorStop(0.32, '#b9863c');
  bezelGrad.addColorStop(0.68, '#5f3f19');
  bezelGrad.addColorStop(1, '#d8aa60');

  ctx.save();
  ctx.strokeStyle = bezelGrad;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.arc(lx, ly, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 244, 214, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(lx, ly, r - 3.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSmoke() {
  for (let i = 0; i < smoke.length; i++) {
    const p = smoke[i];
    const t = p.age / p.life;
    const alpha = p.alpha * Math.sin(t * Math.PI);
    if (alpha <= 0.004) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(118, 108, 98, ${alpha})`);
    g.addColorStop(0.55, `rgba(148, 138, 128, ${alpha * 0.56})`);
    g.addColorStop(1, 'rgba(160, 150, 140, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function updateTelemetry() {
  const h = lens.maxHeat;
  if (!lens.active && h < 0.05) {
    stateEl.textContent = 'PRISTINE';
    tempEl.textContent = '24 °C';
    depthEl.textContent = '0%';
    return;
  }
  const hasHole = burnSpots.some((s) => s.holeRadius > 6);
  if (hasHole) {
    stateEl.textContent = 'BURNED THROUGH';
  } else if (h > 0.25) {
    stateEl.textContent = 'CHARRING & SMOKING';
  } else {
    stateEl.textContent = 'FOCUSING';
  }
  const temp = Math.round(24 + Math.min(1, h / 1.15) * 436);
  const depth = Math.min(100, Math.round((h / BURN_THROUGH_THRESHOLD) * 100));
  tempEl.textContent = `${temp} °C`;
  depthEl.textContent = `${depth}%`;
}

function render(nowSec) {
  // 1. Draw walnut desk background
  ctx.drawImage(woodCanvas, 0, 0);

  // 2. Compose sheet + scorch - burned holes onto workCanvas
  workCtx.clearRect(0, 0, workCanvas.width, workCanvas.height);
  workCtx.drawImage(paperCanvas, 0, 0);
  workCtx.drawImage(scorchCanvas, 0, 0);
  workCtx.save();
  workCtx.globalCompositeOperation = 'destination-out';
  workCtx.drawImage(holeCanvas, 0, 0);
  workCtx.restore();

  // Sheet drop shadow onto walnut desk
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#000';
  ctx.fillRect(sheet.x + 2, sheet.y + 2, sheet.w - 4, sheet.h - 4);
  ctx.restore();

  // Re-draw walnut inside sheet area so burned-through holes show walnut, not black shadow
  ctx.drawImage(
    woodCanvas,
    sheet.x,
    sheet.y,
    sheet.w,
    sheet.h,
    sheet.x,
    sheet.y,
    sheet.w,
    sheet.h
  );

  // Draw the composed paper sheet with holes
  ctx.drawImage(workCanvas, 0, 0);

  // Draw curled singed edges & glowing embers around any burned holes
  drawCurledHoleEdges();

  // Subtle diagonal sunlight shafts across the sheet
  ctx.save();
  const sunGrad = ctx.createLinearGradient(0, 0, width * 0.85, height * 0.85);
  sunGrad.addColorStop(0, 'rgba(255, 240, 200, 0.14)');
  sunGrad.addColorStop(0.45, 'rgba(255, 232, 185, 0.04)');
  sunGrad.addColorStop(1, 'rgba(20, 12, 6, 0.12)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sheet.x, sheet.y, sheet.w, sheet.h);
  ctx.restore();

  // Smoke rises beneath & around the lens
  drawSmoke();

  // Crystal magnifying lens + focal point
  drawLens(nowSec);

  updateTelemetry();
}

let lastMs = performance.now();

function tick(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const nowSec = nowMs / 1000;

  if (lens.active) {
    lens.hoverTime += dt;
    const ease = reducedMotion ? 1 : 1 - Math.exp(-FOLLOW_EASE * dt);
    lens.prevX = lens.x;
    lens.prevY = lens.y;
    lens.x += (lens.tx - lens.x) * ease;
    lens.y += (lens.ty - lens.y) * ease;
    lens.focusIntensity = Math.min(1, lens.focusIntensity + dt * 3.6);

    // Deposit scorch along movement sub-steps so dragging leaves a continuous singed trail
    const dist = Math.hypot(lens.x - lens.prevX, lens.y - lens.prevY);
    const steps = Math.max(1, Math.min(8, Math.ceil(dist / 10)));
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      const sx = lens.prevX + (lens.x - lens.prevX) * f;
      const sy = lens.prevY + (lens.y - lens.prevY) * f;
      depositScorch(sx, sy, lens.focusIntensity, dt / steps);
    }

    // Spawn curling smoke wisps once paper begins charring
    if (!reducedMotion && lens.localHeat > 0.16) {
      smokeCarry += SMOKE_RATE * Math.min(1.4, lens.localHeat) * dt;
      while (smokeCarry >= 1) {
        smokeCarry -= 1;
        spawnSmoke(lens.x, lens.y, lens.localHeat);
      }
    }
  } else {
    lens.focusIntensity = Math.max(0, lens.focusIntensity - dt * 2.5);
  }

  // Advance smoke particles
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    p.age += dt;
    if (p.age >= p.life) {
      smoke.splice(i, 1);
      continue;
    }
    p.x += (p.vx + Math.sin(nowSec * 3.2 + p.sway) * 14) * dt;
    p.y += p.vy * dt;
    p.r += p.grow * dt;
  }

  render(nowSec);
  requestAnimationFrame(tick);
}

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  lens.tx = Math.max(sheet.x + 28, Math.min(sheet.x + sheet.w - 28, event.clientX - rect.left));
  lens.ty = Math.max(sheet.y + 28, Math.min(sheet.y + sheet.h - 28, event.clientY - rect.top));
  if (!lens.active) {
    lens.active = true;
    // Start smoothly from resting corner toward the pointer
  }
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerdown', updatePointer);
window.addEventListener('resize', resize);

resize();
requestAnimationFrame(tick);
