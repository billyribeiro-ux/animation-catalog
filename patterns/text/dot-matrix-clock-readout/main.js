/**
 * Dot-matrix clock readout. Renders a crisp 5x7 amber phosphor dot-matrix LED display for
 * live studio timecode and a secondary dot-matrix telemetry ticker + meter bar on a 2D canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_SECONDS = 14 * 3600 + 28 * 60 + 9; // initial studio clock offset (14:28:09)
const FPS = 30; // SMPTE timecode frame rate
const PHOSPHOR_COLOR = '#ffb638'; // lit amber LED colour
const PHOSPHOR_CORE = '#ffe6a3'; // hot inner core of each lit LED
const UNLIT_COLOR = 'rgba(255, 178, 54, 0.085)'; // dim unlit matrix grid cell
const BLOOM_ALPHA = 0.28; // strength of the amber phosphor halo
const TICK_RATE = 1.0; // timecode playback multiplier
// ---------------------------------------------------------------------------------------------

const GLYPHS = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00100', '00100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const canvas = document.querySelector('[data-matrix]');
const ctx = canvas.getContext('2d');
const frameEl = document.querySelector('[data-frame]');
const levelEl = document.querySelector('[data-level]');
const driftEl = document.querySelector('[data-drift]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const two = (n) => String(Math.floor(n)).padStart(2, '0');

let width = 1;
let height = 1;
let glowSprite = null;

// Pre-render one soft amber bloom sprite so the frame loop stays fast in software rendering.
function buildGlowSprite(size) {
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const gctx = sprite.getContext('2d');
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(255, 190, 64, ${BLOOM_ALPHA})`);
  grad.addColorStop(0.45, `rgba(255, 148, 24, ${BLOOM_ALPHA * 0.45})`);
  grad.addColorStop(1, 'rgba(255, 120, 0, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return sprite;
}

function resize() {
  const box = canvas.getBoundingClientRect();
  width = Math.max(1, box.width);
  height = Math.max(1, box.height);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  glowSprite = buildGlowSprite(48);
}

function drawDot(x, y, r, lit, intensity = 1) {
  if (!lit) {
    ctx.fillStyle = UNLIT_COLOR;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const glowSize = r * 7.5;
  ctx.globalAlpha = intensity;
  ctx.drawImage(glowSprite, x - glowSize / 2, y - glowSize / 2, glowSize, glowSize);
  ctx.fillStyle = PHOSPHOR_COLOR;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PHOSPHOR_CORE;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function render(elapsed) {
  const t = elapsed * TICK_RATE;
  const totalSec = START_SECONDS + t;
  const hours = Math.floor(totalSec / 3600) % 24;
  const mins = Math.floor(totalSec / 60) % 60;
  const secs = Math.floor(totalSec) % 60;
  const frames = Math.floor((totalSec % 1) * FPS);
  const pulse = 0.92 + 0.08 * Math.sin(t * 14);
  const colonLit = (totalSec % 1) < 0.72;

  const text = `${two(hours)}:${two(mins)}:${two(secs)}.${two(frames)}`;

  ctx.clearRect(0, 0, width, height);

  // Subtle horizontal phosphor scanlines across the glass panel.
  ctx.fillStyle = 'rgba(255, 195, 90, 0.018)';
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }

  // Primary 5x7 dot-matrix timecode layout.
  const chars = text.length;
  const colsPerChar = 5;
  const gapCols = 1.4;
  const totalCols = chars * colsPerChar + (chars - 1) * gapCols;
  const padX = width * 0.055;
  const usableW = width - padX * 2;
  const step = Math.min(usableW / totalCols, (height * 0.62) / 7);
  const dotR = step * 0.34;
  const startX = (width - totalCols * step) / 2 + step * 0.5;
  const startY = height * 0.16 + step * 0.5;

  for (let c = 0; c < chars; c++) {
    const ch = text[c];
    const bitmap = GLYPHS[ch] || GLYPHS[' '];
    const charX = startX + c * (colsPerChar + gapCols) * step;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        const bit = bitmap[row][col] === '1';
        const lit = bit && (ch !== ':' || colonLit);
        const x = charX + col * step;
        const y = startY + row * step;
        drawDot(x, y, dotR, lit, pulse);
      }
    }
  }

  // Secondary live dot-matrix telemetry level & phase bar below the clock.
  const meterCols = 52;
  const meterY = height * 0.82;
  const meterStep = usableW / meterCols;
  const meterR = Math.max(2, meterStep * 0.27);
  const levelNorm = 0.56 + 0.3 * Math.sin(t * 2.7) + 0.12 * Math.sin(t * 7.1);
  const activeCount = Math.round(levelNorm * meterCols);
  const sweepPos = ((t * 18) % meterCols);

  for (let i = 0; i < meterCols; i++) {
    const mx = padX + (i + 0.5) * meterStep;
    const isLevel = i < activeCount;
    const nearSweep = Math.abs(i - sweepPos) < 1.8;
    const lit = isLevel || nearSweep;
    const intensity = nearSweep ? 1 : isLevel ? 0.78 : 0;
    drawDot(mx, meterY, meterR, lit, intensity);
  }

  // Update studio telemetry DOM readouts.
  frameEl.textContent = String(14820 + Math.floor(t * FPS)).padStart(6, '0');
  const db = (-18 + levelNorm * 14).toFixed(1);
  levelEl.textContent = `${db} dBFS`;
  const drift = (Math.sin(t * 1.9) * 0.08).toFixed(2);
  driftEl.textContent = `${Number(drift) >= 0 ? '+' : ''}${drift} ms`;
}

new ResizeObserver(resize).observe(canvas);
resize();

const t0 = performance.now();
render(0);

function loop(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
