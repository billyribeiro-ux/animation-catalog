/**
 * Pixel-art mosaic with circular magnifying lens.
 *
 * Samples a small source image into a coarse square-cell mosaic on a low-resolution canvas
 * that CSS scales up with pixelated rendering. Cells inside the pointer's circular radius
 * are drawn enlarged toward the lens center and brightened, forming a crisp magnifier.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 24; // base mosaic cell size in CSS pixels
const MAGNIFY_RADIUS = 150; // radius of the circular magnifier lens
const ZOOM_LEVEL = 2.6; // enlargement factor of cells inside the lens
const BRIGHTNESS_BOOST = 0.55; // extra brightness for magnified cells
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lens = document.querySelector('[data-lens]');
const cellsEl = document.querySelector('[data-cells]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 0;
let rows = 0;
const pointer = { x: -9999, y: -9999, active: false };
let source = null;

function sampleImage(img) {
  // Downsample the artwork to roughly the mosaic resolution, then read pixels.
  const sw = 96;
  const sh = Math.max(1, Math.round((img.height / img.width) * sw));
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, sw, sh);
  source = { data: octx.getImageData(0, 0, sw, sh).data, w: sw, h: sh };
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(width / CELL_SIZE);
  rows = Math.ceil(height / CELL_SIZE);
  lens.style.width = `${MAGNIFY_RADIUS * 2}px`;
  lens.style.height = `${MAGNIFY_RADIUS * 2}px`;
  cellsEl.textContent = `${cols}×${rows}`;
}

function cellColor(cx, cy) {
  if (!source) return '#333';
  const sx = Math.min(source.w - 1, Math.floor((cx / cols) * source.w));
  const sy = Math.min(source.h - 1, Math.floor((cy / rows) * source.h));
  const i = (sy * source.w + sx) * 4;
  return [source.data[i], source.data[i + 1], source.data[i + 2]];
}

function frame() {
  ctx.clearRect(0, 0, width, height);

  let magnified = 0;
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const baseX = cx * CELL_SIZE;
      const baseY = cy * CELL_SIZE;
      const centerX = baseX + CELL_SIZE / 2;
      const centerY = baseY + CELL_SIZE / 2;

      const dx = centerX - pointer.x;
      const dy = centerY - pointer.y;
      const dist = Math.hypot(dx, dy);

      const [r, g, b] = cellColor(cx, cy);

      if (pointer.active && dist < MAGNIFY_RADIUS) {
        magnified++;
        const falloff = 1 - dist / MAGNIFY_RADIUS;
        const ease = falloff * falloff * (3 - 2 * falloff); // smoothstep
        const scale = 1 + (ZOOM_LEVEL - 1) * ease;
        const size = CELL_SIZE * scale;
        // Pull the cell toward the pointer to fake lens refraction.
        const pull = ease * 0.45;
        const px = baseX + (CELL_SIZE - size) / 2 - dx * pull;
        const py = baseY + (CELL_SIZE - size) / 2 - dy * pull;

        const boost = 1 + BRIGHTNESS_BOOST * ease;
        ctx.fillStyle = `rgb(${Math.min(255, r * boost) | 0}, ${Math.min(255, g * boost) | 0}, ${Math.min(255, b * boost) | 0})`;
        ctx.fillRect(px, py, size - 1, size - 1);
      } else {
        ctx.fillStyle = `rgb(${r * 0.62 | 0}, ${g * 0.62 | 0}, ${b * 0.62 | 0})`;
        ctx.fillRect(baseX, baseY, CELL_SIZE - 1, CELL_SIZE - 1);
      }
    }
  }

  if (pointer.active) {
    lens.classList.add('is-visible');
    lens.style.transform = `translate3d(${(pointer.x - MAGNIFY_RADIUS).toFixed(1)}px, ${(pointer.y - MAGNIFY_RADIUS).toFixed(1)}px, 0)`;
  } else {
    lens.classList.remove('is-visible');
  }

  requestAnimationFrame(frame);
}

const img = new Image();
img.onload = () => {
  sampleImage(img);
};
img.src = '/assets/abstract-03.jpg';

resize();
new ResizeObserver(resize).observe(stage);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

requestAnimationFrame(frame);
