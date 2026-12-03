/**
 * Electric Jacob's Ladder.
 *
 * Rising high-voltage plasma arcs climb between two angled metallic electrodes driven by
 * thermal buoyancy, branching into crackling fractal lightning filaments with electrode
 * contact glows, snapping at the top horns and re-igniting brightly at the narrow base.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLIMB_SECONDS = 2.55; // seconds for a plasma arc to climb from base ignition to top break
const ARC_SEGMENTS = 34; // polyline resolution of each rising plasma bolt
const CRACKLE_HZ = 22; // plasma filament jitter refresh rate in Hz
const ARCH_BUOYANCY = 56; // upward convective bow of the rising plasma arc in pixels
const SPARK_COUNT = 22; // rising ionized sparks floating above the plasma arc
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const kvEl = document.querySelector('[data-kv]');
const climbEl = document.querySelector('[data-climb]');
const gapEl = document.querySelector('[data-gap]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered plasma halo sprites (zero per-frame gradient allocations).
function makeGlowSprite(size, inner, mid, outer) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const c = size * 0.5;
  const grad = g.createRadialGradient(c, c, 1, c, c, c);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(0.65, outer);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

const arcGlow = makeGlowSprite(
  160,
  'rgba(240, 250, 255, 0.92)',
  'rgba(104, 198, 255, 0.45)',
  'rgba(118, 72, 255, 0.14)'
);
const contactGlow = makeGlowSprite(
  84,
  'rgba(255, 255, 255, 1)',
  'rgba(128, 218, 255, 0.65)',
  'rgba(120, 80, 255, 0.18)'
);

// Deterministic fast hash for crackle geometry without per-frame heap allocations.
function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const boltX = new Float32Array(ARC_SEGMENTS + 1);
const boltY = new Float32Array(ARC_SEGMENTS + 1);
const subX = new Float32Array(ARC_SEGMENTS + 1);
const subY = new Float32Array(ARC_SEGMENTS + 1);

let width = 1;
let height = 1;
let cx = 0;
let baseTopY = 0;
let rodBottomY = 0;
let rodTopY = 0;
let gapBottom = 26;
let gapTop = 210;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  cx = side ? width * 0.66 : width * 0.5;
  baseTopY = height * 0.83;
  rodBottomY = height * 0.72;
  rodTopY = height * 0.14;
  const spanScale = Math.min(width * (side ? 0.28 : 0.42), height * 0.34);
  gapBottom = Math.max(22, spanScale * 0.14);
  gapTop = Math.max(130, spanScale * 0.96);
}

// Compute x-coordinates of left and right angled electrodes at climb fraction h in [0, 1].
function electrodeHalfGap(h) {
  // Subtle curved flare near top horns like classic laboratory Jacob's ladders.
  const flare = Math.pow(h, 1.22);
  return (gapBottom + (gapTop - gapBottom) * flare) * 0.5;
}

function drawElectrodeRod(sideSign, arcY, arcIntensity) {
  const steps = 28;
  // Build electrode path from insulator base up to top horn.
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const h = i / steps;
    const y = rodBottomY - h * (rodBottomY - rodTopY);
    const x = cx + sideSign * electrodeHalfGap(h);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  // Outer dark metallic shadow.
  ctx.strokeStyle = '#242c3b';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Brushed tungsten-copper core.
  ctx.strokeStyle = '#7e8ba1';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Crisp metallic specular highlight along inner face.
  ctx.strokeStyle = '#c9d4e6';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Local ionized blue reflection along the electrode near the active plasma contact height.
  if (arcIntensity > 0.05) {
    const h0 = Math.max(0, Math.min(1, (rodBottomY - arcY) / (rodBottomY - rodTopY)));
    const hMin = Math.max(0, h0 - 0.16);
    const hMax = Math.min(1, h0 + 0.16);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(116, 214, 255, ${(arcIntensity * 0.72).toFixed(3)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const h = hMin + (i / 10) * (hMax - hMin);
      const y = rodBottomY - h * (rodBottomY - rodTopY);
      const x = cx + sideSign * electrodeHalfGap(h);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Polished copper ball terminal at top horn tip.
  const tipX = cx + sideSign * electrodeHalfGap(1);
  ctx.fillStyle = '#c8834b';
  ctx.beginPath();
  ctx.arc(tipX, rodTopY, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5cfa6';
  ctx.beginPath();
  ctx.arc(tipX - 1.8, rodTopY - 1.8, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawInsulatorsAndBase() {
  const baseW = gapTop * 1.48;
  const baseH = height - baseTopY;

  // Heavy anodized iron transformer plinth.
  ctx.fillStyle = '#111622';
  ctx.beginPath();
  ctx.roundRect(cx - baseW * 0.5, baseTopY, baseW, baseH + 14, [10, 10, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 174, 214, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Top metallic bevel + copper bus terminals.
  ctx.fillStyle = 'rgba(200, 220, 255, 0.08)';
  ctx.fillRect(cx - baseW * 0.46, baseTopY + 2, baseW * 0.92, 3);

  // Ceramic ribbed porcelain insulators holding each electrode upright.
  const insH = baseTopY - rodBottomY;
  for (const sign of [-1, 1]) {
    const ix = cx + sign * (gapBottom * 0.5 + 4);
    // Copper lower rod connecting insulator to ignition throat.
    ctx.strokeStyle = '#b47442';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(ix, baseTopY);
    ctx.lineTo(cx + sign * gapBottom * 0.5, rodBottomY);
    ctx.stroke();

    // Ribbed porcelain rings.
    const ribs = 4;
    for (let r = 0; r < ribs; r++) {
      const ry = baseTopY - 10 - (r / ribs) * (insH - 18);
      const rw = 26 - r * 1.8;
      ctx.fillStyle = '#2d3748';
      ctx.beginPath();
      ctx.roundRect(ix - rw * 0.5, ry - 4.5, rw, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(196, 218, 250, 0.22)';
      ctx.fillRect(ix - rw * 0.36, ry - 3, rw * 0.72, 2);
    }
  }

  // Subtle warning stencil rule on transformer housing.
  ctx.fillStyle = 'rgba(130, 165, 215, 0.35)';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HV TRANSFORMER · 28,000 V · 60 HZ', cx, baseTopY + 28);
}

function drawPlasmaArc(climb, intensity, tickSeed) {
  const yBase = rodBottomY - climb * (rodBottomY - rodTopY);
  const half = electrodeHalfGap(climb);
  const lx = cx - half;
  const rx = cx + half;
  const span = half * 2;
  const arch = (14 + climb * ARCH_BUOYANCY) * (0.85 + 0.3 * hash1(tickSeed * 3.1));
  const jagAmp = (5 + climb * 26) * (0.75 + 0.5 * hash1(tickSeed * 7.3));

  for (let i = 0; i <= ARC_SEGMENTS; i++) {
    const u = i / ARC_SEGMENTS;
    const env = Math.sin(u * Math.PI);
    const x = lx + u * span;
    // Multi-frequency fractal crackle + upward thermal buoyancy arch.
    const n1 = (hash1(tickSeed * 41 + i * 1.7) - 0.5) * 2;
    const n2 = Math.sin(u * Math.PI * 5 + tickSeed * 1.9) * 0.55;
    const n3 = Math.cos(u * Math.PI * 11 - tickSeed * 2.7) * 0.28;
    const y = yBase - env * arch + env * jagAmp * (n1 * 0.55 + n2 + n3);
    boltX[i] = x;
    boltY[i] = y;

    // Secondary ionized corona filament weaving closely around the main plasma bolt.
    const m1 = (hash1(tickSeed * 73 + i * 2.3 + 9) - 0.5) * 2;
    subX[i] = x + env * m1 * 7;
    subY[i] = y - env * (6 + climb * 16) + env * m1 * jagAmp * 0.72;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ambient ionized air glow enveloping the climbing arc.
  const midY = yBase - arch * 0.65;
  const haloW = Math.max(140, span * 1.65);
  const haloH = Math.max(110, 120 + climb * 90);
  ctx.globalAlpha = 0.68 * intensity;
  ctx.drawImage(arcGlow, cx - haloW * 0.5, midY - haloH * 0.5, haloW, haloH);

  // Secondary faint violet plasma filament.
  ctx.beginPath();
  ctx.moveTo(subX[0], subY[0]);
  for (let i = 1; i <= ARC_SEGMENTS; i++) ctx.lineTo(subX[i], subY[i]);
  ctx.strokeStyle = `rgba(148, 102, 255, ${(0.38 * intensity).toFixed(3)})`;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.strokeStyle = `rgba(216, 238, 255, ${(0.45 * intensity).toFixed(3)})`;
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Main plasma arc: 3 layered passes (violet aura -> cyan sheath -> white-hot core).
  ctx.beginPath();
  ctx.moveTo(boltX[0], boltY[0]);
  for (let i = 1; i <= ARC_SEGMENTS; i++) ctx.lineTo(boltX[i], boltY[i]);

  ctx.strokeStyle = `rgba(116, 76, 255, ${(0.28 * intensity).toFixed(3)})`;
  ctx.lineWidth = 16;
  ctx.stroke();

  ctx.strokeStyle = `rgba(88, 204, 255, ${(0.76 * intensity).toFixed(3)})`;
  ctx.lineWidth = 5.4;
  ctx.stroke();

  ctx.strokeStyle = `rgba(250, 253, 255, ${(0.98 * intensity).toFixed(3)})`;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Branching upward corona forks on taller arcs.
  if (climb > 0.25) {
    const forkCount = 2;
    for (let f = 0; f < forkCount; f++) {
      const idx = Math.floor(ARC_SEGMENTS * (0.3 + f * 0.38));
      let fx = boltX[idx];
      let fy = boltY[idx];
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      for (let s = 1; s <= 5; s++) {
        fx += (hash1(tickSeed * 19 + f * 13 + s * 5) - 0.5) * 28;
        fy -= 8 + hash1(tickSeed * 29 + f * 17 + s * 3) * 14;
        ctx.lineTo(fx, fy);
      }
      ctx.strokeStyle = `rgba(115, 206, 255, ${(0.42 * intensity).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Intense white-blue contact blooms where the plasma bites each electrode.
  ctx.globalAlpha = 0.95 * intensity;
  ctx.drawImage(contactGlow, lx - 36, yBase - 36, 72, 72);
  ctx.drawImage(contactGlow, rx - 36, yBase - 36, 72, 72);

  // Rising ionized sparks drifting upward in the thermal plume.
  ctx.fillStyle = '#c8ecff';
  for (let i = 0; i < SPARK_COUNT; i++) {
    const u = hash1(i * 11.7 + tickSeed * 0.15);
    const sx = lx + u * span + (hash1(i * 5.3 + tickSeed) - 0.5) * 24;
    const rise = ((tickSeed * 0.08 + hash1(i * 3.1)) % 1) * (42 + climb * 74);
    const sy = yBase - Math.sin(u * Math.PI) * arch - rise;
    const sa = (1 - rise / 120) * 0.72 * intensity;
    if (sa <= 0.04) continue;
    ctx.globalAlpha = sa;
    ctx.fillRect(sx - 1, sy - 1, 2.2, 2.2);
  }

  ctx.restore();
}

function render(now) {
  const t = now + 0.55;
  const rawPhase = (t / CLIMB_SECONDS) % 1;
  // Slightly accelerated thermal rise as the ionized column heats up.
  const climb = Math.pow(rawPhase, 0.92);
  const tick = Math.floor(t * CRACKLE_HZ);

  // Main arc snaps gracefully near top (0.88..1.0) while fresh breakdown ignites at base!
  const mainIntensity = rawPhase > 0.88 ? Math.max(0, (1 - rawPhase) / 0.12) : 1;
  const baseReignite = rawPhase > 0.84 ? (rawPhase - 0.84) / 0.16 : 0;

  const currentGapMm = Math.round(electrodeHalfGap(climb) * 2 * 0.95);
  const voltage = 24.5 + climb * 7.2 + (hash1(tick) - 0.5) * 0.6;
  kvEl.textContent = `${voltage.toFixed(1)} kV`;
  climbEl.textContent = `${String(Math.round(climb * 100)).padStart(2, '0')}%`;
  gapEl.textContent = `${String(currentGapMm).padStart(3, '0')} mm`;

  // Dark high-voltage laboratory background with subtle vertical chamber vignette.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#06080e';
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal voltage-height calibration marks behind the electrodes.
  ctx.strokeStyle = 'rgba(130, 166, 224, 0.085)';
  ctx.lineWidth = 1;
  for (let m = 0; m <= 6; m++) {
    const my = rodBottomY - (m / 6) * (rodBottomY - rodTopY);
    const mh = electrodeHalfGap(m / 6) + 26;
    ctx.beginPath();
    ctx.moveTo(cx - mh - 18, my);
    ctx.lineTo(cx - mh, my);
    ctx.moveTo(cx + mh, my);
    ctx.lineTo(cx + mh + 18, my);
    ctx.stroke();
  }

  // Insulators, heavy transformer plinth, and angled metallic electrodes.
  const activeY = rodBottomY - climb * (rodBottomY - rodTopY);
  drawInsulatorsAndBase();
  drawElectrodeRod(-1, activeY, mainIntensity);
  drawElectrodeRod(1, activeY, mainIntensity);

  // Primary climbing plasma arc.
  if (mainIntensity > 0.03) {
    drawPlasmaArc(climb, mainIntensity, tick);
  }

  // Fresh high-voltage breakdown spark re-igniting at the narrow bottom throat.
  if (baseReignite > 0.02) {
    drawPlasmaArc(0.02 + baseReignite * 0.08, Math.min(1, baseReignite * 1.4), tick + 97);
  }
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
