/**
 * Topographic Contours.
 *
 * Evaluates a drifting two-octave gradient noise elevation field on a compact scalar grid and
 * extracts crisp contour isolines via Marching Squares, batching each elevation level into a
 * single path stroke with heavier index contours and warm amber ridge peaks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 74; // horizontal sampling resolution for marching squares
const GRID_ROWS = 44; // vertical sampling resolution for marching squares
const LEVELS = 12; // number of elevation contour thresholds
const NOISE_SCALE = 0.068; // spatial frequency of the terrain ridges
const DRIFT_SPEED = 0.55; // rate at which terrain ridges drift and evolve
const INDEX_EVERY = 3; // every Nth contour is drawn as a bolder index line
const COLORS = {
  bg: '#0c1412',
  grid: 'rgba(139, 163, 152, 0.08)',
  minor: 'rgba(182, 206, 192, 0.34)',
  major: 'rgba(222, 238, 226, 0.78)',
  ridge: '#e6a15c',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const field = new Float32Array((GRID_COLS + 1) * (GRID_ROWS + 1));

// Deterministic 2D Perlin-style gradient noise with zero allocations.
const PERM = new Uint8Array(512);
const GRAD = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];
{
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 48271;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function noise2D(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const X = xi & 255;
  const Y = yi & 255;
  const u = fade(xf);
  const v = fade(yf);

  const g00 = GRAD[PERM[PERM[X] + Y] & 7];
  const g10 = GRAD[PERM[PERM[X + 1] + Y] & 7];
  const g01 = GRAD[PERM[PERM[X] + Y + 1] & 7];
  const g11 = GRAD[PERM[PERM[X + 1] + Y + 1] & 7];

  const n00 = g00[0] * xf + g00[1] * yf;
  const n10 = g10[0] * (xf - 1) + g10[1] * yf;
  const n01 = g01[0] * xf + g01[1] * (yf - 1);
  const n11 = g11[0] * (xf - 1) + g11[1] * (yf - 1);

  const nx0 = n00 + u * (n10 - n00);
  const nx1 = n01 + u * (n11 - n01);
  return nx0 + v * (nx1 - nx0);
}

// Marching squares edge lookup: edges 0=top, 1=right, 2=bottom, 3=left.
const MS_TABLE = [
  [],
  [3, 2],
  [2, 1],
  [3, 1],
  [0, 1],
  [0, 3, 1, 2],
  [0, 2],
  [0, 3],
  [0, 3],
  [0, 2],
  [0, 1, 3, 2],
  [0, 1],
  [3, 1],
  [2, 1],
  [3, 2],
  [],
];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const t = now * DRIFT_SPEED;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle cartographic graticule ticks in the background.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const stepX = width / 8;
  const stepY = height / 5;
  ctx.beginPath();
  for (let i = 1; i < 8; i++) {
    const x = Math.round(i * stepX) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let j = 1; j < 5; j++) {
    const y = Math.round(j * stepY) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Populate the scalar elevation grid with two drifting noise octaves.
  const stride = GRID_COLS + 1;
  const driftX = t * 1.15;
  const driftY = Math.sin(t * 0.65) * 0.9 + t * 0.48;
  let peakVal = -999;
  let peakGX = 0;
  let peakGY = 0;

  for (let gy = 0; gy <= GRID_ROWS; gy++) {
    const ny = gy * NOISE_SCALE;
    const rowOff = gy * stride;
    for (let gx = 0; gx <= GRID_COLS; gx++) {
      const nx = gx * NOISE_SCALE;
      const e1 = noise2D(nx + driftX, ny + driftY);
      const e2 = noise2D(nx * 2.1 - driftY * 0.7 + 13.7, ny * 2.1 + driftX * 0.55 + 7.3) * 0.42;
      const val = (e1 + e2) * 0.65;
      field[rowOff + gx] = val;
      // Track highest visible summit in the upper-right composition area for a survey marker.
      if (val > peakVal && gx > GRID_COLS * 0.35 && gx < GRID_COLS * 0.9 && gy > 4 && gy < GRID_ROWS * 0.72) {
        peakVal = val;
        peakGX = gx;
        peakGY = gy;
      }
    }
  }

  const cellW = width / GRID_COLS;
  const cellH = height / GRID_ROWS;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Extract and draw all contour levels.
  for (let l = 0; l < LEVELS; l++) {
    const threshold = -0.58 + (l / (LEVELS - 1)) * 1.16;
    const isRidge = l >= LEVELS - 2;
    const isMajor = l % INDEX_EVERY === 0;

    ctx.strokeStyle = isRidge ? COLORS.ridge : isMajor ? COLORS.major : COLORS.minor;
    ctx.lineWidth = isRidge ? 1.85 : isMajor ? 1.45 : 0.85;
    ctx.beginPath();

    for (let gy = 0; gy < GRID_ROWS; gy++) {
      const r0 = gy * stride;
      const r1 = r0 + stride;
      const y0 = gy * cellH;
      const y1 = y0 + cellH;

      for (let gx = 0; gx < GRID_COLS; gx++) {
        const v0 = field[r0 + gx]; // top-left
        const v1 = field[r0 + gx + 1]; // top-right
        const v2 = field[r1 + gx + 1]; // bottom-right
        const v3 = field[r1 + gx]; // bottom-left

        const code =
          (v0 > threshold ? 8 : 0) |
          (v1 > threshold ? 4 : 0) |
          (v2 > threshold ? 2 : 0) |
          (v3 > threshold ? 1 : 0);

        const segs = MS_TABLE[code];
        if (segs.length === 0) continue;

        const x0 = gx * cellW;
        const x1 = x0 + cellW;

        for (let s = 0; s < segs.length; s += 2) {
          const eA = segs[s];
          const eB = segs[s + 1];

          let ax, ay, bx, by;
          if (eA === 0) {
            ax = x0 + ((threshold - v0) / (v1 - v0 || 1e-6)) * cellW;
            ay = y0;
          } else if (eA === 1) {
            ax = x1;
            ay = y0 + ((threshold - v1) / (v2 - v1 || 1e-6)) * cellH;
          } else if (eA === 2) {
            ax = x0 + ((threshold - v3) / (v2 - v3 || 1e-6)) * cellW;
            ay = y1;
          } else {
            ax = x0;
            ay = y0 + ((threshold - v0) / (v3 - v0 || 1e-6)) * cellH;
          }

          if (eB === 0) {
            bx = x0 + ((threshold - v0) / (v1 - v0 || 1e-6)) * cellW;
            by = y0;
          } else if (eB === 1) {
            bx = x1;
            by = y0 + ((threshold - v1) / (v2 - v1 || 1e-6)) * cellH;
          } else if (eB === 2) {
            bx = x0 + ((threshold - v3) / (v2 - v3 || 1e-6)) * cellW;
            by = y1;
          } else {
            bx = x0;
            by = y0 + ((threshold - v0) / (v3 - v0 || 1e-6)) * cellH;
          }

          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
        }
      }
    }
    ctx.stroke();
  }

  // Summit survey crosshair following the live drifting terrain maximum.
  const px = peakGX * cellW;
  const py = peakGY * cellH;
  ctx.strokeStyle = COLORS.ridge;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px - 8, py);
  ctx.lineTo(px + 8, py);
  ctx.moveTo(px, py - 8);
  ctx.lineTo(px, py + 8);
  ctx.stroke();

  ctx.fillStyle = COLORS.ridge;
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const meters = Math.round(2400 + peakVal * 1100);
  ctx.fillText(`▲ ${meters}m`, px + 13, py);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
