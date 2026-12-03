/**
 * Mirrored water reflection that wobbles and fades beneath a gently tilted display title.
 *
 * The headline is rasterized into an offscreen buffer and drawn cleanly above the horizon line.
 * Below the waterline, the inverted buffer is sliced into thin horizontal scanline strips whose
 * X-offset, vertical sampling stretch, and opacity are modulated by layered traveling sine waves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TITLE = 'STILLWATER';
const HORIZON_RATIO = 0.52; // vertical fraction where the waterline sits
const STRIP_PX = 2; // height in CSS pixels of each refracted water scanline
const RIPPLE_AMP = 28; // max horizontal wobble amplitude near the deep fade (px)
const WAVE_SPEED = 3.2; // angular speed of traveling surface ripples (rad/s)
const FADE_CURVE = 1.55; // opacity falloff exponent into water depth
const TILT_SWAY = 0.045; // subtle atmospheric perspective shear sway
const REFLECT_STRETCH = 1.24; // vertical elongation of the water reflection
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const swellEl = document.querySelector('[data-swell]');
const driftEl = document.querySelector('[data-drift]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const titleBuf = document.createElement('canvas');
const titleCtx = titleBuf.getContext('2d');

let width = 1280;
let height = 720;
let bufW = 1280;
let bufH = 260;
let fontSize = 148;
let pointerX = 0;

window.addEventListener('pointermove', (event) => {
  pointerX = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
});

function buildTitleBuffer() {
  fontSize = Math.round(Math.max(64, Math.min(width * 0.125, height * 0.24)));
  bufW = Math.ceil(width);
  bufH = Math.ceil(fontSize * 1.32);

  titleBuf.width = Math.round(bufW * DPR);
  titleBuf.height = Math.round(bufH * DPR);
  titleCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  titleCtx.clearRect(0, 0, bufW, bufH);

  // Subtle vertical ink gradient across the uppercase display letters
  const inkGrad = titleCtx.createLinearGradient(0, bufH * 0.15, 0, bufH);
  inkGrad.addColorStop(0, '#0c1822');
  inkGrad.addColorStop(1, '#20384b');

  titleCtx.font = `800 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
  titleCtx.textAlign = 'center';
  titleCtx.textBaseline = 'alphabetic';
  titleCtx.fillStyle = inkGrad;
  titleCtx.fillText(TITLE, bufW * 0.5, bufH - 12);

  // Crisp small serif eyebrow inside the title buffer so it also faintly mirrors
  const subSize = Math.round(fontSize * 0.16);
  titleCtx.font = `italic 400 ${subSize}px "Lora Var", Georgia, serif`;
  titleCtx.fillStyle = 'rgba(28, 52, 70, 0.72)';
  titleCtx.fillText('A Quiet Optical Horizon', bufW * 0.5, bufH - fontSize * 0.88);
}

function resize() {
  width = Math.max(1, hero.clientWidth || window.innerWidth);
  height = Math.max(1, hero.clientHeight || window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildTitleBuffer();
}

function render(t) {
  const horizonY = Math.round(height * HORIZON_RATIO);
  const waterH = height - horizonY;
  const sway = Math.sin(t * 0.9) * TILT_SWAY + pointerX * 0.035;

  // Sky backdrop above the horizon
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#eef2f5');
  skyGrad.addColorStop(1, '#dce5ec');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // Water surface gradient below the horizon
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  waterGrad.addColorStop(0, '#c8d6e0');
  waterGrad.addColorStop(0.45, '#b8cad7');
  waterGrad.addColorStop(1, '#a3b8c8');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, width, waterH);

  // Draw crisp gently tilted title sitting right on the horizon baseline.
  ctx.save();
  ctx.translate(width * 0.5, horizonY);
  ctx.transform(1, 0, sway, 1, 0, 0);
  ctx.drawImage(titleBuf, -bufW * 0.5, -bufH + 6, bufW, bufH);
  ctx.restore();

  // Horizontal water shimmer bands across the lake depth
  for (let i = 0; i < 18; i++) {
    const frac = (i + 0.5) / 18;
    const y = horizonY + 8 + Math.pow(frac, 1.45) * (waterH - 18);
    const waveShift = Math.sin(t * 1.8 + i * 1.37) * (65 + frac * 110);
    const bandW = width * (0.28 + 0.34 * Math.sin(i * 2.1 + t * 0.7) * 0.5 + 0.2);
    const bandX = width * 0.5 + waveShift - bandW * 0.5;
    ctx.fillStyle = i % 2 === 0
      ? `rgba(244, 249, 252, ${(0.28 * (1 - frac * 0.65)).toFixed(3)})`
      : `rgba(28, 56, 78, ${(0.08 * (1 - frac * 0.4)).toFixed(3)})`;
    ctx.fillRect(bandX, y, bandW, 1.5 + frac * 3.5);
  }

  // Refracted inverted mirror reflection sliced into thin horizontal scanline strips.
  const reflectH = Math.min(waterH - 14, Math.round(bufH * REFLECT_STRETCH));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonY, width, waterH);
  ctx.clip();

  for (let d = 0; d < reflectH; d += STRIP_PX) {
    const norm = d / reflectH;
    // Perspective depth compresses ripples closer to the horizon and widens them further down.
    const depth = Math.pow(norm, 0.85);
    const waveA = Math.sin(norm * 26 - t * WAVE_SPEED);
    const waveB = Math.sin(norm * 54 + t * (WAVE_SPEED * 0.78)) * 0.42;
    const waveC = Math.cos(norm * 13 - t * (WAVE_SPEED * 0.55)) * 0.35;

    const wobbleX = (waveA + waveB + waveC) * (2.5 + depth * RIPPLE_AMP);
    const tiltOffset = -sway * d * 0.85;

    // Sample inverted vertical coordinate from bottom of title buffer upward.
    const rippleSrcJitter = waveA * 2.4 * depth;
    const srcCssY = Math.max(0, Math.min(bufH - STRIP_PX, bufH - 6 - (d / REFLECT_STRETCH) + rippleSrcJitter));
    const srcY = srcCssY * DPR;
    const srcH = Math.max(1, STRIP_PX * DPR);

    const alpha = Math.pow(Math.max(0, 1 - norm), FADE_CURVE) * 0.64;
    ctx.globalAlpha = alpha;
    ctx.drawImage(
      titleBuf,
      0,
      srcY,
      titleBuf.width,
      srcH,
      wobbleX + tiltOffset,
      horizonY + d,
      bufW,
      STRIP_PX + 0.5
    );
  }
  ctx.restore();

  // Crisp luminous horizon waterline seam
  const seamGrad = ctx.createLinearGradient(0, 0, width, 0);
  seamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  seamGrad.addColorStop(0.2, 'rgba(255, 255, 255, 0.8)');
  seamGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
  seamGrad.addColorStop(0.8, 'rgba(255, 255, 255, 0.8)');
  seamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = seamGrad;
  ctx.fillRect(0, horizonY - 1, width, 2);

  const swell = 0.36 + 0.14 * Math.sin(t * 1.4);
  const driftDeg = (sway * 180) / Math.PI;
  swellEl.textContent = `${swell.toFixed(2)} m`;
  driftEl.textContent = `${driftDeg >= 0 ? '+' : '-'}${Math.abs(driftDeg).toFixed(1)}°`;
}

resize();
// Synchronous paint before fonts resolve so the initial capture is never blank.
render(0.4);

const t0 = performance.now() / 1000;

document.fonts.ready.then(async () => {
  try {
    await document.fonts.load(`800 ${fontSize}px "Mona Sans Var"`);
    await document.fonts.load('italic 400 28px "Lora Var"');
  } catch {
    // proceed with ready fonts
  }
  buildTitleBuffer();
  render(0.4 + (performance.now() / 1000 - t0));
});

window.addEventListener('resize', () => {
  resize();
  render(0.4 + (performance.now() / 1000 - t0));
});

function loop() {
  render(0.4 + (performance.now() / 1000 - t0));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
