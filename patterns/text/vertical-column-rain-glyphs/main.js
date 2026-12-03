/**
 * Vertical column rain glyphs: minimalist vertical columns of pale monospace glyphs drift
 * gently downward on a 2D canvas behind a crisp foreground title.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_GAP = 42; // horizontal px between glyph columns
const ROW_STEP = 26; // vertical px between glyphs in a column
const MIN_SPEED = 42; // slowest column drift speed in px/s
const MAX_SPEED = 96; // fastest column drift speed in px/s
const GLYPHS = '0123456789ABCDEF+-.:/';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let columns = [];

let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function setup() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  seed = 42;
  columns = [];
  const count = Math.ceil(width / COLUMN_GAP);
  for (let i = 0; i < count; i++) {
    const length = 7 + Math.floor(rand() * 10);
    const chars = Array.from({ length }, () => GLYPHS[Math.floor(rand() * GLYPHS.length)]);
    columns.push({
      x: i * COLUMN_GAP + COLUMN_GAP * 0.5,
      offset: rand() * (height + length * ROW_STEP),
      speed: MIN_SPEED + rand() * (MAX_SPEED - MIN_SPEED),
      chars,
    });
  }
}

function render(now) {
  ctx.clearRect(0, 0, width, height);
  ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let c = 0; c < columns.length; c++) {
    const col = columns[c];
    const span = height + col.chars.length * ROW_STEP;
    const headY = ((col.offset + now * col.speed) % span);

    for (let i = 0; i < col.chars.length; i++) {
      const y = headY - i * ROW_STEP;
      if (y < -ROW_STEP || y > height + ROW_STEP) continue;
      const fade = 1 - i / col.chars.length;
      const alpha = i === 0 ? 0.55 : fade * 0.28;
      ctx.fillStyle = `rgba(30, 41, 59, ${alpha.toFixed(3)})`;
      ctx.fillText(col.chars[i], col.x, y);
    }
  }
}

new ResizeObserver(setup).observe(stage);
setup();

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
