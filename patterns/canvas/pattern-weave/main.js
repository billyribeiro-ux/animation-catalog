/**
 * Pattern weave: interlaced warp and weft bands rendered on a 2D canvas.
 *
 * All vertical warp bands are stroked first, then all horizontal weft bands, and finally each
 * crossing where the weave draft puts warp on top is clipped and over-drawn with a soft shadow
 * so the ribbons genuinely weave over and under while undulating smoothly with a travelling wave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 54; // spacing between adjacent warp and weft bands in CSS px
const BAND_RATIO = 0.62; // ribbon width as a fraction of CELL_SIZE
const WAVE_AMP = 14; // maximum sinusoidal sway of each band in px
const WAVE_FREQ = 0.0085; // spatial frequency of the ripple along a band
const WAVE_SPEED = 1.65; // radians per second for the travelling tension wave
const SHUTTLE_SPEED = 0.52; // speed of the warm highlight band sweeping diagonally
const BG = '#f3ede2';
const WARP_COLORS = ['#1d2f4e', '#263e66', '#1a2942', '#354d6e'];
const WEFT_COLORS = ['#c44d2d', '#d39a3b', '#4d6b57', '#b53f24'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 0;
let rows = 0;
const STEP = 18;

// Classic 2/2 twill draft: two over, two under, offset by one per row.
function isWarpOver(col, row) {
  return ((col + row) & 3) < 2;
}

function warpX(col, y, t) {
  const base = (col + 0.5) * CELL_SIZE;
  return base + Math.sin(y * WAVE_FREQ + col * 0.55 - t * WAVE_SPEED) * WAVE_AMP;
}

function weftY(row, x, t) {
  const base = (row + 0.5) * CELL_SIZE;
  return base + Math.cos(x * WAVE_FREQ + row * 0.55 - t * WAVE_SPEED * 0.9) * WAVE_AMP;
}

function strokeWarp(col, t, bandW, highlight) {
  const color = WARP_COLORS[((col % WARP_COLORS.length) + WARP_COLORS.length) % WARP_COLORS.length];
  ctx.beginPath();
  for (let y = -CELL_SIZE; y <= height + CELL_SIZE; y += STEP) {
    const x = warpX(col, y, t);
    if (y === -CELL_SIZE) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineWidth = bandW;
  ctx.strokeStyle = color;
  ctx.stroke();

  // Woven sheen thread along the centre of the ribbon.
  ctx.lineWidth = Math.max(1.5, bandW * 0.16);
  ctx.strokeStyle = highlight > 0.5 ? 'rgba(243, 237, 226, 0.34)' : 'rgba(243, 237, 226, 0.16)';
  ctx.stroke();

  // Subtle dark selvedge edge.
  ctx.lineWidth = bandW + 1.5;
  ctx.strokeStyle = 'rgba(25, 23, 19, 0.08)';
  ctx.stroke();
}

function strokeWeft(row, t, bandW, shuttleBoost) {
  const color = WEFT_COLORS[((row % WEFT_COLORS.length) + WEFT_COLORS.length) % WEFT_COLORS.length];
  ctx.beginPath();
  for (let x = -CELL_SIZE; x <= width + CELL_SIZE; x += STEP) {
    const y = weftY(row, x, t);
    if (x === -CELL_SIZE) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineWidth = bandW;
  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.lineWidth = Math.max(1.5, bandW * 0.18);
  ctx.strokeStyle = `rgba(255, 246, 228, ${0.18 + shuttleBoost * 0.28})`;
  ctx.stroke();
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(width / CELL_SIZE) + 2;
  rows = Math.ceil(height / CELL_SIZE) + 2;
}

function render(t) {
  const bandW = CELL_SIZE * BAND_RATIO;
  const shuttle = (t * SHUTTLE_SPEED) % 1;
  const deg = Math.round(((t * WAVE_SPEED * 180) / Math.PI) % 360);
  phaseEl.textContent = `${String(deg).padStart(3, '0')}°`;

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  // 1. Draw all vertical warp bands.
  for (let c = -1; c <= cols; c++) {
    const pulse = 0.5 + 0.5 * Math.sin(c * 0.45 - t * 2.1);
    strokeWarp(c, t, bandW * (0.94 + pulse * 0.1), pulse);
  }

  // 2. Draw all horizontal weft bands with a subtle drop shadow onto the warp beneath.
  for (let r = -1; r <= rows; r++) {
    const norm = (r + 1) / Math.max(1, rows + 1);
    const dist = Math.abs(((norm - shuttle + 1.5) % 1) - 0.5);
    const boost = Math.max(0, 1 - dist * 5);
    const w = bandW * (0.92 + boost * 0.14);

    // Shadow pass under weft.
    ctx.save();
    ctx.beginPath();
    for (let x = -CELL_SIZE; x <= width + CELL_SIZE; x += STEP) {
      const y = weftY(r, x, t) + 3;
      if (x === -CELL_SIZE) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = w + 5;
    ctx.strokeStyle = 'rgba(25, 23, 19, 0.13)';
    ctx.stroke();
    ctx.restore();

    strokeWeft(r, t, w, boost);
  }

  // 3. Re-draw warp crossings wherever the twill draft places warp over weft.
  const clipHalf = CELL_SIZE * 0.52;
  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      if (!isWarpOver(c, r)) continue;
      // Approximate crossing coordinate with two iterations.
      let cx = (c + 0.5) * CELL_SIZE;
      let cy = (r + 0.5) * CELL_SIZE;
      cy = weftY(r, cx, t);
      cx = warpX(c, cy, t);
      cy = weftY(r, cx, t);

      const pulse = 0.5 + 0.5 * Math.sin(c * 0.45 - t * 2.1);
      const w = bandW * (0.94 + pulse * 0.1);
      const color = WARP_COLORS[((c % WARP_COLORS.length) + WARP_COLORS.length) % WARP_COLORS.length];

      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - clipHalf, cy - clipHalf, clipHalf * 2, clipHalf * 2);
      ctx.clip();

      // Local short segment of the vertical warp band passing over the weft.
      const y0 = cy - clipHalf - 8;
      const y1 = cy;
      const y2 = cy + clipHalf + 8;
      const x0 = warpX(c, y0, t);
      const x1 = warpX(c, y1, t);
      const x2 = warpX(c, y2, t);

      // Cast shadow onto the weft underneath.
      ctx.beginPath();
      ctx.moveTo(x0 + 3, y0);
      ctx.quadraticCurveTo(x1 + 3, y1, x2 + 3, y2);
      ctx.lineWidth = w + 7;
      ctx.strokeStyle = 'rgba(25, 23, 19, 0.22)';
      ctx.stroke();

      // Over-passing warp ribbon.
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.lineWidth = w;
      ctx.strokeStyle = color;
      ctx.stroke();

      // Sheen thread on top.
      ctx.lineWidth = Math.max(1.5, w * 0.16);
      ctx.strokeStyle = pulse > 0.5 ? 'rgba(243, 237, 226, 0.38)' : 'rgba(243, 237, 226, 0.18)';
      ctx.stroke();

      ctx.restore();
    }
  }
}

new ResizeObserver(() => {
  resize();
  render(performance.now() / 1000);
}).observe(hero);

resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
