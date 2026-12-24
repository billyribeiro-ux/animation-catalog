/**
 * Electroplate Copper Key.
 *
 * A tarnished antique key hangs from a copper cathode hook inside a translucent bath-green
 * electrolyte tank. Cu2+ ions travel along curved electric current lines from two sacrificial
 * anodes as a luminous plating front sweeps down the key from hook to teeth, leaving a
 * mirror-bright copper finish.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 6.2; // seconds for one full dull -> plating front -> mirror finish cycle
const ION_COUNT = 84; // copper ions streaming along the current lines
const BUBBLE_COUNT = 68; // rising effervescent gas bubbles in the bath
const TARGET_MICRONS = 12.4; // copper deposit thickness at 100% mirror finish
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const micronsEl = document.querySelector('[data-microns]');
const pctEl = document.querySelector('[data-pct]');
const barEl = document.querySelector('[data-bar]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let seed = 8191;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake radial ion/front glow sprite once.
function makeGlow(size, c0, c1, c2) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const h = size * 0.5;
  const g = gctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, c0);
  g.addColorStop(0.4, c1);
  g.addColorStop(1, c2);
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const copperGlow = makeGlow(
  128,
  'rgba(255, 224, 188, 1)',
  'rgba(244, 148, 86, 0.45)',
  'rgba(220, 100, 40, 0)'
);
const emeraldGlow = makeGlow(
  192,
  'rgba(104, 240, 198, 0.52)',
  'rgba(36, 178, 140, 0.2)',
  'rgba(16, 100, 80, 0)'
);

// Pre-generate copper ions bound to left/right current streamlines.
const STREAM_LANES = 7;
const ions = Array.from({ length: ION_COUNT }, (_, i) => ({
  side: i % 2 === 0 ? -1 : 1,
  lane: i % STREAM_LANES,
  offset: rand(),
  speed: 0.36 + rand() * 0.28,
  r: 1.5 + rand() * 1.9,
}));

// Pre-generate rising bubble flecks in the bath-green electrolyte.
const bubbles = Array.from({ length: BUBBLE_COUNT }, () => ({
  xNorm: (rand() - 0.5) * 0.86,
  yNorm: rand(),
  r: 1.1 + rand() * 2.8,
  speed: 0.08 + rand() * 0.14,
  wobble: rand() * Math.PI * 2,
}));

let width = 1280;
let height = 720;
let dpr = 1;
let startSec = null;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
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

// Trace an ornate antique key silhouette centered on (cx, topY..botY).
function traceKeyPath(c, cx, topY, keyH) {
  const bowR = keyH * 0.175;
  const bowCy = topY + bowR;
  const holeR = bowR * 0.44;
  const shaftW = keyH * 0.056;
  const shaftTop = bowCy + bowR * 0.82;
  const shaftBot = topY + keyH * 0.96;
  const collarY = shaftTop + keyH * 0.06;
  const bitTop = topY + keyH * 0.72;
  const bitBot = topY + keyH * 0.92;
  const bitW = keyH * 0.165;

  c.beginPath();
  // Outer bow ring + trefoil shoulders
  c.arc(cx, bowCy, bowR, 0, Math.PI * 2, false);
  // Inner bow cutout (opposite winding for evenodd fill)
  c.moveTo(cx + holeR, bowCy);
  c.arc(cx, bowCy, holeR, 0, Math.PI * 2, true);

  // Decorative collar ring
  const colW = shaftW * 1.65;
  const colH = keyH * 0.036;
  c.roundRect(cx - colW * 0.5, collarY, colW, colH, 4);

  // Cylindrical shaft + rounded tip
  c.roundRect(cx - shaftW * 0.5, shaftTop, shaftW, shaftBot - shaftTop, shaftW * 0.45);

  // Warded key bit (notched teeth extending to the right)
  const bx = cx + shaftW * 0.35;
  const notchH = (bitBot - bitTop) / 5;
  c.moveTo(bx, bitTop);
  c.lineTo(bx + bitW, bitTop);
  c.lineTo(bx + bitW, bitTop + notchH * 1.45);
  c.lineTo(bx + bitW * 0.55, bitTop + notchH * 1.45);
  c.lineTo(bx + bitW * 0.55, bitTop + notchH * 2.25);
  c.lineTo(bx + bitW * 0.92, bitTop + notchH * 2.25);
  c.lineTo(bx + bitW * 0.92, bitTop + notchH * 3.3);
  c.lineTo(bx + bitW * 0.45, bitTop + notchH * 3.3);
  c.lineTo(bx + bitW * 0.45, bitTop + notchH * 4.0);
  c.lineTo(bx + bitW, bitTop + notchH * 4.0);
  c.lineTo(bx + bitW, bitBot);
  c.lineTo(bx, bitBot);
  c.closePath();
}

// Compute cubic Bezier point for current field lines from anode wall to key.
function evalCubic(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return (
    mt2 * mt * p0 +
    3 * mt2 * t * p1 +
    3 * mt * t2 * p2 +
    t2 * t * p3
  );
}

function drawFrame(nowSec) {
  if (startSec === null) startSec = nowSec;
  const elapsed = reduced ? 1.65 : (nowSec - startSec) % CYCLE_SECONDS;

  // Stage mapping across the 6.2s cycle:
  // 0.0 - 0.65s: dull tarnished key (0% -> 4%)
  // 0.65 - 2.65s: active plating front sweeping down from hook (4% -> 100%)
  // 2.65 - 5.10s: mirror finish held bright with specular sweep (100%)
  // 5.10 - 6.20s: smooth fade/reset back to dull key
  let plating = 0;
  let currentStrength = 0.25;
  let mirrorSweep = 0;

  if (elapsed < 0.65) {
    plating = smoothstep(0.1, 0.65, elapsed) * 0.04;
    currentStrength = 0.22 + 0.35 * smoothstep(0.0, 0.65, elapsed);
  } else if (elapsed < 2.65) {
    plating = 0.04 + 0.96 * smoothstep(0.65, 2.65, elapsed);
    currentStrength = 1.0;
  } else if (elapsed < 5.1) {
    plating = 1.0;
    currentStrength = 0.65 + 0.2 * Math.sin((elapsed - 2.65) * 3.5);
    mirrorSweep = (elapsed - 2.65) / 2.45;
  } else {
    plating = 1.0 - smoothstep(5.1, 6.1, elapsed);
    currentStrength = 0.25 * (1 - smoothstep(5.1, 5.9, elapsed));
  }

  // Update DOM readouts in lockstep.
  const pct = Math.round(plating * 100);
  pctEl.textContent = `${pct}%`;
  micronsEl.textContent = `${(plating * TARGET_MICRONS).toFixed(1)} µm`;
  barEl.style.width = `${pct}%`;
  stageEl.textContent = pct < 10 ? 'TARNISHED' : pct < 98 ? 'PLATING' : 'MIRROR';

  ctx.clearRect(0, 0, width, height);

  // Tank layout positioned on the right side, clear of the copy column.
  const isCompact = width < 820;
  const cx = isCompact ? width * 0.5 : width * 0.69;
  const tankH = Math.min(height * 0.78, width * 0.52);
  const tankW = tankH * 0.92;
  const tankLeft = cx - tankW * 0.5;
  const tankRight = cx + tankW * 0.5;
  const tankTop = isCompact ? height * 0.3 : (height - tankH) * 0.52;
  const tankBot = tankTop + tankH;
  const liquidTop = tankTop + tankH * 0.13;

  // Ambient emerald caustic glow behind tank.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.45 + 0.25 * currentStrength;
  const gR = tankW * 0.62;
  ctx.drawImage(emeraldGlow, cx - gR, tankTop + tankH * 0.48 - gR, gR * 2, gR * 2);
  ctx.restore();

  // Tank back glass & bath-green electrolyte liquid.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tankLeft, tankTop, tankW, tankH, 14);
  ctx.fillStyle = 'rgba(7, 26, 23, 0.78)';
  ctx.fill();
  ctx.clip();

  // Bath-green liquid gradient (rich verdigris / copper-sulfate teal).
  const bathGrad = ctx.createLinearGradient(cx, liquidTop, cx, tankBot);
  bathGrad.addColorStop(0, '#1e7a65');
  bathGrad.addColorStop(0.28, '#135648');
  bathGrad.addColorStop(0.75, '#0b352d');
  bathGrad.addColorStop(1, '#07221d');
  ctx.fillStyle = bathGrad;
  ctx.fillRect(tankLeft, liquidTop, tankW, tankBot - liquidTop);

  // Soft volumetric light shafts penetrating the bath from top.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let s = -1; s <= 1; s++) {
    const sx = cx + s * tankW * 0.22 + Math.sin(nowSec * 0.7 + s) * (reduced ? 0 : 8);
    const shaftGrad = ctx.createLinearGradient(sx, liquidTop, sx, tankBot);
    shaftGrad.addColorStop(0, 'rgba(130, 245, 206, 0.16)');
    shaftGrad.addColorStop(1, 'rgba(130, 245, 206, 0)');
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(sx - tankW * 0.07, liquidTop);
    ctx.lineTo(sx + tankW * 0.07, liquidTop);
    ctx.lineTo(sx + tankW * 0.14, tankBot);
    ctx.lineTo(sx - tankW * 0.14, tankBot);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Liquid meniscus surface wave.
  ctx.strokeStyle = 'rgba(165, 250, 224, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = tankLeft + u * tankW;
    const wave = reduced ? 0 : Math.sin(u * 10 + nowSec * 2.2) * 2.4;
    if (i === 0) ctx.moveTo(x, liquidTop + wave);
    else ctx.lineTo(x, liquidTop + wave);
  }
  ctx.stroke();

  // Sacrificial copper anode bars on left & right walls of the tank.
  const anodeW = tankW * 0.055;
  const anodeTop = tankTop + tankH * 0.06;
  const anodeBot = tankBot - tankH * 0.1;
  const anodeLX = tankLeft + tankW * 0.07;
  const anodeRX = tankRight - tankW * 0.07 - anodeW;
  [anodeLX, anodeRX].forEach((ax) => {
    const ag = ctx.createLinearGradient(ax, anodeTop, ax + anodeW, anodeTop);
    ag.addColorStop(0, '#6e2e16');
    ag.addColorStop(0.45, '#e88b57');
    ag.addColorStop(0.75, '#ffd0ad');
    ag.addColorStop(1, '#5a2310');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.roundRect(ax, anodeTop, anodeW, anodeBot - anodeTop, 4);
    ctx.fill();
  });

  // Key geometry suspended from cathode hook.
  const keyH = tankH * 0.66;
  const keyTop = liquidTop + tankH * 0.1;
  const keyBot = keyTop + keyH;
  const frontY = keyTop + keyH * plating;

  // Curved electric current field lines from both anodes to the key.
  const leftStartX = anodeLX + anodeW;
  const rightStartX = anodeRX;
  ctx.save();
  ctx.lineWidth = 1.25;
  for (let side of [-1, 1]) {
    const sx = side < 0 ? leftStartX : rightStartX;
    for (let l = 0; l < STREAM_LANES; l++) {
      const frac = l / (STREAM_LANES - 1);
      const sy = keyTop + frac * keyH * 0.94;
      const ex = cx + side * keyH * (frac < 0.3 ? 0.16 : 0.045);
      const ey = keyTop + frac * keyH * 0.92;
      const cp1x = sx + (ex - sx) * 0.42;
      const cp1y = sy + (frac - 0.5) * tankH * 0.08;
      const cp2x = sx + (ex - sx) * 0.72;
      const cp2y = ey;

      // Highlight field lines near the active plating front.
      const distToFront = Math.abs(ey - frontY) / keyH;
      const boost = plating > 0.04 && plating < 0.99 ? Math.max(0, 1 - distToFront * 3.2) : 0.25;
      const alpha = (0.11 + 0.26 * boost) * currentStrength;
      ctx.strokeStyle = `rgba(128, 245, 206, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Streaming Cu2+ copper ions traveling along the field lines.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < ions.length; i++) {
    const ion = ions[i];
    const frac = ion.lane / (STREAM_LANES - 1);
    const sx = ion.side < 0 ? leftStartX : rightStartX;
    const sy = keyTop + frac * keyH * 0.94;
    const ex = cx + ion.side * keyH * (frac < 0.3 ? 0.16 : 0.045);
    const ey = keyTop + frac * keyH * 0.92;
    const cp1x = sx + (ex - sx) * 0.42;
    const cp1y = sy + (frac - 0.5) * tankH * 0.08;
    const cp2x = sx + (ex - sx) * 0.72;
    const cp2y = ey;

    const u = (ion.offset + nowSec * ion.speed * (0.45 + 0.75 * currentStrength)) % 1;
    const ix = evalCubic(sx, cp1x, cp2x, ex, u);
    const iy = evalCubic(sy, cp1y, cp2y, ey, u);

    const fade = Math.sin(u * Math.PI) * currentStrength;
    if (fade < 0.05) continue;

    const glowR = ion.r * 3.6;
    ctx.globalAlpha = fade * 0.85;
    ctx.drawImage(copperGlow, ix - glowR, iy - glowR, glowR * 2, glowR * 2);

    ctx.globalAlpha = fade;
    ctx.fillStyle = '#ffe5cc';
    ctx.beginPath();
    ctx.arc(ix, iy, ion.r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Copper cathode suspension wire & hook descending from busbar into the key's bow.
  ctx.save();
  ctx.strokeStyle = '#f29f6d';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, tankTop - 6);
  ctx.lineTo(cx, keyTop - 10);
  ctx.arc(cx, keyTop + 6, 12, -Math.PI * 0.5, Math.PI * 0.65, false);
  ctx.stroke();
  ctx.restore();

  // --- Draw the Hero Key (Dual-layer: Tarnished base + Mirror-finish Copper clipped at frontY) ---
  // 1) Dull tarnished base key.
  ctx.save();
  traceKeyPath(ctx, cx, keyTop, keyH);
  const dullGrad = ctx.createLinearGradient(cx - keyH * 0.2, keyTop, cx + keyH * 0.22, keyBot);
  dullGrad.addColorStop(0, '#5c544b');
  dullGrad.addColorStop(0.45, '#3e3933');
  dullGrad.addColorStop(0.8, '#2b2824');
  dullGrad.addColorStop(1, '#4b453d');
  ctx.fillStyle = dullGrad;
  ctx.fill('evenodd');

  ctx.strokeStyle = 'rgba(135, 124, 112, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // 2) Fresh mirror-finish copper layer clipped above the wavy plating front.
  if (plating > 0.005) {
    ctx.save();
    // Clip to region above plating front.
    ctx.beginPath();
    ctx.moveTo(tankLeft, keyTop - 24);
    ctx.lineTo(tankRight, keyTop - 24);
    ctx.lineTo(tankRight, frontY);
    for (let s = 12; s >= 0; s--) {
      const fx = tankLeft + (s / 12) * tankW;
      const fy = frontY + Math.sin(s * 1.4 + nowSec * 6.5) * (plating < 0.99 ? 3.5 : 0);
      ctx.lineTo(fx, fy);
    }
    ctx.closePath();
    ctx.clip();

    traceKeyPath(ctx, cx, keyTop, keyH);
    const copGrad = ctx.createLinearGradient(cx - keyH * 0.22, keyTop, cx + keyH * 0.24, keyBot);
    copGrad.addColorStop(0, '#ffd4b5');
    copGrad.addColorStop(0.22, '#e37842');
    copGrad.addColorStop(0.42, '#fff0e2');
    copGrad.addColorStop(0.62, '#b94b21');
    copGrad.addColorStop(0.84, '#f7a16e');
    copGrad.addColorStop(1, '#ffe6d2');
    ctx.fillStyle = copGrad;
    ctx.fill('evenodd');

    // Moving mirror-finish specular glint across the polished copper.
    ctx.save();
    ctx.clip('evenodd');
    const glintY =
      plating >= 0.99
        ? keyTop - keyH * 0.2 + mirrorSweep * keyH * 1.5
        : frontY - keyH * 0.14;
    const glintGrad = ctx.createLinearGradient(cx - keyH * 0.25, glintY - 45, cx + keyH * 0.25, glintY + 45);
    glintGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    glintGrad.addColorStop(0.5, 'rgba(255, 248, 238, 0.78)');
    glintGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glintGrad;
    ctx.fillRect(cx - keyH * 0.35, keyTop - 10, keyH * 0.7, keyH + 20);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 232, 210, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // 3) Luminous fizzing deposition boundary at the active plating front.
  if (plating > 0.03 && plating < 0.99) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const frontR = keyH * 0.18;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(copperGlow, cx - frontR, frontY - frontR * 0.55, frontR * 2, frontR * 1.1);

    // Bright active spark beads along the plating front.
    ctx.fillStyle = '#fff3e4';
    for (let k = -3; k <= 3; k++) {
      const sx = cx + k * keyH * 0.03 + Math.sin(nowSec * 9 + k * 2) * 3;
      const sy = frontY + Math.cos(nowSec * 8 + k) * 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Rising bath bubble flecks.
  ctx.save();
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const yProg = (b.yNorm + nowSec * b.speed) % 1;
    const by = tankBot - yProg * (tankBot - liquidTop - 8);
    const bx = cx + b.xNorm * tankW * 0.46 + (reduced ? 0 : Math.sin(nowSec * 2.5 + b.wobble) * 4);
    const alpha = Math.sin(yProg * Math.PI) * 0.65;
    if (alpha < 0.04) continue;
    ctx.strokeStyle = `rgba(186, 255, 236, ${alpha.toFixed(3)})`;
    ctx.fillStyle = `rgba(186, 255, 236, ${(alpha * 0.28).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore(); // end tank clip

  // Tank glass frame & specular bevels.
  ctx.save();
  ctx.strokeStyle = 'rgba(136, 224, 198, 0.44)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(tankLeft, tankTop, tankW, tankH, 14);
  ctx.stroke();

  // Top brass/copper power busbar spanning the tank.
  const barY = tankTop - 10;
  ctx.fillStyle = '#c87344';
  ctx.strokeStyle = '#ffd6b8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(tankLeft + 16, barY, tankW - 32, 10, 4);
  ctx.fill();
  ctx.stroke();

  // Polarity badges (+ anodes, - cathode).
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5b082';
  ctx.fillText('+', anodeLX + anodeW * 0.5, barY - 7);
  ctx.fillText('+', anodeRX + anodeW * 0.5, barY - 7);
  ctx.fillStyle = '#8ef5d4';
  ctx.fillText('−', cx, barY - 7);
  ctx.restore();
}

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
