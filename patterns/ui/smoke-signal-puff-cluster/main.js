/**
 * Mesa rim smoke signal puff cluster.
 *
 * A pure function of a seconds clock renders a desert mesa rim, a glowing signal hearth,
 * and buoyant smoke puffs that rise and shear downwind:
 *   0.0–1.35 s : steady coherent smoke column
 *   1.35–3.10 s: first single puff detached and shearing downwind
 *   3.10–6.10 s: pause, then a three-puff cluster climbing in diagonal formation
 * A stitched rawhide code chart on the lower right ticks over in sync with each cluster.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.8; // seconds for one complete signal cycle
const WIND_SHEAR = 1.24; // downwind shear strength as puffs climb
const PUFF_RADIUS = 46; // base radius of a released smoke puff in CSS pixels
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const tallyLabel = document.querySelector('[data-tally-label]');
const rows = [...document.querySelectorAll('[data-row]')];
const pips = [...document.querySelectorAll('[data-pip]')];

// Pre-bake a soft sunlit smoke puff sprite once so per-frame drawing stays fast
const sprite = document.createElement('canvas');
sprite.width = 160;
sprite.height = 160;
const sctx = sprite.getContext('2d');
const grad = sctx.createRadialGradient(70, 62, 6, 80, 80, 76);
grad.addColorStop(0, 'rgba(252, 247, 239, 0.72)');
grad.addColorStop(0.38, 'rgba(232, 222, 208, 0.56)');
grad.addColorStop(0.7, 'rgba(166, 152, 140, 0.24)');
grad.addColorStop(1, 'rgba(130, 118, 108, 0)');
sctx.fillStyle = grad;
sctx.beginPath();
sctx.arc(80, 80, 78, 0, Math.PI * 2);
sctx.fill();

// Shadowed lower-lobe sprite for volumetric depth
const shadowSprite = document.createElement('canvas');
shadowSprite.width = 160;
shadowSprite.height = 160;
const shctx = shadowSprite.getContext('2d');
const shGrad = shctx.createRadialGradient(84, 88, 6, 80, 80, 74);
shGrad.addColorStop(0, 'rgba(84, 72, 66, 0.52)');
shGrad.addColorStop(0.52, 'rgba(108, 94, 86, 0.24)');
shGrad.addColorStop(1, 'rgba(108, 94, 86, 0)');
shctx.fillStyle = shGrad;
shctx.beginPath();
shctx.arc(80, 80, 76, 0, Math.PI * 2);
shctx.fill();

// Pre-baked soft ember glow sprite for the hearth firepit
const glowSprite = document.createElement('canvas');
glowSprite.width = 128;
glowSprite.height = 128;
const gctx = glowSprite.getContext('2d');
const glowGrad = gctx.createRadialGradient(64, 64, 4, 64, 64, 62);
glowGrad.addColorStop(0, 'rgba(255, 196, 98, 0.85)');
glowGrad.addColorStop(0.35, 'rgba(255, 112, 38, 0.45)');
glowGrad.addColorStop(0.75, 'rgba(220, 72, 24, 0.12)');
glowGrad.addColorStop(1, 'rgba(220, 72, 24, 0)');
gctx.fillStyle = glowGrad;
gctx.beginPath();
gctx.arc(64, 64, 62, 0, Math.PI * 2);
gctx.fill();

let width = 0;
let height = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawBackdrop(t) {
  // High-desert late afternoon sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#22364c');
  sky.addColorStop(0.42, '#4a6277');
  sky.addColorStop(0.74, '#c4875e');
  sky.addColorStop(0.92, '#e6b888');
  sky.addColorStop(1, '#cf996b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Subtle distant sunlit atmospheric haze band
  ctx.fillStyle = 'rgba(252, 224, 184, 0.14)';
  ctx.fillRect(0, height * 0.62, width, height * 0.24);

  // Far desert mesa silhouette
  ctx.fillStyle = '#5e3c30';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.84);
  ctx.lineTo(width * 0.14, height * 0.81);
  ctx.lineTo(width * 0.22, height * 0.72);
  ctx.lineTo(width * 0.44, height * 0.72);
  ctx.lineTo(width * 0.51, height * 0.81);
  ctx.lineTo(width * 0.67, height * 0.81);
  ctx.lineTo(width * 0.73, height * 0.74);
  ctx.lineTo(width * 0.91, height * 0.74);
  ctx.lineTo(width, height * 0.82);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Midground canyon ridge
  ctx.fillStyle = '#3d2219';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.88);
  ctx.lineTo(width * 0.34, height * 0.85);
  ctx.lineTo(width * 0.54, height * 0.88);
  ctx.lineTo(width * 0.78, height * 0.82);
  ctx.lineTo(width, height * 0.86);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Foreground mesa rim on the left where the signal fire sits
  const rimY = height * 0.77;
  ctx.fillStyle = '#22130e';
  ctx.beginPath();
  ctx.moveTo(0, rimY + 12);
  ctx.lineTo(width * 0.12, rimY + 2);
  ctx.lineTo(width * 0.31, rimY);
  ctx.lineTo(width * 0.39, rimY + 26);
  ctx.lineTo(width * 0.46, height * 0.92);
  ctx.lineTo(width * 0.62, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Rim highlight edge catching low sun
  ctx.strokeStyle = 'rgba(244, 179, 117, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, rimY + 12);
  ctx.lineTo(width * 0.12, rimY + 2);
  ctx.lineTo(width * 0.31, rimY);
  ctx.stroke();

  // Signal hearth firepit & flickering ember glow
  const fireX = width * 0.24;
  const fireY = rimY - 2;
  const flicker = 0.88 + 0.12 * Math.sin(t * 17.3) * Math.cos(t * 9.1);
  const glowR = 54 * flicker;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(glowSprite, fireX - glowR, fireY - 8 - glowR, glowR * 2, glowR * 2);
  ctx.restore();

  // Stone ring & flame tongues
  ctx.fillStyle = '#140a07';
  ctx.beginPath();
  ctx.ellipse(fireX, fireY + 3, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ff6b26';
  ctx.beginPath();
  ctx.moveTo(fireX - 11, fireY + 1);
  ctx.quadraticCurveTo(fireX - 4, fireY - 22 * flicker, fireX + 2, fireY - 12 * flicker);
  ctx.quadraticCurveTo(fireX + 8, fireY - 24 * flicker, fireX + 12, fireY + 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffd573';
  ctx.beginPath();
  ctx.moveTo(fireX - 5, fireY + 1);
  ctx.quadraticCurveTo(fireX, fireY - 14 * flicker, fireX + 6, fireY + 1);
  ctx.closePath();
  ctx.fill();

  return { fireX, fireY };
}

function drawVolumetricPuff(x, y, radius, alpha, shear, seed) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);

  // Overlapping soft multi-lobed smoke cloud shearing downwind
  const lobes = [
    { dx: -0.42, dy: 0.12, s: 0.88 },
    { dx: -0.18, dy: -0.16, s: 1.05 },
    { dx: 0.14, dy: -0.18, s: 1.08 },
    { dx: 0.44 + shear * 0.24, dy: -0.06, s: 0.94 },
    { dx: 0.78 + shear * 0.42, dy: 0.04, s: 0.74 },
    { dx: 1.08 + shear * 0.56, dy: 0.12, s: 0.56 },
    { dx: 0.02, dy: 0.16, s: 0.92 },
  ];

  // Shadowed undersides first
  ctx.globalAlpha = alpha * 0.75;
  for (let i = 0; i < lobes.length; i++) {
    const l = lobes[i];
    const wobble = Math.sin(seed + i * 2.1) * radius * 0.06;
    const r = radius * l.s;
    ctx.drawImage(
      shadowSprite,
      l.dx * radius + wobble - r,
      l.dy * radius + radius * 0.16 - r,
      r * 2,
      r * 2
    );
  }

  // Sunlit cream/ivory tops
  ctx.globalAlpha = alpha;
  for (let i = 0; i < lobes.length; i++) {
    const l = lobes[i];
    const wobble = Math.cos(seed + i * 1.7) * radius * 0.05;
    const r = radius * l.s;
    ctx.drawImage(sprite, l.dx * radius + wobble - r, l.dy * radius - r, r * 2, r * 2);
  }

  ctx.restore();
}

function drawSteadyColumn(fireX, fireY, t, strength) {
  if (strength <= 0.01) return;
  const segments = 68;
  const maxRise = height * 0.64;

  for (let i = 0; i < segments; i++) {
    const u = i / (segments - 1);
    const y = fireY - 10 - u * maxRise;
    // Smooth downwind shear as altitude increases
    const drift = Math.pow(u, 1.55) * width * 0.24 * WIND_SHEAR;
    const sway = Math.sin(u * 4.8 - t * 2.6) * (3 + u * 18);
    const x = fireX + drift + sway;
    const r = (18 + u * 44) * (0.88 + 0.12 * strength);
    const alpha = strength * (1 - Math.pow(u, 1.9)) * 0.52;

    ctx.save();
    ctx.globalAlpha = alpha * 0.58;
    ctx.drawImage(shadowSprite, x - r * 0.9, y - r * 0.72, r * 1.85, r * 1.85);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
}

function drawHearthWisp(fireX, fireY, t) {
  // Subtle low wisp right above the embers while the blanket interrupts the column
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const x = fireX + u * 14 + Math.sin(u * 4 - t * 3.2) * 3;
    const y = fireY - 10 - u * 34;
    const r = 12 + u * 10;
    ctx.save();
    ctx.globalAlpha = (1 - u) * 0.34;
    ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
}

function drawReleasedPuff(fireX, fireY, age, seed) {
  if (age < 0 || age > 2.65) return;
  const u = Math.min(1, age / 2.65);

  // Buoyant lift slows slightly aloft while downwind shear accelerates
  const lift = Math.pow(u, 0.82) * height * 0.62;
  const shearDist = Math.pow(u, 1.32) * width * 0.44 * WIND_SHEAR;
  const x = fireX + 18 + shearDist + Math.sin(age * 2.4 + seed) * 7;
  const y = fireY - 28 - lift;

  const radius = PUFF_RADIUS * (0.68 + u * 1.15);
  const fadeIn = Math.min(1, age / 0.22);
  const fadeOut = u > 0.78 ? Math.max(0, 1 - (u - 0.78) / 0.22) : 1;
  const alpha = fadeIn * fadeOut * 0.96;

  drawVolumetricPuff(x, y, radius, alpha, u * WIND_SHEAR, seed + age * 0.8);
}

function updateHideChart(t) {
  let activeRow = 0;
  let phaseName = 'COLUMN';
  let tallyText = 'SIGNAL: STEADY COLUMN';
  let litPips = 0;

  if (t >= 1.35 && t < 3.15) {
    activeRow = 1;
    phaseName = '1 PUFF';
    tallyText = 'CODE 1 · FIRST CLUSTER';
    litPips = 1;
  } else if (t >= 3.15 && t < 6.05) {
    activeRow = 2;
    phaseName = '1—3 CODE';
    tallyText = 'CODE 1—3 · THREE PUFFS';
    litPips = 1 + Math.min(3, Math.floor((t - 3.15) / 0.34) + 1);
  }

  clockEl.textContent = `${t.toFixed(1)} s · ${phaseName}`;
  tallyLabel.textContent = tallyText;

  rows.forEach((row, idx) => {
    row.classList.toggle('is-active', idx === activeRow);
  });
  pips.forEach((pip, idx) => {
    pip.classList.toggle('is-lit', idx < litPips);
  });
}

function render(t) {
  const { fireX, fireY } = drawBackdrop(t);

  // Steady column strength: full during phase 0 (0..1.35s) and returning after 5.95s;
  // cut cleanly during puff phases so detached clusters float unmistakably in the sky.
  let colStrength = 1;
  if (t >= 1.1 && t < 1.4) {
    colStrength = 1 - (t - 1.1) / 0.3;
  } else if (t >= 1.4 && t < 5.75) {
    colStrength = 0;
  } else if (t >= 5.75 && t < 6.35) {
    colStrength = (t - 5.75) / 0.6;
  }

  if (colStrength > 0.01) {
    drawSteadyColumn(fireX, fireY, t, colStrength);
  } else {
    drawHearthWisp(fireX, fireY, t);
  }

  // First single puff released at t = 1.35s (peaks cleanly around t = 2.1–2.9s)
  drawReleasedPuff(fireX, fireY, t - 1.35, 1.2);

  // Pause, then three-puff cluster released at t = 3.15s, 3.55s, 3.95s
  // At t = 4.2–4.8s all three puffs form a distinct sheared diagonal cluster across the sky
  drawReleasedPuff(fireX, fireY, t - 3.15, 4.7);
  drawReleasedPuff(fireX, fireY, t - 3.55, 7.3);
  drawReleasedPuff(fireX, fireY, t - 3.95, 10.9);

  updateHideChart(t);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let startMs = null;

function frame(nowMs) {
  if (startMs === null) startMs = nowMs;
  const elapsedSec = (nowMs - startMs) / 1000;
  const t = elapsedSec % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reduced) render(4.55);
});

if (reduced) {
  render(4.55);
} else {
  // Paint frame 0 immediately so the first capture is never blank
  render(0);
  requestAnimationFrame(frame);
}
