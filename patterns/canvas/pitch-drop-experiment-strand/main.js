/**
 * Pitch Drop Experiment Strand.
 *
 * A 2D canvas simulation of the famous bitumen pitch-drop apparatus under an amber glass bell jar,
 * paired with a chalkboard lab ledger on the right:
 *   Stage 1 (0.0–0.95s): Taut viscous pitch strand swelling from the funnel stem (Year 2019).
 *   Stage 2 (0.95–2.35s): Dramatic Rayleigh-Plateau necking into a heavy teardrop bulb (Year 2025).
 *   Stage 3 (2.35–5.2s): Drop detaches, lands as a glossy spreading blob in the beaker, and the
 *                        ledger chalks "DROP 10 · NOV 2026" in real time.
 *   Reset   (5.2–6.2s): Smooth transition into the next decade cycle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_SEC = 6.2; // total simulated decade cycle in seconds
const START_YEAR = 2018; // simulated year at cycle start
const DROP_YEAR = 2026; // simulated year when Drop 10 detaches
const DPR_CAP = 1.5; // device pixel ratio cap
// ---------------------------------------------------------------------------------------------

const LEDGER_ENTRIES = [
  ['01', 'DEC 1938', '8.2 yrs'],
  ['02', 'FEB 1947', '8.2 yrs'],
  ['03', 'APR 1954', '7.2 yrs'],
  ['04', 'MAY 1962', '8.1 yrs'],
  ['05', 'AUG 1970', '8.3 yrs'],
  ['06', 'APR 1979', '8.7 yrs'],
  ['07', 'JUL 1988', '9.2 yrs'],
  ['08', 'NOV 2000', '12.3 yrs'],
  ['09', 'APR 2014', '13.4 yrs'],
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elYear = document.querySelector('[data-year]');
const elPhase = document.querySelector('[data-phase]');
const elCount = document.querySelector('[data-count]');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Pre-generate subtle chalk-dust flecks for the Drop 10 chalking moment.
let seed = 1927;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const chalkDust = Array.from({ length: 28 }, () => ({
  dx: (rand() - 0.5) * 180,
  dy: (rand() - 0.5) * 28,
  r: 0.8 + rand() * 1.9,
  vy: 4 + rand() * 16,
  alpha: 0.25 + rand() * 0.55,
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

function drawStudioBackdrop(cx, cy) {
  const bg = ctx.createRadialGradient(cx, cy * 0.92, 30, cx, cy, width * 0.72);
  bg.addColorStop(0, '#2a2016');
  bg.addColorStop(0.45, '#1a140f');
  bg.addColorStop(1, '#0f0c09');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Warm lab benchtop surface
  const benchY = height * 0.86;
  const benchGrad = ctx.createLinearGradient(0, benchY, 0, height);
  benchGrad.addColorStop(0, '#281f17');
  benchGrad.addColorStop(0.18, '#1e1610');
  benchGrad.addColorStop(1, '#120d09');
  ctx.fillStyle = benchGrad;
  ctx.fillRect(0, benchY, width, height - benchY);

  ctx.strokeStyle = 'rgba(232, 182, 108, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, benchY);
  ctx.lineTo(width, benchY);
  ctx.stroke();
}

function drawApparatus(cx, benchY, neckProgress, fallProgress, settleProgress) {
  const jarW = Math.min(280, width * 0.22);
  const jarH = Math.min(540, height * 0.75);
  const jarTop = benchY - jarH;
  const funnelTopY = jarTop + jarH * 0.14;
  const funnelRimW = jarW * 0.62;
  const stemTopY = funnelTopY + jarH * 0.22;
  const stemBottomY = stemTopY + jarH * 0.11;
  const stemHalfW = 14;
  const beakerTopY = benchY - jarH * 0.24;
  const beakerW = jarW * 0.56;
  const poolSurfaceY = benchY - jarH * 0.11;

  // Brass laboratory ring stand behind the funnel
  const rodX = cx - jarW * 0.36;
  ctx.fillStyle = '#4c3a23';
  ctx.fillRect(rodX - 4, funnelTopY - 12, 8, benchY - funnelTopY + 12);
  ctx.fillStyle = '#9e763a';
  ctx.fillRect(rodX - 2, funnelTopY - 12, 3, benchY - funnelTopY + 12);

  // Clamp arm holding funnel neck
  ctx.fillStyle = '#7c5d2f';
  ctx.fillRect(rodX, stemTopY - 6, cx - rodX + stemHalfW + 8, 9);
  ctx.fillStyle = '#d1a354';
  ctx.fillRect(rodX, stemTopY - 6, cx - rodX + stemHalfW + 8, 2.5);

  // Back wall of amber glass bell jar
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - jarW * 0.5, benchY);
  ctx.lineTo(cx - jarW * 0.5, jarTop + jarW * 0.5);
  ctx.arc(cx, jarTop + jarW * 0.5, jarW * 0.5, Math.PI, 0, false);
  ctx.lineTo(cx + jarW * 0.5, benchY);
  ctx.closePath();

  const amberBack = ctx.createLinearGradient(cx - jarW * 0.5, jarTop, cx + jarW * 0.5, benchY);
  amberBack.addColorStop(0, 'rgba(218, 146, 52, 0.18)');
  amberBack.addColorStop(0.5, 'rgba(186, 118, 36, 0.06)');
  amberBack.addColorStop(1, 'rgba(232, 166, 68, 0.22)');
  ctx.fillStyle = amberBack;
  ctx.fill();
  ctx.restore();

  // Collecting glass beaker at the bottom of the bell jar
  const beakerLeft = cx - beakerW * 0.5;
  const beakerRight = cx + beakerW * 0.5;

  // Existing glossy pitch pool inside the beaker
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(beakerLeft + 5, poolSurfaceY);
  ctx.lineTo(beakerRight - 5, poolSurfaceY);
  ctx.lineTo(beakerRight - 5, benchY - 6);
  ctx.quadraticCurveTo(cx, benchY - 2, beakerLeft + 5, benchY - 6);
  ctx.closePath();
  ctx.fillStyle = '#0a0806';
  ctx.fill();

  // Pool top ellipse
  ctx.beginPath();
  ctx.ellipse(cx, poolSurfaceY, beakerW * 0.46, 11, 0, 0, Math.PI * 2);
  const poolGrad = ctx.createRadialGradient(cx - 12, poolSurfaceY - 3, 4, cx, poolSurfaceY, beakerW * 0.5);
  poolGrad.addColorStop(0, '#3a2a19');
  poolGrad.addColorStop(0.55, '#120d09');
  poolGrad.addColorStop(1, '#070504');
  ctx.fillStyle = poolGrad;
  ctx.fill();
  ctx.restore();

  // Glass funnel filled with dark glossy pitch
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - funnelRimW * 0.5, funnelTopY);
  ctx.lineTo(cx - stemHalfW, stemTopY);
  ctx.lineTo(cx - stemHalfW, stemBottomY);
  ctx.lineTo(cx + stemHalfW, stemBottomY);
  ctx.lineTo(cx + stemHalfW, stemTopY);
  ctx.lineTo(cx + funnelRimW * 0.5, funnelTopY);
  ctx.closePath();

  // Pitch body inside funnel
  const pitchFill = ctx.createLinearGradient(cx - funnelRimW * 0.4, funnelTopY, cx + funnelRimW * 0.4, stemBottomY);
  pitchFill.addColorStop(0, '#120e0b');
  pitchFill.addColorStop(0.35, '#2b2016');
  pitchFill.addColorStop(0.7, '#0b0806');
  pitchFill.addColorStop(1, '#1e150e');
  ctx.fillStyle = pitchFill;
  ctx.fill();

  // Amber glass funnel outline
  ctx.strokeStyle = 'rgba(242, 190, 108, 0.62)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Funnel top meniscus ellipse
  ctx.beginPath();
  ctx.ellipse(cx, funnelTopY, funnelRimW * 0.5, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#140f0b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 200, 124, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // --- Dynamic Pitch Strand / Necked Drop / Fallen Blob ---
  const spanY = poolSurfaceY - stemBottomY;

  if (fallProgress < 0.01) {
    // Stage 1 -> Stage 2: Taut strand stretching and necking down
    const strandLen = spanY * (0.44 + neckProgress * 0.38);
    const bulbY = stemBottomY + strandLen;
    const bulbRx = 22 + neckProgress * 12;
    const bulbRy = 26 + neckProgress * 14;
    const neckHalfW = stemHalfW * (0.86 - neckProgress * 0.74); // pinches to ~2px filament
    const neckY = stemBottomY + strandLen * (0.48 + neckProgress * 0.14);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - stemHalfW + 1, stemBottomY - 2);
    // Left contour down through the narrowing neck to the heavy teardrop bulb
    ctx.bezierCurveTo(
      cx - stemHalfW * 0.9,
      stemBottomY + strandLen * 0.24,
      cx - neckHalfW,
      neckY - 22,
      cx - neckHalfW,
      neckY
    );
    ctx.bezierCurveTo(
      cx - neckHalfW,
      neckY + 24,
      cx - bulbRx,
      bulbY - bulbRy * 0.75,
      cx - bulbRx,
      bulbY
    );
    // Bottom rounded bulb
    ctx.bezierCurveTo(
      cx - bulbRx,
      bulbY + bulbRy * 0.95,
      cx + bulbRx,
      bulbY + bulbRy * 0.95,
      cx + bulbRx,
      bulbY
    );
    // Right contour back up through the neck
    ctx.bezierCurveTo(
      cx + bulbRx,
      bulbY - bulbRy * 0.75,
      cx + neckHalfW,
      neckY + 24,
      cx + neckHalfW,
      neckY
    );
    ctx.bezierCurveTo(
      cx + neckHalfW,
      neckY - 22,
      cx + stemHalfW * 0.9,
      stemBottomY + strandLen * 0.24,
      cx + stemHalfW - 1,
      stemBottomY - 2
    );
    ctx.closePath();

    const dropGrad = ctx.createRadialGradient(
      cx - bulbRx * 0.35,
      bulbY - bulbRy * 0.25,
      3,
      cx,
      bulbY,
      bulbRy * 1.65
    );
    dropGrad.addColorStop(0, '#5a3f22');
    dropGrad.addColorStop(0.28, '#1a120b');
    dropGrad.addColorStop(0.75, '#090705');
    dropGrad.addColorStop(1, '#261a0e');
    ctx.fillStyle = dropGrad;
    ctx.fill();

    // Warm amber rim-light along the pitch edge
    ctx.strokeStyle = 'rgba(232, 168, 76, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Specular amber gloss streak on the swelling drop
    ctx.beginPath();
    ctx.ellipse(cx - bulbRx * 0.42, bulbY - bulbRy * 0.1, bulbRx * 0.16, bulbRy * 0.42, -0.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(248, 206, 134, 0.42)';
    ctx.fill();

    // Subtle stress-tension glint at the pinched neck
    if (neckProgress > 0.35) {
      ctx.strokeStyle = `rgba(255, 214, 140, ${(neckProgress * 0.7).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - neckHalfW * 0.4, neckY - 16);
      ctx.lineTo(cx - neckHalfW * 0.4, neckY + 14);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Stage 3: Recoiling short tail at funnel stem + detached/fallen glossy blob
    const recoilLen = 28 - settleProgress * 12;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - stemHalfW + 1, stemBottomY - 2);
    ctx.quadraticCurveTo(cx - 5, stemBottomY + recoilLen * 0.6, cx, stemBottomY + recoilLen);
    ctx.quadraticCurveTo(cx + 5, stemBottomY + recoilLen * 0.6, cx + stemHalfW - 1, stemBottomY - 2);
    ctx.closePath();
    ctx.fillStyle = '#0e0a07';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 168, 76, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Fallen blob settling into a wide glossy dome on the pool surface
    const startY = stemBottomY + spanY * 0.82;
    const dropY = startY + (poolSurfaceY - startY) * clamp01(fallProgress * 2.4);
    const landed = clamp01((fallProgress - 0.35) / 0.65);

    const blobRx = 32 + landed * 22;
    const blobRy = 34 - landed * 12;

    // Concentric viscous impact ripples on the pitch pool
    if (landed > 0.05) {
      for (let r = 0; r < 2; r++) {
        const ringR = blobRx * (1.06 + r * 0.24 + landed * 0.14);
        ctx.beginPath();
        ctx.ellipse(cx, poolSurfaceY + 2, Math.min(ringR, beakerW * 0.45), 8 + r * 3, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(236, 178, 88, ${((0.42 - r * 0.16) * (1 - landed * 0.25)).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Glossy fallen dome
    ctx.beginPath();
    ctx.ellipse(cx, dropY - blobRy * 0.28 * landed, blobRx, blobRy, 0, 0, Math.PI * 2);
    const blobGrad = ctx.createRadialGradient(
      cx - blobRx * 0.32,
      dropY - blobRy * 0.55,
      4,
      cx,
      dropY,
      blobRx * 1.25
    );
    blobGrad.addColorStop(0, '#6a4b29');
    blobGrad.addColorStop(0.28, '#1f160e');
    blobGrad.addColorStop(0.76, '#090705');
    blobGrad.addColorStop(1, '#2a1d11');
    ctx.fillStyle = blobGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 182, 92, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rich amber specular highlight on the fallen blob
    ctx.beginPath();
    ctx.ellipse(
      cx - blobRx * 0.34,
      dropY - blobRy * 0.48,
      blobRx * 0.26,
      blobRy * 0.18,
      -0.32,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(252, 212, 140, 0.48)';
    ctx.fill();
    ctx.restore();
  }

  // Front glass walls of the beaker
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 202, 128, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(beakerLeft, beakerTopY);
  ctx.lineTo(beakerLeft, benchY - 6);
  ctx.quadraticCurveTo(cx, benchY + 2, beakerRight, benchY - 6);
  ctx.lineTo(beakerRight, beakerTopY);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, beakerTopY, beakerW * 0.5, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Front amber bell-jar rim & glass reflections
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - jarW * 0.5, benchY);
  ctx.lineTo(cx - jarW * 0.5, jarTop + jarW * 0.5);
  ctx.arc(cx, jarTop + jarW * 0.5, jarW * 0.5, Math.PI, 0, false);
  ctx.lineTo(cx + jarW * 0.5, benchY);
  ctx.strokeStyle = 'rgba(244, 186, 92, 0.68)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Glass bell-jar knob at top
  ctx.beginPath();
  ctx.arc(cx, jarTop - 12, 13, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(222, 152, 56, 0.32)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 118, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Tall vertical amber-white specular highlight along left side of bell jar
  const specGrad = ctx.createLinearGradient(0, jarTop + 50, 0, benchY - 24);
  specGrad.addColorStop(0, 'rgba(255, 224, 168, 0.0)');
  specGrad.addColorStop(0.25, 'rgba(255, 224, 168, 0.24)');
  specGrad.addColorStop(0.75, 'rgba(255, 214, 146, 0.14)');
  specGrad.addColorStop(1, 'rgba(255, 214, 146, 0.0)');
  ctx.fillStyle = specGrad;
  ctx.fillRect(cx - jarW * 0.43, jarTop + 50, 14, benchY - jarTop - 74);

  // Subtle right rim glow
  ctx.fillStyle = 'rgba(242, 178, 82, 0.12)';
  ctx.fillRect(cx + jarW * 0.39, jarTop + 70, 7, benchY - jarTop - 94);
  ctx.restore();
}

function drawChalkLedger(chalkProgress, neckProgress, elapsedSec) {
  const boardW = Math.min(350, width * 0.275);
  const boardH = Math.min(540, height * 0.75);
  const bx = width - boardW - 44;
  const by = (height - boardH) * 0.46;

  // Walnut frame around the slate chalkboard
  ctx.save();
  ctx.fillStyle = '#2c2117';
  ctx.fillRect(bx - 10, by - 10, boardW + 20, boardH + 20);
  ctx.strokeStyle = 'rgba(218, 164, 88, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx - 10, by - 10, boardW + 20, boardH + 20);

  // Dark slate surface
  const slateGrad = ctx.createLinearGradient(bx, by, bx + boardW, by + boardH);
  slateGrad.addColorStop(0, '#1d2220');
  slateGrad.addColorStop(0.5, '#171b1a');
  slateGrad.addColorStop(1, '#131716');
  ctx.fillStyle = slateGrad;
  ctx.fillRect(bx, by, boardW, boardH);

  // Header
  ctx.fillStyle = 'rgba(240, 234, 220, 0.92)';
  ctx.font = '600 13px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DROP LEDGER · PARNELL LAB', bx + 22, by + 36);

  ctx.strokeStyle = 'rgba(235, 228, 212, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bx + 20, by + 48);
  ctx.lineTo(bx + boardW - 20, by + 48);
  ctx.stroke();

  // Column headers
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(212, 204, 188, 0.62)';
  ctx.fillText('NO.', bx + 22, by + 68);
  ctx.fillText('DATE CHALKED', bx + 72, by + 68);
  ctx.textAlign = 'right';
  ctx.fillText('INTERVAL', bx + boardW - 22, by + 68);

  // Historical drops 01–09
  const rowStart = by + 98;
  const rowStep = (boardH - 160) / 10;

  for (let i = 0; i < LEDGER_ENTRIES.length; i++) {
    const [num, dateStr, spanStr] = LEDGER_ENTRIES[i];
    const ry = rowStart + i * rowStep;

    ctx.textAlign = 'left';
    ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(230, 224, 210, 0.72)';
    ctx.fillText(`#${num}`, bx + 22, ry);

    ctx.font = '500 15px "Lora Var", serif';
    ctx.fillStyle = 'rgba(242, 236, 224, 0.84)';
    ctx.fillText(dateStr, bx + 72, ry);

    ctx.textAlign = 'right';
    ctx.font = '400 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(200, 192, 178, 0.62)';
    ctx.fillText(spanStr, bx + boardW - 22, ry);

    ctx.strokeStyle = 'rgba(235, 228, 212, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + 20, ry + 11);
    ctx.lineTo(bx + boardW - 20, ry + 11);
    ctx.stroke();
  }

  // Row 10: Active drop entry — pending during Stages 1–2, freshly chalked in Stage 3
  const r10y = rowStart + 9 * rowStep + 6;
  ctx.textAlign = 'left';
  ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = chalkProgress > 0.05 ? '#f7d186' : 'rgba(230, 210, 170, 0.55)';
  ctx.fillText('#10', bx + 22, r10y);

  if (chalkProgress <= 0.05) {
    // Pending dashed chalk line pulsing gently while necking
    const pulse = 0.4 + 0.35 * neckProgress + 0.15 * Math.sin(elapsedSec * 5);
    ctx.strokeStyle = `rgba(238, 214, 168, ${pulse.toFixed(2)})`;
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx + 72, r10y - 4);
    ctx.lineTo(bx + boardW - 24, r10y - 4);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'italic 400 13px "Lora Var", serif';
    ctx.fillStyle = `rgba(235, 200, 134, ${(0.55 + neckProgress * 0.4).toFixed(2)})`;
    ctx.fillText(neckProgress > 0.35 ? 'necking — imminent…' : 'creeping…', bx + 72, r10y + 18);
  } else {
    // Freshly chalked "NOV 2026" revealed left-to-right with chalk dust
    const fullText = 'NOV 2026';
    const revealChars = Math.max(1, Math.ceil(chalkProgress * fullText.length));
    const shown = fullText.slice(0, revealChars);

    ctx.font = '700 18px "Lora Var", serif';
    ctx.fillStyle = '#fff9ec';
    ctx.fillText(shown, bx + 72, r10y);

    if (chalkProgress > 0.65) {
      ctx.textAlign = 'right';
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#f5ca76';
      ctx.fillText('12.6 yrs', bx + boardW - 22, r10y);
    }

    // Chalk underline stroke
    const lineW = (boardW - 94) * clamp01(chalkProgress * 1.15);
    ctx.strokeStyle = 'rgba(255, 244, 218, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + 70, r10y + 9);
    ctx.lineTo(bx + 70 + lineW, r10y + 9);
    ctx.stroke();

    // Subtle chalk-dust flecks drifting off the newly written date
    for (let i = 0; i < chalkDust.length; i++) {
      const d = chalkDust[i];
      const px = bx + 150 + d.dx * 0.7;
      const py = r10y - 4 + d.dy + chalkProgress * d.vy;
      ctx.fillStyle = `rgba(250, 245, 232, ${(d.alpha * clamp01(chalkProgress * 1.5)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Chalk ledge at the bottom of the slate board with a stick of white chalk
  ctx.fillStyle = '#382a1e';
  ctx.fillRect(bx - 6, by + boardH + 2, boardW + 12, 10);
  ctx.fillStyle = '#ede7d9';
  ctx.fillRect(bx + boardW - 76, by + boardH - 3, 44, 6);
  ctx.restore();
}

function render(elapsedSec) {
  const t = ((elapsedSec % LOOP_SEC) + LOOP_SEC) % LOOP_SEC;

  // Stage progression:
  // 0.0–0.95s: Taut strand (neck ≈ 0.08, fall = 0, chalk = 0)
  // 0.95–2.35s: Necking down into heavy teardrop (neck → 1, fall = 0, chalk = 0)
  // 2.35–5.3s: Drop detaches, lands as fallen blob, ledger chalks NOV 2026
  // 5.3–6.2s: Clean reset back to taut strand
  const resetMask = 1 - smoothstep(5.45, 6.15, t);
  const neckProgress = smoothstep(0.85, 2.1, t) * resetMask;
  const fallProgress = smoothstep(2.3, 2.85, t) * resetMask;
  const settleProgress = smoothstep(2.45, 2.95, t) * resetMask;
  const chalkProgress = smoothstep(2.38, 2.9, t) * resetMask;

  const yearFloat = START_YEAR + (DROP_YEAR - START_YEAR) * clamp01(t / 2.6);
  const displayYear = t > 5.45 ? START_YEAR : Math.min(DROP_YEAR, Math.round(yearFloat));

  const cx = width * 0.49;
  const benchY = height * 0.86;

  drawStudioBackdrop(cx, height * 0.5);
  drawApparatus(cx, benchY, neckProgress, fallProgress, settleProgress);
  drawChalkLedger(chalkProgress, neckProgress, elapsedSec);

  // Sync DOM readouts
  elYear.textContent = String(displayYear);
  if (fallProgress > 0.25) {
    elPhase.textContent = 'FALLEN BLOB';
    elCount.textContent = '10 DROPS';
  } else if (neckProgress > 0.35) {
    elPhase.textContent = 'NECKED DROP';
    elCount.textContent = '09 DROPS';
  } else {
    elPhase.textContent = 'TAUT STRAND';
    elCount.textContent = '09 DROPS';
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reducedMotion) render(3.2);
});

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
