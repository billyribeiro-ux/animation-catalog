/**
 * Metaball goo cursor. A cursor-sized ball chases the pointer while seven field blobs drift
 * on their own orbits and lean toward it when it comes close; a CSS blur plus a contrast
 * threshold fuses overlapping balls into one gooey body, so the cursor can swallow a blob
 * and drag it along before the field pulls it home.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CURSOR_LERP = 9;     // 1/s — how fast the cursor ball chases the pointer
const PULL_RADIUS = 330;   // px — inside this distance a field blob leans toward the cursor
const PULL_DIST = 175;     // px — how far a blob stretches toward the cursor at full pull
const BLOB_LERP = 5.5;     // 1/s — how fast blobs take their pulled position
const WANDER_X = 30;       // px of ambient wander, horizontal
const WANDER_Y = 26;       // px of ambient wander, vertical
const MERGE_BOOST = 0.55;  // extra blob radius at full pull, so overlaps fuse readily
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const goo = document.querySelector('[data-goo]');
const cursorEl = document.querySelector('[data-cursor]');

const DEFS = [
  { hx: 0.50, hy: 0.50, r: 58, sx: 24, sy: 22, sp: 0.30 },
  { hx: 0.30, hy: 0.70, r: 52, sx: 28, sy: 24, sp: 0.47 },
  { hx: 0.68, hy: 0.34, r: 44, sx: 26, sy: 30, sp: 0.62 },
  { hx: 0.78, hy: 0.62, r: 74, sx: 30, sy: 26, sp: 0.26 },
  { hx: 0.40, hy: 0.26, r: 38, sx: 24, sy: 20, sp: 0.55 },
  { hx: 0.88, hy: 0.42, r: 48, sx: 22, sy: 28, sp: 0.40 },
  { hx: 0.16, hy: 0.40, r: 42, sx: 26, sy: 22, sp: 0.44 },
];

const blobs = DEFS.map((def, i) => {
  const el = document.createElement('div');
  el.className = 'blob field';
  el.style.width = def.r * 2 + 'px';
  el.style.height = def.r * 2 + 'px';
  goo.appendChild(el);
  return {
    el,
    hx: def.hx,
    hy: def.hy,
    r: def.r,
    sx: def.sx,
    sy: def.sy,
    sp: def.sp,
    ph: i * 1.7,
    x: def.hx * window.innerWidth,
    y: def.hy * window.innerHeight,
  };
});

let W = window.innerWidth;
let H = window.innerHeight;
new ResizeObserver(() => {
  W = stage.clientWidth;
  H = stage.clientHeight;
}).observe(stage);

let pointerX = W * 0.5;
let pointerY = H * 0.44;
window.addEventListener('pointermove', (e) => {
  pointerX = e.clientX;
  pointerY = e.clientY;
});

let cx = pointerX;
let cy = pointerY;
let last = performance.now();

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.08, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  cx += (pointerX - cx) * Math.min(1, CURSOR_LERP * dt);
  cy += (pointerY - cy) * Math.min(1, CURSOR_LERP * dt);

  let minD = 1e9;
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    const wx = b.hx * W + Math.sin(t * b.sp + b.ph) * WANDER_X;
    const wy = b.hy * H + Math.cos(t * b.sp * 0.83 + b.ph) * WANDER_Y;
    const dx = cx - wx;
    const dy = cy - wy;
    const d = Math.hypot(dx, dy);
    if (d < minD) minD = d;
    const k = Math.max(0, 1 - d / PULL_RADIUS);
    const inv = d > 1 ? 1 / d : 0;
    const txp = wx + dx * inv * k * PULL_DIST;
    const typ = wy + dy * inv * k * PULL_DIST;
    const f = Math.min(1, BLOB_LERP * dt);
    b.x += (txp - b.x) * f;
    b.y += (typ - b.y) * f;
    const gr = b.r * (1 + MERGE_BOOST * k);
    b.el.style.transform =
      'translate3d(' + (b.x - gr).toFixed(1) + 'px,' + (b.y - gr).toFixed(1) + 'px,0) scale(' + (gr / b.r).toFixed(3) + ')';
  }

  const s = (1 + 0.5 * Math.max(0, 1 - minD / 280)).toFixed(3);
  cursorEl.style.transform =
    'translate3d(' + (cx - 20).toFixed(1) + 'px,' + (cy - 20).toFixed(1) + 'px,0) scale(' + s + ')';

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
