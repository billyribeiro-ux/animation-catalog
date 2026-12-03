/**
 * Hex tile honeycomb reveal: constructs a pointy-top hexagonal lattice over a 2D canvas and
 * scales each clipped image tile radially outward from the center on scroll until the full
 * photographic plate locks cleanly together.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-07.jpg';
const SCRUB = 0.9; // seconds the honeycomb wave lags behind scroll
const HEX_RADIUS = 38; // circumradius of each hexagonal cell in canvas px
const INITIAL_WAVE = 0.14; // small center cluster already visible at scroll 0
const CANVAS_WIDTH = 800; // internal canvas width
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cellsEl = document.querySelector('[data-cells]');
const waveEl = document.querySelector('[data-wave]');

const CANVAS_HEIGHT = Math.round(CANVAS_WIDTH * (10 / 16));
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const sourceCanvas = document.createElement('canvas');
sourceCanvas.width = CANVAS_WIDTH;
sourceCanvas.height = CANVAS_HEIGHT;

// Build pointy-top hexagonal lattice sorted by distance from center
const dx = Math.sqrt(3) * HEX_RADIUS;
const dy = 1.5 * HEX_RADIUS;
const cx0 = CANVAS_WIDTH * 0.5;
const cy0 = CANVAS_HEIGHT * 0.5;
const maxDist = Math.hypot(cx0, cy0) + HEX_RADIUS;

const tiles = [];
const rows = Math.ceil(CANVAS_HEIGHT / dy) + 2;
const cols = Math.ceil(CANVAS_WIDTH / dx) + 2;

for (let row = -1; row <= rows; row++) {
  const y = row * dy;
  const xOffset = (row & 1) ? dx * 0.5 : 0;
  for (let col = -1; col <= cols; col++) {
    const x = col * dx + xOffset;
    if (x < -HEX_RADIUS || x > CANVAS_WIDTH + HEX_RADIUS || y < -HEX_RADIUS || y > CANVAS_HEIGHT + HEX_RADIUS) {
      continue;
    }
    const dist = Math.hypot(x - cx0, y - cy0) / maxDist;
    tiles.push({ x, y, dist });
  }
}

let ready = false;
const state = { progress: 0 };

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function traceHex(x, y, radius) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const px = x + radius * Math.cos(angle);
    const py = y + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function prepareSource(img) {
  const sctx = sourceCanvas.getContext('2d');
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const frameAspect = CANVAS_WIDTH / CANVAS_HEIGHT;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgAspect > frameAspect) {
    sw = img.naturalHeight * frameAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / frameAspect;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  sctx.drawImage(img, sx, sy, sw, sh, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ready = true;
}

function render(raw) {
  const p = Math.max(0, Math.min(1, raw));
  const wave = INITIAL_WAVE + (1 - INITIAL_WAVE) * p;

  ctx.fillStyle = '#141518';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle architectural honeycomb lattice wireframes beneath unrevealed cells
  ctx.strokeStyle = 'rgba(214, 193, 152, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < tiles.length; i++) {
    traceHex(tiles[i].x, tiles[i].y, HEX_RADIUS - 1.5);
    ctx.stroke();
  }

  let locked = 0;
  if (ready) {
    const bandWidth = 0.28;
    const sweep = wave * (1 + bandWidth);

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const local = Math.max(0, Math.min(1, (sweep - tile.dist) / bandWidth));
      if (local <= 0.01) continue;
      if (local >= 0.98) locked++;

      const scale = easeOutCubic(local);
      // Slight 1.03 overlap at full reveal removes hairline anti-alias gaps between facets
      const r = HEX_RADIUS * (scale * 1.03);

      ctx.save();
      traceHex(tile.x, tile.y, r);
      ctx.clip();

      // Subtle inner zoom settle per hex facet as it blooms open
      const innerScale = 1 + (1 - scale) * 0.14;
      ctx.translate(tile.x, tile.y);
      ctx.scale(innerScale, innerScale);
      ctx.translate(-tile.x, -tile.y);
      ctx.drawImage(sourceCanvas, 0, 0);
      ctx.restore();

      // Crisp metallic bevel on tiles that are actively expanding
      if (local < 0.96) {
        ctx.strokeStyle = `rgba(240, 214, 168, ${(0.55 * (1 - local * 0.6)).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        traceHex(tile.x, tile.y, r - 0.5);
        ctx.stroke();
      }
    }

    // Final seamless plate lock in the last 6% of scroll
    if (p > 0.94) {
      const lockAlpha = (p - 0.94) / 0.06;
      ctx.save();
      ctx.globalAlpha = lockAlpha;
      ctx.drawImage(sourceCanvas, 0, 0);
      ctx.restore();
    }
  }

  cellsEl.textContent = `${String(locked).padStart(3, '0')} / ${String(tiles.length).padStart(3, '0')}`;
  waveEl.textContent = `${String(Math.round(wave * 100)).padStart(3, '0')}%`;
}

const img = new Image();
img.onload = () => {
  prepareSource(img);
  render(state.progress);
};
img.src = IMAGE_SRC;

render(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: () => render(state.progress),
  },
  0
);
