/**
 * Hot Ice Acetate Column.
 *
 * A supercooled sodium acetate solution waits inside a borosilicate flask. Clicking the
 * trigger drops a seed crystal into the liquid, firing a bright nucleation starburst and
 * growing a faceted white exothermic crystal column all the way up to the lid.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_DURATION = 0.35; // seconds for the seed crystal to fall into the liquid
const GROW_DURATION = 1.32; // seconds for the crystalline column to reach the lid
const FLASH_DURATION = 1.15; // seconds the nucleation flash illuminates the flask
const FACET_CLUSTERS = 44; // radiating needle-facet clusters along the column
const BASE_TEMP_C = 21.0; // supercooled liquid temperature
const PEAK_TEMP_C = 54.2; // exothermic crystallisation peak
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const triggerBtn = document.querySelector('[data-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const tempEl = document.querySelector('[data-temp]');
const phaseEl = document.querySelector('[data-phase]');
const heightEl = document.querySelector('[data-height]');
const dotEl = document.querySelector('[data-dot]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Deterministic PRNG for crystal facet geometry and micro-bubbles.
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake soft radial glow sprites once so the render loop allocates nothing.
function makeGlowSprite(size, innerColor, midColor, outerColor) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, midColor);
  grad.addColorStop(1, outerColor);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const flashSprite = makeGlowSprite(
  256,
  'rgba(255, 255, 255, 1)',
  'rgba(184, 232, 255, 0.55)',
  'rgba(120, 195, 255, 0)'
);
const heatSprite = makeGlowSprite(
  256,
  'rgba(255, 186, 112, 0.85)',
  'rgba(255, 134, 62, 0.28)',
  'rgba(255, 100, 30, 0)'
);

// Pre-generate crystal needle clusters from bottom (yNorm = 0) to lid (yNorm = 1).
const clusters = [];
for (let i = 0; i < FACET_CLUSTERS; i++) {
  const t = i / (FACET_CLUSTERS - 1);
  const spreadX = (rand() - 0.5) * 0.62 * (1 - t * 0.42);
  const needles = [];
  const count = 9 + Math.floor(rand() * 7);
  for (let n = 0; n < count; n++) {
    const angle = (n / count) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const len = 0.055 + rand() * 0.115 * (1 - t * 0.28);
    const width = 0.012 + rand() * 0.018;
    const shade = rand();
    needles.push({ angle, len, width, shade });
  }
  clusters.push({
    t,
    xNorm: spreadX,
    yNorm: t,
    scale: 0.72 + rand() * 0.55,
    needles,
  });
}

// Pre-generate subtle suspended motes in the liquid and condensation droplets on the upper glass.
const motes = Array.from({ length: 28 }, () => ({
  x: (rand() - 0.5) * 0.78,
  y: 0.08 + rand() * 0.78,
  r: 1.1 + rand() * 1.8,
  speed: 0.4 + rand() * 0.7,
  phase: rand() * Math.PI * 2,
}));

const droplets = Array.from({ length: 34 }, () => ({
  x: (rand() - 0.5) * 0.76,
  y: 0.62 + rand() * 0.36,
  r: 1.2 + rand() * 2.2,
}));

// Simulation state.
let width = 1280;
let height = 720;
let dpr = 1;
let state = 'liquid'; // 'liquid' | 'crystallising' | 'solid'
let triggerTimeSec = -1;
let lastPhaseText = '';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x) {
  const t = clamp(x, 0, 1);
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width || window.innerWidth);
  height = Math.max(1, rect.height || window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function traceFlaskBody(c, cx, topY, botY, neckW, bodyW) {
  const h = botY - topY;
  const shoulderY = topY + h * 0.24;
  const cornerR = bodyW * 0.14;
  const halfNeck = neckW * 0.5;
  const halfBody = bodyW * 0.5;

  c.beginPath();
  c.moveTo(cx - halfNeck, topY);
  c.lineTo(cx - halfNeck, topY + h * 0.12);
  c.bezierCurveTo(
    cx - halfNeck,
    shoulderY - h * 0.04,
    cx - halfBody,
    shoulderY,
    cx - halfBody,
    shoulderY + h * 0.12
  );
  c.lineTo(cx - halfBody, botY - cornerR);
  c.quadraticCurveTo(cx - halfBody, botY, cx - halfBody + cornerR, botY);
  c.lineTo(cx + halfBody - cornerR, botY);
  c.quadraticCurveTo(cx + halfBody, botY, cx + halfBody, botY - cornerR);
  c.lineTo(cx + halfBody, shoulderY + h * 0.12);
  c.bezierCurveTo(
    cx + halfBody,
    shoulderY,
    cx + halfNeck,
    shoulderY - h * 0.04,
    cx + halfNeck,
    topY + h * 0.12
  );
  c.lineTo(cx + halfNeck, topY);
  c.closePath();
}

function drawFrame(nowSec) {
  ctx.clearRect(0, 0, width, height);

  // Compute progression based on wall-clock seconds since click.
  let elapsed = 0;
  let dropP = 0;
  let growP = 0;
  let flashP = 0;
  let heatP = 0;

  if (state === 'crystallising' && triggerTimeSec >= 0) {
    elapsed = Math.max(0, nowSec - triggerTimeSec);
    dropP = clamp(elapsed / DROP_DURATION, 0, 1);
    const afterDrop = Math.max(0, elapsed - DROP_DURATION);
    growP = smoothstep(0, GROW_DURATION, afterDrop);
    // Nucleation starburst flares on seed impact and stays bright through mid-growth.
    const flashIn = smoothstep(0, 0.14, afterDrop);
    const flashOut = 1 - smoothstep(0.72, FLASH_DURATION, afterDrop);
    flashP = flashIn * flashOut;
    heatP = smoothstep(0.08, GROW_DURATION * 0.96, afterDrop);
    if (afterDrop >= GROW_DURATION + 0.12) {
      state = 'solid';
    }
  } else if (state === 'solid') {
    dropP = 1;
    growP = 1;
    flashP = 0;
    heatP = 1;
  }

  // Update DOM readouts cleanly.
  const temp = BASE_TEMP_C + (PEAK_TEMP_C - BASE_TEMP_C) * heatP;
  tempEl.textContent = `${temp.toFixed(1)} °C`;
  tempEl.classList.toggle('warm', heatP > 0.25);
  heightEl.textContent = `${Math.round(growP * 100)}%`;
  const phaseText = state === 'liquid' ? 'LIQUID' : growP < 0.98 ? 'SEEDING' : 'SOLID';
  if (phaseText !== lastPhaseText) {
    phaseEl.textContent = phaseText;
    dotEl.classList.toggle('hot', phaseText !== 'LIQUID');
    btnLabel.textContent = state === 'liquid' ? 'Drop seed crystal' : 'Re-melt solution';
    lastPhaseText = phaseText;
  }

  // Flask geometry positioned in the right visual field, well clear of the copy column.
  const isCompact = width < 820;
  const cx = isCompact ? width * 0.5 : width * 0.7;
  const flaskH = Math.min(height * 0.72, width * 0.48);
  const bodyW = flaskH * 0.58;
  const neckW = bodyW * 0.44;
  const topY = isCompact ? height * 0.34 : (height - flaskH) * 0.52;
  const botY = topY + flaskH;
  const liquidTopY = topY + flaskH * 0.24;
  const liquidBotY = botY - flaskH * 0.03;
  const liquidH = liquidBotY - liquidTopY;

  // Lab bench surface & ambient exothermic spill on bench.
  const benchY = botY + 8;
  const benchGrad = ctx.createLinearGradient(0, benchY - 24, 0, height);
  benchGrad.addColorStop(0, 'rgba(20, 31, 46, 0.55)');
  benchGrad.addColorStop(0.2, 'rgba(13, 21, 33, 0.92)');
  benchGrad.addColorStop(1, 'rgba(8, 12, 19, 1)');
  ctx.fillStyle = benchGrad;
  ctx.fillRect(0, benchY - 12, width, height - benchY + 12);

  // Subtle horizontal bench hairline.
  ctx.strokeStyle = 'rgba(155, 198, 235, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - bodyW * 1.15, benchY - 12);
  ctx.lineTo(cx + bodyW * 1.15, benchY - 12);
  ctx.stroke();

  // Contact shadow under flask.
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 12, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx, botY + 4, bodyW * 0.52, bodyW * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Exothermic warm aura behind flask as crystallisation releases heat.
  if (heatP > 0.01) {
    const auraR = flaskH * (0.55 + heatP * 0.22);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.28 * heatP;
    ctx.drawImage(heatSprite, cx - auraR, topY + flaskH * 0.55 - auraR, auraR * 2, auraR * 2);
    ctx.restore();
  }

  // Back glass fill of flask.
  ctx.save();
  traceFlaskBody(ctx, cx, topY, botY, neckW, bodyW);
  const glassBack = ctx.createLinearGradient(cx - bodyW * 0.5, topY, cx + bodyW * 0.5, botY);
  glassBack.addColorStop(0, 'rgba(160, 210, 250, 0.08)');
  glassBack.addColorStop(0.5, 'rgba(18, 30, 48, 0.32)');
  glassBack.addColorStop(1, 'rgba(160, 210, 250, 0.11)');
  ctx.fillStyle = glassBack;
  ctx.fill();
  ctx.clip();

  // Supercooled sodium acetate liquid fill.
  const liqGrad = ctx.createLinearGradient(cx - bodyW * 0.5, liquidTopY, cx + bodyW * 0.5, botY);
  liqGrad.addColorStop(0, 'rgba(130, 196, 240, 0.28)');
  liqGrad.addColorStop(0.45, 'rgba(72, 134, 184, 0.20)');
  liqGrad.addColorStop(1, 'rgba(148, 214, 255, 0.34)');
  ctx.fillStyle = liqGrad;
  ctx.fillRect(cx - bodyW * 0.55, liquidTopY, bodyW * 1.1, botY - liquidTopY + 4);

  // Subtle vertical caustic sheen inside liquid.
  const shimmerX = cx - bodyW * 0.22 + Math.sin(nowSec * 0.9) * (reduced ? 0 : 6);
  ctx.fillStyle = 'rgba(205, 238, 255, 0.09)';
  ctx.fillRect(shimmerX, liquidTopY, bodyW * 0.12, liquidH);

  // Suspended translucent micro-motes in the still liquid.
  const liquidAlpha = 1 - smoothstep(0.1, 0.85, growP);
  if (liquidAlpha > 0.02) {
    ctx.fillStyle = `rgba(210, 240, 255, ${(0.34 * liquidAlpha).toFixed(3)})`;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const drift = reduced ? 0 : Math.sin(nowSec * m.speed + m.phase) * 5;
      const mx = cx + m.x * bodyW * 0.5 + drift;
      const my = liquidBotY - m.y * liquidH;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Liquid meniscus ellipse.
  const meniscusWave = reduced ? 0 : Math.sin(nowSec * 1.8) * 1.4;
  ctx.strokeStyle = 'rgba(210, 242, 255, 0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, liquidTopY + meniscusWave, bodyW * 0.44, bodyW * 0.055, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Falling seed crystal before nucleation impact.
  const nucY = liquidBotY - liquidH * 0.12;
  if (state === 'liquid' || (state === 'crystallising' && dropP < 1)) {
    const startY = topY + flaskH * 0.07;
    const fallEase = dropP * dropP;
    const seedY = state === 'liquid' ? startY + (reduced ? 0 : Math.sin(nowSec * 2.4) * 2.5) : startY + (nucY - startY) * fallEase;
    ctx.save();
    ctx.translate(cx, seedY);
    ctx.rotate(Math.PI * 0.25 + dropP * 2.2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(184, 232, 255, 0.95)';
    ctx.shadowBlur = 12;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }

  // Radiating crystalline acetate column growing from bottom to lid!
  if (growP > 0.005) {
    const colBotY = liquidBotY + 4;
    const colMaxH = colBotY - (topY + flaskH * 0.04); // reaches all the way into the neck/lid
    const currentTopY = colBotY - colMaxH * growP;

    // Warm exothermic core glow behind the white facets.
    const coreW = bodyW * 0.46;
    const coreGrad = ctx.createLinearGradient(cx, colBotY, cx, currentTopY);
    coreGrad.addColorStop(0, `rgba(255, 180, 108, ${(0.34 * heatP).toFixed(3)})`);
    coreGrad.addColorStop(0.55, `rgba(232, 245, 255, 0.55)`);
    coreGrad.addColorStop(1, `rgba(255, 255, 255, 0.72)`);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(cx - coreW, colBotY);
    ctx.lineTo(cx - coreW * (0.88 - growP * 0.42), currentTopY + 18);
    ctx.quadraticCurveTo(cx, currentTopY - 8, cx + coreW * (0.88 - growP * 0.42), currentTopY + 18);
    ctx.lineTo(cx + coreW, colBotY);
    ctx.closePath();
    ctx.fill();

    // Draw radiating facet needle clusters up to growP.
    for (let i = 0; i < clusters.length; i++) {
      const cl = clusters[i];
      if (cl.t > growP + 0.03) continue;
      const localGrowth = smoothstep(cl.t - 0.04, cl.t + 0.14, growP);
      if (localGrowth <= 0.01) continue;

      // Narrow smoothly as the column enters the flask neck near the lid.
      const neckTaper = cl.yNorm > 0.72 ? 1 - smoothstep(0.72, 0.96, cl.yNorm) * 0.58 : 1;
      const clX = cx + cl.xNorm * bodyW * 0.5 * neckTaper;
      const clY = colBotY - cl.yNorm * colMaxH;

      ctx.save();
      ctx.translate(clX, clY);
      const s = flaskH * cl.scale * localGrowth * (0.85 + 0.15 * neckTaper);

      for (let n = 0; n < cl.needles.length; n++) {
        const nd = cl.needles[n];
        const len = nd.len * s;
        const hw = nd.width * s;

        ctx.save();
        ctx.rotate(nd.angle);

        // Two-tone crystal facet (bright lit bevel + cool ice shadow bevel).
        const warmMix = heatP * (1 - cl.yNorm * 0.75) * 0.35;
        if (nd.shade > 0.62) {
          ctx.fillStyle = `rgba(255, ${Math.round(252 - warmMix * 30)}, ${Math.round(248 - warmMix * 65)}, 0.94)`;
        } else if (nd.shade > 0.28) {
          ctx.fillStyle = `rgba(218, 238, 255, 0.86)`;
        } else {
          ctx.fillStyle = `rgba(148, 194, 232, 0.72)`;
        }

        ctx.beginPath();
        ctx.moveTo(0, -hw * 0.45);
        ctx.lineTo(len * 0.74, -hw);
        ctx.lineTo(len, 0);
        ctx.lineTo(len * 0.74, hw);
        ctx.lineTo(0, hw * 0.45);
        ctx.closePath();
        ctx.fill();

        // Specular ridge along the needle spine.
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len * 0.95, 0);
        ctx.stroke();

        ctx.restore();
      }
      ctx.restore();
    }

    // Active crystallisation front ring while building.
    if (growP > 0.04 && growP < 0.97) {
      const frontR = bodyW * (0.42 - growP * 0.12);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.78;
      ctx.drawImage(flashSprite, cx - frontR, currentTopY - frontR * 0.55, frontR * 2, frontR * 1.1);
      ctx.restore();
    }
  }

  // Seeding nucleation flash starburst & expanding shockwave rings.
  if (flashP > 0.01) {
    const fRadius = bodyW * (0.55 + (1 - flashP) * 0.65);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, flashP * 1.15);
    ctx.drawImage(flashSprite, cx - fRadius, nucY - fRadius, fRadius * 2, fRadius * 2);

    // Radiating needle flash rays.
    ctx.strokeStyle = `rgba(232, 248, 255, ${(0.88 * flashP).toFixed(3)})`;
    ctx.lineWidth = 2;
    for (let r = 0; r < 16; r++) {
      const a = (r / 16) * Math.PI * 2;
      const rayLen = bodyW * (0.28 + (r % 2) * 0.24) * (0.5 + 0.6 * (1 - flashP * 0.4));
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 8, nucY + Math.sin(a) * 8);
      ctx.lineTo(cx + Math.cos(a) * rayLen, nucY + Math.sin(a) * rayLen);
      ctx.stroke();
    }

    // Concentric phase-change shockwave ring.
    const ringR = bodyW * (0.14 + (1 - flashP) * 0.58);
    ctx.strokeStyle = `rgba(184, 232, 255, ${(0.65 * flashP).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, nucY, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Condensation beads on the upper glass shoulder as heat releases.
  if (heatP > 0.15) {
    const dropAlpha = smoothstep(0.15, 0.9, heatP) * 0.55;
    ctx.fillStyle = `rgba(225, 244, 255, ${dropAlpha.toFixed(3)})`;
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      const dx = cx + d.x * bodyW * 0.45;
      const dy = botY - d.y * flaskH;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore(); // end flask clip

  // Flask glass rim stroke and specular highlights.
  ctx.save();
  traceFlaskBody(ctx, cx, topY, botY, neckW, bodyW);
  ctx.strokeStyle = 'rgba(202, 230, 255, 0.52)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Left specular glass highlight.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - bodyW * 0.42, topY + flaskH * 0.38);
  ctx.lineTo(cx - bodyW * 0.42, botY - flaskH * 0.12);
  ctx.stroke();

  // Right subtle rim reflection.
  ctx.strokeStyle = 'rgba(184, 227, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + bodyW * 0.43, topY + flaskH * 0.42);
  ctx.lineTo(cx + bodyW * 0.43, botY - flaskH * 0.16);
  ctx.stroke();

  // Volumetric graduation ticks etched onto the glass.
  ctx.strokeStyle = 'rgba(205, 230, 252, 0.34)';
  ctx.fillStyle = 'rgba(205, 230, 252, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  const tickBaseX = cx + bodyW * 0.38;
  for (let m = 1; m <= 4; m++) {
    const ty = liquidBotY - (m / 4.4) * liquidH;
    const len = m % 2 === 0 ? 18 : 11;
    ctx.beginPath();
    ctx.moveTo(tickBaseX - len, ty);
    ctx.lineTo(tickBaseX, ty);
    ctx.stroke();
    if (m % 2 === 0) {
      ctx.fillText(`${m * 100}`, tickBaseX - len - 5, ty + 3);
    }
  }

  // Frosted glass lid / stopper on top of the neck.
  const lidW = neckW * 1.18;
  const lidH = flaskH * 0.055;
  const lidX = cx - lidW * 0.5;
  const lidY = topY - lidH * 0.72;
  const lidGrad = ctx.createLinearGradient(lidX, lidY, lidX + lidW, lidY);
  lidGrad.addColorStop(0, 'rgba(175, 208, 236, 0.48)');
  lidGrad.addColorStop(0.5, 'rgba(235, 246, 255, 0.72)');
  lidGrad.addColorStop(1, 'rgba(145, 180, 212, 0.45)');
  ctx.fillStyle = lidGrad;
  ctx.strokeStyle = 'rgba(220, 240, 255, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(lidX, lidY, lidW, lidH, 6);
  ctx.fill();
  ctx.stroke();

  // Rising heat-shimmer wisps above the lid once exothermic peak builds.
  if (heatP > 0.35 && !reduced) {
    const wispAlpha = smoothstep(0.35, 0.95, heatP) * 0.32;
    ctx.strokeStyle = `rgba(255, 206, 152, ${wispAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.8;
    for (let w = -1; w <= 1; w++) {
      const baseX = cx + w * neckW * 0.28;
      ctx.beginPath();
      for (let s = 0; s <= 10; s++) {
        const frac = s / 10;
        const wy = lidY - 8 - frac * flaskH * 0.14;
        const wx = baseX + Math.sin(nowSec * 3.2 + frac * 5.2 + w * 1.7) * (5 + frac * 5);
        if (s === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

function onTrigger() {
  const nowSec = performance.now() / 1000;
  if (state === 'liquid') {
    if (reduced) {
      state = 'solid';
      triggerTimeSec = nowSec - (DROP_DURATION + GROW_DURATION + 1);
    } else {
      state = 'crystallising';
      triggerTimeSec = nowSec;
    }
  } else {
    state = 'liquid';
    triggerTimeSec = -1;
  }
  drawFrame(nowSec);
}

triggerBtn.addEventListener('click', onTrigger);
window.addEventListener('resize', () => {
  resize();
  drawFrame(performance.now() / 1000);
});

resize();
drawFrame(performance.now() / 1000);

function tick(nowMs) {
  drawFrame(nowMs / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
