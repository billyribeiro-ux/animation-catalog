/**
 * Isometric lattice of shaded 2D cubes bobbing in a smooth diagonal traveling wave.
 * Painter's algorithm back-to-front draw order with three shaded faces per prism.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 11; // cubes along each axis (GRID x GRID)
const TILE_W = 46; // horizontal isometric diamond width
const TILE_H = 26; // vertical isometric diamond height
const BASE_DEPTH = 30; // base vertical column height
const WAVE_AMP = 34; // vertical wave amplitude in px
const WAVE_SPEED = 2.6; // wave frequency in radians per second
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCube(cx, cy, w, h, depth, lift) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const topY = cy - lift;

  // Color shifts subtly warmer as the cube rises toward the wave crest.
  const crest = Math.max(0, Math.min(1, (lift / WAVE_AMP + 1) * 0.5));
  const topColor = `hsl(${24 - crest * 10}, ${38 + crest * 34}%, ${84 - crest * 12}%)`;
  const leftColor = `hsl(${24 - crest * 8}, ${30 + crest * 26}%, ${64 - crest * 12}%)`;
  const rightColor = `hsl(${22 - crest * 6}, ${24 + crest * 18}%, ${42 - crest * 10}%)`;

  // Top face.
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(cx, topY - hh);
  ctx.lineTo(cx + hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx - hw, topY);
  ctx.closePath();
  ctx.fill();

  // Left face.
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(cx - hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx, topY + hh + depth);
  ctx.lineTo(cx - hw, topY + depth);
  ctx.closePath();
  ctx.fill();

  // Right face.
  ctx.fillStyle = rightColor;
  ctx.beginPath();
  ctx.moveTo(cx + hw, topY);
  ctx.lineTo(cx, topY + hh);
  ctx.lineTo(cx, topY + hh + depth);
  ctx.lineTo(cx + hw, topY + depth);
  ctx.closePath();
  ctx.fill();

  // Crisp subtle edge highlight on top ridge.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx - hw, topY);
  ctx.lineTo(cx, topY - hh);
  ctx.lineTo(cx + hw, topY);
  ctx.stroke();
}

function render(now) {
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / 1280, height / 720);
  const tw = TILE_W * Math.max(0.72, scale);
  const th = TILE_H * Math.max(0.72, scale);
  const depth = BASE_DEPTH * Math.max(0.72, scale);
  const amp = WAVE_AMP * Math.max(0.72, scale);

  const originX = width * 0.62;
  const originY = height * 0.5 - (GRID * th) * 0.44;

  // Painter's order: back-to-front by (row + col).
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const ix = originX + (col - row) * (tw * 0.5);
      const iy = originY + (col + row) * (th * 0.5);
      const diag = (row + col) * 0.52;
      const lift = Math.sin(diag - now * WAVE_SPEED) * amp;
      drawCube(ix, iy, tw * 0.92, th * 0.92, depth + (lift + amp) * 0.45, lift);
    }
  }
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
