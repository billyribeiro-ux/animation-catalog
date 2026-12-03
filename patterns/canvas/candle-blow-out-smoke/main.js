/**
 * Candle blow-out and curling smoke wisp on 2D canvas.
 *
 * Driven purely by a wall-clock cycle so every phase reads cleanly: a warm beeswax flame
 * bends sharply under a passing breath puff, extinguishes into a glowing red ember on the
 * charred wick, and sends up a sinuous ribbon of laminar-to-turbulent silver-blue smoke.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 4.8; // total seconds per lit -> blow-out -> curling smoke loop
const PUFF_START = 0.65; // seconds when the breath gust arrives from the left
const EXTINGUISH_AT = 1.52; // seconds when the flame snaps out and smoke begins rising
const SMOKE_SPEED = 165; // upward buoyancy speed of the smoke ribbon in px/s at 1280x720
const CURL_AMP = 46; // lateral curl amplitude of the rising smoke eddies
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateOut = document.querySelector('[data-state]');
const dotEl = document.querySelector('[data-dot]');

function makeSprite(stops) {
  const s = document.createElement('canvas');
  s.width = 96;
  s.height = 96;
  const gctx = s.getContext('2d');
  const grad = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [o, c] of stops) grad.addColorStop(o, c);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 96, 96);
  return s;
}

const warmHalo = makeSprite([
  [0, 'rgba(255, 206, 120, 0.56)'],
  [0.32, 'rgba(255, 148, 56, 0.22)'],
  [0.7, 'rgba(180, 74, 18, 0.05)'],
  [1, 'rgba(13, 12, 12, 0)'],
]);

const smokePuff = makeSprite([
  [0, 'rgba(210, 222, 236, 0.34)'],
  [0.45, 'rgba(168, 182, 202, 0.16)'],
  [1, 'rgba(120, 134, 152, 0)'],
]);

const emberGlow = makeSprite([
  [0, 'rgba(255, 188, 92, 0.95)'],
  [0.38, 'rgba(235, 68, 22, 0.55)'],
  [1, 'rgba(120, 18, 6, 0)'],
]);

let width = 1280;
let height = 720;
let scale = 1;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function drawCandle(cx, topY, lightAmt) {
  const cw = 76 * scale;
  const ch = height - topY + 20;

  // Brass saucer rim at bottom of candle.
  const baseY = Math.min(height * 0.94, topY + 235 * scale);
  const saucerGrad = ctx.createLinearGradient(cx - 88 * scale, 0, cx + 88 * scale, 0);
  saucerGrad.addColorStop(0, '#2a1f16');
  saucerGrad.addColorStop(0.32, '#9a7548');
  saucerGrad.addColorStop(0.55, '#d6b27d');
  saucerGrad.addColorStop(0.82, '#694b2a');
  saucerGrad.addColorStop(1, '#1f1610');
  ctx.fillStyle = saucerGrad;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 8 * scale, 88 * scale, 18 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hand-dipped beeswax pillar with subsurface scattering from the flame.
  const waxGrad = ctx.createLinearGradient(cx - cw * 0.5, topY, cx + cw * 0.5, topY);
  const warmBoost = Math.round(lightAmt * 42);
  waxGrad.addColorStop(0, `rgb(${76 + warmBoost}, ${68 + Math.round(warmBoost * 0.7)}, ${60 + Math.round(warmBoost * 0.35)})`);
  waxGrad.addColorStop(0.35, `rgb(${198 + Math.round(lightAmt * 46)}, ${182 + Math.round(lightAmt * 40)}, ${158 + Math.round(lightAmt * 22)})`);
  waxGrad.addColorStop(0.75, `rgb(${150 + Math.round(lightAmt * 38)}, ${134 + Math.round(lightAmt * 30)}, ${114 + Math.round(lightAmt * 14)})`);
  waxGrad.addColorStop(1, '#3b332c');

  ctx.fillStyle = waxGrad;
  ctx.beginPath();
  ctx.roundRect(cx - cw * 0.5, topY, cw, Math.min(ch, baseY - topY + 8 * scale), [10 * scale, 10 * scale, 4 * scale, 4 * scale]);
  ctx.fill();

  // Warm translucent wax glow near the upper melt pool when lit.
  if (lightAmt > 0.02) {
    const subGrad = ctx.createLinearGradient(cx, topY, cx, topY + 95 * scale);
    subGrad.addColorStop(0, `rgba(255, 198, 112, ${lightAmt * 0.55})`);
    subGrad.addColorStop(1, 'rgba(255, 160, 72, 0)');
    ctx.fillStyle = subGrad;
    ctx.fillRect(cx - cw * 0.5, topY, cw, 95 * scale);
  }

  // Concave melted wax dish at the top of the pillar.
  ctx.fillStyle = lightAmt > 0.1 ? '#ecd4ae' : '#9c9286';
  ctx.beginPath();
  ctx.ellipse(cx, topY + 3 * scale, cw * 0.48, 9.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = lightAmt > 0.1 ? '#b98952' : '#4a433c';
  ctx.beginPath();
  ctx.ellipse(cx, topY + 4 * scale, cw * 0.33, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wax drip bead on the left side of the pillar.
  ctx.fillStyle = lightAmt > 0.1 ? '#d8c2a1' : '#857c72';
  ctx.beginPath();
  ctx.moveTo(cx - cw * 0.34, topY + 7 * scale);
  ctx.quadraticCurveTo(cx - cw * 0.36, topY + 38 * scale, cx - cw * 0.3, topY + 42 * scale);
  ctx.quadraticCurveTo(cx - cw * 0.24, topY + 38 * scale, cx - cw * 0.26, topY + 8 * scale);
  ctx.closePath();
  ctx.fill();

  // Curved braided charcoal wick.
  ctx.strokeStyle = '#1d1816';
  ctx.lineWidth = 3.2 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, topY + 3 * scale);
  ctx.quadraticCurveTo(cx - 2 * scale, topY - 10 * scale, cx + 3 * scale, topY - 22 * scale);
  ctx.stroke();

  return { wx: cx + 3 * scale, wy: topY - 22 * scale };
}

function drawFlame(wx, wy, bend, shrink, t) {
  const fh = (88 * shrink + Math.sin(t * 24) * 3.5) * scale;
  const fw = 22 * shrink * scale;
  const leanX = bend * 78 * scale;
  const leanY = bend * 22 * scale;
  const sway = Math.sin(t * 19) * (3 + bend * 6) * scale;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft warm illumination halo around the flame.
  const haloR = (260 * shrink) * scale;
  ctx.drawImage(warmHalo, wx + leanX * 0.3 - haloR, wy - fh * 0.45 - haloR, haloR * 2, haloR * 2);

  // Outer golden-amber teardrop flame.
  const tipX = wx + leanX + sway;
  const tipY = wy - fh + leanY;
  const outerGrad = ctx.createLinearGradient(wx, wy, tipX, tipY);
  outerGrad.addColorStop(0, 'rgba(80, 140, 255, 0.72)');
  outerGrad.addColorStop(0.22, 'rgba(255, 168, 52, 0.86)');
  outerGrad.addColorStop(0.75, 'rgba(255, 224, 134, 0.94)');
  outerGrad.addColorStop(1, 'rgba(255, 148, 38, 0.55)');

  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(wx, wy + 5 * scale);
  ctx.bezierCurveTo(
    wx - fw + leanX * 0.18,
    wy - fh * 0.25,
    tipX - fw * 0.45,
    tipY + fh * 0.32,
    tipX,
    tipY
  );
  ctx.bezierCurveTo(
    tipX + fw * 0.28,
    tipY + fh * 0.42,
    wx + fw + leanX * 0.4,
    wy - fh * 0.2,
    wx,
    wy + 5 * scale
  );
  ctx.closePath();
  ctx.fill();

  // Bright incandescent cream-white inner core.
  const innerTipX = wx + leanX * 0.62 + sway * 0.5;
  const innerTipY = wy - fh * 0.62 + leanY * 0.6;
  ctx.fillStyle = 'rgba(255, 252, 232, 0.94)';
  ctx.beginPath();
  ctx.moveTo(wx, wy + 1 * scale);
  ctx.bezierCurveTo(wx - fw * 0.48, wy - fh * 0.2, innerTipX - fw * 0.22, innerTipY + fh * 0.16, innerTipX, innerTipY);
  ctx.bezierCurveTo(innerTipX + fw * 0.22, innerTipY + fh * 0.2, wx + fw * 0.48, wy - fh * 0.18, wx, wy + 1 * scale);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawBreathPuff(wx, wy, puffProgress) {
  if (puffProgress <= 0 || puffProgress >= 1) return;
  const env = Math.sin(puffProgress * Math.PI);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const yOff = (-28 + i * 18) * scale;
    const xStart = wx - (230 - puffProgress * 160 + i * 18) * scale;
    const len = (75 + (i % 2) * 32) * scale;
    ctx.strokeStyle = `rgba(218, 228, 240, ${env * (0.28 - i * 0.04)})`;
    ctx.lineWidth = (2.2 - i * 0.3) * scale;
    ctx.beginPath();
    ctx.moveTo(xStart, wy - 20 * scale + yOff);
    ctx.quadraticCurveTo(xStart + len * 0.5, wy - 26 * scale + yOff, xStart + len, wy - 18 * scale + yOff);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSmokePlume(wx, wy, smokeAge) {
  if (smokeAge <= 0) return;

  // Height that the continuous smoke ribbon has climbed since extinguish.
  const maxRise = Math.min(wy + 60 * scale, smokeAge * SMOKE_SPEED * scale);
  const samples = 58;
  const fadeOut = smokeAge > 2.75 ? clamp01(1 - (smokeAge - 2.75) / 0.55) : 1;

  // Compute laminar-to-turbulent centerline with rightward residual breath drift + rising curls.
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const frac = i / samples; // 0 = wick tip, 1 = leading top tip of smoke plume
    const rise = frac * maxRise;
    const hNorm = rise / (340 * scale);
    // Initial breath momentum bends the lower stem gently right, then buoyancy curls it into eddies.
    const drift = Math.sin(Math.min(1, hNorm * 1.4) * Math.PI * 0.5) * 48 * scale * Math.exp(-smokeAge * 0.25);
    const curlEnv = Math.pow(Math.min(1, hNorm), 1.35);
    const wave1 = Math.sin(hNorm * 6.8 - smokeAge * 2.8) * CURL_AMP * curlEnv * scale;
    const wave2 = Math.cos(hNorm * 12.2 - smokeAge * 4.4) * (CURL_AMP * 0.34) * curlEnv * scale;
    const x = wx + drift + wave1 + wave2;
    const y = wy - rise;
    pts.push({ x, y, hNorm, frac });
  }

  // Soft volumetric smoke puffs expanding and thinning as they ascend.
  for (let i = 1; i <= samples; i += 2) {
    const pt = pts[i];
    const spread = (10 + pt.hNorm * 58) * scale;
    const tipFade = Math.sin(Math.min(1, (1 - pt.frac) * 3.8) * Math.PI * 0.5);
    const alpha = Math.max(0, (0.58 - pt.hNorm * 0.34) * tipFade * fadeOut);
    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    ctx.drawImage(smokePuff, pt.x - spread, pt.y - spread, spread * 2, spread * 2);
  }
  ctx.globalAlpha = 1;

  // Delicate silky dual-strand laminar smoke filaments inside the vapor cloud.
  for (let strand = 0; strand < 3; strand++) {
    const phase = strand * 1.9;
    const offsetScale = (strand - 1) * 9 * scale;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const pt = pts[i];
      const braid = Math.sin(pt.hNorm * 9.5 - smokeAge * 3.5 + phase) * offsetScale * Math.min(1, pt.hNorm * 1.4);
      const sx = pt.x + braid;
      const sy = pt.y;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    const strandGrad = ctx.createLinearGradient(wx, wy, wx, wy - Math.max(40, maxRise));
    strandGrad.addColorStop(0, `rgba(232, 240, 248, ${0.68 * fadeOut})`);
    strandGrad.addColorStop(0.48, `rgba(196, 210, 228, ${0.42 * fadeOut})`);
    strandGrad.addColorStop(1, 'rgba(170, 186, 206, 0)');
    ctx.strokeStyle = strandGrad;
    ctx.lineWidth = (strand === 1 ? 2.4 : 1.5) * scale;
    ctx.stroke();
  }
}

function render(nowSec) {
  const t = nowSec % CYCLE;
  const cx = width * 0.65;
  const topY = height * 0.63;

  ctx.fillStyle = '#0d0c0c';
  ctx.fillRect(0, 0, width, height);

  const isLit = t < EXTINGUISH_AT;
  const puffProg = clamp01((t - PUFF_START) / (EXTINGUISH_AT - PUFF_START));
  const bend = isLit ? Math.pow(puffProg, 1.35) * 0.95 + Math.sin(t * 7) * 0.04 : 0;
  const shrink = isLit ? 1 - Math.pow(puffProg, 2.4) * 0.52 : 0;
  const lightAmt = isLit ? shrink : Math.max(0, 0.25 * Math.exp(-(t - EXTINGUISH_AT) * 2.2));

  const { wx, wy } = drawCandle(cx, topY, lightAmt);

  if (isLit) {
    drawFlame(wx, wy, bend, shrink, t);
    drawBreathPuff(wx, wy, puffProg);
    stateOut.textContent = puffProg > 0.05 ? 'BREATH PUFF · BENDING FLAME' : 'STEADY BEESWAX FLAME';
    dotEl.style.background = '#f5b963';
  } else {
    const smokeAge = t - EXTINGUISH_AT;
    drawSmokePlume(wx, wy, smokeAge);

    // Glowing red-orange wick ember cooling slowly after blow-out.
    const emberHeat = Math.exp(-smokeAge * 0.85);
    if (emberHeat > 0.04) {
      const er = (14 + emberHeat * 14) * scale;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = emberHeat;
      ctx.drawImage(emberGlow, wx - er, wy - er, er * 2, er * 2);
      ctx.restore();
    }

    stateOut.textContent = smokeAge < 0.7 ? 'EXTINGUISHED · GLOWING EMBER' : 'CURLING SMOKE WISP';
    dotEl.style.background = smokeAge < 0.7 ? '#e85a2c' : '#a7b6c8';
  }
}

new ResizeObserver(resize).observe(hero);
resize();
render(0.85);

const startMs = performance.now();
function frame(nowMs) {
  render((nowMs - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
