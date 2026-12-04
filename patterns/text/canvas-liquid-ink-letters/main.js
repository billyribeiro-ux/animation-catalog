/**
 * Liquid ink letters: the word is rasterised once to a solid core; along its contour one soft
 * ink blob per lattice point swells and shrinks on a travelling ripple (plus a slow per-point
 * bleed), so the edges of the type breathe like wet ink on sized paper. Dilute halos seep
 * outward at every few contour points. The whole page is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'INK';
const CELL = 6; // px lattice along the contour
const WOBBLE = 2.4; // px a contour blob breathes
const RIPPLE_SPEED = 2.2; // rad/s of the ripple travelling the outline
const BLEED_SPEED = 0.8; // rad/s of the slow outward seep
const HALO_EVERY = 5; // every k-th contour point also grows a seep halo
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tEl = document.querySelector('[data-t]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PAPER = '#f4efe3';
const INK = '#1a1510';

const blobSprite = document.createElement('canvas');
blobSprite.width = 24;
blobSprite.height = 24;
{
  const g = blobSprite.getContext('2d');
  const grad = g.createRadialGradient(12, 12, 0, 12, 12, 12);
  grad.addColorStop(0, 'rgba(26, 21, 16, 1)');
  grad.addColorStop(0.72, 'rgba(26, 21, 16, 1)');
  grad.addColorStop(1, 'rgba(26, 21, 16, 0.55)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(12, 12, 12, 0, Math.PI * 2);
  g.fill();
}
const haloSprite = document.createElement('canvas');
haloSprite.width = 64;
haloSprite.height = 64;
{
  const g = haloSprite.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(26, 21, 16, 0.32)');
  grad.addColorStop(0.55, 'rgba(26, 21, 16, 0.14)');
  grad.addColorStop(1, 'rgba(26, 21, 16, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
}

let edges = []; // { x, y, nx, ny, ord, phase } in word-box coordinates
let core = null; // offscreen solid interior, pre-rendered
let W = 1;
let H = 1;
let wordW = 0;
let wordH = 0;
let wordFont = '';
let boxX = 0;
let boxY = 0;

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const probe = document.createElement('canvas');
  const pctx = probe.getContext('2d');
  const font100 = "900 100px 'Mona Sans Var', 'Inter Var', sans-serif";
  pctx.font = font100;
  const measured = pctx.measureText(WORD).width;
  const fontSize = Math.min((W * 0.62) / (measured / 100), (H * 0.46) / 1.4, 360);
  wordFont = `900 ${Math.round(fontSize)}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  const off = document.createElement('canvas');
  const og = off.getContext('2d');
  og.font = wordFont;
  wordW = Math.ceil(og.measureText(WORD).width) + 4;
  wordH = Math.ceil(fontSize * 1.4);
  off.width = wordW;
  off.height = wordH;
  og.font = wordFont;
  og.textBaseline = 'middle';
  og.fillStyle = '#fff';
  og.fillText(WORD, 2, wordH / 2);
  const data = og.getImageData(0, 0, wordW, wordH).data;
  const inside = (x, y) =>
    x >= 0 && y >= 0 && x < wordW && y < wordH && data[(y * wordW + x) * 4 + 3] > 120;

  core = document.createElement('canvas');
  core.width = Math.round(W * DPR);
  core.height = Math.round(H * DPR);
  const cg = core.getContext('2d');
  cg.setTransform(DPR, 0, 0, DPR, 0, 0);
  boxX = W / 2 - wordW / 2;
  boxY = H * 0.5 - wordH / 2;
  cg.fillStyle = INK;

  edges = [];
  let ord = 0;
  let prevX = -1;
  let prevY = -1;
  for (let y = CELL / 2; y < wordH; y += CELL) {
    for (let x = CELL / 2; x < wordW; x += CELL) {
      const xi = Math.round(x);
      const yi = Math.round(y);
      if (!inside(xi, yi)) continue;
      const up = !inside(xi, yi - CELL);
      const down = !inside(xi, yi + CELL);
      const left = !inside(xi - CELL, yi);
      const right = !inside(xi + CELL, yi);
      if (up || down || left || right) {
        let nx = 0;
        let ny = 0;
        if (left) nx -= 1;
        if (right) nx += 1;
        if (up) ny -= 1;
        if (down) ny += 1;
        const norm = Math.hypot(nx, ny) || 1;
        const dx = prevX < 0 ? 0 : x - prevX;
        const dy = prevY < 0 ? 0 : y - prevY;
        ord += Math.hypot(dx, dy);
        prevX = x;
        prevY = y;
        edges.push({
          x,
          y,
          nx: nx / norm,
          ny: ny / norm,
          ord,
          phase: Math.random() * Math.PI * 2,
        });
      } else {
        cg.fillRect(boxX + x - CELL / 2, boxY + y - CELL / 2, CELL, CELL);
      }
    }
  }
}

function frame(nowMs) {
  requestAnimationFrame(frame);
  const t = nowMs / 1000;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(core, 0, 0, W, H);

  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const ripple = Math.sin(t * RIPPLE_SPEED - e.ord * 0.31);
    const breathe = Math.sin(t * 0.9 + e.phase);
    const r = CELL * 0.95 + ripple * WOBBLE + breathe * 1.2;
    const seep = Math.max(0, Math.sin(t * BLEED_SPEED + e.phase * 1.7)) * 2.2;
    const x = boxX + e.x + e.nx * seep;
    const y = boxY + e.y + e.ny * seep;
    const s = Math.max(2, r * 2.15);
    ctx.drawImage(blobSprite, x - s / 2, y - s / 2, s, s);
    if (i % HALO_EVERY === 0) {
      const hs = CELL * (4.5 + 2.5 * Math.sin(t * 0.5 + e.phase * 2.3));
      ctx.globalAlpha = 0.3 + 0.25 * Math.sin(t * 0.4 + e.phase);
      ctx.drawImage(haloSprite, x - hs / 2, y - hs / 2, hs, hs);
      ctx.globalAlpha = 1;
    }
  }

  const label = `edge ripple ${t.toFixed(1)}s`;
  if (label !== tEl.textContent) tEl.textContent = label;
}

let resizeTimer = 0;
async function start() {
  try {
    await document.fonts.load("900 100px 'Mona Sans Var'");
  } catch (err) {
    // font load is best-effort; the sampling stack still works
  }
  build();
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(build, 220);
  });
  requestAnimationFrame(frame);
}
start();
