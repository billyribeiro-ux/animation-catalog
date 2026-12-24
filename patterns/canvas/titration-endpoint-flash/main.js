/**
 * Titration Endpoint Flash.
 *
 * A glass burette on a brass retort stand drips base into an acid Erlenmeyer flask on a
 * magnetic stir plate. Every frame is computed from a wall-clock cycle: early drops blush
 * locally and vanish, mid-cycle drops stretch into fading magenta vortex ribbons, and the
 * equivalence drop flashes the entire liquid volume permanent phenolphthalein pink.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 6.4; // seconds for one complete titration loop
const STAGE_SWIRL = 1.15; // seconds when blushes expand into persistent fading swirls
const STAGE_ENDPOINT = 2.65; // seconds when the equivalence drop flips the flask pink
const STAGE_RESET = 5.1; // seconds when the flask clears for the next run
const DROP_RATE = 2.6; // drops per second during active titration
const STIR_SPEED = 7.5; // rad/s of the magnetic stir bar and internal swirl
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const volEl = document.querySelector('[data-vol]');
const phEl = document.querySelector('[data-ph]');
const stateEl = document.querySelector('[data-state]');
const phWrap = document.querySelector('[data-ph-wrap]');
const stateWrap = document.querySelector('[data-state-wrap]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Pre-baked soft radial blush sprite so the frame loop never allocates per-puff gradients.
const blushSprite = document.createElement('canvas');
blushSprite.width = 128;
blushSprite.height = 128;
{
  const bctx = blushSprite.getContext('2d');
  const g = bctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 78, 168, 0.92)');
  g.addColorStop(0.45, 'rgba(232, 34, 134, 0.48)');
  g.addColorStop(1, 'rgba(232, 34, 134, 0)');
  bctx.fillStyle = g;
  bctx.fillRect(0, 0, 128, 128);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawFlaskPath(cx, neckTop, shoulderY, baseY, neckHalfW, baseHalfW) {
  ctx.beginPath();
  ctx.moveTo(cx - neckHalfW, neckTop);
  ctx.lineTo(cx - neckHalfW, shoulderY);
  ctx.quadraticCurveTo(cx - neckHalfW * 1.05, shoulderY + 14, cx - baseHalfW, baseY - 18);
  ctx.quadraticCurveTo(cx - baseHalfW - 4, baseY, cx - baseHalfW + 18, baseY);
  ctx.lineTo(cx + baseHalfW - 18, baseY);
  ctx.quadraticCurveTo(cx + baseHalfW + 4, baseY, cx + baseHalfW, baseY - 18);
  ctx.quadraticCurveTo(cx + neckHalfW * 1.05, shoulderY + 14, cx + neckHalfW, shoulderY);
  ctx.lineTo(cx + neckHalfW, neckTop);
  ctx.closePath();
}

function draw(t) {
  // Compute phase weights cleanly from wall-clock time t in [0, CYCLE).
  const resetBlend = smoothstep(STAGE_RESET, CYCLE - 0.15, t);
  const swirlPhase = smoothstep(STAGE_SWIRL - 0.15, STAGE_SWIRL + 0.35, t) * (1 - resetBlend);
  const endpointFlash = smoothstep(STAGE_ENDPOINT, STAGE_ENDPOINT + 0.34, t) * (1 - resetBlend);
  const stopcockClosed = smoothstep(STAGE_ENDPOINT + 0.08, STAGE_ENDPOINT + 0.38, t) * (1 - resetBlend);

  // Simulated delivered volume & S-curve pH readout.
  let volume;
  let ph;
  let phaseLabel;
  if (t < STAGE_SWIRL) {
    const u = t / STAGE_SWIRL;
    volume = lerp(18.2, 22.8, u);
    ph = lerp(2.85, 4.15, u);
    phaseLabel = 'Drip';
  } else if (t < STAGE_ENDPOINT) {
    const u = (t - STAGE_SWIRL) / (STAGE_ENDPOINT - STAGE_SWIRL);
    volume = lerp(22.8, 24.92, u);
    ph = lerp(4.15, 6.75, u * u);
    phaseLabel = 'Swirl';
  } else if (t < STAGE_RESET) {
    const u = clamp((t - STAGE_ENDPOINT) / 0.35, 0, 1);
    volume = lerp(24.92, 25.0, u);
    ph = lerp(6.75, 9.84, smoothstep(0, 1, u));
    phaseLabel = 'Endpoint';
  } else {
    const u = (t - STAGE_RESET) / (CYCLE - STAGE_RESET);
    volume = lerp(25.0, 18.2, smoothstep(0, 1, u));
    ph = lerp(9.84, 2.85, smoothstep(0, 1, u));
    phaseLabel = 'Reset';
  }

  volEl.textContent = `${volume.toFixed(2)} mL`;
  phEl.textContent = ph.toFixed(2);
  stateEl.textContent = phaseLabel;
  const isPink = endpointFlash > 0.45;
  phWrap.classList.toggle('is-pink', isPink);
  stateWrap.classList.toggle('is-pink', isPink);

  // --- Background & lab bench ---------------------------------------------------------------
  const bg = ctx.createRadialGradient(width * 0.66, height * 0.48, 30, width * 0.66, height * 0.5, width * 0.72);
  bg.addColorStop(0, endpointFlash > 0.02 ? `rgba(${Math.round(28 + 38 * endpointFlash)}, ${Math.round(32 - 8 * endpointFlash)}, ${Math.round(44 + 14 * endpointFlash)}, 1)` : '#1c202c');
  bg.addColorStop(0.55, '#11151d');
  bg.addColorStop(1, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Geometry anchored to right-center so the left copy column stays completely clear.
  const scale = Math.min(width / 1280, height / 720);
  const cx = width * (width < 900 ? 0.68 : 0.67);
  const benchY = height * 0.87;

  // Slate bench top & brass edge inlay.
  const benchGrad = ctx.createLinearGradient(0, benchY, 0, height);
  benchGrad.addColorStop(0, '#191e27');
  benchGrad.addColorStop(1, '#0c0e13');
  ctx.fillStyle = benchGrad;
  ctx.fillRect(0, benchY, width, height - benchY);

  ctx.fillStyle = '#a8833e';
  ctx.fillRect(0, benchY, width, Math.max(1.5, 2 * scale));

  // Soft ambient pink bounce light onto bench when endpoint flashes.
  if (endpointFlash > 0.01) {
    ctx.save();
    ctx.globalAlpha = 0.36 * endpointFlash;
    ctx.drawImage(blushSprite, cx - 230 * scale, benchY - 120 * scale, 460 * scale, 180 * scale);
    ctx.restore();
  }

  // --- Brass retort stand (behind glassware, to the right) ----------------------------------
  const rodX = cx + 158 * scale;
  const rodTop = height * 0.05;
  const basePlateW = 240 * scale;
  const basePlateH = 14 * scale;

  // Heavy cast-iron stand base.
  ctx.fillStyle = '#1b1f28';
  ctx.beginPath();
  ctx.roundRect(cx - 32 * scale, benchY - basePlateH, basePlateW, basePlateH, 3 * scale);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 162, 88, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Vertical brass rod.
  const brassGrad = ctx.createLinearGradient(rodX - 7 * scale, 0, rodX + 7 * scale, 0);
  brassGrad.addColorStop(0, '#6e501d');
  brassGrad.addColorStop(0.35, '#e8c87a');
  brassGrad.addColorStop(0.7, '#b7893b');
  brassGrad.addColorStop(1, '#583f15');
  ctx.fillStyle = brassGrad;
  ctx.fillRect(rodX - 6 * scale, rodTop, 12 * scale, benchY - basePlateH - rodTop);

  // Top finial cap.
  ctx.beginPath();
  ctx.arc(rodX, rodTop, 7 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Brass burette clamp arm.
  const clampY = height * 0.21;
  const clampGrad = ctx.createLinearGradient(0, clampY - 7 * scale, 0, clampY + 7 * scale);
  clampGrad.addColorStop(0, '#e9ca7e');
  clampGrad.addColorStop(0.5, '#b6893c');
  clampGrad.addColorStop(1, '#684a1a');
  ctx.fillStyle = clampGrad;
  ctx.fillRect(cx + 12 * scale, clampY - 5 * scale, rodX - cx - 12 * scale, 10 * scale);

  // Bosshead block on the rod.
  ctx.fillStyle = '#9c7430';
  ctx.beginPath();
  ctx.roundRect(rodX - 13 * scale, clampY - 14 * scale, 26 * scale, 28 * scale, 4 * scale);
  ctx.fill();
  ctx.fillStyle = '#e8c87a';
  ctx.fillRect(rodX + 13 * scale, clampY - 4 * scale, 12 * scale, 8 * scale);

  // Clamp jaws gripping the burette.
  ctx.strokeStyle = '#d7b261';
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.arc(cx, clampY, 17 * scale, -0.7, 0.7);
  ctx.stroke();

  // --- Magnetic stir plate ------------------------------------------------------------------
  const plateW = 248 * scale;
  const plateH = 54 * scale;
  const plateY = benchY - plateH;

  // Ceramic top deck.
  ctx.fillStyle = '#d8dde6';
  ctx.beginPath();
  ctx.roundRect(cx - plateW * 0.46, plateY - 7 * scale, plateW * 0.92, 10 * scale, 3 * scale);
  ctx.fill();

  // Brushed gunmetal body.
  const plateGrad = ctx.createLinearGradient(cx - plateW / 2, plateY, cx + plateW / 2, plateY + plateH);
  plateGrad.addColorStop(0, '#2c3340');
  plateGrad.addColorStop(0.5, '#1e242e');
  plateGrad.addColorStop(1, '#151921');
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.roundRect(cx - plateW / 2, plateY, plateW, plateH, [6 * scale, 6 * scale, 3 * scale, 3 * scale]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Stir plate brass dial & glowing status LED.
  const dialX = cx + plateW * 0.28;
  const dialY = plateY + plateH * 0.54;
  ctx.fillStyle = '#12161e';
  ctx.beginPath();
  ctx.arc(dialX, dialY, 13 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8a258';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(dialX, dialY);
  ctx.lineTo(dialX + 7 * scale, dialY - 6 * scale);
  ctx.stroke();

  // LED indicator.
  const ledX = cx - plateW * 0.34;
  const ledColor = endpointFlash > 0.4 ? '#ff5ca8' : '#e8b34a';
  ctx.fillStyle = ledColor;
  ctx.beginPath();
  ctx.arc(ledX, dialY, 4 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(242, 239, 233, 0.55)';
  ctx.font = `600 ${Math.round(9 * scale)}px "Inter Var", sans-serif`;
  ctx.fillText('STIR 420 RPM', ledX + 12 * scale, dialY + 3 * scale);

  // --- Erlenmeyer flask geometry ------------------------------------------------------------
  const flaskBaseY = plateY - 7 * scale;
  const flaskNeckTop = height * 0.47;
  const flaskShoulderY = height * 0.56;
  const neckHalfW = 24 * scale;
  const baseHalfW = 104 * scale;
  const liquidTopY = lerp(flaskBaseY - 96 * scale, flaskBaseY - 110 * scale, clamp((volume - 18) / 7, 0, 1));

  // Draw flask interior liquid clipped to the flask silhouette.
  ctx.save();
  drawFlaskPath(cx, flaskNeckTop, flaskShoulderY, flaskBaseY, neckHalfW, baseHalfW);
  ctx.clip();

  // Base liquid color interpolates from crystal-clear acid to luminous phenolphthalein pink.
  const liqGrad = ctx.createLinearGradient(cx, liquidTopY, cx, flaskBaseY);
  const topR = Math.round(lerp(185, 255, endpointFlash));
  const topG = Math.round(lerp(215, 92, endpointFlash));
  const topB = Math.round(lerp(235, 178, endpointFlash));
  const topA = lerp(0.24, 0.86, endpointFlash);

  const botR = Math.round(lerp(130, 188, endpointFlash));
  const botG = Math.round(lerp(168, 22, endpointFlash));
  const botB = Math.round(lerp(205, 108, endpointFlash));
  const botA = lerp(0.32, 0.94, endpointFlash);

  liqGrad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, ${topA.toFixed(3)})`);
  liqGrad.addColorStop(1, `rgba(${botR}, ${botG}, ${botB}, ${botA.toFixed(3)})`);

  // Subtle vortex dip on the top surface of the liquid.
  const liqHalfW = lerp(neckHalfW, baseHalfW, (liquidTopY - flaskShoulderY) / (flaskBaseY - flaskShoulderY));
  const vortexDepth = 6 * scale + Math.sin(t * 9) * 1.2 * scale;
  ctx.beginPath();
  ctx.moveTo(cx - liqHalfW - 8, liquidTopY);
  ctx.quadraticCurveTo(cx, liquidTopY + vortexDepth * 2, cx + liqHalfW + 8, liquidTopY);
  ctx.lineTo(cx + baseHalfW + 10, flaskBaseY + 4);
  ctx.lineTo(cx - baseHalfW - 10, flaskBaseY + 4);
  ctx.closePath();
  ctx.fillStyle = liqGrad;
  ctx.fill();

  // --- Drop impact blush & swirling phenolphthalein ribbons ---------------------------------
  const dropCycle = (t * DROP_RATE) % 1;
  // Drop falls during [0, 0.38], impacts at 0.38, blush decays during [0.38, 1.0].
  const impactAge = dropCycle >= 0.38 ? (dropCycle - 0.38) / 0.62 : (dropCycle + 0.62) / 0.62;
  const activeDrops = 1 - stopcockClosed;

  if (activeDrops > 0.02 && endpointFlash < 0.96) {
    // 1. Local blush cloud right below the drop entry point.
    const blushRadius = (26 + impactAge * (38 + swirlPhase * 72)) * scale;
    const blushAlpha = (1 - impactAge * (0.85 - swirlPhase * 0.45)) * (1 - endpointFlash * 0.6) * activeDrops;
    if (blushAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = clamp(blushAlpha, 0, 0.95);
      const driftX = Math.sin(t * STIR_SPEED) * (10 + swirlPhase * 28) * scale * impactAge;
      const driftY = (14 + impactAge * (24 + swirlPhase * 32)) * scale;
      ctx.drawImage(
        blushSprite,
        cx + driftX - blushRadius,
        liquidTopY + driftY - blushRadius * 0.8,
        blushRadius * 2,
        blushRadius * 1.6
      );
      ctx.restore();
    }

    // 2. Swirling magenta ribbons whipped around by the stir bar (strong in Stage 1).
    if (swirlPhase > 0.02) {
      ctx.save();
      const ribbonCount = 4;
      for (let i = 0; i < ribbonCount; i++) {
        const phase = t * STIR_SPEED * 0.55 + i * 1.57;
        const depthNorm = (i + 0.5) / ribbonCount;
        const ry = lerp(liquidTopY + 14 * scale, flaskBaseY - 20 * scale, depthNorm);
        const rx = lerp(34 * scale, 78 * scale, depthNorm) * (0.75 + 0.25 * swirlPhase);
        const ribbonAlpha = swirlPhase * (1 - endpointFlash * 0.5) * (0.62 - depthNorm * 0.18);

        ctx.strokeStyle = `rgba(255, 72, 166, ${ribbonAlpha.toFixed(3)})`;
        ctx.lineWidth = (12 - depthNorm * 4) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const u = s / 18;
          const ang = phase + u * 3.1;
          const px = cx + Math.cos(ang) * rx * (0.45 + 0.55 * u);
          const py = ry + Math.sin(ang) * (11 * scale) + u * 10 * scale;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Bright core filament inside each ribbon.
        ctx.strokeStyle = `rgba(255, 178, 220, ${(ribbonAlpha * 0.65).toFixed(3)})`;
        ctx.lineWidth = (3.5 - depthNorm) * scale;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Endpoint expanding shockwave ring right as the flip happens.
  if (t >= STAGE_ENDPOINT && t < STAGE_ENDPOINT + 0.7) {
    const u = (t - STAGE_ENDPOINT) / 0.7;
    const rad = u * 140 * scale;
    ctx.strokeStyle = `rgba(255, 195, 228, ${((1 - u) * 0.75).toFixed(3)})`;
    ctx.lineWidth = (5 * (1 - u) + 1) * scale;
    ctx.beginPath();
    ctx.arc(cx, liquidTopY + 28 * scale, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Spinning PTFE magnetic stir bar resting on the flask floor.
  const barSpin = Math.cos(t * STIR_SPEED);
  const barHalfLen = Math.max(4 * scale, Math.abs(barSpin) * 20 * scale);
  ctx.fillStyle = '#f5f6f8';
  ctx.beginPath();
  ctx.roundRect(cx - barHalfLen, flaskBaseY - 11 * scale, barHalfLen * 2, 7.5 * scale, 3.8 * scale);
  ctx.fill();

  // Liquid meniscus rim highlight.
  ctx.strokeStyle = endpointFlash > 0.4 ? 'rgba(255, 195, 228, 0.75)' : 'rgba(215, 236, 255, 0.52)';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.moveTo(cx - liqHalfW, liquidTopY);
  ctx.quadraticCurveTo(cx, liquidTopY + vortexDepth * 2, cx + liqHalfW, liquidTopY);
  ctx.stroke();

  ctx.restore(); // end flask liquid clip

  // --- Flask glass outline, volumetric ticks & specular reflections -------------------------
  drawFlaskPath(cx, flaskNeckTop, flaskShoulderY, flaskBaseY, neckHalfW, baseHalfW);
  ctx.strokeStyle = 'rgba(220, 235, 250, 0.55)';
  ctx.lineWidth = 2.2 * scale;
  ctx.stroke();

  // Flared glass lip at top of neck.
  ctx.beginPath();
  ctx.roundRect(cx - neckHalfW - 4 * scale, flaskNeckTop - 3 * scale, (neckHalfW + 4 * scale) * 2, 6 * scale, 3 * scale);
  ctx.fillStyle = 'rgba(225, 238, 250, 0.45)';
  ctx.fill();

  // White enamel volume markings on flask wall.
  ctx.strokeStyle = 'rgba(242, 239, 233, 0.45)';
  ctx.fillStyle = 'rgba(242, 239, 233, 0.5)';
  ctx.lineWidth = 1.2 * scale;
  ctx.font = `500 ${Math.round(9 * scale)}px "Inter Var", sans-serif`;
  [100, 150, 200].forEach((ml, idx) => {
    const my = flaskBaseY - (36 + idx * 32) * scale;
    const mx = cx + lerp(74, 48, idx / 2) * scale;
    ctx.beginPath();
    ctx.moveTo(mx - 12 * scale, my);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.fillText(String(ml), mx - 34 * scale, my + 3 * scale);
  });

  // Left specular glass highlight.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 3.2 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - neckHalfW + 6 * scale, flaskShoulderY + 12 * scale);
  ctx.lineTo(cx - baseHalfW + 16 * scale, flaskBaseY - 22 * scale);
  ctx.stroke();

  // --- Burette above the flask --------------------------------------------------------------
  const burTop = height * 0.04;
  const burBottom = height * 0.37;
  const burTipY = height * 0.43;
  const burHalfW = 11 * scale;
  const stopcockY = height * 0.355;

  // Clear NaOH column inside burette (drops slightly as volume increases).
  const burFillTop = lerp(burTop + 26 * scale, burTop + 72 * scale, clamp((volume - 18) / 7, 0, 1));
  ctx.fillStyle = 'rgba(205, 228, 248, 0.25)';
  ctx.fillRect(cx - burHalfW + 1.5, burFillTop, (burHalfW - 1.5) * 2, burBottom - burFillTop);

  // Burette meniscus.
  ctx.strokeStyle = 'rgba(230, 244, 255, 0.72)';
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.moveTo(cx - burHalfW + 2, burFillTop);
  ctx.quadraticCurveTo(cx, burFillTop + 4 * scale, cx + burHalfW - 2, burFillTop);
  ctx.stroke();

  // Burette glass tube + tapered tip.
  ctx.beginPath();
  ctx.moveTo(cx - burHalfW, burTop);
  ctx.lineTo(cx - burHalfW, burBottom);
  ctx.lineTo(cx - 2.5 * scale, burTipY);
  ctx.lineTo(cx + 2.5 * scale, burTipY);
  ctx.lineTo(cx + burHalfW, burBottom);
  ctx.lineTo(cx + burHalfW, burTop);
  ctx.strokeStyle = 'rgba(220, 235, 250, 0.58)';
  ctx.lineWidth = 1.8 * scale;
  ctx.stroke();

  // Burette graduation ticks.
  ctx.strokeStyle = 'rgba(242, 239, 233, 0.42)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    const ty = burTop + 18 * scale + i * 10 * scale;
    if (ty > stopcockY - 16 * scale) break;
    const tickLen = i % 5 === 0 ? 10 * scale : 5 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - burHalfW, ty);
    ctx.lineTo(cx - burHalfW + tickLen, ty);
    ctx.stroke();
  }

  // PTFE stopcock valve (rotates vertical = open, horizontal = closed at endpoint).
  ctx.save();
  ctx.translate(cx, stopcockY);
  ctx.fillStyle = '#e8ecf2';
  ctx.beginPath();
  ctx.roundRect(-14 * scale, -5 * scale, 28 * scale, 10 * scale, 3 * scale);
  ctx.fill();
  ctx.translate(-18 * scale, 0);
  ctx.rotate(lerp(Math.PI * 0.5, 0, stopcockClosed));
  ctx.fillStyle = '#c8a258';
  ctx.beginPath();
  ctx.roundRect(-12 * scale, -3.5 * scale, 24 * scale, 7 * scale, 3 * scale);
  ctx.fill();
  ctx.restore();

  // --- Falling base drop from burette tip ---------------------------------------------------
  if (activeDrops > 0.05) {
    if (dropCycle < 0.38) {
      const fallU = dropCycle / 0.38;
      const dropY = lerp(burTipY + 3 * scale, liquidTopY + 3 * scale, fallU * fallU);
      const dropR = 4.2 * scale;
      ctx.fillStyle = 'rgba(235, 246, 255, 0.92)';
      ctx.beginPath();
      ctx.moveTo(cx, dropY - dropR * 1.9);
      ctx.bezierCurveTo(cx + dropR * 1.2, dropY, cx + dropR, dropY + dropR * 1.2, cx, dropY + dropR * 1.2);
      ctx.bezierCurveTo(cx - dropR, dropY + dropR * 1.2, cx - dropR * 1.2, dropY, cx, dropY - dropR * 1.9);
      ctx.fill();
    } else if (dropCycle < 0.55) {
      // Crisp splash ring at the liquid surface.
      const splashU = (dropCycle - 0.38) / 0.17;
      ctx.strokeStyle = `rgba(255, 145, 205, ${((1 - splashU) * 0.8).toFixed(3)})`;
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.ellipse(cx, liquidTopY + vortexDepth, (6 + splashU * 26) * scale, (2 + splashU * 6) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reduced) draw(STAGE_ENDPOINT + 0.6);
});

// Paint first frame synchronously so the canvas is never blank before RAF.
draw(reduced ? STAGE_ENDPOINT + 0.6 : 0.18);

if (!reduced) {
  let startTime = 0;
  const tick = (now) => {
    if (!startTime) startTime = now;
    const elapsed = ((now - startTime) / 1000) % CYCLE;
    draw(elapsed);
    requestAnimationFrame(tick);
  };
  document.fonts.ready.then(() => {
    startTime = performance.now();
    requestAnimationFrame(tick);
  });
}
