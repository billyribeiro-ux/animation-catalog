/**
 * Water reflection mirror: draws a crisp landscape photograph in the upper two-thirds of a
 * 2D canvas and synthesizes a live, softly rippling water reflection in the lower third using
 * perspective-weighted horizontal sine displacement, Fresnel tinting, and drifting glints.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HORIZON_RATIO = 0.64; // vertical split between landscape and water mirror
const SLICE_HEIGHT = 2; // pixel height per reflected scan slice
const RIPPLE_AMP = 14; // max horizontal wave displacement in px near the bottom edge
const RIPPLE_SPEED = 2.6; // radians per second of primary wave travel
const WAVE_FREQ = 0.095; // vertical wave density
const TINT_ALPHA = 0.34; // deep blue-teal Fresnel darkening over the reflection
// ---------------------------------------------------------------------------------------------

const frameEl = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const readoutEl = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let ready = false;

// Offscreen cover-fitted copy of the landscape so slice blits stay exact and fast.
const sceneCanvas = document.createElement('canvas');
const sceneCtx = sceneCanvas.getContext('2d');

const photo = new Image();
photo.src = '/assets/depth-color.jpg';

function fitSource() {
  if (!ready || width < 2 || height < 2) return;
  const horizonY = Math.round(height * HORIZON_RATIO);
  sceneCanvas.width = width;
  sceneCanvas.height = horizonY;

  // Cover-fit the photograph into the upper landscape region.
  const imgAspect = photo.naturalWidth / photo.naturalHeight;
  const boxAspect = width / horizonY;
  let sw = photo.naturalWidth;
  let sh = photo.naturalHeight;
  let sx = 0;
  let sy = 0;

  if (imgAspect > boxAspect) {
    sw = photo.naturalHeight * boxAspect;
    sx = (photo.naturalWidth - sw) * 0.5;
  } else {
    sh = photo.naturalWidth / boxAspect;
    sy = (photo.naturalHeight - sh) * 0.42;
  }
  sceneCtx.drawImage(photo, sx, sy, sw, sh, 0, 0, width, horizonY);
}

function resize() {
  width = Math.max(2, frameEl.clientWidth);
  height = Math.max(2, frameEl.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fitSource();
}

const startMs = performance.now();

function render(nowMs) {
  const t = (nowMs - startMs) / 1000;
  if (!ready) return;

  const horizonY = Math.round(height * HORIZON_RATIO);
  const waterH = height - horizonY;

  // 1. Draw the crisp upper landscape.
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(sceneCanvas, 0, 0, width, horizonY);

  // 2. Render lower third as an inverted, perspective-rippled water reflection.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonY, width, waterH);
  ctx.clip();

  // Base water backdrop so displaced edge pixels never reveal seams.
  ctx.fillStyle = '#0e1d26';
  ctx.fillRect(0, horizonY, width, waterH);

  for (let y = 0; y < waterH; y += SLICE_HEIGHT) {
    const depth = y / Math.max(1, waterH); // 0 at shoreline -> 1 at bottom edge
    const persp = 0.22 + depth * 0.78;

    // Sample upward from the shoreline into the landscape image (slightly compressed vertically).
    const srcNorm = Math.min(0.98, Math.pow(depth, 0.88) * 0.78);
    const waveY = Math.sin(depth * 24 - t * RIPPLE_SPEED * 1.35) * (1.2 + depth * 4.5);
    const srcY = Math.max(0, Math.min(horizonY - SLICE_HEIGHT - 1, horizonY - 1 - srcNorm * horizonY + waveY));

    // Compound traveling horizontal ripple displacement.
    const w1 = Math.sin(y * WAVE_FREQ * (1.6 - depth * 0.7) - t * RIPPLE_SPEED);
    const w2 = Math.sin(y * WAVE_FREQ * 2.3 + t * RIPPLE_SPEED * 1.45) * 0.45;
    const w3 = Math.cos(y * WAVE_FREQ * 0.55 - t * RIPPLE_SPEED * 0.7) * 0.35;
    const dx = (w1 + w2 + w3) * RIPPLE_AMP * persp;

    ctx.drawImage(
      sceneCanvas,
      0,
      srcY,
      width,
      SLICE_HEIGHT,
      dx - 16,
      horizonY + y,
      width + 32,
      SLICE_HEIGHT + 0.6,
    );

    // Subtle bright/dark ripple crest shading on alternating wave slopes.
    const slope = Math.cos(y * WAVE_FREQ * (1.6 - depth * 0.7) - t * RIPPLE_SPEED);
    if (slope > 0.35) {
      const shimmer = (slope - 0.35) * 0.26 * (0.35 + depth * 0.65);
      ctx.fillStyle = `rgba(215, 240, 248, ${shimmer.toFixed(3)})`;
      ctx.fillRect(0, horizonY + y, width, SLICE_HEIGHT);
    } else if (slope < -0.35) {
      const trough = (-slope - 0.35) * 0.24 * (0.3 + depth * 0.7);
      ctx.fillStyle = `rgba(6, 16, 24, ${trough.toFixed(3)})`;
      ctx.fillRect(0, horizonY + y, width, SLICE_HEIGHT);
    }
  }

  // 3. Fresnel depth gradient over the water surface.
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  waterGrad.addColorStop(0, `rgba(18, 42, 54, ${(TINT_ALPHA * 0.55).toFixed(3)})`);
  waterGrad.addColorStop(0.45, `rgba(12, 30, 42, ${TINT_ALPHA.toFixed(3)})`);
  waterGrad.addColorStop(1, `rgba(7, 16, 24, ${(TINT_ALPHA * 1.65).toFixed(3)})`);
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, width, waterH);

  // 4. Drifting specular water glints across the reflection plane.
  for (let i = 0; i < 16; i++) {
    const rowFrac = (i + 0.5) / 16;
    const gy = horizonY + rowFrac * waterH;
    const drift = Math.sin(t * (1.4 + (i % 4) * 0.35) + i * 1.9);
    const gx = width * (0.15 + ((i * 0.37) % 0.7)) + drift * 42;
    const gw = (36 + rowFrac * 96) * (0.7 + 0.3 * Math.cos(t * 2.1 + i));
    const alpha = (0.08 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2.8 + i * 1.3))) * (1 - rowFrac * 0.35);
    const glint = ctx.createLinearGradient(gx - gw, gy, gx + gw, gy);
    glint.addColorStop(0, 'rgba(225, 246, 255, 0)');
    glint.addColorStop(0.5, `rgba(225, 246, 255, ${alpha.toFixed(3)})`);
    glint.addColorStop(1, 'rgba(225, 246, 255, 0)');
    ctx.fillStyle = glint;
    ctx.fillRect(gx - gw, gy, gw * 2, 1.5 + rowFrac * 1.5);
  }

  ctx.restore();

  // 5. Crisp shoreline seam glint separating land and mirror water.
  const seam = ctx.createLinearGradient(0, horizonY - 2, 0, horizonY + 5);
  seam.addColorStop(0, 'rgba(220, 244, 250, 0)');
  seam.addColorStop(0.4, 'rgba(220, 244, 250, 0.38)');
  seam.addColorStop(1, 'rgba(10, 24, 34, 0)');
  ctx.fillStyle = seam;
  ctx.fillRect(0, horizonY - 2, width, 7);

  readoutEl.textContent = `SWELL ${((t * RIPPLE_SPEED) % (Math.PI * 2)).toFixed(2)} rad`;
}

function loop(nowMs) {
  render(nowMs);
  requestAnimationFrame(loop);
}

photo.addEventListener('load', () => {
  ready = true;
  fitSource();
  render(performance.now());
});
if (photo.complete && photo.naturalWidth > 0) {
  ready = true;
}

new ResizeObserver(resize).observe(frameEl);
resize();
render(performance.now());
requestAnimationFrame(loop);
