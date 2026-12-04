/**
 * Magnet pull fragments. The photograph is cut into a grid of tiles, each parked a little
 * way from home like iron filings on a bench. The pointer is the magnet: tiles inside its
 * field drift toward it, and any tile whose home the pointer passes over snaps home with a
 * spring. Drift away again and the tile unlocks and scatters back out.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 11; // tiles across
const ROWS = 7; // tiles down
const SCATTER = 84; // px a tile sits away from home before the pointer arrives
const PULL_RADIUS = 320; // px — reach of the magnetic field
const PULL = 110; // px — how far a tile at full strength drifts toward the pointer
const SNAP_RADIUS = 150; // px — pointer distance to a home that locks the tile in place
const RELEASE_FACTOR = 1.8; // multiples of SNAP_RADIUS before a locked tile unlocks again
const FOLLOW = 7.5; // how tightly the magnet follows the raw pointer
const IDLE_DRIFT = 0.1; // amplitude of the slow breathing of the scattered field
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const frameEl = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const IMAGE = '/assets/abstract-06.jpg';

let img = null;
let W = 1;
let H = 1;
let tileW = 1;
let tileH = 1;
let tiles = [];
const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999 };

let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function build() {
  const rect = frameEl.getBoundingClientRect();
  W = Math.max(1, rect.width);
  H = Math.max(1, rect.height);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  tileW = W / COLS;
  tileH = H / ROWS;
  tiles = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const angle = rand() * Math.PI * 2;
      const dist = SCATTER * (0.45 + rand() * 0.55);
      const ox = Math.cos(angle) * dist;
      const oy = Math.sin(angle) * dist * 0.8;
      tiles.push({
        sx: (col * img.naturalWidth) / COLS,
        sy: (row * img.naturalHeight) / ROWS,
        hx: col * tileW,
        hy: row * tileH,
        ox,
        oy,
        x: col * tileW + ox,
        y: row * tileH + oy,
        locked: false,
        flash: 0,
        phase: rand() * Math.PI * 2,
      });
    }
  }
}

function draw(time, dt) {
  const follow = 1 - Math.exp(-dt * FOLLOW);
  pointer.x += (pointer.tx - pointer.x) * follow;
  pointer.y += (pointer.ty - pointer.y) * follow;
  ctx.clearRect(0, 0, W, H);
  for (const t of tiles) {
    const dh = Math.hypot(pointer.x - t.hx, pointer.y - t.hy);
    if (!t.locked && dh < SNAP_RADIUS) {
      t.locked = true;
      t.flash = 1;
    }
    if (t.locked) {
      if (dh > SNAP_RADIUS * RELEASE_FACTOR) t.locked = false;
      const snap = 1 - Math.exp(-dt * 11);
      t.x += (t.hx - t.x) * snap;
      t.y += (t.hy - t.y) * snap;
    } else {
      const breathe = 1 + IDLE_DRIFT * Math.sin(time * 0.8 + t.phase);
      let tx = t.hx + t.ox * breathe;
      let ty = t.hy + t.oy * breathe;
      const dx = pointer.x - t.x;
      const dy = pointer.y - t.y;
      const d = Math.hypot(dx, dy);
      if (d < PULL_RADIUS && d > 1) {
        const f = 1 - d / PULL_RADIUS;
        const pull = PULL * f * f;
        tx += (dx / d) * pull;
        ty += (dy / d) * pull;
      }
      const move = 1 - Math.exp(-dt * 6);
      t.x += (tx - t.x) * move;
      t.y += (ty - t.y) * move;
    }
    if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 2.2);
    ctx.drawImage(img, t.sx, t.sy, img.naturalWidth / COLS, img.naturalHeight / ROWS, t.x, t.y, tileW + 0.6, tileH + 0.6);
    if (!t.locked) {
      ctx.fillStyle = 'rgba(8, 11, 16, 0.3)';
      ctx.fillRect(t.x, t.y, tileW + 0.6, tileH + 0.6);
      ctx.strokeStyle = 'rgba(4, 6, 10, 0.6)';
      ctx.strokeRect(t.x + 0.5, t.y + 0.5, tileW, tileH);
    } else if (t.flash > 0) {
      ctx.strokeStyle = `rgba(255, 205, 140, ${(t.flash * 0.85).toFixed(3)})`;
      ctx.strokeRect(t.x + 0.5, t.y + 0.5, tileW, tileH);
    }
  }
}

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (img) draw(now / 1000, dt);
  requestAnimationFrame(tick);
}

hero.addEventListener('pointermove', (event) => {
  const rect = frameEl.getBoundingClientRect();
  pointer.tx = event.clientX - rect.left;
  pointer.ty = event.clientY - rect.top;
});
hero.addEventListener('pointerleave', () => {
  pointer.tx = -9999;
  pointer.ty = -9999;
});
window.addEventListener('resize', () => {
  if (img) build();
});

const image = new Image();
image.src = IMAGE;
image.onload = () => {
  img = image;
  build();
};
requestAnimationFrame(tick);
