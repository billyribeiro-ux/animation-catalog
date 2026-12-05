/**
 * Grid expand: a compact grid of stills sits under a headline. The stage pins, and as scroll
 * progresses every tile travels from its small slot to its full-bleed position while the gaps
 * close, so the grid ends by filling the viewport. Tiles only ever change their transform: each
 * tile is laid out at its final size and scaled down to its slot, while the image inside is
 * counter-scaled so it stays fixed in stage space and the tile acts as a growing window.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 5;
const ROWS = 3;
const FRAMES = [0, 3, 6, 10, 13, 16, 19, 22, 26, 29, 32, 35, 38, 42, 45]; // sequence frames, one per tile
const COMPACT = { tileW: 140, tileH: 94, gap: 8, centerY: 0.66 }; // grid at rest, on a 1280x720 stage
const GROW_END = 0.82; // scroll progress at which the grid fills the viewport
const ZOOM = 0.38; // extra zoom on every image while the grid is compact
const STAGGER = 0.22; // spread of the per-tile zoom settle, centre out
const RADIUS = 6; // px corner radius of a tile at rest, easing to 0 when full-bleed
const TRACK = 1600; // px of scroll the stage stays pinned
const SCRUB = 0.3; // seconds the tiles lag behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const mosaic = document.querySelector('[data-mosaic]');
const intro = document.querySelector('[data-intro]');
const outro = document.querySelector('[data-outro]');
const state = { p: 0 };
const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => value * value * (3 - 2 * value);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tiles = FRAMES.map((frame, index) => {
  const el = document.createElement('figure');
  el.className = 'tile';
  const img = new Image();
  img.src = `/assets/sequence/frame-${String(frame).padStart(3, '0')}.jpg`;
  img.alt = '';
  el.appendChild(img);
  mosaic.appendChild(el);
  const column = index % COLS;
  const row = Math.floor(index / COLS);
  const dx = (column - (COLS - 1) / 2) / ((COLS - 1) / 2);
  const dy = (row - (ROWS - 1) / 2) / ((ROWS - 1) / 2 || 1);
  return { el, img, column, row, delay: (STAGGER * Math.hypot(dx, dy)) / Math.SQRT2, from: null, to: null };
});

function render() {
  const grow = smooth(clamp(state.p / GROW_END));
  tiles.forEach((tile) => {
    const { from: a, to: b, el, img } = tile;
    const x = a.x + (b.x - a.x) * grow;
    const y = a.y + (b.y - a.y) * grow;
    const w = a.w + (b.w - a.w) * grow;
    const h = a.h + (b.h - a.h) * grow;
    const sx = w / b.w;
    const sy = h / b.h;
    // The tile is a scaled window; the image is counter-scaled to stay put and zooms out from its centre.
    const settle = smooth(clamp((state.p - tile.delay) / (1 - tile.delay)));
    const zoom = 1 + ZOOM * (1 - settle);
    const kx = zoom / sx;
    const ky = zoom / sy;
    el.style.transform = `translate3d(${(x - b.x).toFixed(2)}px, ${(y - b.y).toFixed(2)}px, 0) scale(${sx.toFixed(5)}, ${sy.toFixed(5)})`;
    img.style.transform = `translate(${((b.x - x + (b.w / 2) * (1 - zoom)) / sx).toFixed(2)}px, ${((b.y - y + (b.h / 2) * (1 - zoom)) / sy).toFixed(2)}px) scale(${kx.toFixed(5)}, ${ky.toFixed(5)})`;
    el.style.borderRadius = `${(RADIUS * (1 - grow)).toFixed(2)}px`;
  });
}

function layout() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const unit = Math.min(w / 1280, h / 720);
  const tw = COMPACT.tileW * unit;
  const th = COMPACT.tileH * unit;
  const gap = COMPACT.gap * unit;
  const bw = COLS * tw + (COLS - 1) * gap;
  const bh = ROWS * th + (ROWS - 1) * gap;
  const bx = (w - bw) / 2;
  const by = h * COMPACT.centerY - bh / 2;
  tiles.forEach((tile) => {
    tile.from = { x: bx + tile.column * (tw + gap), y: by + tile.row * (th + gap), w: tw, h: th };
    tile.to = { x: (tile.column / COLS) * w, y: (tile.row / ROWS) * h, w: w / COLS, h: h / ROWS };
    const { el } = tile;
    el.style.left = `${tile.to.x}px`;
    el.style.top = `${tile.to.y}px`;
    el.style.width = `${tile.to.w}px`;
    el.style.height = `${tile.to.h}px`;
  });
  render();
}

layout();
window.addEventListener('resize', layout);

if (reduced) {
  state.p = 1;
  render();
  gsap.set(intro, { autoAlpha: 0 });
  gsap.set(outro, { opacity: 1 });
} else {
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    // render rides on the timeline, not the trigger: the scrubbed value keeps easing after
    // the last scroll event, and a trigger onUpdate would freeze the tiles one stop behind.
    onUpdate: render,
    scrollTrigger: {
      trigger: stage,
      start: 'top top',
      end: `+=${TRACK}`,
      pin: true,
      scrub: SCRUB,
    },
  });
  timeline
    .to(state, { p: 1, duration: 1 }, 0)
    .to(intro, { opacity: 0, y: -40, duration: 0.3, ease: 'power1.in' }, 0.05)
    .fromTo(outro, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.8);
  render();
}
