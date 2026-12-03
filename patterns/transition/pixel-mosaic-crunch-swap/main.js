/**
 * Pixel mosaic crunch swap: the outgoing view crunches into ever-coarser pixel blocks, the
 * palette crossfades to the incoming view at maximum coarseness, then the mosaic refines
 * block by block into the sharp incoming scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // total seconds for crunch, palette swap and refine
const MAX_RES = 150; // block columns at the finest end of the mosaic
const MIN_RES = 10; // block columns at the crunch peak
const CRUNCH_END = 0.36; // progress where the outgoing view is fully crunched
const BLEND_START = 0.28; // progress where the palette crossfade begins
const BLEND_END = 0.56; // progress where the incoming palette takes over
const REFINE_START = 0.5; // progress where the incoming mosaic starts refining
const BUFFER_W = 512; // internal canvas width, CSS-scaled up
const BUFFER_H = 288;
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const topbar = document.querySelector('[data-topbar]');
const feedLabel = document.querySelector('[data-feed-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const META = [
  { dark: false, bg: '#0e0f14', feed: 'FEED 01 · 512KB/S', label: 'Swap feed' },
  { dark: true, bg: '#f2ede3', feed: 'FEED 02 · 512KB/S', label: 'Restore feed 01' },
];

const SOURCES = ['/assets/abstract-08.jpg', '/assets/abstract-02.jpg'];
const textures = [null, null];
const work = [document.createElement('canvas'), document.createElement('canvas')];
work.forEach((c) => {
  c.width = MAX_RES;
  c.height = Math.round((MAX_RES * BUFFER_H) / BUFFER_W);
});
const workCtx = work.map((c) => c.getContext('2d'));
const blend = document.createElement('canvas');
blend.width = MAX_RES;
blend.height = work[0].height;
const blendCtx = blend.getContext('2d');

let active = 0;
let busy = false;
let bw = BUFFER_W;
let bh = BUFFER_H;

SOURCES.forEach((src, i) => {
  const c = document.createElement('canvas');
  c.width = BUFFER_W;
  c.height = BUFFER_H;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d');
    const scale = Math.max(BUFFER_W / img.naturalWidth, BUFFER_H / img.naturalHeight);
    g.drawImage(img, (BUFFER_W - img.naturalWidth * scale) / 2, (BUFFER_H - img.naturalHeight * scale) / 2, img.naturalWidth * scale, img.naturalHeight * scale);
  };
  img.src = src;
  textures[i] = c;
});

function resize() {
  bw = Math.max(2, Math.round(window.innerWidth / 2.5));
  bh = Math.max(2, Math.round(window.innerHeight / 2.5));
  canvas.width = bw;
  canvas.height = bh;
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInQuad = (t) => t * t;
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);

function drawCrunch(sourceIdx, cols, rows) {
  const tex = textures[sourceIdx];
  const wc = work[sourceIdx];
  const g = workCtx[sourceIdx];
  if (!tex) return;
  wc.width = cols;
  wc.height = rows;
  g.imageSmoothingEnabled = true;
  g.drawImage(tex, 0, 0, cols, rows);
}

function drawFrame(p) {
  ctx.clearRect(0, 0, bw, bh);
  ctx.imageSmoothingEnabled = false;
  const incoming = 1 - active;

  // Coarse grid resolution shrinks from MAX_RES down to MIN_RES, holds briefly, then refines back.
  let res;
  if (p <= CRUNCH_END) {
    res = MAX_RES + (MIN_RES - MAX_RES) * easeInQuad(clamp01(p / CRUNCH_END));
  } else if (p < REFINE_START) {
    res = MIN_RES;
  } else {
    res = MIN_RES + (MAX_RES - MIN_RES) * easeOutQuad(clamp01((p - REFINE_START) / (1 - REFINE_START)));
  }

  const cols = Math.max(MIN_RES, Math.round(res));
  const rows = Math.max(4, Math.round((cols * bh) / bw));
  const blendT = clamp01((p - BLEND_START) / (BLEND_END - BLEND_START));

  if (blendT <= 0) {
    drawCrunch(active, cols, rows);
    ctx.drawImage(work[active], 0, 0, cols, rows, 0, 0, bw, bh);
  } else if (blendT >= 1) {
    drawCrunch(incoming, cols, rows);
    ctx.drawImage(work[incoming], 0, 0, cols, rows, 0, 0, bw, bh);
  } else {
    drawCrunch(active, cols, rows);
    drawCrunch(incoming, cols, rows);
    blend.width = cols;
    blend.height = rows;
    blendCtx.clearRect(0, 0, cols, rows);
    blendCtx.imageSmoothingEnabled = false;
    blendCtx.globalAlpha = 1;
    blendCtx.drawImage(work[active], 0, 0, cols, rows);
    blendCtx.globalAlpha = blendT;
    blendCtx.drawImage(work[incoming], 0, 0, cols, rows);
    blendCtx.globalAlpha = 1;
    ctx.drawImage(blend, 0, 0, cols, rows, 0, 0, bw, bh);
  }
}

function runSwap() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const nextCopy = views[to].querySelector('[data-copy]');
  const prevCopy = views[from].querySelector('[data-copy]');
  const state = { p: 0 };
  let swapped = false;

  gsap.set(canvas, { opacity: 1 });

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      drawFrame(p);
      if (p < 0.2) gsap.set(prevCopy, { opacity: 1 - p / 0.2, y: (p / 0.2) * 10 });
      if (!swapped && p >= 0.58) {
        swapped = true;
        views[from].classList.remove('is-active');
        views[to].classList.add('is-active');
        document.documentElement.style.background = META[to].bg;
        document.body.style.background = META[to].bg;
        topbar.classList.toggle('is-dark', META[to].dark);
        trigger.classList.toggle('is-dark', META[to].dark);
        feedLabel.textContent = META[to].feed;
        triggerLabel.textContent = META[to].label;
        gsap.set(nextCopy, { opacity: 0, y: 14 });
      }
      if (swapped) {
        gsap.set(canvas, { opacity: clamp01((0.92 - p) / 0.22) });
        gsap.set(nextCopy, { opacity: clamp01((p - 0.62) / 0.26), y: 14 * (1 - clamp01((p - 0.62) / 0.26)) });
      }
    },
    onComplete() {
      active = to;
      busy = false;
      gsap.set(canvas, { opacity: 0 });
      gsap.set(nextCopy, { clearProps: 'opacity,transform' });
      gsap.set(prevCopy, { clearProps: 'opacity,transform' });
    },
  });
}

trigger.addEventListener('click', runSwap);
