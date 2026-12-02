/**
 * Triangle tiles transition.
 *
 * A responsive SVG grid splits each cell diagonally into two right triangles. On click, the
 * triangles scale in as a diagonal wave across the viewport while the incoming view's diagonal
 * clip-path tracks beneath the solid crest of the wave, then the tiles shrink away to reveal
 * the new view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // horizontal grid cells; each cell yields two triangles
const ROWS = 5; // vertical grid cells
const WAVE_SPAN = 0.78; // seconds from first diagonal corner to last
const TILE_IN = 0.28; // seconds each triangle takes to grow in
const TILE_HOLD = 0.24; // seconds each triangle holds full coverage over the seam
const TILE_OUT = 0.26; // seconds each triangle takes to shrink out
const OVERLAP = 1.2; // px bleed on shared edges to avoid subpixel seams
const PALETTE_TO_DARK = ['#1b1c20', '#262932', '#d9481c'];
const PALETTE_TO_LIGHT = ['#e6dfd2', '#d5cbb9', '#e8a838'];
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-tiles]');
const views = [...document.querySelectorAll('[data-view]')];
const NS = 'http://www.w3.org/2000/svg';

let current = 0;
let busy = false;
let tiles = [];

function buildGrid() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.replaceChildren();
  tiles = [];

  const cellW = width / COLS;
  const cellH = height / ROWS;

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x0 = col * cellW - OVERLAP;
      const y0 = row * cellH - OVERLAP;
      const x1 = (col + 1) * cellW + OVERLAP;
      const y1 = (row + 1) * cellH + OVERLAP;

      const specs = [
        {
          pts: `${x0},${y0} ${x1},${y0} ${x0},${y1}`,
          cx: (x0 + x1 + x0) / 3,
          cy: (y0 + y0 + y1) / 3,
          half: 0,
        },
        {
          pts: `${x1},${y0} ${x1},${y1} ${x0},${y1}`,
          cx: (x1 + x1 + x0) / 3,
          cy: (y0 + y1 + y1) / 3,
          half: 1,
        },
      ];

      for (const spec of specs) {
        const poly = document.createElementNS(NS, 'polygon');
        poly.setAttribute('points', spec.pts);
        poly.setAttribute('stroke-width', '1');
        svg.appendChild(poly);
        gsap.set(poly, {
          scale: 0,
          opacity: 0,
          svgOrigin: `${spec.cx} ${spec.cy}`,
        });
        const diag = (col + row + spec.half * 0.45) / (COLS + ROWS - 1);
        const accent = (col + row * 2 + spec.half) % 6 === 0;
        tiles.push({ poly, diag, half: spec.half, accent });
      }
    }
  }
}

function diagonalClip(progress) {
  const k = progress * 200;
  const p = (x, y) => `${Math.max(0, Math.min(100, x)).toFixed(2)}% ${Math.max(0, Math.min(100, y)).toFixed(2)}%`;
  if (k <= 0) return 'polygon(0% 0%, 0% 0%, 0% 0%)';
  if (k >= 200) return 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
  if (k <= 100) {
    return `polygon(0% 0%, ${p(k, 0)}, ${p(0, k)})`;
  }
  return `polygon(0% 0%, 100% 0%, ${p(100, k - 100)}, ${p(k - 100, 100)}, 0% 100%)`;
}

function goTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const fromView = views[current];
  const toView = views[nextIndex];
  const palette = nextIndex === 1 ? PALETTE_TO_DARK : PALETTE_TO_LIGHT;
  const stroke = nextIndex === 1 ? 'rgba(243, 239, 231, 0.14)' : 'rgba(20, 20, 19, 0.14)';

  tiles.forEach((tile) => {
    const color = tile.accent ? palette[2] : palette[tile.half];
    tile.poly.setAttribute('fill', color);
    tile.poly.setAttribute('stroke', stroke);
  });

  toView.classList.add('is-entering');
  toView.style.clipPath = diagonalClip(0);

  const wipe = { progress: 0 };
  const tl = gsap.timeline({
    onComplete() {
      fromView.classList.remove('is-active');
      toView.classList.remove('is-entering');
      toView.classList.add('is-active');
      toView.style.clipPath = '';
      current = nextIndex;
      busy = false;
    },
  });

  tl.to(
    wipe,
    {
      progress: 1,
      duration: WAVE_SPAN + TILE_HOLD * 0.55,
      ease: 'none',
      onUpdate() {
        toView.style.clipPath = diagonalClip(wipe.progress);
      },
    },
    TILE_IN * 0.9
  );

  tiles.forEach(({ poly, diag }) => {
    const start = diag * WAVE_SPAN;
    tl.fromTo(
      poly,
      { scale: 0, rotation: -14, opacity: 1 },
      { scale: 1.04, rotation: 0, opacity: 1, duration: TILE_IN, ease: 'power3.out' },
      start
    );
    tl.to(
      poly,
      { scale: 0, rotation: 14, opacity: 0.9, duration: TILE_OUT, ease: 'power3.in' },
      start + TILE_IN + TILE_HOLD
    );
  });
}

document.querySelector('[data-trigger]').addEventListener('click', () => goTo(1));
document.querySelector('[data-trigger-back]').addEventListener('click', () => goTo(0));

buildGrid();
window.addEventListener('resize', () => {
  if (!busy) buildGrid();
});
