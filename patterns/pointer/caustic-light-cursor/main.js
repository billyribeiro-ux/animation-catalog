/**
 * Caustic light cursor.
 * Renders a dark midnight-blue ceramic tile surface to an offscreen static canvas, then
 * composites a real-time shimmering underwater caustic patch evaluated on a compact offscreen
 * buffer that smoothly tracks the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILE_SIZE = 64; // px width/height of each glazed tile
const PATCH_RADIUS = 250; // display radius in px of the caustic pool
const PATCH_RES = 148; // offscreen buffer size (148x148 is crisp yet fast in software canvas)
const FOLLOW_SPEED = 7.5; // exponential tracking responsiveness
const SHIMMER_SPEED = 1.65; // refractive animation rate
const CAUSTIC_INTENSITY = 1.18; // filament luminance multiplier
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const coordsEl = document.querySelector('[data-coords]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Static offscreen canvas holding the midnight-blue tiled basin.
const tileCanvas = document.createElement('canvas');
const tileCtx = tileCanvas.getContext('2d');

// Compact offscreen canvas holding the animated caustic patch.
const patchCanvas = document.createElement('canvas');
patchCanvas.width = PATCH_RES;
patchCanvas.height = PATCH_RES;
const patchCtx = patchCanvas.getContext('2d');
const patchImage = patchCtx.createImageData(PATCH_RES, PATCH_RES);

let width = 1;
let height = 1;
let cursorX = 0;
let cursorY = 0;
let targetX = 0;
let targetY = 0;
let hasMoved = false;

function buildTiles() {
  tileCanvas.width = Math.round(width * DPR);
  tileCanvas.height = Math.round(height * DPR);
  tileCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Deep nocturnal water gradient base.
  const bg = tileCtx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#040a16');
  bg.addColorStop(0.55, '#071429');
  bg.addColorStop(1, '#040b18');
  tileCtx.fillStyle = bg;
  tileCtx.fillRect(0, 0, width, height);

  const cols = Math.ceil(width / TILE_SIZE) + 1;
  const rows = Math.ceil(height / TILE_SIZE) + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      // Subtle deterministic glaze variation per ceramic tile.
      const h = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
      const shade = (h - Math.floor(h)) * 0.055;
      tileCtx.fillStyle = `rgba(38, 92, 160, ${(0.07 + shade).toFixed(3)})`;
      tileCtx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);

      // Subtle upper-left specular bevel on each tile.
      tileCtx.fillStyle = 'rgba(130, 210, 255, 0.045)';
      tileCtx.fillRect(x + 2, y + 2, TILE_SIZE - 4, 1.5);
      tileCtx.fillRect(x + 2, y + 2, 1.5, TILE_SIZE - 4);
    }
  }

  // Recessed grout grid lines.
  tileCtx.strokeStyle = 'rgba(2, 7, 16, 0.78)';
  tileCtx.lineWidth = 2;
  tileCtx.beginPath();
  for (let x = 0; x <= width; x += TILE_SIZE) {
    tileCtx.moveTo(x, 0);
    tileCtx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += TILE_SIZE) {
    tileCtx.moveTo(0, y);
    tileCtx.lineTo(width, y);
  }
  tileCtx.stroke();
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildTiles();

  if (!hasMoved) {
    targetX = width * 0.72;
    targetY = height * 0.34;
    cursorX = targetX;
    cursorY = targetY;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  targetX = event.clientX - rect.left;
  targetY = event.clientY - rect.top;
  hasMoved = true;
});

function computeCausticPatch(timeSec, worldX, worldY) {
  const data = patchImage.data;
  const half = PATCH_RES * 0.5;
  const invHalf = 1 / half;
  const scale = (PATCH_RADIUS * 2) / PATCH_RES;
  const t = timeSec * SHIMMER_SPEED;

  for (let py = 0; py < PATCH_RES; py++) {
    const ny = (py - half) * invHalf;
    const ny2 = ny * ny;
    const wy = (worldY + (py - half) * scale) * 0.022;

    for (let px = 0; px < PATCH_RES; px++) {
      const idx = (py * PATCH_RES + px) * 4;
      const nx = (px - half) * invHalf;
      const r2 = nx * nx + ny2;
      if (r2 >= 1) {
        data[idx + 3] = 0;
        continue;
      }

      // Smooth radial envelope so the caustic pool melts softly into dark water.
      const falloff = (1 - r2) * (1 - r2);
      const wx = (worldX + (px - half) * scale) * 0.022;

      // Domain-warped multi-directional wave interference producing crisp bright caustic ridges.
      const warpX = Math.sin(wy * 1.4 + t * 0.9) * 0.75 + Math.cos((wx + wy) * 0.9 - t * 0.65) * 0.5;
      const warpY = Math.cos(wx * 1.3 - t * 0.8) * 0.75 + Math.sin((wx - wy) * 1.05 + t * 0.7) * 0.5;
      const ux = wx + warpX;
      const uy = wy + warpY;

      const w1 = Math.abs(Math.sin(ux * 1.55 + Math.cos(uy * 1.35 + t)));
      const w2 = Math.abs(Math.sin(uy * 1.7 - Math.sin(ux * 1.25 - t * 1.15)));
      const w3 = Math.abs(Math.sin((ux + uy) * 1.12 + t * 0.85));

      const ridge1 = Math.pow(1 - w1, 3.2);
      const ridge2 = Math.pow(1 - w2, 3.2);
      const ridge3 = Math.pow(1 - w3, 2.6);

      const filament = Math.min(1, (ridge1 * 0.58 + ridge2 * 0.54 + ridge3 * 0.32) * CAUSTIC_INTENSITY);
      const ambientGlow = 0.24 * falloff;
      const power = (ambientGlow + filament * 0.96) * falloff;

      data[idx] = Math.min(255, Math.round(72 + filament * 165));
      data[idx + 1] = Math.min(255, Math.round(195 + filament * 60));
      data[idx + 2] = 255;
      data[idx + 3] = Math.min(255, Math.round(power * 238));
    }
  }
  patchCtx.putImageData(patchImage, 0, 0);
}

function render(nowSec) {
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(tileCanvas, 0, 0, width, height);

  computeCausticPatch(nowSec, cursorX, cursorY);

  // Additive underwater light projection over the midnight-blue tiles.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(
    patchCanvas,
    cursorX - PATCH_RADIUS,
    cursorY - PATCH_RADIUS,
    PATCH_RADIUS * 2,
    PATCH_RADIUS * 2,
  );
  ctx.restore();

  // Subtle tile-edge specular catch right inside the caustic pool.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cursorX, cursorY, PATCH_RADIUS * 0.85, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(165, 243, 255, 0.16)';
  ctx.lineWidth = 1;
  const startX = Math.floor((cursorX - PATCH_RADIUS) / TILE_SIZE) * TILE_SIZE;
  const startY = Math.floor((cursorY - PATCH_RADIUS) / TILE_SIZE) * TILE_SIZE;
  ctx.beginPath();
  for (let x = startX; x <= cursorX + PATCH_RADIUS; x += TILE_SIZE) {
    ctx.moveTo(x + 2, cursorY - PATCH_RADIUS);
    ctx.lineTo(x + 2, cursorY + PATCH_RADIUS);
  }
  for (let y = startY; y <= cursorY + PATCH_RADIUS; y += TILE_SIZE) {
    ctx.moveTo(cursorX - PATCH_RADIUS, y + 2);
    ctx.lineTo(cursorX + PATCH_RADIUS, y + 2);
  }
  ctx.stroke();
  ctx.restore();

  coordsEl.textContent = `POOL ${(cursorX / width).toFixed(2)} / ${(cursorY / height).toFixed(2)}`;
}

new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now();
function frame(now) {
  const dt = Math.min(0.15, Math.max(0, (now - prevTime) / 1000));
  prevTime = now;
  const ease = 1 - Math.exp(-FOLLOW_SPEED * dt);
  cursorX += (targetX - cursorX) * ease;
  cursorY += (targetY - cursorY) * ease;
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
