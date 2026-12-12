/**
 * Vertical column rain glyphs: vertical columns of monospace telemetry glyphs stream down a
 * paper-white field behind a crisp foreground title. Each stream is led by a bright indigo
 * head with an ink-navy tail fading behind it, and glyphs flicker to new characters as the
 * columns fall, so the field reads as a live but calm data signal.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_GAP = 30; // horizontal px between glyph columns
const ROW_STEP = 24; // vertical px between glyphs in a column
const MIN_SPEED = 120; // slowest column drift speed in px/s
const MAX_SPEED = 240; // fastest column drift speed in px/s
const TICK_RATE = 1.4; // glyph churn ticks per second
const SWAP_CHANCE = 0.3; // chance a glyph re-rolls its character on a tick
const GLYPHS = '0123456789ABCDEF+-.:/';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const HEAD_INK = '29, 78, 216'; // indigo head of each stream
const BODY_INK = '15, 23, 42'; // ink navy of the falling tail

let width = 1;
let height = 1;
let columns = [];

let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Stateless integer hash -> [0, 1), so churn is deterministic for a given tick.
function hash(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 2654435761);
  x ^= x >>> 13;
  x = Math.imul(x, 1597334677);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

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
    const length = 16 + Math.floor(rand() * 15);
    const chars = Array.from({ length }, () => GLYPHS[Math.floor(rand() * GLYPHS.length)]);
    columns.push({
      x: i * COLUMN_GAP + COLUMN_GAP * 0.5,
      offset: rand() * (height + length * ROW_STEP),
      speed: MIN_SPEED + rand() * (MAX_SPEED - MIN_SPEED),
      phase: rand() * 10,
      chars,
    });
  }
}

function render(now) {
  ctx.clearRect(0, 0, width, height);
  ctx.font = '600 19px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const tick = Math.floor(now * TICK_RATE);

  for (let c = 0; c < columns.length; c++) {
    const col = columns[c];
    const span = height + col.chars.length * ROW_STEP;
    const headY = (col.offset + now * col.speed) % span;
    const colTick = tick + Math.floor(col.phase * TICK_RATE);

    // lane: a soft rail running the length of the stream, grounding the column
    const tailY = headY - (col.chars.length - 1) * ROW_STEP;
    const laneTop = Math.max(0, tailY);
    const laneBottom = Math.min(height, headY);
    if (laneBottom > laneTop) {
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(col.x, laneTop);
      ctx.lineTo(col.x, laneBottom);
      ctx.stroke();
    }

    for (let i = 0; i < col.chars.length; i++) {
      const y = headY - i * ROW_STEP;
      if (y < -ROW_STEP || y > height + ROW_STEP) continue;
      let ch = col.chars[i];
      if (hash(c * 7919 + i * 31 + colTick * 13) < SWAP_CHANCE) {
        ch = GLYPHS[Math.floor(hash(c * 104729 + i * 97 + colTick * 7) * GLYPHS.length)];
      }
      const fade = 1 - i / col.chars.length;
      if (i === 0) {
        ctx.fillStyle = 'rgba(' + HEAD_INK + ', 0.95)';
      } else {
        ctx.fillStyle = 'rgba(' + BODY_INK + ', ' + (0.16 + 0.44 * fade).toFixed(3) + ')';
      }
      ctx.fillText(ch, col.x, y);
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
