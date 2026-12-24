/**
 * Cavitation Propeller Collapse.
 *
 * A deterministic 2D canvas hydrodynamic test-tunnel simulation driven by a wall-clock cycle:
 *   Stage 1 (0.0–0.95s): Clean blades at low RPM, smooth tunnel-grey water, pristine witness plate.
 *   Stage 2 (0.95–2.35s): Ramp-up forms luminous white vapour sheaths on the blades and helical tip vortices.
 *   Stage 3 (2.35–5.2s): Peak cavitation — shock-collapse flashes hammer and pit the trailing witness plate.
 *   Reset   (5.2–6.0s): Smooth spin-down before the next cycle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_SEC = 6.0; // full test-rig cycle duration in seconds
const BLADE_COUNT = 4; // number of bronze-steel propeller blades
const BUBBLE_COUNT = 220; // vapour bubbles streaming aft in the wake
const PIT_COUNT = 54; // maximum erosion pits punched into the witness plate
const FLASH_COUNT = 9; // concurrent shock-collapse flash sites on the plate
const DPR_CAP = 1.5; // device pixel ratio cap for smooth software rendering
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elRpm = document.querySelector('[data-rpm]');
const elSigma = document.querySelector('[data-sigma]');
const elRegime = document.querySelector('[data-regime]');
const elPits = document.querySelector('[data-pits]');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Deterministic PRNG for bubbles, streamlines, and plate pits.
let seed = 4109;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake a soft radial shock-flash sprite once (avoid per-frame gradient allocations).
const flashSprite = document.createElement('canvas');
flashSprite.width = 96;
flashSprite.height = 96;
{
  const fctx = flashSprite.getContext('2d');
  const g = fctx.createRadialGradient(48, 48, 2, 48, 48, 46);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.24, 'rgba(182, 240, 255, 0.85)');
  g.addColorStop(0.55, 'rgba(120, 210, 245, 0.28)');
  g.addColorStop(1, 'rgba(120, 210, 245, 0)');
  fctx.fillStyle = g;
  fctx.fillRect(0, 0, 96, 96);
}

// Pre-generate wake bubbles.
const bubbles = Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
  phase: rand(),
  blade: i % BLADE_COUNT,
  radial: 0.45 + rand() * 0.58,
  size: 1.4 + rand() * 4.4,
  wobble: rand() * Math.PI * 2,
  speed: 0.72 + rand() * 0.56,
  spread: (rand() - 0.5) * 0.42,
}));

// Pre-generate witness plate erosion pits (normalized coordinates inside plate face).
const pits = Array.from({ length: PIT_COUNT }, (_, i) => {
  // Cluster more densely near the mid-wake impact zone.
  const angle = rand() * Math.PI * 2;
  const dist = Math.pow(rand(), 0.72);
  return {
    u: 0.5 + Math.cos(angle) * dist * 0.41,
    v: 0.5 + Math.sin(angle) * dist * 0.43,
    r: 3.2 + rand() * 7.8,
    appearAt: i / PIT_COUNT,
    rimAngle: rand() * Math.PI * 2,
    depth: 0.65 + rand() * 0.35,
  };
});

// Pre-generate tunnel laminar flow streamlines.
const streams = Array.from({ length: 18 }, (_, i) => ({
  yFrac: 0.14 + (i / 17) * 0.76,
  offset: rand(),
  len: 0.08 + rand() * 0.12,
}));

// Pre-generate shock-collapse flash centers on the witness plate.
const flashes = Array.from({ length: FLASH_COUNT }, (_, i) => ({
  u: 0.22 + rand() * 0.56,
  v: 0.2 + rand() * 0.6,
  phase: i / FLASH_COUNT,
  scale: 0.7 + rand() * 0.7,
}));

let width = 1280;
let height = 720;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawTunnelBackdrop(t, speedFactor) {
  // Tunnel-grey water gradient
  const waterGrad = ctx.createLinearGradient(0, 0, 0, height);
  waterGrad.addColorStop(0, '#182129');
  waterGrad.addColorStop(0.22, '#283642');
  waterGrad.addColorStop(0.55, '#344553');
  waterGrad.addColorStop(0.84, '#24313c');
  waterGrad.addColorStop(1, '#141b22');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle overhead test-bay lighting beam into the tunnel water
  const beamGrad = ctx.createLinearGradient(width * 0.25, 0, width * 0.72, height * 0.85);
  beamGrad.addColorStop(0, 'rgba(185, 212, 228, 0.11)');
  beamGrad.addColorStop(0.5, 'rgba(160, 194, 214, 0.04)');
  beamGrad.addColorStop(1, 'rgba(16, 24, 30, 0.12)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(0, 0, width, height);

  // Hydro-tunnel structural top and bottom steel walls
  const wallH = Math.max(16, height * 0.045);
  ctx.fillStyle = '#0e141a';
  ctx.fillRect(0, 0, width, wallH);
  ctx.fillRect(0, height - wallH, width, wallH);

  ctx.strokeStyle = 'rgba(182, 206, 222, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, wallH);
  ctx.lineTo(width, wallH);
  ctx.moveTo(0, height - wallH);
  ctx.lineTo(width, height - wallH);
  ctx.stroke();

  // Calibration measurement grid on the observation window glass
  ctx.strokeStyle = 'rgba(200, 220, 232, 0.06)';
  ctx.lineWidth = 1;
  const step = Math.round(width / 16);
  ctx.beginPath();
  for (let x = step; x < width; x += step) {
    ctx.moveTo(x, wallH);
    ctx.lineTo(x, height - wallH);
  }
  ctx.stroke();

  // Laminar flow lines moving left-to-right
  ctx.strokeStyle = 'rgba(216, 234, 244, 0.14)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < streams.length; i++) {
    const s = streams[i];
    const progress = (s.offset + t * (0.28 + speedFactor * 0.55)) % 1;
    const x0 = progress * (width * 1.15) - width * 0.15;
    const x1 = x0 + s.len * width;
    const y = s.yFrac * height;
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.stroke();
}

function drawShaftAndPropeller(cx, cy, radius, spinAngle, sheathAmount) {
  // Horizontal drive shaft entering from left
  const shaftH = radius * 0.17;
  const shaftGrad = ctx.createLinearGradient(0, cy - shaftH, 0, cy + shaftH);
  shaftGrad.addColorStop(0, '#4f5d68');
  shaftGrad.addColorStop(0.35, '#9cb0be');
  shaftGrad.addColorStop(0.68, '#3d4a54');
  shaftGrad.addColorStop(1, '#1d262e');
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(0, cy - shaftH * 0.5, cx, shaftH);

  // Bearing collar on the shaft
  ctx.fillStyle = '#25313b';
  ctx.fillRect(cx - radius * 0.82, cy - shaftH * 0.92, radius * 0.22, shaftH * 1.84);
  ctx.strokeStyle = 'rgba(210, 226, 238, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cx - radius * 0.82, cy - shaftH * 0.92, radius * 0.22, shaftH * 1.84);

  // Foreshortened propeller disc (3/4 oblique view so wake streams cleanly to the right)
  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < BLADE_COUNT; i++) {
    const a = spinAngle + (i * Math.PI * 2) / BLADE_COUNT;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);

    // Blade tip in 3/4 side-oblique projection
    const tipX = cosA * radius * 0.34;
    const tipY = sinA * radius;
    const midX = cosA * radius * 0.18;
    const midY = sinA * radius * 0.56;

    // Perpendicular blade chord width
    const chord = radius * (0.24 + 0.08 * Math.abs(sinA));
    const nx = -sinA * 0.32;
    const ny = cosA * 0.28;

    const shade = 0.55 + 0.45 * cosA;
    const rCol = Math.round(148 + shade * 68);
    const gCol = Math.round(142 + shade * 64);
    const bCol = Math.round(126 + shade * 58);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(
      midX + nx * chord * 1.15,
      midY + ny * chord * 1.15,
      tipX + nx * chord * 0.45,
      tipY + ny * chord * 0.45
    );
    ctx.quadraticCurveTo(
      tipX + cosA * radius * 0.05,
      tipY + sinA * radius * 0.06,
      tipX - nx * chord * 0.55,
      tipY - ny * chord * 0.55
    );
    ctx.quadraticCurveTo(
      midX - nx * chord * 0.88,
      midY - ny * chord * 0.88,
      0,
      0
    );
    ctx.closePath();

    ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 244, 250, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Vapour bubble sheath clinging to blade leading edge & low-pressure back
    if (sheathAmount > 0.03) {
      ctx.save();
      ctx.globalAlpha = clamp01(sheathAmount * 0.92);
      ctx.beginPath();
      ctx.moveTo(midX * 0.35, midY * 0.35);
      ctx.quadraticCurveTo(
        midX + nx * chord * 1.35 + sheathAmount * 26,
        midY + ny * chord * 1.25,
        tipX + sheathAmount * 42,
        tipY + ny * chord * 0.35
      );
      ctx.quadraticCurveTo(
        tipX + sheathAmount * 22,
        tipY - ny * chord * 0.45,
        midX * 0.35,
        midY * 0.35
      );
      ctx.closePath();
      ctx.fillStyle = 'rgba(238, 248, 255, 0.82)';
      ctx.fill();

      // Bright foam rim along blade tip
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 2.2 * sheathAmount;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Conical machined spinner hub
  const hubR = radius * 0.19;
  const hubGrad = ctx.createRadialGradient(-hubR * 0.25, -hubR * 0.3, 2, 0, 0, hubR * 1.4);
  hubGrad.addColorStop(0, '#dfe9f0');
  hubGrad.addColorStop(0.5, '#7e909e');
  hubGrad.addColorStop(1, '#26323c');
  ctx.beginPath();
  ctx.moveTo(-hubR * 0.5, -hubR * 0.72);
  ctx.lineTo(hubR * 1.55, 0);
  ctx.lineTo(-hubR * 0.5, hubR * 0.72);
  ctx.closePath();
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 242, 248, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

function drawVorticesAndBubbles(cx, cy, radius, plateX, spinAngle, sheathAmount, collapseAmount, t) {
  if (sheathAmount <= 0.02) return;

  const wakeLen = Math.max(80, plateX - cx);

  // Helical white tip-vortex ribbons streaming aft from blade tips
  ctx.save();
  for (let b = 0; b < BLADE_COUNT; b++) {
    const baseAngle = spinAngle + (b * Math.PI * 2) / BLADE_COUNT;
    ctx.beginPath();
    const steps = 42;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = cx + u * wakeLen;
      const helixA = baseAngle - u * 8.2;
      const expand = 0.92 + u * 0.26;
      const y = cy + Math.sin(helixA) * radius * expand;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(235, 247, 255, ${(0.22 + sheathAmount * 0.42).toFixed(3)})`;
    ctx.lineWidth = 1.5 + sheathAmount * 4.2;
    ctx.stroke();

    // Inner bright core of tip vortex
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.18 + sheathAmount * 0.35).toFixed(3)})`;
    ctx.lineWidth = 1 + sheathAmount * 1.6;
    ctx.stroke();
  }

  // Central hub vortex core
  ctx.beginPath();
  for (let s = 0; s <= 32; s++) {
    const u = s / 32;
    const x = cx + radius * 0.25 + u * (wakeLen - radius * 0.25);
    const y = cy + Math.sin(u * 14 - t * 18) * (4 + u * 10 * sheathAmount);
    if (s === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = `rgba(220, 240, 252, ${(sheathAmount * 0.52).toFixed(3)})`;
  ctx.lineWidth = 2 + sheathAmount * 5;
  ctx.stroke();

  // Streaming vapour bubbles carried from blades to witness plate
  const activeCount = Math.floor(BUBBLE_COUNT * clamp01(sheathAmount * 1.15));
  for (let i = 0; i < activeCount; i++) {
    const p = bubbles[i];
    const u = (p.phase + t * p.speed * (0.65 + sheathAmount * 0.55)) % 1;
    const x = cx + u * wakeLen;
    const angle = spinAngle + (p.blade * Math.PI * 2) / BLADE_COUNT - u * 7.8 + p.wobble * 0.15;
    const r = radius * p.radial * (0.85 + u * 0.38);
    const y = cy + Math.sin(angle) * r + p.spread * radius * u;

    // Bubbles shrink rapidly right as they collapse near the plate
    const collapseShrink = u > 0.85 && collapseAmount > 0.2 ? 1 - (u - 0.85) * 4.2 * collapseAmount : 1;
    const br = Math.max(0.8, p.size * (0.6 + sheathAmount * 0.65) * collapseShrink);

    ctx.fillStyle = `rgba(240, 250, 255, ${(0.35 + sheathAmount * 0.52).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWitnessPlate(plateX, cy, plateW, plateH, pitProgress, collapseAmount, t) {
  const top = cy - plateH * 0.5;
  const skew = 22;

  // Mounting struts holding the trailing witness plate to the tunnel walls
  ctx.fillStyle = '#18212a';
  ctx.fillRect(plateX + plateW * 0.38, 0, 14, top + 12);
  ctx.fillRect(plateX + plateW * 0.38, top + plateH - 12, 14, height - (top + plateH));

  // Plate side thickness (left edge facing the incoming flow)
  ctx.beginPath();
  ctx.moveTo(plateX - 10, top + 6);
  ctx.lineTo(plateX, top);
  ctx.lineTo(plateX, top + plateH);
  ctx.lineTo(plateX - 10, top + plateH - 6);
  ctx.closePath();
  ctx.fillStyle = '#475764';
  ctx.fill();

  // Main angled metallic face of the witness plate
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(plateX, top);
  ctx.lineTo(plateX + plateW, top - skew);
  ctx.lineTo(plateX + plateW, top + plateH + skew);
  ctx.lineTo(plateX, top + plateH);
  ctx.closePath();

  const metalGrad = ctx.createLinearGradient(plateX, top, plateX + plateW, top + plateH);
  metalGrad.addColorStop(0, '#9eb0bc');
  metalGrad.addColorStop(0.32, '#c8d6df');
  metalGrad.addColorStop(0.65, '#7e909e');
  metalGrad.addColorStop(1, '#546472');
  ctx.fillStyle = metalGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(235, 245, 252, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Clip to plate face for brushed grain, pits, and shock rings
  ctx.clip();

  // Subtle brushed metal horizontal lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = top - skew; y < top + plateH + skew; y += 9) {
    ctx.moveTo(plateX, y);
    ctx.lineTo(plateX + plateW, y);
  }
  ctx.stroke();

  // Corner mounting bolts
  const boltOffsets = [
    [16, 18],
    [plateW - 18, 8],
    [16, plateH - 18],
    [plateW - 18, plateH - 8],
  ];
  for (let i = 0; i < boltOffsets.length; i++) {
    const bx = plateX + boltOffsets[i][0];
    const by = top + boltOffsets[i][1];
    ctx.fillStyle = '#2d3944';
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 242, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Cavitation erosion pits punched into the plate
  const visiblePits = Math.floor(pitProgress * PIT_COUNT);
  for (let i = 0; i < visiblePits; i++) {
    const pit = pits[i];
    const px = plateX + pit.u * plateW;
    const py = top - skew * pit.u + pit.v * (plateH + skew * 2 * pit.u);
    const pr = pit.r * (0.75 + 0.25 * clamp01((pitProgress - pit.appearAt) * 8));

    // Raised bright metallic impact rim
    ctx.beginPath();
    ctx.ellipse(px + 1.1, py + 1.1, pr * 1.12, pr * 1.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 242, 248, 0.55)';
    ctx.fill();

    // Deep dark pitted crater
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 0.92, pr * 1.04, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(18, 25, 32, ${(0.72 + pit.depth * 0.25).toFixed(2)})`;
    ctx.fill();

    // Inner shadow core
    ctx.beginPath();
    ctx.ellipse(px - 0.8, py - 0.8, pr * 0.45, pr * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#090e13';
    ctx.fill();
  }

  // Active shock-collapse flashes & pressure rings hammering the plate
  if (collapseAmount > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < flashes.length; i++) {
      const f = flashes[i];
      // Each flash pulses over ~1.1s so stills always catch multiple bright shock rings
      const cycle = (t * 0.95 + f.phase) % 1;
      const intensity = Math.sin(cycle * Math.PI) * collapseAmount;
      if (intensity < 0.08) continue;

      const fx = plateX + f.u * plateW;
      const fy = top - skew * f.u + f.v * (plateH + skew * 2 * f.u);
      const size = (44 + cycle * 48) * f.scale;

      ctx.globalAlpha = clamp01(intensity * 0.95);
      ctx.drawImage(flashSprite, fx - size * 0.5, fy - size * 0.5, size, size);

      // Expanding crisp shockwave ring
      ctx.strokeStyle = `rgba(195, 244, 255, ${(intensity * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.2 * (1 - cycle * 0.5);
      ctx.beginPath();
      ctx.arc(fx, fy, 6 + cycle * 34 * f.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // Crisp plate caption label underneath the plate
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.fillStyle = 'rgba(205, 224, 236, 0.72)';
  ctx.textAlign = 'center';
  ctx.fillText('WITNESS PLATE · 316L', plateX + plateW * 0.5, top + plateH + skew + 22);
}

function render(elapsedSec) {
  const t = ((elapsedSec % LOOP_SEC) + LOOP_SEC) % LOOP_SEC;

  // Stage envelopes:
  // 0.0–0.95s: Clean blades (sheath ≈ 0, collapse = 0, pits = 0)
  // 0.95–2.35s: Bubble sheath & white tip vortices (sheath → 1, collapse ramps near end)
  // 2.35–5.2s: Shock collapse & pockmarked witness plate (collapse = 1, pits → 1)
  // 5.2–6.0s: Smooth reset ramp-down
  const rampDown = 1 - smoothstep(5.25, 5.95, t);
  const sheathAmount = smoothstep(0.85, 1.55, t) * rampDown;
  const collapseAmount = smoothstep(2.15, 2.75, t) * rampDown;
  const pitProgress = smoothstep(2.35, 3.05, t) * rampDown;

  const rpm = Math.round((460 + sheathAmount * 1240 + collapseAmount * 720));
  const sigma = (2.82 - sheathAmount * 1.98 - collapseAmount * 0.52).toFixed(2);
  const pitCountNow = Math.round(pitProgress * PIT_COUNT);

  const speedFactor = 0.25 + sheathAmount * 0.5 + collapseAmount * 0.25;
  const spinAngle = elapsedSec * (4.2 + speedFactor * 9.5);

  const cx = width * 0.37;
  const cy = height * 0.59;
  const radius = Math.min(height * 0.245, width * 0.15);
  const plateW = Math.min(185, width * 0.145);
  const plateH = Math.min(330, height * 0.46);
  const plateX = width * 0.785;

  drawTunnelBackdrop(elapsedSec, speedFactor);
  drawVorticesAndBubbles(cx, cy, radius, plateX, spinAngle, sheathAmount, collapseAmount, elapsedSec);
  drawShaftAndPropeller(cx, cy, radius, spinAngle, sheathAmount);
  drawWitnessPlate(plateX, cy, plateW, plateH, pitProgress, collapseAmount, elapsedSec);

  // Update telemetry readouts
  elRpm.textContent = `${rpm.toLocaleString()} RPM`;
  elSigma.textContent = sigma;
  elPits.textContent = String(pitCountNow).padStart(2, '0');
  if (collapseAmount > 0.35) {
    elRegime.textContent = 'SHOCK COLLAPSE';
    elRegime.classList.add('alert');
  } else if (sheathAmount > 0.25) {
    elRegime.textContent = 'SHEET CAVITATION';
    elRegime.classList.add('alert');
  } else {
    elRegime.textContent = 'SUB-CAVITATING';
    elRegime.classList.remove('alert');
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reducedMotion) render(3.2);
});

// Paint first frame synchronously so the canvas is never blank.
render(reducedMotion ? 3.2 : 0.1);

if (!reducedMotion) {
  document.fonts.ready.then(() => {
    let startMs = null;
    function frame(nowMs) {
      if (startMs === null) startMs = nowMs;
      const elapsedSec = (nowMs - startMs) / 1000;
      render(elapsedSec);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
