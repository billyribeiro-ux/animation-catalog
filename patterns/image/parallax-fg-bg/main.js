/**
 * Foreground and background separation inside a single image on scroll.
 *
 * A companion depth map splits the landscape into five discrete depth planes (sky, far ridge,
 * mid ridge, near ridge, foreground). Each plane is filled downward to prevent seams when
 * nearer planes rise faster than distant ones, and a display title is composited directly
 * between the far and midground planes so the ridges physically pass in front of the lettering.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the depth planes lag behind scroll
const DEPTH_THRESHOLDS = [0, 42, 85, 135, 190]; // 0..255 cutoffs in depth-map.jpg (dark = far)
const PLANE_TRAVEL = [36, -18, -72, -148, -238]; // vertical px shift at 100% scroll per plane
const PLANE_SCALE = [0.02, 0.04, 0.07, 0.11, 0.17]; // extra zoom per plane across scroll
const TITLE_TEXT = 'ALTIPLANO';
const TITLE_TRAVEL = -48; // vertical px shift for the sandwiched headline
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const readouts = [...document.querySelectorAll('[data-out]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { progress: 0 };
const layers = [];
let srcW = 1200;
let srcH = 750;
let viewW = 1;
let viewH = 1;
let ready = false;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function buildLayers(colorImg, depthImg) {
  srcW = 1200;
  srcH = Math.round((colorImg.naturalHeight / colorImg.naturalWidth) * srcW);

  const cBuf = document.createElement('canvas');
  cBuf.width = srcW;
  cBuf.height = srcH;
  const cCtx = cBuf.getContext('2d');
  cCtx.drawImage(colorImg, 0, 0, srcW, srcH);
  const colorData = cCtx.getImageData(0, 0, srcW, srcH).data;

  const dBuf = document.createElement('canvas');
  dBuf.width = srcW;
  dBuf.height = srcH;
  const dCtx = dBuf.getContext('2d');
  dCtx.drawImage(depthImg, 0, 0, srcW, srcH);
  const depthData = dCtx.getImageData(0, 0, srcW, srcH).data;

  const extraBottom = Math.round(srcH * 0.34);
  const fullH = srcH + extraBottom;

  for (let p = 0; p < DEPTH_THRESHOLDS.length; p++) {
    const low = DEPTH_THRESHOLDS[p];
    const high = p < DEPTH_THRESHOLDS.length - 1 ? DEPTH_THRESHOLDS[p + 1] : 256;
    const layer = document.createElement('canvas');
    layer.width = srcW;
    layer.height = fullH;
    const lCtx = layer.getContext('2d');
    const out = lCtx.createImageData(srcW, fullH);
    const dst = out.data;

    for (let x = 0; x < srcW; x++) {
      let started = false;
      let fillR = 0;
      let fillG = 0;
      let fillB = 0;

      for (let y = 0; y < fullH; y++) {
        const sy = Math.min(srcH - 1, y);
        const idx = (sy * srcW + x) * 4;
        const d = depthData[idx];
        const outIdx = (y * srcW + x) * 4;

        if (p === 0) {
          if (d < high) {
            fillR = colorData[idx];
            fillG = colorData[idx + 1];
            fillB = colorData[idx + 2];
          }
          dst[outIdx] = fillR;
          dst[outIdx + 1] = fillG;
          dst[outIdx + 2] = fillB;
          dst[outIdx + 3] = 255;
        } else if (d >= low - 6) {
          if (d >= low + 4 && d < high - 4) {
            fillR = colorData[idx];
            fillG = colorData[idx + 1];
            fillB = colorData[idx + 2];
            started = true;
          } else if (!started && d >= low - 6) {
            // Sample a few pixels inside the ridge to avoid JPEG fringe artifacts.
            const innerY = Math.min(srcH - 1, sy + 4);
            const innerIdx = (innerY * srcW + x) * 4;
            fillR = colorData[innerIdx];
            fillG = colorData[innerIdx + 1];
            fillB = colorData[innerIdx + 2];
            started = true;
          }
          const alpha = d >= low + 5 ? 255 : Math.max(0, Math.min(255, Math.round(((d - (low - 6)) / 11) * 255)));
          dst[outIdx] = fillR;
          dst[outIdx + 1] = fillG;
          dst[outIdx + 2] = fillB;
          dst[outIdx + 3] = y >= srcH ? 255 : alpha;
        }
      }
    }

    lCtx.putImageData(out, 0, 0);
    layers.push(layer);
  }
  ready = true;
}

function resize() {
  viewW = Math.max(1, window.innerWidth);
  viewH = Math.max(1, window.innerHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

function render() {
  if (!ready) return;
  const p = state.progress;
  ctx.clearRect(0, 0, viewW, viewH);

  // Base cover scale from source 16:10 image.
  const baseScale = Math.max(viewW / srcW, viewH / srcH) * 1.04;
  const drawW = srcW * baseScale;
  const drawH = layers[0].height * baseScale;
  const baseX = (viewW - drawW) * 0.5;
  const baseY = (viewH - srcH * baseScale) * 0.5;

  const drawPlane = (index) => {
    const zoom = 1 + PLANE_SCALE[index] * p;
    const w = drawW * zoom;
    const h = drawH * zoom;
    const x = viewW * 0.5 - (viewW * 0.5 - baseX) * zoom;
    const shiftY = PLANE_TRAVEL[index] * p;
    const y = baseY - (srcH * baseScale * (zoom - 1)) * 0.35 + shiftY;
    ctx.drawImage(layers[index], x, y, w, h);

    if (readouts[index]) {
      const val = Math.round(shiftY);
      const sign = val > 0 ? '+' : val < 0 ? '-' : '+';
      readouts[index].textContent = `${sign}${String(Math.abs(val)).padStart(3, '0')}px`;
    }
  };

  // Distant sky and far mountain plane.
  drawPlane(0);
  drawPlane(1);

  // Editorial display title sandwiched between far peaks and nearer ridges.
  ctx.save();
  const titleSize = Math.round(Math.min(viewW * 0.135, 192));
  ctx.font = `300 ${titleSize}px "Mona Sans Var", Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 248, 238, 0.92)';
  ctx.shadowColor = 'rgba(42, 24, 52, 0.22)';
  ctx.shadowBlur = 24;
  const titleY = viewH * 0.49 + TITLE_TRAVEL * p;
  ctx.fillText(TITLE_TEXT, viewW * 0.5, titleY);
  ctx.restore();

  // Mid, near, and foreground ridges rise faster and occlude the title.
  drawPlane(2);
  drawPlane(3);
  drawPlane(4);
}

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      render();
    },
  },
});
timeline.to(state, { progress: 1, onUpdate: render }, 0);

window.addEventListener('resize', resize);

Promise.all([loadImage('/assets/depth-color.jpg'), loadImage('/assets/depth-map.jpg'), document.fonts.ready]).then(
  ([colorImg, depthImg]) => {
    buildLayers(colorImg, depthImg);
    resize();
  },
);
