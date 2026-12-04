/**
 * Vertical slit-scan.
 *
 * The canvas is rebuilt every frame one 4px band at a time. Band i samples a 2px row of the
 * photograph and stretches it across the band; the sampled row's position advances with the
 * clock and accumulates down the frame along a power curve, so adjacent bands are pulled
 * progressively further out of time and stretched bands shear and flow through each other
 * like classic slit-scan footage.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-06.jpg';
const BAND = 4; // screen height of one scanned band, px
const SOURCE_ROWS = 2; // source rows stretched into each band
const FLOW = 0.085; // scan cycles per second
const TWIST = 2.4; // phase accumulated from the top of the frame to the bottom
const CURVE = 1.7; // exponent distributing the twist down the frame
const MAX_WIDTH = 1100;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockText = document.querySelector('[data-clock]');
const headMark = document.querySelector('[data-head]');

const photo = new Image();
photo.src = IMAGE;

let width = 2;
let height = 2;
let cssHeight = 2;
let base = null;

function layout() {
  const rect = hero.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;
  const scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), MAX_WIDTH / rect.width);
  width = Math.max(2, Math.round(rect.width * scale));
  height = Math.max(2, Math.round(rect.height * scale));
  cssHeight = rect.height;
  canvas.width = width;
  canvas.height = height;
  if (!photo.complete || !photo.naturalWidth) return;
  base = document.createElement('canvas');
  base.width = width;
  base.height = height;
  const bctx = base.getContext('2d');
  const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const dw = photo.naturalWidth * cover;
  const dh = photo.naturalHeight * cover;
  bctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

function frame(now) {
  const t = now / 1000;
  if (base) {
    const bands = Math.max(2, Math.ceil(height / BAND));
    const syMax = Math.max(1, base.height - SOURCE_ROWS - 1);
    for (let i = 0; i < bands; i++) {
      const f = i / (bands - 1);
      const ph = t * FLOW + Math.pow(f, CURVE) * TWIST;
      const sy = (((ph % 1) + 1) % 1) * syMax;
      ctx.drawImage(base, 0, sy, base.width, SOURCE_ROWS, 0, i * BAND, width, BAND + 1);
    }
    const head = ((t * FLOW) % 1 + 1) % 1;
    if (headMark) headMark.style.transform = `translateY(${(head * Math.max(0, cssHeight * 0.82 - 54)).toFixed(1)}px)`;
  }
  if (clockText) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const d = Math.floor((t * 10) % 10);
    clockText.textContent = `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
  }
  requestAnimationFrame(frame);
}

photo.addEventListener('load', layout);
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
