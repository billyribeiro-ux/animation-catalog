/**
 * Sourdough Starter Rise & Fall.
 *
 * A glass fermentation jar sits in a warm shaft of flour-dust light. Deterministic CO2
 * bubbles nucleate against the glass, lifting the levain past its terracotta rubber-band
 * mark into a domed, cracked crown beneath jar fog, before a wooden spurtle stirs it down
 * into a fallen concave swirl leaving sticky dough streaks along the glass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 6.6; // seconds for one full rise-and-collapse fermentation loop
const STAGE_RISE = 1.65; // seconds when the starter reaches its full domed peak
const STAGE_STIR = 2.6; // seconds when the wooden spurtle plunges in and collapses the dome
const STAGE_RESET = 5.2; // seconds when the spoon lifts and the starter settles back to 1.0x
const BUBBLE_COUNT = 135; // CO2 pockets pressing against the inside of the jar
const DUST_COUNT = 54; // backlit flour-dust motes drifting in the morning light shaft
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const volEl = document.querySelector('[data-vol]');
const stageEl = document.querySelector('[data-stage]');
const volWrap = document.querySelector('[data-vol-wrap]');
const stageWrap = document.querySelector('[data-stage-wrap]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Deterministic PRNG so bubbles, bran flecks and dust motes stay stable across frames.
let seed = 1093;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const bubbles = Array.from({ length: BUBBLE_COUNT }, () => ({
  u: rand() * 0.9 - 0.45, // normalized horizontal position inside jar [-0.45, 0.45]
  v: rand(), // normalized vertical position from bottom [0, 1]
  r: 2.2 + rand() * 9.5,
  elong: 0.72 + rand() * 0.65,
  bornAt: rand() * 0.62,
  phase: rand() * Math.PI * 2,
}));

const branFlecks = Array.from({ length: 160 }, () => ({
  u: rand() * 0.92 - 0.46,
  v: rand(),
  size: 1 + rand() * 2.2,
  angle: rand() * Math.PI,
}));

const dustMotes = Array.from({ length: DUST_COUNT }, () => ({
  x: rand(),
  y: rand(),
  r: 0.9 + rand() * 2.1,
  speedX: 0.008 + rand() * 0.012,
  speedY: 0.006 + rand() * 0.01,
  alpha: 0.18 + rand() * 0.45,
}));

// Pre-baked soft warm fog sprite for condensation inside the upper jar.
const fogSprite = document.createElement('canvas');
fogSprite.width = 160;
fogSprite.height = 160;
{
  const fctx = fogSprite.getContext('2d');
  const g = fctx.createRadialGradient(80, 80, 12, 80, 80, 80);
  g.addColorStop(0, 'rgba(248, 240, 226, 0.34)');
  g.addColorStop(0.55, 'rgba(240, 228, 208, 0.14)');
  g.addColorStop(1, 'rgba(240, 228, 208, 0)');
  fctx.fillStyle = g;
  fctx.fillRect(0, 0, 160, 160);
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

function drawJarInteriorPath(cx, topY, botY, halfW, neckHalfW) {
  const shoulderY = topY + (botY - topY) * 0.12;
  ctx.beginPath();
  ctx.moveTo(cx - neckHalfW, topY);
  ctx.lineTo(cx - neckHalfW, shoulderY - 10);
  ctx.quadraticCurveTo(cx - halfW, shoulderY, cx - halfW, shoulderY + 26);
  ctx.lineTo(cx - halfW, botY - 22);
  ctx.quadraticCurveTo(cx - halfW, botY, cx - halfW + 22, botY);
  ctx.lineTo(cx + halfW - 22, botY);
  ctx.quadraticCurveTo(cx + halfW, botY, cx + halfW, botY - 22);
  ctx.lineTo(cx + halfW, shoulderY + 26);
  ctx.quadraticCurveTo(cx + halfW, shoulderY, cx + neckHalfW, shoulderY - 10);
  ctx.lineTo(cx + neckHalfW, topY);
  ctx.closePath();
}

function draw(t) {
  const resetBlend = smoothstep(STAGE_RESET, CYCLE - 0.15, t);
  const riseProgress = smoothstep(0.6, STAGE_RISE, t);
  const collapseProgress = smoothstep(STAGE_STIR, STAGE_STIR + 0.65, t);
  const stirActive = smoothstep(STAGE_STIR - 0.2, STAGE_STIR + 0.15, t) * (1 - smoothstep(STAGE_RESET - 0.25, STAGE_RESET + 0.35, t));

  // Effective volume multiplier: 1.0x -> 2.65x -> 1.22x -> 1.0x.
  const peakRise = riseProgress * (1 - collapseProgress * 0.86);
  const levelNorm = peakRise * (1 - resetBlend); // 0 = 1.0x, 1 = 2.65x
  const volumeMult = lerp(1.0, 2.65, levelNorm);
  const domeAmount = riseProgress * (1 - collapseProgress) * (1 - resetBlend);
  const streakAmount = collapseProgress * (1 - resetBlend);
  const fogAmount = clamp(riseProgress * 0.85 - collapseProgress * 0.25, 0.1, 0.9) * (1 - resetBlend * 0.8);

  // Update DOM readout.
  volEl.textContent = `${volumeMult.toFixed(1)}×`;
  let stageText = 'Flat Start';
  if (streakAmount > 0.35) stageText = 'Fallen Swirl';
  else if (domeAmount > 0.4) stageText = 'Domed Rise';
  stageEl.textContent = stageText;
  const isPeak = domeAmount > 0.45;
  volWrap.classList.toggle('is-peak', isPeak);
  stageWrap.classList.toggle('is-peak', isPeak);

  // --- Warm bakery backdrop & diagonal morning sunbeam --------------------------------------
  const bg = ctx.createRadialGradient(width * 0.65, height * 0.42, 40, width * 0.62, height * 0.48, width * 0.78);
  bg.addColorStop(0, '#36291e');
  bg.addColorStop(0.5, '#211912');
  bg.addColorStop(1, '#130e0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Diagonal sunlit flour-dust shaft from upper-left to lower-right.
  const beamGrad = ctx.createLinearGradient(width * 0.32, 0, width * 0.88, height * 0.88);
  beamGrad.addColorStop(0, 'rgba(255, 224, 174, 0.14)');
  beamGrad.addColorStop(0.55, 'rgba(244, 198, 132, 0.06)');
  beamGrad.addColorStop(1, 'rgba(244, 198, 132, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.26, 0);
  ctx.lineTo(width * 0.68, 0);
  ctx.lineTo(width * 1.0, height * 0.72);
  ctx.lineTo(width * 0.56, height);
  ctx.closePath();
  ctx.fill();

  const scale = Math.min(width / 1280, height / 720);
  const counterY = height * 0.87;
  const cx = width * (width < 900 ? 0.68 : 0.66);

  // Butcher-block wooden counter.
  const woodGrad = ctx.createLinearGradient(0, counterY, 0, height);
  woodGrad.addColorStop(0, '#46301f');
  woodGrad.addColorStop(0.3, '#332216');
  woodGrad.addColorStop(1, '#1d130c');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, counterY, width, height - counterY);
  ctx.fillStyle = 'rgba(244, 210, 165, 0.2)';
  ctx.fillRect(0, counterY, width, 1.5);

  // Soft flour dusting on the wooden counter around the jar base.
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.drawImage(fogSprite, cx - 220 * scale, counterY - 12 * scale, 440 * scale, 48 * scale);
  ctx.restore();

  // --- Glass jar dimensions -----------------------------------------------------------------
  const jarW = 276 * scale;
  const jarHalfW = jarW / 2;
  const neckHalfW = jarHalfW * 0.84;
  const jarTopY = height * 0.16;
  const jarBotY = counterY - 6 * scale;
  const jarH = jarBotY - jarTopY;

  const baseLevelY = jarBotY - jarH * 0.28; // 1.0x rubber-band mark
  const peakLevelY = jarBotY - jarH * 0.72; // 2.65x domed rise
  const currentSurfaceY = lerp(baseLevelY, peakLevelY, levelNorm);
  const domeHeight = 36 * scale * domeAmount;
  const swirlDip = 22 * scale * streakAmount;

  // Jar contact shadow on counter.
  ctx.fillStyle = 'rgba(8, 5, 3, 0.52)';
  ctx.beginPath();
  ctx.ellipse(cx, counterY + 2 * scale, jarHalfW * 1.02, 11 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back glass tint.
  drawJarInteriorPath(cx, jarTopY, jarBotY, jarHalfW, neckHalfW);
  ctx.fillStyle = 'rgba(255, 246, 232, 0.06)';
  ctx.fill();

  // --- Wooden spurtle (behind front glass, plunges into starter during collapse) ------------
  if (stirActive > 0.01) {
    const spoonDrop = smoothstep(STAGE_STIR - 0.15, STAGE_STIR + 0.35, t) * (1 - smoothstep(STAGE_RESET - 0.2, STAGE_RESET + 0.35, t));
    const stirAngle = Math.sin((t - STAGE_STIR) * 4.8) * 0.18 * spoonDrop;
    const spoonTipY = lerp(jarTopY - 40 * scale, currentSurfaceY + 76 * scale, spoonDrop);

    ctx.save();
    ctx.translate(cx + Math.sin((t - STAGE_STIR) * 4.8) * 28 * scale * spoonDrop, spoonTipY);
    ctx.rotate(stirAngle + 0.14);
    const woodStick = ctx.createLinearGradient(-13 * scale, 0, 13 * scale, 0);
    woodStick.addColorStop(0, '#6e4728');
    woodStick.addColorStop(0.45, '#b8834f');
    woodStick.addColorStop(1, '#58371e');
    ctx.fillStyle = woodStick;
    ctx.beginPath();
    ctx.roundRect(-12 * scale, -470 * scale, 24 * scale, 470 * scale, 10 * scale);
    ctx.fill();
    // Creamy dough coating on the dipped paddle end.
    ctx.fillStyle = '#e7dac2';
    ctx.beginPath();
    ctx.roundRect(-12.5 * scale, -62 * scale, 25 * scale, 64 * scale, 10 * scale);
    ctx.fill();
    ctx.restore();
  }

  // --- Clipped interior: dough, bubbles, cracks, streaks & jar fog --------------------------
  ctx.save();
  drawJarInteriorPath(cx, jarTopY, jarBotY, jarHalfW - 4 * scale, neckHalfW - 4 * scale);
  ctx.clip();

  // 1. Sticky high-water dough streaks clinging to upper glass wall after collapse.
  if (streakAmount > 0.02) {
    ctx.save();
    ctx.globalAlpha = streakAmount * 0.56;
    const streakGrad = ctx.createLinearGradient(0, peakLevelY - 18 * scale, 0, currentSurfaceY + 12 * scale);
    streakGrad.addColorStop(0, 'rgba(232, 218, 194, 0.12)');
    streakGrad.addColorStop(0.35, 'rgba(232, 218, 194, 0.52)');
    streakGrad.addColorStop(1, 'rgba(214, 196, 166, 0.72)');
    ctx.fillStyle = streakGrad;
    ctx.beginPath();
    ctx.moveTo(cx - jarHalfW, currentSurfaceY + 12 * scale);
    const streakSteps = 12;
    let prevX = cx - jarHalfW;
    let prevY = peakLevelY + 18 * scale;
    ctx.lineTo(prevX, prevY);
    for (let i = 1; i <= streakSteps; i++) {
      const u = i / streakSteps;
      const sx = cx - jarHalfW + u * jarW;
      const sy = peakLevelY + 14 * scale + Math.abs(Math.sin(u * Math.PI * 5 + 0.5)) * 26 * scale;
      const midX = (prevX + sx) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + sy) * 0.5);
      prevX = sx;
      prevY = sy;
    }
    ctx.lineTo(cx + jarHalfW, prevY);
    ctx.lineTo(cx + jarHalfW, currentSurfaceY + 12 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2. Main sourdough starter body (flat -> proud dome -> concave fallen swirl).
  const doughGrad = ctx.createLinearGradient(cx - jarHalfW, currentSurfaceY - domeHeight, cx + jarHalfW, jarBotY);
  doughGrad.addColorStop(0, '#f0e4ce');
  doughGrad.addColorStop(0.45, '#e2d1b3');
  doughGrad.addColorStop(1, '#c3ac88');

  ctx.beginPath();
  ctx.moveTo(cx - jarHalfW, jarBotY + 6);
  ctx.lineTo(cx - jarHalfW, currentSurfaceY);
  if (domeAmount > 0.05) {
    ctx.bezierCurveTo(
      cx - jarHalfW * 0.55,
      currentSurfaceY - domeHeight * 1.25,
      cx + jarHalfW * 0.55,
      currentSurfaceY - domeHeight * 1.25,
      cx + jarHalfW,
      currentSurfaceY
    );
  } else {
    ctx.quadraticCurveTo(cx, currentSurfaceY + swirlDip * 1.6, cx + jarHalfW, currentSurfaceY);
  }
  ctx.lineTo(cx + jarHalfW, jarBotY + 6);
  ctx.closePath();
  ctx.fillStyle = doughGrad;
  ctx.fill();

  // Subtle top surface oval shading for 3D depth.
  ctx.fillStyle = 'rgba(255, 250, 240, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, currentSurfaceY - domeHeight * 0.32 + swirlDip * 0.3, jarHalfW * 0.94, (14 + domeAmount * 14 + streakAmount * 6) * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Whole-rye bran flecks embedded in the starter.
  const doughHeight = jarBotY - (currentSurfaceY - domeHeight * 0.5);
  ctx.fillStyle = 'rgba(116, 82, 48, 0.36)';
  for (let i = 0; i < branFlecks.length; i++) {
    const f = branFlecks[i];
    const fx = cx + f.u * jarW;
    const fy = jarBotY - 10 * scale - f.v * (doughHeight - 16 * scale);
    ctx.fillRect(fx, fy, f.size * scale, f.size * 0.7 * scale);
  }

  // 4. CO2 gas bubbles nucleating and inflating against the glass wall.
  const bubbleInflate = clamp(0.16 + riseProgress * 0.84 - collapseProgress * 0.58, 0.16, 1) * (1 - resetBlend * 0.82);
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const localGrowth = smoothstep(b.bornAt, b.bornAt + 0.38, bubbleInflate);
    if (localGrowth < 0.05) continue;

    const bx = cx + b.u * (jarW - 18 * scale);
    const maxY = jarBotY - 12 * scale - b.v * (doughHeight - 24 * scale);
    const rx = b.r * scale * (0.45 + localGrowth * 0.85);
    const ry = rx * lerp(0.85, b.elong + 0.25, domeAmount);

    // Shadowed interior cavity of gas pocket.
    ctx.fillStyle = `rgba(122, 97, 68, ${(0.28 + localGrowth * 0.32).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(bx, maxY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Creamy rim highlight along bottom of cavity.
    ctx.strokeStyle = `rgba(255, 248, 236, ${(0.22 + localGrowth * 0.34).toFixed(3)})`;
    ctx.lineWidth = 1.1 * scale;
    ctx.beginPath();
    ctx.ellipse(bx, maxY + ry * 0.12, rx * 0.82, ry * 0.78, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // 5. Organic surface cracks across the taut domed crown at peak rise.
  if (domeAmount > 0.22) {
    const crackAlpha = smoothstep(0.22, 0.75, domeAmount);
    ctx.save();
    ctx.strokeStyle = `rgba(126, 98, 66, ${(crackAlpha * 0.72).toFixed(3)})`;
    ctx.lineCap = 'round';
    const crownY = currentSurfaceY - domeHeight * 0.56;
    const cracks = [
      [[-58, 12], [-22, -4], [14, 4], [52, -6]],
      [[-32, -8], [-4, -18], [34, -10]],
      [[-74, 22], [-44, 14], [-18, 18]],
      [[18, 10], [46, 18], [72, 12]],
    ];
    cracks.forEach((pts, idx) => {
      ctx.lineWidth = (idx === 0 ? 3.2 : 2.1) * scale;
      ctx.beginPath();
      pts.forEach(([dx, dy], pIdx) => {
        const px = cx + dx * scale;
        const py = crownY + dy * scale;
        if (pIdx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    });
    ctx.restore();
  }

  // 6. Concave spiral swirl grooves carved into the collapsed surface after the stir.
  if (streakAmount > 0.15) {
    ctx.save();
    ctx.globalAlpha = smoothstep(0.15, 0.7, streakAmount);
    const swirlCenterY = currentSurfaceY + swirlDip * 0.55;
    for (let ring = 0; ring < 3; ring++) {
      ctx.strokeStyle = ring % 2 === 0 ? 'rgba(130, 100, 68, 0.52)' : 'rgba(255, 248, 236, 0.58)';
      ctx.lineWidth = (3.4 - ring * 0.6) * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = 0; s <= 26; s++) {
        const u = s / 26;
        const ang = u * Math.PI * 2.4 + ring * 2.1 + t * 0.6;
        const radX = (14 + u * 86) * scale;
        const radY = (4 + u * 16) * scale;
        const px = cx + Math.cos(ang) * radX;
        const py = swirlCenterY + Math.sin(ang) * radY;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Warm condensation jar fog clinging to the upper interior glass above the starter.
  if (fogAmount > 0.04) {
    ctx.save();
    ctx.globalAlpha = fogAmount * 0.9;
    const fogBandY = jarTopY + 34 * scale;
    ctx.drawImage(fogSprite, cx - jarHalfW - 10 * scale, fogBandY, jarW * 0.72, 165 * scale);
    ctx.drawImage(fogSprite, cx - jarHalfW * 0.1, fogBandY + 18 * scale, jarW * 0.68, 155 * scale);
    ctx.restore();
  }

  ctx.restore(); // end jar interior clip

  // --- Terracotta rubber-band mark at 1.0x feed level ---------------------------------------
  ctx.save();
  ctx.fillStyle = '#c94c31';
  ctx.beginPath();
  ctx.roundRect(cx - jarHalfW - 4 * scale, baseLevelY - 4.5 * scale, jarW + 8 * scale, 9 * scale, 4 * scale);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 210, 185, 0.32)';
  ctx.fillRect(cx - jarHalfW + 8 * scale, baseLevelY - 3 * scale, jarW - 16 * scale, 2.2 * scale);
  ctx.restore();

  // Subtle etched volume ticks on right side of jar (1x, 2x, 3x).
  ctx.strokeStyle = 'rgba(244, 234, 219, 0.42)';
  ctx.fillStyle = 'rgba(244, 234, 219, 0.56)';
  ctx.lineWidth = 1.2 * scale;
  ctx.font = `600 ${Math.round(10 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  [
    { label: '1×', y: baseLevelY },
    { label: '2×', y: lerp(baseLevelY, peakLevelY, 0.6) },
    { label: '3×', y: peakLevelY - 22 * scale },
  ].forEach((mark) => {
    const mx = cx + jarHalfW - 10 * scale;
    ctx.beginPath();
    ctx.moveTo(mx - 14 * scale, mark.y);
    ctx.lineTo(mx, mark.y);
    ctx.stroke();
    ctx.fillText(mark.label, cx + jarHalfW + 14 * scale, mark.y + 3.5 * scale);
  });

  // --- Glass jar rim, outline & specular highlights -----------------------------------------
  drawJarInteriorPath(cx, jarTopY, jarBotY, jarHalfW, neckHalfW);
  ctx.strokeStyle = 'rgba(246, 236, 222, 0.46)';
  ctx.lineWidth = 2.4 * scale;
  ctx.stroke();

  // Thick glass collar rim at mouth of Weck jar.
  ctx.fillStyle = 'rgba(246, 236, 222, 0.22)';
  ctx.strokeStyle = 'rgba(246, 236, 222, 0.52)';
  ctx.lineWidth = 1.8 * scale;
  ctx.beginPath();
  ctx.roundRect(cx - neckHalfW - 9 * scale, jarTopY - 8 * scale, (neckHalfW + 9 * scale) * 2, 16 * scale, 7 * scale);
  ctx.fill();
  ctx.stroke();

  // Left vertical glass specular highlight.
  ctx.fillStyle = 'rgba(255, 248, 238, 0.22)';
  ctx.beginPath();
  ctx.roundRect(cx - jarHalfW + 14 * scale, jarTopY + 54 * scale, 10 * scale, jarH - 86 * scale, 5 * scale);
  ctx.fill();

  // --- Drifting flour-dust motes in the warm sunbeam ----------------------------------------
  for (let i = 0; i < dustMotes.length; i++) {
    const m = dustMotes[i];
    const mx = ((m.x + t * m.speedX) % 1) * width;
    const my = ((m.y + t * m.speedY) % 1) * height;
    const shimmer = 0.65 + 0.35 * Math.sin(t * 2.4 + i);
    ctx.fillStyle = `rgba(255, 236, 204, ${(m.alpha * shimmer).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.r * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reduced) draw(STAGE_RISE + 0.2);
});

// Render first frame synchronously so the canvas is never empty at load.
draw(reduced ? STAGE_RISE + 0.2 : 0.15);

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
