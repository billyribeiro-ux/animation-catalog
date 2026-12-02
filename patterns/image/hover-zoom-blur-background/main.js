/**
 * Hover zoom-blur background: uses a depth map to separate the foreground subject onto a
 * crisp alpha-matted canvas layer so hovering zooms and blurs the background horizon into
 * shallow depth-of-field while the foreground stays sharp.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BG_ZOOM = 1.34; // background zoom factor at full hover
const BG_BLUR = 22; // background Gaussian blur radius in pixels at full hover
const FG_SCALE = 1.03; // subtle counter-lift on the sharp foreground subject
const DEPTH_CUTOFF = 0.48; // depth-map threshold separating foreground (>=) from background (<)
const FEATHER = 0.025; // smooth edge feathering width around the depth threshold
const ENTER_DURATION = 1.9; // seconds to rack focus into shallow depth-of-field
const LEAVE_DURATION = 0.85; // seconds to return to deep focus
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bgImg = document.querySelector('[data-bg]');
const fgCanvas = document.querySelector('[data-fg]');
const apertureLabel = document.querySelector('[data-aperture]');
const statusLabel = document.querySelector('[data-status]');
const metricsLabel = document.querySelector('[data-metrics]');

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

// Build the sharp foreground matte once from depth-color.jpg + depth-map.jpg.
async function buildForegroundMatte() {
  const [colorImg, depthImg] = await Promise.all([
    loadImage('/assets/depth-color.jpg'),
    loadImage('/assets/depth-map.jpg'),
  ]);

  const width = Math.min(colorImg.naturalWidth, 1200);
  const height = Math.round((width / colorImg.naturalWidth) * colorImg.naturalHeight);

  fgCanvas.width = width;
  fgCanvas.height = height;
  const fgCtx = fgCanvas.getContext('2d');
  fgCtx.drawImage(colorImg, 0, 0, width, height);

  const depthCanvas = document.createElement('canvas');
  depthCanvas.width = width;
  depthCanvas.height = height;
  const depthCtx = depthCanvas.getContext('2d');
  depthCtx.drawImage(depthImg, 0, 0, width, height);

  const colorData = fgCtx.getImageData(0, 0, width, height);
  const depthData = depthCtx.getImageData(0, 0, width, height);
  const pixels = colorData.data;
  const depths = depthData.data;

  for (let i = 0; i < pixels.length; i += 4) {
    const depth = depths[i] / 255;
    const alpha = smoothstep(DEPTH_CUTOFF - FEATHER, DEPTH_CUTOFF + FEATHER, depth);
    pixels[i + 3] = Math.round(alpha * 255);
  }
  fgCtx.putImageData(colorData, 0, 0);
}

buildForegroundMatte();

const state = { progress: 0 };

function render() {
  const p = state.progress;
  const zoom = 1 + (BG_ZOOM - 1) * p;
  const blur = BG_BLUR * p;
  const fgScale = 1 + (FG_SCALE - 1) * p;
  const brightness = 1 - 0.08 * p;
  const saturate = 1 + 0.16 * p;

  bgImg.style.transform = `scale(${zoom.toFixed(4)})`;
  bgImg.style.filter = `blur(${blur.toFixed(2)}px) brightness(${brightness.toFixed(3)}) saturate(${saturate.toFixed(3)})`;
  fgCanvas.style.transform = `scale(${fgScale.toFixed(4)})`;
  fgCanvas.style.filter = `drop-shadow(0 ${(14 * p).toFixed(1)}px ${(26 * p).toFixed(1)}px rgba(8, 7, 16, ${(0.55 * p).toFixed(2)}))`;

  const fStop = (11 - 9.6 * p).toFixed(1);
  apertureLabel.textContent = `f/${fStop}`;
  statusLabel.textContent = p > 0.65 ? 'Shallow Focus' : p > 0.12 ? 'Racking Focus' : 'Deep Focus';
  metricsLabel.textContent = `BG ${zoom.toFixed(2)}× · Blur ${blur.toFixed(1)}px`;
}

render();

stage.addEventListener('pointerenter', () => {
  gsap.to(state, {
    progress: 1,
    duration: ENTER_DURATION,
    ease: EASE,
    overwrite: true,
    onUpdate: render,
  });
});

stage.addEventListener('pointerleave', () => {
  gsap.to(state, {
    progress: 0,
    duration: LEAVE_DURATION,
    ease: 'power2.inOut',
    overwrite: true,
    onUpdate: render,
  });
});
