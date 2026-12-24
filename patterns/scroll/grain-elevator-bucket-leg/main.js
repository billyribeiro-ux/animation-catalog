/**
 * Grain elevator bucket leg.
 *
 * Scroll progress drives an endless belt of steel buckets through a weathered timber leg:
 * buckets scoop wheat at the boot, climb four fifths of the viewport to the head pulley,
 * tip into an angled discharge spout, and fill an adjacent stave silo whose top mound
 * levels off near capacity. The silo gauge reads directly from the grain volume drawn.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the mechanism lags behind scroll
const BUCKET_COUNT = 12; // buckets evenly spaced around the belt loop
const BELT_CYCLES = 2.4; // full belt revolutions across the scroll track
const MAX_FILL = 0.94; // silo fill fraction at scroll end
const CAPACITY_BU = 12400; // silo capacity in bushels
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const buEl = document.querySelector('[data-bu]');
const stageEl = document.querySelector('[data-stage]');
const fillBarEl = document.querySelector('[data-fill]');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Deterministic kernel scatter for grain texture
const kernels = [];
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 240; i++) {
  kernels.push({
    u: rand(),
    v: rand(),
    size: 1.4 + rand() * 2.1,
    tone: rand(),
  });
}

let width = 0;
let height = 0;
let dpr = 1;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.progress);
}

// Compute the exact silo fill fraction drawn on canvas from scroll progress
function computeSiloFill(p) {
  // First grain reaches the spout around p = 0.24 and fills the silo smoothly to MAX_FILL
  const flow = smoothstep(0.22, 0.96, p);
  return flow * MAX_FILL;
}

function updateGauge(fillFraction, p) {
  const pct = Math.round(fillFraction * 100);
  const bu = Math.round(fillFraction * CAPACITY_BU);
  pctEl.textContent = `${pct}%`;
  buEl.textContent = `${bu.toLocaleString('en-US')} / ${CAPACITY_BU.toLocaleString('en-US')} bu`;
  fillBarEl.style.transform = `scaleX(${fillFraction.toFixed(4)})`;

  if (p < 0.18) {
    stageEl.textContent = 'Boot scoop';
  } else if (p < 0.78) {
    stageEl.textContent = 'Spout flowing';
  } else {
    stageEl.textContent = 'Grain levelling';
  }
}

function drawSkyAndGround(groundY) {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#d7e5ec');
  sky.addColorStop(0.62, '#e8eff2');
  sky.addColorStop(1, '#eef0ea');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY);

  // Soft pale prairie cloud bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.ellipse(width * 0.62, height * 0.14, width * 0.18, height * 0.032, 0, 0, Math.PI * 2);
  ctx.ellipse(width * 0.86, height * 0.21, width * 0.14, height * 0.025, 0, 0, Math.PI * 2);
  ctx.fill();

  // Distant low horizon ridge
  ctx.fillStyle = '#cfd5ce';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(0, groundY - height * 0.035);
  ctx.quadraticCurveTo(width * 0.3, groundY - height * 0.055, width * 0.62, groundY - height * 0.03);
  ctx.quadraticCurveTo(width * 0.85, groundY - height * 0.015, width, groundY - height * 0.038);
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Gravel / earth apron
  const ground = ctx.createLinearGradient(0, groundY, 0, height);
  ground.addColorStop(0, '#bab5a7');
  ground.addColorStop(0.25, '#a8a293');
  ground.addColorStop(1, '#928c7d');
  ctx.fillStyle = ground;
  ctx.fillRect(0, groundY, width, height - groundY);

  ctx.strokeStyle = 'rgba(68, 65, 58, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();
}

function drawTimberPlanks(x, y, w, h, vertical = true, baseColor = '#6f6e68') {
  ctx.fillStyle = baseColor;
  ctx.fillRect(x, y, w, h);

  // Subtle weathering gradient across timber
  const shade = ctx.createLinearGradient(x, y, x + w, y);
  shade.addColorStop(0, 'rgba(255, 252, 245, 0.1)');
  shade.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(28, 28, 25, 0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(42, 42, 38, 0.34)';
  ctx.lineWidth = 1;
  if (vertical) {
    const step = Math.max(10, w / 8);
    for (let px = x + step; px < x + w - 2; px += step) {
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + h);
      ctx.stroke();
    }
  } else {
    const step = Math.max(10, h / 10);
    for (let py = y + step; py < y + h - 2; py += step) {
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
    }
  }
}

function drawPulley(cx, cy, r, angle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.fillStyle = '#3b3e40';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#5a5f63';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Spokes
  ctx.strokeStyle = '#2d3032';
  ctx.lineWidth = Math.max(2, r * 0.14);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76);
    ctx.stroke();
  }

  ctx.fillStyle = '#252729';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#9aa0a4';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function draw(progress) {
  const p = clamp(progress, 0, 1);
  const siloFill = computeSiloFill(p);
  updateGauge(siloFill, p);

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  // Geometry: leg is ~80% of the frame high (four fifths), positioned cleanly right of the copy
  const groundY = height * 0.9;
  const legTopY = height * 0.1; // 0.90 - 0.10 = 0.80 (four fifths of frame height)
  const legHeight = groundY - legTopY;
  const legCenterX = width * 0.455;
  const legW = Math.min(116, width * 0.092);
  const pulleyR = legW * 0.31;
  const headY = legTopY + pulleyR + 22;
  const bootY = groundY - pulleyR - 18;
  const shaftSpan = bootY - headY;

  // Silo geometry on the right
  const siloLeft = width * 0.655;
  const siloW = Math.min(350, width * 0.275);
  const siloRight = siloLeft + siloW;
  const siloCenterX = siloLeft + siloW * 0.5;
  const siloWallTop = legTopY + legHeight * 0.29;
  const siloRoofPeakY = legTopY + legHeight * 0.15;
  const siloInteriorTop = siloWallTop + 18;
  const siloInteriorBottom = groundY - 14;
  const siloInteriorH = siloInteriorBottom - siloInteriorTop;
  const siloWallPad = Math.max(14, siloW * 0.055);
  const innerLeft = siloLeft + siloWallPad;
  const innerRight = siloRight - siloWallPad;
  const innerW = innerRight - innerLeft;

  // Spout geometry connecting headhouse discharge to silo roof hatch
  const spoutStartX = legCenterX + legW * 0.52;
  const spoutStartY = headY + pulleyR * 0.25;
  const spoutEndX = siloCenterX - 6;
  const spoutEndY = siloRoofPeakY + 26;

  drawSkyAndGround(groundY);

  // Subtle ground shadow beneath structures
  ctx.fillStyle = 'rgba(42, 40, 35, 0.22)';
  ctx.beginPath();
  ctx.ellipse(legCenterX, groundY + 6, legW * 1.05, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(siloCenterX, groundY + 7, siloW * 0.55, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- 1. Intake boot hopper (left of leg bottom) ---
  const hopperW = legW * 0.92;
  const hopperX = legCenterX - legW * 0.5 - hopperW + 6;
  const hopperTopY = bootY - pulleyR * 0.95;
  ctx.fillStyle = '#5c5b56';
  ctx.beginPath();
  ctx.moveTo(hopperX, hopperTopY);
  ctx.lineTo(legCenterX - legW * 0.45, hopperTopY);
  ctx.lineTo(legCenterX - legW * 0.45, groundY);
  ctx.lineTo(hopperX + hopperW * 0.28, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3b3b37';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Wheat mound sitting in the intake boot hopper
  const bootDepletion = smoothstep(0.0, 1.0, p) * 0.25;
  ctx.fillStyle = '#dca73d';
  ctx.beginPath();
  ctx.moveTo(hopperX + 4, hopperTopY + 2);
  ctx.quadraticCurveTo(
    hopperX + hopperW * 0.48,
    hopperTopY - 22 * (1 - bootDepletion),
    legCenterX - legW * 0.46,
    hopperTopY + 4,
  );
  ctx.lineTo(legCenterX - legW * 0.46, hopperTopY + 14);
  ctx.lineTo(hopperX + 8, hopperTopY + 14);
  ctx.closePath();
  ctx.fill();

  // --- 2. Timber Elevator Leg exterior casing ---
  const legLeft = legCenterX - legW * 0.5;
  // Headhouse cupola slightly wider
  const cupolaW = legW * 1.24;
  const cupolaH = pulleyR * 2.55 + 26;
  const cupolaLeft = legCenterX - cupolaW * 0.5;
  drawTimberPlanks(cupolaLeft, legTopY + 12, cupolaW, cupolaH, true, '#6d6c66');

  // Pitched headhouse roof
  ctx.fillStyle = '#4c4c48';
  ctx.beginPath();
  ctx.moveTo(cupolaLeft - 10, legTopY + 14);
  ctx.lineTo(legCenterX, legTopY - 6);
  ctx.lineTo(cupolaLeft + cupolaW + 10, legTopY + 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#363633';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Main leg timber shaft
  drawTimberPlanks(legLeft, legTopY + cupolaH, legW, groundY - (legTopY + cupolaH), true, '#66655f');

  // Timber boot housing base
  const bootBoxW = legW * 1.22;
  const bootBoxH = pulleyR * 2.3 + 22;
  drawTimberPlanks(legCenterX - bootBoxW * 0.5, groundY - bootBoxH, bootBoxW, bootBoxH, false, '#5b5a54');

  // Horizontal iron tie-bands along the timber leg
  ctx.fillStyle = '#3c3e3f';
  for (let i = 1; i <= 5; i++) {
    const by = legTopY + cupolaH + ((groundY - bootBoxH - (legTopY + cupolaH)) * i) / 6;
    ctx.fillRect(legLeft - 3, by, legW + 6, 4);
  }

  // --- 3. Cutaway interior of the Elevator Leg ---
  const cutW = legW * 0.78;
  const cutLeft = legCenterX - cutW * 0.5;
  const cutTop = headY - pulleyR - 8;
  const cutBottom = bootY + pulleyR + 8;
  ctx.fillStyle = '#252624';
  ctx.beginPath();
  ctx.roundRect(cutLeft, cutTop, cutW, cutBottom - cutTop, 10);
  ctx.fill();
  ctx.strokeStyle = '#474742';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Golden wheat pool inside the boot bottom
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cutLeft + 1, cutTop + 1, cutW - 2, cutBottom - cutTop - 2, 9);
  ctx.clip();

  const poolY = bootY + pulleyR * 0.15;
  const poolGrad = ctx.createLinearGradient(0, poolY - 12, 0, cutBottom);
  poolGrad.addColorStop(0, '#e8bc5c');
  poolGrad.addColorStop(0.55, '#d49d34');
  poolGrad.addColorStop(1, '#a9751d');
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.moveTo(cutLeft, cutBottom);
  ctx.lineTo(cutLeft, poolY - 6);
  ctx.quadraticCurveTo(legCenterX - 6, poolY + 8, cutLeft + cutW, poolY + 4);
  ctx.lineTo(cutLeft + cutW, cutBottom);
  ctx.closePath();
  ctx.fill();

  // Endless belt loop
  const beltR = pulleyR * 0.88;
  ctx.strokeStyle = '#3b3730';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(legCenterX - beltR, bootY);
  ctx.lineTo(legCenterX - beltR, headY);
  ctx.arc(legCenterX, headY, beltR, Math.PI, 0, false);
  ctx.lineTo(legCenterX + beltR, bootY);
  ctx.arc(legCenterX, bootY, beltR, 0, Math.PI, false);
  ctx.closePath();
  ctx.stroke();

  // Rotating head and boot pulleys
  const pulleyAngle = p * BELT_CYCLES * Math.PI * 2;
  drawPulley(legCenterX, headY, pulleyR, pulleyAngle);
  drawPulley(legCenterX, bootY, pulleyR, pulleyAngle);

  // Buckets travelling along the belt loop
  // Loop perimeter: up-side (shaftSpan) + top arc (pi*beltR) + down-side (shaftSpan) + bottom arc (pi*beltR)
  const arcLen = Math.PI * beltR;
  const totalLen = 2 * shaftSpan + 2 * arcLen;
  const travel = p * BELT_CYCLES;
  // How far up the grain front has travelled along the ascending leg (starts right at the boot at p=0)
  const grainFrontPhase = p * BELT_CYCLES + 0.14;

  for (let i = 0; i < BUCKET_COUNT; i++) {
    // s in [0, 1): 0 = bottom of boot, ~0.06..0.44 = ascending left side, ~0.44..0.50 = head pulley tip, 0.50..0.94 = descending right side
    const s = ((i / BUCKET_COUNT + travel) % 1 + 1) % 1;
    const dist = s * totalLen;

    let bx = legCenterX;
    let by = bootY;
    let tangent = -Math.PI / 2;
    let isAscending = false;
    let isTipping = false;
    let tipFrac = 0;

    if (dist < shaftSpan) {
      // Ascending left side
      bx = legCenterX - beltR;
      by = bootY - dist;
      tangent = -Math.PI / 2;
      isAscending = true;
    } else if (dist < shaftSpan + arcLen) {
      // Head pulley arc (PI -> 0, clockwise)
      const u = (dist - shaftSpan) / arcLen;
      const a = Math.PI + u * Math.PI;
      bx = legCenterX + Math.cos(a) * beltR;
      by = headY + Math.sin(a) * beltR;
      tangent = a + Math.PI / 2;
      isTipping = true;
      tipFrac = u;
    } else if (dist < 2 * shaftSpan + arcLen) {
      // Descending right side
      const d = dist - shaftSpan - arcLen;
      bx = legCenterX + beltR;
      by = headY + d;
      tangent = Math.PI / 2;
    } else {
      // Boot pulley arc (0 -> PI, clockwise)
      const u = (dist - 2 * shaftSpan - arcLen) / arcLen;
      const a = u * Math.PI;
      bx = legCenterX + Math.cos(a) * beltR;
      by = bootY + Math.sin(a) * beltR;
      tangent = a + Math.PI / 2;
    }

    // Determine if this bucket is carrying wheat:
    // At p=0, only the bottom 2 buckets entering/leaving the boot have scooped wheat;
    // as p increases, all ascending buckets fill up and tip at the head pulley.
    const ascendRatio = isAscending ? dist / shaftSpan : isTipping ? 1 : 0;
    const maxLoadedRatio = clamp((p * 3.4) + 0.14, 0.14, 1.05);
    const hasGrain =
      (isAscending && ascendRatio <= maxLoadedRatio) ||
      (isTipping && p > 0.18 && tipFrac < 0.65);

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tangent + Math.PI / 2);

    // Steel bucket body protruding outward from belt
    const bw = Math.max(13, legW * 0.15);
    const bh = Math.max(11, legW * 0.12);
    ctx.fillStyle = '#53585c';
    ctx.beginPath();
    ctx.moveTo(-bw * 0.95, -bh * 0.5);
    ctx.lineTo(-2, -bh * 0.45);
    ctx.lineTo(-2, bh * 0.52);
    ctx.lineTo(-bw * 0.72, bh * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8b9196';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Heaped golden wheat inside loaded buckets
    if (hasGrain) {
      const amount = isTipping ? clamp(1 - tipFrac * 1.4, 0, 1) : 1;
      ctx.fillStyle = '#ecc25e';
      ctx.beginPath();
      ctx.moveTo(-bw * 0.9, -bh * 0.45);
      ctx.quadraticCurveTo(
        -bw * 0.45,
        -bh * (0.45 + 0.75 * amount),
        -3,
        -bh * 0.42,
      );
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // Grain splash at head pulley when tipping
  const spoutFlow = smoothstep(0.18, 0.32, p) * (1 - smoothstep(0.95, 1.0, p) * 0.55);
  if (spoutFlow > 0.02) {
    ctx.fillStyle = `rgba(235, 189, 82, ${0.85 * spoutFlow})`;
    ctx.beginPath();
    ctx.moveTo(legCenterX + beltR * 0.25, headY - beltR * 0.85);
    ctx.quadraticCurveTo(
      legCenterX + beltR * 1.15,
      headY - beltR * 0.55,
      cutLeft + cutW,
      headY + pulleyR * 0.35,
    );
    ctx.lineTo(cutLeft + cutW, headY + pulleyR * 0.8);
    ctx.quadraticCurveTo(
      legCenterX + beltR * 0.8,
      headY - beltR * 0.1,
      legCenterX + beltR * 0.1,
      headY - beltR * 0.55,
    );
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore(); // end leg cutaway clip

  // --- 4. Discharge Spout (angled chute with cutaway top so wheat stream is visible) ---
  const spoutDx = spoutEndX - spoutStartX;
  const spoutDy = spoutEndY - spoutStartY;
  const spoutLen = Math.hypot(spoutDx, spoutDy);
  const spoutAngle = Math.atan2(spoutDy, spoutDx);
  const spoutThickness = Math.max(20, legW * 0.21);

  ctx.save();
  ctx.translate(spoutStartX, spoutStartY);
  ctx.rotate(spoutAngle);

  // Spout underside casing
  ctx.fillStyle = '#535652';
  ctx.fillRect(-6, -spoutThickness * 0.5, spoutLen + 14, spoutThickness);

  // Open trough interior
  ctx.fillStyle = '#2d302d';
  ctx.fillRect(-2, -spoutThickness * 0.32, spoutLen + 6, spoutThickness * 0.64);

  // Flowing golden wheat ribbon inside the spout
  const streamReach = smoothstep(0.18, 0.38, p);
  if (streamReach > 0.01) {
    const activeLen = (spoutLen + 6) * streamReach;
    const ribbonH = spoutThickness * (0.44 * (0.45 + 0.55 * spoutFlow));
    const ribbonGrad = ctx.createLinearGradient(0, -ribbonH * 0.5, 0, ribbonH * 0.5);
    ribbonGrad.addColorStop(0, '#f4d37d');
    ribbonGrad.addColorStop(0.55, '#dfa83d');
    ribbonGrad.addColorStop(1, '#b68020');
    ctx.fillStyle = ribbonGrad;
    ctx.fillRect(-2, spoutThickness * 0.32 - ribbonH, activeLen, ribbonH);

    // Moving grain streaks along the spout
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.65)';
    ctx.lineWidth = 1.4;
    const offset = (p * 420) % 28;
    for (let sx = offset; sx < activeLen - 12; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, spoutThickness * 0.32 - ribbonH * 0.65);
      ctx.lineTo(sx + 14, spoutThickness * 0.32 - ribbonH * 0.65);
      ctx.stroke();
    }
  }

  // Spout steel rim edges & brackets
  ctx.strokeStyle = '#7c807b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -spoutThickness * 0.5);
  ctx.lineTo(spoutLen + 8, -spoutThickness * 0.5);
  ctx.moveTo(-6, spoutThickness * 0.5);
  ctx.lineTo(spoutLen + 8, spoutThickness * 0.5);
  ctx.stroke();

  ctx.restore();

  // Steel support strut under the spout
  ctx.strokeStyle = '#4e524e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(legLeft + legW, spoutStartY + 72);
  ctx.lineTo(spoutStartX + spoutDx * 0.48, spoutStartY + spoutDy * 0.48 + 10);
  ctx.stroke();

  // --- 5. Timber Stave Silo ---
  // Exterior silo cylinder
  drawTimberPlanks(siloLeft, siloWallTop, siloW, groundY - siloWallTop, true, '#73726c');

  // Conical weathered timber silo roof
  ctx.fillStyle = '#555651';
  ctx.beginPath();
  ctx.moveTo(siloLeft - 12, siloWallTop + 2);
  ctx.lineTo(siloCenterX, siloRoofPeakY);
  ctx.lineTo(siloRight + 12, siloWallTop + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3c3d39';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Roof intake hatch collar
  ctx.fillStyle = '#3e403d';
  ctx.fillRect(siloCenterX - 24, siloRoofPeakY + 12, 48, 18);

  // Exterior iron hoop bands
  ctx.fillStyle = '#3d4041';
  for (let i = 0; i <= 6; i++) {
    const hy = siloWallTop + ((groundY - siloWallTop - 10) * i) / 6;
    ctx.fillRect(siloLeft - 2, hy, siloW + 4, 3.5);
  }

  // --- 6. Silo Cutaway Interior & Filling Grain ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(innerLeft, siloInteriorTop, innerW, siloInteriorH, 4);
  ctx.clip();

  // Dark shaded interior stave wall
  const wallGrad = ctx.createLinearGradient(innerLeft, 0, innerRight, 0);
  wallGrad.addColorStop(0, '#32332f');
  wallGrad.addColorStop(0.5, '#42433e');
  wallGrad.addColorStop(1, '#2b2c28');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(innerLeft, siloInteriorTop, innerW, siloInteriorH);

  // Subtle vertical interior staves
  ctx.strokeStyle = 'rgba(20, 21, 18, 0.35)';
  ctx.lineWidth = 1;
  for (let sx = innerLeft + 18; sx < innerRight; sx += 18) {
    ctx.beginPath();
    ctx.moveTo(sx, siloInteriorTop);
    ctx.lineTo(sx, siloInteriorBottom);
    ctx.stroke();
  }

  // Etched fill level ticks along right inside edge (25%, 50%, 75%)
  ctx.strokeStyle = 'rgba(225, 232, 228, 0.28)';
  ctx.lineWidth = 1.2;
  [0.25, 0.5, 0.75].forEach((lvl) => {
    const ty = siloInteriorBottom - siloInteriorH * lvl;
    ctx.beginPath();
    ctx.moveTo(innerRight - 14, ty);
    ctx.lineTo(innerRight, ty);
    ctx.stroke();
  });

  // Falling vertical grain cascade inside silo from the roof hatch
  const grainMeanY = siloInteriorBottom - siloInteriorH * siloFill;
  // Cone peak height: pronounced while filling, flattens/levels out near the top!
  const levelOut = smoothstep(0.76, 0.99, p);
  const peakAmplitude =
    siloFill > 0.01 ? Math.min(48, siloInteriorH * 0.16) * (1 - levelOut * 0.86) * smoothstep(0, 0.12, siloFill) : 0;
  const peakY = clamp(grainMeanY - peakAmplitude * 0.65, siloInteriorTop + 6, siloInteriorBottom);
  const edgeY = clamp(grainMeanY + peakAmplitude * 0.35, siloInteriorTop + 10, siloInteriorBottom);

  const cascadeActive = smoothstep(0.24, 0.38, p) * (1 - smoothstep(0.92, 1.0, p) * 0.72);
  if (cascadeActive > 0.02) {
    const streamW = 10 + 7 * cascadeActive;
    const streamGrad = ctx.createLinearGradient(siloCenterX - streamW, 0, siloCenterX + streamW, 0);
    streamGrad.addColorStop(0, 'rgba(218, 164, 58, 0.25)');
    streamGrad.addColorStop(0.5, 'rgba(246, 212, 122, 0.96)');
    streamGrad.addColorStop(1, 'rgba(194, 138, 36, 0.25)');
    ctx.fillStyle = streamGrad;
    ctx.beginPath();
    ctx.moveTo(siloCenterX - streamW * 0.42, siloInteriorTop);
    ctx.lineTo(siloCenterX + streamW * 0.42, siloInteriorTop);
    ctx.lineTo(siloCenterX + streamW * 0.75, peakY + 6);
    ctx.lineTo(siloCenterX - streamW * 0.75, peakY + 6);
    ctx.closePath();
    ctx.fill();

    // Falling golden droplets/kernels in the cascade
    ctx.fillStyle = '#fae19a';
    for (let k = 0; k < 18; k++) {
      const ky = siloInteriorTop + (((k * 29 + p * 780) % Math.max(20, peakY - siloInteriorTop)));
      const kx = siloCenterX + Math.sin(k * 7.3 + p * 24) * (streamW * 0.45);
      ctx.fillRect(kx - 1.2, ky, 2.4, 5.5);
    }
  }

  // Filled wheat body inside silo
  if (siloFill > 0.004) {
    const grainGrad = ctx.createLinearGradient(0, peakY, 0, siloInteriorBottom);
    grainGrad.addColorStop(0, '#f0c764');
    grainGrad.addColorStop(0.28, '#dda73c');
    grainGrad.addColorStop(0.75, '#c28a26');
    grainGrad.addColorStop(1, '#9c6c18');

    ctx.fillStyle = grainGrad;
    ctx.beginPath();
    ctx.moveTo(innerLeft, siloInteriorBottom);
    ctx.lineTo(innerLeft, edgeY);
    if (levelOut < 0.95) {
      // Conical repose slope transitioning into a levelled top
      ctx.quadraticCurveTo(
        innerLeft + innerW * 0.34,
        edgeY - (edgeY - peakY) * (0.45 + 0.35 * levelOut),
        siloCenterX,
        peakY,
      );
      ctx.quadraticCurveTo(
        innerRight - innerW * 0.34,
        edgeY - (edgeY - peakY) * (0.45 + 0.35 * levelOut),
        innerRight,
        edgeY,
      );
    } else {
      ctx.quadraticCurveTo(siloCenterX, peakY, innerRight, edgeY);
    }
    ctx.lineTo(innerRight, siloInteriorBottom);
    ctx.closePath();
    ctx.fill();

    // Clip to the wheat body to scatter warm kernel highlights and horizontal settling ripples
    ctx.save();
    ctx.clip();

    // Soft bright top crest rim
    ctx.strokeStyle = 'rgba(255, 240, 192, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(innerLeft, edgeY + 1);
    ctx.quadraticCurveTo(siloCenterX, peakY + 1, innerRight, edgeY + 1);
    ctx.stroke();

    // Kernel speckles inside wheat pile
    for (let i = 0; i < kernels.length; i++) {
      const k = kernels[i];
      const kx = innerLeft + k.u * innerW;
      const ky = peakY + k.v * (siloInteriorBottom - peakY);
      ctx.fillStyle = k.tone > 0.5 ? 'rgba(255, 236, 178, 0.42)' : 'rgba(126, 82, 16, 0.35)';
      ctx.fillRect(kx, ky, k.size * 1.4, k.size * 0.8);
    }

    ctx.restore();
  }

  ctx.restore(); // end silo cutaway clip

  // Crisp timber frame border around silo cutaway
  ctx.strokeStyle = '#3d3e3a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(innerLeft, siloInteriorTop, innerW, siloInteriorH, 4);
  ctx.stroke();

  ctx.restore();
}

const state = { progress: 0 };

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => draw(state.progress),
});

window.addEventListener('resize', resize);
resize();
