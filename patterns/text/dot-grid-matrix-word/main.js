/**
 * Dot grid matrix word: rasterizes a bold display word onto a crisp circular LED
 * dot grid and sweeps a traveling diagonal brightness wave across the diodes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SIGNAL';
const PITCH = 11; // px spacing between LED dot centers
const WAVE_SPEED = 2.6; // radians per second for the diagonal wave
const WAVE_FREQ = 0.018; // spatial frequency along the diagonal
const BASE_RADIUS = 2.4; // resting dot radius in px
const PEAK_RADIUS = 4.3; // dot radius at the wave crest
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let dots = [];

function buildGrid() {
  width = Math.max(1, board.clientWidth);
  height = Math.max(1, board.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Offscreen rasterization of the word.
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');
  const fontSize = Math.min(width * 0.24, height * 0.62);
  octx.font = `800 ${fontSize}px "Mona Sans Var", sans-serif`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillStyle = '#ffffff';
  octx.fillText(WORD, width / 2, height / 2 + fontSize * 0.04);

  const img = octx.getImageData(0, 0, width, height).data;
  const cols = Math.floor((width - PITCH * 2) / PITCH);
  const rows = Math.floor((height - PITCH * 2) / PITCH);
  const offsetX = (width - (cols - 1) * PITCH) / 2;
  const offsetY = (height - (rows - 1) * PITCH) / 2;

  dots = [];
  for (let r = 0; r < rows; r++) {
    const y = Math.round(offsetY + r * PITCH);
    for (let c = 0; c < cols; c++) {
      const x = Math.round(offsetX + c * PITCH);
      const alpha = img[(y * width + x) * 4 + 3] / 255;
      dots.push({ x, y, on: alpha > 0.35, diag: (x + y * 0.85) * WAVE_FREQ });
    }
  }
}

function render(now) {
  const t = now * 0.001;
  ctx.clearRect(0, 0, width, height);

  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const wave = 0.5 + 0.5 * Math.sin(d.diag - t * WAVE_SPEED);
    const crest = wave * wave * wave;

    if (d.on) {
      const r = BASE_RADIUS + (PEAK_RADIUS - BASE_RADIUS) * crest;
      const g = Math.round(140 + 115 * crest);
      const b = Math.round(28 + 180 * crest);
      ctx.fillStyle = `rgb(255, ${g}, ${b})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const dim = Math.round(26 + 18 * wave);
      ctx.fillStyle = `rgb(${dim}, ${dim + 4}, ${dim + 12})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

async function init() {
  await document.fonts.load('800 120px "Mona Sans Var"');
  buildGrid();
  new ResizeObserver(buildGrid).observe(board);
  render(0);

  function frame(now) {
    render(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

init();
