/**
 * Sequence Motion Blur: scrubs a 48-frame image sequence on a 2D canvas and composites
 * trailing frames with directional offset proportional to scroll velocity, simulating a
 * physical camera shutter between frames.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48; // number of frames in /assets/sequence/
const BLUR_SAMPLES = 7; // number of ghosted frames blended during motion
const BLUR_STRENGTH = 1.6; // frame-span and pixel-shift multiplier for velocity
const SMOOTHING = 0.14; // lerp factor per render step toward the target frame
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const frameEl = document.querySelector('[data-frame]');
const blurEl = document.querySelector('[data-blur]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const images = Array.from({ length: FRAME_COUNT }, (_, i) => {
  const img = new Image();
  img.src = `/assets/sequence/frame-${String(i).padStart(3, '0')}.jpg`;
  return img;
});

let targetFrame = 0;
let currentFrame = 0;
let velocity = 0;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCover(img, offsetX = 0, alpha = 1) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  const x = (width - drawW) * 0.5 + offsetX;
  const y = (height - drawH) * 0.5;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x, y, drawW, drawH);
}

function render() {
  const diff = targetFrame - currentFrame;
  currentFrame += diff * SMOOTHING;
  velocity = diff;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#08090c';
  ctx.fillRect(0, 0, width, height);

  const speed = Math.min(Math.abs(velocity), 14);
  const baseIdx = Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(currentFrame)));

  if (speed > 0.15) {
    const dir = Math.sign(velocity);
    const totalWeight = (BLUR_SAMPLES * (BLUR_SAMPLES + 1)) / 2;
    for (let s = BLUR_SAMPLES - 1; s >= 0; s--) {
      const t = s / Math.max(1, BLUR_SAMPLES - 1);
      const sampleIdx = Math.max(
        0,
        Math.min(FRAME_COUNT - 1, Math.round(currentFrame - dir * t * speed * 0.45 * BLUR_STRENGTH))
      );
      const shiftX = -dir * t * speed * 3.2 * BLUR_STRENGTH;
      const weight = (BLUR_SAMPLES - s) / totalWeight;
      drawCover(images[sampleIdx], shiftX, Math.min(1, weight * 1.9));
    }
  } else {
    drawCover(images[baseIdx], 0, 1);
  }

  ctx.globalAlpha = 1;
  frameEl.textContent = `${String(baseIdx).padStart(2, '0')} / ${FRAME_COUNT - 1}`;
  blurEl.textContent = `${(speed * 2.4 * BLUR_STRENGTH).toFixed(1)}px`;

  requestAnimationFrame(render);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    targetFrame = self.progress * (FRAME_COUNT - 1);
  },
});

window.addEventListener('resize', resize);
resize();
images[0].addEventListener('load', () => drawCover(images[0], 0, 1));
requestAnimationFrame(render);
