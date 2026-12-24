/**
 * Wave Power Oscillating Water Column.
 *
 * Scroll progress drives a single ocean swell cycle entering a concrete breakwater cutaway:
 * - 0%: Swell crest reaches the submerged mouth; chamber water is low and brass turbine blades turn slowly.
 * - 50%: Chamber water surges high, compressing air upward through the duct as the turbine blurs at peak RPM.
 * - 100%: Wave trough draws the column back down, reversing airflow inward through the spinning Wells turbine.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_AMPLITUDE = 42; // vertical swell height in px at the breakwater mouth
const MAX_RPM = 1480; // peak Wells turbine speed at full exhalation
const CHAMBER_RANGE_M = [1.4, 5.8]; // [low, high] water column depth in meters
const BLADE_COUNT = 6; // symmetrical brass airfoil blades on the Wells rotor
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chamberEl = document.querySelector('[data-chamber]');
const rpmEl = document.querySelector('[data-rpm]');
const flowEl = document.querySelector('[data-flow]');
const phaseEl = document.querySelector('[data-phase]');
const fillEl = document.querySelector('[data-fill]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let width = 1280;
let height = 720;
let dpr = 1;
let currentProgress = 0;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Derive physical chamber state directly from scroll progress p in [0, 1]:
 * p = 0.0 -> crest entering mouth, chamber water low, slow blades
 * p = 0.5 -> column high, strong upward air flow, blades blurred at peak RPM
 * p = 1.0 -> trough pulling column down, strong downward reversing air flow
 */
function sampleState(p) {
  const u = clamp(p, 0, 1);
  // Water column normalized height [0..1]: low at 0, peaks at 0.5, low at 1.0
  const colNorm = Math.pow(Math.sin(u * Math.PI), 1.35);
  const chamberM = lerp(CHAMBER_RANGE_M[0], CHAMBER_RANGE_M[1], colNorm);

  // Airflow velocity signed [-1..+1]:
  // +1 = peak upward exhalation at p=0.5, -0.72 = strong downward inhalation at p=1.0, +0.12 = gentle at p=0
  let airflow;
  if (u <= 0.5) {
    airflow = lerp(0.12, 1.0, smoothstep(0.05, 0.5, u));
  } else {
    airflow = lerp(1.0, -0.78, smoothstep(0.5, 0.96, u));
  }

  // Wells turbine rotates in one direction regardless of airflow sign; RPM scales with |airflow|
  const rpm = Math.round(lerp(140, MAX_RPM, Math.abs(airflow)));

  // Accumulated rotor angle from progress
  const rotorAngle = u * Math.PI * 14;

  // Outside sea surface elevation near mouth: high crest at 0, mid-high at 0.5, deep trough at 1.0
  const swellPhase = u * Math.PI * 1.15;

  let flowLabel = 'ENTRY';
  if (u > 0.2 && u < 0.72) flowLabel = 'EXHALE ↑';
  else if (u >= 0.72) flowLabel = 'INHALE ↓';

  return { u, colNorm, chamberM, airflow, rpm, rotorAngle, swellPhase, flowLabel };
}

function drawConcreteHatch(x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(34, 42, 48, 0.24)';
  ctx.lineWidth = 1;
  const step = 14;
  for (let d = -h; d < w + h; d += step) {
    ctx.beginPath();
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrow(x, y, len, dir, alpha, color) {
  if (alpha < 0.04) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const y1 = y + (dir > 0 ? len * 0.5 : -len * 0.5);
  const y2 = y + (dir > 0 ? -len * 0.5 : len * 0.5);
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.stroke();

  const head = 8.5;
  ctx.beginPath();
  ctx.moveTo(x, y2);
  ctx.lineTo(x - head * 0.72, y2 + dir * head);
  ctx.lineTo(x + head * 0.72, y2 + dir * head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWellsTurbine(cx, cy, radius, angle, speedNorm) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass housing ring
  const housingGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  housingGrad.addColorStop(0, '#f0d084');
  housingGrad.addColorStop(0.45, '#b88b37');
  housingGrad.addColorStop(1, '#5e4317');
  ctx.fillStyle = '#1d2730';
  ctx.beginPath();
  ctx.arc(0, 0, radius + 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = housingGrad;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
  ctx.stroke();

  // Inner recessed casing
  ctx.fillStyle = '#121b22';
  ctx.beginPath();
  ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
  ctx.fill();

  // Motion blur sweep disc when spinning fast
  const blurStrength = reduced ? 0 : smoothstep(0.28, 0.95, speedNorm);
  if (blurStrength > 0.02) {
    const sweepCount = 14;
    for (let s = 0; s < sweepCount; s++) {
      const a = angle - s * (0.065 + blurStrength * 0.09);
      const fade = (1 - s / sweepCount) * blurStrength * 0.24;
      for (let b = 0; b < BLADE_COUNT; b++) {
        const ba = a + (b * Math.PI * 2) / BLADE_COUNT;
        ctx.save();
        ctx.rotate(ba);
        ctx.fillStyle = `rgba(232, 190, 96, ${fade.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(8, -5);
        ctx.quadraticCurveTo(radius * 0.56, -8.5, radius - 3, -2.5);
        ctx.lineTo(radius - 3, 2.5);
        ctx.quadraticCurveTo(radius * 0.56, 8.5, 8, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Concentric golden blur ring
    const ringGrad = ctx.createRadialGradient(0, 0, radius * 0.24, 0, 0, radius);
    ringGrad.addColorStop(0, `rgba(244, 214, 138, ${(blurStrength * 0.06).toFixed(3)})`);
    ringGrad.addColorStop(0.55, `rgba(222, 175, 78, ${(blurStrength * 0.26).toFixed(3)})`);
    ringGrad.addColorStop(0.92, `rgba(245, 215, 140, ${(blurStrength * 0.34).toFixed(3)})`);
    ringGrad.addColorStop(1, 'rgba(212, 168, 79, 0)');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp brass airfoil blades (slightly softened when at peak blur)
  const bladeAlpha = lerp(1, 0.48, blurStrength);
  ctx.save();
  ctx.globalAlpha = bladeAlpha;
  for (let b = 0; b < BLADE_COUNT; b++) {
    const ba = angle + (b * Math.PI * 2) / BLADE_COUNT;
    ctx.save();
    ctx.rotate(ba);
    const bladeGrad = ctx.createLinearGradient(0, -7, radius, 7);
    bladeGrad.addColorStop(0, '#8d6622');
    bladeGrad.addColorStop(0.45, '#e7c16c');
    bladeGrad.addColorStop(0.85, '#f6de9d');
    bladeGrad.addColorStop(1, '#a67b2c');
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(9, -3.5);
    ctx.quadraticCurveTo(radius * 0.55, -7.2, radius - 2, -2);
    ctx.lineTo(radius - 2, 2);
    ctx.quadraticCurveTo(radius * 0.55, 7.2, 9, 3.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(65, 44, 12, 0.55)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Machined brass center hub
  const hubGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 12);
  hubGrad.addColorStop(0, '#fae6ad');
  hubGrad.addColorStop(0.55, '#c7993f');
  hubGrad.addColorStop(1, '#5a3f15');
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2a0d';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Center bolt
  ctx.fillStyle = '#3b290e';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Rivets on brass casing
  ctx.fillStyle = '#3d2a0d';
  for (let i = 0; i < 8; i++) {
    const ra = (i * Math.PI * 2) / 8 + Math.PI / 8;
    ctx.beginPath();
    ctx.arc(Math.cos(ra) * (radius + 6), Math.sin(ra) * (radius + 6), 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function draw(progress) {
  currentProgress = clamp(progress, 0, 1);
  const s = sampleState(currentProgress);

  // Sync DOM readouts directly from drawing state
  chamberEl.textContent = `${s.chamberM.toFixed(1)} m`;
  rpmEl.textContent = String(s.rpm).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  flowEl.textContent = s.flowLabel;
  phaseEl.textContent = `${String(Math.round(s.u * 100)).padStart(2, '0')}%`;
  fillEl.style.transform = `scaleX(${s.u})`;

  ctx.save();
  ctx.scale(dpr, dpr);

  // --- 1. Overcast coastal slate sky ---
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#141f28');
  skyGrad.addColorStop(0.56, '#1f313e');
  skyGrad.addColorStop(1, '#101a22');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizon haze band
  const horizonY = height * 0.64;
  const hazeGrad = ctx.createLinearGradient(0, horizonY - 120, 0, horizonY + 30);
  hazeGrad.addColorStop(0, 'rgba(130, 165, 184, 0)');
  hazeGrad.addColorStop(0.75, 'rgba(130, 165, 184, 0.08)');
  hazeGrad.addColorStop(1, 'rgba(130, 165, 184, 0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, horizonY - 120, width, 150);

  // --- 2. Geometry for the breakwater cutaway (about 2/3 of frame high) ---
  const chamberH = height * 0.68; // ~490px at 720p
  const chamberBottom = height * 0.88;
  const chamberTop = chamberBottom - chamberH; // ~0.20 * height

  const chamberLeft = width * 0.51;
  const chamberRight = width * 0.80;
  const chamberW = chamberRight - chamberLeft;
  const wallT = Math.max(24, width * 0.025);

  const mouthTop = chamberBottom - chamberH * 0.30; // submerged front lip bottom
  const ductCenterX = (chamberLeft + chamberRight) * 0.5;
  const ductW = chamberW * 0.34;
  const ductTopY = chamberTop - height * 0.085;
  const turbineY = ductTopY + height * 0.048;
  const turbineR = Math.min(ductW * 0.44, height * 0.072);

  // --- 3. Open slate sea on the left + entering the submerged mouth ---
  const seaBaseY = chamberBottom - chamberH * 0.40;
  const waveAmp = WAVE_AMPLITUDE * (height / 720);

  // Compute sea surface y(x) for x in [0, chamberLeft + 24]
  function seaYAt(x) {
    // Swell moves right toward the breakwater mouth as scroll progresses
    const nx = x / chamberLeft;
    // At p=0, crest is right at mouth (nx ≈ 0.86); at p=0.5, sea is mid-falling; at p=1, deep trough at mouth
    const phase = nx * Math.PI * 1.9 - s.u * Math.PI * 1.35 - Math.PI * 1.15;
    const primary = Math.cos(phase) * waveAmp;
    const secondary = Math.sin(phase * 2.1 + 0.6) * waveAmp * 0.16;
    return seaBaseY - primary - secondary;
  }

  // Deep sea body
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, seaYAt(0));
  for (let x = 0; x <= chamberLeft + 8; x += 8) {
    ctx.lineTo(x, seaYAt(x));
  }
  ctx.lineTo(chamberLeft + 8, height);
  ctx.closePath();
  const seaGrad = ctx.createLinearGradient(0, seaBaseY - waveAmp, 0, height);
  seaGrad.addColorStop(0, '#33596d');
  seaGrad.addColorStop(0.35, '#224052');
  seaGrad.addColorStop(1, '#12242f');
  ctx.fillStyle = seaGrad;
  ctx.fill();

  // Sea surface foam crest line
  ctx.beginPath();
  for (let x = 0; x <= chamberLeft + 2; x += 6) {
    const y = seaYAt(x);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(218, 234, 242, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Subtle subsurface swell striations
  ctx.strokeStyle = 'rgba(180, 214, 230, 0.12)';
  ctx.lineWidth = 1.2;
  for (let row = 1; row <= 3; row++) {
    ctx.beginPath();
    for (let x = 0; x <= chamberLeft - 4; x += 10) {
      const y = seaYAt(x) + row * 24 + Math.sin(x * 0.02 + row) * 3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // --- 4. Chamber interior cavity & water column ---
  const innerLeft = chamberLeft + wallT;
  const innerRight = chamberRight - wallT;
  const innerW = innerRight - innerLeft;
  const innerTop = chamberTop + wallT * 1.15;
  const innerBottom = chamberBottom - wallT * 0.9;

  // Dark air plenum interior
  const plenumGrad = ctx.createLinearGradient(innerLeft, innerTop, innerRight, innerBottom);
  plenumGrad.addColorStop(0, '#10181f');
  plenumGrad.addColorStop(1, '#18242e');
  ctx.fillStyle = plenumGrad;
  ctx.fillRect(innerLeft, innerTop, innerW, innerBottom - innerTop);

  // Air duct cavity
  ctx.fillStyle = '#0e161c';
  ctx.fillRect(ductCenterX - ductW * 0.5, ductTopY, ductW, innerTop - ductTopY + 4);

  // Water column height inside chamber
  const colLowY = innerBottom - (innerBottom - innerTop) * 0.24;
  const colHighY = innerTop + (innerBottom - innerTop) * 0.16;
  const waterY = lerp(colLowY, colHighY, s.colNorm);

  // Submerged water channel under front lip connecting sea to chamber
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, innerBottom);
  waterGrad.addColorStop(0, '#3e6e84');
  waterGrad.addColorStop(0.28, '#284e63');
  waterGrad.addColorStop(1, '#142a38');

  ctx.save();
  ctx.beginPath();
  ctx.rect(chamberLeft - 4, innerTop, innerRight - chamberLeft + 4, innerBottom - innerTop);
  ctx.clip();

  ctx.beginPath();
  ctx.moveTo(chamberLeft - 4, innerBottom);
  ctx.lineTo(chamberLeft - 4, Math.max(mouthTop + 2, seaYAt(chamberLeft)));
  ctx.lineTo(innerLeft, mouthTop + 6);
  ctx.lineTo(innerLeft, waterY);
  // Meniscus ripple inside chamber
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = innerLeft + t * innerW;
    const ripple =
      Math.sin(t * Math.PI * 3 + s.u * 10) * (2.5 + s.colNorm * 4.5) -
      Math.sin(t * Math.PI) * (s.airflow * 5);
    ctx.lineTo(x, waterY + ripple);
  }
  ctx.lineTo(innerRight, innerBottom);
  ctx.closePath();
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Bright frothy meniscus surface
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = innerLeft + t * innerW;
    const ripple =
      Math.sin(t * Math.PI * 3 + s.u * 10) * (2.5 + s.colNorm * 4.5) -
      Math.sin(t * Math.PI) * (s.airflow * 5);
    if (i === 0) ctx.moveTo(x, waterY + ripple);
    else ctx.lineTo(x, waterY + ripple);
  }
  ctx.strokeStyle = 'rgba(222, 240, 248, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Rising/swirling bubbles in the water column
  const bubbleCount = 16;
  ctx.fillStyle = 'rgba(216, 238, 248, 0.28)';
  for (let i = 0; i < bubbleCount; i++) {
    const seed = (i * 73.13) % 1;
    const bx = innerLeft + 18 + seed * (innerW - 36);
    const by = lerp(waterY + 14, innerBottom - 14, ((i * 0.29 + s.u * 1.4) % 1));
    const br = 1.8 + (i % 4) * 1.1;
    if (by > waterY + 8) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // --- 5. Graduated depth scale inside right chamber wall ---
  ctx.save();
  ctx.strokeStyle = 'rgba(216, 232, 240, 0.32)';
  ctx.fillStyle = 'rgba(200, 218, 228, 0.58)';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let m = 1; m <= 6; m++) {
    const mt = (m - 1) / 5;
    const gy = lerp(colLowY + 16, colHighY - 8, mt);
    ctx.beginPath();
    ctx.moveTo(innerRight - 10, gy);
    ctx.lineTo(innerRight - 2, gy);
    ctx.stroke();
    if (m % 2 === 0 || m === 1) {
      ctx.fillText(`${m}m`, innerRight - 14, gy);
    }
  }
  ctx.restore();

  // --- 6. Air pressure glow & directional arrows inside plenum and duct ---
  const flowMag = Math.abs(s.airflow);
  const flowDir = s.airflow >= 0 ? 1 : -1; // +1 up, -1 down
  const airColor = flowDir > 0 ? '#d6f2f7' : '#f2c87d';

  // Soft air compression tint in plenum
  const airSpaceH = Math.max(24, waterY - innerTop);
  const airTint = ctx.createLinearGradient(0, innerTop, 0, waterY);
  if (flowDir > 0) {
    airTint.addColorStop(0, `rgba(180, 232, 245, ${(flowMag * 0.22).toFixed(3)})`);
    airTint.addColorStop(1, `rgba(180, 232, 245, ${(flowMag * 0.04).toFixed(3)})`);
  } else {
    airTint.addColorStop(0, `rgba(236, 192, 108, ${(flowMag * 0.20).toFixed(3)})`);
    airTint.addColorStop(1, `rgba(236, 192, 108, ${(flowMag * 0.03).toFixed(3)})`);
  }
  ctx.fillStyle = airTint;
  ctx.fillRect(innerLeft, innerTop, innerW, airSpaceH);

  // Plenum streamline arrows converging toward or diverging from the duct
  const arrowAlpha = clamp(flowMag * 1.1, 0.16, 0.95);
  const plenumMidY = innerTop + airSpaceH * 0.52;
  if (airSpaceH > 58) {
    drawArrow(ductCenterX - innerW * 0.24, plenumMidY, Math.min(44, airSpaceH * 0.42), flowDir, arrowAlpha * 0.8, airColor);
    drawArrow(ductCenterX, plenumMidY, Math.min(54, airSpaceH * 0.5), flowDir, arrowAlpha, airColor);
    drawArrow(ductCenterX + innerW * 0.24, plenumMidY, Math.min(44, airSpaceH * 0.42), flowDir, arrowAlpha * 0.8, airColor);
  } else {
    // High water column: compact bold horizontal compression arrows funneling into duct
    drawArrow(ductCenterX, innerTop + airSpaceH * 0.5, Math.max(22, airSpaceH * 0.65), flowDir, arrowAlpha, airColor);
  }

  // Duct throat arrows (below and above turbine)
  drawArrow(ductCenterX, innerTop - (innerTop - (turbineY + turbineR)) * 0.5, 28, flowDir, arrowAlpha, airColor);
  drawArrow(ductCenterX - 24, ductTopY - 24, 30, flowDir, arrowAlpha * 0.88, airColor);
  drawArrow(ductCenterX, ductTopY - 30, 38, flowDir, arrowAlpha, airColor);
  drawArrow(ductCenterX + 24, ductTopY - 24, 30, flowDir, arrowAlpha * 0.88, airColor);

  // --- 7. Concrete breakwater caisson cutaway walls ---
  const concreteGrad = ctx.createLinearGradient(chamberLeft, chamberTop, chamberRight + 90, chamberBottom);
  concreteGrad.addColorStop(0, '#9aa1a6');
  concreteGrad.addColorStop(0.5, '#7a8288');
  concreteGrad.addColorStop(1, '#586066');

  ctx.fillStyle = concreteGrad;
  ctx.strokeStyle = '#363d42';
  ctx.lineWidth = 2;

  // Front submerged lip wall (stops at mouthTop so swells enter below)
  ctx.beginPath();
  ctx.rect(chamberLeft, chamberTop, wallT, mouthTop - chamberTop);
  ctx.fill();
  ctx.stroke();
  drawConcreteHatch(chamberLeft, chamberTop, wallT, mouthTop - chamberTop);

  // Top roof slab left of duct
  const ductLeft = ductCenterX - ductW * 0.5;
  const ductRight = ductCenterX + ductW * 0.5;
  ctx.beginPath();
  ctx.rect(chamberLeft, chamberTop, ductLeft - chamberLeft, wallT * 1.15);
  ctx.fill();
  ctx.stroke();
  drawConcreteHatch(chamberLeft, chamberTop, ductLeft - chamberLeft, wallT * 1.15);

  // Top roof slab right of duct
  ctx.beginPath();
  ctx.rect(ductRight, chamberTop, chamberRight - ductRight, wallT * 1.15);
  ctx.fill();
  ctx.stroke();
  drawConcreteHatch(ductRight, chamberTop, chamberRight - ductRight, wallT * 1.15);

  // Rear concrete breakwater buttress & back wall
  const rearOuterX = Math.min(width * 0.94, chamberRight + width * 0.11);
  ctx.beginPath();
  ctx.moveTo(innerRight, chamberTop);
  ctx.lineTo(chamberRight + 22, chamberTop);
  ctx.lineTo(rearOuterX, chamberBottom);
  ctx.lineTo(innerRight, chamberBottom);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawConcreteHatch(innerRight, chamberTop, rearOuterX - innerRight, chamberBottom - chamberTop);

  // Concrete base slab / seabed foundation
  ctx.beginPath();
  ctx.rect(chamberLeft - 24, innerBottom, rearOuterX - chamberLeft + 34, chamberBottom - innerBottom + 16);
  ctx.fill();
  ctx.stroke();
  drawConcreteHatch(chamberLeft - 24, innerBottom, rearOuterX - chamberLeft + 34, chamberBottom - innerBottom + 16);

  // Seabed stone/rubble berm under breakwater
  ctx.fillStyle = '#2a333a';
  ctx.beginPath();
  ctx.moveTo(0, chamberBottom + 16);
  ctx.lineTo(chamberLeft - 48, chamberBottom + 12);
  ctx.lineTo(chamberLeft - 20, chamberBottom + 4);
  ctx.lineTo(width, chamberBottom + 4);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Concrete duct collar walls
  const collarT = 13;
  ctx.fillStyle = '#8b9297';
  ctx.fillRect(ductLeft - collarT, ductTopY, collarT, chamberTop - ductTopY + 2);
  ctx.strokeRect(ductLeft - collarT, ductTopY, collarT, chamberTop - ductTopY + 2);
  ctx.fillRect(ductRight, ductTopY, collarT, chamberTop - ductTopY + 2);
  ctx.strokeRect(ductRight, ductTopY, collarT, chamberTop - ductTopY + 2);

  // Brass exhaust lip flanges
  ctx.fillStyle = '#c89b44';
  ctx.fillRect(ductLeft - collarT - 4, ductTopY - 4, collarT + 6, 6);
  ctx.fillRect(ductRight - 2, ductTopY - 4, collarT + 6, 6);

  // --- 8. Brass Wells Turbine ---
  drawWellsTurbine(ductCenterX, turbineY, turbineR, s.rotorAngle, Math.abs(s.airflow));

  // --- 9. Clean architectural callout labels (placed strictly outside art overlaps) ---
  ctx.save();
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = '#a7b8c4';
  ctx.letterSpacing = '0.14em';

  // Turbine callout to the right of the brass collar
  const calloutX = ductRight + collarT + 18;
  ctx.strokeStyle = 'rgba(212, 168, 79, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ductRight + collarT + 2, turbineY);
  ctx.lineTo(calloutX - 6, turbineY);
  ctx.stroke();
  ctx.fillStyle = '#ecc877';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WELLS TURBINE', calloutX, turbineY - 7);
  ctx.fillStyle = '#9db1be';
  ctx.fillText(`${s.rpm} RPM`, calloutX, turbineY + 8);

  // Submerged mouth label at left of lip
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c5d6e0';
  ctx.fillText('CHAMBER MOUTH', chamberLeft - 14, mouthTop + 18);
  ctx.strokeStyle = 'rgba(197, 214, 224, 0.45)';
  ctx.beginPath();
  ctx.moveTo(chamberLeft - 10, mouthTop + 18);
  ctx.lineTo(chamberLeft + 10, mouthTop + 18);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(currentProgress);
}

resize();
window.addEventListener('resize', resize);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});
