/**
 * Thermal infrared scan.
 *
 * Precomputes per-pixel luminance and a 256-entry ironbow thermal LUT on a 2D canvas.
 * Scrolling sweeps a horizontal scanner bar down the frame, revealing false-color thermal
 * mapping above the bar while keeping monochrome below.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_WIDTH = 480; // internal canvas width
const CANVAS_HEIGHT = 300; // internal canvas height
const START_Y = 0.14; // initial scanner bar position fraction
const END_Y = 0.96; // final scanner bar position fraction
const SCRUB = 0.6; // seconds the scanner lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lineOut = document.querySelector('[data-line]');
const tempOut = document.querySelector('[data-temp]');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const pixelCount = CANVAS_WIDTH * CANVAS_HEIGHT;
const luma = new Uint8Array(pixelCount);
const output = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
const outData = output.data;

// Ironbow thermal palette stops
const stops = [
  [0.0, 11, 7, 41],
  [0.25, 95, 17, 133],
  [0.52, 201, 40, 73],
  [0.78, 247, 127, 30],
  [1.0, 255, 247, 178],
];
const lut = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let s0 = stops[0];
  let s1 = stops[stops.length - 1];
  for (let s = 0; s < stops.length - 1; s++) {
    if (t >= stops[s][0] && t <= stops[s + 1][0]) {
      s0 = stops[s];
      s1 = stops[s + 1];
      break;
    }
  }
  const f = (t - s0[0]) / Math.max(0.0001, s1[0] - s0[0]);
  lut[i * 3] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
  lut[i * 3 + 1] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
  lut[i * 3 + 2] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
}

let ready = false;
const state = { progress: 0 };

function render(p) {
  const scanFrac = START_Y + (END_Y - START_Y) * p;
  lineOut.textContent = `Y · ${String(Math.round(scanFrac * 100)).padStart(3, '0')}%`;
  tempOut.textContent = `${(26.4 + p * 41.8).toFixed(1)}°C`;
  if (!ready) return;

  const scanRow = Math.round(scanFrac * CANVAS_HEIGHT);

  for (let y = 0; y < CANVAS_HEIGHT; y++) {
    const isThermal = y <= scanRow;
    const rowOffset = y * CANVAS_WIDTH;
    for (let x = 0; x < CANVAS_WIDTH; x++) {
      const i = rowOffset + x;
      const v = luma[i];
      const idx = i * 4;
      if (isThermal) {
        outData[idx] = lut[v * 3];
        outData[idx + 1] = lut[v * 3 + 1];
        outData[idx + 2] = lut[v * 3 + 2];
      } else {
        outData[idx] = v;
        outData[idx + 1] = v;
        outData[idx + 2] = v;
      }
      outData[idx + 3] = 255;
    }
  }

  ctx.putImageData(output, 0, 0);

  // Glowing horizontal scanner bar
  const glow = ctx.createLinearGradient(0, scanRow - 14, 0, scanRow + 14);
  glow.addColorStop(0, 'rgba(255, 107, 43, 0)');
  glow.addColorStop(0.5, 'rgba(255, 220, 140, 0.7)');
  glow.addColorStop(1, 'rgba(255, 107, 43, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, scanRow - 14, CANVAS_WIDTH, 28);
  ctx.fillStyle = '#fff7d6';
  ctx.fillRect(0, scanRow - 1, CANVAS_WIDTH, 2);
}

const img = new Image();
img.src = '/assets/abstract-04.jpg';
img.onload = () => {
  ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const src = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    luma[i] = Math.round(0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2]);
  }
  ready = true;
  render(state.progress);
};

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});
