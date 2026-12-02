/**
 * Animated film grain overlay on images.
 *
 * Pre-generates a bank of clumped organic grain tiles (fine silver-halide noise, 2x2 emulsion
 * clumps, faint dust specks and subtle hairline scratches) and composites them onto each image
 * at a stepped cinema frame rate driven by wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FPS = 18; // cinema cadence at which the grain frames step
const TILE_COUNT = 10; // distinct pre-rendered procedural grain tiles in the bank
const TILE_WIDTH = 300; // resolution of each grain tile (scaled crisply onto plates)
const TILE_HEIGHT = 220;
const GATE_WEAVE = 1.4; // subtle projector frame jitter in px
const EXPOSURE_FLICKER = 0.045; // subtle lamp brightness breath between film frames
const STOCKS = {
  400: { opacity: 0.34, label: 'FINE 400' },
  1600: { opacity: 0.62, label: 'PUSHED 1600' },
  3200: { opacity: 0.84, label: 'RAW 3200' },
};
// ---------------------------------------------------------------------------------------------

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const frameReadout = document.querySelector('[data-frame]');
const fpsReadout = document.querySelector('[data-fps]');
const stockLabel = document.querySelector('[data-stock-label]');
const stockButtons = [...document.querySelectorAll('[data-stock]')];

let activeStock = STOCKS[1600];
fpsReadout.textContent = `${FPS} FPS`;

// Deterministic PRNG so grain tiles build identically across reloads.
function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pre-build a bank of clumped 35mm grain tiles once at startup.
const grainBank = Array.from({ length: TILE_COUNT }, (_, index) => {
  const tile = document.createElement('canvas');
  tile.width = TILE_WIDTH;
  tile.height = TILE_HEIGHT;
  const gctx = tile.getContext('2d');
  const imageData = gctx.createImageData(TILE_WIDTH, TILE_HEIGHT);
  const data = imageData.data;
  const rand = mulberry32(9103 + index * 7919);

  // Build coarse 2x2 clump grid for tactile silver-halide clusters.
  const cw = Math.ceil(TILE_WIDTH / 2);
  const ch = Math.ceil(TILE_HEIGHT / 2);
  const clumps = new Float32Array(cw * ch);
  for (let i = 0; i < clumps.length; i++) {
    clumps[i] = (rand() + rand() - 1) * 76;
  }

  for (let y = 0; y < TILE_HEIGHT; y++) {
    const cy = (y >> 1) * cw;
    for (let x = 0; x < TILE_WIDTH; x++) {
      const fine = (rand() + rand() - 1) * 58;
      const clump = clumps[cy + (x >> 1)];
      const base = 128 + fine * 0.56 + clump * 0.74;
      // Subtle warm/cool emulsion dye variance.
      const chroma = (rand() - 0.5) * 16;
      const offset = (y * TILE_WIDTH + x) * 4;
      data[offset] = Math.max(0, Math.min(255, base + chroma));
      data[offset + 1] = Math.max(0, Math.min(255, base));
      data[offset + 2] = Math.max(0, Math.min(255, base - chroma * 0.8));
      data[offset + 3] = 255;
    }
  }
  gctx.putImageData(imageData, 0, 0);

  // Add a few faint organic film-gate dust specks and one subtle vertical hairline.
  const speckCount = 6 + (index % 5);
  for (let s = 0; s < speckCount; s++) {
    const sx = rand() * TILE_WIDTH;
    const sy = rand() * TILE_HEIGHT;
    const sr = 0.7 + rand() * 1.6;
    gctx.fillStyle = rand() > 0.35 ? 'rgba(255, 248, 232, 0.52)' : 'rgba(18, 15, 12, 0.45)';
    gctx.beginPath();
    gctx.arc(sx, sy, sr, 0, Math.PI * 2);
    gctx.fill();
  }
  if (index % 2 === 0) {
    const lx = Math.floor(rand() * TILE_WIDTH) + 0.5;
    gctx.strokeStyle = 'rgba(255, 246, 228, 0.24)';
    gctx.lineWidth = 1;
    gctx.beginPath();
    gctx.moveTo(lx, rand() * TILE_HEIGHT * 0.3);
    gctx.lineTo(lx + (rand() - 0.5) * 1.5, TILE_HEIGHT * (0.55 + rand() * 0.45));
    gctx.stroke();
  }

  return tile;
});

const plates = [...document.querySelectorAll('[data-grain-plate]')].map((canvas, plateIndex) => {
  const ctx = canvas.getContext('2d');
  const img = new Image();
  const state = { canvas, ctx, img, loaded: false, width: 1, height: 1, plateIndex };
  img.onload = () => {
    state.loaded = true;
    drawPlate(state, lastStep);
  };
  img.src = canvas.dataset.src;
  return state;
});

function resizePlate(plate) {
  const wrap = plate.canvas.parentElement;
  const w = Math.max(1, wrap.clientWidth);
  const h = Math.max(1, wrap.clientHeight);
  plate.width = w;
  plate.height = h;
  plate.canvas.width = Math.round(w * DPR);
  plate.canvas.height = Math.round(h * DPR);
  plate.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawPlate(plate, step) {
  const { ctx, img, width, height, plateIndex } = plate;
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Subtle stepped projector gate weave.
  const hash = Math.sin((step + 1) * 12.9898 + plateIndex * 78.233) * 43758.5453;
  const fracA = hash - Math.floor(hash);
  const fracB = (hash * 1.37) - Math.floor(hash * 1.37);
  const jitterX = (fracA - 0.5) * 2 * GATE_WEAVE;
  const jitterY = (fracB - 0.5) * 2 * GATE_WEAVE;

  if (plate.loaded) {
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = width / height;
    const pad = Math.ceil(GATE_WEAVE * 2) + 2;
    let drawW = width + pad * 2;
    let drawH = height + pad * 2;
    if (boxAspect > imgAspect) {
      drawH = drawW / imgAspect;
    } else {
      drawW = drawH * imgAspect;
    }
    const dx = (width - drawW) / 2 + jitterX;
    const dy = (height - drawH) / 2 + jitterY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    ctx.fillStyle = '#1b1916';
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle cinema lamp exposure breath.
  const flicker = (fracA - 0.5) * 2 * EXPOSURE_FLICKER;
  if (flicker > 0) {
    ctx.fillStyle = `rgba(255, 244, 224, ${flicker.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = `rgba(10, 8, 6, ${(-flicker).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Composite stepped clumped film grain tile with alternating flip/mirror transforms.
  const tile = grainBank[(step + plateIndex * 3) % TILE_COUNT];
  const flipX = ((step + plateIndex) & 1) ? -1 : 1;
  const flipY = ((step + plateIndex) & 2) ? -1 : 1;

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(flipX, flipY);
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = activeStock.opacity;
  ctx.drawImage(tile, -width / 2, -height / 2, width, height);

  // Second lighter soft-light pass enhances tactile readability in darks and highlights.
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = activeStock.opacity * 0.45;
  ctx.drawImage(tile, -width / 2, -height / 2, width, height);
  ctx.restore();

  // Gentle darkroom optical vignette.
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.25,
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.56
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(8, 7, 6, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

let lastStep = 0;

function renderAll(step) {
  frameReadout.textContent = String((step % 999) + 1).padStart(3, '0');
  plates.forEach((plate) => drawPlate(plate, step));
}

stockButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const iso = button.dataset.stock;
    activeStock = STOCKS[iso];
    stockLabel.textContent = activeStock.label;
    stockButtons.forEach((btn) => btn.classList.toggle('active', btn === button));
    renderAll(lastStep);
  });
});

function layout() {
  plates.forEach(resizePlate);
  renderAll(lastStep);
}

new ResizeObserver(layout).observe(document.querySelector('.plates'));
layout();

function frame(now) {
  const step = Math.floor((now / 1000) * FPS);
  if (step !== lastStep) {
    lastStep = step;
    renderAll(step);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
