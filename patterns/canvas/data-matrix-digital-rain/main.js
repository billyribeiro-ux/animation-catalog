/**
 * Digital rain. Each column drops its bright head glyph at its own speed; the trail is not
 * stored anywhere — every frame a translucent fade rect multiplies the old frame towards the
 * background, so yesterday's heads decay into the dark. Heads pick a new glyph per row, a
 * few columns surge white, and the whole screen is one fillRect plus two fillTexts per
 * column.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 17;        // px cell size at unit 1
const FADE = 0.13;      // per-frame alpha of the fade rect (smaller = longer trails)
const SPEED_MIN = 7;    // rows per second
const SPEED_MAX = 17;
const TRAIL_MIN = 12;   // rows of tail before a column resets
const TRAIL_MAX = 30;
const SURGE_CHANCE = 0.06; // chance a reset column surges white this cycle
const HEAD = '#dcffe9';
const TRAIL = 'rgba(88, 226, 140, 0.55)';
const BG = '#030906';
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:・.=*+-<>¦';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// The baked sprite behind each head is one blit — no gradients per frame.
const headSprite = document.createElement('canvas');
headSprite.width = 96;
headSprite.height = 96;
{
  const g = headSprite.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  rg.addColorStop(0, 'rgba(120, 255, 180, 0.5)');
  rg.addColorStop(0.5, 'rgba(82, 242, 160, 0.14)');
  rg.addColorStop(1, 'rgba(82, 242, 160, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
}

let W = 1;
let H = 1;
let unit = 1;
let cell = CELL;
let cols = 0;
let rows = 0;
let y = new Float32Array(0);
let speed = new Float32Array(0);
let len = new Float32Array(0);
let glyph = new Int32Array(0);
let surge = new Uint8Array(0);
let lastRow = new Int32Array(0);

function build() {
  cols = Math.max(1, Math.ceil(W / cell));
  rows = Math.ceil(H / cell) + 2;
  y = new Float32Array(cols);
  speed = new Float32Array(cols);
  len = new Float32Array(cols);
  glyph = new Int32Array(cols);
  surge = new Uint8Array(cols);
  lastRow = new Int32Array(cols);
  for (let i = 0; i < cols; i++) {
    y[i] = Math.random() * rows * 1.4 - rows * 0.2;
    speed[i] = SPEED_MIN + Math.random() * (SPEED_MAX - SPEED_MIN);
    len[i] = TRAIL_MIN + Math.random() * (TRAIL_MAX - TRAIL_MIN);
    glyph[i] = Math.floor(Math.random() * GLYPHS.length);
    lastRow[i] = Math.floor(y[i]);
    surge[i] = Math.random() < SURGE_CHANCE ? 1 : 0;
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.5, Math.min(W / 1280, H / 720)));
  cell = Math.max(11, Math.round(CELL * unit));
  ctx.font = `bold ${cell - 3}px Menlo, "Hiragino Sans", "Hiragino Kaku Gothic ProN", monospace`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  build();
}

function paint(dt) {
  // The fade rect IS the trail: old frames decay towards the background one step at a time.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(3, 9, 6, ${FADE})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const spriteSize = cell * 1.7;
  for (let i = 0; i < cols; i++) {
    y[i] += speed[i] * dt;
    const row = Math.floor(y[i]);
    if (row !== lastRow[i]) {
      lastRow[i] = row;
      glyph[i] = Math.floor(Math.random() * GLYPHS.length);
    }
    if (y[i] - len[i] > rows) {
      y[i] = -Math.random() * 12;
      lastRow[i] = Math.floor(y[i]);
      speed[i] = SPEED_MIN + Math.random() * (SPEED_MAX - SPEED_MIN);
      len[i] = TRAIL_MIN + Math.random() * (TRAIL_MAX - TRAIL_MIN);
      surge[i] = Math.random() < SURGE_CHANCE ? 1 : 0;
      continue;
    }
    if (row < 0 || row > rows) continue;
    const x = i * cell + cell / 2;
    // At the gate's fps the head can jump several cells per frame: fill the skipped cells so
    // the trail stays a continuous column of glyphs.
    ctx.fillStyle = TRAIL;
    for (let r = lastRow[i] + 1; r < row; r++) {
      ctx.fillText(GLYPHS[glyph[i]], x, r * cell);
    }
    ctx.globalAlpha = 0.6;
    ctx.drawImage(headSprite, x - spriteSize / 2, row * cell + cell / 2 - spriteSize / 2, spriteSize, spriteSize);
    ctx.globalAlpha = 1;
    ctx.fillStyle = surge[i] ? '#ffffff' : HEAD;
    ctx.fillText(GLYPHS[glyph[i]], x, row * cell);
    // A trail glyph reshuffles now and then so the wake shimmers.
    if (Math.random() < 0.22) {
      const tr = row - 1 - Math.floor(Math.random() * len[i] * 0.4);
      if (tr >= 0) {
        ctx.fillStyle = TRAIL;
        ctx.fillText(GLYPHS[Math.floor(Math.random() * GLYPHS.length)], x, tr * cell);
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = last ? Math.min(0.25, t - last) : 0.016;
  last = t;
  paint(dt);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
paint(0.016);
requestAnimationFrame(frame);
