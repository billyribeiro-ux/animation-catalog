/**
 * Wafer Stepper Die Exposure.
 *
 * Scroll steps a DUV reticle lens across a 300 mm silver-lilac silicon wafer:
 * - 0%: Blank wafer with the stepper lens aligned over its first die.
 * - 50%: A sweeping crescent of printed microcircuit dies lit by a vivid violet flash in the middle.
 * - 100%: Every die stepped and printed, shimmering with diffraction iridescence across the wafer.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DIE_GRID = 7; // 7x7 lattice trimmed to circular wafer (37 valid dies)
const WAFER_WIDTH_RATIO = 0.64; // wafer width ~two thirds of the viewport
const TILT_ASPECT = 0.56; // perspective ellipse aspect ratio on the vacuum chuck
const FLASH_INTENSITY = 1.0; // peak violet exposure beam brightness
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fieldEl = document.querySelector('[data-field]');
const printedEl = document.querySelector('[data-printed]');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-pct]');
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

// Build the circular set of valid dies in wafer-normalized coordinates [-1..1]
// Ordered in a sweeping crescent wave so that at 50% scroll the printed dies form a clean crescent
// with the active exposed die centered in the wafer.
const dies = [];
const half = (DIE_GRID - 1) / 2;
const cellStep = 0.245;

for (let r = 0; r < DIE_GRID; r++) {
  for (let c = 0; c < DIE_GRID; c++) {
    const nx = (c - half) * cellStep;
    const ny = (r - half) * cellStep;
    const dist = Math.hypot(nx, ny);
    if (dist <= 0.80) {
      // Sweep key creates a crescent progression from upper-left arc toward center, then lower-right
      const sweepScore = nx * 0.78 + ny * 0.52 + (dist * dist) * 0.18;
      dies.push({ r, c, nx, ny, sweepScore });
    }
  }
}

dies.sort((a, b) => a.sweepScore - b.sweepScore);
// Ensure the very middle die (r=3, c=3) lands near the 50% mark
const totalDies = dies.length;

function drawMicrocircuit(cx, cy, halfW, halfH, iridescence, flashGlow) {
  ctx.save();
  ctx.translate(cx, cy);

  // Base printed die fill with subtle diffraction iridescence
  const grad = ctx.createLinearGradient(-halfW, -halfH, halfW, halfH);
  grad.addColorStop(0, `rgba(176, 152, 232, ${(0.55 + iridescence * 0.35).toFixed(3)})`);
  grad.addColorStop(0.42, `rgba(128, 188, 235, ${(0.40 + iridescence * 0.42).toFixed(3)})`);
  grad.addColorStop(0.75, `rgba(216, 174, 245, ${(0.48 + iridescence * 0.38).toFixed(3)})`);
  grad.addColorStop(1, `rgba(146, 118, 214, ${(0.55 + iridescence * 0.35).toFixed(3)})`);

  ctx.fillStyle = grad;
  ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);

  // Subtle circuit quadrants & bus traces inside die
  ctx.strokeStyle = `rgba(240, 232, 255, ${(0.36 + iridescence * 0.32).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  ctx.strokeRect(-halfW + 1.5, -halfH + 1.5, halfW * 2 - 3, halfH * 2 - 3);

  // Inner logic sub-blocks
  const bw = halfW * 0.72;
  const bh = halfH * 0.62;
  ctx.fillStyle = `rgba(30, 24, 52, ${(0.44 - iridescence * 0.12).toFixed(3)})`;
  ctx.fillRect(-bw, -bh, bw * 0.85, bh * 0.82);
  ctx.fillRect(bw * 0.12, -bh, bw * 0.88, bh * 0.82);
  ctx.fillRect(-bw, bh * 0.14, bw * 1.98, bh * 0.84);

  // Bright micro-traces
  ctx.strokeStyle = `rgba(210, 182, 255, ${(0.55 + iridescence * 0.35).toFixed(3)})`;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-bw, 0);
  ctx.lineTo(bw, 0);
  ctx.moveTo(0, -bh);
  ctx.lineTo(0, bh * 0.14);
  ctx.moveTo(-bw * 0.5, bh * 0.55);
  ctx.lineTo(bw * 0.65, bh * 0.55);
  ctx.stroke();

  // Active flash highlight on die
  if (flashGlow > 0.02) {
    ctx.fillStyle = `rgba(222, 184, 255, ${(flashGlow * 0.82).toFixed(3)})`;
    ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
    ctx.strokeStyle = `rgba(255, 248, 255, ${flashGlow.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);
  }

  ctx.restore();
}

function drawLensColumn(targetX, targetY, flashPower, isComplete) {
  ctx.save();
  const lensHoverY = targetY - (isComplete ? 158 : 112);
  const barrelR = Math.max(30, width * 0.028);

  // Violet DUV exposure light cone from lens bottom onto active die
  if (flashPower > 0.04) {
    const coneGrad = ctx.createLinearGradient(targetX, lensHoverY + 18, targetX, targetY);
    coneGrad.addColorStop(0, `rgba(182, 118, 255, ${(0.72 * flashPower * FLASH_INTENSITY).toFixed(3)})`);
    coneGrad.addColorStop(0.55, `rgba(154, 88, 255, ${(0.36 * flashPower * FLASH_INTENSITY).toFixed(3)})`);
    coneGrad.addColorStop(1, `rgba(232, 204, 255, ${(0.78 * flashPower * FLASH_INTENSITY).toFixed(3)})`);

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(targetX - barrelR * 0.58, lensHoverY + 16);
    ctx.lineTo(targetX + barrelR * 0.58, lensHoverY + 16);
    ctx.lineTo(targetX + barrelR * 1.15, targetY + 4);
    ctx.lineTo(targetX - barrelR * 1.15, targetY + 4);
    ctx.closePath();
    ctx.fill();

    // Radial bloom on silicon surface
    const bloom = ctx.createRadialGradient(targetX, targetY, 4, targetX, targetY, barrelR * 3.1);
    bloom.addColorStop(0, `rgba(235, 206, 255, ${(0.75 * flashPower).toFixed(3)})`);
    bloom.addColorStop(0.35, `rgba(155, 84, 255, ${(0.38 * flashPower).toFixed(3)})`);
    bloom.addColorStop(1, 'rgba(130, 60, 255, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.ellipse(targetX, targetY, barrelR * 3.1, barrelR * 1.85, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Subtle alignment reticle beam when idle / parked
    const alignGrad = ctx.createLinearGradient(targetX, lensHoverY + 16, targetX, targetY);
    alignGrad.addColorStop(0, 'rgba(165, 112, 255, 0.24)');
    alignGrad.addColorStop(1, 'rgba(165, 112, 255, 0.04)');
    ctx.fillStyle = alignGrad;
    ctx.beginPath();
    ctx.moveTo(targetX - barrelR * 0.45, lensHoverY + 16);
    ctx.lineTo(targetX + barrelR * 0.45, lensHoverY + 16);
    ctx.lineTo(targetX + barrelR * 0.72, targetY);
    ctx.lineTo(targetX - barrelR * 0.72, targetY);
    ctx.closePath();
    ctx.fill();
  }

  // Vertical gantry / optical projection column descending from top of frame
  const colGrad = ctx.createLinearGradient(targetX - barrelR, 0, targetX + barrelR, 0);
  colGrad.addColorStop(0, '#13131d');
  colGrad.addColorStop(0.28, '#2d2b3e');
  colGrad.addColorStop(0.52, '#47435e');
  colGrad.addColorStop(0.8, '#201e2e');
  colGrad.addColorStop(1, '#100f18');

  // Upper main barrel
  ctx.fillStyle = colGrad;
  ctx.fillRect(targetX - barrelR * 0.84, 0, barrelR * 1.68, Math.max(0, lensHoverY - 22));

  // Stepped precision collar
  ctx.fillStyle = colGrad;
  ctx.beginPath();
  ctx.roundRect(targetX - barrelR, lensHoverY - 26, barrelR * 2, 28, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(196, 174, 240, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Lower objective housing
  ctx.fillStyle = colGrad;
  ctx.beginPath();
  ctx.roundRect(targetX - barrelR * 0.76, lensHoverY + 2, barrelR * 1.52, 16, 3);
  ctx.fill();

  // Glowing violet aperture ring on bottom of objective
  ctx.fillStyle = flashPower > 0.1 ? '#d7b4ff' : '#7b52c9';
  ctx.beginPath();
  ctx.ellipse(targetX, lensHoverY + 17, barrelR * 0.56, barrelR * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Reticle stage accent stripe
  ctx.fillStyle = flashPower > 0.1 ? '#b87cff' : 'rgba(165, 118, 255, 0.45)';
  ctx.fillRect(targetX - barrelR, lensHoverY - 14, barrelR * 2, 2.5);

  ctx.restore();
}

function draw(progress) {
  currentProgress = clamp(progress, 0, 1);
  const u = currentProgress;

  // Map scroll progress [0..1] to die count:
  // u = 0.0 -> 0 dies printed, lens poised over die #1 (index 0)
  // u = 0.5 -> 18 dies printed, die #19 (index 18, right in the middle) flashing vividly!
  // u = 1.0 -> all 37 dies printed, wafer complete and iridescent
  const continuous = u * totalDies;
  const printedCount = u >= 0.995 ? totalDies : Math.floor(continuous);
  const activeIdx = Math.min(totalDies - 1, printedCount);
  const isComplete = printedCount >= totalDies;

  // Flash power: quiet alignment glow at u=0, vivid peak flash during mid-exposure (especially at 50%), soft off at 100%
  let flashPower = 0;
  if (u > 0.02 && !isComplete) {
    const frac = continuous - Math.floor(continuous);
    // Keep flash bright across the middle of each step, and guarantee peak brightness right at u = 0.5
    const stepFlash = Math.sin(clamp(frac, 0.15, 0.85) * Math.PI);
    const midBoost = Math.exp(-(((u - 0.5) / 0.12) ** 2));
    flashPower = clamp(Math.max(stepFlash * 0.85, midBoost), 0.35, 1.0);
  }

  // Update DOM telemetry chip from actual printed dies
  const fieldNum = Math.min(totalDies, printedCount + (isComplete ? 0 : 1));
  fieldEl.textContent = `${String(fieldNum).padStart(2, '0')} / ${totalDies}`;
  printedEl.textContent = `${String(printedCount).padStart(2, '0')} / ${totalDies}`;
  statusEl.textContent = isComplete ? 'COMPLETE' : u < 0.02 ? 'ALIGNED' : 'EXPOSING';
  pctEl.textContent = `${String(Math.round(u * 100)).padStart(2, '0')}%`;
  fillEl.style.transform = `scaleX(${u})`;

  ctx.save();
  ctx.scale(dpr, dpr);

  // --- 1. Near-black cleanroom backdrop ---
  ctx.fillStyle = '#07070c';
  ctx.fillRect(0, 0, width, height);

  // Subtle cleanroom overhead ambient pool
  const waferRx = width * WAFER_WIDTH_RATIO * 0.5;
  const waferRy = waferRx * TILT_ASPECT;
  const baseCx = width * 0.57;
  const baseCy = height * 0.61;

  // Subtle chuck shift as the stage steps (kept small so wafer always stays cleanly framed)
  const activeDie = dies[activeIdx];
  const chuckShiftX = reduced ? 0 : -activeDie.nx * 14;
  const chuckShiftY = reduced ? 0 : -activeDie.ny * 8;
  const cx = baseCx + chuckShiftX;
  const cy = baseCy + chuckShiftY;

  const ambGrad = ctx.createRadialGradient(cx, cy - 30, 20, cx, cy, waferRx * 1.45);
  ambGrad.addColorStop(0, isComplete ? 'rgba(130, 96, 210, 0.22)' : 'rgba(92, 72, 148, 0.14)');
  ambGrad.addColorStop(0.6, 'rgba(26, 22, 42, 0.06)');
  ambGrad.addColorStop(1, 'rgba(7, 7, 12, 0)');
  ctx.fillStyle = ambGrad;
  ctx.fillRect(0, 0, width, height);

  // --- 2. Precision vacuum chuck plinth beneath the wafer ---
  ctx.save();
  // Chuck shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 28, waferRx * 1.07, waferRy * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chuck side thickness
  const chuckGrad = ctx.createLinearGradient(cx - waferRx, cy, cx + waferRx, cy);
  chuckGrad.addColorStop(0, '#161622');
  chuckGrad.addColorStop(0.35, '#2b2a3c');
  chuckGrad.addColorStop(0.7, '#1d1c2b');
  chuckGrad.addColorStop(1, '#11111a');
  ctx.fillStyle = chuckGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 16, waferRx * 1.04, waferRy * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chuck top rim
  ctx.fillStyle = '#1b1a28';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 5, waferRx * 1.035, waferRy * 1.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(186, 174, 224, 0.18)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // --- 3. Silicon Wafer Disc (silver-lilac) ---
  ctx.save();
  // Beveled edge
  ctx.fillStyle = '#6f6a86';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3.5, waferRx, waferRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main silicon surface
  const waferGrad = ctx.createLinearGradient(cx - waferRx, cy - waferRy, cx + waferRx, cy + waferRy);
  if (isComplete) {
    // Rich silver-lilac iridescent sheen when fully stepped
    waferGrad.addColorStop(0, '#cfc8e8');
    waferGrad.addColorStop(0.28, '#9daee0');
    waferGrad.addColorStop(0.52, '#d5c0ee');
    waferGrad.addColorStop(0.78, '#9591c4');
    waferGrad.addColorStop(1, '#bbb2dc');
  } else {
    waferGrad.addColorStop(0, '#c6c2d6');
    waferGrad.addColorStop(0.35, '#9d98b3');
    waferGrad.addColorStop(0.68, '#b9b4cc');
    waferGrad.addColorStop(1, '#7c7794');
  }
  ctx.fillStyle = waferGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, waferRx, waferRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clip interior to wafer surface
  ctx.clip();

  // Diagonal specular sheen across silicon
  const sheen = ctx.createLinearGradient(cx - waferRx * 0.8, cy - waferRy, cx + waferRx * 0.6, cy + waferRy);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(0.55, 'rgba(218, 198, 255, 0.16)');
  sheen.addColorStop(1, 'rgba(25, 20, 44, 0.24)');
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - waferRx, cy - waferRy, waferRx * 2, waferRy * 2);

  // When complete, add sweeping iridescent diffraction bands
  const iridStrength = isComplete ? 1 : u * 0.45;
  if (iridStrength > 0.15) {
    const iridGrad = ctx.createLinearGradient(cx - waferRx, cy + waferRy * 0.4, cx + waferRx, cy - waferRy * 0.4);
    iridGrad.addColorStop(0, `rgba(148, 92, 255, ${(0.22 * iridStrength).toFixed(3)})`);
    iridGrad.addColorStop(0.25, `rgba(98, 208, 245, ${(0.26 * iridStrength).toFixed(3)})`);
    iridGrad.addColorStop(0.5, `rgba(232, 166, 255, ${(0.28 * iridStrength).toFixed(3)})`);
    iridGrad.addColorStop(0.75, `rgba(130, 178, 255, ${(0.24 * iridStrength).toFixed(3)})`);
    iridGrad.addColorStop(1, `rgba(198, 128, 255, ${(0.22 * iridStrength).toFixed(3)})`);
    ctx.fillStyle = iridGrad;
    ctx.fillRect(cx - waferRx, cy - waferRy, waferRx * 2, waferRy * 2);
  }

  // --- 4. Die lattice & printed microcircuits ---
  const dieHalfW = waferRx * cellStep * 0.44;
  const dieHalfH = waferRy * cellStep * 0.44;

  for (let i = 0; i < totalDies; i++) {
    const d = dies[i];
    const dx = cx + d.nx * waferRx;
    const dy = cy + d.ny * waferRy;
    const isPrinted = i < printedCount;
    const isActive = i === activeIdx && !isComplete;

    if (isPrinted) {
      const localIrid = isComplete
        ? 0.55 + 0.45 * Math.sin(d.nx * 3.8 - d.ny * 2.4 + 0.8)
        : 0.25 + 0.25 * Math.sin(d.nx * 3.2 + i * 0.3);
      drawMicrocircuit(dx, dy, dieHalfW, dieHalfH, localIrid, 0);
    } else if (isActive) {
      // Currently targeted die
      if (flashPower > 0.1) {
        drawMicrocircuit(dx, dy, dieHalfW, dieHalfH, 0.6, flashPower);
      } else {
        // Faint unprinted field with alignment corner brackets
        ctx.strokeStyle = 'rgba(182, 132, 255, 0.9)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(dx - dieHalfW, dy - dieHalfH, dieHalfW * 2, dieHalfH * 2);
      }
    } else {
      // Unexposed scribe-lane grid mark on blank silicon
      ctx.strokeStyle = 'rgba(54, 48, 76, 0.28)';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(dx - dieHalfW, dy - dieHalfH, dieHalfW * 2, dieHalfH * 2);
    }
  }

  // Alignment notch at bottom of silicon wafer
  ctx.fillStyle = '#0c0b14';
  ctx.beginPath();
  ctx.arc(cx, cy + waferRy, 9, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Crisp wafer rim highlight
  ctx.strokeStyle = isComplete ? 'rgba(232, 214, 255, 0.72)' : 'rgba(220, 214, 240, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, waferRx, waferRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // --- 5. Stepper Optical Lens Column over active die ---
  const targetX = cx + activeDie.nx * waferRx;
  const targetY = cy + activeDie.ny * waferRy;
  drawLensColumn(targetX, targetY, flashPower, isComplete);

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
