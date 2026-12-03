/**
 * Water surface shimmer lower: keeps the upper half of a framed landscape sharp while the
 * lower half renders a vertically mirrored dark-lake reflection displaced along horizontal
 * ripple slices with traveling sine waves and drifting specular light glints.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const HORIZON_RATIO = 0.52; // vertical fraction where shore meets dark water
const RIPPLE_AMP = 26; // peak horizontal ripple displacement in canvas px
const RIPPLE_SPEED = 3.1; // wave speed in radians per second
const SLICE_STEP = 2; // vertical height in px of each water displacement strip
const GLINT_COUNT = 42; // shimmering light streaks across the water surface
const CANVAS_WIDTH = 640; // internal canvas width scaled crisply by CSS
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');

const CANVAS_HEIGHT = Math.round(CANVAS_WIDTH * (10 / 16));
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const horizonY = Math.round(CANVAS_HEIGHT * HORIZON_RATIO);
const waterH = CANVAS_HEIGHT - horizonY;

const upperCanvas = document.createElement('canvas');
upperCanvas.width = CANVAS_WIDTH;
upperCanvas.height = horizonY;
const uctx = upperCanvas.getContext('2d');

const flippedCanvas = document.createElement('canvas');
flippedCanvas.width = CANVAS_WIDTH;
flippedCanvas.height = horizonY;
const fctx = flippedCanvas.getContext('2d');

// Pre-seeded specular glint tracks so there are no allocations in the render loop
const glints = Array.from({ length: GLINT_COUNT }, (_, i) => {
  const depth = Math.pow((i + 0.5) / GLINT_COUNT, 1.35);
  return {
    depth,
    baseX: ((i * 197 + 73) % 100) / 100,
    width: 18 + ((i * 37) % 52) * (0.45 + depth * 0.85),
    speed: 0.7 + ((i * 29) % 10) * 0.14,
    phase: i * 1.37,
  };
});

let ready = false;
const startWall = performance.now();

function prepareBuffers(img) {
  // Draw the landscape framed so the sky and peaks sit cleanly in the upper 52%
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const targetAspect = CANVAS_WIDTH / horizonY;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgAspect < targetAspect) {
    sh = img.naturalWidth / targetAspect;
    sy = (img.naturalHeight - sh) * 0.25;
  } else {
    sw = img.naturalHeight * targetAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  }

  uctx.drawImage(img, sx, sy, sw, sh, 0, 0, CANVAS_WIDTH, horizonY);

  // Subtle cool twilight grade on the upper photograph
  const skyTint = uctx.createLinearGradient(0, 0, 0, horizonY);
  skyTint.addColorStop(0, 'rgba(10, 18, 30, 0.18)');
  skyTint.addColorStop(1, 'rgba(16, 26, 38, 0.08)');
  uctx.fillStyle = skyTint;
  uctx.fillRect(0, 0, CANVAS_WIDTH, horizonY);

  // Build vertically mirrored buffer for fast strip sampling
  fctx.save();
  fctx.translate(0, horizonY);
  fctx.scale(1, -1);
  fctx.drawImage(upperCanvas, 0, 0);
  fctx.restore();

  ready = true;
}

const lakeGrad = ctx.createLinearGradient(0, horizonY, 0, CANVAS_HEIGHT);
lakeGrad.addColorStop(0, 'rgba(9, 17, 26, 0.32)');
lakeGrad.addColorStop(0.35, 'rgba(7, 14, 22, 0.48)');
lakeGrad.addColorStop(1, 'rgba(4, 8, 14, 0.78)');

function render(t) {
  if (!ready) return;

  // Crisp upper half
  ctx.drawImage(upperCanvas, 0, 0);

  // Dark lake base beneath displaced strips
  ctx.fillStyle = '#060b11';
  ctx.fillRect(0, horizonY, CANVAS_WIDTH, waterH);

  // Lower half: displaced horizontal reflection strips with perspective wave growth
  for (let y = 0; y < waterH; y += SLICE_STEP) {
    const depth = y / waterH;
    const srcY = Math.min(horizonY - SLICE_STEP, Math.floor(depth * horizonY));
    const perspectiveFreq = 0.11 + (1 - depth) * 0.28;
    const wave1 = Math.sin(y * perspectiveFreq - t * RIPPLE_SPEED);
    const wave2 = Math.sin(y * (perspectiveFreq * 1.85) + t * (RIPPLE_SPEED * 1.55) + depth * 11);
    const amp = (0.22 + depth * 0.78) * RIPPLE_AMP;
    const dx = (wave1 * 0.65 + wave2 * 0.35) * amp;

    // Vertical wave refraction breaks the reflected sun and peaks into live water bands
    const sy = Math.max(0, Math.min(horizonY - SLICE_STEP, srcY + Math.round((wave1 * 2.8 + wave2 * 1.6) * (0.4 + depth))));
    ctx.drawImage(
      flippedCanvas,
      0,
      sy,
      CANVAS_WIDTH,
      SLICE_STEP,
      dx - 28,
      horizonY + y,
      CANVAS_WIDTH + 56,
      SLICE_STEP + 0.6
    );
  }

  // Calm dark lake tonal depth overlay
  ctx.fillStyle = lakeGrad;
  ctx.fillRect(0, horizonY, CANVAS_WIDTH, waterH);

  // Shimmering horizontal light glints and a sun-glitter path dancing across the ripples
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sunX = CANVAS_WIDTH * 0.675;
  for (let i = 0; i < glints.length; i++) {
    const g = glints[i];
    const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * (RIPPLE_SPEED * g.speed) + g.phase), 1.6);
    const y = horizonY + 4 + g.depth * (waterH - 10);
    const h = 1.4 + g.depth * 2.2;

    // Wide ambient water shimmer streaks
    const alpha = (0.08 + pulse * 0.32) * (1 - g.depth * 0.3);
    const drift = Math.sin(t * g.speed * 1.5 + g.phase) * (24 + g.depth * 36);
    const x = g.baseX * CANVAS_WIDTH + drift - g.width * 0.5;
    ctx.fillStyle = `rgba(176, 214, 240, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, y, g.width * (0.7 + pulse * 0.7), h);

    // Warm reflected sun-glitter bars breaking along the column beneath the sun
    const sunPulse = Math.pow(0.5 + 0.5 * Math.sin(t * (RIPPLE_SPEED * 1.35 + g.speed * 0.5) - g.depth * 14 + g.phase), 1.8);
    const spread = 14 + g.depth * 76;
    const sx = sunX + Math.sin(t * 2.4 + g.phase * 1.7) * spread;
    const sw = (20 + g.depth * 74) * (0.45 + sunPulse * 0.85);
    const sAlpha = (0.14 + sunPulse * 0.54) * (1 - g.depth * 0.22);
    ctx.fillStyle = `rgba(255, 224, 178, ${sAlpha.toFixed(3)})`;
    ctx.fillRect(sx - sw * 0.5, y, sw, h * 1.2);
  }
  ctx.restore();

  // Soft misty horizon line separating shore and water
  const mist = ctx.createLinearGradient(0, horizonY - 8, 0, horizonY + 12);
  mist.addColorStop(0, 'rgba(180, 212, 232, 0)');
  mist.addColorStop(0.45, 'rgba(180, 212, 232, 0.28)');
  mist.addColorStop(1, 'rgba(180, 212, 232, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 8, CANVAS_WIDTH, 20);

  phaseEl.textContent = `${((t * RIPPLE_SPEED) % (Math.PI * 2)).toFixed(2)} RAD`;
}

const img = new Image();
img.onload = () => {
  prepareBuffers(img);
  render((performance.now() - startWall) / 1000);
};
img.src = IMAGE_SRC;

function frame(now) {
  render((now - startWall) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
