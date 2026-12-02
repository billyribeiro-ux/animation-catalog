/**
 * Tape glitch transition.
 *
 * A 2D canvas overlay composites horizontal tracking-tear slices, RGB chromatic separation,
 * scanline interference and a rolling head-switching noise bar across the viewport while the
 * underlying views swap at the midpoint.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for the full tape-glitch transition
const SLICE_COUNT = 26; // horizontal tear bands drawn across the viewport
const MAX_OFFSET = 96; // maximum horizontal slice displacement in px
const RGB_SHIFT = 14; // chromatic aberration offset in px at peak glitch
const STATIC_BANDS = 18; // bright static/snow strips per frame
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('.deck');
const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const statusEl = document.querySelector('[data-status]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const images = views.map((view) => view.querySelector('img'));
let activeIndex = 0;
let busy = false;
let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, deck.clientWidth);
  height = Math.max(1, deck.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

new ResizeObserver(resize).observe(deck);
resize();

// Deterministic pseudo-random helper so each frame has crisp tape noise without allocations.
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawCoverImage(img, x, y, w, h, syFrac, shFrac, dx) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * 0.5 + syFrac * sh;
  ctx.drawImage(img, sx, sy, sw, sh * shFrac, x + dx, y + syFrac * h, w, h * shFrac);
}

function renderGlitch(progress, fromIndex, toIndex) {
  ctx.clearRect(0, 0, width, height);
  if (progress <= 0 || progress >= 1) return;

  // Bell-shaped intensity envelope that stays strong across the middle 75% of the transition.
  const intensity = Math.pow(Math.sin(progress * Math.PI), 0.65);
  const frameSeed = Math.floor(progress * 90);
  const showNext = progress >= 0.5;
  const img = images[showNext ? toIndex : fromIndex];

  // Darken slightly so the glitched bands pop against the underlying view.
  ctx.fillStyle = `rgba(9, 10, 14, ${0.42 * intensity})`;
  ctx.fillRect(0, 0, width, height);

  // Horizontal displaced tape slices.
  for (let i = 0; i < SLICE_COUNT; i++) {
    const r1 = hash(frameSeed * 31 + i * 7.3);
    const r2 = hash(frameSeed * 19 + i * 13.1);
    if (r1 > 0.25 + 0.65 * intensity) continue;

    const syFrac = i / SLICE_COUNT;
    const shFrac = (0.7 + r2 * 0.9) / SLICE_COUNT;
    const dx = (r2 - 0.5) * 2 * MAX_OFFSET * intensity;

    ctx.save();
    ctx.globalAlpha = 0.68 * intensity;
    drawCoverImage(img, 0, 0, width, height, syFrac, shFrac, dx);
    ctx.restore();

    // Chromatic aberration edge strips on stronger slices.
    if (Math.abs(dx) > MAX_OFFSET * 0.22) {
      const y = syFrac * height;
      const h = Math.max(2, shFrac * height * 0.45);
      ctx.fillStyle = `rgba(255, 65, 54, ${0.32 * intensity})`;
      ctx.fillRect(dx - RGB_SHIFT * intensity, y, width, h);
      ctx.fillStyle = `rgba(52, 232, 210, ${0.28 * intensity})`;
      ctx.fillRect(dx + RGB_SHIFT * intensity, y + h * 0.5, width, h);
    }
  }

  // Rolling VHS tracking bar.
  const barY = ((progress * 1.4) % 1) * height;
  const barH = 28 + 42 * intensity;
  const grad = ctx.createLinearGradient(0, barY - barH, 0, barY + barH);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.5, `rgba(245, 248, 255, ${0.38 * intensity})`);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, barY - barH, width, barH * 2);

  // Static snow / head-switching horizontal noise strips.
  for (let i = 0; i < STATIC_BANDS; i++) {
    const y = hash(frameSeed * 41 + i * 5.7) * height;
    const w = (0.12 + hash(frameSeed * 17 + i * 9.1) * 0.55) * width;
    const x = hash(frameSeed * 23 + i * 3.3) * (width - w);
    const h = 1 + hash(frameSeed * 11 + i) * 4;
    ctx.fillStyle = i % 3 === 0
      ? `rgba(77, 226, 197, ${0.45 * intensity})`
      : `rgba(255, 255, 255, ${0.5 * intensity})`;
    ctx.fillRect(x, y, w, h);
  }

  // Subtle scanlines.
  ctx.fillStyle = `rgba(0, 0, 0, ${0.24 * intensity})`;
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  busy = true;

  const fromIndex = activeIndex;
  const fromView = views[fromIndex];
  const toView = views[nextIndex];
  const state = { p: 0 };
  let swapped = false;

  statusEl.textContent = 'TRACKING · SYNCING';

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      if (!swapped && p >= 0.5) {
        swapped = true;
        fromView.classList.remove('is-active');
        toView.classList.add('is-active');
      }
      const jitter = Math.sin(p * Math.PI) * 10;
      const activeView = swapped ? toView : fromView;
      gsap.set(activeView, {
        x: (hash(Math.floor(p * 60)) - 0.5) * 2 * jitter,
        skewX: (hash(Math.floor(p * 60) + 9) - 0.5) * jitter * 0.45,
      });
      renderGlitch(p, fromIndex, nextIndex);
    },
    onComplete() {
      gsap.set([fromView, toView], { x: 0, skewX: 0 });
      ctx.clearRect(0, 0, width, height);
      activeIndex = nextIndex;
      statusEl.textContent = activeIndex === 0 ? 'PLAY · REEL 04' : 'PLAY · REEL 05';
      busy = false;
    },
  });
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo(activeIndex === 0 ? 1 : 0);
  });
});
